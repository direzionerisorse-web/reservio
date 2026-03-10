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
  doc?: {
    title?: string | null;
    section?: string | null;
    tags?: string[] | null;
    excerpt?: string | null;
  };
};

function safeText(v: unknown, max = 200): string {
  return String(v ?? "")
    .trim()
    .slice(0, Math.max(0, max));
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