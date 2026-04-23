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
      "Posso darti una mano sulla gestione del locale in modo pratico e veloce.",
      "",
      "Richieste utili:",
      '• "oggi" → lettura operativa della giornata',
      '• "domani 20:30 ristorante 4 pax a nome Luca 333..." → preparo la prenotazione',
      '• "/tavoli" → apro la gestione tavoli',
      '• "inizio servizio" → apro l’apertura del turno',
      '• "passaggio consegne" → ti porto nel punto giusto per chiudere bene il turno',
      '• "ordini di servizio reparti" → apro il lavoro dei reparti',
    ].join("\n");

    return buildReply(answer, { type: "none" }, { intent: parsed });
  }

  if (parsedType === "smalltalk") {
    return buildReply(
      "Ciao. Dimmi pure se vuoi controllare la giornata, preparare una prenotazione, sistemare i tavoli, aprire il turno o chiudere il servizio.",
      { type: "none" },
      { intent: parsed },
    );
  }

  return null;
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

  if (asksLabor) {
    return buildLaborCostPreparationAnswer({
      userMessage,
      previousUserMessage,
    });
  }

  if (asksFoodCost) {
    return [
      "Sul food cost ti aiuto volentieri.",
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
      `Va bene, guardiamo i turni per ${dayLabel}.`,
      "",
      "Mi servono tre cose:",
      "1. coperti/prenotazioni e fasce forti",
      "2. reparti da coprire: sala, cucina, accoglienza, pass",
      "3. persone disponibili e vincoli orari",
      "",
      "Se WePAX ha gia prenotazioni e coperti parto da li. Se no, dimmi tu il numero o la fascia che ti preoccupa di piu.",
    ].join("\n");
  }

  if (asksAdvancedCapability) {
    return [
      "Ti posso aiutare su molto piu del manuale.",
      "",
      "Possiamo lavorare su servizio, prenotazioni, tavoli, staff, menu, food cost, margini, eventi, fornitori, clienti delicati e gestione del turno.",
      "",
      "Sui temi delicati come assunzioni, HACCP, allergeni o privacy non invento niente: ti dico cosa sappiamo, cosa manca e cosa va verificato.",
      "",
      "Dimmi da cosa vuoi partire e ci andiamo.",
    ].join("\n");
  }

  if (onHaccp) {
    if (
      userMessage.includes("manca") ||
      userMessage.includes("mancanti") ||
      userMessage.includes("cosa manca")
    ) {
      return [
        "Va bene, guardiamolo insieme da questa pagina HACCP.",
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
        "2. Controlla il riepilogo del giorno per vedere se c'e qualche anomalia.",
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
        "Qui **Fase attiva 1/7** vuol dire che sei all'inizio del percorso HACCP del giorno.",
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
      "1. Guarda prima il quadro iniziale del turno.",
      "2. Controlla prenotazioni, priorita e dove rischi di scoprirti.",
      "3. Se serve, andiamo subito su sala, cucina o accoglienza.",
    ].join("\n");
  }

  if (onServiceEnd) {
    return [
      "Va bene, chiudiamolo bene.",
      "",
      "1. Parti dal riepilogo finale del servizio.",
      "2. Guarda cosa e rimasto aperto o fatto a meta.",
      "3. Chiudi prima consegne, anomalie e cose da lasciare al turno dopo.",
    ].join("\n");
  }

  if (onDirector || onCockpit) {
    return [
      "Si, certo.",
      "",
      "Dimmi solo da dove vuoi partire: servizio, staff, prenotazioni, evento, riordini o un cliente delicato.",
      "",
      "Se hai il quadro aperto davanti, partiamo dalla cosa che ti preoccupa di piu adesso e la stringiamo insieme.",
    ].join("\n");
  }

  if (onDocs) {
    return [
      "Va bene.",
      "",
      "Dimmi il punto preciso che vuoi chiarire.",
      "Restiamo su questo pezzo e, se serve, te lo traduco in passaggi pratici.",
    ].join("\n");
  }

  return [
    "Qui mi manca ancora un pezzo per aiutarti bene.",
    "",
    "Dimmi il punto operativo che vuoi chiudere e andiamo li subito.",
  ].join("\n");
}
