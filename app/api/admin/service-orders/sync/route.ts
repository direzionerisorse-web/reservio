// app/api/admin/service-orders/sync/route.ts
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

function mustEnv(name: string) {
  const v = process.env[name];
  return v && String(v).trim() ? String(v).trim() : null;
}

function getSupabaseUrl() {
  return (
    mustEnv("SUPABASE_URL") ||
    mustEnv("NEXT_PUBLIC_SUPABASE_URL") ||
    mustEnv("NEXT_PUBLIC_SUPABASE_PROJECT_URL")
  );
}

function getAnonKey() {
  return mustEnv("SUPABASE_ANON_KEY") || mustEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
}

function getServiceRoleKey() {
  return mustEnv("SUPABASE_SERVICE_ROLE_KEY");
}

function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  const raw = String(cookieHeader || "");
  if (!raw) return out;

  const parts = raw
    .split(";")
    .map((p) => p.trim())
    .filter(Boolean);

  for (const p of parts) {
    const idx = p.indexOf("=");
    if (idx <= 0) continue;
    const k = p.slice(0, idx).trim();
    const v = p.slice(idx + 1).trim();
    if (!k) continue;
    out[k] = v;
  }
  return out;
}

function extractBearerToken(req: NextRequest): string {
  // 1) Authorization: Bearer <token>
  const auth = req.headers.get("authorization");
  if (auth && /^Bearer\s+/i.test(auth)) {
    const t = auth.replace(/^Bearer\s+/i, "").trim();
    if (t) return t;
  }

  // 2) Cookie: sb-access-token=<token>
  const cookies = parseCookieHeader(req.headers.get("cookie"));
  const direct = cookies["sb-access-token"];
  if (direct) return decodeURIComponent(direct);

  // 3) Cookie: sb-<projectref>-auth-token=<urlencoded json>
  const authTokenCookieKey = Object.keys(cookies).find((k) => /^sb-.*-auth-token$/i.test(k));
  if (authTokenCookieKey) {
    const raw = cookies[authTokenCookieKey];
    try {
      const decoded = decodeURIComponent(raw);
      const obj = JSON.parse(decoded);
      const t =
        obj?.access_token ||
        obj?.currentSession?.access_token ||
        obj?.session?.access_token ||
        "";
      if (t && typeof t === "string") return t.trim();
    } catch {
      // ignore
    }
  }

  return "";
}

function safeStr(v: unknown, max = 1600) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  return s.length > max ? s.slice(0, max) : s;
}

function isValidUuid(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

function isISODate(v: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function clampInt(n: any) {
  const x = Number.isFinite(n) ? Number(n) : parseInt(String(n || "0"), 10);
  if (!Number.isFinite(x)) return 0;
  return Math.max(0, Math.floor(x));
}

function normalizeRequestId(raw: unknown) {
  const s = safeStr(raw, 160);
  if (!s) return "";
  // Evita spazi/robe strane, ma non essere troppo aggressivo
  return s.replace(/\s+/g, " ").trim();
}

function getRequestId(req: NextRequest, body: any): string {
  // 1) Header standard / idempotency
  const h1 = req.headers.get("x-request-id");
  const h2 = req.headers.get("x-idempotency-key");
  const h3 = req.headers.get("idempotency-key");
  const fromHeader = normalizeRequestId(h1 || h2 || h3);

  // 2) Body (se client lo manda)
  const fromBody = normalizeRequestId(body?.request_id);

  const picked = fromHeader || fromBody;
  if (picked) return picked;

  // 3) Fallback (server-generated)
  try {
    return crypto.randomUUID();
  } catch {
    // ultra fallback
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
}

/**
 * Enterprise 2030 (Dev-only): idempotency telemetry
 * - No request_id in chiaro (solo hash corto)
 * - No impatto in produzione
 */
function devIdempoHashShort(raw: string) {
  const s = safeStr(raw, 256);
  if (!s) return "";
  return crypto.createHash("sha256").update(s, "utf8").digest("hex").slice(0, 12);
}

function devIdempoBump(params: {
  endpoint: string;
  restaurant_id: string;
  request_id?: string | null;
  deduped: boolean;
  hit_type?: "normal" | "idempotent" | "dedupe";
}) {
  if (process.env.NODE_ENV === "production") return;

  const endpoint = safeStr(params.endpoint, 80) || "unknown";
  const restaurant_id = safeStr(params.restaurant_id, 80) || "unknown";
  const rid_hash = params.request_id ? devIdempoHashShort(params.request_id) : "";
  const deduped = !!params.deduped;
  const hit_type = params.hit_type || (deduped ? "idempotent" : "normal");

  try {
    const g = globalThis as any;
    if (!g.__WEPAX_IDEMPO__) {
      g.__WEPAX_IDEMPO__ = { hits: 0, dedupes: 0, byEndpoint: {} as Record<string, { hits: number; dedupes: number }> };
    }
    g.__WEPAX_IDEMPO__.hits = clampInt(g.__WEPAX_IDEMPO__.hits) + 1;
    if (deduped) g.__WEPAX_IDEMPO__.dedupes = clampInt(g.__WEPAX_IDEMPO__.dedupes) + 1;

    const cur = g.__WEPAX_IDEMPO__.byEndpoint?.[endpoint] || { hits: 0, dedupes: 0 };
    cur.hits = clampInt(cur.hits) + 1;
    if (deduped) cur.dedupes = clampInt(cur.dedupes) + 1;
    g.__WEPAX_IDEMPO__.byEndpoint[endpoint] = cur;

    // Log minimale: niente PII, niente request_id in chiaro
    console.debug("[idempo]", {
      endpoint,
      restaurant_id,
      rid_hash: rid_hash || null,
      deduped,
      hit_type,
      counters: {
        hits: g.__WEPAX_IDEMPO__.hits,
        dedupes: g.__WEPAX_IDEMPO__.dedupes,
        endpoint_hits: cur.hits,
        endpoint_dedupes: cur.dedupes,
      },
    });
  } catch {
    // Non deve mai rompere l'endpoint
  }
}

type SyncPayload = {
  restaurant_id: string;
  service_date: string;

  // idempotenza (opzionale)
  request_id?: string;

  // “evento”
  event_type?: string;
  event_time?: string;
  location?: string;

  // pax
  adults?: number;
  children?: number;

  // referente
  contact_name?: string;
  contact_phone?: string;

  // contenuti
  menu?: string;
  drinks?: string;

  // per reparto
  dept_tasks?: Record<string, string>;

  // interno
  recommendations?: string;
  internal_notes?: string;
};

function fmtDateIT(iso: string) {
  const [y, m, d] = iso.split("-").map((v) => parseInt(v, 10));
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function normalizeTimeHHMM(v: string | undefined | null) {
  const s = String(v || "").trim();
  if (!s) return "";
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return s;
  const hh = String(m[1]).padStart(2, "0");
  const mm = String(m[2]).padStart(2, "0");
  return `${hh}:${mm}`;
}

function buildOrderTitle(p: SyncPayload) {
  const who = safeStr(p.contact_name, 80) || "Cliente";
  const type = safeStr(p.event_type, 60);
  if (type) return safeStr(`Evento: ${type} · ${who}`, 80);
  return safeStr(`Ordine di servizio · ${who}`, 80);
}

function buildOrderMessage(p: SyncPayload) {
  const dateLabel = fmtDateIT(p.service_date);
  const time = normalizeTimeHHMM(p.event_time);
  const place = safeStr(p.location, 120) || "—";
  const type = safeStr(p.event_type, 120) || "—";

  const adults = clampInt(p.adults);
  const children = clampInt(p.children);
  const total = adults + children;

  const refName = safeStr(p.contact_name, 120);
  const refPhone = safeStr(p.contact_phone, 40);

  const lines: string[] = [];
  lines.push(`ORDINE DI SERVIZIO · ${p.service_date}`);
  lines.push(dateLabel);
  lines.push("");

  lines.push(`Evento: ${type}`);
  if (time) lines.push(`Ora: ${time}`);
  lines.push(`Luogo: ${place}`);
  lines.push(`Persone: ${total} (adulti ${adults}${children ? ` + bimbi ${children}` : ""})`);
  lines.push("");

  if (refName || refPhone) {
    lines.push(`Referente: ${refName || "—"}${refPhone ? ` · ${refPhone}` : ""}`);
    lines.push("");
  }

  if (safeStr(p.menu, 5000)) {
    lines.push("MENU");
    lines.push(safeStr(p.menu, 5000));
    lines.push("");
  }

  if (safeStr(p.drinks, 5000)) {
    lines.push("BEVANDE");
    lines.push(safeStr(p.drinks, 5000));
    lines.push("");
  }

  // Reparti: testo “pulito” (solo se c’è qualcosa)
  const tasks = p.dept_tasks && typeof p.dept_tasks === "object" ? p.dept_tasks : null;
  if (tasks) {
    const entries = Object.entries(tasks).filter(([, v]) => safeStr(v, 2000));
    if (entries.length) {
      lines.push("ISTRUZIONI PER REPARTI");
      for (const [deptId, txt] of entries.slice(0, 12)) {
        lines.push("");
        lines.push(`• Reparto ${deptId}`);
        lines.push(safeStr(txt, 2000));
      }
      lines.push("");
    }
  }

  const rec = safeStr(p.recommendations, 4000);
  const notes = safeStr(p.internal_notes, 4000);
  if (rec || notes) {
    lines.push("NOTE INTERNE");
    if (rec) {
      lines.push("");
      lines.push("Raccomandazioni:");
      lines.push(rec);
    }
    if (notes) {
      lines.push("");
      lines.push("Note:");
      lines.push(notes);
    }
  }

  return lines.join("\n").trim();
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as SyncPayload | null;

    const restaurantId = String(body?.restaurant_id || "").trim();
    const serviceDate = String(body?.service_date || "").trim();

    if (!restaurantId || !isValidUuid(restaurantId)) {
      return NextResponse.json({ ok: false, error: "Ristorante mancante o non valido." }, { status: 400 });
    }
    if (!serviceDate || !isISODate(serviceDate)) {
      return NextResponse.json({ ok: false, error: "Data non valida." }, { status: 400 });
    }

    const url = getSupabaseUrl();
    const anonKey = getAnonKey();
    const serviceKey = getServiceRoleKey();
    if (!url || !anonKey || !serviceKey) {
      return NextResponse.json({ ok: false, error: "Configurazione server incompleta." }, { status: 500 });
    }

    // Auth (fail-closed)
    const token = extractBearerToken(req);
    if (!token) {
      return NextResponse.json({ ok: false, error: "Accesso non autorizzato." }, { status: 401 });
    }

    const authClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: userData, error: userErr } = await authClient.auth.getUser();
    const user = userData?.user ?? null;
    if (userErr || !user?.id) {
      return NextResponse.json({ ok: false, error: "Accesso non autorizzato." }, { status: 401 });
    }

    // Admin client (service role) + membership gate
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "X-Client-Info": "wepax-admin-service-orders-sync" } },
    });

    const { data: mem, error: memErr } = await admin
      .from("restaurant_members")
      .select("user_id,restaurant_id,role")
      .eq("restaurant_id", restaurantId)
      .eq("user_id", user.id)
      .maybeSingle();

    const memUserId =
      mem && typeof (mem as { user_id?: unknown }).user_id === "string"
        ? String((mem as { user_id: string }).user_id)
        : "";

    if (memErr || !memUserId) {
      return NextResponse.json({ ok: false, error: "Permesso negato per questo ristorante." }, { status: 403 });
    }

    const requestId = getRequestId(req, body);

    // ====== IDEMPOTENZA HARD: se già creato con questo request_id, ritorna quello ======
    if (requestId) {
      const { data: byReq, error: byReqErr } = await admin
        .from("ops_service_orders")
        .select("id")
        .eq("restaurant_id", restaurantId)
        .eq("request_id", requestId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (byReqErr) {
        devIdempoBump({
          endpoint: "admin/service-orders/sync",
          restaurant_id: restaurantId,
          request_id: requestId,
          deduped: false,
          hit_type: "normal",
        });
        return NextResponse.json({ ok: false, error: "Errore verifica idempotenza ordine." }, { status: 500 });
      }

      const byReqId =
        byReq && typeof (byReq as { id?: unknown }).id === "string"
          ? String((byReq as { id: string }).id)
          : "";

      if (byReqId) {
        devIdempoBump({
          endpoint: "admin/service-orders/sync",
          restaurant_id: restaurantId,
          request_id: requestId,
          deduped: true,
          hit_type: "idempotent",
        });
        return NextResponse.json({
          ok: true,
          order_id: byReqId,
          order: { id: byReqId },
          idempotent: true,
        });
      }
    }

    const adults = clampInt(body?.adults);
    const children = clampInt(body?.children);
    const total = adults + children;

    const time = normalizeTimeHHMM(body?.event_time);

    const targets = {
      kind: "staff_service_order_v2",
      source: "staff_service_orders",
      service_date: serviceDate,
      event_type: safeStr(body?.event_type, 140) || null,
      event_time: time || null,
      location: safeStr(body?.location, 140) || null,
      guests_total: total,
      guests_adults: adults,
      guests_children: children,
      contact: {
        full_name: safeStr(body?.contact_name, 120) || null,
        phone: safeStr(body?.contact_phone, 40) || null,
      },
    };

    const now = new Date().toISOString();
    const title = buildOrderTitle({
      ...body,
      restaurant_id: restaurantId,
      service_date: serviceDate,
      adults,
      children,
    });
    const message = buildOrderMessage({
      ...body,
      restaurant_id: restaurantId,
      service_date: serviceDate,
      adults,
      children,
      event_time: time,
    });

    const dedupTargets = {
      kind: "staff_service_order_v2",
      source: "staff_service_orders",
    };

    // Dedup soft: stesso giorno + stessa “kind”
    const { data: existing, error: exErr } = await admin
      .from("ops_service_orders")
      .select("id,created_at")
      .eq("restaurant_id", restaurantId)
      .eq("service_date", serviceDate)
      .contains("targets", dedupTargets)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (exErr) {
      devIdempoBump({
        endpoint: "admin/service-orders/sync",
        restaurant_id: restaurantId,
        request_id: requestId || null,
        deduped: false,
        hit_type: "normal",
      });
      // Non failiamo “a caso”: diamo errore chiaro
      return NextResponse.json({ ok: false, error: "Errore ricerca ordine esistente." }, { status: 500 });
    }

    const existingId =
      existing && typeof (existing as { id?: unknown }).id === "string"
        ? String((existing as { id: string }).id)
        : "";

    // Update se esiste
    if (existingId) {
      const { data: updated, error: upErr } = await admin
        .from("ops_service_orders")
        .update({
          title,
          message,
          targets,
          actor_user_id: user.id,
          updated_at: now,
        })
        .eq("restaurant_id", restaurantId)
        .eq("id", existingId)
        .select("id")
        .maybeSingle();

      if (upErr) {
        devIdempoBump({
          endpoint: "admin/service-orders/sync",
          restaurant_id: restaurantId,
          request_id: requestId || null,
          deduped: false,
          hit_type: "normal",
        });
        return NextResponse.json({ ok: false, error: upErr.message || "Errore aggiornamento ordine." }, { status: 500 });
      }

      const updatedId =
        updated && typeof (updated as { id?: unknown }).id === "string"
          ? String((updated as { id: string }).id)
          : existingId;

      devIdempoBump({
        endpoint: "admin/service-orders/sync",
        restaurant_id: restaurantId,
        request_id: requestId || null,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json({
        ok: true,
        order_id: updatedId,
        order: { id: updatedId },
      });
    }

    // Insert se non esiste
    const { data: inserted, error: insErr } = await admin
      .from("ops_service_orders")
      .insert({
        restaurant_id: restaurantId,
        service_date: serviceDate,
        status: "open",
        title,
        message,
        targets,
        request_id: requestId || null,
        actor_user_id: user.id,
        created_by_auth_user_id: user.id,
        created_at: now,
        updated_at: now,
      })
      .select("id")
      .maybeSingle();

    if (insErr) {
      const code = String((insErr as any)?.code || "");
      const msg = String((insErr as any)?.message || "");

      // Race: due richieste uguali con stesso request_id
      if (requestId && (code === "23505" || /duplicate key/i.test(msg))) {
        const { data: again, error: againErr } = await admin
          .from("ops_service_orders")
          .select("id")
          .eq("restaurant_id", restaurantId)
          .eq("request_id", requestId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!againErr) {
          const againId =
            again && typeof (again as { id?: unknown }).id === "string"
              ? String((again as { id: string }).id)
              : null;
          if (againId) {
            devIdempoBump({
              endpoint: "admin/service-orders/sync",
              restaurant_id: restaurantId,
              request_id: requestId,
              deduped: true,
              hit_type: "dedupe",
            });
            return NextResponse.json({
              ok: true,
              order_id: againId,
              order: { id: againId },
              idempotent: true,
            });
          }
        }
      }

      devIdempoBump({
        endpoint: "admin/service-orders/sync",
        restaurant_id: restaurantId,
        request_id: requestId || null,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json({ ok: false, error: (insErr as any).message || "Errore creazione ordine." }, { status: 500 });
    }

    const insertedId =
      inserted && typeof (inserted as { id?: unknown }).id === "string"
        ? String((inserted as { id: string }).id)
        : null;

    devIdempoBump({
      endpoint: "admin/service-orders/sync",
      restaurant_id: restaurantId,
      request_id: requestId || null,
      deduped: false,
      hit_type: "normal",
    });
    return NextResponse.json({
      ok: true,
      order_id: insertedId,
      order: insertedId ? { id: insertedId } : null,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Errore imprevisto." }, { status: 500 });
  }
}