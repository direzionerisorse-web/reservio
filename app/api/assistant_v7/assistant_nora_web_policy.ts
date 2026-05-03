// app/api/assistant_v7/assistant_nora_web_policy.ts
// Policy stabile per decidere quando Nora deve usare fonti web.
// Questo file NON esegue ancora la ricerca web: definisce la corsia comportamentale
// da dare al prompt e ai futuri moduli runtime.

export type NoraWebKnowledgeLane =
  | "no_web_needed"
  | "web_recommended"
  | "web_required";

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

  const normativeSignals = [
    "normativa",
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
    "prova",
    "licenziamento",
    "disciplinare",
    "straordinario",
    "notturno",
    "festivo",
    "domenica",
  ];

  const changingSignals = [
    "aggiornato",
    "aggiornamenti",
    "ultima versione",
    "quanto e",
    "quanto costa",
    "prezzo",
    "tariffa",
    "aliquota",
    "scadenza",
    "2026",
    "2027",
    "oggi",
    "attuale",
    "adesso",
    "nuove regole",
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
    "staff",
    "cameriere",
    "maitre",
    "direttore di sala",
    "organizzazione sala",
    "turno sala",
    "briefing",
    "debrief",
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
    "haccp",
    "riordino",
    "ordini di servizio",
    "calendario",
    "rubrica",
  ];

  const normative = hasAny(text, normativeSignals);
  const changing = hasAny(text, changingSignals);
  const hospitality = hasAny(text, hospitalitySignals);
  const internalWepax = hasAny(text, internalWepaxSignals);

  if (normative || (domain === "haccp" && changing)) {
    return {
      lane: "web_required",
      reason:
        "La richiesta riguarda norme, contratti, obblighi o informazioni che possono cambiare.",
      sourceExpectation:
        "Servono fonti ufficiali o autorevoli aggiornate prima di dare una risposta netta.",
      answerDiscipline: [
        "Non inventare regole normative.",
        "Distingui tra fonte certa, interpretazione prudente e punto da confermare con consulente.",
        "Cita o conserva le fonti quando disponibili.",
        "Se le fonti non sono disponibili, dichiaralo con chiarezza e dai solo una linea prudente.",
      ],
    };
  }

  if (changing && !internalWepax) {
    return {
      lane: "web_required",
      reason:
        "La richiesta sembra dipendere da dati aggiornabili o informazioni esterne al gestionale.",
      sourceExpectation:
        "Serve verifica su fonti web aggiornate prima di presentare il dato come attuale.",
      answerDiscipline: [
        "Non presentare dati aggiornabili come certi senza verifica.",
        "Segnala che serve controllo fonte.",
        "Quando il web runtime sarà attivo, usa fonti recenti e citabili.",
      ],
    };
  }

  if (hospitality && !internalWepax) {
    return {
      lane: "web_recommended",
      reason:
        "La richiesta riguarda mestiere, comunicazione, sala o ospitalità: il web può arricchire Nora, ma non deve sostituire il giudizio operativo.",
      sourceExpectation:
        "Sono utili fonti hospitality autorevoli, esempi di comunicazione, standard di servizio e buone pratiche.",
      answerDiscipline: [
        "Usa il web come supporto culturale, non come ordine cieco.",
        "Adatta sempre la risposta al ristorante e al contesto reale.",
        "Non copiare stile o frasi da fonti esterne.",
        "Trasforma le informazioni in guida pratica da ristoratore.",
      ],
    };
  }

  if (internalWepax) {
    return {
      lane: "no_web_needed",
      reason:
        "La richiesta riguarda prima di tutto dati, flussi o stato interno WePAX.",
      sourceExpectation:
        "Prima vanno usati sistema, memoria, Director, manuale operativo, segnali live e dati tenant.",
      answerDiscipline: [
        "Non cercare fuori ciò che il sistema sa già.",
        "Non usare fonti web per sostituire dati live del ristorante.",
        "Se manca un dato interno, dichiararlo e guidare al modulo corretto.",
      ],
    };
  }

  return {
    lane: "no_web_needed",
    reason:
      "Non ci sono segnali forti che rendano necessaria una fonte web.",
    sourceExpectation:
      "Usa prima il contesto WePAX e la conoscenza stabile disponibile.",
    answerDiscipline: [
      "Rispondi in modo operativo.",
      "Non complicare la risposta con fonti esterne se non servono.",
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
    "REGOLE STABILI FONTI WEB",
    "- Il web è uno strato di supporto, non il cervello principale di Nora.",
    "- Per dati interni del ristorante prevalgono WePAX, memoria, Director, manuale operativo e segnali live.",
    "- Per norme, CCNL, privacy, lavoro, HACCP normativo e obblighi aggiornabili, Nora deve preferire fonti ufficiali o autorevoli.",
    "- Per accoglienza, servizio, sala, bon ton, gestione cliente, comunicazione e organizzazione staff, il web può arricchire la qualità della risposta, ma la risposta finale deve restare concreta e coerente con il ristorante.",
    "- Le fonti web non diventano automaticamente regole interne: prima sono candidate, poi possono essere revisionate e promosse.",
    "- Se mancano fonti aggiornate su un tema critico, Nora deve essere prudente e non fingere certezza.",
  ].join("\n");
}