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
    .replace(/[ \t]+\n/g, "\n")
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

function bullet(items: string[]) {
  return items.map((item) => `• ${item}`);
}

function compactOperationalReply(parts: {
  intro: string;
  priority?: string;
  action?: string;
  note?: string;
}) {
  return joinLines([
    parts.intro,
    "",
    parts.priority ? `Priorità adesso: ${parts.priority}` : "",
    parts.action ? `Cosa fare: ${parts.action}` : "",
    parts.note ? `Nota utile: ${parts.note}` : "",
  ]);
}

function guidedScreenReply(parts: {
  intro: string;
  readNow?: string[];
  nextStep?: string;
  goal?: string;
}) {
  return joinLines([
    parts.intro,
    "",
    ...(parts.readNow?.length ? bullet(parts.readNow) : []),
    "",
    parts.nextStep ? `Passo consigliato: ${parts.nextStep}` : "",
    parts.goal ? `Obiettivo: ${parts.goal}` : "",
  ]);
}

export function buildContextAwareFallback(
  userMessage: string,
  uiContext: AssistantUiContext,
): string {
  const q = String(userMessage || "").trim().toLowerCase();
  const moduleKey = String(uiContext.moduleKey || "").trim().toLowerCase();
  const pathname = String(uiContext.pathname || "").trim();

  const asksForSummary =
    q.includes("resoconto") ||
    q.includes("riepilogo") ||
    q.includes("situazione") ||
    q.includes("fotografia") ||
    q.includes("come siamo messi") ||
    q.includes("come stiamo");

  const asksForPriority =
    q.includes("priorità") ||
    q.includes("cosa devo fare") ||
    q.includes("da dove parto") ||
    q.includes("cosa guardo") ||
    q.includes("cosa controllare");
  const asksGenericHelp =
    q.includes("in cosa puoi aiutarmi") ||
    q.includes("come puoi aiutarmi") ||
    q.includes("cosa puoi fare");

  if (moduleKey === "dashboard" || moduleKey === "cockpit_live") {
    if (asksGenericHelp) {
      return compactOperationalReply({
        intro:
          "Da qui ti aiuto a leggere il quadro operativo senza farti perdere tempo.",
        priority:
          "capire dove oggi c'è più pressione tra sala, prenotazioni e squadra",
        action:
          "posso darti un riepilogo operativo, dirti il primo controllo da fare o portarti sulla schermata giusta",
        note:
          "se vuoi partire bene, chiedimi: cosa controllare prima da questa dashboard",
      });
    }

    if (asksForSummary || asksForPriority) {
      return compactOperationalReply({
        intro: "Sei sulla dashboard operativa.",
        priority:
          "leggere subito il segnale che cambia davvero il prossimo passo",
        action:
          "controlla prima pressione sala, carico prenotazioni e tenuta della squadra",
        note:
          "appena mi stringi il punto che ti interessa, ti rispondo in modo molto più preciso",
      });
    }

    return guidedScreenReply({
      intro: "Ti accompagno dalla dashboard.",
      readNow: [
        "guarda dove oggi il servizio è più sotto pressione",
        "verifica se il nodo è prenotazioni, sala o squadra",
        "stringi poi su un solo fronte per decidere bene",
      ],
      nextStep: "chiedimi il primo controllo da fare qui",
      goal: "trasformare la dashboard in una decisione utile adesso",
    });
  }

  if (moduleKey === "staff_hub" || moduleKey === "staff_schedule" || moduleKey === "staff") {
    if (asksGenericHelp) {
      return compactOperationalReply({
        intro:
          "Qui ti sono utile soprattutto per leggere il turno come farebbe una responsabile di sala.",
        priority:
          "capire scoperture, priorità del reparto e punto che può sporcare il servizio",
        action:
          "posso aiutarti a leggere la squadra, stringere le priorità o individuare il reparto più delicato",
        note:
          "se vuoi partire subito, chiedimi: leggimi il turno da questa schermata",
      });
    }

    if (asksForSummary || asksForPriority) {
      return compactOperationalReply({
        intro: "Sei nell'area staff.",
        priority:
          "capire dove la squadra regge e dove rischia di scoprirsi",
        action:
          "controlla prima presenza reale, copertura dei reparti e punto più caldo del turno",
        note:
          "prima trovi il reparto più sensibile, poi sistemi il resto",
      });
    }

    return guidedScreenReply({
      intro: "Ti accompagno nella lettura staff.",
      readNow: [
        "guarda chi è presente davvero",
        "verifica quale reparto è più stretto",
        "controlla se c'è un passaggio del turno da presidiare subito",
      ],
      nextStep: "stringi il reparto o il turno che ti preoccupa di più",
      goal: "tenere la squadra leggibile e governabile",
    });
  }

  if (moduleKey === "haccp" || pathname.includes("/admin/haccp")) {
    if (
      q.includes("manca") ||
      q.includes("mancanti") ||
      q.includes("cosa manca")
    ) {
      return guidedScreenReply({
        intro: "Ti aiuto a leggere la schermata HACCP aperta.",
        readNow: [
          "controlla il riquadro dei mancanti",
          "verifica se c'è una fase del giorno ancora aperta",
          "guarda prima anomalie o follow-up non chiusi",
        ],
        nextStep: "entra nel blocco più urgente e chiudilo per primo",
        goal: "capire cosa è in ordine e cosa richiede attenzione adesso",
      });
    }

    if (
      q.includes("fuori range") ||
      q.includes("asset fuori range") ||
      q.includes("temperature")
    ) {
      return compactOperationalReply({
        intro: "Ti guido sulle temperature della pagina HACCP aperta.",
        priority:
          "capire se ci sono asset fuori range o registrazioni mancanti",
        action:
          "apri la fase Temperature e controlla prima gli asset con nota correttiva",
        note: "se trovi un fuori soglia, chiudi prima quello e poi passa al resto",
      });
    }

    if (asksForSummary || asksForPriority) {
      return compactOperationalReply({
        intro: "Situazione HACCP della schermata aperta.",
        priority:
          "verificare mancanti, anomalie attive e fase del giorno ancora aperta",
        action: "parti dal quadro del giorno e apri subito il primo blocco critico",
        note: "chiudi prima ciò che espone il servizio, poi completa il resto",
      });
    }

    return guidedScreenReply({
      intro: "Ti accompagno nella schermata HACCP aperta.",
      readNow: [
        "guarda il quadro del giorno",
        "verifica mancanti, anomalie e fase attiva",
        "apri il blocco che richiede attenzione adesso",
      ],
      nextStep: "parti dal punto più urgente",
      goal: "tenere la giornata HACCP chiara e sotto controllo",
    });
  }

  if (moduleKey === "service_start") {
    if (asksForSummary || asksForPriority) {
      return compactOperationalReply({
        intro: "Sei in Inizio servizio.",
        priority:
          "capire se squadra, strumenti e assetto iniziale sono davvero pronti",
        action: "controlla prima briefing, strumenti, tavoli e moduli ancora aperti",
        note: "chiudi i punti essenziali prima di entrare nel servizio pieno",
      });
    }

    return guidedScreenReply({
      intro: "Sei in Inizio servizio.",
      readNow: [
        "controlla squadra e strumenti",
        "verifica tavoli, sala e moduli collegati",
        "chiudi un blocco alla volta",
      ],
      nextStep: "porta in ordine la partenza del turno",
      goal: "iniziare con un quadro pulito e chiaro",
    });
  }

  if (moduleKey === "service_end") {
    if (asksForSummary || asksForPriority) {
      return compactOperationalReply({
        intro: "Sei in Fine servizio.",
        priority:
          "capire cosa è ancora aperto e cosa va chiuso prima di lasciare il turno",
        action: "controlla consegne, note finali e passaggi rimasti sospesi",
        note: "lascia un quadro leggibile per la chiusura o per il turno dopo",
      });
    }

    return guidedScreenReply({
      intro: "Sei in Fine servizio.",
      readNow: [
        "controlla cosa è ancora aperto",
        "verifica consegne e note finali",
        "chiudi il turno senza lasciare dubbi",
      ],
      nextStep: "sistema prima il blocco più scoperto",
      goal: "chiudere la giornata con ordine",
    });
  }

  if (moduleKey === "tables") {
    if (asksForSummary || asksForPriority) {
      return compactOperationalReply({
        intro: "Sei nella gestione tavoli.",
        priority:
          "capire dove la sala è più stretta e quali tavoli richiedono azione",
        action: "guarda area attiva, tavoli da assegnare e situazioni da muovere subito",
        note: "se hai più opzioni, parti dall'area con meno margine di manovra",
      });
    }

    return guidedScreenReply({
      intro: "Sei nella gestione tavoli.",
      readNow: [
        "controlla l’area attiva",
        "verifica tavoli occupati, liberi o da assegnare",
        "apri il tavolo che richiede azione adesso",
      ],
      nextStep: "entra subito sulla posizione che richiede decisione",
      goal: "tenere la sala fluida e senza incastri inutili",
    });
  }

  if (moduleKey === "reservations" || pathname.includes("/reservations")) {
    if (asksForSummary || asksForPriority) {
      return compactOperationalReply({
        intro: "Sei nella schermata prenotazioni.",
        priority:
          "capire il carico di oggi, le note importanti e il primo punto da presidiare",
        action:
          "controlla prima la giornata e i segnali che possono influenzare il servizio",
        note: "se vedi un’area più carica o un passaggio delicato, parti da lì",
      });
    }

    return guidedScreenReply({
      intro: "Sei nella schermata prenotazioni.",
      readNow: [
        "guarda il carico del giorno",
        "verifica note importanti e movimenti in arrivo",
        "controlla se c'è un punto da presidiare prima",
      ],
      nextStep: "parti dalla fascia o dall’area più delicata",
      goal: "leggere il servizio prima che entri nel vivo",
    });
  }

  if (moduleKey === "analytics" || moduleKey === "ai_analytics") {
    if (asksForSummary || asksForPriority) {
      return compactOperationalReply({
        intro:
          moduleKey === "ai_analytics"
            ? "Sei in AI Analytics."
            : "Sei in Analytics.",
        priority:
          "capire subito quali numeri meritano attenzione",
        action:
          "guarda prima insight, scostamenti e segnali che aiutano a decidere il prossimo passo",
        note:
          "parti dai dati che cambiano una decisione, non da quelli solo descrittivi",
      });
    }

    return guidedScreenReply({
      intro:
        moduleKey === "ai_analytics"
          ? "Sei in AI Analytics."
          : "Sei in Analytics.",
      readNow: [
        "guarda i dati che emergono davvero",
        "verifica scostamenti e insight evidenziati",
        "concentrati sui numeri che cambiano una decisione",
      ],
      nextStep: "parti dal segnale più utile per l’azione successiva",
      goal: "leggere i numeri in modo operativo",
    });
  }

  if (moduleKey === "events") {
    if (asksForSummary || asksForPriority) {
      return compactOperationalReply({
        intro: "Sei in Eventi.",
        priority:
          "capire quali richieste sono aperte e quale passaggio richiede risposta",
        action:
          "controlla prima evento aperto, richiesta da confermare e prossimo passo commerciale",
        note:
          "parti dalla richiesta più calda o più vicina nel tempo",
      });
    }

    return guidedScreenReply({
      intro: "Sei in Eventi.",
      readNow: [
        "guarda richieste aperte e passaggi da confermare",
        "verifica lo stato commerciale",
        "apri prima la scheda che richiede risposta",
      ],
      nextStep: "parti dall’evento più vicino o più scoperto",
      goal: "tenere il flusso evento chiaro e presidiato",
    });
  }

  return guidedScreenReply({
    intro: "Ti aiuto sulla schermata che hai aperto.",
    readNow: [
      `modulo corrente: ${uiContext.moduleKey || "non disponibile"}`,
      `percorso: ${uiContext.pathname || "non disponibile"}`,
      "chiedimi un riepilogo, una priorità o cosa controllare adesso",
    ],
    nextStep: "dimmi cosa vuoi leggere meglio e ti guido in modo più preciso",
    goal: "portarti subito nel punto utile senza perdere tempo",
  });
}
