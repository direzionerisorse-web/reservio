import { createClient } from "@supabase/supabase-js";

export type DocsAssistSource = {
  id?: string | number | null;
  title: string;
  section: string;
  scope: "tenant" | "global";
  version: number;
  updatedAt?: string | null;
  tags?: string[];
  meta?: DocsAssistDocMeta | null;
};

export type DocsAssistContextResult = {
  contextText: string;
  sources: DocsAssistSource[];
};

export type DocsAssistParsedIntentLike = {
  type?: string | null;
};

export type DocsAssistUiContextLike = {
  source?: string | null;
  moduleKey?: string | null;
  pageKey?: string | null;
  pathname?: string | null;
  inputMode?: string | null;
  doc?: {
    title?: string | null;
    section?: string | null;
    tags?: string[] | null;
    excerpt?: string | null;
  };
};

type DocsAssistDocMeta = {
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

type DocsAssistDocRow = {
  id?: string | null;
  title?: string | null;
  section?: string | null;
  content?: string | null;
  tags?: unknown[] | null;
  restaurant_id?: string | null;
  version?: number | null;
  is_active?: boolean | null;
  updated_at?: string | null;
  meta?: DocsAssistDocMeta | null;
};

function safeText(v: unknown, max = 200): string {
  return String(v ?? "")
    .trim()
    .slice(0, Math.max(0, max));
}

function sanitizeUiContext(
  uiContext?: DocsAssistUiContextLike | null,
): DocsAssistUiContextLike | null {
  if (!uiContext) return null;

  return {
    source: safeText(uiContext.source, 40) || null,
    moduleKey: safeText(uiContext.moduleKey, 80) || null,
    pageKey: safeText(uiContext.pageKey, 120) || null,
    pathname: safeText(uiContext.pathname, 240) || null,
    inputMode: safeText(uiContext.inputMode, 40) || null,
    doc: uiContext.doc
      ? {
          title: safeText(uiContext.doc.title, 180) || null,
          section: safeText(uiContext.doc.section, 220) || null,
          tags: Array.isArray(uiContext.doc.tags)
            ? uiContext.doc.tags
                .map((tag) => safeText(tag, 60))
                .filter(Boolean)
                .slice(0, 12)
            : null,
          excerpt: safeText(uiContext.doc.excerpt, 500) || null,
        }
      : undefined,
  };
}

function sbAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRole) {
    throw new Error("Missing Supabase admin env for docs assist context");
  }

  return createClient(url, serviceRole, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function normalizeStringArray(value: unknown, maxItems = 12, maxLen = 120): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((x) => safeText(x, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function normalizeDocMeta(meta: unknown): DocsAssistDocMeta | null {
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

function normalizeDocRow(row: DocsAssistDocRow): DocsAssistDocRow {
  return {
    ...row,
    title: safeText(row.title, 220) || null,
    section: safeText(row.section, 220) || null,
    content: safeText(row.content, 20_000) || null,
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

function extractDocKeywords(value: string): string[] {
  return String(value || "")
    .toLowerCase()
    .split(/[\s/_.\-:|()[\],]+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .filter((x) => x.length >= 3)
    .slice(0, 20);
}

function metaWeight(meta: DocsAssistDocMeta | null | undefined) {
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
  meta: DocsAssistDocMeta | null | undefined,
  context?: DocsAssistUiContextLike | null,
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

export function shouldUseDocsAssist(
  userMessage: string,
  parsed: DocsAssistParsedIntentLike,
  uiContext?: DocsAssistUiContextLike | null,
): boolean {
  const m = String(userMessage || "").toLowerCase().trim();
  const source = String(uiContext?.source || "").toLowerCase();

  if (source === "docs") return true;

  const hints = [
    "come faccio",
    "come si fa",
    "come funziona",
    "spiegami",
    "spiega",
    "procedura",
    "manuale",
    "guida",
    "istruzioni",
    "passaggi",
    "passaggio",
    "step",
    "cosa devo fare",
    "cosa faccio qui",
    "come uso",
    "come devo",
    "aiutami a capire",
    "haccp",
  ];

  if (hints.some((x) => m.includes(x))) return true;
  if (parsed.type === "help") return true;

  return false;
}

export function buildDocsAssistQueryHints(
  question: string,
  context: DocsAssistUiContextLike | null,
): string[] {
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

  return Array.from(new Set(parts.map((x) => x.trim()).filter(Boolean))).slice(
    0,
    16,
  );
}

export function scoreDocsAssistDoc(
  q: string,
  d: DocsAssistDocRow,
  context?: DocsAssistUiContextLike | null,
) {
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
    if (title.includes(docTitle)) s += 8;
    if (section.includes(docTitle)) s += 2;
  }

  const docSection = String(context?.doc?.section || "").toLowerCase().trim();
  if (docSection) {
    if (section.includes(docSection)) s += 8;
    if (title.includes(docSection)) s += 2;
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

  const metaTerms = [
    String(meta?.chapter_id || ""),
    String(meta?.chapter_title || ""),
    String(meta?.display_title || ""),
    String(meta?.section_key || ""),
    ...normalizeStringArray(meta?.route_hints, 12, 120),
    ...normalizeStringArray(meta?.matched_page_routes, 20, 160),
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

export function buildDocsAssistContextText(
  ranked: DocsAssistDocRow[],
  context: DocsAssistUiContextLike | null,
) {
  const ctxHead: string[] = [];

  if (context?.moduleKey) ctxHead.push(`Modulo aperto: ${context.moduleKey}`);
  if (context?.pageKey) ctxHead.push(`Pagina: ${context.pageKey}`);
  if (context?.pathname) ctxHead.push(`Percorso: ${context.pathname}`);
  if (context?.source) ctxHead.push(`Origine richiesta: ${context.source}`);
  if (context?.inputMode) ctxHead.push(`Modalità input: ${context.inputMode}`);

  if (context?.doc?.title)
    ctxHead.push(`Documento collegato: ${context.doc.title}`);
  if (context?.doc?.section)
    ctxHead.push(`Sezione collegata: ${context.doc.section}`);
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
      const src = d.restaurant_id ? "TENANT" : "GLOBAL";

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

      const bodyTxt = String(d.content || "").slice(0, 2200);
      return `${head}\n${bodyTxt}`;
    })
    .join("\n\n---\n\n");

  if (!ctxHead.length) return docsText;

  return [
    "CONTESTO PAGINA/MODULO",
    ...ctxHead,
    "",
    "MANUALE OPERATIVO (estratti)",
    docsText,
  ].join("\n");
}

export async function fetchDocsAssistContext(opts: {
  question: string;
  restaurantId?: string | null;
  uiContext?: DocsAssistUiContextLike | null;
}): Promise<DocsAssistContextResult> {
  try {
    const sb = sbAdmin();
    const restaurantId = opts.restaurantId ?? null;
    const uiContext = sanitizeUiContext(opts.uiContext ?? null);

    let tenantDocs: DocsAssistDocRow[] = [];
    if (restaurantId) {
      const { data, error } = await sb
        .from("ai_docs")
        .select(
          "id,title,section,content,tags,restaurant_id,version,is_active,updated_at,meta",
        )
        .eq("restaurant_id", restaurantId)
        .eq("is_active", true)
        .order("updated_at", { ascending: false })
        .limit(200);

      if (error) {
        console.warn("fetchDocsAssistContext tenant docs error:", error.message);
      } else {
        tenantDocs = (data || []).map((row) => normalizeDocRow(row as DocsAssistDocRow));
      }
    }

    const { data: gData, error: gErr } = await sb
      .from("ai_docs")
      .select(
        "id,title,section,content,tags,restaurant_id,version,is_active,updated_at,meta",
      )
      .is("restaurant_id", null)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(200);

    if (gErr) {
      console.warn("fetchDocsAssistContext global docs error:", gErr.message);
    }

    const globalDocs = (gData || []).map((row) => normalizeDocRow(row as DocsAssistDocRow));
    const pool = [...tenantDocs, ...globalDocs];
    if (!pool.length) return { contextText: "", sources: [] };

    const scoringQuery =
      buildDocsAssistQueryHints(opts.question, uiContext).join(" ").trim() ||
      opts.question;

    const ranked = pool
      .map((d) => ({ d, s: scoreDocsAssistDoc(scoringQuery, d, uiContext) }))
      .filter((x) => {
        const meta = normalizeDocMeta(x.d.meta);
        if (meta?.manual_visibility === "internal") return false;
        if (meta?.publish_mode === "skip") return false;
        return true;
      })
      .sort((a, b) => b.s - a.s)
      .slice(0, 4)
      .map((x) => x.d);

    if (!ranked.length) return { contextText: "", sources: [] };

    return {
      contextText: buildDocsAssistContextText(ranked, uiContext),
      sources: ranked.map((d) => ({
        id: d.id ?? null,
        title: String(d.title || "").trim() || "Documento",
        section: String(d.section || "").trim() || "Sezione",
        scope: d.restaurant_id ? "tenant" : "global",
        version: Number(d.version ?? 1) || 1,
        updatedAt: d.updated_at || null,
        tags: Array.isArray(d.tags)
          ? d.tags.map((tag) => safeText(tag, 60)).filter(Boolean).slice(0, 12)
          : [],
        meta: normalizeDocMeta(d.meta),
      })),
    };
  } catch (err) {
    console.warn("fetchDocsAssistContext error (ignored):", err);
    return { contextText: "", sources: [] };
  }
}
