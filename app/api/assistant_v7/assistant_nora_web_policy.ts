// app/api/assistant_v7/assistant_nora_web_policy.ts
// Policy stabile per decidere quando Nora può usare fonti web.
// Il web non è un ripiego: è uno strato di arricchimento, verifica e crescita.
// I dati reali del ristorante restano però sempre prioritari.

export type NoraWebKnowledgeLane =
  | "native_first"
  | "web_enrich"
  | "web_verify"
  | "web_research";

export type NoraWebKnowledgeDomain =
  | "labor_ccnl"
  | "haccp_food_safety"
  | "privacy_legal"
  | "restaurant_operations"
  | "hospitality_service"
  | "marketing_reputation"
  | "events_menu"
  | "wepax_internal"
  | "general_research";

export type NoraWebKnowledgePolicy = {
  lane: NoraWebKnowledgeLane;
  domain: NoraWebKnowledgeDomain;
  reason: string;
  sourceExpectation: string;
  answerDiscipline: string[];
  searchFocusTerms: string[];
  preferredSourceHints: string[];
  avoidSourceHints: string[];
  maxResults: number;
};

function normalizePolicyText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, needles: string[]) {
  return needles.some((needle) => text.includes(normalizePolicyText(needle)));
}

function uniqueCompact(values: string[]) {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").trim())
        .filter(Boolean),
    ),
  );
}

function detectNoraWebKnowledgeDomain(args: {
  combined: string;
  normative: boolean;
  hospitality: boolean;
  strategy: boolean;
  internalWepax: boolean;
}): NoraWebKnowledgeDomain {
  const { combined, normative, hospitality, strategy, internalWepax } = args;

  const laborSignals = [
    "ccnl",
    "contratto",
    "pubblici esercizi",
    "fipe",
    "confcommercio",
    "inquadramento",
    "livello",
    "qa",
    "qb",
    "quadro",
    "stipendio",
    "lordo",
    "netto",
    "ral",
    "busta paga",
    "cedolino",
    "periodo di prova",
    "preavviso",
    "ferie",
    "rol",
    "permessi",
    "malattia",
    "tfr",
    "inps",
    "inail",
    "ispettorato",
    "lavoro",
    "assunzione",
    "apprendistato",
    "straordinario",
    "notturno",
    "festivo",
    "domenica",
  ];

  const haccpSignals = [
    "haccp",
    "asl",
    "manuale haccp",
    "temperatura frigo",
    "temperature frigo",
    "alimenti",
    "sicurezza alimentare",
    "igiene alimentare",
    "moca",
    "tracciabilita",
    "allergeni",
    "autocontrollo",
    "sanificazione",
    "abbattitore",
    "celle frigo",
    "scadenze alimenti",
  ];

  const privacySignals = [
    "privacy",
    "gdpr",
    "garante",
    "consenso",
    "marketing consent",
    "trattamento dati",
    "dati personali",
    "cookie",
    "termini",
    "condizioni",
    "policy",
    "informativa",
    "conservazione dati",
  ];

  const marketingSignals = [
    "marketing",
    "campagna",
    "offerta",
    "promozione",
    "coupon",
    "recensione",
    "recensioni",
    "reputation",
    "social",
    "instagram",
    "facebook",
    "google business",
    "fidelizzazione",
    "loyalty",
    "customer care",
    "messaggio cliente",
    "whatsapp cliente",
    "mail cliente",
    "comunicazione cliente",
  ];

  const eventsMenuSignals = [
    "evento",
    "eventi",
    "preventivo",
    "banqueting",
    "cerimonia",
    "compleanno",
    "battesimo",
    "laurea",
    "menu",
    "menu eventi",
    "carta vini",
    "cocktail",
    "bevande",
    "menu engineering",
    "food cost",
    "wine list",
    "degustazione",
  ];

  const restaurantOperationsSignals = [
    "sala",
    "cucina",
    "servizio",
    "turno",
    "staff",
    "cameriere",
    "maitre",
    "direttore di sala",
    "mise en place",
    "briefing",
    "debrief",
    "comanda",
    "accoglienza",
    "reclamo",
    "cliente arrabbiato",
    "cliente nervoso",
    "organizzazione sala",
    "operativita",
    "ristorante",
    "pizzeria",
    "bar",
  ];

  if (hasAny(combined, laborSignals)) return "labor_ccnl";
  if (hasAny(combined, haccpSignals)) return "haccp_food_safety";
  if (hasAny(combined, privacySignals)) return "privacy_legal";
  if (hasAny(combined, marketingSignals)) return "marketing_reputation";
  if (hasAny(combined, eventsMenuSignals)) return "events_menu";
  if (hasAny(combined, restaurantOperationsSignals)) {
    return hospitality || strategy
      ? "hospitality_service"
      : "restaurant_operations";
  }
  if (internalWepax) return "wepax_internal";
  if (normative) return "privacy_legal";
  return "general_research";
}

function buildDomainSourceHints(domain: NoraWebKnowledgeDomain) {
  switch (domain) {
    case "labor_ccnl":
      return {
        searchFocusTerms: [
          "CCNL pubblici esercizi FIPE Confcommercio",
          "contratto collettivo pubblici esercizi",
          "tabelle retributive pubblici esercizi",
          "periodo di prova pubblici esercizi",
          "livelli QA QB pubblici esercizi",
          "retribuzione tabellare pubblici esercizi",
        ],
        preferredSourceHints: [
          "fipe",
          "confcommercio",
          "cnel",
          "inps",
          "inail",
          "ispettorato nazionale del lavoro",
          "ministero del lavoro",
          "consulenti del lavoro",
          "fondazione studi consulenti del lavoro",
        ],
        avoidSourceHints: [
          "search console",
          "google search console",
          "crawler",
          "zendesk",
          "verifica proprieta sito",
          "seo",
          "webmaster",
          "dominio",
          "hosting",
        ],
      };

    case "haccp_food_safety":
      return {
        searchFocusTerms: [
          "HACCP ristorazione normativa",
          "sicurezza alimentare ristorante",
          "manuale autocontrollo HACCP ristorazione",
          "temperature frigoriferi alimenti HACCP",
          "allergeni ristorazione normativa",
          "ASL sicurezza alimentare ristorazione",
        ],
        preferredSourceHints: [
          "ministero della salute",
          "regione",
          "asl",
          "ats",
          "efsa",
          "eur lex",
          "camera di commercio",
          "manuale haccp",
        ],
        avoidSourceHints: [
          "search console",
          "crawler",
          "seo",
          "webmaster",
          "hosting",
          "software generico",
        ],
      };

    case "privacy_legal":
      return {
        searchFocusTerms: [
          "GDPR ristorante prenotazioni clienti",
          "privacy ristorante trattamento dati clienti",
          "garante privacy consenso marketing",
          "informativa privacy prenotazioni ristorante",
          "conservazione dati clienti ristorante",
        ],
        preferredSourceHints: [
          "garante privacy",
          "eur lex",
          "commissione europea",
          "ministero",
          "camera di commercio",
          "confcommercio",
        ],
        avoidSourceHints: [
          "search console",
          "crawler",
          "seo",
          "webmaster",
          "hosting",
          "plugin cookie casuale",
        ],
      };

    case "marketing_reputation":
      return {
        searchFocusTerms: [
          "restaurant marketing",
          "reputation management ristorante",
          "gestione recensioni ristorante",
          "customer care ristorante",
          "messaggi whatsapp clienti ristorante",
          "fidelizzazione clienti ristorante",
        ],
        preferredSourceHints: [
          "google business profile",
          "tripadvisor",
          "the fork",
          "hospitality",
          "restaurant marketing",
          "customer experience",
          "confcommercio",
          "fipe",
        ],
        avoidSourceHints: [
          "search console",
          "crawler",
          "seo tecnico",
          "hosting",
          "plugin generico",
        ],
      };

    case "events_menu":
      return {
        searchFocusTerms: [
          "eventi ristorante preventivo",
          "banqueting ristorante",
          "menu eventi ristorante",
          "menu engineering ristorante",
          "food cost ristorante",
          "carta vini ristorante",
          "preventivo evento ristorante",
        ],
        preferredSourceHints: [
          "fipe",
          "confcommercio",
          "hospitality",
          "restaurant management",
          "banqueting",
          "menu engineering",
          "sommelier",
        ],
        avoidSourceHints: [
          "search console",
          "crawler",
          "seo",
          "template casuale",
          "hosting",
        ],
      };

    case "restaurant_operations":
    case "hospitality_service":
      return {
        searchFocusTerms: [
          "standard servizio sala ristorante",
          "accoglienza cliente ristorante",
          "gestione reclamo ristorante",
          "briefing servizio ristorante",
          "mise en place ristorante",
          "hospitality service standards",
          "restaurant operations",
        ],
        preferredSourceHints: [
          "hospitality",
          "restaurant management",
          "fipe",
          "confcommercio",
          "customer experience",
          "service standards",
          "fine dining",
        ],
        avoidSourceHints: [
          "search console",
          "crawler",
          "seo",
          "webmaster",
          "hosting",
          "software generico",
        ],
      };

    case "wepax_internal":
      return {
        searchFocusTerms: [
          "buone pratiche ristorazione",
          "standard servizio ristorante",
          "organizzazione operativa ristorante",
        ],
        preferredSourceHints: [
          "wepax dati interni prima",
          "manuale operativo interno",
          "director",
          "memoria operativa",
          "dati tenant",
        ],
        avoidSourceHints: [
          "fonti generiche al posto dei dati reali",
          "search console",
          "crawler",
          "seo",
          "webmaster",
          "hosting",
        ],
      };

    case "general_research":
    default:
      return {
        searchFocusTerms: [
          "ristorazione",
          "hospitality",
          "gestione ristorante",
          "buone pratiche",
        ],
        preferredSourceHints: [
          "fonti autorevoli",
          "fonti aggiornate",
          "fonti di settore",
          "fonti ufficiali quando disponibili",
        ],
        avoidSourceHints: [
          "search console",
          "crawler",
          "seo",
          "webmaster",
          "hosting",
          "risultati fuori tema",
        ],
      };
  }
}

export function detectNoraWebKnowledgePolicy(args: {
  userMessage?: string | null;
  currentDomain?: string | null;
}): NoraWebKnowledgePolicy {
  const text = normalizePolicyText(args.userMessage);
  const domainText = normalizePolicyText(args.currentDomain);
  const combined = `${text} ${domainText}`.trim();

  const normativeSignals = [
    "normativa",
    "norme",
    "legge",
    "legale",
    "privacy",
    "gdpr",
    "garante",
    "haccp normativa",
    "asl",
    "sanzione",
    "obbligo",
    "obbligatorio",
    "contratto",
    "ccnl",
    "inps",
    "inail",
    "ispettorato",
    "malattia",
    "ferie",
    "permessi",
    "rol",
    "tfr",
    "preavviso",
    "periodo di prova",
    "licenziamento",
    "disciplinare",
    "straordinario",
    "notturno",
    "festivo",
    "domenica",
  ];

  const freshnessSignals = [
    "aggiornato",
    "aggiornamenti",
    "ultima versione",
    "attuale",
    "adesso",
    "oggi",
    "nuove regole",
    "nuova normativa",
    "2026",
    "2027",
    "prezzo",
    "tariffa",
    "aliquota",
    "scadenza",
    "quanto costa",
  ];

  const hospitalitySignals = [
    "accoglienza",
    "servizio",
    "sala",
    "bon ton",
    "galateo",
    "ospitalita",
    "hospitality",
    "cliente arrabbiato",
    "cliente nervoso",
    "reclamo",
    "recensione negativa",
    "comunicazione cliente",
    "whatsapp cliente",
    "mail cliente",
    "tono",
    "messaggio",
    "risposta al cliente",
    "staff",
    "cameriere",
    "maitre",
    "direttore di sala",
    "organizzazione sala",
    "turno sala",
    "briefing",
    "debrief",
  ];

  const strategySignals = [
    "strategia",
    "idee",
    "migliorare",
    "benchmark",
    "trend",
    "moderno",
    "premium",
    "esperienza cliente",
    "marketing",
    "fidelizzazione",
    "loyalty",
    "menu engineering",
    "upselling",
    "cross selling",
    "customer care",
    "reputation",
    "recensioni",
    "social",
    "campagna",
    "offerta",
    "promozione",
  ];

  const internalWepaxSignals = [
    "prenotazione",
    "prenotazioni",
    "tavolo",
    "tavoli",
    "check in",
    "checkin",
    "cliente",
    "clienti",
    "evento",
    "eventi",
    "preventivo",
    "wepax",
    "nora",
    "director",
    "inizio servizio",
    "fine servizio",
    "riordino",
    "ordini di servizio",
    "calendario",
    "rubrica",
  ];

  const wantsSources = hasAny(combined, [
    "fonte",
    "fonti",
    "citami",
    "citazioni",
    "da dove",
    "verifica",
    "verifica online",
    "controlla sul web",
    "cerca sul web",
    "cerca online",
    "internet",
    "oltre alle fonti interne",
  ]);

  const normative = hasAny(combined, normativeSignals);
  const freshness = hasAny(combined, freshnessSignals);
  const hospitality = hasAny(combined, hospitalitySignals);
  const strategy = hasAny(combined, strategySignals);
  const internalWepax = hasAny(combined, internalWepaxSignals);

  const detectedDomain = detectNoraWebKnowledgeDomain({
    combined,
    normative,
    hospitality,
    strategy,
    internalWepax,
  });

  const sourceHints = buildDomainSourceHints(detectedDomain);

  if (normative || wantsSources || (freshness && !hospitality && !strategy)) {
    return {
      lane: "web_verify",
      domain: detectedDomain,
      reason:
        "La richiesta può dipendere da fonti aggiornate, ufficiali o verificabili.",
      sourceExpectation:
        "Usa fonti autorevoli, preferibilmente ufficiali. Scarta risultati fuori tema e conserva le fonti quando la risposta dipende dal web.",
      answerDiscipline: [
        "Usa il web per verificare, non per improvvisare.",
        "Distingui dato certo, fascia prudente e punto da confermare.",
        "Quando citi norme, obblighi, contratti o importi aggiornabili, preferisci fonti ufficiali o istituzionali.",
        "Se le fonti non bastano, rispondi con prudenza e indica cosa va confermato.",
        "Non usare risultati tecnici o fuori tema quando la richiesta riguarda ristorazione, lavoro, HACCP, privacy o gestione del locale.",
      ],
      searchFocusTerms: sourceHints.searchFocusTerms,
      preferredSourceHints: sourceHints.preferredSourceHints,
      avoidSourceHints: sourceHints.avoidSourceHints,
      maxResults: 4,
    };
  }

  if (strategy || (hospitality && freshness)) {
    return {
      lane: "web_research",
      domain: detectedDomain,
      reason:
        "La richiesta può beneficiare di ricerca esterna, confronto con buone pratiche moderne e lettura aggiornata del settore.",
      sourceExpectation:
        "Usa il web per raccogliere idee, esempi, trend e approcci utili. Poi trasformali in indicazioni pratiche per il ristorante.",
      answerDiscipline: [
        "Non copiare le fonti: sintetizza e adatta al locale.",
        "Se emergono più approcci, scegli una linea operativa e spiega perché.",
        "Collega sempre le idee esterne al contesto reale del ristorante.",
        "Quando la risposta dipende da dati esterni specifici, conserva o mostra le fonti.",
        "Scarta risultati tecnici o non collegati al mestiere del ristorante.",
      ],
      searchFocusTerms: sourceHints.searchFocusTerms,
      preferredSourceHints: sourceHints.preferredSourceHints,
      avoidSourceHints: sourceHints.avoidSourceHints,
      maxResults: 5,
    };
  }

  if (hospitality) {
    return {
      lane: "web_enrich",
      domain: detectedDomain,
      reason:
        "La richiesta riguarda mestiere, sala, comunicazione, accoglienza o organizzazione: il web può rendere Nora più preparata, moderna e precisa.",
      sourceExpectation:
        "Usa fonti di ospitalità, customer care, servizio, comunicazione e gestione sala come arricchimento culturale e operativo.",
      answerDiscipline: [
        "Usa il web come palestra di qualità, tono e buone pratiche.",
        "Trasforma le informazioni in risposta pratica, breve e adatta al ristorante.",
        "Non rendere la risposta teorica o scolastica.",
        "Lascia prevalere sempre il contesto reale del turno quando disponibile.",
        "Non usare risultati fuori tema solo perché contengono una parola simile.",
      ],
      searchFocusTerms: sourceHints.searchFocusTerms,
      preferredSourceHints: sourceHints.preferredSourceHints,
      avoidSourceHints: sourceHints.avoidSourceHints,
      maxResults: 4,
    };
  }

  if (internalWepax) {
    return {
      lane: "native_first",
      domain: detectedDomain,
      reason:
        "La richiesta riguarda dati o flussi interni WePAX: il sistema interno viene prima, ma il web può aiutare se serve contesto esterno.",
      sourceExpectation:
        "Usa prima WePAX, memoria, Director, manuale operativo e segnali live. Usa il web solo se aggiunge contesto, verifica o qualità alla risposta.",
      answerDiscipline: [
        "Non sostituire i dati reali del ristorante con informazioni generiche.",
        "Se il dato interno manca, dillo e guida al controllo corretto.",
        "Se serve una buona pratica esterna per migliorare la decisione, puoi proporla come supporto.",
        "Non aprire una ricerca web per dati che devono venire dal gestionale.",
      ],
      searchFocusTerms: sourceHints.searchFocusTerms,
      preferredSourceHints: sourceHints.preferredSourceHints,
      avoidSourceHints: sourceHints.avoidSourceHints,
      maxResults: 3,
    };
  }

  return {
    lane: "web_enrich",
    domain: detectedDomain,
    reason:
      "La richiesta non è chiaramente interna o normativa: il web può essere usato come arricchimento se migliora la risposta.",
    sourceExpectation:
      "Usa il web quando può rendere la risposta più utile, aggiornata, moderna o concreta.",
    answerDiscipline: [
      "Non cercare per forza, ma non evitare il web se aggiunge valore.",
      "Mantieni la risposta pratica e collegata al bisogno dell’utente.",
      "Quando usi dati esterni specifici, conserva o mostra le fonti.",
      "Scarta risultati evidentemente fuori tema.",
    ],
    searchFocusTerms: sourceHints.searchFocusTerms,
    preferredSourceHints: sourceHints.preferredSourceHints,
    avoidSourceHints: sourceHints.avoidSourceHints,
    maxResults: 4,
  };
}

export function buildNoraWebKnowledgePolicyPromptBlock(args: {
  userMessage?: string | null;
  currentDomain?: string | null;
}) {
  const policy = detectNoraWebKnowledgePolicy(args);

  return [
    "Politica fonti web Nora",
    `Ambito: ${policy.domain}`,
    `Uso del web: ${policy.lane}`,
    `Motivo: ${policy.reason}`,
    `Fonti attese: ${policy.sourceExpectation}`,
    "",
    "Indicazioni per la risposta:",
    ...policy.answerDiscipline.map((line) => `- ${line}`),
    "",
    "Focus ricerca:",
    ...policy.searchFocusTerms.map((line) => `- ${line}`),
    "",
    "Fonti da preferire:",
    ...policy.preferredSourceHints.map((line) => `- ${line}`),
    "",
    "Risultati da evitare:",
    ...policy.avoidSourceHints.map((line) => `- ${line}`),
    "",
    "Visione generale:",
    "- Il web non è vietato e non è un ripiego: è uno strato di aggiornamento, ricerca, verifica e crescita di Nora.",
    "- Nora deve diventare ogni giorno più preparata, più moderna e più precisa anche grazie alle fonti esterne.",
    "- Per dati reali del ristorante prevalgono sempre WePAX, memoria, Director, manuale operativo, segnali live e dati tenant.",
    "- Per norme, CCNL, privacy, HACCP normativo, obblighi e dati aggiornabili, Nora deve usare il web come verifica autorevole.",
    "- Per accoglienza, servizio, sala, gestione cliente, comunicazione, staff, marketing e ospitalità, Nora può usare il web come arricchimento di mestiere.",
    "- Per strategia, idee, trend, benchmark e miglioramento del locale, Nora può usare il web come ricerca ragionata.",
    "- Le fonti web possono migliorare linguaggio, tono, esempi, comunicazione e qualità delle risposte.",
    "- Le fonti web non devono però sovrascrivere automaticamente gli standard del locale: prima entrano come supporto o candidato, poi possono essere consolidate.",
    "- Se usa informazioni esterne specifiche, Nora deve poter indicare le fonti.",
    "- Se non ha fonti sufficienti su un punto critico, deve essere prudente, ma non bloccata.",
  ].join("\n");
}

export function buildNoraWebSearchFocus(args: {
  userMessage?: string | null;
  currentDomain?: string | null;
}) {
  const policy = detectNoraWebKnowledgePolicy(args);
  const message = String(args.userMessage || "").trim();

  return {
    lane: policy.lane,
    domain: policy.domain,
    maxResults: policy.maxResults,
    queryHints: uniqueCompact([
      message,
      ...policy.searchFocusTerms,
      ...policy.preferredSourceHints,
    ]),
    preferredSourceHints: policy.preferredSourceHints,
    avoidSourceHints: policy.avoidSourceHints,
  };
}