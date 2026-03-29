export type AssistantUiContext = {
  pathname: string;
  pageKey: string;
  moduleKey: string;
  source: "widget" | "docs" | "sidebar" | "cockpit" | "unknown";
  inputMode: "text" | "voice";
  doc?: {
    id?: string | number;
    title?: string | null;
    section?: string | null;
    tags?: string[] | null;
    excerpt?: string | null;
  };
};

export function cleanAssistantTextForDisplay(input: string) {
  return String(input || "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/(^|\n)-\s+/g, "$1• ")
    .replace(/(^|\n)\*\s+/g, "$1• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function prepareAssistantTextForSpeech(input: string) {
  return String(input || "")
    .replace(/`{1,3}/g, " ")
    .replace(/[\\/*_|~^#]+/g, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\[[^\]]*]\([^)]+\)/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/(^|\n)•\s+/g, "$1")
    .replace(/(^|\n)-\s+/g, "$1")
    .replace(/\bHACCP\b/g, "acca ci acca pi")
    .replace(/[()[\]{}<>]/g, " ")
    .replace(/[;,/]+/g, " ")
    .replace(/\s*[:]\s*/g, ". ")
    .replace(/\s*[|]+\s*/g, ". ")
    .replace(/\s*[–—-]\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isBadAssistantAnswer(
  answer: string,
  moduleKey: string,
  userMessage: string,
) {
  const a = String(answer || "").toLowerCase().trim();
  const m = String(moduleKey || "").toLowerCase().trim();
  const q = String(userMessage || "").toLowerCase().trim();

  if (!a) return true;

  const genericFailureHints = [
    "c'è stato un problema nel contattare il server ai",
    "posso comunque aiutarti con le funzioni base e i comandi rapidi",
    "non riesco a rispondere ora",
    "riprova tra poco",
  ];

  if (genericFailureHints.some((x) => a.includes(x))) return true;

  if (m === "haccp") {
    const bookingLeak =
      a.includes("per completare la prenotazione") ||
      a.includes("mi mancano: ora, nome, telefono") ||
      a.includes("nuova prenotazione");
    if (bookingLeak) return true;

    const askedAboutPage =
      q.includes("in questa pagina") ||
      q.includes("in questa schermata") ||
      q.includes("che sto guardando");

    const haccpGeneralTheory =
      a.includes("hazard analysis") ||
      a.includes("critical control points") ||
      a.includes("sette principi");

    if (askedAboutPage && haccpGeneralTheory) return true;
  }

  return false;
}

export function buildContextAwareFallback(
  userMessage: string,
  uiContext: AssistantUiContext,
): string {
  const q = String(userMessage || "").trim().toLowerCase();
  const moduleKey = String(uiContext.moduleKey || "").trim().toLowerCase();
  const pathname = String(uiContext.pathname || "").trim();

  if (moduleKey === "haccp" || pathname.includes("/admin/haccp")) {
    if (
      q.includes("manca") ||
      q.includes("mancanti") ||
      q.includes("cosa manca")
    ) {
      return [
        "Ti aiuto sulla pagina HACCP aperta.",
        "",
        "• controlla il riquadro mancanti",
        "• apri la fase attiva",
        "• chiudi prima il punto più urgente",
      ].join("\n");
    }

    if (
      q.includes("fuori range") ||
      q.includes("asset fuori range") ||
      q.includes("temperature")
    ) {
      return [
        "Ti guido sulle temperature HACCP.",
        "",
        "• apri la fase Temperature",
        "• guarda il riepilogo del giorno",
        "• controlla gli asset fuori range",
      ].join("\n");
    }

    return [
      "Ti aiuto sulla pagina HACCP aperta.",
      "",
      "• parti dal quadro del giorno",
      "• guarda mancanti e fase attiva",
      "• entra nel blocco che richiede attenzione",
    ].join("\n");
  }

  if (moduleKey === "service_start") {
    return [
      "Sei in Inizio servizio.",
      "",
      "• controlla squadra e carico",
      "• verifica tavoli e moduli collegati",
      "• chiudi un blocco alla volta",
    ].join("\n");
  }

  if (moduleKey === "service_end") {
    return [
      "Sei in Fine servizio.",
      "",
      "• controlla cosa resta aperto",
      "• chiudi consegne e note",
      "• lascia il turno pulito",
    ].join("\n");
  }

  if (moduleKey === "tables") {
    return [
      "Sei nella gestione tavoli.",
      "",
      "• controlla l’area attiva",
      "• verifica tavoli e arrivi",
      "• apri il tavolo che ti interessa",
    ].join("\n");
  }

  return [
    "Ti aiuto sulla schermata aperta.",
    "",
    `• modulo: ${uiContext.moduleKey || "corrente"}`,
    `• percorso: ${uiContext.pathname || "non disponibile"}`,
  ].join("\n");
}