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
 */

export type OperatingContextMenuContinuationDomain = "menu";

export type OperatingContextMenuContinuationLocalReply = {
  answer: string;
  domain: OperatingContextMenuContinuationDomain;
  flowData: Record<string, unknown>;
};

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

type MenuKind =
  | "restaurant_card"
  | "event"
  | "weekend"
  | "structure"
  | "tasting"
  | "beverage"
  | "unknown";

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
    { kw: "compleanno", w: 1 },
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

function isMenuKind(value: string): value is MenuKind {
  return (
    value === "restaurant_card" ||
    value === "event" ||
    value === "weekend" ||
    value === "structure" ||
    value === "tasting" ||
    value === "beverage" ||
    value === "unknown"
  );
}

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

export function buildOperatingContextContinuationLocalReply(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
}): OperatingContextMenuContinuationLocalReply | null {
  const data = args.activeFlowData;
  if (!data || typeof data !== "object") return null;

  const topic = asString(data.topic);
  const domain = asString(data.operatingContextDomain);

  if (topic !== "operating_context" || domain !== "menu") return null;

  const currentStep =
    typeof data.operatingContextStep === "number"
      ? data.operatingContextStep
      : 1;

  const detectedKind = detectMenuKind(args.message);
  const storedKindRaw = asString(data.menuKind);
  const storedKind: MenuKind = isMenuKind(storedKindRaw)
    ? storedKindRaw
    : "unknown";

  const resolvedKind: MenuKind =
    detectedKind !== "unknown" ? detectedKind : storedKind;

  const nextFlowData: Record<string, unknown> = {
    ...data,
    topic: "operating_context",
    operatingContextDomain: "menu",
    operatingContextStep:
      resolvedKind === "unknown" ? currentStep : currentStep + 1,
    menuKind: resolvedKind,
  };

  switch (resolvedKind) {
    case "restaurant_card":
      return {
        domain: "menu",
        answer: buildMenuCartaRistoranteAnswer(),
        flowData: nextFlowData,
      };

    case "event":
      return {
        domain: "menu",
        answer: buildMenuEventoAnswer(),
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
        },
      };
  }
}