// app/api/assistant_v7/assistant_nora_web_answer.ts
// Helper dedicati alla verifica web esplicita e alla costruzione risposta fonti Nora.

type NoraWebAnswerSource = {
  title?: string | null;
  url?: string | null;
  snippet?: string | null;
  provider?: string | null;
};

type NoraWebAnswerContext = {
  used: boolean;
  unavailable: boolean;
  provider?: string | null;
  providerError?: string | null;
  sources?: NoraWebAnswerSource[];
};

function normalizeWebIntentText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAnyWebIntentSignal(text: string, signals: string[]) {
  return signals.some((signal) => text.includes(signal));
}

function cleanText(value: unknown) {
  return String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizedSearchText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isExplicitWebVerificationRequest(message: string): boolean {
  const text = normalizeWebIntentText(message);

  if (!text) return false;

  const explicitVerificationSignals = [
    "verifica online",
    "verificare online",
    "controlla online",
    "controllare online",
    "cerca online le fonti",
    "cercare online le fonti",
    "cerca sul web le fonti",
    "controlla sul web le fonti",
    "verifica sul web le fonti",
    "fonti aggiornate",
    "fonte aggiornata",
    "fonti online",
    "fonte online",
    "fonti ufficiali",
    "fonte ufficiale",
    "citami le fonti",
    "dammi le fonti",
    "trovami le fonti",
    "stessa ricerca sul web",
    "stessa ricerca online",
    "ricerca fonti sul web",
    "ricerca fonti online",
  ];

  if (hasAnyWebIntentSignal(text, explicitVerificationSignals)) {
    return true;
  }

  const webSupportSignals = [
    "anche dal web",
    "anche online",
    "con il web",
    "dal web",
    "online",
    "internet",
    "sul web",
  ];

  const adviceOrWorkSignals = [
    "aiutami",
    "mi aiuti",
    "consigli",
    "consiglio",
    "come posso",
    "come faccio",
    "cosa posso fare",
    "regole",
    "linee guida",
    "buone pratiche",
    "idee",
    "strategia",
    "migliorare",
    "scrivi",
    "prepara",
    "fammi",
    "spiegami",
    "dimmi",
    "bon ton",
    "hospitality",
    "ospitalita",
    "accoglienza",
    "servizio",
    "sala",
    "cliente",
    "clienti",
    "staff",
    "marketing",
    "menu",
    "eventi",
    "prenotazioni",
    "tavoli",
    "haccp",
  ];

  const hasWebSupport = hasAnyWebIntentSignal(text, webSupportSignals);
  const hasAdviceOrWork = hasAnyWebIntentSignal(text, adviceOrWorkSignals);

  if (hasWebSupport && hasAdviceOrWork) {
    return false;
  }

  return false;
}

export function isGeneralKnowledgeResearchRequest(message: string): boolean {
  const text = normalizeWebIntentText(message);

  if (!text) return false;

  const asksForHelp =
    /\b(mi aiuti|aiutami|mi dai|dammi|vorrei|voglio|spiegami|consigliami|suggerisc|suggerimenti|idee|regole|best practice|buone pratiche|come posso|come faccio|cosa posso|cosa devo|fammi|preparami)\b/.test(
      text,
    );

  const hospitalityOrBusinessTopic =
    /\b(bon ton|galateo|hospitality|ospitalita|accoglienza|servizio|sala|cliente|clienti|reclamo|recensione|recensioni|comunicazione|whatsapp|email|staff|cameriere|maitre|direttore di sala|marketing|fidelizzazione|loyalty|menu engineering|upselling|cross selling|customer care|esperienza cliente|reputation|brand|premium|ristorante|locale|bar|pizzeria)\b/.test(
      text,
    );

  const webOrModernity =
    /\b(web|online|internet|fonti|fonte|cerca|ricerca|verifica|aggiornato|moderno|moderna|trend|benchmark)\b/.test(
      text,
    );

  return asksForHelp && (hospitalityOrBusinessTopic || webOrModernity);
}

export function isFollowUpWebVerificationRequest(message: string): boolean {
  const text = String(message || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return false;

  return (
    /\b(stessa ricerca|stesso controllo|come sopra|anche online|sul web|online)\b/.test(
      text,
    ) &&
    /\b(trovami|cerca|verifica|controlla|fonti|ricerca)\b/.test(text)
  );
}

export function isWebSupportedKnowledgeOrAdviceRequest(
  message: string,
): boolean {
  const text = normalizeWebIntentText(message);

  if (!text) return false;

  const knowledgeSignals = [
    "mi aiuti",
    "aiutami",
    "spiegami",
    "dimmi",
    "consigli",
    "consiglio",
    "regole",
    "linee guida",
    "buone pratiche",
    "come posso",
    "come faccio",
    "cosa posso fare",
    "idee",
    "strategia",
    "migliorare",
    "scrivi",
    "prepara",
    "fammi",
    "bon ton",
    "hospitality",
    "ospitalita",
    "accoglienza",
    "servizio",
    "sala",
    "cliente",
    "clienti",
    "staff",
    "marketing",
    "menu",
    "eventi",
    "prenotazioni",
    "tavoli",
    "haccp",
  ];

  const webSignals = [
    "anche dal web",
    "anche online",
    "con il web",
    "dal web",
    "sul web",
    "online",
    "internet",
    "fonti",
    "fonti aggiornate",
  ];

  return (
    hasAnyWebIntentSignal(text, knowledgeSignals) &&
    hasAnyWebIntentSignal(text, webSignals)
  );
}

export function buildWebVerificationLookupMessage(args: {
  userMessage: string;
  previousUserMessage?: string | null;
}) {
  const current = String(args.userMessage || "").trim();
  const previous = String(args.previousUserMessage || "").trim();

  if (!current) return previous;

  if (previous && isFollowUpWebVerificationRequest(current)) {
    return [previous, current].join(" ").replace(/\s+/g, " ").trim();
  }

  return current;
}

function scoreWebSourceForNora(args: {
  source: NoraWebAnswerSource;
  isRestaurantLaborRequest: boolean;
}) {
  const haystack = normalizedSearchText(
    [args.source.title, args.source.url, args.source.snippet]
      .filter(Boolean)
      .join(" "),
  );

  let score = 0;

  if (haystack.includes("fipe")) score += 80;
  if (haystack.includes("confcommercio")) score += 70;
  if (haystack.includes("pubblici esercizi")) score += 60;
  if (haystack.includes("ristorazione")) score += 45;
  if (haystack.includes("turismo")) score += 30;
  if (haystack.includes("ccnl")) score += 35;
  if (haystack.includes("tabelle retributive")) score += 35;
  if (haystack.includes("livelli")) score += 20;
  if (haystack.includes("periodo di prova")) score += 25;
  if (haystack.includes("quadro") || haystack.includes("qa")) score += 20;

  if (haystack.includes("lexplain")) score += 12;
  if (haystack.includes("soldioggi")) score += 4;
  if (haystack.includes("jet hr")) score += 14;

  if (args.isRestaurantLaborRequest) {
    if (haystack.includes("search console")) score -= 120;
    if (haystack.includes("verifica sito")) score -= 100;
    if (haystack.includes("crawler")) score -= 100;
    if (haystack.includes("zendesk")) score -= 80;
    if (haystack.includes("google")) score -= 70;
    if (
      haystack.includes("ccnl commercio") &&
      !haystack.includes("pubblici esercizi")
    ) {
      score -= 45;
    }
    if (
      haystack.includes("quanto guadagna un quadro") &&
      !haystack.includes("ccnl")
    ) {
      score -= 35;
    }
  }

  return score;
}

export function buildExplicitWebVerificationAnswer(args: {
  internalAnswer?: string | null;
  webContext: NoraWebAnswerContext;
}) {
  const internalAnswer = String(args.internalAnswer || "").trim();
  const sources = Array.isArray(args.webContext.sources)
    ? args.webContext.sources
    : [];

  const requestText = normalizedSearchText(
    [
      internalAnswer,
      args.webContext.provider,
      ...sources.map((source) =>
        [source.title, source.url, source.snippet].filter(Boolean).join(" "),
      ),
    ].join(" "),
  );

  const isRestaurantLaborRequest =
    /\b(ccnl|fipe|confcommercio|pubblici esercizi|ristorazione|turismo|livello|livelli|quadro|qa|qb|periodo di prova|retribuzione|stipendio|lordo|netto|tabelle retributive)\b/.test(
      requestText,
    );

  const rankedSources = sources
    .map((source) => ({
      source,
      score: scoreWebSourceForNora({
        source,
        isRestaurantLaborRequest,
      }),
    }))
    .filter((item) => {
      if (!isRestaurantLaborRequest) return true;
      return item.score > -20;
    })
    .sort((a, b) => b.score - a.score)
    .map((item) => item.source);

  const sourceLines = rankedSources
    .slice(0, 4)
    .map((source, index) => {
      const title = cleanText(source.title || `Fonte ${index + 1}`).trim();
      const url = String(source.url || "").trim();

      const label =
        index === 0
          ? "Fonte principale"
          : index === 1
            ? "Fonte istituzionale / confronto"
            : "Fonte di confronto";

      return [`${index + 1}. ${label}: ${title}`, url ? url : ""]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");

  if (args.webContext.used && sourceLines && rankedSources.length > 0) {
    return [
      internalAnswer ||
        "Ho fatto la verifica online e ho trovato fonti utili da confrontare.",
      "",
      "Fonti trovate per la verifica",
      "",
      sourceLines,
      "",
      "Nota operativa",
      "Uso queste fonti come controllo esterno. Per contratto, prova e cedolino, la conferma finale deve restare sul testo CCNL primario o sul consulente.",
    ]
      .filter(Boolean)
      .join("\n");
  }

  return [
    internalAnswer ||
      "Su questo punto non ho una fonte online utilizzabile in runtime.",
    "",
    "Ho provato ad attivare la verifica web, ma non ho ottenuto fonti affidabili da usare nella risposta.",
    args.webContext.provider ? `Provider: ${args.webContext.provider}` : "",
    args.webContext.providerError
      ? `Errore: ${args.webContext.providerError}`
      : "",
    "",
    "Per non inventare, resto sui dati interni disponibili e lo segnerei comunque da confermare sul testo CCNL primario o dal consulente.",
  ]
    .filter(Boolean)
    .join("\n");
}