import type { ParsedIntent } from "./2_nlp_and_parsing";
import {
  buildReply,
  type AssistantReply,
} from "./1_core";
import {
  sanitizeUiContext,
} from "./assistant_ui_context";
import type {
  AssistantUiContext,
} from "./assistant_nora_prompt";

export function answerWithoutLLM(parsed: ParsedIntent): AssistantReply | null {
  const parsedType = String(parsed?.type || "").trim().toLowerCase();

  if (parsedType === "help") {
    const answer = [
      "Dimmi pure cosa devi chiudere e ci andiamo dritte.",
      "",
      "Se vuoi, possiamo partire da qui:",
      '• "oggi" per leggere la giornata',
      '• "domani 20:30 ristorante 4 pax a nome Luca 333..." per preparare una prenotazione',
      '• "/tavoli" per aprire la sala',
      '• "inizio servizio" per mettere in ordine la partenza',
      '• "passaggio consegne" per chiudere bene il turno',
      '• "ordini di servizio reparti" per andare sui reparti',
    ].join("\n");

    return buildReply(answer, { type: "none" }, { intent: parsed });
  }

  if (parsedType === "smalltalk") {
    return buildReply(
      "Ciao, dimmi tu dove ti serve una mano: giornata, prenotazioni, tavoli, inizio turno o chiusura servizio.",
      { type: "none" },
      { intent: parsed },
    );
  }

  return null;
}

function normalizeFallbackText(value: unknown) {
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

function detectLaborCostPreparationIntent(args: {
  userMessage: string;
  previousUserMessage: string;
}): boolean {
  const current = args.userMessage;
  const previous = args.previousUserMessage;
  const asksToPrepare =
    /\b(ok|si|sì|va bene|procedi|prepara|preparalo|preparala|fallo|falla|costruisci|imposta)\b/i.test(
      current,
    );
  const previousWasLabor =
    /\b(assunzioni|assunzione|assumere|contratto|ccnl|costo lavoro|costo azienda|netto|contributi|livello|13a|14a|prova|chef de rang|cameriere|cuoco|commis|sala|cucina)\b/i.test(
      previous,
    );

  return asksToPrepare && previousWasLabor;
}

function detectHospitalityKnowledgeIntent(args: {
  userMessage: string;
  previousUserMessage: string;
}) {
  const text = normalizeFallbackText(
    `${args.previousUserMessage || ""} ${args.userMessage || ""}`,
  );

  if (!text) {
    return {
      detected: false,
      wantsWeb: false,
      topic: "",
    };
  }

  const wantsWeb = hasAny(text, [
    "web",
    "online",
    "internet",
    "fonti",
    "fonte",
    "cerca",
    "ricerca",
    "verifica",
    "aggiornato",
    "benchmark",
    "trend",
    "moderno",
    "moderna",
  ]);

  const hospitality = hasAny(text, [
    "bon ton",
    "galateo",
    "ospitalita",
    "hospitality",
    "accoglienza",
    "sala",
    "servizio",
    "cliente",
    "clienti",
    "cliente arrabbiato",
    "cliente nervoso",
    "reclamo",
    "recensione",
    "recensioni",
    "customer care",
    "esperienza cliente",
    "comunicazione cliente",
    "whatsapp cliente",
    "mail cliente",
    "tono",
    "risposta al cliente",
    "cameriere",
    "maitre",
    "maitre",
    "direttore di sala",
    "staff",
    "briefing",
    "debrief",
  ]);

  const strategy = hasAny(text, [
    "idee",
    "consigli",
    "suggerimenti",
    "migliorare",
    "strategia",
    "marketing",
    "fidelizzazione",
    "loyalty",
    "menu engineering",
    "upselling",
    "cross selling",
    "social",
    "campagna",
    "offerta",
    "promozione",
    "reputation",
    "brand",
    "premium",
  ]);

  const asksAdvice = hasAny(text, [
    "mi aiuti",
    "aiutami",
    "hai regole",
    "regole",
    "suggerisc",
    "suggerimenti",
    "consigli",
    "consigliami",
    "come posso",
    "come faccio",
    "cosa posso",
    "cosa devo",
    "fammi",
    "preparami",
    "spiegami",
  ]);

  const detected = (hospitality || strategy) && (asksAdvice || wantsWeb);

  let topic = "ospitalità e servizio";
  if (hasAny(text, ["bon ton", "galateo"])) topic = "bon ton e accoglienza";
  else if (hasAny(text, ["reclamo", "cliente arrabbiato", "cliente nervoso"])) {
    topic = "gestione dei clienti delicati";
  } else if (hasAny(text, ["recensione", "recensioni", "reputation"])) {
    topic = "recensioni e reputazione";
  } else if (hasAny(text, ["marketing", "offerta", "campagna", "social"])) {
    topic = "marketing e comunicazione cliente";
  } else if (hasAny(text, ["sala", "servizio", "cameriere", "maitre"])) {
    topic = "servizio di sala";
  }

  return {
    detected,
    wantsWeb,
    topic,
  };
}

function detectGeneralKnowledgeOrResearchIntent(args: {
  userMessage: string;
  previousUserMessage: string;
}) {
  const text = normalizeFallbackText(
    `${args.previousUserMessage || ""} ${args.userMessage || ""}`,
  );

  if (!text) {
    return {
      detected: false,
      wantsWeb: false,
      topic: "",
    };
  }

  const wantsWeb = hasAny(text, [
    "web",
    "online",
    "internet",
    "fonti",
    "fonte",
    "cerca",
    "ricerca",
    "verifica",
    "aggiornato",
    "benchmark",
    "trend",
  ]);

  const asksKnowledge = hasAny(text, [
    "mi aiuti",
    "aiutami",
    "spiegami",
    "come funziona",
    "come posso",
    "come faccio",
    "cosa posso",
    "cosa devo",
    "idee",
    "consigli",
    "suggerimenti",
    "suggerisc",
    "preparami",
    "fammi una guida",
    "fammi un piano",
    "regole",
    "best practice",
    "buone pratiche",
  ]);

  const operationalBusinessTopic = hasAny(text, [
    "ristorante",
    "locale",
    "bar",
    "pizzeria",
    "servizio",
    "sala",
    "cucina",
    "staff",
    "turni",
    "cliente",
    "clienti",
    "evento",
    "eventi",
    "preventivo",
    "menu",
    "food cost",
    "fornitori",
    "riordino",
    "haccp",
    "privacy",
    "marketing",
    "recensioni",
    "prenotazioni",
    "tavoli",
  ]);

  return {
    detected: asksKnowledge && (operationalBusinessTopic || wantsWeb),
    wantsWeb,
    topic: "ricerca operativa",
  };
}

function buildHospitalityKnowledgeFallbackAnswer(args: {
  userMessage: string;
  previousUserMessage: string;
}) {
  const detected = detectHospitalityKnowledgeIntent(args);
  const topic = detected.topic || "ospitalità e servizio";

  return [
    `Sì, su ${topic} ti posso aiutare in modo pratico.`,
    "",
    detected.wantsWeb
      ? "Se il web runtime è disponibile, va usato come confronto esterno. Intanto ti do una base operativa seria, senza aspettare."
      : "Ti do una base operativa da ristoratore, non una teoria da manuale.",
    "",
    "Regole da tenere come bussola:",
    "1. Il cliente deve sentirsi visto prima ancora che servito.",
    "2. Il tono viene prima della frase: calmo, netto, mai infastidito.",
    "3. Mai correggere il cliente in modo frontale: prima si accoglie, poi si riporta il discorso sul concreto.",
    "4. Davanti a un problema, la frase migliore è: capisco, verifico subito e ti do una soluzione.",
    "5. Lo staff non discute in sala: si allinea fuori vista e poi rientra compatto.",
    "6. Se c'è attesa, va nominata prima che diventi reclamo.",
    "7. Ogni promessa al cliente deve essere mantenibile: meglio una risposta onesta che una frase elegante ma falsa.",
    "",
    "Applicazione immediata nel locale:",
    "- accoglienza: saluto, nome se disponibile, conferma prenotazione e accompagnamento senza lasciare il cliente sospeso",
    "- tavolo in ritardo: avviso chiaro, tempo realistico, piccola attenzione se l'attesa cresce",
    "- reclamo: ascolto breve, scuse sobrie, soluzione concreta, controllo finale",
    "- WhatsApp o email: messaggi cortesi, brevi, con una sola azione chiara",
    "- staff: briefing con due frasi semplici, tono di sala e punti delicati del turno",
    "",
    "Se vuoi la rendiamo subito operativa: posso prepararti una mini guida per sala, WhatsApp cliente, reclami, recensioni o briefing staff.",
  ].join("\n");
}

function buildGeneralKnowledgeFallbackAnswer(args: {
  userMessage: string;
  previousUserMessage: string;
}) {
  const detected = detectGeneralKnowledgeOrResearchIntent(args);

  return [
    "Sì, ti seguo.",
    "",
    detected.wantsWeb
      ? "Questa è una richiesta dove il web può aiutare come confronto, ma la risposta deve restare applicabile al tuo locale."
      : "La tratto come richiesta operativa: niente teoria lunga, andiamo su cose utilizzabili.",
    "",
    "Metodo che userei:",
    "1. capiamo l'obiettivo reale",
    "2. separiamo cosa dipende dai dati WePAX e cosa da buone pratiche esterne",
    "3. trasformiamo il tutto in regole semplici, messaggi pronti o checklist",
    "4. se il tema è delicato, teniamo distinta la parte da confermare con fonte ufficiale o consulente",
    "",
    "Dimmi solo il risultato che vuoi ottenere: guida interna, messaggio cliente, procedura staff, checklist, strategia o confronto fonti.",
  ].join("\n");
}

function pickLaborField(source: string, patterns: RegExp[]): string | null {
  for (const pattern of patterns) {
    const match = source.match(pattern);
    const value = match?.[1] || match?.[0];
    if (value) return value.trim();
  }

  return null;
}

function buildLaborCostPreparationAnswer(args: {
  userMessage: string;
  previousUserMessage: string;
}): string {
  const sourceText = `${args.previousUserMessage} ${args.userMessage}`;
  const level = pickLaborField(sourceText, [
    /\b(\d+)\s*(?:°|º|o|a)?\s*livello\b/i,
    /\blivello\s*(\d+)\b/i,
  ]);
  const weeklyHours = pickLaborField(sourceText, [
    /\b(\d{1,2})\s*(?:ore|h)\s*(?:settimanali|a settimana|settimana)?\b/i,
  ]);
  const role = pickLaborField(sourceText, [
    /\b(chef de rang)\b/i,
    /\b(commis di sala|commis)\b/i,
    /\b(cameriere|cameriera)\b/i,
    /\b(maitre|maître)\b/i,
    /\b(cuoco|cuoca|aiuto cuoco|aiuto cuoca)\b/i,
    /\b(lavapiatti)\b/i,
    /\b(barista|barman|bartender)\b/i,
  ]);

  const knownRows = [
    `Figura: ${role || "da confermare"}`,
    `Livello: ${level ? `${level} livello` : "da confermare"}`,
    `Ore: ${weeklyHours ? `${weeklyHours} ore settimanali` : "da confermare"}`,
    "Fonte costo: serve fonte governata revisionata o indicazione del consulente",
  ];

  const blockingQuestion =
    role && level && weeklyHours
      ? "Mandami la paga base o la tabella del consulente per questo livello e ti completo la stima economica."
      : "Per chiuderla mi manca il dato operativo: ruolo e ore settimanali, se non li hai gia scritti.";

  return [
    "Ok, te la preparo davvero. Non ti do un numero finto: ti metto in mano la scheda che serve per arrivare al costo azienda.",
    "",
    "Dati gia presi:",
    ...knownRows.map((row) => `- ${row}`),
    "",
    "Tabella di lavoro:",
    "| Voce | Stato | Cosa serve |",
    "| --- | --- | --- |",
    `| Ruolo | ${role || "mancante"} | Figura da assumere |`,
    `| Livello | ${level ? `${level} livello` : "mancante"} | Livello corretto da CCNL/consulente |`,
    `| Orario | ${weeklyHours ? `${weeklyHours} ore/settimana` : "mancante"} | Ore settimanali e periodo |`,
    "| Paga base/lordo | mancante | Tabella CCNL o dato del consulente |",
    "| Contributi e oneri | mancante | Parametri del consulente |",
    "| 13a/14a, ferie, TFR | da verificare | Regole applicate al contratto e al locale |",
    "| Costo azienda orientativo | non calcolabile ora | Si calcola solo quando le voci sopra sono governate |",
    "| Verifica finale | consulente | Serve per il dato preciso di busta/costo |",
    "",
    "Quando avrò paga/lordo e parametri governati, ti preparo anche il totale mensile e annuo orientativo. Lo tratterò come stima di massima: può avere piccoli scostamenti per aliquote, INAIL, sede, agevolazioni, assenze o impostazioni del consulente. Per il numero preciso si passa sempre dal consulente del lavoro.",
    "",
    `Prossima mossa: ${blockingQuestion}`,
  ].join("\n");
}

export function buildContextAwareAdvancedMotorFailureAnswer(args: {
  userMessage: string;
  parsed: ParsedIntent;
  uiContext?: AssistantUiContext | null;
  docsContextText?: string;
  previousUserMessage?: string | null;
}): string {
  const userMessage = String(args.userMessage || "").trim().toLowerCase();
  const previousUserMessage = String(args.previousUserMessage || "")
    .trim()
    .toLowerCase();
  const uiContext = sanitizeUiContext(args.uiContext ?? null);

  const moduleKey = String(uiContext?.moduleKey || "").trim().toLowerCase();
  const pageKey = String(uiContext?.pageKey || "").trim().toLowerCase();
  const pathname = String(uiContext?.pathname || "").trim().toLowerCase();
  const source = String(uiContext?.source || "").trim().toLowerCase();

  const onHaccp =
    moduleKey === "haccp" ||
    pageKey === "haccp" ||
    pathname.includes("/admin/haccp");

  const onServiceStart =
    moduleKey === "service_start" ||
    pageKey === "service_start" ||
    pathname.includes("/admin/service/start");

  const onServiceEnd =
    moduleKey === "service_end" ||
    pageKey === "service_end" ||
    pathname.includes("/admin/service/end");

  const onDirector =
    moduleKey === "director" ||
    pageKey === "director" ||
    pathname.includes("/admin/director");

  const onCockpit =
    moduleKey === "cockpit_live" ||
    pageKey === "cockpit_live" ||
    pathname.includes("/admin/cockpit-live");

  const onDocs =
    moduleKey === "docs" ||
    pageKey === "docs" ||
    pathname.includes("/admin/docs") ||
    source === "docs";

  const asksLabor =
    /\b(assunzioni|assunzione|assumere|contratto|ccnl|costo lavoro|costo azienda|netto|contributi|livello|13a|14a|prova)\b/i.test(
      userMessage,
    ) ||
    detectLaborCostPreparationIntent({
      userMessage,
      previousUserMessage,
    });
  const asksFoodCost =
    /\b(food cost|menu|piatto|ricetta|margine|prezzo consigliato|costo piatto)\b/i.test(
      userMessage,
    );
  const asksStaffing =
    /\b(turni|turno|planning|staff|squadra|personale|copertura)\b/i.test(
      userMessage,
    ) ||
    (/^(oggi|domani|stasera|questa settimana|settimana)$/i.test(userMessage) &&
      /\b(turni|turno|planning|staff|squadra|personale|copertura)\b/i.test(
        previousUserMessage,
      ));
  const asksAdvancedCapability =
    /\b(motore avanzato|cosa puoi|cosa sai|su cosa puoi|su cosa puo|come puoi aiutarmi|rispondere)\b/i.test(
      userMessage,
    );

  const hospitalityKnowledgeIntent = detectHospitalityKnowledgeIntent({
    userMessage,
    previousUserMessage,
  });

  const generalKnowledgeOrResearchIntent = detectGeneralKnowledgeOrResearchIntent({
    userMessage,
    previousUserMessage,
  });

  if (hospitalityKnowledgeIntent.detected) {
    return buildHospitalityKnowledgeFallbackAnswer({
      userMessage,
      previousUserMessage,
    });
  }

  if (generalKnowledgeOrResearchIntent.detected && !asksLabor) {
    return buildGeneralKnowledgeFallbackAnswer({
      userMessage,
      previousUserMessage,
    });
  }

  if (asksLabor) {
    return buildLaborCostPreparationAnswer({
      userMessage,
      previousUserMessage,
    });
  }

  if (asksFoodCost) {
    return [
      "Sul food cost ci sto.",
      "",
      "Per farlo bene mi servono dati veri:",
      "1. ricetta e grammature",
      "2. costo ingredienti",
      "3. resa/scarto e porzioni",
      "4. prezzo vendita o margine desiderato",
      "",
      "Dimmi il piatto e quello che hai gia in mano, anche solo ricetta o costi ingredienti. Poi lo mettiamo giu bene insieme.",
    ].join("\n");
  }

  if (asksStaffing) {
    const dayLabel =
      userMessage === "oggi"
        ? "oggi"
        : userMessage === "domani"
          ? "domani"
          : "il turno";

    return [
      `Va bene, guardiamo la squadra per ${dayLabel}.`,
      "",
      "Partirei da tre cose:",
      "1. prenotazioni e fasce piu cariche",
      "2. reparti scoperti: sala, cucina, accoglienza, pass",
      "3. persone disponibili e vincoli orari",
      "",
      "Se WePAX ha gia prenotazioni e coperti parto da li. Se manca qualcosa, dimmi solo la fascia che ti preoccupa di piu.",
    ].join("\n");
  }

  if (asksAdvancedCapability) {
    return [
      "Non mi fermo al manuale.",
      "",
      "Ti posso seguire su servizio, prenotazioni, tavoli, squadra, menu, food cost, margini, eventi, fornitori e problemi del turno.",
      "",
      "Sui temi delicati come assunzioni, HACCP, allergeni o privacy non improvviso: ti dico cosa abbiamo in mano, cosa manca e chi deve dare conferma.",
      "",
      "Dimmi il punto e ci andiamo subito.",
    ].join("\n");
  }

  if (onHaccp) {
    if (
      userMessage.includes("manca") ||
      userMessage.includes("mancanti") ||
      userMessage.includes("cosa manca")
    ) {
      return [
        "Va bene, guardiamolo insieme da qui.",
        "",
        "1. Guarda prima il riquadro **Mancanti**.",
        "2. Poi guarda il **Percorso HACCP** per capire cosa e rimasto indietro.",
        "3. Apri la **fase attiva** per vedere cosa va chiuso subito.",
        "",
        "Cosa controllare:",
        "• registrazioni del giorno",
        "• elementi mancanti",
        "• fasi ancora aperte o incomplete",
      ].join("\n");
    }

    if (
      userMessage.includes("fuori range") ||
      userMessage.includes("asset") ||
      userMessage.includes("temperature")
    ) {
      return [
        "Va bene, guardiamolo da qui.",
        "",
        "1. Vai alla fase **Temperature** nel percorso HACCP del giorno.",
        "2. Controlla il riepilogo del giorno per vedere se c'e qualcosa fuori posto.",
        "3. Se vedi asset attivi e stato rapido, parti da li per capire dove intervenire.",
        "",
        "Cosa controllare:",
        "• registrazioni mancanti",
        "• asset con anomalie o fuori attenzione",
        "• fase Temperature aperta ma incompleta",
      ].join("\n");
    }

    if (userMessage.includes("fase attiva") || userMessage.includes("1/7")) {
      return [
        "Qui **Fase attiva 1/7** vuol dire che sei al primo passaggio HACCP del giorno.",
        "",
        "1. Quel 1/7 ti dice a che punto sei.",
        "2. In questo momento la fase aperta e **Stato del giorno**.",
        "3. Le altre vengono dopo, una per volta.",
        "",
        "Cosa controllare:",
        "• nome della fase attiva",
        "• stato della fase",
        "• avanzamento del percorso HACCP",
      ].join("\n");
    }

    if (
      userMessage.includes("inizio servizio") ||
      userMessage.includes("bridge") ||
      userMessage.includes("passo rapidamente")
    ) {
      return [
        "Da qui puoi passare al servizio senza perderti.",
        "",
        "1. Cerca il riquadro con il collegamento rapido.",
        "2. Usa **Inizio servizio** se devi aprire subito quel punto.",
        "3. Poi torna qui e chiudi quello che e rimasto aperto.",
        "",
        "Cosa controllare:",
        "• data lavoro corretta",
        "• presenza del bridge rapido",
        "• eventuali anomalie HACCP ancora aperte",
      ].join("\n");
    }
  }

  if (onServiceStart) {
    return [
      "Va bene, partiamo da qui.",
      "",
      "1. Guarda prima come parte il turno.",
      "2. Controlla prenotazioni, priorita e dove rischi di restare scoperto.",
      "3. Se serve, andiamo subito su sala, cucina o accoglienza.",
    ].join("\n");
  }

  if (onServiceEnd) {
    return [
      "Va bene, chiudiamolo bene.",
      "",
      "1. Parti dal riepilogo finale del servizio.",
      "2. Guarda cosa è rimasto aperto o fatto a meta.",
      "3. Chiudi prima consegne, anomalie e cose da lasciare al turno dopo.",
    ].join("\n");
  }

  if (onDirector || onCockpit) {
    return [
      "Va bene.",
      "",
      "Partiamo dal punto che ti pesa di piu adesso: servizio, squadra, prenotazioni, evento, riordini o un cliente delicato.",
      "",
      "Se ce l'hai davanti, lo stringiamo insieme e decidiamo la prossima mossa.",
    ].join("\n");
  }

  if (onDocs) {
    return [
      "Va bene.",
      "",
      "Dimmi il punto preciso che vuoi sciogliere.",
      "Restiamo li e, se serve, te lo traduco in passaggi pratici.",
    ].join("\n");
  }

  return [
    "Qui devo solo capire meglio la direzione.",
    "",
    "Vuoi che la tratti come procedura interna, consiglio operativo, messaggio cliente, ricerca fonti o piano di lavoro?",
  ].join("\n");
}