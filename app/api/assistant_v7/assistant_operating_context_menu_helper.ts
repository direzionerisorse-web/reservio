/**
 * app/api/assistant_v7/assistant_operating_context_menu_helper.ts
 *
 * Gestione continuazione flusso operativo dominio "menu" per Nora.
 *
 * - Utility inline: nessuna dipendenza esterna.
 * - Matching a score con priorità: evita falsi positivi da keyword sovrapposte.
 * - Fallback operativo: Nora non perde il flusso, chiede in modo mirato.
 * - Branch completi: carta ristorante, evento, weekend, struttura/food cost,
 *   degustazione, beverage/vini.
 * - Step gestito dinamicamente da activeFlowData.
 * - Raccolta dettagli evento: tipo evento, pax totali, bambini, adulti.
 * - Fix: se il messaggio ha dettagli evento e il flow è evento o neutro, forza "event".
 * - Fix: una nuova richiesta generica "prepara un menu" resetta davvero il flow precedente.
 * - Fix: una nuova richiesta specifica "preparami un menu evento" resetta i dettagli precedenti.
 * - Fix: menuKind salvato nel flowData viene rispettato come fallback solo se non c'è reset.
 */

export type OperatingContextMenuContinuationDomain = "menu";

export type OperatingContextMenuContinuationLocalReply = {
  answer: string;
  domain: OperatingContextMenuContinuationDomain;
  flowData: Record<string, unknown>;
};

// ─── Utility inline ───────────────────────────────────────────────────────────

function asString(v: unknown): string {
  if (typeof v === "string") return v;
  if (v === null || v === undefined) return "";
  return String(v);
}

function safeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// ─── Tipi ─────────────────────────────────────────────────────────────────────

type MenuKind =
  | "restaurant_card"
  | "event"
  | "weekend"
  | "structure"
  | "tasting"
  | "beverage"
  | "unknown";

type MenuEventDetails = {
  eventType: string;
  totalPax: number | null;
  childrenPax: number | null;
  adultsPax: number | null;
};

// ─── Signals ──────────────────────────────────────────────────────────────────

const MENU_KIND_SIGNALS: Record<MenuKind, { kw: string; w: number }[]> = {
  restaurant_card: [
    { kw: "carta del ristorante", w: 4 },
    { kw: "carta ristorante", w: 3 },
    { kw: "menu alla carta", w: 3 },
    { kw: "alla carta", w: 2 },
    { kw: "carta", w: 1 },
    { kw: "ristorante", w: 1 },
  ],
  event: [
    { kw: "menu evento", w: 4 },
    { kw: "evento", w: 2 },
    { kw: "festa", w: 2 },
    { kw: "banchetto", w: 2 },
    { kw: "preventivo", w: 1 },
    { kw: "cerimonia", w: 2 },
    { kw: "compleanno", w: 3 },
    { kw: "battesimo", w: 3 },
    { kw: "cresima", w: 3 },
    { kw: "laurea", w: 3 },
    { kw: "comunione", w: 3 },
    { kw: "anniversario", w: 2 },
    { kw: "aziendale", w: 2 },
  ],
  weekend: [
    { kw: "weekend", w: 3 },
    { kw: "fine settimana", w: 3 },
    { kw: "sabato", w: 1 },
    { kw: "domenica", w: 1 },
    { kw: "proposta del fine", w: 2 },
  ],
  structure: [
    { kw: "struttura", w: 3 },
    { kw: "schema", w: 3 },
    { kw: "tabella", w: 2 },
    { kw: "food cost", w: 3 },
    { kw: "costo", w: 1 },
    { kw: "margine", w: 2 },
    { kw: "impostare", w: 1 },
  ],
  tasting: [
    { kw: "degustazione", w: 4 },
    { kw: "degustation", w: 3 },
    { kw: "menu fisso", w: 2 },
    { kw: "percorso", w: 2 },
    { kw: "sequenza di piatti", w: 2 },
    { kw: "abbinamento vino", w: 1 },
  ],
  beverage: [
    { kw: "carta vini", w: 4 },
    { kw: "lista vini", w: 4 },
    { kw: "beverage", w: 3 },
    { kw: "cocktail", w: 2 },
    { kw: "drink", w: 1 },
    { kw: "vini", w: 2 },
    { kw: "birre", w: 2 },
    { kw: "distillati", w: 2 },
  ],
  unknown: [],
};

// ─── Type guard ───────────────────────────────────────────────────────────────

function isMenuKind(value: string): value is MenuKind {
  return [
    "restaurant_card",
    "event",
    "weekend",
    "structure",
    "tasting",
    "beverage",
    "unknown",
  ].includes(value);
}

// ─── Detector kind ───────────────────────────────────────────────────────────

function detectMenuKind(text: string): MenuKind {
  const t = safeText(text);
  let best: MenuKind = "unknown";
  let bestScore = 0;

  for (const [kind, signals] of Object.entries(MENU_KIND_SIGNALS) as [
    MenuKind,
    { kw: string; w: number }[],
  ][]) {
    if (kind === "unknown") continue;

    const score = signals.reduce(
      (acc, { kw, w }) => (t.includes(kw) ? acc + w : acc),
      0,
    );

    if (score > bestScore) {
      bestScore = score;
      best = kind;
    }
  }

  return best;
}

function isFreshGenericMenuRequest(message: string): boolean {
  const text = safeText(message);

  const asksMenu =
    text.includes("prepara un menu") ||
    text.includes("preparami un menu") ||
    text.includes("crea un menu") ||
    text.includes("creami un menu") ||
    text.includes("fammi un menu") ||
    text.includes("costruisci un menu") ||
    text.includes("nuovo menu") ||
    text.includes("ricomincia") ||
    text.includes("riparti") ||
    text.includes("ripartiamo") ||
    text === "menu";

  if (!asksMenu) return false;

  const alreadySpecificKind = detectMenuKind(text);
  return alreadySpecificKind === "unknown";
}

function isFreshSpecificMenuRequest(message: string): boolean {
  const text = safeText(message);

  const asksMenu =
    text.includes("prepara un menu") ||
    text.includes("preparami un menu") ||
    text.includes("crea un menu") ||
    text.includes("creami un menu") ||
    text.includes("fammi un menu") ||
    text.includes("costruisci un menu") ||
    text.includes("nuovo menu");

  if (!asksMenu) return false;

  const detectedKind = detectMenuKind(text);
  return detectedKind !== "unknown";
}

function isMenuContextCorrection(message: string): boolean {
  const text = safeText(message);

  const hasCorrection =
    text.includes("chi ti ha detto") ||
    text.includes("non era un evento") ||
    text.includes("non ho detto evento") ||
    text.includes("ti ho chiesto un menu") ||
    text.includes("ho chiesto un menu") ||
    text.includes("riparti dal menu") ||
    text.includes("stai sbagliando");

  const hasMenuSignal = text.includes("menu") || text.includes("evento");

  return hasCorrection && hasMenuSignal;
}

function buildMenuCorrectionResetAnswer(): string {
  return [
    "Hai ragione, riparto dal menu generale.",
    "",
    "Da dove vuoi partire?",
    "",
    "- carta del ristorante;",
    "- menu evento;",
    "- proposta weekend;",
    "- menu degustazione;",
    "- carta vini o beverage;",
    "- struttura e food cost.",
    "",
    "Dimmi la direzione e lo costruisco da lì.",
  ].join("\n");
}

function buildCleanMenuFlowData(): Record<string, unknown> {
  return {
    topic: "operating_context",
    operatingContextDomain: "menu",
    operatingContextStep: 1,
    menuKind: "unknown",
    menuEventDetails: {
      eventType: "",
      totalPax: null,
      childrenPax: null,
      adultsPax: null,
    },
    menuEventStage: null,
  };
}

function buildInitialMenuChoiceAnswer(): string {
  return [
    "Non trovo ancora menu salvati.",
    "",
    "Da dove parti?",
    "",
    "- carta del ristorante;",
    "- menu evento;",
    "- proposta weekend;",
    "- menu degustazione;",
    "- carta vini o beverage;",
    "- struttura e food cost.",
    "",
    "Dammi tu una direzione e lo costruisco.",
  ].join("\n");
}

// ─── Estrazione dettagli evento ───────────────────────────────────────────────

function extractPositiveNumber(value: string): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function extractNonNegativeNumber(value: string): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function extractMenuEventDetails(
  message: string,
  previous?: unknown,
): MenuEventDetails {
  const text = safeText(message);
  const prev =
    previous && typeof previous === "object"
      ? (previous as Partial<MenuEventDetails>)
      : {};

  const eventType = (() => {
    if (text.includes("compleanno")) return "compleanno";
    if (text.includes("battesimo")) return "battesimo";
    if (text.includes("cresima")) return "cresima";
    if (text.includes("laurea")) return "laurea";
    if (text.includes("comunione")) return "comunione";
    if (text.includes("anniversario")) return "anniversario";
    if (text.includes("aziendale")) return "evento aziendale";
    if (text.includes("festa")) return "festa";
    return "";
  })();

  const explicitTotalPax =
    extractPositiveNumber(
      text.match(/(\d{1,3})\s*(pax|persone|ospiti|coperti)/)?.[1] ?? "",
    ) ??
    extractPositiveNumber(text.match(/\bsono\s+(\d{1,3})\b/)?.[1] ?? "") ??
    extractPositiveNumber(text.match(/\bsiamo\s+(\d{1,3})\b/)?.[1] ?? "") ??
    extractPositiveNumber(text.match(/\bper\s+(\d{1,3})\b/)?.[1] ?? "") ??
    null;

  const explicitAdultsPax =
    extractPositiveNumber(
      text.match(/(\d{1,3})\s*(adulti|adulte|grandi)/)?.[1] ?? "",
    ) ?? null;

  const explicitChildrenPax =
  extractNonNegativeNumber(
    text.match(/(\d{1,3})\s*(bambini|bimbi|bambine)/)?.[1] ?? "",
  ) ??
  (text.includes("senza bambini") ||
  text.includes("nessun bambino") ||
  text.includes("niente bambini") ||
  text.includes("solo adulti")
    ? 0
    : null);

  const bareNumber =
    extractPositiveNumber(text.match(/^\s*(\d{1,3})\s*$/)?.[1] ?? "") ?? null;

  const previousHasEventContext = Boolean(
    asString(prev.eventType) ||
      typeof prev.childrenPax === "number" ||
      typeof prev.adultsPax === "number" ||
      typeof prev.totalPax === "number",
  );

  const totalFromAdultsAndChildren =
    explicitAdultsPax != null && explicitChildrenPax != null
      ? explicitAdultsPax + explicitChildrenPax
      : null;

  const totalPax =
    explicitTotalPax ??
    totalFromAdultsAndChildren ??
    (previousHasEventContext ? bareNumber : null);

  const childrenPax = explicitChildrenPax;

  const adultsPax =
    explicitAdultsPax ??
    (totalPax != null && childrenPax != null
      ? Math.max(0, totalPax - childrenPax)
      : null);

  return {
    eventType,
    totalPax,
    childrenPax,
    adultsPax,
  };
}

function mergeMenuEventDetails(
  previous: unknown,
  next: MenuEventDetails,
): MenuEventDetails {
  const prev =
    previous && typeof previous === "object"
      ? (previous as Partial<MenuEventDetails>)
      : {};

  const nextHasEventType = Boolean(next.eventType);
  const nextHasAdults =
    typeof next.adultsPax === "number" && Number.isFinite(next.adultsPax);
  const nextHasChildren =
    typeof next.childrenPax === "number" && Number.isFinite(next.childrenPax);
  const nextHasTotal =
    typeof next.totalPax === "number" && Number.isFinite(next.totalPax);

  const isFreshEventTypeOnly =
    nextHasEventType && !nextHasAdults && !nextHasChildren && !nextHasTotal;

  if (isFreshEventTypeOnly) {
    return {
      eventType: next.eventType,
      totalPax: null,
      adultsPax: null,
      childrenPax: null,
    };
  }

  const eventType = next.eventType || asString(prev.eventType);

  const adultsPax =
    nextHasAdults
      ? next.adultsPax
      : typeof prev.adultsPax === "number" && Number.isFinite(prev.adultsPax)
        ? prev.adultsPax
        : null;

  const childrenPax =
    nextHasChildren
      ? next.childrenPax
      : typeof prev.childrenPax === "number" && Number.isFinite(prev.childrenPax)
        ? prev.childrenPax
        : null;

  const totalFromAdultsAndChildren =
    adultsPax != null && childrenPax != null ? adultsPax + childrenPax : null;

  const totalPax =
    nextHasTotal
      ? next.totalPax
      : totalFromAdultsAndChildren ??
        (typeof prev.totalPax === "number" && Number.isFinite(prev.totalPax)
          ? prev.totalPax
          : null);

  return { eventType, totalPax, childrenPax, adultsPax };
}

// ─── Controllo completezza evento ────────────────────────────────────────────
// Ritorna la prima domanda mancante, null se tutto è presente.

function missingEventField(details: MenuEventDetails): string | null {
  if (!details.eventType) return "Che tipo di evento è?";
  if (details.adultsPax == null) return "Quanti adulti partecipano?";
  if (details.childrenPax == null) {
     return "Quanti bambini partecipano?";
  }
  return null;
}

// ─── Build risposte ───────────────────────────────────────────────────────────

function buildMenuEventoConcreteAnswer(details: MenuEventDetails): string {
  const eventLabel = details.eventType || "evento";

  const adults =
    details.adultsPax ??
    (details.totalPax != null && details.childrenPax != null
      ? Math.max(0, details.totalPax - details.childrenPax)
      : null);

  const paxLine =
    details.totalPax != null
      ? details.childrenPax != null && details.childrenPax > 0
        ? `${details.totalPax} persone: ${adults ?? Math.max(0, details.totalPax - details.childrenPax)} adulti e ${details.childrenPax} bambini`
        : `${details.totalPax} persone`
      : "numero ospiti da confermare";

  const childrenBlock =
    details.childrenPax != null && details.childrenPax > 0
      ? [
          "",
          "## Bambini",
          "",
          "| Momento | Proposta | Nota operativa |",
          "|---|---|---|",
          "| Primo | pasta semplice, gnocchetti o pizza baby | veloce e poco rischiosa |",
          "| Secondo | cotoletta, hamburger semplice o alternativa del locale | porzione controllata |",
          "| Bevanda | acqua o bibita | da separare dagli adulti |",
          "| Dolce | torta o gelato semplice | meglio agganciato al taglio torta |",
        ]
      : [];

  return [
    "# Scheda menu evento",
    "",
    `**Tipo evento:** ${eventLabel}`,
    `**Coperti:** ${paxLine}`,
    "",
    "## Linea consigliata",
    "",
    "- menu adulti ordinato, facile da servire e non troppo lungo;",
    "- linea bambini separata, più semplice e rapida;",
    "- torta trattata come momento centrale del servizio;",
    "- bevande decise prima, così il preventivo resta chiaro.",
    "",
    "## Menu adulti",
    "",
    "| Momento | Proposta | Nota operativa |",
    "|---|---|---|",
    "| Aperitivo / benvenuto | 2 o 3 assaggi semplici | devono uscire subito, senza bloccare cucina e pass |",
    "| Antipasto | proposta unica, pulita e facile da impiattare | evita troppe varianti se il gruppo arriva insieme |",
    "| Primo | piatto forte e vendibile | alternativa solo se c'è una richiesta reale |",
    "| Secondo | proposta unica con contorno incluso | doppia scelta solo se cucina e sala la reggono bene |",
    "| Dolce / torta | torta come momento principale | caffè dopo torta, non prima |",
    ...childrenBlock,
    "",
    "## Bevande",
    "",
    "- acqua e bibite chiare;",
    "- vino adulti separato o incluso, da decidere prima;",
    "- caffè incluso solo se vuoi una formula chiusa.",
    "",
    "## Da chiudere adesso",
    "",
    "1. prezzo a persona;",
    "2. bevande incluse o escluse;",
    "3. primo + secondo oppure solo primo più torta.",
    "",
    "Vuoi che tenga questa come linea guida per i prossimi menu del locale? Basta dirmi sì.",
  ].join("\n");
}

function buildMenuEventoAskMissingAnswer(
  missing: string,
  details: MenuEventDetails,
): string {
  const known: string[] = [];

  const missingText = safeText(missing);
  const isAskingAdults = missingText.includes("adulti");
  const isAskingChildren = missingText.includes("bambini");

  if (details.eventType) {
    known.push(`**${details.eventType}**`);
  }

  if (!isAskingAdults && details.adultsPax != null) {
    known.push(`${details.adultsPax} adulti`);
  }

  if (
    !isAskingAdults &&
    !isAskingChildren &&
    details.childrenPax != null &&
    details.adultsPax != null
  ) {
    known.push(`${details.childrenPax} bambini`);
  }

  if (
    !isAskingAdults &&
    !isAskingChildren &&
    details.totalPax != null &&
    details.adultsPax != null &&
    details.childrenPax != null
  ) {
    known.push(`totale ${details.totalPax} persone`);
  }

  const knownLine =
    known.length > 0 ? `Ho capito: ${known.join(", ")}.` : "Ho capito.";

  return [knownLine, "", missing].join("\n");
}

function buildMenuCartaRistoranteAnswer(): string {
  return [
    "Perfetto, la imposterei come carta del ristorante: corta, leggibile e facile da vendere.",
    "",
    "Io partirei così:",
    "",
    "Antipasti",
    "- 4 o 5 proposte, non di più;",
    "- una più semplice e veloce;",
    "- una più identitaria del locale;",
    "- una adatta alla condivisione.",
    "",
    "Primi",
    "- 3 o 4 piatti chiari;",
    "- almeno uno molto vendibile;",
    "- uno più caratterizzante;",
    "- uno più leggero o stagionale.",
    "",
    "Secondi",
    "- 3 proposte solide;",
    "- carne, pesce o alternativa vegetariana se coerente col locale;",
    "- contorni semplici e controllabili.",
    "",
    "Dolci",
    "- 2 o 3 scelte massimo;",
    "- meglio pochi dolci fatti bene che una lista lunga.",
    "",
    "Fuori carta",
    "- 1 proposta del giorno o del weekend, utile per spingere margine e stagionalità.",
    "",
    "Prima di scriverla completa sceglierei lo stile: tradizionale, premium o familiare?",
  ].join("\n");
}

function buildMenuEventoAnswer(): string {
  return [
    "Perfetto, allora lo preparo come menu evento.",
    "",
    "La struttura che userei è questa:",
    "",
    "Aperitivo o benvenuto",
    "- qualcosa di semplice da servire subito;",
    "- niente preparazioni che bloccano cucina o sala.",
    "",
    "Antipasto",
    "- una proposta ordinata e facile da impiattare;",
    "- alternativa bambini o ospiti delicati se serve.",
    "",
    "Primo",
    "- piatto centrale, vendibile e gestibile in numeri alti.",
    "",
    "Secondo",
    "- scelta unica o doppia scelta solo se la cucina la regge bene.",
    "",
    "Dolce",
    "- torta, dessert al piatto o buffet dolce in base al tipo di evento.",
    "",
    "Bevande",
    "- acqua, vino, bibite e caffè separati o inclusi, da decidere prima.",
    "",
    "Per chiuderlo bene mi serve solo una cosa: quante persone e che tipo di evento è?",
  ].join("\n");
}

function buildMenuWeekendAnswer(): string {
  return [
    "Perfetto, lo preparo come proposta weekend.",
    "",
    "Io la farei corta e molto vendibile:",
    "",
    "1 antipasto forte",
    "- qualcosa che apra bene il tavolo e non rallenti la cucina.",
    "",
    "2 primi",
    "- uno più classico;",
    "- uno più stagionale o identitario.",
    "",
    "2 secondi",
    "- uno più sicuro;",
    "- uno con margine migliore o materia prima da spingere.",
    "",
    "1 dolce consigliato",
    "- meglio un dolce chiaro, facile da raccontare e da vendere.",
    "",
    "Extra",
    "- abbinamento vino o proposta beverage semplice.",
    "",
    "Vuoi farla più tradizionale, più premium o più adatta a famiglie?",
  ].join("\n");
}

function buildMenuStructureAnswer(): string {
  return [
    "Partiamo dalla struttura, senza inventare numeri.",
    "",
    "Io la imposterei così:",
    "",
    "| Sezione | Cosa inserire | A cosa serve |",
    "|---|---|---|",
    "| Portata | antipasto, primo, secondo, dolce | tiene ordinato il menu |",
    "| Nome piatto | nome chiaro e vendibile | aiuta sala e cliente |",
    "| Ingredienti principali | solo quelli importanti | evita confusione |",
    "| Allergeni | glutine, latte, uova, frutta secca, ecc. | da confermare con cucina |",
    "| Grammatura | quantità per porzione | serve per food cost |",
    "| Costo acquisto | costo reale materia prima | serve per margine |",
    "| Costo porzione | calcolo sul piatto | capisce quanto pesa il piatto |",
    "| Prezzo vendita | prezzo al cliente | misura margine |",
    "| Note operative | preparazione, pass, criticità | aiuta cucina e sala |",
    "",
    "Per ora possiamo fare due cose:",
    "",
    "1. costruire solo la carta, senza numeri;",
    "2. costruire carta + tabella food cost, ma mi serviranno ingredienti, grammature e costi reali.",
    "",
    "Da quale vuoi partire?",
  ].join("\n");
}

function buildMenuDegustazioneAnswer(): string {
  return [
    "Perfetto, lo imposterei come menu degustazione.",
    "",
    "La struttura classica è questa:",
    "",
    "Benvenuto della cucina",
    "- 1 o 2 bocconi identitari, piccoli e veloci;",
    "- niente che impegni troppo il forno o il pass.",
    "",
    "Sequenza antipasti",
    "- 2 o 3 portate graduate in intensità;",
    "- dalla materia prima più delicata a quella più decisa.",
    "",
    "Primo o intermedio",
    "- 1 piatto centrale, solitamente il più identitario del locale.",
    "",
    "Secondo",
    "- 1 proposta principale, con guarnizione inclusa.",
    "",
    "Pre-dessert",
    "- qualcosa di fresco o acido, per pulire il palato.",
    "",
    "Dolce",
    "- 1 dessert completo, con più elementi se il livello del locale lo regge.",
    "",
    "Piccola pasticceria o mignardises",
    "- facoltativo, ma rafforza il ricordo dell'esperienza.",
    "",
    "Beverage",
    "- abbinamento vino a bicchiere o carta completa da abbinare al percorso.",
    "",
    "Quante portate vuoi e quanto deve durare il servizio?",
  ].join("\n");
}

function buildMenuBeverageAnswer(): string {
  return [
    "Perfetto, la imposterei come carta beverage.",
    "",
    "Le sezioni che costruirei sono queste:",
    "",
    "Vini",
    "- bianchi, rossi, rosati, bollicine;",
    "- non più di 15-20 referenze se sei a inizio percorso;",
    "- una selezione locale o regionale, una nazionale, una internazionale se il locale lo richiede.",
    "",
    "Birre",
    "- artigianali locali se il locale le sposa bene;",
    "- alla spina + in bottiglia, mai troppo lunga.",
    "",
    "Cocktail",
    "- se hai un bar o un aperitivo strutturato;",
    "- meglio 6-8 signature che una lista infinita.",
    "",
    "Analcolici e soft drink",
    "- acqua naturale e frizzante, succhi, bibite selezionate.",
    "",
    "Distillati e dopocena",
    "- solo se il tuo locale li vende e la sala li sa raccontare.",
    "",
    "Caffetteria",
    "- caffè, espresso, specialità se presenti.",
    "",
    "Vuoi partire dai vini, dai cocktail o dall'intera carta insieme?",
  ].join("\n");
}

function buildInitialAnswerForMenuKind(kind: MenuKind): string {
  if (kind === "restaurant_card") return buildMenuCartaRistoranteAnswer();
  if (kind === "event") return buildMenuEventoAnswer();
  if (kind === "weekend") return buildMenuWeekendAnswer();
  if (kind === "structure") return buildMenuStructureAnswer();
  if (kind === "tasting") return buildMenuDegustazioneAnswer();
  if (kind === "beverage") return buildMenuBeverageAnswer();

  return buildInitialMenuChoiceAnswer();
}

function buildMenuFallbackAnswer(currentStep: number): string {
  if (currentStep <= 1) {
    return [
      "Sto costruendo il menu con te.",
      "",
      "Dimmi che tipo di menu ti serve:",
      "",
      "- carta del ristorante;",
      "- menu evento o banchetto;",
      "- proposta weekend;",
      "- menu degustazione;",
      "- carta vini o beverage;",
      "- struttura e food cost.",
    ].join("\n");
  }

  return [
    "Non ho capito bene l'indicazione.",
    "",
    "Vuoi continuare sul menu che stavamo costruendo o cambiare direzione?",
  ].join("\n");
}

// ─── Resolver principale ──────────────────────────────────────────────────────

export function buildOperatingContextContinuationLocalReply(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
}): OperatingContextMenuContinuationLocalReply | null {
  const data = args.activeFlowData;
  if (!data || typeof data !== "object") return null;

  const topic = asString(data.topic);
  const domain = asString(data.operatingContextDomain);
  if (topic !== "operating_context" || domain !== "menu") return null;

  if (isFreshGenericMenuRequest(args.message)) {
    return {
      domain: "menu",
      answer: buildInitialMenuChoiceAnswer(),
      flowData: buildCleanMenuFlowData(),
    };
  }

  if (isFreshSpecificMenuRequest(args.message)) {
    const freshKind = detectMenuKind(args.message);

    return {
      domain: "menu",
      answer: buildInitialAnswerForMenuKind(freshKind),
      flowData: {
        ...buildCleanMenuFlowData(),
        operatingContextStep: 2,
        menuKind: freshKind,
        menuEventDetails: {
          eventType: "",
          totalPax: null,
          childrenPax: null,
          adultsPax: null,
        },
        menuEventStage: null,
      },
    };
  }

  if (isMenuContextCorrection(args.message)) {
    return {
      domain: "menu",
      answer: buildMenuCorrectionResetAnswer(),
      flowData: buildCleanMenuFlowData(),
    };
  }

  const currentStep =
    typeof data.operatingContextStep === "number"
      ? data.operatingContextStep
      : 1;

  const detectedKind = detectMenuKind(args.message);
  const storedKindRaw = asString(data.menuKind);
  const storedKind: MenuKind = isMenuKind(storedKindRaw)
    ? storedKindRaw
    : "unknown";

  const eventDetails = extractMenuEventDetails(
    args.message,
    data.menuEventDetails,
  );

  const mergedEventDetails = mergeMenuEventDetails(
    data.menuEventDetails,
    eventDetails,
  );

  const hasFreshEventDetails = Boolean(
    eventDetails.eventType || eventDetails.totalPax || eventDetails.childrenPax,
  );

  const shouldForceEventFromDetails =
    hasFreshEventDetails &&
    detectedKind === "unknown" &&
    (storedKind === "event" || storedKind === "unknown");

  const resolvedKind: MenuKind =
    detectedKind !== "unknown"
      ? detectedKind
      : shouldForceEventFromDetails
        ? "event"
        : storedKind;

  const shouldAdvanceStep = resolvedKind !== "unknown" || hasFreshEventDetails;

  const nextFlowData: Record<string, unknown> = {
    ...data,
    topic: "operating_context",
    operatingContextDomain: "menu",
    operatingContextStep: shouldAdvanceStep ? currentStep + 1 : currentStep,
    menuKind: resolvedKind,
    menuEventDetails: mergedEventDetails,
  };

  if (resolvedKind === "event") {
    const missing = missingEventField(mergedEventDetails);

    if (missing === null) {
      return {
        domain: "menu",
        answer: buildMenuEventoConcreteAnswer(mergedEventDetails),
        flowData: {
          ...nextFlowData,
          menuEventStage: "event_details_collected",
        },
      };
    }

    if (hasFreshEventDetails || storedKind === "event") {
      return {
        domain: "menu",
        answer: buildMenuEventoAskMissingAnswer(missing, mergedEventDetails),
        flowData: nextFlowData,
      };
    }

    return {
      domain: "menu",
      answer: buildMenuEventoAnswer(),
      flowData: nextFlowData,
    };
  }

  switch (resolvedKind) {
    case "restaurant_card":
      return {
        domain: "menu",
        answer: buildMenuCartaRistoranteAnswer(),
        flowData: nextFlowData,
      };

    case "weekend":
      return {
        domain: "menu",
        answer: buildMenuWeekendAnswer(),
        flowData: nextFlowData,
      };

    case "structure":
      return {
        domain: "menu",
        answer: buildMenuStructureAnswer(),
        flowData: nextFlowData,
      };

    case "tasting":
      return {
        domain: "menu",
        answer: buildMenuDegustazioneAnswer(),
        flowData: nextFlowData,
      };

    case "beverage":
      return {
        domain: "menu",
        answer: buildMenuBeverageAnswer(),
        flowData: nextFlowData,
      };

    case "unknown":
    default:
      return {
        domain: "menu",
        answer: buildMenuFallbackAnswer(currentStep),
        flowData: {
          ...data,
          topic: "operating_context",
          operatingContextDomain: "menu",
          operatingContextStep: currentStep,
          menuKind: storedKind,
          menuEventDetails: mergedEventDetails,
        },
      };
  }
}