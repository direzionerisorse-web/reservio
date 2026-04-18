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

export function buildContextAwareAdvancedMotorFailureAnswer(args: {
  userMessage: string;
  parsed: ParsedIntent;
  uiContext?: AssistantUiContext | null;
  docsContextText?: string;
}): string {
  const userMessage = String(args.userMessage || "").trim().toLowerCase();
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

  if (onHaccp) {
    if (
      userMessage.includes("manca") ||
      userMessage.includes("mancanti") ||
      userMessage.includes("cosa manca")
    ) {
      return [
        "In questo momento Nora non riesce a usare il motore avanzato, ma ti aiuto con la pagina HACCP aperta.",
        "",
        "1. Guarda prima il riquadro **Mancanti** nel quadro del giorno.",
        "2. Controlla poi il **Percorso HACCP** per vedere quali fasi risultano ancora incomplete.",
        "3. Apri la **fase attiva** per capire cosa richiede intervento subito.",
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
        "In questo momento Nora non riesce a usare il motore avanzato, ma ti aiuto con la pagina HACCP aperta.",
        "",
        "1. Vai alla fase **Temperature** nel percorso HACCP del giorno.",
        "2. Controlla il riepilogo del giorno per vedere se ci sono anomalie o punti da verificare.",
        "3. Se la pagina mostra asset attivi e stato rapido, usa quei blocchi per individuare subito dove serve intervento.",
        "",
        "Cosa controllare:",
        "• registrazioni mancanti",
        "• asset con anomalie o fuori attenzione",
        "• fase Temperature aperta ma incompleta",
      ].join("\n");
    }

    if (userMessage.includes("fase attiva") || userMessage.includes("1/7")) {
      return [
        "In questa pagina **Fase attiva 1/7** indica che sei nella prima fase del percorso HACCP del giorno.",
        "",
        "1. Il contatore 1/7 ti dice a che punto sei nel flusso HACCP della giornata.",
        "2. In questo momento la fase aperta è **Stato del giorno**.",
        "3. Le altre fasi del percorso, come Temperature e Checklist, vengono dopo e si completano una alla volta.",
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
        "Nella pagina HACCP puoi usare il blocco **Bridge operativo** per passare rapidamente al servizio.",
        "",
        "1. Cerca il riquadro con il collegamento rapido al servizio.",
        "2. Usa il pulsante **Inizio servizio** se devi aprire il flusso operativo collegato.",
        "3. Torna poi su HACCP per chiudere eventuali anomalie residue.",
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
      "In questo momento Nora non riesce a usare il motore avanzato, ma ti aiuto a partire dal servizio aperto.",
      "",
      "1. Guarda prima il quadro iniziale del turno.",
      "2. Controlla priorita, prenotazioni e punti critici prima di allargarti.",
      "3. Se serve, stringi subito su sala, cucina o accoglienza.",
    ].join("\n");
  }

  if (onServiceEnd) {
    return [
      "In questo momento Nora non riesce a usare il motore avanzato, ma ti aiuto dalla chiusura turno.",
      "",
      "1. Parti dal riepilogo finale del servizio.",
      "2. Controlla cosa e rimasto aperto o non chiuso bene.",
      "3. Chiudi prima consegne, anomalie e punti da passare al turno dopo.",
    ].join("\n");
  }

  if (onDirector || onCockpit) {
    return [
      "In questo momento Nora non riesce a usare il motore avanzato, ma ti aiuto dal quadro operativo aperto.",
      "",
      "1. Parti da priorita e pressione del turno.",
      "2. Non leggere tutto insieme: scegli prima il collo di bottiglia piu vivo.",
      "3. Poi scendi solo nel modulo che ti serve davvero.",
    ].join("\n");
  }

  if (onDocs) {
    return [
      "In questo momento Nora non riesce a usare il motore avanzato, ma posso guidarti dal contenuto aperto.",
      "",
      "1. Dimmi il punto preciso che vuoi chiarire.",
      "2. Restiamo sul pezzo del documento gia aperto.",
      "3. Se serve, lo traduco in passaggi pratici per il locale.",
    ].join("\n");
  }

  return [
    "In questo momento Nora non riesce a usare il motore avanzato.",
    "",
    "Restiamo pratici: dimmi il punto operativo da stringere e ti porto avanti senza allargarci.",
  ].join("\n");
}
