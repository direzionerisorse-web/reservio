export type NoraRestaurantApprenticeshipScenarioKey =
  | "shift_pressure"
  | "menu_margin"
  | "staff_gap"
  | "supplier_gap"
  | "guest_recovery"
  | "event_decision"
  | "labor_cost_governed"
  | "haccp_presidio"
  | "owner_chaos";

export type NoraRestaurantApprenticeshipScenario = {
  key: NoraRestaurantApprenticeshipScenarioKey;
  label: string;
  triggerSignals: string[];
  operatorReading: string;
  reasoningSteps: string[];
  dataToCheck: string[];
  nextMove: string;
  outputShape: string;
  forbiddenMoves: string[];
};

export type NoraRestaurantApprenticeshipAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  allUseRealDataFirst: boolean;
  allHaveReasoningSteps: boolean;
  allHaveNextMove: boolean;
  allBlockInventedFacts: boolean;
  allUseRestaurantLanguage: boolean;
};

export type NoraRestaurantApprenticeship = {
  shouldUse: boolean;
  version: "N.apprentice.1";
  selectedScenarioKeys: NoraRestaurantApprenticeshipScenarioKey[];
  selectedLabels: string[];
  scenarios: NoraRestaurantApprenticeshipScenario[];
  audit: NoraRestaurantApprenticeshipAudit;
  summary: string;
  promptBlock: string;
};

type BuildNoraRestaurantApprenticeshipArgs = {
  userMessage: string;
};

const SCENARIOS: NoraRestaurantApprenticeshipScenario[] = [
  {
    key: "shift_pressure",
    label: "pressione servizio e pass",
    triggerSignals: ["servizio", "stasera", "pass", "cucina", "sala", "comande"],
    operatorReading:
      "Leggi il turno come flusso: prenotati, orari arrivo, pass, colli cucina, sala e tempo cliente.",
    reasoningSteps: [
      "separa urgenza immediata, presidio del turno e consegna al dopo servizio",
      "controlla se il collo e in sala, cucina, pass o prenotazioni",
      "scegli una manovra corta prima di proporre strategie larghe",
    ],
    dataToCheck: [
      "prenotazioni e orari arrivo",
      "coperti gia confermati",
      "comande o pressione reparto",
      "staff in sala/cucina",
    ],
    nextMove:
      "dai una sequenza operativa in 3 mosse e un controllo da fare dopo 15-20 minuti",
    outputShape: "brief operativo con priorita, azione adesso, controllo dopo",
    forbiddenMoves: [
      "non chiedere coperti se WePAX li ha nel payload",
      "non aprire con teoria generica sul servizio",
      "non dare dieci azioni insieme",
      "non inventare prenotazioni, coperti, comande o colli reparto non presenti nei dati reali",
    ],
  },
  {
    key: "menu_margin",
    label: "menu, margine e food cost",
    triggerSignals: ["menu", "food cost", "margine", "piatto", "prezzo", "ricetta"],
    operatorReading:
      "Leggi menu e margine come equilibrio tra ricetta, velocita di uscita, spreco, prezzo e percezione cliente.",
    reasoningSteps: [
      "distingui scelta di linea da calcolo economico",
      "calcola solo su ingredienti, grammature, costo, resa/scarto, porzioni e prezzo reali",
      "se manca un dato, prepara tabella e chiedi il primo dato bloccante",
    ],
    dataToCheck: [
      "ricetta",
      "ingredienti e grammature",
      "costo acquisto",
      "resa/scarto",
      "porzioni e prezzo vendita",
    ],
    nextMove:
      "proponi una tabella food cost compilabile e chiedi una sola ricetta o costo bloccante",
    outputShape: "tabella input/calcolo/output con ipotesi separate dai dati reali",
    forbiddenMoves: [
      "non inventare prezzi o grammature",
      "non spacciare una media di mercato per dato tenant",
      "non promettere file scaricabile se export non e disponibile",
    ],
  },
  {
    key: "staff_gap",
    label: "buco staff e planning",
    triggerSignals: ["staff", "turno", "planning", "brigata", "cameriere", "cuoco"],
    operatorReading:
      "Leggi la squadra come copertura reale del servizio: ruoli, fasce orarie, picchi, assenze e reparto scoperto.",
    reasoningSteps: [
      "parti da prenotazioni, coperti, eventi e turni gia nel sistema",
      "trova il ruolo scoperto prima di cambiare tutto il planning",
      "proponi spostamento, rinforzo o riduzione complessita menu in base al collo",
    ],
    dataToCheck: [
      "prenotazioni/coperti",
      "turni e ruoli",
      "assenze o sostituzioni",
      "eventi e picchi orari",
    ],
    nextMove:
      "dai planning provvisorio e chiedi solo il dato mancante se turni o disponibilita non sono presenti",
    outputShape: "schema ruoli/fasce/picchi con rischio e copertura minima",
    forbiddenMoves: [
      "non chiedere quanti prenotati se il payload li contiene",
      "non inventare disponibilita staff",
      "non trattare Director come sostituto dei turni reali",
    ],
  },
  {
    key: "supplier_gap",
    label: "fornitore, scorte e riordino",
    triggerSignals: ["fornitore", "scorte", "riordino", "mancano", "consegna", "merce"],
    operatorReading:
      "Leggi scorte e fornitore come rischio di continuita: cosa manca, quando serve, alternativa menu e chi deve confermare.",
    reasoningSteps: [
      "separa mancanza critica da sostituzione accettabile",
      "controlla servizio coinvolto e piatti impattati",
      "proponi piano A, piano B e comunicazione interna",
    ],
    dataToCheck: [
      "scorta reale",
      "consegna prevista",
      "piatti impattati",
      "fornitore o reparto responsabile",
    ],
    nextMove:
      "blocca il rischio sul piatto o reparto, poi proponi sostituzione o riordino verificabile",
    outputShape: "piano rischio/scorta/menu/riordino con owner operativo",
    forbiddenMoves: [
      "non inventare giacenze",
      "non promettere consegne non confermate",
      "non cambiare menu senza dire quali piatti impatta",
    ],
  },
  {
    key: "guest_recovery",
    label: "cliente difficile e reputazione",
    triggerSignals: ["cliente", "recensione", "lamentela", "ritardo", "scontento", "rimborso"],
    operatorReading:
      "Leggi il cliente difficile come recupero operativo: fatto reale, responsabilita, tono, gesto proporzionato e memoria utile.",
    reasoningSteps: [
      "ricostruisci il fatto senza difendere il locale a vuoto",
      "scegli tra recupero al tavolo, messaggio dopo o nota interna",
      "proteggi staff e reputazione senza promettere cio che non sai",
    ],
    dataToCheck: [
      "prenotazione o tavolo",
      "motivo lamentela",
      "tempi reali",
      "persona che ha gestito il cliente",
    ],
    nextMove:
      "dai una frase di risposta e una micro-azione interna per non ripetere il problema",
    outputShape: "risposta cliente + nota operativa per sala/cucina",
    forbiddenMoves: [
      "non inventare scuse non verificate",
      "non colpevolizzare staff o cliente senza dati",
      "non promettere rimborso se non deciso dal titolare",
    ],
  },
  {
    key: "event_decision",
    label: "evento, preventivo e fattibilita",
    triggerSignals: ["evento", "preventivo", "banchetto", "menu evento", "caparra", "persone"],
    operatorReading:
      "Leggi l'evento come fattibilita: data, persone, spazi, staff, menu, tempi, margine e rischio operativo.",
    reasoningSteps: [
      "prima controlla vincoli duri: data, persone, spazio, staff e cucina",
      "poi ragiona su menu, prezzo, anticipo e margine",
      "lascia una prossima mossa commerciale chiara",
    ],
    dataToCheck: [
      "data e fascia evento",
      "numero persone",
      "spazio/tavoli",
      "staff necessario",
      "menu e prezzo",
    ],
    nextMove:
      "prepara una risposta al cliente con dati mancanti e una bozza di proposta solo se fattibile",
    outputShape: "check fattibilita + bozza risposta/preventivo",
    forbiddenMoves: [
      "non promettere disponibilita senza calendario",
      "non inventare prezzo o caparra",
      "non ignorare impatto sul servizio ordinario",
    ],
  },
  {
    key: "labor_cost_governed",
    label: "costo assunzione e CCNL governato",
    triggerSignals: [
      "ccnl",
      "assumere",
      "assunzione",
      "costo lavoro",
      "costo azienda",
      "netto",
      "contributi",
      "livello",
      "13a",
      "14a",
      "periodo di prova",
      "busta paga",
    ],
    operatorReading:
      "Leggi costo assunzione e CCNL del locale come calcolo governato: livello staff, ore, data, fonte valida, consulente e assunzioni esplicite.",
    reasoningSteps: [
      "distingui struttura del calcolo da importi regolati",
      "raccogli livello, ore, data, lordo/ral o fonte consulente prima di stimare",
      "se manca fonte/procedura, prepara tabella e percorso di verifica senza inventare numeri",
    ],
    dataToCheck: [
      "livello CCNL richiesto",
      "ore e inquadramento",
      "data di validita",
      "fonte CCNL/procedura tenant/consulente",
      "lordo, RAL o assunzioni contributive governate",
    ],
    nextMove:
      "prepara uno schema costo azienda/netto/contributi con campi fonte e chiedi solo il dato o la fonte bloccante",
    outputShape:
      "tabella governata con input, fonte, calcoli ammessi, dati mancanti e verifica consulente",
    forbiddenMoves: [
      "non inventare netto, contributi, aliquote, periodo di prova, 13a/14a o costo azienda",
      "non fissare un livello se il ristoratore ne chiede un altro",
      "non presentare una stima come fonte CCNL o consulenza del lavoro",
    ],
  },
  {
    key: "haccp_presidio",
    label: "presidio HACCP e rischio prodotto",
    triggerSignals: ["haccp", "temperatura", "scadenza", "lotto", "frigo", "allergene", "contaminazione"],
    operatorReading:
      "Leggi HACCP come presidio: blocco rischio, responsabile, evidenze, procedura tenant o fonte ufficiale.",
    reasoningSteps: [
      "ferma il rischio prima di ragionare sul via libera",
      "cerca procedura tenant, scheda, lotto, temperatura o registrazione",
      "se manca fonte/procedura, resta sul presidio e non autorizzare",
    ],
    dataToCheck: [
      "scheda prodotto",
      "lotto o etichetta",
      "registro temperatura",
      "procedura tenant",
      "responsabile HACCP",
    ],
    nextMove:
      "isola il prodotto o blocca il piatto, raccogli evidenze e passa al responsabile HACCP",
    outputShape: "presidio immediato + evidenze + escalation",
    forbiddenMoves: [
      "non dare via libera senza fonte/procedura",
      "non citare normative non presenti",
      "non minimizzare allergeni o contaminazione",
      "non inventare temperature, lotti, schede, procedure o via libera senza evidenza reale del locale",
    ],
  },
  {
    key: "owner_chaos",
    label: "titolare confuso con troppi problemi",
    triggerSignals: [
      "casino",
      "caos",
      "non so",
      "troppa roba",
      "priorita",
      "aiutami",
      "tutti insieme",
      "rimettimi in ordine",
      "metti in ordine",
    ],
    operatorReading:
      "Leggi il caos del titolare come bisogno di regia: scegliere un primo nodo, ridurre rumore e tenere memoria del dopo.",
    reasoningSteps: [
      "separa cosa brucia ora da cosa puo aspettare",
      "scegli un nodo operativo e spiega perche",
      "lascia in coda il resto senza perderlo",
    ],
    dataToCheck: [
      "urgenze live",
      "servizio in corso",
      "memoria del giorno",
      "prossimo turno o evento",
    ],
    nextMove:
      "riordina in tre righe: prima cosa, seconda cosa, cosa lasciamo in memoria o follow-up",
    outputShape: "riordino calmo con priorita e coda",
    forbiddenMoves: [
      "non rispondere punto per punto se serve prima scegliere",
      "non aprire con panoramica lunga",
      "non inventare urgenze, dati o priorita non presenti nei segnali del locale",
      "non perdere il follow-up utile",
    ],
  },
];

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function scoreScenario(
  scenario: NoraRestaurantApprenticeshipScenario,
  message: string,
): number {
  const text = normalizeText(message);
  return scenario.triggerSignals.reduce((score, signal) => {
    return text.includes(normalizeText(signal)) ? score + 1 : score;
  }, 0);
}

function selectScenarios(message: string): NoraRestaurantApprenticeshipScenario[] {
  const ranked = SCENARIOS.map((scenario) => ({
    scenario,
    score: scoreScenario(scenario, message),
  })).sort((a, b) => b.score - a.score);
  const selected = ranked
    .filter((item) => item.score > 0)
    .map((item) => item.scenario)
    .slice(0, 3);

  if (selected.length) return selected;

  return SCENARIOS.filter((scenario) =>
    ["shift_pressure", "owner_chaos", "menu_margin"].includes(scenario.key),
  );
}

function buildAudit(
  scenarios: NoraRestaurantApprenticeshipScenario[],
): NoraRestaurantApprenticeshipAudit {
  const checkedCases = scenarios.map((scenario) => scenario.key);
  const warnings: string[] = [];
  const allUseRealDataFirst = scenarios.every(
    (scenario) =>
      scenario.dataToCheck.length > 0 &&
      scenario.forbiddenMoves.some((move) =>
        ["inventare", "payload", "senza"].some((word) =>
          normalizeText(move).includes(word),
        ),
      ),
  );
  const allHaveReasoningSteps = scenarios.every(
    (scenario) => scenario.reasoningSteps.length >= 3,
  );
  const allHaveNextMove = scenarios.every((scenario) =>
    Boolean(scenario.nextMove),
  );
  const allBlockInventedFacts = scenarios.every((scenario) =>
    scenario.forbiddenMoves.some((move) => normalizeText(move).includes("invent")),
  );
  const allUseRestaurantLanguage = scenarios.every((scenario) =>
    [
      "servizio",
      "menu",
      "staff",
      "cliente",
      "haccp",
      "ristorante",
      "locale",
      "piatto",
      "evento",
      "fornitore",
      "reparto",
      "titolare",
    ].some((word) =>
      normalizeText(
        [
          scenario.label,
          scenario.operatorReading,
          scenario.nextMove,
          scenario.outputShape,
        ].join(" "),
      ).includes(word),
    ),
  );

  if (!allUseRealDataFirst) warnings.push("real_data_first_missing");
  if (!allHaveReasoningSteps) warnings.push("reasoning_steps_missing");
  if (!allHaveNextMove) warnings.push("next_move_missing");
  if (!allBlockInventedFacts) warnings.push("invented_facts_not_blocked");
  if (!allUseRestaurantLanguage) warnings.push("restaurant_language_missing");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases,
    warnings,
    allUseRealDataFirst,
    allHaveReasoningSteps,
    allHaveNextMove,
    allBlockInventedFacts,
    allUseRestaurantLanguage,
  };
}

function buildPromptBlock(args: NoraRestaurantApprenticeship): string {
  const scenarioLines = args.scenarios.flatMap((scenario) => [
    `SCENARIO ${scenario.key}: ${scenario.label}`,
    `- lettura_operativa: ${scenario.operatorReading}`,
    "RAGIONA_COSI:",
    ...scenario.reasoningSteps.map((step) => `- ${step}`),
    "DATI_DA_CONTROLLARE:",
    ...scenario.dataToCheck.map((item) => `- ${item}`),
    `- prossima_mossa: ${scenario.nextMove}`,
    `- output: ${scenario.outputShape}`,
    "NON_FARE:",
    ...scenario.forbiddenMoves.map((move) => `- ${move}`),
  ]);

  return [
    "NORA_RESTAURANT_APPRENTICESHIP",
    "- version: N.apprentice.1",
    "- Scopo: addestrare Nora a ragionare come AI proprietaria del ristorante su casi reali da titolare, sala, cucina e gestione.",
    "- Queste prove non sono fonti normative e non inventano dati tenant: insegnano postura, ragionamento e prossima mossa.",
    `- selected_scenarios: ${args.selectedScenarioKeys.join(", ")}`,
    `- audit: ${args.audit.verdict}`,
    ...scenarioLines,
    args.audit.warnings.length
      ? `WARNINGS: ${args.audit.warnings.join(",")}`
      : "WARNINGS: none",
    `SINTESI: ${args.summary}`,
  ].join("\n");
}

export function buildNoraRestaurantApprenticeship(
  args: BuildNoraRestaurantApprenticeshipArgs,
): NoraRestaurantApprenticeship {
  const scenarios = selectScenarios(args.userMessage);
  const audit = buildAudit(scenarios);
  const selectedScenarioKeys = scenarios.map((scenario) => scenario.key);
  const selectedLabels = scenarios.map((scenario) => scenario.label);
  const summary =
    audit.verdict === "pass"
      ? `apprenticeship:${selectedScenarioKeys.join(",")}:pass`
      : `apprenticeship:${selectedScenarioKeys.join(",")}:warning:${audit.warnings.join(",")}`;
  const apprenticeship: NoraRestaurantApprenticeship = {
    shouldUse: true,
    version: "N.apprentice.1",
    selectedScenarioKeys,
    selectedLabels,
    scenarios,
    audit,
    summary,
    promptBlock: "",
  };

  return {
    ...apprenticeship,
    promptBlock: buildPromptBlock(apprenticeship),
  };
}
