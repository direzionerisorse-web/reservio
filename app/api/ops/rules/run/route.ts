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

type SafeJson =
  | null
  | boolean
  | number
  | string
  | SafeJson[]
  | { [key: string]: SafeJson };

type SafeJsonObject = { [key: string]: SafeJson };

type RunnerResultItem = {
  status?: string;
  dedupe_key?: string;
  director_card?: {
    ok?: boolean;
    manual_url?: string;
  } | null;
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

function safeJsonParse(text: string): SafeJson {
  try {
    return JSON.parse(text) as SafeJson;
  } catch {
    return { raw: text };
  }
}

function asObject(value: SafeJson): SafeJsonObject | null {
  if (!value || Array.isArray(value) || typeof value !== "object") return null;
  return value as SafeJsonObject;
}

function isWarnOrCritical(sev: unknown): sev is "warn" | "critical" {
  return sev === "warn" || sev === "critical";
}

function cooldownForSeverity(sev: "warn" | "critical") {
  return sev === "critical" ? 600 : 1800;
}

// ─────────────────────────────────────────────────────────────
// Notify config helpers (minimizza rumore: WhatsApp solo se pronto)
// ─────────────────────────────────────────────────────────────

type NotifyChannels = { telegram?: boolean; whatsapp?: boolean };

type RestaurantNotifyConfig = {
  notifyChannels?: NotifyChannels;
  whatsappProvider?: "twilio" | "webhook" | "disabled";
  whatsappFrom?: string | null;
  twilioAccountSid?: string | null;
  twilioAuthToken?: string | null;
};

function envHas(name: string) {
  const v = (process.env as Record<string, string | undefined>)?.[name];
  return typeof v === "string" && v.trim().length > 0;
}

function deriveNotifyChannels(cfg: RestaurantNotifyConfig | null) {
  const telegram = true;

  const wantsWhatsApp = !!cfg?.notifyChannels?.whatsapp;

  if (!wantsWhatsApp) return { telegram, whatsapp: false };

  const provider = String(cfg?.whatsappProvider || "").toLowerCase();

  if (provider === "disabled") return { telegram, whatsapp: false };

  if (provider === "webhook") {
    return { telegram, whatsapp: envHas("WHATSAPP_WEBHOOK_URL") };
  }

  const hasSid =
    !!(cfg?.twilioAccountSid || "").trim() || envHas("TWILIO_ACCOUNT_SID");
  const hasAuth =
    !!(cfg?.twilioAuthToken || "").trim() || envHas("TWILIO_AUTH_TOKEN");
  const hasFrom =
    !!(cfg?.whatsappFrom || "").trim() || envHas("TWILIO_WHATSAPP_FROM");

  return { telegram, whatsapp: hasSid && hasAuth && hasFrom };
}

async function fetchRestaurantNotifyConfig(
  supabase: ReturnType<typeof createServerClient>,
  restaurantId: string,
): Promise<RestaurantNotifyConfig | null> {
  try {
    const q = await supabase
      .from("restaurant_ai_config")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (q.error || !q.data) return null;

    const row = q.data as Record<string, unknown>;

    const ch = (row.notify_channels ||
      row.notifyChannels ||
      row.channels ||
      row.notify ||
      null) as
      | {
          telegram?: boolean;
          tg?: boolean;
          Telegram?: boolean;
          whatsapp?: boolean;
          wa?: boolean;
          WhatsApp?: boolean;
        }
      | null;

    const notifyChannels: NotifyChannels | undefined = ch
      ? {
          telegram: !!(ch.telegram ?? ch.tg ?? ch.Telegram),
          whatsapp: !!(ch.whatsapp ?? ch.wa ?? ch.WhatsApp),
        }
      : undefined;

    const whatsappProvider = (row.whatsapp_provider ||
      row.whatsappProvider ||
      row.wa_provider ||
      row.waProvider ||
      null) as "twilio" | "webhook" | "disabled" | null;

    const whatsappFrom =
      row.whatsapp_from ||
      row.whatsappFrom ||
      row.twilio_whatsapp_from ||
      row.twilioWhatsAppFrom ||
      row.wa_from ||
      row.waFrom ||
      null;

    const twilioAccountSid =
      row.twilio_account_sid || row.twilioAccountSid || null;
    const twilioAuthToken =
      row.twilio_auth_token || row.twilioAuthToken || null;

    return {
      notifyChannels,
      whatsappProvider: whatsappProvider || undefined,
      whatsappFrom: whatsappFrom ? String(whatsappFrom) : null,
      twilioAccountSid: twilioAccountSid ? String(twilioAccountSid) : null,
      twilioAuthToken: twilioAuthToken ? String(twilioAuthToken) : null,
    };
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────
// OPS RULES: v1 tenant-first → fallback legacy view (public.ops_rules)
// - Fail-closed su actions NON allowlistate
// - DBRaw → normalize → payload safe per runner
// ─────────────────────────────────────────────────────────────

const OPS_ACTION_ALLOWLIST = new Set<string>([
  "haccp_opening",
  "haccp_temps",
  "haccp_closing",
  "haccp_alert",
  "haccp_followup",
  "haccp_override",
  "HACCP_OPENING",
  "HACCP_TEMPS",
  "HACCP_CLOSING",
  "HACCP_ALERT",
  "HACCP_FOLLOWUP",
  "HACCP_OVERRIDE",
]);

function isManualLegacyLabRuleAllowed(params: {
  action: string;
  source: "v1" | "legacy";
  windowKey: string;
}): boolean {
  const action = safeStr(params.action).trim();
  const source = params.source;
  const windowKey = safeStr(params.windowKey).trim();

  return (
    source === "legacy" &&
    action === "" &&
    windowKey.startsWith("manual|card-live-")
  );
}

type NormalizedOpsRule = {
  id: string;
  restaurant_id: string | null;
  action: string;
  title?: string;
  severity?: string | null;
  payload?: unknown;
  source: "v1" | "legacy";
  is_active?: boolean;
  priority?: number | null;
  rule_type?: string | null;
  execution_mode?: string | null;
  confidence?: number | null;
  section?: string | null;
  description?: string | null;
  updated_at?: string | null;
  config_json?: unknown;
};

function normalizeOpsRuleRow(
  raw: Record<string, unknown> | null | undefined,
  source: "v1" | "legacy",
): NormalizedOpsRule | null {
  const id = safeStr(raw?.id).trim().toLowerCase();
  if (!id || !isUuid(id)) return null;

  const restaurant_id = (() => {
    const v = raw?.restaurant_id ?? raw?.restaurantId ?? null;
    const s = typeof v === "string" ? v.trim() : "";
    return s && isUuid(s) ? s : null;
  })();

  const action =
    safeStr(
      raw?.action ??
        raw?.rule_action ??
        raw?.action_key ??
        raw?.kind ??
        raw?.type,
    ).trim() || "";

  const title =
    safeStr(raw?.title ?? raw?.name ?? raw?.label ?? raw?.rule_name).trim() ||
    undefined;

  const severityRaw = raw?.severity ?? raw?.level ?? raw?.sev ?? null;
  const severity =
    typeof severityRaw === "string" ? severityRaw.trim().toLowerCase() : null;

  const payload =
    raw?.payload ?? raw?.payload_json ?? raw?.params ?? raw?.config ?? null;

  const is_active =
    typeof raw?.is_active === "boolean"
      ? raw.is_active
      : typeof raw?.active === "boolean"
        ? raw.active
        : undefined;

  const priority =
    raw?.priority === null || raw?.priority === undefined
      ? null
      : Number(raw.priority);

  const rule_type = raw?.rule_type ?? raw?.type ?? null;
  const execution_mode = raw?.execution_mode ?? raw?.mode ?? null;
  const confidence =
    raw?.confidence === null || raw?.confidence === undefined
      ? null
      : Number.isFinite(Number(raw.confidence))
        ? Number(raw.confidence)
        : null;

  const section = raw?.section ?? raw?.area ?? null;
  const description = raw?.description ?? raw?.desc ?? null;
  const updated_at =
    typeof raw?.updated_at === "string" ? raw.updated_at : null;

  const config_json =
    raw?.config_json ?? raw?.config ?? raw?.payload_json ?? null;

  return {
    id,
    restaurant_id,
    action,
    title,
    severity,
    payload,
    source,
    is_active,
    priority: Number.isFinite(Number(priority)) ? Number(priority) : priority,
    rule_type: typeof rule_type === "string" ? rule_type : null,
    execution_mode:
      typeof execution_mode === "string" ? execution_mode : null,
    confidence,
    section: typeof section === "string" ? section : null,
    description: typeof description === "string" ? description : null,
    updated_at,
    config_json,
  };
}

function actionIsAllowed(action: string): boolean {
  const a = safeStr(action).trim();
  if (!a) return false;
  if (OPS_ACTION_ALLOWLIST.has(a)) return true;
  if (OPS_ACTION_ALLOWLIST.has(a.toLowerCase())) return true;
  if (OPS_ACTION_ALLOWLIST.has(a.toUpperCase())) return true;
  return false;
}

function isRuleActive(rule: NormalizedOpsRule) {
  if (typeof rule.is_active === "boolean") return rule.is_active;
  return true;
}

function tsOrZero(iso: string | null | undefined) {
  if (!iso) return 0;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : 0;
}

function finalizeRules(
  rules: NormalizedOpsRule[],
  restaurantId: string,
  requestedRuleIds: string[],
  limit: number,
) {
  const deduped = new Map<string, NormalizedOpsRule>();

  for (const rule of rules) {
    if (!rule?.id) continue;

    if (rule.restaurant_id !== null && rule.restaurant_id !== restaurantId) {
      continue;
    }

    if (!isRuleActive(rule)) continue;

    const existing = deduped.get(rule.id);

    if (!existing) {
      deduped.set(rule.id, rule);
      continue;
    }

    if (existing.restaurant_id === null && rule.restaurant_id === restaurantId) {
      deduped.set(rule.id, rule);
      continue;
    }

    if (existing.restaurant_id === rule.restaurant_id) {
      const existingPriority =
        typeof existing.priority === "number" ? existing.priority : -Infinity;
      const nextPriority =
        typeof rule.priority === "number" ? rule.priority : -Infinity;

      if (nextPriority > existingPriority) {
        deduped.set(rule.id, rule);
        continue;
      }

      if (nextPriority === existingPriority) {
        const existingTs = tsOrZero(existing.updated_at);
        const nextTs = tsOrZero(rule.updated_at);
        if (nextTs > existingTs) {
          deduped.set(rule.id, rule);
        }
      }
    }
  }

  let out = Array.from(deduped.values());

  if (requestedRuleIds.length > 0) {
    const wanted = new Set(requestedRuleIds);
    out = out.filter((rule) => wanted.has(rule.id));
  }

  out.sort((a, b) => {
    const prA = typeof a.priority === "number" ? a.priority : -Infinity;
    const prB = typeof b.priority === "number" ? b.priority : -Infinity;
    if (prA !== prB) return prB - prA;

    const cfA = typeof a.confidence === "number" ? a.confidence : -Infinity;
    const cfB = typeof b.confidence === "number" ? b.confidence : -Infinity;
    if (cfA !== cfB) return cfB - cfA;

    return tsOrZero(b.updated_at) - tsOrZero(a.updated_at);
  });

  return out.slice(0, limit);
}

async function loadRulesTenantFirst(
  supabase: ReturnType<typeof createServerClient>,
  restaurantId: string,
  includeGlobal: boolean,
  requestedRuleIds: string[],
  limit: number,
): Promise<{
  rules: NormalizedOpsRule[];
  source: "v1" | "legacy" | "none";
  debug: Record<string, unknown>;
}> {
  const dbg: {
    v1: {
      attempted: boolean;
      count: number;
      error: string | null;
      global_error: string | null;
    };
    legacy: {
      attempted: boolean;
      count: number;
      error: string | null;
      global_error: string | null;
    };
  } = {
    v1: { attempted: true, count: 0, error: null, global_error: null },
    legacy: { attempted: false, count: 0, error: null, global_error: null },
  };

  try {
    let tenantQuery = supabase
      .from("ops_rules_v1")
      .select("*")
      .eq("restaurant_id", restaurantId);

    if (requestedRuleIds.length > 0) tenantQuery = tenantQuery.in("id", requestedRuleIds);

    const { data: tenantRows, error: tenantErr } = await tenantQuery.limit(limit);

    if (tenantErr) {
      dbg.v1.error = String((tenantErr as { message?: string })?.message || tenantErr);
    } else {
      const normTenant = (tenantRows || [])
        .map((row: Record<string, unknown>) => normalizeOpsRuleRow(row, "v1"))
        .filter(Boolean) as NormalizedOpsRule[];

      let merged = [...normTenant];

      if (includeGlobal) {
        let globalQuery = supabase
          .from("ops_rules_v1")
          .select("*")
          .is("restaurant_id", null);

        if (requestedRuleIds.length > 0) globalQuery = globalQuery.in("id", requestedRuleIds);

        const { data: globalRows, error: globalErr } = await globalQuery.limit(limit);

        if (globalErr) {
          dbg.v1.global_error = String((globalErr as { message?: string })?.message || globalErr);
        } else {
          const normGlobal = (globalRows || [])
            .map((row: Record<string, unknown>) => normalizeOpsRuleRow(row, "v1"))
            .filter(Boolean) as NormalizedOpsRule[];

          merged = [...merged, ...normGlobal];
        }
      }

      const finalized = finalizeRules(
        merged,
        restaurantId,
        requestedRuleIds,
        limit,
      );

      dbg.v1.count = finalized.length;

      if (finalized.length > 0) {
        return { rules: finalized, source: "v1", debug: dbg };
      }
    }
  } catch (e: unknown) {
    dbg.v1.error = String((e as { message?: string })?.message || e);
  }

  dbg.legacy.attempted = true;

  try {
    let tenantLegacyQuery = supabase
      .from("ops_rules")
      .select("*")
      .eq("restaurant_id", restaurantId);

    if (requestedRuleIds.length > 0) {
      tenantLegacyQuery = tenantLegacyQuery.in("id", requestedRuleIds);
    }

    const { data: legacyRows, error: legacyErr } = await tenantLegacyQuery.limit(limit);

    if (legacyErr) {
      dbg.legacy.error = String((legacyErr as { message?: string })?.message || legacyErr);
      return { rules: [], source: "none", debug: dbg };
    }

    let mergedLegacy = (legacyRows || [])
      .map((row: Record<string, unknown>) => normalizeOpsRuleRow(row, "legacy"))
      .filter(Boolean) as NormalizedOpsRule[];

    if (includeGlobal) {
      let globalLegacyQuery = supabase
        .from("ops_rules")
        .select("*")
        .is("restaurant_id", null);

      if (requestedRuleIds.length > 0) {
        globalLegacyQuery = globalLegacyQuery.in("id", requestedRuleIds);
      }

      const { data: legacyGlobalRows, error: legacyGlobalErr } =
        await globalLegacyQuery.limit(limit);

      if (legacyGlobalErr) {
        dbg.legacy.global_error = String(
          (legacyGlobalErr as { message?: string })?.message || legacyGlobalErr,
        );
      } else {
        const normLegacyGlobal = (legacyGlobalRows || [])
          .map((row: Record<string, unknown>) => normalizeOpsRuleRow(row, "legacy"))
          .filter(Boolean) as NormalizedOpsRule[];

        mergedLegacy = [...mergedLegacy, ...normLegacyGlobal];
      }
    }

    const finalized = finalizeRules(
      mergedLegacy,
      restaurantId,
      requestedRuleIds,
      limit,
    );

    dbg.legacy.count = finalized.length;

    return {
      rules: finalized,
      source: finalized.length > 0 ? "legacy" : "none",
      debug: dbg,
    };
  } catch (e: unknown) {
    dbg.legacy.error = String((e as { message?: string })?.message || e);
    return { rules: [], source: "none", debug: dbg };
  }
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

    const cookieStore = await cookies();
    const supabase = createServerClient(supabaseUrl, anonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          for (const _cookie of cookiesToSet) {
            // no-op
          }
        },
      },
    });

    const { data: userRes, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userRes?.user?.id) {
      return NextResponse.json(
        { ok: false, error: "UNAUTHENTICATED" },
        { status: 401 },
      );
    }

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

    const { data: sess } = await supabase.auth.getSession();
    const accessToken = sess?.session?.access_token;
    if (!accessToken) {
      return NextResponse.json(
        { ok: false, error: "NO_SESSION_TOKEN" },
        { status: 401 },
      );
    }

    const requestedRuleIds = normalizeRuleIds(body.rule_ids);
    const includeGlobal = safeBool(body.include_global);
    const limit = clampInt(Number(body.limit ?? 50), 1, 200);

    const loaded = await loadRulesTenantFirst(
      supabase,
      restaurantId,
      includeGlobal,
      requestedRuleIds,
      limit,
    );

    if (requestedRuleIds.length > 0 && loaded.rules.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "RULES_NOT_FOUND",
          details: {
            restaurant_id: restaurantId,
            requested_rule_ids: requestedRuleIds,
            source: loaded.source,
            debug: loaded.debug,
          },
        },
        { status: 404 },
      );
    }

    if (loaded.rules.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "NO_RULES_AVAILABLE",
          details: {
            restaurant_id: restaurantId,
            source: loaded.source,
            debug: loaded.debug,
          },
        },
        { status: 409 },
      );
    }

    const currentWindowKey = safeStr(body.window_key).trim();

    const disallowed = loaded.rules
      .filter((rr) => {
        if (actionIsAllowed(rr.action)) return false;

        if (
          isManualLegacyLabRuleAllowed({
            action: rr.action,
            source: rr.source,
            windowKey: currentWindowKey,
          })
        ) {
          return false;
        }

        return true;
      })
      .map((rr) => ({
        id: rr.id,
        action: rr.action,
        source: rr.source,
        title: rr.title ?? null,
      }));

    if (disallowed.length > 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "ACTION_NOT_ALLOWED",
          details: {
            restaurant_id: restaurantId,
            disallowed,
            allowlist: Array.from(OPS_ACTION_ALLOWLIST.values()),
            source: loaded.source,
          },
        },
        { status: 403 },
      );
    }

    const functionsUrl = `${supabaseUrl}/functions/v1/ops-rule-runner`;

    const payload = {
      restaurant_id: restaurantId,
      dry_run: safeBool(body.dry_run),
      window_key: safeStr(body.window_key).trim() || undefined,
      include_global: includeGlobal,
      rule_ids: loaded.rules.map((rule) => rule.id),
      limit,
      rules_source: loaded.source,
      rules: loaded.rules,
      action_allowlist: Array.from(OPS_ACTION_ALLOWLIST.values()),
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
    const jsonRaw = safeJsonParse(text);
    const json = asObject(jsonRaw);

    const notify: {
      attempted: number;
      sent: number;
      skipped_or_not_applicable: number;
      errors: number;
      items: Array<Record<string, unknown>>;
      channels: { telegram: boolean; whatsapp: boolean };
    } = {
      attempted: 0,
      sent: 0,
      skipped_or_not_applicable: 0,
      errors: 0,
      items: [],
      channels: { telegram: true, whatsapp: false },
    };

    try {
      const runnerOk = json?.ok === true;
      const dryRun = !!payload.dry_run;

      const cfg = await fetchRestaurantNotifyConfig(supabase, restaurantId);
      const channels = deriveNotifyChannels(cfg);
      notify.channels = {
        telegram: !!channels.telegram,
        whatsapp: !!channels.whatsapp,
      };

      const resultsRaw = json?.results;
      const results: RunnerResultItem[] = Array.isArray(resultsRaw)
        ? resultsRaw as RunnerResultItem[]
        : [];

      if (r.ok && runnerOk && !dryRun) {
        const origin = new URL(req.url).origin;

        for (const item of results) {
          const status = safeStr(item?.status).trim();
          const dedupeKey = safeStr(item?.dedupe_key).trim();
          const cardOk = !!item?.director_card?.ok;

          if (status !== "ok" || !cardOk || !dedupeKey) {
            notify.skipped_or_not_applicable++;
            continue;
          }

          notify.attempted++;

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
              error: String(
                (cardErr as { message?: string })?.message ||
                  cardErr ||
                  "CARD_NOT_FOUND",
              ),
            });
            continue;
          }

          const sev = cardRow?.severity;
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
          const title =
            safeStr(cardRow?.title).trim() || "Direttore: avviso";
          const message =
            safeStr(cardRow?.summary).trim() ||
            "Serve un controllo operativo in sala.";

          const cta = asObject((cardRow?.cta_json ?? null) as SafeJson);
          const manualUrl =
            safeStr(cta?.href).trim() ||
            safeStr(item?.director_card?.manual_url).trim() ||
            "";

          const notifyPayload = {
            restaurantId,
            kind: "DIRECTOR_CARD",
            severity: sev,
            title,
            message,
            channels: {
              telegram: true,
              whatsapp: notify.channels.whatsapp,
            },
            meta: {
              dedup_key: dedupeKey,
              cooldown_seconds: cooldownSeconds,
              card_id: String(cardRow?.id ?? ""),
              manual_url: manualUrl || null,
              source: "ops-rule-runner",
            },
          };

          const directorSecret = (process.env.DIRECTOR_NOTIFIER_SECRET || "").trim();
          const nr = await fetch(`${origin}/api/notify/director`, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              ...(directorSecret ? { "x-director-secret": directorSecret } : {}),
            },
            body: JSON.stringify(notifyPayload),
          });

          const nText = await nr.text().catch(() => "");
          const nJsonRaw = safeJsonParse(nText);
          const nJson = asObject(nJsonRaw);
          const nOk = nJson?.ok === true;

          if (nr.ok && nOk) {
            notify.sent++;
            notify.items.push({
              dedupe_key: dedupeKey,
              ok: true,
              step: "notify",
              severity: sev,
              status: nr.status,
              channels: notify.channels,
              response: nJsonRaw,
            });
          } else {
            notify.errors++;
            notify.items.push({
              dedupe_key: dedupeKey,
              ok: false,
              step: "notify",
              severity: sev,
              status: nr.status,
              channels: notify.channels,
              response: nJsonRaw,
            });
          }
        }
      }
    } catch (e: unknown) {
      notify.errors++;
      notify.items.push({
        ok: false,
        step: "notify_unhandled",
        error: String((e as { message?: string })?.message || e),
      });
    }

    return NextResponse.json(
      {
        ok: r.ok,
        status: r.status,
        data: jsonRaw,
        notify,
        rules_resolved: {
          source: loaded.source,
          count: loaded.rules.length,
          ids: loaded.rules.map((x) => x.id),
        },
      },
      { status: r.ok ? 200 : r.status },
    );
  } catch (e: unknown) {
    return NextResponse.json(
      {
        ok: false,
        error: "UNHANDLED",
        details: String((e as { message?: string })?.message || e),
      },
      { status: 500 },
    );
  }
}
