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

type RunRequest = {
  restaurant_id?: string;
  dry_run?: boolean;

  // window_key = finestra idempotenza (es: "2026-03-01T10:00+01:00|15m")
  // Se non passa, usiamo un fallback "manual|<iso-minuto>" (ok per test).
  window_key?: string;

  // ops_rules.id è bigint → meglio accettare anche stringhe
  rule_ids?: Array<number | string>;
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
  // fallback per test manuali: stabile al minuto (non al millisecondo),
  // così la dedupe funziona davvero.
  // es: manual|2026-03-01T09:58Z
  const iso = new Date().toISOString();
  return `manual|${iso.slice(0, 16)}Z`;
}

function normalizeRuleIds(input: unknown): string[] {
  // ops_rules.id è bigint: in JS è più sicuro trattarlo come stringa numerica
  if (!Array.isArray(input)) return [];

  const out: string[] = [];
  for (const v of input) {
    if (typeof v === "number") {
      if (!Number.isFinite(v)) continue;
      // evita numeri non safe-integer
      if (!Number.isSafeInteger(v)) continue;
      if (v <= 0) continue;
      out.push(String(v));
      continue;
    }
    if (typeof v === "string") {
      const s = v.trim();
      if (!s) continue;
      if (!/^\d+$/.test(s)) continue;
      if (s === "0") continue;
      out.push(s);
      continue;
    }
  }

  // dedupe
  return Array.from(new Set(out));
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

function buildDedupeKey(restaurantId: string, windowKey: string, ruleId: string) {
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

    const ruleIds = normalizeRuleIds(body.rule_ids);

    // 2) Admin client (solo dopo membership ok)
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    // 3) Load rules: tenant-first (+ optional global fallback)
    // Nota: se nel tuo schema restaurant_id è NOT NULL, il ramo "global" non troverà nulla (ok).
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

    // 4) Dedupe/idempotenza: pre-check in 1 chiamata
    // Costruiamo le dedupe_key candidate e chiediamo quali esistono già.
    const candidateKeys: string[] = [];
    const ruleIdByKey = new Map<string, string>();

    for (const r of ordered) {
      const ridRaw = (r as any)?.id;
      const ruleId = safeStr(ridRaw).trim() || String(ridRaw ?? "").trim();
      if (!ruleId || !/^\d+$/.test(ruleId)) continue;

      const k = buildDedupeKey(restaurantId, windowKey, ruleId);
      candidateKeys.push(k);
      ruleIdByKey.set(k, ruleId);
    }

    const existingKeys = new Set<string>();
    if (!dryRun && candidateKeys.length > 0) {
      // Nota: se candidateKeys è grande, resta comunque entro limit (max 200).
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
        const k = safeStr((row as any)?.dedupe_key).trim();
        if (k) existingKeys.add(k);
      }
    }

    let countOk = 0;
    let countDry = 0;
    let countDeduped = 0;
    let countErr = 0;

    for (const r of ordered) {
      const ridRaw = (r as any)?.id;
      const ruleId = safeStr(ridRaw).trim() || String(ridRaw ?? "").trim();
      if (!ruleId || !/^\d+$/.test(ruleId)) continue;

      const dedupeKey = buildDedupeKey(restaurantId, windowKey, ruleId);

      // già eseguita in questa finestra → dedupe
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

      if (!dryRun) {
        const insertPayload: Record<string, unknown> = {
          restaurant_id: restaurantId,
          rule_id: ruleId, // bigint-safe (string)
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
          const deduped =
            code === "23505" || msg.toLowerCase().includes("duplicate");

          results.push({
            rule_id: ruleId,
            dedupe_key: dedupeKey,
            status: deduped ? "deduped" : "error",
            deduped,
            error: deduped ? null : msg,
          });

          if (deduped) {
            countDeduped++;
          } else {
            countErr++;
          }
          continue;
        }

        results.push({
          rule_id: ruleId,
          dedupe_key: dedupeKey,
          status: "ok",
          deduped: false,
        });
        countOk++;

        // aggiorna set per evitare doppioni nello stesso giro (se regole duplicate in lista)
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