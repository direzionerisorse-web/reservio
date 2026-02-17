// app/api/admin/docs/route.ts
// ============================================================================
//  WePAX — Admin Docs Reader (GLOBAL + TENANT)
//  - GLOBAL: restaurant_id IS NULL
//  - TENANT: restaurant_id = <rid>
//  Default: both (tenant first, then global)
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonNoStore(body: any, status: number = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

function getCookieFromHeader(cookieHeader: string | null, name: string) {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";").map((s) => s.trim());
  for (const p of parts) {
    const eq = p.indexOf("=");
    if (eq <= 0) continue;
    const k = p.slice(0, eq).trim();
    const v = p.slice(eq + 1).trim();
    if (k === name) return decodeURIComponent(v);
  }
  return null;
}

function isUuidLike(s: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
}

function canUseQueryRestaurantId(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const flag = String(process.env.ALLOW_DEBUG_RESTAURANT_QUERY || "").trim();
  return flag === "1" || flag.toLowerCase() === "true";
}

function getRestaurantId(req: NextRequest): { restaurantId: string | null; source: "cookie" | "query" | "none" } {
  const cookieHeader = req.headers.get("cookie");
  const ridCookie =
    getCookieFromHeader(cookieHeader, "active-restaurant-id") ||
    getCookieFromHeader(cookieHeader, "restaurant_id");

  const rid = (ridCookie || "").trim();
  if (rid) return { restaurantId: rid, source: "cookie" };

  if (canUseQueryRestaurantId()) {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("restaurantId") || searchParams.get("restaurant_id") || "").trim();
    if (q) return { restaurantId: q, source: "query" };
  }

  return { restaurantId: null, source: "none" };
}

function safeLimit(n: any, def: number) {
  const x = Number(n);
  if (!Number.isFinite(x)) return def;
  return Math.max(1, Math.min(500, Math.trunc(x)));
}

function docKey(d: any): string {
  const id = String(d?.id || "").trim();
  if (id) return `id::${id}`;
  const t = String(d?.title || "").trim().toLowerCase();
  const s = String(d?.section || "").trim().toLowerCase();
  const rid = String(d?.restaurant_id || "global").trim().toLowerCase();
  return `${rid}::${t}::${s}`;
}

function classifyFromMeta(d: any): { status: "ok" | "error"; error_hint?: string; chapter_id?: string } {
  const meta = d?.meta;
  const statusRaw = String(meta?.status || "").toLowerCase();
  const status: "ok" | "error" = statusRaw === "error" ? "error" : "ok";

  const error_hint = meta?.error_hint ? String(meta.error_hint) : undefined;
  const chapter_id = meta?.chapter_id ? String(meta.chapter_id) : undefined;

  return { status, ...(error_hint ? { error_hint } : {}), ...(chapter_id ? { chapter_id } : {}) };
}

function classifyFallback(d: any): { status: "ok" | "error"; error_hint?: string } {
  const text = String(d?.content || "").toLowerCase();
  if (!text) return { status: "error", error_hint: "contenuto-mancante" };
  if (text.includes("sezione in aggiornamento")) return { status: "error", error_hint: "da-riprovare" };
  return { status: "ok" };
}

export async function GET(req: NextRequest) {
  try {
    const sb = supabaseAdmin();
    if (!sb) return jsonNoStore({ ok: false, error: "supabaseAdmin non disponibile" }, 500);

    const { searchParams } = new URL(req.url);
    const scopeRaw = String(searchParams.get("scope") || "both").toLowerCase();
    const scope: "global" | "tenant" | "both" =
      scopeRaw === "global" || scopeRaw === "tenant" ? (scopeRaw as any) : "both";

    const ridInfo = getRestaurantId(req);
    const restaurantId = ridInfo.restaurantId;

    if (restaurantId && !isUuidLike(restaurantId)) {
      return jsonNoStore({ ok: false, error: "restaurantId non valido" }, 400);
    }

    if ((scope === "tenant" || scope === "both") && !restaurantId) {
      const hint =
        canUseQueryRestaurantId()
          ? "cookie (ristorante selezionato) oppure modalità prova"
          : "cookie (ristorante selezionato)";
      return jsonNoStore({ ok: false, error: `Ristorante non selezionato (${hint}).` }, 400);
    }

    const limit = safeLimit(searchParams.get("limit"), 200);
    const limitTenant = safeLimit(searchParams.get("limitTenant"), Math.min(200, limit));
    const limitGlobal = safeLimit(searchParams.get("limitGlobal"), Math.min(200, limit));

    const out: any[] = [];

    if (scope === "tenant" || scope === "both") {
      const { data, error } = await sb
        .from("ai_docs")
        .select("id,title,section,content,tags,meta,created_at,updated_at,restaurant_id")
        .eq("restaurant_id", restaurantId)
        .order("created_at", { ascending: false })
        .limit(limitTenant);

      if (error) return jsonNoStore({ ok: false, error: error.message }, 500);
      out.push(...(data || []));
    }

    if (scope === "global" || scope === "both") {
      const { data, error } = await sb
        .from("ai_docs")
        .select("id,title,section,content,tags,meta,created_at,updated_at,restaurant_id")
        .is("restaurant_id", null)
        .order("created_at", { ascending: false })
        .limit(limitGlobal);

      if (error) return jsonNoStore({ ok: false, error: error.message }, 500);
      out.push(...(data || []));
    }

    const seen = new Set<string>();
    const deduped: any[] = [];
    for (const d of out) {
      const k = docKey(d);
      if (seen.has(k)) continue;
      seen.add(k);
      deduped.push(d);
    }

    const enriched = deduped.map((d) => {
      const meta = d?.meta && typeof d.meta === "object" ? classifyFromMeta(d) : null;
      const fb = meta ? null : classifyFallback(d);

      return {
        ...d,
        status: (meta?.status || fb?.status || "ok") as "ok" | "error",
        ...(meta?.error_hint ? { error_hint: meta.error_hint } : fb?.error_hint ? { error_hint: fb.error_hint } : {}),
        ...(meta?.chapter_id ? { chapter_id: meta.chapter_id } : {}),
      };
    });

    enriched.sort((a, b) => {
      const aTenant = a.restaurant_id ? 1 : 0;
      const bTenant = b.restaurant_id ? 1 : 0;
      if (aTenant !== bTenant) return bTenant - aTenant;
      const at = new Date(a.created_at || 0).getTime();
      const bt = new Date(b.created_at || 0).getTime();
      return bt - at;
    });

    return jsonNoStore({
      ok: true,
      restaurantId: restaurantId || null,
      restaurantIdSource: ridInfo.source,
      scope,
      count: enriched.length,
      docs: enriched,
    });
  } catch (e: any) {
    return jsonNoStore({ ok: false, error: String(e?.message || e) }, 500);
  }
}
