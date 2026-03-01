// supabase/functions/ops-rule-runner/index.ts

/// <reference lib="deno.ns" />

import "@supabase/edge-runtime";
import { createClient } from "@supabase/supabase-js";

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
  updated_at?: string; // may be NOT NULL in your schema; we set it anyway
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
  rule_id: string; // uuid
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
  id: string; // uuid (view)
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
};

type OpsRuleExecutionRow = {
  dedupe_key: string | null;
};

type Database = {
  public: {
    Tables: {
      restaurant_members: {
        Row: RestaurantMemberRow;
        Insert: RestaurantMemberRow; // ok: non lo usiamo, ma evita never
        Update: Partial<RestaurantMemberRow>;
        Relationships: [];
      };
      ops_rule_executions: {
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

  // window_key = finestra idempotenza (es: "2026-03-01T10:00+01:00|15m")
  // Se non passa, usiamo un fallback "manual|<iso-minuto>" (ok per test).
  window_key?: string;

  // ops_rules.id (VIEW) è UUID
  rule_ids?: string[];
  limit?: number;

  include_global?: boolean;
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
  // stabile al minuto, così la dedupe funziona davvero anche nei test manuali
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

function pickSeverity(priority: number): CardSeverity {
  if (priority >= 80) return "critical";
  if (priority >= 40) return "warn";
  return "info";
}

function buildManualSearch(r: OpsRulesRow): string {
  const section = safeStr(r.section).trim();
  const ruleType = safeStr(r.rule_type).trim();
  const title = safeStr(r.title).trim();

  const base = section || ruleType || title || "operativo";
  return base.length > 80 ? base.slice(0, 80) : base;
}

function buildManualUrl(search: string): string {
  const q = encodeURIComponent(search.trim() || "operativo");
  return `/admin/docs?search=${q}`;
}

async function upsertDirectorCard(params: {
  admin: ReturnType<typeof createClient<Database>>;
  restaurantId: string;
  dedupKey: string;
  nowIso: string;
  windowKey: string;
  createdBy: string;
  ruleRow: OpsRulesRow;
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

  const priority = clampInt(Number(ruleRow.priority ?? 0), 0, 9999);
  const severity = pickSeverity(priority);

  const section = safeStr(ruleRow.section).trim();
  const ruleType = safeStr(ruleRow.rule_type).trim() || "playbook";
  const titleRaw = safeStr(ruleRow.title).trim();

  const manualSearch = buildManualSearch(ruleRow);
  const manualUrl = buildManualUrl(manualSearch);

  const cardTitle = titleRaw || "Regola operativa";
  const cardSummary =
    `Controllo automatico eseguito.` +
    (section ? ` Reparto: ${section}.` : "") +
    ` (Finestra: ${windowKey})`;

  const reason =
    safeStr((resultJson as any)?.note) ||
    "Regola valutata dal Direttore automatico. Nessuna azione reale ancora eseguita (stub).";

  // ✅ FIX D2.7: evidence_json DEVE essere array non vuoto (vincolo ops_director_cards_evidence_nonempty)
  // Prima era un oggetto → falliva: jsonb_typeof(evidence_json) deve essere 'array' e array_length > 0.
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
      },
      result: resultJson,
    },
  ];

  // ✅ CTA MINIMO (compatibile con ops_director_cards_cta_minimum)
  // Le tue card esistenti usano {href,type,label}. Usiamo lo stesso formato.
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
      ].filter(Boolean) as string[],
    ),
  );

  const payloadJson: Json = {
    kind: "ops_rule_execution",
    rule_id: ruleRow.id,
    dedup_key: dedupKey,
    window_key: windowKey,
    manual: { search: manualSearch, url: manualUrl },
    result: resultJson,
  };

  // ✅ Actions: qui possiamo mettere più bottoni senza violare il vincolo CTA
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
    { kind: "ops_rules", id: ruleRow.id },
    { kind: "ops_rule_executions", dedup_key: dedupKey },
  ];

  // ✅ category: usiamo un valore stabile in stile tabella esistente ("ops", "service_queue", ecc.)
  const row: OpsDirectorCardInsert = {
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
    priority_score: priority,
    fingerprint: null,
    cooldown_until: null,
    expires_at: null,
    actions,
    context,
    source_refs: sourceRefs,
    last_snapshot_at: nowIso,
  };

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

    // 1) Membership-first (fail-closed)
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
    const windowKey = safeStr(body.window_key).trim() || computeFallbackWindowKey();
    const includeGlobal = safeBool(body.include_global);

    const limit = clampInt(Number(body.limit ?? 50), 1, 200);
    const ruleIds = normalizeRuleIds(body.rule_ids);

    // 2) Admin client (solo dopo membership ok)
    const admin = createClient<Database>(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    // 3) Load rules: tenant-first (+ optional global fallback)
    let rulesQuery = admin
      .from("ops_rules")
      .select(
        "id,restaurant_id,is_active,priority,rule_type,execution_mode,confidence,section,title,description,config_json,created_at,updated_at",
      )
      .eq("is_active", true)
      .order("priority", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(limit);

    if (ruleIds.length > 0) {
      rulesQuery = rulesQuery.in("id", ruleIds);
    } else {
      if (includeGlobal) {
        rulesQuery = rulesQuery.or(`restaurant_id.eq.${restaurantId},restaurant_id.is.null`);
      } else {
        rulesQuery = rulesQuery.eq("restaurant_id", restaurantId);
      }
    }

    const { data: rules, error: rulesErr } = await rulesQuery;
    if (rulesErr) {
      return jsonResponse(500, {
        ok: false,
        error: "LOAD_RULES_FAILED",
        details: String((rulesErr as any)?.message || rulesErr),
      });
    }

    const ordered = (rules ?? []).slice().sort((a, b) => {
      const aTenant = a.restaurant_id === restaurantId ? 0 : 1;
      const bTenant = b.restaurant_id === restaurantId ? 0 : 1;
      if (aTenant !== bTenant) return aTenant - bTenant;

      const ap = Number(a.priority ?? 0);
      const bp = Number(b.priority ?? 0);
      if (bp !== ap) return bp - ap;

      const ad = String(a.updated_at ?? "");
      const bd = String(b.updated_at ?? "");
      return bd.localeCompare(ad);
    });

    const nowIso = new Date().toISOString();
    const results: Array<Record<string, unknown>> = [];

    // 4) Dedupe/idempotenza: pre-check in 1 chiamata
    const candidateKeys: string[] = [];
    const existingKeys = new Set<string>();

    for (const r of ordered) {
      const ruleId = safeStr(r.id).trim().toLowerCase();
      if (!ruleId || !isUuid(ruleId)) continue;
      candidateKeys.push(buildDedupeKey(restaurantId, windowKey, ruleId));
    }

    if (!dryRun && candidateKeys.length > 0) {
      const { data: exRows, error: exErr } = await admin
        .from("ops_rule_executions")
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
        const k = safeStr(row.dedupe_key ?? "").trim();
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
        },
      };

      if (!dryRun) {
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
          },
          result_json: resultJson,
        };

        const { error: insErr } = await admin
          .from("ops_rule_executions")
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

        // 5) Decision Card + Manuale (solo se execution ok)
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