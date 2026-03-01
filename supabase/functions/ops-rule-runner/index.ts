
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

type RunRequest = {
  restaurant_id?: string;
  dry_run?: boolean;

  // windowKey = finestra idempotenza (es: "2026-03-01T10:00+01:00|15m")
  // Se non passa, usiamo un fallback "manual|<iso>" (NON ideale per scheduling, ok per test).
  window_key?: string;

  rule_ids?: number[]; // ops_rules.id è bigint
  limit?: number;

  // se true, include anche regole "global" (restaurant_id null) se esistono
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
  // fallback per test manuali
  return `manual|${new Date().toISOString()}`;
}

async function requireMembership(params: {
  supabaseUrl: string;
  anonKey: string;
  authHeader: string | null;
  restaurantId: string;
}) {
  const { supabaseUrl, anonKey, authHeader, restaurantId } = params;

  const userClient = createClient(supabaseUrl, anonKey, {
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
    role: safeStr((m[0] as any)?.role),
  };
}

function buildDedupeKey(restaurantId: string, windowKey: string, ruleId: number) {
  return `ruleexec:${restaurantId}:${windowKey}:${ruleId}`;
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

    const ruleIds =
      Array.isArray(body.rule_ids) ? body.rule_ids.filter((x) => Number.isFinite(x)) : [];

    // 2) Admin client (solo dopo membership ok)
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    // 3) Load rules: tenant-first (+ optional global fallback)
    // Nota: ops_rules definisce restaurant_id; se global = null è ammesso, includiamo.
    // Se nel tuo schema restaurant_id è NOT NULL, il ramo "global" semplicemente non trova niente.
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
      // filtro “scope”: tenant-first; se include_global true, includiamo anche restaurant_id null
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

    // tenant-first ordering (se include_global)
    const ordered = (rules ?? []).slice().sort((a: any, b: any) => {
      const aTenant = a?.restaurant_id === restaurantId ? 0 : 1;
      const bTenant = b?.restaurant_id === restaurantId ? 0 : 1;
      if (aTenant !== bTenant) return aTenant - bTenant;
      const ap = Number(a?.priority ?? 0);
      const bp = Number(b?.priority ?? 0);
      if (bp !== ap) return bp - ap;
      const ad = String(a?.updated_at ?? "");
      const bd = String(b?.updated_at ?? "");
      return bd.localeCompare(ad);
    });

    const nowIso = new Date().toISOString();
    const results: Array<Record<string, unknown>> = [];

    for (const r of ordered) {
      const ruleId = Number((r as any)?.id);
      if (!Number.isFinite(ruleId)) continue;

      // Stub controllato: registriamo che “abbiamo valutato” la regola,
      // ma NON facciamo ancora azioni reali.
      const resultJson: Record<string, Json> = {
        at: nowIso,
        note: "Rule runner stub: evaluated rule, no business action executed yet.",
        rule: {
          id: ruleId,
          title: safeStr((r as any)?.title),
          section: safeStr((r as any)?.section),
          rule_type: safeStr((r as any)?.rule_type),
          execution_mode: safeStr((r as any)?.execution_mode),
          confidence: (r as any)?.confidence ?? null,
        },
      };

      const dedupeKey = buildDedupeKey(restaurantId, windowKey, ruleId);

      if (!dryRun) {
        const insertPayload: Record<string, unknown> = {
          restaurant_id: restaurantId,
          rule_id: ruleId,
          executed_at: nowIso,
          status: "ok",
          mode_used: (r as any)?.execution_mode ?? "manual",
          dedupe_key: dedupeKey,
          input_json: {
            window_key: windowKey,
            include_global: includeGlobal,
          } satisfies Json,
          result_json: resultJson,
        };

        const { error: insErr } = await admin
          .from("ops_rule_executions")
          .insert(insertPayload);

        if (insErr) {
          const code = String((insErr as any)?.code || "");
          const msg = String((insErr as any)?.message || insErr);
          const deduped = code === "23505" || msg.toLowerCase().includes("duplicate");

          results.push({
            rule_id: ruleId,
            dedupe_key: dedupeKey,
            status: deduped ? "deduped" : "error",
            deduped,
            error: deduped ? null : msg,
          });
          continue;
        }
      }

      results.push({
        rule_id: ruleId,
        dedupe_key: dedupeKey,
        status: dryRun ? "dry_run" : "ok",
        deduped: false,
      });
    }

    return jsonResponse(200, {
      ok: true,
      restaurant_id: restaurantId,
      window_key: windowKey,
      dry_run: dryRun,
      include_global: includeGlobal,
      rules_loaded: ordered.length,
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