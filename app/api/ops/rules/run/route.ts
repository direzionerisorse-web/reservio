// app/api/ops/rules/run/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

type RunBody = {
  restaurant_id?: string;
  dry_run?: boolean;
  window_key?: string;
  include_global?: boolean;
  rule_ids?: string[];
  limit?: number;
};

function safeStr(x: unknown) {
  return typeof x === "string" ? x : "";
}

function safeBool(x: unknown) {
  return typeof x === "boolean" ? x : false;
}

function clampInt(n: number, min: number, max: number) {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

function isUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    s,
  );
}

function normalizeRuleIds(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const v of input) {
    if (typeof v !== "string") continue;
    const s = v.trim().toLowerCase();
    if (!s) continue;
    if (!isUuid(s)) continue;
    out.push(s);
  }
  return Array.from(new Set(out));
}

function safeJsonParse(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

function isWarnOrCritical(sev: unknown): sev is "warn" | "critical" {
  return sev === "warn" || sev === "critical";
}

function cooldownForSeverity(sev: "warn" | "critical") {
  // scelte “da direttore”: critical subito, warn più “calmo”
  return sev === "critical" ? 600 : 1800;
}

export async function GET() {
  return NextResponse.json({ ok: true, route: "/api/ops/rules/run" });
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "POST, GET, OPTIONS",
      "access-control-allow-headers": "content-type, authorization",
    },
  });
}

export async function POST(req: Request) {
  try {
    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const anonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !anonKey) {
      return NextResponse.json(
        { ok: false, error: "MISSING_SUPABASE_ENV" },
        { status: 500 },
      );
    }

    // Supabase server client via cookies (sessione automatica, niente token manuali)
    const cookieStore = await cookies();
    const supabase = createServerClient(supabaseUrl, anonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          // In Route Handler si può settare cookie solo tramite NextResponse.
          // Qui non serve: stiamo solo leggendo sessione.
          for (const _ of cookiesToSet) {
            /* no-op */
          }
        },
      },
    });

    // 1) Auth: utente loggato
    const { data: userRes, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userRes?.user?.id) {
      return NextResponse.json(
        { ok: false, error: "UNAUTHENTICATED" },
        { status: 401 },
      );
    }

    // 2) Body + guard
    let body: RunBody = {};
    try {
      body = (await req.json()) as RunBody;
    } catch {
      body = {};
    }

    const restaurantId = safeStr(body.restaurant_id).trim();
    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "MISSING_RESTAURANT_ID" },
        { status: 400 },
      );
    }

    // membership-first (fail-closed)
    const { data: memRows, error: memErr } = await supabase
      .from("restaurant_members")
      .select("id,restaurant_id,auth_user_id,role")
      .eq("restaurant_id", restaurantId)
      .eq("auth_user_id", userRes.user.id)
      .limit(1);

    if (memErr || !memRows || memRows.length === 0) {
      return NextResponse.json(
        { ok: false, error: "NOT_A_MEMBER" },
        { status: 403 },
      );
    }

    // 3) Prendiamo il token della sessione (server-side, automatico)
    const { data: sess } = await supabase.auth.getSession();
    const accessToken = sess?.session?.access_token;
    if (!accessToken) {
      return NextResponse.json(
        { ok: false, error: "NO_SESSION_TOKEN" },
        { status: 401 },
      );
    }

    // 4) Chiamiamo la Edge Function ops-rule-runner usando il token dell’utente (non manuale)
    const functionsUrl = `${supabaseUrl}/functions/v1/ops-rule-runner`;

    const payload = {
      restaurant_id: restaurantId,
      dry_run: safeBool(body.dry_run),
      window_key: safeStr(body.window_key).trim() || undefined,
      include_global: safeBool(body.include_global),
      rule_ids: normalizeRuleIds(body.rule_ids),
      limit: clampInt(Number(body.limit ?? 50), 1, 200),
    };

    const r = await fetch(functionsUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });

    const text = await r.text();
    const json = safeJsonParse(text);

    // ─────────────────────────────────────────────────────────────
    // 5) AUTO-NOTIFY (warn + critical) sulle decision cards create
    //    - membership-first già fatto
    //    - fail-closed: se qualcosa va storto, non rompe la run
    //    - dedupe/cooldown: meta.dedup_key = dedup_key della card
    // ─────────────────────────────────────────────────────────────
    const notify: {
      attempted: number;
      sent: number;
      skipped_or_not_applicable: number;
      errors: number;
      items: Array<Record<string, any>>;
    } = { attempted: 0, sent: 0, skipped_or_not_applicable: 0, errors: 0, items: [] };

    try {
      const dataOk = !!(json && (json as any).ok === true);
      const dryRun = !!payload.dry_run;

      // notifichiamo solo quando la run è “vera”
      if (r.ok && dataOk && !dryRun) {
        const results = Array.isArray((json as any)?.results)
          ? ((json as any).results as any[])
          : [];

        const origin = new URL(req.url).origin;

        for (const item of results) {
          const status = safeStr(item?.status).trim();
          const dedupeKey = safeStr(item?.dedupe_key).trim();
          const cardOk = !!item?.director_card?.ok;

          // solo se execution ok + card ok + dedupe presente
          if (status !== "ok" || !cardOk || !dedupeKey) {
            notify.skipped_or_not_applicable++;
            continue;
          }

          notify.attempted++;

          // leggiamo la card dal DB per sapere severity (warn/critical/info)
          // e per ricavare title/summary e manual_url (cta_json.href) se presente
          const { data: cardRow, error: cardErr } = await supabase
            .from("ops_director_cards")
            .select("id,severity,title,summary,cta_json")
            .eq("restaurant_id", restaurantId)
            .eq("dedup_key", dedupeKey)
            .order("id", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (cardErr || !cardRow) {
            notify.errors++;
            notify.items.push({
              dedupe_key: dedupeKey,
              ok: false,
              step: "load_card",
              error: String((cardErr as any)?.message || cardErr || "CARD_NOT_FOUND"),
            });
            continue;
          }

          const sev = (cardRow as any)?.severity;
          if (!isWarnOrCritical(sev)) {
            notify.skipped_or_not_applicable++;
            notify.items.push({
              dedupe_key: dedupeKey,
              ok: true,
              step: "severity_gate",
              severity: sev ?? null,
              skipped: true,
              reason: "not_warn_or_critical",
            });
            continue;
          }

          const cooldownSeconds = cooldownForSeverity(sev);
          const title = safeStr((cardRow as any)?.title).trim() || "Direttore: avviso";
          const message =
            safeStr((cardRow as any)?.summary).trim() ||
            "Serve un controllo operativo in sala.";

          const cta = (cardRow as any)?.cta_json as any;
          const manualUrl = safeStr(cta?.href).trim() || safeStr(item?.director_card?.manual_url).trim();

          const notifyPayload = {
            restaurantId,
            kind: "DIRECTOR_CARD",
            severity: sev,
            title,
            message,
            channels: { telegram: true, whatsapp: true },
            meta: {
              dedup_key: dedupeKey,
              cooldown_seconds: cooldownSeconds,
              card_id: String((cardRow as any)?.id ?? ""),
              manual_url: manualUrl || null,
              source: "ops-rule-runner",
            },
          };

          const nr = await fetch(`${origin}/api/notify/director`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(notifyPayload),
          });

          const nText = await nr.text().catch(() => "");
          const nJson = safeJsonParse(nText);

          // Anche se notify ritorna ok:true+skipped:true è “buono”
          const nOk = !!(nJson && (nJson as any).ok === true);
          if (nr.ok && nOk) {
            notify.sent++;
            notify.items.push({
              dedupe_key: dedupeKey,
              ok: true,
              step: "notify",
              severity: sev,
              status: nr.status,
              response: nJson,
            });
          } else {
            notify.errors++;
            notify.items.push({
              dedupe_key: dedupeKey,
              ok: false,
              step: "notify",
              severity: sev,
              status: nr.status,
              response: nJson,
            });
          }
        }
      }
    } catch (e: any) {
      // fail-closed: non rompiamo la run
      notify.errors++;
      notify.items.push({
        ok: false,
        step: "notify_unhandled",
        error: String(e?.message || e),
      });
    }

    return NextResponse.json(
      {
        ok: r.ok,
        status: r.status,
        data: json,
        notify,
      },
      { status: r.ok ? 200 : r.status },
    );
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: "UNHANDLED", details: String(e?.message || e) },
      { status: 500 },
    );
  }
}