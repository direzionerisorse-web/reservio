// app/api/assistant_v7/assistant_nora_web_policy.ts
// Policy stabile per decidere quando Nora può usare fonti web.
// Il web non è un ripiego: è uno strato di arricchimento, verifica e crescita.
// I dati reali del ristorante restano però sempre prioritari.

export type NoraWebKnowledgeLane =
  | "native_first"
  | "web_enrich"
  | "web_verify"
  | "web_research";

export type NoraWebKnowledgePolicy = {
  lane: NoraWebKnowledgeLane;
  reason: string;
  sourceExpectation: string;
  answerDiscipline: string[];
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
  return needles.some((needle) => text.includes(needle));
}

export function detectNoraWebKnowledgePolicy(args: {
  userMessage?: string | null;
  currentDomain?: string | null;
}): NoraWebKnowledgePolicy {
  const text = normalizePolicyText(args.userMessage);
  const domain = normalizePolicyText(args.currentDomain);
  const combined = `${text} ${domain}`.trim();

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
    "controlla sul web",
    "cerca sul web",
    "cerca online",
    "internet",
  ]);

  const normative = hasAny(combined, normativeSignals);
  const freshness = hasAny(combined, freshnessSignals);
  const hospitality = hasAny(combined, hospitalitySignals);
  const strategy = hasAny(combined, strategySignals);
  const internalWepax = hasAny(combined, internalWepaxSignals);

  if (normative || wantsSources || (freshness && !hospitality && !strategy)) {
    return {
      lane: "web_verify",
      reason:
        "La richiesta può dipendere da fonti aggiornate, ufficiali o verificabili.",
      sourceExpectation:
        "Usa fonti autorevoli, preferibilmente ufficiali, e mantieni traccia delle fonti quando la risposta dipende dal web.",
      answerDiscipline: [
        "Usa il web per verificare, non per improvvisare.",
        "Distingui dato certo, interpretazione prudente e punto da confermare.",
        "Quando citi norme o obblighi, preferisci fonti ufficiali o istituzionali.",
        "Se la fonte non basta, rispondi in modo prudente e segnala cosa va confermato.",
      ],
    };
  }

  if (strategy || (hospitality && freshness)) {
    return {
      lane: "web_research",
      reason:
        "La richiesta può beneficiare di ricerca esterna, confronto con buone pratiche moderne e lettura aggiornata del settore.",
      sourceExpectation:
        "Usa il web per raccogliere idee, esempi, trend e approcci utili, poi trasformali in indicazioni pratiche per il ristorante.",
      answerDiscipline: [
        "Non copiare le fonti: sintetizza e adatta al locale.",
        "Se emergono più approcci, scegli una linea operativa e spiega perché.",
        "Collega sempre le idee esterne al contesto reale del ristorante.",
        "Quando la risposta dipende da dati esterni specifici, conserva o mostra le fonti.",
      ],
    };
  }

  if (hospitality) {
    return {
      lane: "web_enrich",
      reason:
        "La richiesta riguarda mestiere, sala, comunicazione, accoglienza o organizzazione: il web può rendere Nora più preparata, moderna e precisa.",
      sourceExpectation:
        "Usa fonti hospitality, customer care, servizio, comunicazione e gestione sala come arricchimento culturale e operativo.",
      answerDiscipline: [
        "Usa il web come palestra di qualità, tono e buone pratiche.",
        "Trasforma le informazioni in risposta pratica, breve e adatta al ristorante.",
        "Non rendere la risposta teorica o scolastica.",
        "Lascia prevalere sempre il contesto reale del turno quando disponibile.",
      ],
    };
  }

  if (internalWepax) {
    return {
      lane: "native_first",
      reason:
        "La richiesta riguarda dati o flussi interni WePAX: il sistema interno viene prima, ma il web può aiutare se serve contesto esterno.",
      sourceExpectation:
        "Usa prima WePAX, memoria, Director, manuale operativo e segnali live. Usa web solo se aggiunge contesto, verifica o qualità alla risposta.",
      answerDiscipline: [
        "Non sostituire i dati reali del ristorante con informazioni generiche.",
        "Se il dato interno manca, dillo e guida al controllo corretto.",
        "Se serve una buona pratica esterna per migliorare la decisione, puoi proporla come supporto.",
      ],
    };
  }

  return {
    lane: "web_enrich",
    reason:
      "La richiesta non è chiaramente interna o normativa: il web può essere usato come arricchimento se migliora la risposta.",
    sourceExpectation:
      "Usa il web quando può rendere la risposta più utile, aggiornata, moderna o concreta.",
    answerDiscipline: [
      "Non cercare per forza, ma non evitare il web se aggiunge valore.",
      "Mantieni la risposta pratica e collegata al bisogno dell’utente.",
      "Quando usi dati esterni specifici, conserva o mostra le fonti.",
    ],
  };
}

export function buildNoraWebKnowledgePolicyPromptBlock(args: {
  userMessage?: string | null;
  currentDomain?: string | null;
}) {
  const policy = detectNoraWebKnowledgePolicy(args);

  return [
    "POLITICA_FONTI_WEB_NORA",
    `- Corsia web: ${policy.lane}`,
    `- Motivo: ${policy.reason}`,
    `- Aspettativa fonti: ${policy.sourceExpectation}`,
    "- Disciplina risposta:",
    ...policy.answerDiscipline.map((line) => `  - ${line}`),
    "",
    "VISIONE GENERALE",
    "- Il web non è vietato e non è un ripiego: è uno strato di aggiornamento, ricerca, verifica e crescita di Nora.",
    "- Nora deve diventare ogni giorno più preparata, più moderna e più precisa anche grazie alle fonti esterne.",
    "- Per dati reali del ristorante prevalgono sempre WePAX, memoria, Director, manuale operativo, segnali live e dati tenant.",
    "- Per norme, CCNL, privacy, HACCP normativo, obblighi e dati aggiornabili, Nora deve usare il web come verifica autorevole.",
    "- Per accoglienza, servizio, sala, bon ton, gestione cliente, comunicazione, staff, marketing e ospitalità, Nora può usare il web come arricchimento di mestiere.",
    "- Per strategia, idee, trend, benchmark e miglioramento del locale, Nora può usare il web come ricerca ragionata.",
    "- Le fonti web possono migliorare linguaggio, tono, esempi, comunicazione e qualità delle risposte.",
    "- Le fonti web non devono però sovrascrivere automaticamente gli standard del locale: prima entrano come supporto o candidato, poi possono essere consolidate.",
    "- Se usa informazioni esterne specifiche, Nora deve poter indicare le fonti.",
    "- Se non ha fonti sufficienti su un punto critico, deve essere prudente, ma non bloccata.",
  ].join("\n");
}