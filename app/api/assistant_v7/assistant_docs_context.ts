import { createClient } from "@supabase/supabase-js";

export type DocsAssistSource = {
  title: string;
  section: string;
  scope: "tenant" | "global";
  version: number;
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
    .map((d, i) => {
      const src = d.restaurant_id ? "TENANT" : "GLOBAL";
      const head = `Fonte ${i + 1} (${src}) - ${d.title} - ${d.section} - v${d.version ?? 1}`;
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
          "id,title,section,content,tags,restaurant_id,version,is_active,updated_at",
        )
        .eq("restaurant_id", restaurantId)
        .eq("is_active", true)
        .order("updated_at", { ascending: false })
        .limit(200);

      if (error) {
        console.warn("fetchDocsAssistContext tenant docs error:", error.message);
      } else {
        tenantDocs = (data || []) as DocsAssistDocRow[];
      }
    }

    const { data: gData, error: gErr } = await sb
      .from("ai_docs")
      .select(
        "id,title,section,content,tags,restaurant_id,version,is_active,updated_at",
      )
      .is("restaurant_id", null)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(200);

    if (gErr) {
      console.warn("fetchDocsAssistContext global docs error:", gErr.message);
    }

    const globalDocs = (gData || []) as DocsAssistDocRow[];
    const pool = [...tenantDocs, ...globalDocs];
    if (!pool.length) return { contextText: "", sources: [] };

    const scoringQuery =
      buildDocsAssistQueryHints(opts.question, uiContext).join(" ").trim() ||
      opts.question;

    const ranked = pool
      .map((d) => ({ d, s: scoreDocsAssistDoc(scoringQuery, d, uiContext) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 4)
      .map((x) => x.d);

    if (!ranked.length) return { contextText: "", sources: [] };

    return {
      contextText: buildDocsAssistContextText(ranked, uiContext),
      sources: ranked.map((d) => ({
        title: String(d.title || "").trim() || "Documento",
        section: String(d.section || "").trim() || "Sezione",
        scope: d.restaurant_id ? "tenant" : "global",
        version: Number(d.version ?? 1) || 1,
      })),
    };
  } catch (err) {
    console.warn("fetchDocsAssistContext error (ignored):", err);
    return { contextText: "", sources: [] };
  }
}