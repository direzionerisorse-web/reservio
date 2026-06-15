import type { AssistantUiContext } from "./assistant_nora_prompt";

export function sanitizeUiContext(
  input?: AssistantUiContext | null,
): AssistantUiContext | null {
  const raw = input && typeof input === "object" ? input : null;
  if (!raw) return null;

  const sourceRaw = String(raw.source || "unknown").trim().toLowerCase();
  const source: AssistantUiContext["source"] =
    sourceRaw === "widget" ||
    sourceRaw === "docs" ||
    sourceRaw === "sidebar" ||
    sourceRaw === "cockpit" ||
    sourceRaw === "mobile_nora"
      ? sourceRaw
      : "unknown";

  const inputModeRaw = String(raw.inputMode || "text").trim().toLowerCase();
  const inputMode: AssistantUiContext["inputMode"] =
    inputModeRaw === "voice" ? "voice" : "text";

  return {
    pathname: String(raw.pathname || "").trim().slice(0, 220),
    pageKey: String(raw.pageKey || "").trim().slice(0, 120) || "unknown",
    moduleKey: String(raw.moduleKey || "").trim().slice(0, 80) || "unknown",
    source,
    inputMode,
    doc: raw.doc
      ? {
          id: raw.doc.id,
          title: raw.doc.title
            ? String(raw.doc.title).trim().slice(0, 180)
            : null,
          section: raw.doc.section
            ? String(raw.doc.section).trim().slice(0, 220)
            : null,
          tags: Array.isArray(raw.doc.tags)
            ? raw.doc.tags
                .map((x: unknown) => String(x || "").trim())
                .filter(Boolean)
                .slice(0, 12)
            : null,
          excerpt: raw.doc.excerpt
            ? String(raw.doc.excerpt).trim().slice(0, 1200)
            : null,
        }
      : undefined,
  };
}

export function compactUiContextForMeta(ctx?: AssistantUiContext | null) {
  if (!ctx) return null;

  return {
    pathname: ctx.pathname,
    pageKey: ctx.pageKey,
    moduleKey: ctx.moduleKey,
    source: ctx.source,
    inputMode: ctx.inputMode,
    docTitle: ctx.doc?.title || null,
    docSection: ctx.doc?.section || null,
    docTags: ctx.doc?.tags || null,
  };
}

export function elapsedMs(startedAt: number) {
  return Math.max(0, Date.now() - startedAt);
}
