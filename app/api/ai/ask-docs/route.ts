// app/api/ai/ask-docs/route.ts
import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

export const runtime = "nodejs";

type AskDocsContext = {
  pathname?: string;
  pageKey?: string;
  moduleKey?: string;
  source?: "widget" | "docs" | "sidebar" | "cockpit" | "unknown";
  inputMode?: "text" | "voice";
  doc?: {
    id?: string | number;
    title?: string | null;
    section?: string | null;
    tags?: string[] | null;
    excerpt?: string | null;
  };
};

type AskDocsBody = {
  q?: string;
  context?: AskDocsContext | null;
};

type AskDocsDocMeta = {
  chapter_id?: string | null;
  chapter_title?: string | null;
  chapter_order?: number | null;
  display_title?: string | null;
  status?: string | null;
  error_hint?: string | null;
  section_key?: string | null;
  generator?: string | null;
  generated_at?: string | null;

  chapter_kind?: "module" | "workflow" | "cross_module" | "guide" | null;
  coverage_status?: "full" | "partial" | "missing" | null;
  module_maturity?: "strong" | "partial" | "weak" | "missing" | null;
  assistant_readiness?: "high" | "medium" | "low" | null;
  retrieval_priority?: "high" | "normal" | "low" | null;
  manual_visibility?: "public" | "guarded" | "internal" | null;
  route_verified?: boolean | null;
  route_hints?: string[] | null;
  matched_page_routes?: string[] | null;
  matched_admin_pages?: string[] | null;
  matched_api_routes?: string[] | null;
  matched_component_files?: string[] | null;
  real_signals_count?: number | null;
  publish_mode?: "full" | "guarded" | "skip" | null;
  curated_only?: boolean | null;
  curated_present?: boolean | null;
  code_support_level?: "strong" | "medium" | "weak" | null;
  readiness_reason?: string[] | null;
};

type AskDocsDocRow = {
  id?: string | null;
  title?: string | null;
  section?: string | null;
  content?: string | null;
  tags?: unknown[] | null;
  restaurant_id?: string | null;
  version?: number | null;
  is_active?: boolean | null;
  updated_at?: string | null;
  meta?: AskDocsDocMeta | null;
};

// -----------------------------
// Cookie / header helpers
// -----------------------------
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

function isLikelyUuid(v: string) {
  return /^[0-9a-fA-F-]{32,36}$/.test(v);
}

function readTenantCandidate(req: Request) {
  const headerTenant =
    req.headers.get("x-tenant-id") ||
    req.headers.get("x-restaurant-id") ||
    null;

  if (headerTenant && isLikelyUuid(headerTenant.trim())) {
    return headerTenant.trim();
  }

  const cookieHeader = req.headers.get("cookie");
  const rid =
    getCookieFromHeader(cookieHeader, "active-restaurant-id") ||
    getCookieFromHeader(cookieHeader, "restaurant_id");

  const t = (rid || "").trim();
  if (!t) return null;
  if (!isLikelyUuid(t)) return null;
  return t;
}

function getDbClientOrThrow() {
  const cookieStorePromise = cookies();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anon) throw new Error("supabase client unavailable");

  const sb = createServerClient(url, anon, {
    cookies: {
      get: async (name: string) => {
        const ck = await cookieStorePromise;
        return ck.get(name)?.value;
      },
      set: async (name: string, value: string, options: any) => {
        const ck = await cookieStorePromise;
        ck.set({ name, value, ...options });
      },
      remove: async (name: string, options: any) => {
        const ck = await cookieStorePromise;
        ck.set({ name, value: "", ...options, maxAge: 0 });
      },
    },
  });

  return sb;
}

// -----------------------------
// Auth + membership (fail-closed)
// -----------------------------
async function getAuthedUserOrNull(sb: any) {
  try {
    const res = await sb.auth.getUser();
    const user = (res as any)?.data?.user || null;
    return user;
  } catch {
    return null;
  }
}

async function assertMemberOrThrow(sb: any, restaurantId: string, authUserId: string) {
  const { data, error } = await sb
    .from("restaurant_members")
    .select("id")
    .eq("restaurant_id", restaurantId)
    .eq("auth_user_id", authUserId)
    .limit(1);

  if (error) throw error;

  const row = (data?.[0] as any) || null;
  if (!row?.id) {
    const e: any = new Error("not-a-member");
    e.code = "NOT_MEMBER";
    throw e;
  }
}

// -----------------------------
// Context helpers
// -----------------------------
function safeText(v: unknown, max = 200) {
  return String(v ?? "").trim().slice(0, Math.max(0, max));
}

function normalizeStringArray(value: unknown, maxItems = 12, maxLen = 120): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((x) => safeText(x, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function canonicalizeAssistantPath(to: string) {
  const t = safeText(to, 220);
  if (!t) return "";

  if (t === "/admin-dashboard") return "/admin/admin-dashboard";
  if (t.startsWith("/admin-dashboard/")) {
    return `/admin/admin-dashboard${t.slice("/admin-dashboard".length)}`;
  }

  const lower = t.toLowerCase();
  if (
    lower === "/admin/piantina_tavoli" ||
    lower === "/admin/floor-plan" ||
    lower === "/admin/floorplan" ||
    lower === "/admin/tables"
  ) {
    return "/admin/tables/advanced-page";
  }

  return t;
}

function deriveModuleKeyFromPath(pathname: string | null | undefined): string {
  const p = String(pathname || "").trim().toLowerCase();

  if (!p) return "unknown";
  if (
    p === "/admin" ||
    p === "/admin/admin-dashboard" ||
    p === "/admin-dashboard"
  ) {
    return "dashboard";
  }
  if (p.includes("/haccp")) return "haccp";
  if (p.includes("/service/start")) return "service_start";
  if (p.includes("/service/end")) return "service_end";
  if (p.includes("/service-orders")) return "service_orders";
  if (p.includes("/reorders")) return "reorders";
  if (p.includes("/ops/briefing")) return "ops_briefing";
  if (p.includes("/ops/debrief")) return "ops_debrief";
  if (p.includes("/cockpit-live")) return "cockpit_live";
  if (p.includes("/director")) return "director";
  if (p.includes("/events")) return "events";
  if (p.includes("/tables")) return "tables";
  if (p.includes("/calendar")) return "calendar";
  if (p.includes("/analytics")) return "analytics";
  if (p.includes("/realtime")) return "realtime";
  if (p.includes("/reservations/manage")) return "reservation_form";
  if (p.includes("/reservations")) return "reservations";
  if (p.includes("/prenotazioni")) return "prenotazioni";
  if (p.includes("/docs")) return "docs";
  if (p.includes("/staff")) return "staff";
  if (p.includes("/settings")) return "settings";
  if (p.includes("/checkin")) return "checkin";
  if (p.includes("/areas")) return "areas";

  return "admin";
}

function derivePageKeyFromPath(pathname: string | null | undefined): string {
  const p = String(pathname || "").trim();
  if (!p) return "unknown";
  return (
    p
      .replace(/^\/+/, "")
      .replace(/[^\w/-]+/g, "_")
      .replace(/\//g, "__")
      .slice(0, 120) || "unknown"
  );
}

function normalizeDocMeta(meta: unknown): AskDocsDocMeta | null {
  if (!meta || typeof meta !== "object") return null;

  const raw = meta as Record<string, unknown>;

  return {
    chapter_id: safeText(raw.chapter_id, 120) || null,
    chapter_title: safeText(raw.chapter_title, 220) || null,
    chapter_order:
      typeof raw.chapter_order === "number" && Number.isFinite(raw.chapter_order)
        ? raw.chapter_order
        : null,
    display_title: safeText(raw.display_title, 220) || null,
    status: safeText(raw.status, 40) || null,
    error_hint: safeText(raw.error_hint, 120) || null,
    section_key: safeText(raw.section_key, 220) || null,
    generator: safeText(raw.generator, 60) || null,
    generated_at: safeText(raw.generated_at, 80) || null,

    chapter_kind:
      raw.chapter_kind === "module" ||
      raw.chapter_kind === "workflow" ||
      raw.chapter_kind === "cross_module" ||
      raw.chapter_kind === "guide"
        ? raw.chapter_kind
        : null,
    coverage_status:
      raw.coverage_status === "full" ||
      raw.coverage_status === "partial" ||
      raw.coverage_status === "missing"
        ? raw.coverage_status
        : null,
    module_maturity:
      raw.module_maturity === "strong" ||
      raw.module_maturity === "partial" ||
      raw.module_maturity === "weak" ||
      raw.module_maturity === "missing"
        ? raw.module_maturity
        : null,
    assistant_readiness:
      raw.assistant_readiness === "high" ||
      raw.assistant_readiness === "medium" ||
      raw.assistant_readiness === "low"
        ? raw.assistant_readiness
        : null,
    retrieval_priority:
      raw.retrieval_priority === "high" ||
      raw.retrieval_priority === "normal" ||
      raw.retrieval_priority === "low"
        ? raw.retrieval_priority
        : null,
    manual_visibility:
      raw.manual_visibility === "public" ||
      raw.manual_visibility === "guarded" ||
      raw.manual_visibility === "internal"
        ? raw.manual_visibility
        : null,
    route_verified: typeof raw.route_verified === "boolean" ? raw.route_verified : null,
    route_hints: normalizeStringArray(raw.route_hints, 12, 120),
    matched_page_routes: normalizeStringArray(raw.matched_page_routes, 20, 160),
    matched_admin_pages: normalizeStringArray(raw.matched_admin_pages, 20, 200),
    matched_api_routes: normalizeStringArray(raw.matched_api_routes, 20, 200),
    matched_component_files: normalizeStringArray(raw.matched_component_files, 20, 200),
    real_signals_count:
      typeof raw.real_signals_count === "number" && Number.isFinite(raw.real_signals_count)
        ? raw.real_signals_count
        : null,
    publish_mode:
      raw.publish_mode === "full" ||
      raw.publish_mode === "guarded" ||
      raw.publish_mode === "skip"
        ? raw.publish_mode
        : null,
    curated_only: typeof raw.curated_only === "boolean" ? raw.curated_only : null,
    curated_present: typeof raw.curated_present === "boolean" ? raw.curated_present : null,
    code_support_level:
      raw.code_support_level === "strong" ||
      raw.code_support_level === "medium" ||
      raw.code_support_level === "weak"
        ? raw.code_support_level
        : null,
    readiness_reason: normalizeStringArray(raw.readiness_reason, 20, 120),
  };
}

function normalizeDocRow(row: AskDocsDocRow): AskDocsDocRow {
  return {
    ...row,
    title: safeText(row.title, 220) || null,
    section: safeText(row.section, 220) || null,
    content: safeText(row.content, 24_000) || null,
    restaurant_id: safeText(row.restaurant_id, 80) || null,
    version:
      typeof row.version === "number" && Number.isFinite(row.version)
        ? row.version
        : Number(row.version ?? 1) || 1,
    is_active: typeof row.is_active === "boolean" ? row.is_active : null,
    updated_at: safeText(row.updated_at, 80) || null,
    tags: Array.isArray(row.tags) ? row.tags.slice(0, 20) : [],
    meta: normalizeDocMeta(row.meta),
  };
}

function sanitizeContext(input: unknown): AskDocsContext | null {
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : null;
  if (!raw) return null;

  const sourceRaw = safeText(raw.source, 20).toLowerCase();
  const source: AskDocsContext["source"] =
    sourceRaw === "widget" ||
    sourceRaw === "docs" ||
    sourceRaw === "sidebar" ||
    sourceRaw === "cockpit"
      ? sourceRaw
      : "unknown";

  const inputModeRaw = safeText(raw.inputMode, 20).toLowerCase();
  const inputMode: AskDocsContext["inputMode"] =
    inputModeRaw === "voice" ? "voice" : "text";

  const pathname = canonicalizeAssistantPath(safeText(raw.pathname, 220));
  const incomingPageKey = safeText(raw.pageKey, 120);
  const incomingModuleKey = safeText(raw.moduleKey, 80);

  const docIn =
    raw.doc && typeof raw.doc === "object" ? (raw.doc as Record<string, unknown>) : null;

  return {
    pathname: pathname || undefined,
    pageKey: incomingPageKey || derivePageKeyFromPath(pathname) || undefined,
    moduleKey: incomingModuleKey || deriveModuleKeyFromPath(pathname) || undefined,
    source,
    inputMode,
    doc: docIn
      ? {
          id: docIn.id as string | number | undefined,
          title: docIn.title ? safeText(docIn.title, 180) : null,
          section: docIn.section ? safeText(docIn.section, 220) : null,
          tags: Array.isArray(docIn.tags)
            ? docIn.tags.map((x) => safeText(x, 60)).filter(Boolean).slice(0, 12)
            : null,
          excerpt: docIn.excerpt ? safeText(docIn.excerpt, 1200) : null,
        }
      : undefined,
  };
}

function extractDocKeywords(value: string): string[] {
  return String(value || "")
    .toLowerCase()
    .split(/[\s/_.\-:|()[\],]+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .filter((x) => x.length >= 3)
    .slice(0, 20);
}

function buildQueryHints(question: string, context: AskDocsContext | null): string[] {
  const parts: string[] = [];

  const q = safeText(question, 500);
  if (q) parts.push(q);

  const moduleKey = safeText(context?.moduleKey, 80);
  if (moduleKey) parts.push(moduleKey.replace(/[_-]+/g, " "));

  const pageKey = safeText(context?.pageKey, 120);
  if (pageKey) parts.push(pageKey.replace(/[_-]+/g, " "));

  const pathname = safeText(context?.pathname, 220);
  if (pathname) parts.push(pathname.replace(/\//g, " "));

  const docTitle = safeText(context?.doc?.title, 180);
  if (docTitle) parts.push(docTitle);

  const docSection = safeText(context?.doc?.section, 220);
  if (docSection) parts.push(docSection);

  if (Array.isArray(context?.doc?.tags)) {
    for (const tag of context.doc.tags) {
      const t = safeText(tag, 60);
      if (t) parts.push(t);
    }
  }

  return Array.from(new Set(parts.map((x) => x.trim()).filter(Boolean))).slice(0, 16);
}

// -----------------------------
// Quality helpers
// -----------------------------
function contentLooksLikeGenerationError(text: string) {
  const c = String(text || "").toLowerCase();
  return (
    c.includes("rate_limit") ||
    c.includes("rate limit") ||
    c.includes("429") ||
    c.includes("rate_limit_exceeded") ||
    (c.includes("errore") && c.includes("generazione")) ||
    c.includes("nessuna risposta disponibile")
  );
}

function isUsableManualDoc(d: AskDocsDocRow) {
  const meta = normalizeDocMeta(d.meta);
  const content = safeText(d.content, 24_000);

  if (!content) return false;
  if (contentLooksLikeGenerationError(content)) return false;
  if (meta?.status === "error") return false;
  if (meta?.error_hint) return false;
  if (meta?.manual_visibility === "internal") return false;
  if (meta?.publish_mode === "skip") return false;
  if (d.is_active === false) return false;

  return true;
}

function cleanAssistantLikeText(input: string) {
  return String(input || "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/(^|\n)-\s+/g, "$1• ")
    .replace(/(^|\n)\*\s+/g, "$1• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// -----------------------------
// Ranking helper
// -----------------------------
function metaWeight(meta: AskDocsDocMeta | null | undefined) {
  if (!meta) return 0;

  let s = 0;

  if (meta.manual_visibility === "public") s += 10;
  else if (meta.manual_visibility === "guarded") s += 2;
  else if (meta.manual_visibility === "internal") s -= 12;

  if (meta.publish_mode === "full") s += 10;
  else if (meta.publish_mode === "guarded") s -= 2;
  else if (meta.publish_mode === "skip") s -= 20;

  if (meta.coverage_status === "full") s += 8;
  else if (meta.coverage_status === "partial") s += 1;
  else if (meta.coverage_status === "missing") s -= 8;

  if (meta.module_maturity === "strong") s += 8;
  else if (meta.module_maturity === "partial") s += 2;
  else if (meta.module_maturity === "weak") s -= 4;
  else if (meta.module_maturity === "missing") s -= 8;

  if (meta.assistant_readiness === "high") s += 8;
  else if (meta.assistant_readiness === "medium") s += 2;
  else if (meta.assistant_readiness === "low") s -= 6;

  if (meta.retrieval_priority === "high") s += 7;
  else if (meta.retrieval_priority === "normal") s += 2;
  else if (meta.retrieval_priority === "low") s -= 3;

  if (meta.route_verified === true) s += 4;

  if (meta.code_support_level === "strong") s += 4;
  else if (meta.code_support_level === "medium") s += 2;
  else if (meta.code_support_level === "weak") s -= 2;

  if (meta.curated_only === true) s -= 5;

  if (meta.chapter_kind === "module") s += 5;
  else if (meta.chapter_kind === "workflow") s += 4;
  else if (meta.chapter_kind === "cross_module") s -= 1;
  else if (meta.chapter_kind === "guide") s -= 4;

  if (typeof meta.real_signals_count === "number") {
    s += Math.max(0, Math.min(6, Math.floor(meta.real_signals_count / 2)));
  }

  return s;
}

function contextualMetaWeight(
  meta: AskDocsDocMeta | null | undefined,
  context?: AskDocsContext | null,
) {
  if (!meta || !context) return 0;

  let s = 0;
  const moduleKey = String(context.moduleKey || "").toLowerCase().trim();
  const pageKey = String(context.pageKey || "").toLowerCase().trim();
  const pathname = String(context.pathname || "").toLowerCase().trim();

  const metaStrings = [
    String(meta.chapter_id || "").toLowerCase(),
    String(meta.chapter_title || "").toLowerCase(),
    String(meta.display_title || "").toLowerCase(),
    String(meta.section_key || "").toLowerCase(),
    ...normalizeStringArray(meta.route_hints, 12, 120).map((x) => x.toLowerCase()),
    ...normalizeStringArray(meta.matched_page_routes, 20, 160).map((x) => x.toLowerCase()),
    ...normalizeStringArray(meta.matched_admin_pages, 20, 200).map((x) => x.toLowerCase()),
  ];

  if (moduleKey && metaStrings.some((x) => x.includes(moduleKey))) s += 8;
  if (pageKey && metaStrings.some((x) => x.includes(pageKey))) s += 6;
  if (pathname && metaStrings.some((x) => pathname.includes(x) || x.includes(pathname))) s += 8;

  if (
    pathname &&
    meta.matched_page_routes &&
    meta.matched_page_routes.some((r) =>
      pathname.includes(String(r || "").toLowerCase()),
    )
  ) {
    s += 10;
  }

  return s;
}

function scoreDoc(q: string, d: AskDocsDocRow, context?: AskDocsContext | null) {
  const query = (q || "").toLowerCase();
  const title = String(d?.title || "").toLowerCase();
  const section = String(d?.section || "").toLowerCase();
  const content = String(d?.content || "").toLowerCase();
  const tags = Array.isArray(d?.tags)
    ? d.tags.map((x) => String(x || "").toLowerCase())
    : [];
  const meta = normalizeDocMeta(d?.meta);

  let s = 0;
  if (title.includes(query)) s += 10;
  if (section.includes(query)) s += 6;

  const words = query.split(/\s+/).filter(Boolean).slice(0, 12);
  for (const w of words) {
    if (w.length < 3) continue;
    if (title.includes(w)) s += 4;
    if (section.includes(w)) s += 2;
    if (tags.some((t: string) => t.includes(w))) s += 3;
    if (content.includes(w)) s += 1;
  }

  const moduleKey = String(context?.moduleKey || "").toLowerCase().trim();
  if (moduleKey) {
    if (title.includes(moduleKey)) s += 4;
    if (section.includes(moduleKey)) s += 3;
    if (tags.some((t: string) => t.includes(moduleKey))) s += 3;
    if (content.includes(moduleKey)) s += 1;
  }

  const pageKey = String(context?.pageKey || "").toLowerCase().trim();
  if (pageKey) {
    if (title.includes(pageKey)) s += 4;
    if (section.includes(pageKey)) s += 3;
    if (content.includes(pageKey)) s += 1;
  }

  const pathname = String(context?.pathname || "").toLowerCase().trim();
  if (pathname) {
    if (title.includes(pathname)) s += 2;
    if (section.includes(pathname)) s += 2;
  }

  const docTitle = String(context?.doc?.title || "").toLowerCase().trim();
  if (docTitle) {
    if (title.includes(docTitle)) s += 14;
    if (section.includes(docTitle)) s += 4;
  }

  const docSection = String(context?.doc?.section || "").toLowerCase().trim();
  if (docSection) {
    if (section.includes(docSection)) s += 12;
    if (title.includes(docSection)) s += 3;
  }

  if (Array.isArray(context?.doc?.tags)) {
    for (const tagRaw of context.doc.tags) {
      const tag = String(tagRaw || "").toLowerCase().trim();
      if (!tag) continue;
      if (tags.some((t: string) => t.includes(tag))) s += 4;
      if (title.includes(tag)) s += 2;
      if (section.includes(tag)) s += 2;
      if (content.includes(tag)) s += 1;
    }
  }

  if (context?.source === "docs") s += 3;

  const metaTerms = [
    String(meta?.chapter_id || ""),
    String(meta?.chapter_title || ""),
    String(meta?.display_title || ""),
    String(meta?.section_key || ""),
    ...normalizeStringArray(meta?.route_hints, 12, 120),
    ...normalizeStringArray(meta?.matched_page_routes, 20, 160),
    ...normalizeStringArray(meta?.matched_admin_pages, 20, 200),
  ]
    .map((x) => x.toLowerCase())
    .filter(Boolean);

  for (const w of words) {
    if (w.length < 3) continue;
    if (metaTerms.some((t) => t.includes(w))) s += 2;
  }

  for (const token of [
    ...extractDocKeywords(moduleKey),
    ...extractDocKeywords(pageKey),
    ...extractDocKeywords(pathname),
    ...extractDocKeywords(docTitle),
    ...extractDocKeywords(docSection),
  ]) {
    if (metaTerms.some((t) => t.includes(token))) s += 3;
  }

  s += metaWeight(meta);
  s += contextualMetaWeight(meta, context);

  if (d.restaurant_id) s += 3;

  return s;
}

function buildManualContext(ranked: AskDocsDocRow[], context: AskDocsContext | null) {
  const ctxHead: string[] = [];

  if (context?.moduleKey) ctxHead.push(`Modulo aperto: ${context.moduleKey}`);
  if (context?.pageKey) ctxHead.push(`Pagina: ${context.pageKey}`);
  if (context?.pathname) ctxHead.push(`Percorso: ${context.pathname}`);
  if (context?.source) ctxHead.push(`Origine richiesta: ${context.source}`);
  if (context?.inputMode) ctxHead.push(`Modalità input: ${context.inputMode}`);

  if (context?.doc?.title) ctxHead.push(`Documento collegato: ${context.doc.title}`);
  if (context?.doc?.section) ctxHead.push(`Sezione collegata: ${context.doc.section}`);
  if (Array.isArray(context?.doc?.tags) && context.doc.tags.length) {
    ctxHead.push(`Tag collegati: ${context.doc.tags.join(", ")}`);
  }
  if (context?.doc?.excerpt) {
    ctxHead.push(`Estratto collegato: ${context.doc.excerpt}`);
  }

  const docsText = ranked
    .map((rawDoc, i) => {
      const d = normalizeDocRow(rawDoc);
      const meta = normalizeDocMeta(d.meta);
      const src = d.restaurant_id ? "INTERNO" : "WEPAX";

      const metaBits: string[] = [];
      if (meta?.chapter_kind) metaBits.push(`kind=${meta.chapter_kind}`);
      if (meta?.coverage_status) metaBits.push(`coverage=${meta.coverage_status}`);
      if (meta?.module_maturity) metaBits.push(`maturity=${meta.module_maturity}`);
      if (meta?.assistant_readiness) metaBits.push(`assist=${meta.assistant_readiness}`);
      if (meta?.publish_mode) metaBits.push(`publish=${meta.publish_mode}`);
      if (meta?.manual_visibility) metaBits.push(`visibility=${meta.manual_visibility}`);

      const head =
        `Fonte ${i + 1} (${src}) - ${d.title} - ${d.section} - v${d.version ?? 1}` +
        (metaBits.length ? ` - ${metaBits.join(" | ")}` : "");

      const bodyTxt = String(d.content || "").slice(0, 2600);
      return `${head}\n${bodyTxt}`;
    })
    .join("\n\n---\n\n");

  if (!ctxHead.length) return docsText;

  return ["CONTESTO OPERATIVO", ...ctxHead, "", "ESTRATTI DEL MANUALE", docsText].join("\n");
}

function humanModuleLabel(moduleKey: string) {
  switch (moduleKey) {
    case "dashboard":
      return "dashboard";
    case "cockpit_live":
      return "centro di controllo";
    case "director":
      return "Director";
    case "staff_hub":
      return "Staff Hub";
    case "staff_schedule":
      return "turni staff";
    case "staff":
      return "staff";
    case "reservations":
    case "prenotazioni":
      return "prenotazioni";
    case "reservation_form":
      return "scheda prenotazione";
    case "tables":
      return "sala tavoli";
    case "service_start":
      return "inizio servizio";
    case "service_end":
      return "fine servizio";
    case "analytics":
    case "ai_analytics":
      return "analisi";
    case "events":
      return "eventi";
    case "haccp":
      return "HACCP";
    default:
      return moduleKey || "schermata aperta";
  }
}

function buildNoSourcesAnswer(question: string, context: AskDocsContext | null) {
  const q = safeText(question, 400).toLowerCase();
  const moduleKey = safeText(context?.moduleKey, 80).toLowerCase();
  const moduleLabel = humanModuleLabel(moduleKey);
  const asksGenericHelp =
    !q ||
    q.includes("in cosa puoi aiutarmi") ||
    q.includes("come puoi aiutarmi") ||
    q.includes("cosa puoi fare") ||
    q.includes("da dove parto");
  const asksSummary =
    q.includes("riepilogo") ||
    q.includes("resoconto") ||
    q.includes("situazione") ||
    q.includes("fotografia");
  const asksPriority =
    q.includes("priorita") ||
    q.includes("priorità") ||
    q.includes("cosa faccio") ||
    q.includes("cosa devo fare") ||
    q.includes("cosa controllare");

  if (moduleKey === "dashboard" || moduleKey === "cockpit_live") {
    return [
      asksGenericHelp
        ? "Certo. Da qui ti sono utile soprattutto per leggere la situazione operativa e portarti subito sul punto giusto."
        : "Su questa richiesta non ti lascio nel vago: da qui ti conviene stringere sulla lettura operativa della schermata aperta.",
      "",
      "Possiamo fare una di queste tre cose adesso:",
      "1. capire dove il servizio sta stringendo davvero",
      "2. vedere cosa controllare per primo tra sala, prenotazioni e squadra",
      "3. individuare la schermata giusta dove intervenire subito",
      "",
      asksSummary
        ? "Se vuoi un riepilogo, scrivimi: fammi una fotografia operativa di questa schermata."
        : asksPriority
          ? "Se vuoi una priorità netta, scrivimi: dimmi il primo controllo da fare qui."
          : "Se vuoi, partiamo da una richiesta semplice: dimmi cosa controllare prima da qui.",
    ].join("\n");
  }

  if (moduleKey === "staff_hub" || moduleKey === "staff_schedule" || moduleKey === "staff") {
    return [
      asksGenericHelp
        ? "Sì. In questa area posso aiutarti a leggere pressione squadra, priorità del turno e punto più scoperto da presidiare."
        : "Qui ti conviene stringere sul lavoro vero del turno, non su una risposta generica.",
      "",
      "Possiamo fare subito una di queste cose:",
      "1. capire dove la squadra è più scoperta",
      "2. leggere qual è la priorità del capo sala o del reparto",
      "3. vedere quale passaggio del turno va rimesso in ordine adesso",
      "",
      "Se vuoi, scrivimi direttamente: leggimi il turno da questa schermata.",
    ].join("\n");
  }

  return [
    asksGenericHelp
      ? `Certo. Da ${moduleLabel} posso aiutarti a capire cosa guardare, cosa fare prima e dove conviene intervenire adesso.`
      : `Su questo punto non ho ancora un appiglio abbastanza forte dal manuale, ma da ${moduleLabel} ti posso comunque guidare in modo pratico.`,
    "",
    "Possiamo stringere subito su una di queste cose:",
    "1. il primo controllo da fare adesso",
    "2. la priorità più utile nella schermata aperta",
    "3. il punto preciso dove entrare per non perdere tempo",
  ].join("\n");
}

const SYSTEM = `
Sei l’Assistente Operativo di WePAX per ristoranti.

Parla in italiano semplice, pratico e diretto.
Non usare linguaggio da sviluppo o tecnico.
Non nominare API, query, database, backend, frontend, Next.js, React o termini simili.

Regole:
- Usa il contesto della pagina aperta se presente.
- Se la domanda arriva dal manuale o da una sezione specifica, resta aderente a quella sezione.
- Non inventare funzioni o pulsanti che non emergono dal materiale fornito.
- Se il manuale non basta, dillo in modo semplice e onesto.
- Dai più peso alle fonti operative più forti e più vicine alla pagina aperta.
- Non scrivere markdown grezzo o simboli decorativi inutili.

Formato desiderato:
- risposta breve e operativa
- passi numerati
- blocco finale "Cosa controllare"
- se serve: blocco finale "Se non funziona"
`.trim();

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as AskDocsBody;
    const question = safeText(body?.q, 1200);
    const context = sanitizeContext(body?.context);

    if (!question) {
      return NextResponse.json({ ok: false, error: "Domanda mancante." }, { status: 400 });
    }

    const sb = getDbClientOrThrow();

    const user = await getAuthedUserOrNull(sb);
    if (!user?.id) {
      return NextResponse.json(
        { ok: false, error: "Accesso non autorizzato. Effettua l’accesso e riprova." },
        { status: 401 },
      );
    }

    const tenantId = readTenantCandidate(req);

    if (tenantId) {
      try {
        await assertMemberOrThrow(sb, tenantId, String(user.id));
      } catch (e: any) {
        if (String(e?.code || "") === "NOT_MEMBER") {
          return NextResponse.json(
            { ok: false, error: "Accesso non autorizzato per questo ristorante." },
            { status: 403 },
          );
        }
        throw e;
      }
    }

    let tenantDocs: AskDocsDocRow[] = [];
    if (tenantId) {
      const { data, error } = await sb
        .from("ai_docs")
        .select("id,title,section,content,tags,restaurant_id,version,is_active,updated_at,meta")
        .eq("restaurant_id", tenantId)
        .eq("is_active", true)
        .order("updated_at", { ascending: false })
        .limit(200);

      if (error) throw error;
      tenantDocs = ((data || []) as AskDocsDocRow[]).map(normalizeDocRow);
    }

    const { data: gData, error: gErr } = await sb
      .from("ai_docs")
      .select("id,title,section,content,tags,restaurant_id,version,is_active,updated_at,meta")
      .is("restaurant_id", null)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(200);

    if (gErr) throw gErr;
    const globalDocs = ((gData || []) as AskDocsDocRow[]).map(normalizeDocRow);

    const queryHints = buildQueryHints(question, context);
    const scoringQuery = queryHints.join(" ").trim() || question;

    const pool = [...tenantDocs, ...globalDocs];
    const scored = pool
      .filter(isUsableManualDoc)
      .map((d) => ({ d, s: scoreDoc(scoringQuery, d, context) }))
      .sort((a, b) => b.s - a.s);

    const ranked = scored.slice(0, 4).map((x) => x.d);
    const bestScore = scored[0]?.s ?? 0;

    if (ranked.length === 0 || bestScore < 6) {
      return NextResponse.json({
        ok: true,
        answer: buildNoSourcesAnswer(question, context),
        sources: [],
        tenantIdUsed: tenantId || null,
        contextUsed: context,
      });
    }

    const manualContext = buildManualContext(ranked, context);

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({
        ok: true,
        answer:
          "Il tutor del manuale non è attivo in questo momento. Ti lascio comunque le sezioni più vicine alla domanda, così puoi orientarti subito nel modulo aperto.",
        sources: ranked.map((d) => ({
          title: d.title,
          section: d.section,
          scope: d.restaurant_id ? "tenant" : "global",
          version: d.version ?? 1,
        })),
        context_preview: manualContext.slice(0, 2000),
        tenantIdUsed: tenantId || null,
        contextUsed: context,
      });
    }

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! });

    const chat = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: 0.2,
      messages: [
        { role: "system", content: SYSTEM },
        {
          role: "user",
          content: `Domanda: ${question}\n\nContesto operativo e manuale:\n${manualContext}`,
        },
      ],
    });

    const rawAnswer =
      chat.choices[0]?.message?.content?.trim() ||
      "Non riesco a rispondere ora. Riprova tra poco.";

    const answer = cleanAssistantLikeText(rawAnswer);

    return NextResponse.json({
      ok: true,
      answer,
      sources: ranked.map((d) => ({
        title: d.title,
        section: d.section,
        scope: d.restaurant_id ? "tenant" : "global",
        version: d.version ?? 1,
      })),
      tenantIdUsed: tenantId || null,
      contextUsed: context,
    });
  } catch (e) {
    console.error("ask-docs error:", e);
    return NextResponse.json(
      {
        ok: false,
        error: "Errore durante la richiesta.",
      },
      { status: 500 },
    );
  }
}
