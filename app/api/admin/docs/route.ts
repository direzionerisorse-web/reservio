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

type ScopeMode = "global" | "tenant" | "both";

type MetaClassified = {
  status: "ok" | "error";
  error_hint?: string;
  chapter_id?: string;
  chapter_title?: string;
  chapter_order?: number;
  display_title?: string;
  section_key?: string;
};

type RestDocsMode = "tenant" | "global";

const DOCS_SELECT =
  "id,title,section,content,tags,meta,created_at,updated_at,restaurant_id,is_active";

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
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    s,
  );
}

function canUseQueryRestaurantId(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const flag = String(process.env.ALLOW_DEBUG_RESTAURANT_QUERY || "").trim();
  return flag === "1" || flag.toLowerCase() === "true";
}

function getRestaurantId(req: NextRequest): {
  restaurantId: string | null;
  source: "cookie" | "query" | "none";
} {
  const cookieHeader = req.headers.get("cookie");
  const ridCookie =
    getCookieFromHeader(cookieHeader, "active-restaurant-id") ||
    getCookieFromHeader(cookieHeader, "restaurant_id");

  const rid = (ridCookie || "").trim();
  if (rid) return { restaurantId: rid, source: "cookie" };

  if (canUseQueryRestaurantId()) {
    const { searchParams } = new URL(req.url);
    const q = (
      searchParams.get("restaurantId") ||
      searchParams.get("restaurant_id") ||
      ""
    ).trim();
    if (q) return { restaurantId: q, source: "query" };
  }

  return { restaurantId: null, source: "none" };
}

function safeLimit(n: any, def: number) {
  if (n === null || n === undefined || String(n).trim() === "") {
    return def;
  }

  const x = Number(n);
  if (!Number.isFinite(x)) return def;
  return Math.max(1, Math.min(500, Math.trunc(x)));
}

function normalizeAutoSectionKeyFromMeta(meta: any): string | null {
  const sk = String(meta?.section_key || "").trim();
  if (sk && sk.toUpperCase().startsWith("AUTO:")) return sk;

  const cid = String(meta?.chapter_id || "").trim();
  if (cid) return `AUTO:${cid}`;

  return null;
}

function classifyFromMeta(d: any): MetaClassified {
  const meta = d?.meta || {};

  const statusRaw = String(meta?.status || "").toLowerCase();
  const status: "ok" | "error" = statusRaw === "error" ? "error" : "ok";

  const error_hint = meta?.error_hint ? String(meta.error_hint) : undefined;
  const chapter_id = meta?.chapter_id ? String(meta.chapter_id) : undefined;
  const chapter_title = meta?.chapter_title
    ? String(meta.chapter_title)
    : undefined;

  const chapter_order_raw = meta?.chapter_order;
  const chapter_order_num = Number(chapter_order_raw);
  const chapter_order =
    Number.isFinite(chapter_order_num) && chapter_order_num > 0
      ? Math.trunc(chapter_order_num)
      : undefined;

  const display_title = meta?.display_title
    ? String(meta.display_title)
    : undefined;

  const section_key = normalizeAutoSectionKeyFromMeta(meta) || undefined;

  return {
    status,
    ...(error_hint ? { error_hint } : {}),
    ...(chapter_id ? { chapter_id } : {}),
    ...(chapter_title ? { chapter_title } : {}),
    ...(chapter_order !== undefined ? { chapter_order } : {}),
    ...(display_title ? { display_title } : {}),
    ...(section_key ? { section_key } : {}),
  };
}

function classifyFallback(d: any): { status: "ok" | "error"; error_hint?: string } {
  const text = String(d?.content || "").toLowerCase();

  if (!text) {
    return { status: "error", error_hint: "contenuto-mancante" };
  }

  if (text.includes("sezione in aggiornamento")) {
    return { status: "error", error_hint: "da-riprovare" };
  }

  return { status: "ok" };
}

function normalizeAutoSectionFromRow(d: any): string | null {
  const sec = String(d?.section || "").trim();
  if (!sec) return null;

  const up = sec.toUpperCase();
  if (!up.startsWith("AUTO:")) return null;

  const raw = sec.replace(/^AUTO:\s*/i, "");
  if (raw && !/\s/.test(raw)) return `AUTO:${raw}`;

  const fromMeta = normalizeAutoSectionKeyFromMeta(d?.meta);
  if (fromMeta) return fromMeta;

  return null;
}

function getLogicalDocKey(d: any): string {
  const metaChapterId = String(d?.meta?.chapter_id || "").trim();
  if (metaChapterId) return `chapter:${metaChapterId}`;

  const normalizedAutoSection = normalizeAutoSectionFromRow(d);
  if (normalizedAutoSection) return `section:${normalizedAutoSection}`;

  const rawSection = String(d?.section || "").trim();
  if (rawSection) return `section:${rawSection.toLowerCase()}`;

  const title = String(d?.title || "").trim().toLowerCase();
  if (title) return `title:${title}`;

  return `id:${String(d?.id ?? "")}`;
}

function getScopedDedupeKey(d: any): string {
  const logical = getLogicalDocKey(d);
  if (d?.restaurant_id) {
    return `tenant:${String(d.restaurant_id)}:${logical}`;
  }
  return `global:${logical}`;
}

function pickNewestDoc(a: any, b: any) {
  const at = new Date(a?.updated_at || a?.created_at || 0).getTime();
  const bt = new Date(b?.updated_at || b?.created_at || 0).getTime();
  return bt > at ? b : a;
}

function compareDocsEnterprise(a: any, b: any) {
  const ao = Number(a?.meta?.chapter_order ?? a?.chapter_order);
  const bo = Number(b?.meta?.chapter_order ?? b?.chapter_order);

  const aHas = Number.isFinite(ao) && ao > 0;
  const bHas = Number.isFinite(bo) && bo > 0;

  if (aHas || bHas) {
    if (!aHas) return 1;
    if (!bHas) return -1;
    if (ao !== bo) return ao - bo;
  }

  const aTenant = a.restaurant_id ? 1 : 0;
  const bTenant = b.restaurant_id ? 1 : 0;
  if (aTenant !== bTenant) return bTenant - aTenant;

  const at = new Date(a.updated_at || a.created_at || 0).getTime();
  const bt = new Date(b.updated_at || b.created_at || 0).getTime();
  if (at !== bt) return bt - at;

  const ask = String(
    a?.section_key ||
      a?.meta?.section_key ||
      a?.section ||
      a?.title ||
      a?.id ||
      "",
  );
  const bsk = String(
    b?.section_key ||
      b?.meta?.section_key ||
      b?.section ||
      b?.title ||
      b?.id ||
      "",
  );
  return ask.localeCompare(bsk);
}

function getSupabaseRestEnv() {
  const url = (
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    ""
  ).trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "").trim();

  if (!url || !key) {
    throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY mancanti");
  }

  return {
    baseUrl: `${url}/rest/v1`,
    key,
  };
}

function buildAiDocsRestUrl(args: {
  baseUrl: string;
  mode: RestDocsMode;
  restaurantId: string | null;
  select?: string;
  offset?: number;
  limit?: number;
}) {
  const url = new URL(`${args.baseUrl}/ai_docs`);
  url.searchParams.set("select", args.select || DOCS_SELECT);
  url.searchParams.set("is_active", "eq.true");

  if (args.mode === "tenant") {
    url.searchParams.set("restaurant_id", `eq.${args.restaurantId}`);
  } else {
    url.searchParams.set("restaurant_id", "is.null");
  }

  url.searchParams.set("order", "updated_at.desc,id.desc");

  if (typeof args.offset === "number") {
    url.searchParams.set("offset", String(Math.max(0, args.offset)));
  }

  if (typeof args.limit === "number") {
    url.searchParams.set("limit", String(Math.max(0, args.limit)));
  }

  return url.toString();
}

async function fetchDocsCountRest(args: {
  mode: RestDocsMode;
  restaurantId: string | null;
}) {
  const { baseUrl, key } = getSupabaseRestEnv();
  const url = buildAiDocsRestUrl({
    baseUrl,
    mode: args.mode,
    restaurantId: args.restaurantId,
    select: "id",
    offset: 0,
    limit: 1,
  });

  const res = await fetch(url, {
    method: "HEAD",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Prefer: "count=exact",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `REST count failed: HTTP ${res.status} ${res.statusText} ${text}`.trim(),
    );
  }

  const contentRange = res.headers.get("content-range") || "";
  const match = contentRange.match(/\/(\d+)$/);
  return match ? Number(match[1]) : 0;
}

async function fetchDocsRowsRest(args: {
  mode: RestDocsMode;
  restaurantId: string | null;
  limit: number;
}) {
  const target = Math.max(0, args.limit);
  if (target <= 0) return [];

  const { baseUrl, key } = getSupabaseRestEnv();
  const rows: any[] = [];
  const seen = new Set<string>();

  let offset = 0;
  const pageSize = Math.min(100, target);
  let safety = 0;

  while (rows.length < target) {
    const size = Math.min(pageSize, target - rows.length);

    const url = buildAiDocsRestUrl({
      baseUrl,
      mode: args.mode,
      restaurantId: args.restaurantId,
      select: DOCS_SELECT,
      offset,
      limit: size,
    });

    const res = await fetch(url, {
      method: "GET",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(
        `REST rows failed: HTTP ${res.status} ${res.statusText} ${text}`.trim(),
      );
    }

    const batch = (await res.json().catch(() => [])) as any[];
    if (!Array.isArray(batch) || batch.length === 0) {
      break;
    }

    for (const row of batch) {
      const key = String(row?.id ?? "");
      if (!key || seen.has(key)) continue;
      seen.add(key);
      rows.push(row);
    }

    offset += batch.length;
    safety += 1;

    if (safety > target + 20) {
      break;
    }

    if (batch.length < size) {
      break;
    }
  }

  return rows.slice(0, target);
}

export async function GET(req: NextRequest) {
  try {
    const sb = supabaseAdmin();
    if (!sb) {
      return jsonNoStore(
        { ok: false, error: "supabaseAdmin non disponibile" },
        500,
      );
    }

    const { searchParams } = new URL(req.url);
    const scopeRaw = String(searchParams.get("scope") || "both").toLowerCase();
    const scope: ScopeMode =
      scopeRaw === "global" || scopeRaw === "tenant"
        ? (scopeRaw as ScopeMode)
        : "both";

    const ridInfo = getRestaurantId(req);
    const restaurantId = ridInfo.restaurantId;

    if (restaurantId && !isUuidLike(restaurantId)) {
      return jsonNoStore({ ok: false, error: "restaurantId non valido" }, 400);
    }

    if ((scope === "tenant" || scope === "both") && !restaurantId) {
      const hint = canUseQueryRestaurantId()
        ? "cookie (ristorante selezionato) oppure modalità prova"
        : "cookie (ristorante selezionato)";
      return jsonNoStore(
        {
          ok: false,
          error: `Ristorante non selezionato (${hint}).`,
        },
        400,
      );
    }

    const limit = safeLimit(searchParams.get("limit"), 200);
    const limitTenant = safeLimit(
      searchParams.get("limitTenant"),
      Math.min(200, limit),
    );
    const limitGlobal = safeLimit(
      searchParams.get("limitGlobal"),
      Math.min(200, limit),
    );

    console.log("[admin/docs] env check", {
      restaurantId,
      scope,
      limit,
      limitTenant,
      limitGlobal,
      restaurantIdSource: ridInfo.source,
      hasSupabaseAdmin: !!sb,
    });

    const out: any[] = [];
    let tenantRowsCount = 0;
    let globalRowsCount = 0;
    let tenantDbCount: number | null = null;
    let globalDbCount: number | null = null;

    if (scope === "tenant" || scope === "both") {
      tenantDbCount = await fetchDocsCountRest({
        restaurantId,
        mode: "tenant",
      });

      const tenantRows = await fetchDocsRowsRest({
        restaurantId,
        mode: "tenant",
        limit: Math.min(limitTenant, tenantDbCount || limitTenant),
      });

      tenantRowsCount = tenantRows.length;

      console.log("[admin/docs] tenant rows", {
        tenantRowsCount,
        tenantDbCount,
      });

      out.push(...tenantRows);
    }

    if (scope === "global" || scope === "both") {
      globalDbCount = await fetchDocsCountRest({
        restaurantId: null,
        mode: "global",
      });

      const globalRows = await fetchDocsRowsRest({
        restaurantId: null,
        mode: "global",
        limit: Math.min(limitGlobal, globalDbCount || limitGlobal),
      });

      globalRowsCount = globalRows.length;

      console.log("[admin/docs] global rows", {
        globalRowsCount,
        globalDbCount,
      });

      out.push(...globalRows);
    }

    const preDedupeCount = out.length;

    const dedupedMap = new Map<string, any>();
    for (const doc of out) {
      const key = getScopedDedupeKey(doc);
      const prev = dedupedMap.get(key);
      if (!prev) {
        dedupedMap.set(key, doc);
        continue;
      }
      dedupedMap.set(key, pickNewestDoc(prev, doc));
    }

    const deduped = Array.from(dedupedMap.values());
    const postDedupeCount = deduped.length;

    const enriched = deduped.map((d) => {
      const hasMeta = d?.meta && typeof d.meta === "object";
      const metaClass = hasMeta ? classifyFromMeta(d) : null;
      const fb = metaClass ? null : classifyFallback(d);

      const section_key =
        normalizeAutoSectionFromRow(d) || metaClass?.section_key || null;

      const display_title =
        metaClass?.display_title || (d?.title ? String(d.title) : null);

      const metaOut =
        d?.meta && typeof d.meta === "object"
          ? {
              ...d.meta,
              ...(metaClass?.chapter_id
                ? { chapter_id: metaClass.chapter_id }
                : {}),
              ...(metaClass?.chapter_title
                ? { chapter_title: metaClass.chapter_title }
                : {}),
              ...(metaClass?.chapter_order !== undefined
                ? { chapter_order: metaClass.chapter_order }
                : {}),
              ...(metaClass?.status ? { status: metaClass.status } : {}),
              ...(metaClass?.error_hint
                ? { error_hint: metaClass.error_hint }
                : {}),
              ...(section_key ? { section_key } : {}),
              ...(display_title ? { display_title } : {}),
            }
          : null;

      return {
        ...d,
        meta: metaOut,

        status: (metaClass?.status || fb?.status || "ok") as "ok" | "error",
        ...(metaClass?.error_hint
          ? { error_hint: metaClass.error_hint }
          : fb?.error_hint
            ? { error_hint: fb.error_hint }
            : {}),

        ...(metaClass?.chapter_id ? { chapter_id: metaClass.chapter_id } : {}),
        ...(section_key ? { section_key } : {}),
        ...(metaClass?.chapter_order !== undefined
          ? { chapter_order: metaClass.chapter_order }
          : {}),
        ...(display_title ? { display_title } : {}),
      };
    });

    enriched.sort(compareDocsEnterprise);

    const tenantCount = enriched.filter((d) => !!d.restaurant_id).length;
    const globalCount = enriched.filter((d) => !d.restaurant_id).length;

    return jsonNoStore({
      ok: true,
      restaurantId: restaurantId || null,
      restaurantIdSource: ridInfo.source,
      scope,
      count: enriched.length,
      tenantRowsCount,
      globalRowsCount,
      tenantDbCount,
      globalDbCount,
      preDedupeCount,
      postDedupeCount,
      tenantCount,
      globalCount,
      dedupeSample: out.slice(0, 30).map((d) => ({
        id: d.id,
        title: d.title,
        section: d.section,
        restaurant_id: d.restaurant_id,
        logicalKey: getLogicalDocKey(d),
        scopedKey: getScopedDedupeKey(d),
      })),
      sections: enriched.map((d) => ({
        id: d.id,
        title: d.title,
        section: d.section,
        restaurant_id: d.restaurant_id,
        is_active: d.is_active ?? null,
        chapter_id: d.chapter_id ?? d.meta?.chapter_id ?? null,
        chapter_order: d.chapter_order ?? d.meta?.chapter_order ?? null,
      })),
      docs: enriched,
    });
  } catch (e: any) {
    console.error("[admin/docs] fatal error", e);
    return jsonNoStore({ ok: false, error: String(e?.message || e) }, 500);
  }
}