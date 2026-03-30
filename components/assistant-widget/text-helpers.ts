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

function joinLines(lines: Array<string | null | undefined>) {
  return lines.filter(Boolean).join("\n");
}

function section(title: string, items: string[]) {
  if (!items.length) return "";
  return joinLines([title, ...items.map((item) => `• ${item}`)]);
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
      return joinLines([
        "Ecco come leggere rapidamente questa schermata HACCP.",
        "",
        section("Priorità adesso", [
          "controlla prima il riquadro dei mancanti",
          "entra nella fase attiva del giorno",
          "chiudi subito il punto più urgente o fuori soglia",
        ]),
        "",
        section("Dove guardare", [
          "riepilogo del giorno",
          "blocco operativo aperto",
          "eventuali follow-up ancora in sospeso",
        ]),
      ]);
    }

    if (
      q.includes("fuori range") ||
      q.includes("asset fuori range") ||
      q.includes("temperature")
    ) {
      return joinLines([
        "Ti guido sulle temperature della pagina HACCP aperta.",
        "",
        section("Controlla subito", [
          "quanti asset risultano fuori range",
          "se manca una registrazione del giorno",
          "se c'è una nota correttiva da completare",
        ]),
        "",
        section("Passo operativo", [
          "apri la fase Temperature",
          "leggi il riepilogo del giorno",
          "entra prima sull'asset che richiede attenzione",
        ]),
      ]);
    }

    if (
      q.includes("resoconto") ||
      q.includes("riepilogo") ||
      q.includes("situazione") ||
      q.includes("fotografia")
    ) {
      return joinLines([
        "Situazione HACCP della schermata aperta.",
        "",
        section("Lettura consigliata", [
          "parti dallo stato del giorno",
          "verifica se ci sono registrazioni mancanti",
          "controlla eventuali asset fuori range o follow-up aperti",
        ]),
        "",
        section("Cosa fare adesso", [
          "chiudi prima le anomalie attive",
          "poi completa la fase operativa in corso",
          "infine verifica il riepilogo finale della giornata",
        ]),
      ]);
    }

    return joinLines([
      "Ti accompagno nella schermata HACCP aperta.",
      "",
      section("Da dove partire", [
        "guarda prima il quadro del giorno",
        "verifica mancanti, anomalie e fase attiva",
        "apri il blocco che richiede attenzione adesso",
      ]),
      "",
      section("Obiettivo", [
        "capire subito cosa è già a posto",
        "vedere cosa manca",
        "chiudere con ordine il prossimo passaggio operativo",
      ]),
    ]);
  }

  if (moduleKey === "service_start") {
    return joinLines([
      "Sei in Inizio servizio.",
      "",
      section("Prima lettura utile", [
        "controlla squadra, strumenti e assetto iniziale",
        "verifica tavoli, carico e moduli collegati",
        "chiudi un blocco alla volta senza lasciare conferme sospese",
      ]),
      "",
      section("Focus operativo", [
        "porta in verde i punti essenziali",
        "apri solo il modulo che ti serve adesso",
      ]),
    ]);
  }

  if (moduleKey === "service_end") {
    return joinLines([
      "Sei in Fine servizio.",
      "",
      section("Controlla prima", [
        "cosa è ancora aperto",
        "eventuali consegne, note o passaggi da chiudere",
        "se il turno può essere lasciato pulito e leggibile",
      ]),
      "",
      section("Obiettivo", [
        "chiudere il servizio con ordine",
        "lasciare il passaggio successivo chiaro",
      ]),
    ]);
  }

  if (moduleKey === "tables") {
    return joinLines([
      "Sei nella gestione tavoli.",
      "",
      section("Cosa guardare", [
        "area attiva",
        "tavoli occupati, liberi o da assegnare",
        "arrivi o situazioni che richiedono movimento rapido",
      ]),
      "",
      section("Passo utile", [
        "apri il tavolo che ti interessa e controlla subito l'azione disponibile",
      ]),
    ]);
  }

  return joinLines([
    "Ti aiuto sulla schermata che hai aperto.",
    "",
    section("Contesto", [
      `modulo: ${uiContext.moduleKey || "corrente"}`,
      `percorso: ${uiContext.pathname || "non disponibile"}`,
    ]),
    "",
    section("Come posso aiutarti meglio", [
      "chiedimi un riepilogo rapido",
      "chiedimi cosa controllare adesso",
      "oppure chiedimi la priorità operativa della schermata",
    ]),
  ]);
}