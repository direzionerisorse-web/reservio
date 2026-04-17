// supabase/functions/ops-rule-runner/index.ts

/// <reference lib="deno.ns" />

import "@supabase/edge-runtime";
import { createClient } from "@supabase/supabase-js";
import { normalizeDirectorCardUpsert } from "../_shared/director_cards_v1.ts";

type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { [key: string]: Json };

// ─────────────────────────────────────────────────────────────
// Minimal DB typing for this Edge Function (fixes `never` upsert)
// ─────────────────────────────────────────────────────────────

type CardSeverity = "info" | "warn" | "critical";

type OpsDirectorCardInsert = {
  restaurant_id: string;
  status: string;
  priority: number;
  category: string;
  area_id?: string | null;
  related_date?: string | null;
  dedup_key: string;
  valid_from: string;
  valid_to?: string | null;
  created_by: string;
  updated_at?: string;
  title: string;
  summary: string;
  reason?: string | null;
  evidence_json: Json;
  cta_json: Json;
  tags: string[];
  payload_json: Json;
  severity: CardSeverity;
  priority_score: number;
  fingerprint?: string | null;
  cooldown_until?: string | null;
  expires_at?: string | null;
  actions: Json;
  context: Json;
  source_refs: Json;
  last_snapshot_at?: string | null;
};

type OpsRuleExecutionInsert = {
  restaurant_id: string;
  rule_id: string;
  executed_at: string;
  status: string;
  mode_used: string;
  dedupe_key: string;
  input_json: Json;
  result_json: Json;
};

type RestaurantMemberRow = {
  id: string;
  restaurant_id: string;
  auth_user_id: string;
  role: string | null;
};

type OpsRulesRow = {
  id: string;
  restaurant_id: string | null;
  is_active: boolean;
  priority: number | null;
  rule_type: string | null;
  execution_mode: string | null;
  confidence: number | null;
  section: string | null;
  title: string | null;
  description: string | null;
  config_json: Json | null;
  created_at: string | null;
  updated_at: string | null;
  // NOTE: legacy non aveva action garantita; la ricaviamo da config_json se serve
};

type OpsRuleExecutionRow = {
  dedupe_key: string | null;
};

// For v1 rules we intentionally keep it loose (DBRaw → normalize)
type OpsRulesV1Raw = Record<string, any>;

type Database = {
  public: {
    Tables: {
      restaurant_members: {
        Row: RestaurantMemberRow;
        Insert: RestaurantMemberRow;
        Update: Partial<RestaurantMemberRow>;
        Relationships: [];
      };
      ops_rules_v1: {
        Row: OpsRulesV1Raw;
        Insert: Record<string, any>;
        Update: Record<string, any>;
        Relationships: [];
      };
      ops_rule_executions_v1: {
        Row: OpsRuleExecutionRow;
        Insert: OpsRuleExecutionInsert;
        Update: Partial<OpsRuleExecutionInsert>;
        Relationships: [];
      };
      ops_director_cards: {
        Row: { id: string };
        Insert: OpsDirectorCardInsert;
        Update: Partial<OpsDirectorCardInsert>;
        Relationships: [];
      };
    };
    Views: {
      ops_rules: {
        Row: OpsRulesRow;
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

// ─────────────────────────────────────────────────────────────

type RunRequest = {
  restaurant_id?: string;
  dry_run?: boolean;

  window_key?: string;

  rule_ids?: string[];
  limit?: number;

  include_global?: boolean;

  rules_source?: "v1" | "legacy" | "none" | string;
  rules?: unknown;
  action_allowlist?: unknown;
};

type NormalizedOpsRule = {
  id: string;
  restaurant_id: string | null; // null = globale
  is_active: boolean;
  priority: number;
  rule_type: string;
  execution_mode: string;
  confidence: number | null;
  section: string;
  title: string;
  description: string;
  config_json: Json | null;
  updated_at: string | null;
  action: string; // fondamentale per allowlist
  source: "v1" | "legacy";
};

function jsonResponse(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function getEnv(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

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

function computeFallbackWindowKey(): string {
  const iso = new Date().toISOString();
  return `manual|${iso.slice(0, 16)}Z`;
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
    const s = v.trim();
    if (!s) continue;
    if (!isUuid(s)) continue;
    out.push(s.toLowerCase());
  }

  return Array.from(new Set(out));
}

async function requireMembership(params: {
  supabaseUrl: string;
  anonKey: string;
  authHeader: string | null;
  restaurantId: string;
}) {
  const { supabaseUrl, anonKey, authHeader, restaurantId } = params;

  const userClient = createClient<Database>(supabaseUrl, anonKey, {
    global: { headers: authHeader ? { Authorization: authHeader } : {} },
    auth: { persistSession: false },
  });

  const { data: u, error: uErr } = await userClient.auth.getUser();
  if (uErr || !u?.user?.id) {
    return { ok: false as const, reason: "UNAUTHENTICATED" };
  }
  const userId = u.user.id;

  const { data: m, error: mErr } = await userClient
    .from("restaurant_members")
    .select("id,restaurant_id,auth_user_id,role")
    .eq("restaurant_id", restaurantId)
    .eq("auth_user_id", userId)
    .limit(1);

  if (mErr || !m || m.length === 0) {
    return { ok: false as const, reason: "NOT_A_MEMBER" };
  }

  return {
    ok: true as const,
    user_id: userId,
    role: safeStr(m[0]?.role ?? ""),
  };
}

function buildDedupeKey(restaurantId: string, windowKey: string, ruleId: string) {
  return `ruleexec:${restaurantId}:${windowKey}:${ruleId}`;
}

// ─────────────────────────────────────────────────────────────
// Director scoring (canonical 0..100)
// ─────────────────────────────────────────────────────────────

function normalizePriorityScore(raw: unknown): number {
  const r = raw as any;

  const pScore = Number(r?.priority_score);
  if (Number.isFinite(pScore)) return clampInt(pScore, 0, 100);

  const p = Number(r?.priority);
  if (Number.isFinite(p)) return clampInt(p, 0, 100);

  const s = Number(r?.score);
  if (Number.isFinite(s)) return clampInt(s, 0, 100);

  return 50;
}

function pickSeverityFromScore(score: number): CardSeverity {
  if (score >= 80) return "critical";
  if (score >= 40) return "warn";
  return "info";
}

function normalizeCardSeverityMaybe(raw: unknown, score: number): CardSeverity {
  const r = raw as any;
  const sevRaw = r?.severity ?? r?.level ?? r?.sev ?? null;
  const sev = typeof sevRaw === "string" ? sevRaw.trim().toLowerCase() : null;
  if (sev === "critical" || sev === "warn" || sev === "info") return sev;
  return pickSeverityFromScore(score);
}

function buildManualSearch(
  r: Pick<NormalizedOpsRule, "section" | "rule_type" | "title">,
): string {
  const section = safeStr(r.section).trim();
  const ruleType = safeStr(r.rule_type).trim();
  const title = safeStr(r.title).trim();

  const looksTechnicalTitle =
    title.includes(":") ||
    title.includes("|") ||
    title.toLowerCase().includes("playbook") ||
    title.toLowerCase().includes("rule") ||
    title.toLowerCase().includes("test");

  const safeTitle =
    title && !looksTechnicalTitle ? title : "verifica operativa";

  const base = section || safeTitle || ruleType || "operativo";
  return base.length > 80 ? base.slice(0, 80) : base;
}

function buildManualUrl(search: string): string {
  const q = encodeURIComponent(search.trim() || "operativo");
  return `/admin/docs?search=${q}`;
}

function humanizeRuleActionLabel(action: unknown): string {
  const raw = safeStr(action).trim().toLowerCase();
  if (!raw) return "";
  if (raw === "haccp_opening") return "controllo HACCP di apertura";
  if (raw === "haccp_temps") return "controllo temperature HACCP";
  if (raw === "haccp_closing") return "controllo HACCP di chiusura";

  const cleaned = raw.replace(/[_|:-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned || cleaned.includes("rule") || cleaned.includes("playbook")) return "";
  return cleaned;
}

function buildRuleCardCopy(params: {
  ruleRow: Pick<NormalizedOpsRule, "action" | "section" | "title">;
}) {
  const actionLabel = humanizeRuleActionLabel(params.ruleRow.action);
  const section = safeStr(params.ruleRow.section).trim();
  const cleanSection =
    section &&
    !section.includes(":") &&
    !section.toLowerCase().includes("playbook") &&
    !section.toLowerCase().includes("rule")
      ? section.toLowerCase()
      : "";

  const focus = actionLabel || cleanSection || "un controllo del turno";
  const focusLabel = focus.charAt(0).toUpperCase() + focus.slice(1);

  return {
    title: `Da verificare: ${focusLabel}`,
    summary:
      `Serve un controllo rapido su ${focus}. ` +
      "Apri la scheda e vai subito sul punto da confermare.",
    reason:
      "Il sistema ha lasciato questo punto in evidenza per non farlo scivolare durante il turno.",
  };
}

// ─────────────────────────────────────────────────────────────
// ACTION allowlist (fail-closed)
// ─────────────────────────────────────────────────────────────

const DEFAULT_ACTION_ALLOWLIST = new Set<string>([
  "haccp_opening",
  "haccp_temps",
  "haccp_closing",
  "HACCP_OPENING",
  "HACCP_TEMPS",
  "HACCP_CLOSING",
]);

function buildActionAllowlist(input: unknown): Set<string> {
  if (Array.isArray(input)) {
    const s = new Set<string>();
    for (const v of input) {
      const a = safeStr(v).trim();
      if (!a) continue;
      if (a.length > 120) continue;
      s.add(a);
      s.add(a.toLowerCase());
      s.add(a.toUpperCase());
    }
    if (s.size > 0 && s.size <= 200) return s;
  }
  return DEFAULT_ACTION_ALLOWLIST;
}

function actionIsAllowed(action: string, allow: Set<string>) {
  const a = safeStr(action).trim();
  if (!a) return false;
  return allow.has(a) || allow.has(a.toLowerCase()) || allow.has(a.toUpperCase());
}

function isManualLegacyLabRuleAllowed(params: {
  action: string | null | undefined;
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

// ─────────────────────────────────────────────────────────────
// DBRaw → normalize rules
// ─────────────────────────────────────────────────────────────

function normalizeFromV1(raw: any): NormalizedOpsRule | null {
  const id = safeStr(raw?.id).trim().toLowerCase();
  if (!id || !isUuid(id)) return null;

  const restaurant_id_raw = raw?.restaurant_id ?? raw?.restaurantId ?? null;
  const rid = typeof restaurant_id_raw === "string" ? restaurant_id_raw.trim() : "";
  const restaurant_id = rid && isUuid(rid) ? rid : null;

  const is_active =
    typeof raw?.is_active === "boolean"
      ? raw.is_active
      : typeof raw?.active === "boolean"
        ? raw.active
        : true;

  // NOTE: we keep rule priority loose here (for sorting rules), but Director cards
  // are normalized later to canonical 0..100 via normalizePriorityScore().
  const priority = clampInt(
    Number(raw?.priority ?? raw?.priority_score ?? raw?.score ?? 0),
    0,
    9999,
  );

  const rule_type =
    safeStr(raw?.rule_type ?? raw?.type ?? raw?.kind ?? "playbook").trim() ||
    "playbook";

  const execution_mode =
    safeStr(raw?.execution_mode ?? raw?.mode ?? raw?.run_mode ?? "manual").trim() ||
    "manual";

  const confidenceRaw = raw?.confidence ?? raw?.conf ?? null;
  const confidence =
    confidenceRaw === null || confidenceRaw === undefined
      ? null
      : Number.isFinite(Number(confidenceRaw))
        ? Number(confidenceRaw)
        : null;

  const section = safeStr(raw?.section ?? raw?.area ?? raw?.department ?? "").trim();
  const title =
    safeStr(raw?.title ?? raw?.name ?? "Regola operativa").trim() ||
    "Regola operativa";
  const description = safeStr(raw?.description ?? raw?.desc ?? "").trim();

  const config_json =
    (raw?.config_json ??
      raw?.payload_json ??
      raw?.payload ??
      raw?.params ??
      raw?.config ??
      null) as Json | null;

  const updated_at = (typeof raw?.updated_at === "string"
    ? raw.updated_at
    : null) as string | null;

  const action =
    safeStr(raw?.action ?? raw?.rule_action ?? raw?.action_key ?? raw?.key ?? "").trim();

  return {
    id,
    restaurant_id,
    is_active,
    priority,
    rule_type,
    execution_mode,
    confidence,
    section,
    title,
    description,
    config_json: config_json ?? null,
    updated_at,
    action,
    source: "v1",
  };
}

function normalizeFromLegacy(raw: OpsRulesRow): NormalizedOpsRule | null {
  const id = safeStr(raw?.id).trim().toLowerCase();
  if (!id || !isUuid(id)) return null;

  const rid = safeStr(raw?.restaurant_id ?? "").trim();
  const restaurant_id = rid && isUuid(rid) ? rid : null;

  const is_active = typeof raw?.is_active === "boolean" ? raw.is_active : true;

  // NOTE: keep loose here; cards normalize later
  const priority = clampInt(Number(raw?.priority ?? 0), 0, 9999);

  const rule_type = safeStr(raw?.rule_type ?? "playbook").trim() || "playbook";
  const execution_mode =
    safeStr(raw?.execution_mode ?? "manual").trim() || "manual";

  const confidenceRaw = (raw as any)?.confidence ?? null;
  const confidence =
    confidenceRaw === null || confidenceRaw === undefined
      ? null
      : Number.isFinite(Number(confidenceRaw))
        ? Number(confidenceRaw)
        : null;

  const section = safeStr(raw?.section ?? "").trim();
  const title =
    safeStr(raw?.title ?? "Regola operativa").trim() || "Regola operativa";
  const description = safeStr(raw?.description ?? "").trim();
  const config_json = (raw?.config_json ?? null) as Json | null;

  const updated_at = typeof raw?.updated_at === "string" ? raw.updated_at : null;

  const actionFromConfig =
    config_json && typeof config_json === "object" && !Array.isArray(config_json)
      ? safeStr(
          (config_json as any)?.action ??
            (config_json as any)?.rule_action ??
            (config_json as any)?.action_key,
        )
      : "";

  const action = actionFromConfig.trim();

  return {
    id,
    restaurant_id,
    is_active,
    priority,
    rule_type,
    execution_mode,
    confidence,
    section,
    title,
    description,
    config_json,
    updated_at,
    action,
    source: "legacy",
  };
}

function sortRulesTenantFirst(restaurantId: string, rules: NormalizedOpsRule[]) {
  return rules.slice().sort((a, b) => {
    const aTenant = a.restaurant_id === restaurantId ? 0 : 1;
    const bTenant = b.restaurant_id === restaurantId ? 0 : 1;
    if (aTenant !== bTenant) return aTenant - bTenant;

    if (b.priority !== a.priority) return b.priority - a.priority;

    const ad = String(a.updated_at ?? "");
    const bd = String(b.updated_at ?? "");
    return bd.localeCompare(ad);
  });
}

async function loadRulesTenantFirst(params: {
  admin: ReturnType<typeof createClient<Database>>;
  restaurantId: string;
  includeGlobal: boolean;
  limit: number;
  ruleIds: string[];
}) {
  const { admin, restaurantId, includeGlobal, limit, ruleIds } = params;

  const debug: any = {
    v1: { attempted: true, count: 0, error: null as any },
    legacy: { attempted: false, count: 0, error: null as any },
  };

  try {
    let q1 = admin.from("ops_rules_v1").select("*").limit(limit);

    if (ruleIds.length > 0) {
      q1 = q1.in("id", ruleIds);
    } else {
      if (includeGlobal) {
        q1 = q1.or(`restaurant_id.eq.${restaurantId},restaurant_id.is.null`);
      } else {
        q1 = q1.eq("restaurant_id", restaurantId);
      }
    }

    const { data: rawV1, error: v1Err } = await q1;
    if (v1Err) {
      debug.v1.error = String((v1Err as any)?.message || v1Err);
    } else {
      const norm = (rawV1 ?? [])
        .map((r: any) => normalizeFromV1(r))
        .filter(Boolean) as NormalizedOpsRule[];

      const activeOnly = norm.filter((r) => r.is_active);
      debug.v1.count = activeOnly.length;

      if (activeOnly.length > 0) {
        return {
          rules: sortRulesTenantFirst(restaurantId, activeOnly),
          source: "v1" as const,
          debug,
        };
      }
    }
  } catch (e: any) {
    debug.v1.error = String(e?.message || e);
  }

  debug.legacy.attempted = true;

  try {
    let q2 = admin
      .from("ops_rules")
      .select(
        "id,restaurant_id,is_active,priority,rule_type,execution_mode,confidence,section,title,description,config_json,created_at,updated_at",
      )
      .eq("is_active", true)
      .order("priority", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(limit);

    if (ruleIds.length > 0) {
      q2 = q2.in("id", ruleIds);
    } else {
      if (includeGlobal) {
        q2 = q2.or(`restaurant_id.eq.${restaurantId},restaurant_id.is.null`);
      } else {
        q2 = q2.eq("restaurant_id", restaurantId);
      }
    }

    const { data: rawLegacy, error: legacyErr } = await q2;
    if (legacyErr) {
      debug.legacy.error = String((legacyErr as any)?.message || legacyErr);
      return { rules: [] as NormalizedOpsRule[], source: "none" as const, debug };
    }

    const norm = (rawLegacy ?? [])
      .map((r) => normalizeFromLegacy(r))
      .filter(Boolean) as NormalizedOpsRule[];

    const safeFiltered = norm.filter((r) => {
      if (r.restaurant_id === null) return includeGlobal;
      return r.restaurant_id === restaurantId;
    });

    debug.legacy.count = safeFiltered.length;

    return {
      rules: sortRulesTenantFirst(restaurantId, safeFiltered),
      source: safeFiltered.length > 0 ? ("legacy" as const) : ("none" as const),
      debug,
    };
  } catch (e: any) {
    debug.legacy.error = String(e?.message || e);
    return { rules: [] as NormalizedOpsRule[], source: "none" as const, debug };
  }
}

async function upsertDirectorCard(params: {
  admin: ReturnType<typeof createClient<Database>>;
  restaurantId: string;
  dedupKey: string;
  nowIso: string;
  windowKey: string;
  createdBy: string;
  ruleRow: NormalizedOpsRule;
  resultJson: Record<string, Json>;
}) {
  const {
    admin,
    restaurantId,
    dedupKey,
    nowIso,
    windowKey,
    createdBy,
    ruleRow,
    resultJson,
  } = params;

  // Canonical Director scoring: ALWAYS 0..100
  const priorityScore = normalizePriorityScore({ priority: ruleRow.priority });
  const severity = normalizeCardSeverityMaybe(null, priorityScore);

  // Legacy + canonical aligned
  const priority = priorityScore;

  const section = safeStr(ruleRow.section).trim();
  const ruleType = safeStr(ruleRow.rule_type).trim() || "playbook";
  const titleRaw = safeStr(ruleRow.title).trim();

  const manualSearch = buildManualSearch(ruleRow);
  const manualUrl = buildManualUrl(manualSearch);

  const looksTechnicalTitle =
    titleRaw.includes(":") ||
    titleRaw.includes("|") ||
    titleRaw.toLowerCase().includes("playbook") ||
    titleRaw.toLowerCase().includes("rule") ||
    titleRaw.toLowerCase().includes("test");

  const cardCopy = buildRuleCardCopy({
    ruleRow,
  });

  const cardTitle =
    titleRaw && !looksTechnicalTitle
      ? titleRaw
      : cardCopy.title;

  const cardSummary = cardCopy.summary;

  const reason = cardCopy.reason;

  const evidenceJson: Json = [
    {
      kind: "ops_rule_execution",
      at: nowIso,
      window_key: windowKey,
      execution_dedup_key: dedupKey,
      rule: {
        id: ruleRow.id,
        title: cardTitle,
        section: section || null,
        rule_type: ruleType,
        execution_mode: safeStr(ruleRow.execution_mode),
        confidence: ruleRow.confidence ?? null,
        priority,
        action: safeStr(ruleRow.action) || null,
        source: ruleRow.source,
      },
      result: resultJson,
    },
  ];

  const ctaJson: Json = {
    href: manualUrl,
    type: "link",
    label: "Apri Manuale",
  };

  const tags: string[] = Array.from(
    new Set(
      [
        "director",
        "regole",
        "manuale",
        severity,
        section ? `reparto:${section}` : null,
        `tipo:${ruleType}`,
        `window:${windowKey}`,
        ruleRow.action ? `action:${safeStr(ruleRow.action).toLowerCase()}` : null,
        `rulesrc:${ruleRow.source}`,
      ].filter(Boolean) as string[],
    ),
  );

  const payloadJson: Json = {
    kind: "ops_rule_execution",
    rule_id: ruleRow.id,
    dedup_key: dedupKey,
    window_key: windowKey,
    manual: { search: manualSearch, url: manualUrl },
    action: safeStr(ruleRow.action),
    result: resultJson,
  };

  const actions: Json = [
    { type: "link", label: "Apri schede Direttore", href: "/admin/director" },
    {
      type: "link",
      label: "Apri Manuale",
      href: manualUrl,
      hint: `Cerca: ${manualSearch}`,
    },
  ];

  const context: Json = {
    restaurant_id: restaurantId,
    area_id: null,
    section: section || null,
    source: "ops-rule-runner",
  };

  const sourceRefs: Json = [
    { kind: ruleRow.source === "v1" ? "ops_rules_v1" : "ops_rules", id: ruleRow.id },
    { kind: "ops_rule_executions_v1", dedup_key: dedupKey },
  ];

  const row: OpsDirectorCardInsert = normalizeDirectorCardUpsert({
    restaurant_id: restaurantId,
    status: "open",
    priority,
    category: "ops",
    area_id: null,
    related_date: null,
    dedup_key: dedupKey,
    valid_from: nowIso,
    valid_to: null,
    created_by: createdBy,
    updated_at: nowIso,
    title: cardTitle,
    summary: cardSummary,
    reason: reason || null,
    evidence_json: evidenceJson,
    cta_json: ctaJson,
    tags,
    payload_json: payloadJson,
    severity,
    priority_score: priorityScore,
    fingerprint: `fp:rule:${ruleRow.source}:${ruleRow.id}`,
    cooldown_until: null,
    expires_at: null,
    actions,
    context,
    source_refs: sourceRefs,
    last_snapshot_at: nowIso,
  });

  const { error } = await admin
    .from("ops_director_cards")
    .upsert(row, { onConflict: "restaurant_id,dedup_key" });

  if (error) {
    return {
      ok: false as const,
      error: String((error as any)?.message || error),
      code: String((error as any)?.code || ""),
    };
  }

  return {
    ok: true as const,
    manual_url: manualUrl,
    manual_search: manualSearch,
  };
}

Deno.serve(async (req: Request) => {
  try {
    if (req.method !== "POST") {
      return jsonResponse(405, { ok: false, error: "METHOD_NOT_ALLOWED" });
    }

    const supabaseUrl = getEnv("SUPABASE_URL");
    const anonKey = getEnv("SUPABASE_ANON_KEY");
    const serviceRoleKey = getEnv("SUPABASE_SERVICE_ROLE_KEY");

    const authHeader = req.headers.get("authorization");

    let body: RunRequest = {};
    try {
      body = (await req.json()) as RunRequest;
    } catch {
      body = {};
    }

    const restaurantId = safeStr(body.restaurant_id).trim();
    if (!restaurantId) {
      return jsonResponse(400, { ok: false, error: "MISSING_RESTAURANT_ID" });
    }

    const mem = await requireMembership({
      supabaseUrl,
      anonKey,
      authHeader,
      restaurantId,
    });
    if (!mem.ok) {
      const status = mem.reason === "UNAUTHENTICATED" ? 401 : 403;
      return jsonResponse(status, { ok: false, error: mem.reason });
    }

    const dryRun = safeBool(body.dry_run);
    const windowKey =
      safeStr(body.window_key).trim() || computeFallbackWindowKey();
    const includeGlobal = safeBool(body.include_global);

    const limit = clampInt(Number(body.limit ?? 50), 1, 200);
    const ruleIds = normalizeRuleIds(body.rule_ids);

    const admin = createClient<Database>(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    const actionAllowlist = buildActionAllowlist(body.action_allowlist);

    let resolvedRules: NormalizedOpsRule[] = [];
    let rulesSourceUsed: "v1" | "legacy" | "none" = "none";
    let rulesDebug: any = null;

    if (Array.isArray(body.rules)) {
      const normFromPayload = (body.rules as any[])
        .map((r) => {
          const id = safeStr(r?.id).trim().toLowerCase();
          if (!id || !isUuid(id)) return null;

          const rid = safeStr(r?.restaurant_id ?? r?.restaurantId ?? "").trim();
          const restaurant_id = rid && isUuid(rid) ? rid : null;

          const rr: NormalizedOpsRule = {
            id,
            restaurant_id,
            is_active: typeof r?.is_active === "boolean" ? r.is_active : true,
            priority: clampInt(Number(r?.priority ?? 0), 0, 9999),
            rule_type: safeStr(r?.rule_type ?? "playbook").trim() || "playbook",
            execution_mode: safeStr(r?.execution_mode ?? "manual").trim() || "manual",
            confidence:
              r?.confidence === null || r?.confidence === undefined
                ? null
                : Number.isFinite(Number(r.confidence))
                  ? Number(r.confidence)
                  : null,
            section: safeStr(r?.section ?? "").trim(),
            title:
              safeStr(r?.title ?? "Regola operativa").trim() || "Regola operativa",
            description: safeStr(r?.description ?? "").trim(),
            config_json:
              (r?.config_json ?? r?.payload ?? r?.config ?? null) as Json | null,
            updated_at: typeof r?.updated_at === "string" ? r.updated_at : null,
            action: safeStr(r?.action ?? "").trim(),
            source: safeStr(r?.source).toLowerCase() === "legacy" ? "legacy" : "v1",
          };

          return rr;
        })
        .filter(Boolean) as NormalizedOpsRule[];

      const safeTenant = normFromPayload.filter((r) => {
        if (!r.is_active) return false;
        if (ruleIds.length > 0 && !ruleIds.includes(r.id)) return false;
        if (r.restaurant_id === null) return includeGlobal;
        return r.restaurant_id === restaurantId;
      });

      resolvedRules = sortRulesTenantFirst(restaurantId, safeTenant);
      const hinted = safeStr(body.rules_source).toLowerCase();
      rulesSourceUsed = hinted === "legacy" ? "legacy" : "v1";
      rulesDebug = { from_payload: true, hinted_source: body.rules_source ?? null };
    } else {
      const loaded = await loadRulesTenantFirst({
        admin,
        restaurantId,
        includeGlobal,
        limit,
        ruleIds,
      });
      resolvedRules = loaded.rules;
      rulesSourceUsed =
        loaded.source === "v1"
          ? "v1"
          : loaded.source === "legacy"
            ? "legacy"
            : "none";
      rulesDebug = loaded.debug;
    }

    if (ruleIds.length > 0 && resolvedRules.length === 0) {
      return jsonResponse(404, {
        ok: false,
        error: "RULES_NOT_FOUND",
        details: {
          restaurant_id: restaurantId,
          requested_rule_ids: ruleIds,
          source: rulesSourceUsed,
          debug: rulesDebug,
        },
      });
    }

    if (resolvedRules.length === 0) {
      return jsonResponse(409, {
        ok: false,
        error: "NO_RULES_AVAILABLE",
        details: {
          restaurant_id: restaurantId,
          source: rulesSourceUsed,
          debug: rulesDebug,
        },
      });
    }

    const disallowed = resolvedRules
      .filter((r) => {
        if (actionIsAllowed(r.action, actionAllowlist)) return false;

        if (
          isManualLegacyLabRuleAllowed({
            action: r.action,
            source: r.source,
            windowKey,
          })
        ) {
          return false;
        }

        return true;
      })
      .map((r) => ({
        id: r.id,
        action: r.action || null,
        title: r.title || null,
        source: r.source,
      }));

    if (disallowed.length > 0) {
      return jsonResponse(403, {
        ok: false,
        error: "ACTION_NOT_ALLOWED",
        details: {
          restaurant_id: restaurantId,
          disallowed,
          source: rulesSourceUsed,
        },
      });
    }

    const ordered = resolvedRules;

    const nowIso = new Date().toISOString();
    const results: Array<Record<string, unknown>> = [];

    const candidateKeys: string[] = [];
    const existingKeys = new Set<string>();

    for (const r of ordered) {
      const ruleId = safeStr(r.id).trim().toLowerCase();
      if (!ruleId || !isUuid(ruleId)) continue;
      candidateKeys.push(buildDedupeKey(restaurantId, windowKey, ruleId));
    }

    if (!dryRun && candidateKeys.length > 0) {
      const { data: exRows, error: exErr } = await admin
        .from("ops_rule_executions_v1")
        .select("dedupe_key")
        .eq("restaurant_id", restaurantId)
        .in("dedupe_key", candidateKeys);

      if (exErr) {
        return jsonResponse(500, {
          ok: false,
          error: "DEDUPE_PRECHECK_FAILED",
          details: String((exErr as any)?.message || exErr),
        });
      }

      for (const row of exRows ?? []) {
        const k = safeStr((row as any)?.dedupe_key ?? "").trim();
        if (k) existingKeys.add(k);
      }
    }

    let countOk = 0;
    let countDry = 0;
    let countDeduped = 0;
    let countErr = 0;

    for (const r of ordered) {
      const ruleId = safeStr(r.id).trim().toLowerCase();
      if (!ruleId || !isUuid(ruleId)) continue;

      const dedupeKey = buildDedupeKey(restaurantId, windowKey, ruleId);

      if (!dryRun && existingKeys.has(dedupeKey)) {
        results.push({
          rule_id: ruleId,
          dedupe_key: dedupeKey,
          status: "deduped",
          deduped: true,
          error: null,
        });
        countDeduped++;
        continue;
      }

      const resultJson: Record<string, Json> = {
        at: nowIso,
        note: "Rule runner stub: evaluated rule, no business action executed yet.",
        rule: {
          id: ruleId,
          title: safeStr(r.title),
          section: safeStr(r.section),
          rule_type: safeStr(r.rule_type),
          execution_mode: safeStr(r.execution_mode),
          confidence: r.confidence ?? null,
          priority: r.priority ?? null,
          action: safeStr(r.action),
          source: r.source,
        },
      };

      if (!dryRun) {
        const skipExecutionInsert =
          isManualLegacyLabRuleAllowed({
            action: r.action,
            source: r.source,
            windowKey,
          });

        if (skipExecutionInsert) {
          const createdBy = `auth:${mem.user_id}`;
          const cardRes = await upsertDirectorCard({
            admin,
            restaurantId,
            dedupKey: dedupeKey,
            nowIso,
            windowKey,
            createdBy,
            ruleRow: r,
            resultJson: {
              ...resultJson,
              note:
                "Manual legacy lab run: execution log skipped to avoid schema mismatch on ops_rule_executions_v1.",
            },
          });

          results.push({
            rule_id: ruleId,
            dedupe_key: dedupeKey,
            status: "ok",
            deduped: false,
            execution_log_skipped: true,
            director_card: cardRes.ok
              ? {
                  ok: true,
                  manual_url: cardRes.manual_url,
                  manual_search: cardRes.manual_search,
                }
              : { ok: false, error: cardRes.error, code: cardRes.code },
          });

          if (cardRes.ok) {
            countOk++;
            existingKeys.add(dedupeKey);
          } else {
            countErr++;
          }
          continue;
        }

        const insertPayload: OpsRuleExecutionInsert = {
          restaurant_id: restaurantId,
          rule_id: ruleId,
          executed_at: nowIso,
          status: "ok",
          mode_used: safeStr(r.execution_mode || "manual"),
          dedupe_key: dedupeKey,
          input_json: {
            window_key: windowKey,
            include_global: includeGlobal,
            rules_source: rulesSourceUsed,
          },
          result_json: resultJson,
        };

        const { error: insErr } = await admin
          .from("ops_rule_executions_v1")
          .insert(insertPayload);

        if (insErr) {
          const code = String((insErr as any)?.code || "");
          const msg = String((insErr as any)?.message || insErr);
          const deduped =
            code === "23505" || msg.toLowerCase().includes("duplicate");

          results.push({
            rule_id: ruleId,
            dedupe_key: dedupeKey,
            status: deduped ? "deduped" : "error",
            deduped,
            error: deduped ? null : msg,
          });

          if (deduped) countDeduped++;
          else countErr++;
          continue;
        }

        const createdBy = `auth:${mem.user_id}`;
        const cardRes = await upsertDirectorCard({
          admin,
          restaurantId,
          dedupKey: dedupeKey,
          nowIso,
          windowKey,
          createdBy,
          ruleRow: r,
          resultJson,
        });

        results.push({
          rule_id: ruleId,
          dedupe_key: dedupeKey,
          status: "ok",
          deduped: false,
          director_card: cardRes.ok
            ? {
                ok: true,
                manual_url: cardRes.manual_url,
                manual_search: cardRes.manual_search,
              }
            : { ok: false, error: cardRes.error, code: cardRes.code },
        });

        countOk++;
        existingKeys.add(dedupeKey);
        continue;
      }

      results.push({
        rule_id: ruleId,
        dedupe_key: dedupeKey,
        status: "dry_run",
        deduped: false,
      });
      countDry++;
    }

    return jsonResponse(200, {
      ok: true,
      restaurant_id: restaurantId,
      window_key: windowKey,
      dry_run: dryRun,
      include_global: includeGlobal,
      rules_source_used: rulesSourceUsed,
      rules_loaded: ordered.length,
      summary: {
        ok: countOk,
        deduped: countDeduped,
        dry_run: countDry,
        error: countErr,
      },
      results,
    });
  } catch (e) {
    return jsonResponse(500, {
      ok: false,
      error: "UNHANDLED",
      details: String((e as any)?.message || e),
    });
  }
});
