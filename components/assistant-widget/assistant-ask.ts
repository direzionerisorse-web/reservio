export type AssistantAskEventDetail = {
  prompt: string;
  autoSend?: boolean;
  focus?: boolean;
  source?: "docs" | "sidebar" | "cockpit" | "unknown";
  open?: boolean;
  doc?: {
    id?: string | number;
    title?: string | null;
    section?: string | null;
    tags?: string[] | null;
    excerpt?: string | null;
  };
};

export function safeAskDetail(input: any): AssistantAskEventDetail | null {
  const d = input && typeof input === "object" ? input : null;
  if (!d) return null;

  const prompt = String((d as any).prompt ?? "").trim();
  if (!prompt) return null;

  const docIn =
    (d as any).doc && typeof (d as any).doc === "object"
      ? (d as any).doc
      : null;

  const clean: AssistantAskEventDetail = {
    prompt: prompt.slice(0, 2400),
    autoSend: Boolean((d as any).autoSend),
    focus:
      (d as any).focus === undefined ? true : Boolean((d as any).focus),
    open: (d as any).open === undefined ? true : Boolean((d as any).open),
    source: (d as any).source || "unknown",
    doc: docIn
      ? {
          id: docIn.id,
          title: docIn.title ? String(docIn.title).slice(0, 180) : null,
          section: docIn.section
            ? String(docIn.section).slice(0, 220)
            : null,
          tags: Array.isArray(docIn.tags)
            ? docIn.tags
                .map((x: any) => String(x || "").trim())
                .filter(Boolean)
                .slice(0, 12)
            : null,
          excerpt: docIn.excerpt
            ? String(docIn.excerpt).slice(0, 1800)
            : null,
        }
      : undefined,
  };

  return clean;
}

export function buildPrefillFromAsk(d: AssistantAskEventDetail) {
  const bits: string[] = [];
  bits.push(d.prompt);

  if (d.doc) {
    const t = d.doc.title ? String(d.doc.title).trim() : "";
    const s = d.doc.section ? String(d.doc.section).trim() : "";
    const tags =
      Array.isArray(d.doc.tags) && d.doc.tags.length
        ? d.doc.tags.join(", ")
        : "";
    const ex = d.doc.excerpt ? String(d.doc.excerpt).trim() : "";

    const ctx: string[] = [];
    if (t) ctx.push(`Documento: ${t}`);
    if (s) ctx.push(`Sezione: ${s}`);
    if (tags) ctx.push(`Tag: ${tags}`);
    if (ex) ctx.push(`Estratto: ${ex}`);

    if (ctx.length) {
      bits.push("");
      bits.push("Contesto:");
      bits.push(ctx.map((x) => `• ${x}`).join("\n"));
    }
  }

  return bits.join("\n");
}

type BindAssistantAskEventsInput = {
  onAskAction: (detail: AssistantAskEventDetail) => void;
  onOpenAction: (prefill: string) => void;
};

export function bindAssistantAskEvents({
  onAskAction,
  onOpenAction,
}: BindAssistantAskEventsInput) {
  function onAsk(ev: Event) {
    const ce = ev as CustomEvent;
    const detail = safeAskDetail((ce as any)?.detail);
    if (!detail) return;
    onAskAction(detail);
  }

  function onOpen(ev: Event) {
    const ce = ev as CustomEvent;
    const prefill = String((ce as any)?.detail?.prefill ?? "").trim();
    if (!prefill) return;
    onOpenAction(prefill);
  }

  window.addEventListener("wepax:assistant:ask", onAsk as EventListener);
  window.addEventListener("reservio:assistant:ask", onAsk as EventListener);
  window.addEventListener("wepax:assistant:open", onOpen as EventListener);
  window.addEventListener("reservio:assistant:open", onOpen as EventListener);

  return () => {
    window.removeEventListener("wepax:assistant:ask", onAsk as EventListener);
    window.removeEventListener(
      "reservio:assistant:ask",
      onAsk as EventListener,
    );
    window.removeEventListener("wepax:assistant:open", onOpen as EventListener);
    window.removeEventListener(
      "reservio:assistant:open",
      onOpen as EventListener,
    );
  };
}