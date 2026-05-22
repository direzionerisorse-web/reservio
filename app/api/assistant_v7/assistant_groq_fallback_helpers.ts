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
import { evaluateNoraLaborIntentGuard } from "./assistant_nora_labor_intent_guard";
import { buildNoraOperationalDirectAnswer } from "./assistant_nora_operational_direct_answers";

export function answerWithoutLLM(parsed: ParsedIntent): AssistantReply | null {
  const parsedType = String(parsed?.type || "").trim().toLowerCase();

  if (parsedType === "open_section" && parsed.targetSection) {
    const target = String(parsed.targetSection || "").trim();
    const labels: Record<string, string> = {
      ai_analytics: "AI Analytics",
      analytics: "Analytics",
      areas: "Gestisci Aree",
      calendar: "Calendario",
      checkin: "Check-in",
      cockpit_live: "Centro di Controllo",
      customers: "Clienti",
      dashboard: "Dashboard",
      director: "Direttore",
      docs: "Manuale",
      events: "Eventi e Preventivi",
      haccp: "HACCP",
      menu: "Menu",
      menu_items: "Archivio piatti",
      new_reservation: "Nuova prenotazione",
      ops_briefing: "Briefing",
      ops_debrief: "Debrief",
      ops_audio: "Audio AI",
      reorders: "Riordini",
      reservations: "Prenotazioni di oggi",
      service_end: "Fine servizio",
      service_orders: "Ordini di servizio",
      service_start: "Inizio servizio",
      settings: "Impostazioni",
      staff: "Staff",
      staff_hub: "Staff Hub",
      staff_schedule: "Turni e Presenze",
      tables: "Gestione tavoli",
    };

    return buildReply(
      `Ti porto su ${labels[target] || "la schermata richiesta"}.`,
      { type: "navigate", target },
      {
        intent: parsed,
        fallbackReason: "deterministic_section_navigation",
      },
    );
  }

  if (parsedType === "help") {
    return buildReply(
      buildNoraCapabilitiesSelfPresentationAnswer(),
      { type: "none" },
      {
        intent: parsed,
        fallbackReason: "nora_capabilities_self_presentation",
      },
    );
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

function hasOperationalQuestionReferent(text: string): boolean {
  const operationalObjects = [
    "tavolo",
    "prenotazione",
    "cliente",
    "reparto",
    "sala",
    "cucina",
    "bar",
    "banco",
    "turno",
    "servizio",
    "evento",
    "ordine",
    "riordino",
    "menu",
    "piatto",
    "fornitore",
    "staff",
    "squadra",
    "situazione",
    "problema",
    "caso",
  ];
  const objects = operationalObjects.join("|");

  return [
    new RegExp(`\\b(questo|questa|questi|queste|quello|quella|quei|quelle)\\s+(${objects})\\b`),
    new RegExp(`\\b(il|lo|la|l|un|una)\\s+(${objects})\\b`),
    new RegExp(`\\b(con|su|per|di|del|della|nel|nella)\\s+(questo|questa|quel|quello|quella|il|lo|la|un|una)\\s+(${objects})\\b`),
    /\bqui\s+con\b/,
    /\badesso\s+con\b/,
    /\bora\s+con\b/,
  ].some((pattern) => pattern.test(text));
}

export function isNoraCapabilitiesQuestion(input: string): boolean {
  const text = normalizeFallbackText(input || "");

  if (!text) return false;
  if (hasOperationalQuestionReferent(text)) return false;

  return [
    /^(dimmi|spiegami)\s+(tu\s+)?cosa\s+fai(\s+tu|\s+nora)?$/,
    /^(tu\s+)?cosa\s+fai(\s+tu|\s+nora)?$/,
    /^(che\s+fai|tu\s+che\s+fai)$/,
    /\bcosa\s+fai\s+per\s+(il\s+)?(locale|ristorante)\b/,
    /\bcosa\s+sai\s+fare\b/,
    /\bche\s+cosa\s+sai\s+fare\b/,
    /\bcosa\s+puoi\s+fare\b/,
    /\bche\s+cosa\s+puoi\s+fare\b/,
    /\bdimmi\s+cosa\s+puoi\s+fare\b/,
    /\bspiegami\s+cosa\s+puoi\s+fare\b/,
    /\bcome\s+puoi\s+aiutarmi\b/,
    /\bcome\s+mi\s+puoi\s+aiutare\b/,
    /\bin\s+cosa\s+mi\s+puoi\s+aiutare\b/,
    /\bin\s+cosa\s+puoi\s+aiutarmi\b/,
    /\bin\s+cosa\s+mi\s+aiuti\b/,
    /\bdimmi\s+come\s+mi\s+aiuti\b/,
    /\bdimmi\s+in\s+cosa\s+mi\s+aiuti\b/,
    /\bcome\s+mi\s+aiuti\b/,
    /\ba\s+cosa\s+(mi\s+)?servi\b/,
    /\ba\s+che\s+(mi\s+)?servi\b/,
    /\bfammi\s+un\s+elenco\s+di\s+(tutto\s+)?quello\s+che\s+puoi\s+fare\b/,
    /\bfammi\s+un\s+elenco\s+di\s+come\s+puoi\s+aiutarmi\b/,
    /\belenco\s+di\s+cosa\s+puoi\s+fare\b/,
    /\belenco\s+delle\s+tue\s+funzioni\b/,
    /\bquali\s+funzioni\s+hai\b/,
    /\bche\s+funzioni\s+hai\b/,
    /\bcosa\s+posso\s+chiederti\b/,
    /\bcome\s+funzioni\b/,
    /\bcosa\s+puoi\s+fare\s+per\s+(il\s+)?(locale|ristorante)\b/,
  ].some((pattern) => pattern.test(text));
}

export function isRepeatedNoraCapabilitiesQuestion(args: {
  userMessage: string;
  previousUserMessage: string;
}): boolean {
  const current = normalizeFallbackText(args.userMessage || "");
  const previous = normalizeFallbackText(args.previousUserMessage || "");

  if (!current || !previous) return false;
  if (!isNoraCapabilitiesQuestion(previous)) return false;

  return hasAny(current, [
    "elenco",
    "lista",
    "dettaglio",
    "dettagliato",
    "dettagliata",
    "tutto",
    "come puoi",
    "cosa puoi",
    "cosa sai",
    "cosa fai",
    "che fai",
    "a cosa servi",
    "a che servi",
    "in cosa mi aiuti",
    "come funzioni",
    "funzioni",
    "aiutarmi",
    "mi puoi aiutare",
  ]);
}

export function shouldAnswerNoraCapabilitiesQuestion(args: {
  userMessage: string;
  previousUserMessage?: string | null;
}): boolean {
  return (
    isNoraCapabilitiesQuestion(args.userMessage) ||
    isRepeatedNoraCapabilitiesQuestion({
      userMessage: args.userMessage,
      previousUserMessage: args.previousUserMessage || "",
    })
  );
}

export function buildNoraCapabilitiesSelfPresentationAnswer(): string {
  return [
    "Posso aiutarti dove serve lavoro vero: prenotazioni, sala, menu, staff, HACCP, eventi e direzione del servizio.",
    "",
    "1. Prenotazioni e clienti",
    "Creo, modifico e controllo prenotazioni, cerco doppioni, anomalie, clienti ricorrenti e preparo messaggi WhatsApp o email.",
    "",
    "2. Sala e tavoli",
    "Ti aiuto a leggere la situazione del servizio, tavoli occupati, check-in, criticità, assegnazioni e priorità operative.",
    "",
    "3. Menu, ricette e food cost",
    "Ti aiuto a creare menu semplici, calcolare food cost, margini, prezzi consigliati e piatti più convenienti da vendere.",
    "",
    "4. Cucina e produzione",
    "Ti aiuto con preparazioni, grammature, rese, scarti, prep list e organizzazione della linea.",
    "",
    "5. Riordini e materie prime",
    "Ti aiuto a collegare ingredienti, ricette e riordini, evidenziando cosa manca o cosa pesa troppo sui costi.",
    "",
    "6. Eventi e banqueting",
    "Ti aiuto a costruire menu evento, preventivi, schede operative e riepiloghi per cucina e sala.",
    "",
    "7. Personale e turni",
    "Ti aiuto a ragionare su copertura, reparti, briefing, debrief e carichi di lavoro.",
    "",
    "8. HACCP e controlli",
    "Ti aiuto a controllare aperture, chiusure, temperature, mancanze e azioni correttive.",
    "",
    "9. Comunicazioni clienti",
    "Ti preparo messaggi chiari per conferme, modifiche, annulli, eventi, richiami e promozioni.",
    "",
    "10. Direzione operativa",
    "Ti aiuto a leggere criticità, margini, priorità del giorno e prossime azioni da fare.",
    "",
    "Da quale area vuoi partire adesso?",
  ].join("\n");
}

type RecentFallbackAdviceContext = {
  topic: string;
  kind: "hospitality" | "general";
  createdAt: number;
};

type RecentCustomerComplaintContext = {
  createdAt: number;
};

let recentFallbackAdviceContext: RecentFallbackAdviceContext | null = null;
let recentCustomerComplaintContext: RecentCustomerComplaintContext | null = null;

function rememberFallbackAdviceContext(context: Omit<RecentFallbackAdviceContext, "createdAt">) {
  recentFallbackAdviceContext = {
    ...context,
    createdAt: Date.now(),
  };
}

function readRecentFallbackAdviceContext(): RecentFallbackAdviceContext | null {
  if (!recentFallbackAdviceContext) return null;

  const maxAgeMs = 20 * 60 * 1000;
  if (Date.now() - recentFallbackAdviceContext.createdAt > maxAgeMs) {
    recentFallbackAdviceContext = null;
    return null;
  }

  return recentFallbackAdviceContext;
}


function rememberCustomerComplaintContext(): void {
  recentCustomerComplaintContext = {
    createdAt: Date.now(),
  };
}

function readRecentCustomerComplaintContext(): RecentCustomerComplaintContext | null {
  if (!recentCustomerComplaintContext) return null;

  const maxAgeMs = 20 * 60 * 1000;
  if (Date.now() - recentCustomerComplaintContext.createdAt > maxAgeMs) {
    recentCustomerComplaintContext = null;
    return null;
  }

  return recentCustomerComplaintContext;
}

type CustomerComplaintTransform =
  | "shorter"
  | "whatsapp"
  | "elegant"
  | "staff";

function detectCustomerComplaintRequest(message: string): boolean {
  const text = normalizeFallbackText(message || "");
  if (!text) return false;

  const hasComplaint =
    hasAny(text, [
      "cliente",
      "ospite",
      "reclamo",
      "lamenta",
      "lamentato",
      "si lamenta",
      "arrabbiato",
      "deluso",
      "insoddisfatto",
      "aspettato troppo",
      "attesa troppo",
      "atteso troppo",
    ]);

  const wantsReply = hasAny(text, [
    "preparami",
    "prepara",
    "risposta",
    "messaggio",
    "whatsapp",
    "come rispondo",
    "cosa gli dico",
    "cosa dico",
    "dammi",
  ]);

  return hasComplaint && wantsReply;
}

function detectCustomerComplaintContinuationIntent(args: {
  userMessage: string;
  previousUserMessage: string;
}): CustomerComplaintTransform | null {
  const current = normalizeFallbackText(args.userMessage || "");
  const previous = normalizeFallbackText(args.previousUserMessage || "");

  if (!current) return null;

  const recentComplaint = readRecentCustomerComplaintContext();

  const previousWasComplaint =
    !!previous &&
    (
      detectCustomerComplaintRequest(previous) ||
      (
        hasAny(previous, [
          "cliente",
          "ospite",
          "reclamo",
          "lamenta",
          "lamentato",
          "si lamenta",
          "aspettato troppo",
          "attesa troppo",
          "atteso troppo",
          "arrabbiato",
          "deluso",
          "insoddisfatto",
        ]) &&
        hasAny(previous, [
          "attesa",
          "aspettato",
          "risposta",
          "whatsapp",
          "scuse",
          "servizio",
        ])
      )
    );

  if (!recentComplaint && !previousWasComplaint) {
    return null;
  }

  if (
    hasAny(current, [
      "piu corta",
      "piu corto",
      "piu breve",
      "più corta",
      "più corto",
      "breve",
      "brevissima",
      "corta",
      "30 secondi",
      "20 secondi",
    ])
  ) {
    return "shorter";
  }

  if (
    hasAny(current, [
      "whatsapp",
      "mandamela",
      "mandamelo",
      "mandala",
      "mandalo",
      "mandamela in whatsapp",
      "mandamelo in whatsapp",
    ])
  ) {
    return "whatsapp";
  }

  if (
    hasAny(current, [
      "piu elegante",
      "piu formale",
      "più elegante",
      "più formale",
      "elegante",
      "formale",
    ])
  ) {
    return "elegant";
  }

  if (
    hasAny(current, [
      "per i ragazzi",
      "per lo staff",
      "per la sala",
      "spiegala allo staff",
      "spiegalo allo staff",
      "versione staff",
    ])
  ) {
    return "staff";
  }

  return null;
}

function buildCustomerComplaintContinuationAnswer(
  transform: CustomerComplaintTransform,
): string {
  rememberCustomerComplaintContext();

  if (transform === "shorter") {
    return [
      "Versione breve:",
      "",
      "\"Mi dispiace per l'attesa. Verifico subito e mi occupo io del resto della serata.\"",
    ].join("\n");
  }

  if (transform === "whatsapp") {
    return [
      "Versione WhatsApp:",
      "",
      "\"Buonasera, siamo dispiaciuti per l'attesa di questa sera. Non è il servizio che vogliamo darvi. Se vuole, saremo felici di averla nuovamente ospite: scriviamo noi per la prossima prenotazione.\"",
    ].join("\n");
  }

  if (transform === "elegant") {
    return [
      "Versione più elegante:",
      "",
      "\"La ringraziamo per la pazienza di questa sera. Siamo dispiaciuti per i tempi di attesa: non rispecchiano lo standard che vogliamo offrire. Sarà nostra cura far sì che la prossima visita sia all'altezza delle sue aspettative.\"",
    ].join("\n");
  }

  return [
    "Per i ragazzi:",
    "",
    "1. Ascolta senza interrompere.",
    "2. Di': \"Mi dispiace, me ne occupo io adesso.\"",
    "3. Porta qualcosa di concreto: acqua, pane o un gesto visibile.",
    "4. Torna dopo 5 minuti: \"Adesso va meglio?\"",
    "5. Non discutere in sala.",
  ].join("\n");
}

function detectFallbackContinuationIntent(message: string) {
  const text = normalizeFallbackText(message);

  const wantsPreparation =
    /\b(ok|si|va bene|procedi|prepara|preparala|preparalo|fallo|falla|fai|crea|trasformala|trasformalo|trasforma|creala|crealo|fammi|scrivila|scrivilo)\b/.test(
      text,
    );

  const wantsPrintableChecklist =
    /\b(checklist|checklista|lista|stampabile|stampa|stampare|reparto|reparti|responsabile|spunta|spunte)\b/.test(
      text,
    ) &&
    /\b(fai|crea|prepara|preparami|fammi|trasforma|trasformala|stampabile|stampa|stampare)\b/.test(
      text,
    );

  const wantsSources =
    /\b(ricerca fonti|fonti|fonte|cerca fonti|cerca online|verifica online|web|online|internet|benchmark|trend)\b/.test(
      text,
    );

  return {
    wantsPreparation,
    wantsPrintableChecklist,
    wantsSources,
  };
}

function detectLaborCostPreparationIntent(args: {
  userMessage: string;
  previousUserMessage: string;
}): boolean {
  const current = args.userMessage;
  const previous = args.previousUserMessage;
  const laborGuard = evaluateNoraLaborIntentGuard({
    userMessage: current,
    previousUserMessage: previous,
  });

  if (!laborGuard.shouldUseLaborLane) return false;

  const asksToPrepare =
    /\b(ok|si|sì|va bene|procedi|prepara|preparalo|preparala|fallo|falla|costruisci|imposta)\b/i.test(
      current,
    );
  const previousWasLabor =
    /\b(assunzioni|assunzione|assumere|contratto|ccnl|costo lavoro|costo azienda|netto|lordo|paga|contributi|cedolino|busta paga|livello|13a|14a|prova|chef de rang|cameriere|cuoco|commis)\b/i.test(
      previous,
    );

  return asksToPrepare && previousWasLabor;
}

function detectHospitalityChecklistPreparationIntent(args: {
  userMessage: string;
  previousUserMessage: string;
}): boolean {
  const current = normalizeFallbackText(args.userMessage);
  const previous = normalizeFallbackText(args.previousUserMessage);

  if (!current || !previous) return false;

  const asksToPrepare =
    /\b(ok|si|va bene|procedi|prepara|preparala|preparalo|fallo|falla|trasformala|trasformalo|creala|crealo|fammi|scrivila|scrivilo)\b/i.test(
      current,
    );

  const previousWasHospitalityAdvice =
    /\b(accoglienza|cliente|clienti|ospitalita|hospitality|sala|servizio|staff|cameriere|checklist|guida|procedura)\b/i.test(
      previous,
    );

  const previousOfferedChecklist =
    /\b(checklist|mini guida|procedura|standard|regola semplice|sala e accoglienza)\b/i.test(
      previous,
    );

  return asksToPrepare && previousWasHospitalityAdvice && previousOfferedChecklist;
}

function buildHospitalityChecklistPreparationAnswer(args: {
  previousUserMessage: string;
}) {
  rememberFallbackAdviceContext({
    kind: "hospitality",
    topic: "accoglienza clienti",
  });

  const previous = normalizeFallbackText(args.previousUserMessage);

  if (previous.includes("accoglienza")) {
    return [
      "La preparo come checklist breve da usare con lo staff prima del servizio.",
      "",
      "Checklist accoglienza clienti",
      "",
      "Obiettivo",
      "Ogni cliente deve sentirsi riconosciuto, seguito e mai lasciato sospeso.",
      "",
      "1. Prima dell’arrivo",
      "□ Controllare prenotazioni, nome cliente, orario, pax e area.",
      "□ Segnare feste, bambini, clienti abituali o richieste particolari.",
      "□ Se utile, inviare un WhatsApp chiaro con orario, area e indicazioni pratiche.",
      "",
      "Frase utile:",
      "“Ti aspettiamo questa sera, abbiamo segnato la tua prenotazione. Per qualsiasi esigenza scrivici pure qui.”",
      "",
      "2. Ingresso",
      "□ Salutare entro pochi secondi dall’arrivo.",
      "□ Usare il nome del cliente quando disponibile.",
      "□ Confermare con sicurezza prenotazione e area.",
      "□ Non lasciare mai il cliente fermo senza una frase di presa in carico.",
      "",
      "Frase utile:",
      "“Buonasera Marco, ben arrivati. Vi accompagno subito al tavolo.”",
      "",
      "3. Se il tavolo non è pronto",
      "□ Avvisare prima che il cliente lo chieda.",
      "□ Dare un tempo realistico.",
      "□ Offrire una micro-attenzione se l’attesa supera pochi minuti.",
      "□ Aggiornare il cliente, anche se non ci sono novità.",
      "",
      "Frase utile:",
      "“Vi faccio accomodare un attimo qui, mi occupo io del tavolo e vi tengo aggiornati.”",
      "",
      "4. Arrivo al tavolo",
      "□ Far accomodare con calma, senza fretta disordinata.",
      "□ Controllare sedie, bambini, passeggini, esigenze particolari.",
      "□ Fare un primo passaggio entro pochi minuti.",
      "□ Spiegare con semplicità come parte il servizio.",
      "",
      "Frase utile:",
      "“Vi lascio sistemare, torno subito per raccontarvi le proposte di oggi.”",
      "",
      "5. Durante il servizio",
      "□ Guardare i tavoli, non solo aspettare che chiamino.",
      "□ Intercettare attese, dubbi o disagio.",
      "□ Non discutere mai problemi interni davanti ai clienti.",
      "□ Se nasce un problema, chiamare subito un responsabile.",
      "",
      "Frase utile:",
      "“Controllo subito e torno da voi con una soluzione.”",
      "",
      "6. Uscita e dopo visita",
      "□ Salutare sempre, anche se il cliente è già alla porta.",
      "□ Ringraziare in modo naturale.",
      "□ Per feste o clienti importanti, inviare un messaggio il giorno dopo.",
      "",
      "Frase utile:",
      "“Grazie per essere stati con noi, ci ha fatto piacere avervi qui.”",
      "",
      "Regola staff",
      "Ogni tavolo deve ricevere almeno tre attenzioni: saluto chiaro, controllo durante il servizio, chiusura gentile.",
      "",
      "Se vuoi, il prossimo passaggio lo farei in versione ancora più operativa: checklist stampabile per reparto con responsabile, orario e spunta.",
    ].join("\n");
  }

  return [
    "La preparo come checklist operativa breve.",
    "",
    "Checklist servizio cliente",
    "",
    "1. Prima del servizio",
    "□ Controllare prenotazioni, richieste particolari e tavoli delicati.",
    "□ Allineare lo staff su tono, priorità e punti critici.",
    "",
    "2. Durante il servizio",
    "□ Salutare e prendere in carico il cliente rapidamente.",
    "□ Dare informazioni chiare.",
    "□ Intervenire prima che un’attesa diventi reclamo.",
    "",
    "3. Problemi",
    "□ Ascoltare senza interrompere.",
    "□ Verificare subito.",
    "□ Proporre una soluzione concreta.",
    "",
    "4. Fine esperienza",
    "□ Ringraziare.",
    "□ Controllare se il cliente è uscito soddisfatto.",
    "□ Segnare eventuali preferenze o criticità utili per la prossima volta.",
  ].join("\n");
}

function buildPrintableHospitalityChecklistAnswer(args: {
  topic: string;
}) {
  const topic = args.topic || "accoglienza clienti";

  if (topic.includes("accoglienza")) {
    return [
      "La preparo in formato stampabile, pensata per essere usata prima del servizio con responsabile, orario e spunte.",
      "",
      "CHECKLIST STAMPABILE - ACCOGLIENZA CLIENTI",
      "",
      "Data: ____________________",
      "Servizio: □ Pranzo  □ Cena  □ Evento  □ Altro: ____________________",
      "Responsabile accoglienza: ____________________",
      "Responsabile sala: ____________________",
      "",
      "OBIETTIVO DEL SERVIZIO",
      "Ogni cliente deve essere accolto, seguito e salutato con attenzione chiara e riconoscibile.",
      "",
      "1. PRIMA DELL’ARRIVO",
      "□ Prenotazioni controllate",
      "□ Nomi clienti importanti segnati",
      "□ Pax, orari e aree verificati",
      "□ Feste, bambini o richieste particolari evidenziate",
      "□ Tavoli delicati comunicati allo staff",
      "□ Eventuale messaggio WhatsApp inviato",
      "",
      "Note:",
      "____________________________________________________________",
      "____________________________________________________________",
      "",
      "2. INGRESSO CLIENTI",
      "□ Cliente salutato entro pochi secondi",
      "□ Nome usato quando disponibile",
      "□ Prenotazione confermata con sicurezza",
      "□ Cliente accompagnato o preso in carico senza lasciarlo fermo",
      "□ Eventuali attese spiegate prima che il cliente chieda",
      "",
      "Frase guida:",
      "“Buonasera, ben arrivati. Vi accompagno subito / vi seguo io tra un attimo.”",
      "",
      "Note:",
      "____________________________________________________________",
      "____________________________________________________________",
      "",
      "3. ATTESA O TAVOLO NON PRONTO",
      "□ Tempo di attesa comunicato in modo realistico",
      "□ Cliente aggiornato almeno ogni pochi minuti",
      "□ Micro-attenzione valutata se l’attesa cresce",
      "□ Responsabile avvisato se il cliente mostra disagio",
      "",
      "Frase guida:",
      "“Vi tengo aggiornati io, così non restate in sospeso.”",
      "",
      "Note:",
      "____________________________________________________________",
      "____________________________________________________________",
      "",
      "4. ARRIVO AL TAVOLO",
      "□ Tavolo controllato prima dell’accompagnamento",
      "□ Sedie, bambini, passeggini o esigenze particolari gestiti",
      "□ Primo passaggio cameriere entro pochi minuti",
      "□ Proposte del giorno raccontate con tono chiaro",
      "",
      "Frase guida:",
      "“Vi lascio sistemare, torno subito per raccontarvi le proposte di oggi.”",
      "",
      "Note:",
      "____________________________________________________________",
      "____________________________________________________________",
      "",
      "5. DURANTE IL SERVIZIO",
      "□ Tavoli osservati senza aspettare sempre la chiamata",
      "□ Attese o dubbi intercettati in anticipo",
      "□ Problemi gestiti fuori dalla vista degli altri clienti",
      "□ Responsabile chiamato quando serve",
      "□ Almeno un controllo gentile fatto sui tavoli più importanti",
      "",
      "Frase guida:",
      "“Controllo subito e torno da voi con una soluzione.”",
      "",
      "Note:",
      "____________________________________________________________",
      "____________________________________________________________",
      "",
      "6. USCITA E DOPO VISITA",
      "□ Cliente salutato e ringraziato",
      "□ Eventuali problemi chiusi prima dell’uscita",
      "□ Preferenze o criticità segnate per la prossima volta",
      "□ Messaggio post-visita previsto per feste o clienti importanti",
      "",
      "Frase guida:",
      "“Grazie per essere stati con noi, ci ha fatto piacere avervi qui.”",
      "",
      "Note:",
      "____________________________________________________________",
      "____________________________________________________________",
      "",
      "CONTROLLO FINALE RESPONSABILE",
      "□ Saluto iniziale presidiato",
      "□ Attese gestite",
      "□ Tavoli delicati seguiti",
      "□ Problemi annotati",
      "□ Staff allineato per il prossimo servizio",
      "",
      "Firma responsabile:",
      "____________________________",
      "",
      "Regola del servizio:",
      "Ogni tavolo deve ricevere almeno tre attenzioni: saluto chiaro, controllo durante il servizio e chiusura gentile.",
    ].join("\n");
  }

  return [
    "La preparo in formato stampabile.",
    "",
    `CHECKLIST STAMPABILE - ${topic.toUpperCase()}`,
    "",
    "Data: ____________________",
    "Servizio: □ Pranzo  □ Cena  □ Evento  □ Altro: ____________________",
    "Responsabile: ____________________",
    "",
    "1. PRIMA DEL SERVIZIO",
    "□ Punto operativo controllato",
    "□ Staff allineato",
    "□ Priorità comunicate",
    "□ Criticità segnate",
    "",
    "Note:",
    "____________________________________________________________",
    "____________________________________________________________",
    "",
    "2. DURANTE IL SERVIZIO",
    "□ Situazione monitorata",
    "□ Problemi intercettati",
    "□ Responsabile avvisato se necessario",
    "□ Azioni correttive segnate",
    "",
    "Note:",
    "____________________________________________________________",
    "____________________________________________________________",
    "",
    "3. FINE SERVIZIO",
    "□ Controllo finale completato",
    "□ Criticità annotate",
    "□ Consegne preparate",
    "□ Punto pronto per il turno successivo",
    "",
    "Firma responsabile:",
    "____________________________",
  ].join("\n");
}

function buildHospitalitySourcesFallbackAnswer(args: {
  topic: string;
}) {
  const topic = args.topic || "accoglienza clienti";

  return [
    `Per ${topic} partirei da una ricerca ordinata, non da link buttati lì:  fonti solide e poi regole utili per il locale.`,
    "",
    "1. Standard di ospitalità",
    "Fonti su guest experience, accoglienza, customer care e gestione del primo contatto.",
    "",
    "2. Ristorazione e sala",
    "Materiali pratici su servizio, attesa, presa in carico del cliente, gestione reclami e tono del personale.",
    "",
    "3. Hotel e hospitality premium",
    "Qui spesso si trovano spunti utili anche per il ristorante: saluto col nome, gestione attesa, cura dei dettagli e follow-up.",
    "",
    "4. Recensioni e fidelizzazione",
    "Fonti su come l’accoglienza influenza ritorno cliente, passaparola e recensioni.",
    "",
    "Cosa esporterei poi nel sistema:",
    "- elenco fonti",
    "- sintesi delle idee utili",
    "- regole operative per lo staff",
    "- checklist accoglienza",
    "- messaggi WhatsApp pronti",
    "",
    "Quando la ricerca esterna è disponibile, questa richiesta va trattata come verifica sul tema appena trattato. In ogni caso, i dati veri del locale restano WePAX prima del web.",
  ].join("\n");
}

function detectRegulatedSourceFallbackIntent(args: {
  userMessage: string;
  previousUserMessage: string;
}) {
  const text = normalizeFallbackText(
    `${args.previousUserMessage || ""} ${args.userMessage || ""}`,
  );
  const current = normalizeFallbackText(args.userMessage || "");
  const wantsSources = hasAny(current || text, [
    "ricerca fonti",
    "fonti",
    "fonte",
    "cerca online",
    "verifica online",
    "web",
    "online",
  ]);
  const topic =
    hasAny(text, ["allergeni", "allergene", "intolleranze", "intolleranza", "glutine", "celiaco", "celiaca"])
      ? "allergeni e intolleranze"
      : hasAny(text, ["haccp", "tracciabilita", "lotti", "scadenze", "temperature"])
        ? "HACCP e sicurezza alimentare"
        : hasAny(text, ["privacy", "gdpr", "consenso", "dati clienti"])
          ? "privacy e dati clienti"
          : hasAny(text, ["ccnl", "assunzione", "contratto", "busta paga", "ferie", "malattia"])
            ? "lavoro e CCNL"
            : "";

  return {
    detected: wantsSources && !!topic,
    topic,
  };
}

function buildRegulatedSourceFallbackAnswer(args: { topic: string }) {
  return [
    `Sì. Per ${args.topic} farei una ricerca fonti, ma la terrei separata dalla procedura del locale.`,
    "",
    "Io partirei così:",
    "",
    "1. Fonti ufficiali",
    "Prima cercherei fonti istituzionali o documenti ufficiali aggiornati. Sono quelle da usare per capire obblighi, limiti e responsabilità.",
    "",
    "2. Procedura del locale",
    "Poi confronterei quelle fonti con quello che avete già in WePAX: manuale, schede, registri, responsabili e abitudini operative vere.",
    "",
    "3. Cosa può dire Nora",
    "Se la fonte è presente e leggibile, posso aiutarti a riassumerla e trasformarla in istruzioni pratiche.",
    "Se manca o non basta, non do via libera: preparo cosa controllare e chi deve confermare.",
    "",
    "4. Output utile",
    "Ti preparerei: elenco fonti, sintesi pratica, rischi da evitare, evidenze da tenere pronte e checklist per lo staff.",
    "",
    "Per me la prima mossa è questa: separare cosa è fonte ufficiale, cosa è procedura vostra e cosa è solo consiglio operativo.",
  ].join("\n");
}

function detectHospitalityKnowledgeIntent(args: {
  userMessage: string;
  previousUserMessage: string;
}) {
  const currentText = normalizeFallbackText(args.userMessage || "");
  const text = normalizeFallbackText(
    `${args.previousUserMessage || ""} ${args.userMessage || ""}`,
  );

  if (!text) {
    return {
      detected: false,
      wantsWeb: false,
      topic: "",
      currentTopic: "",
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
    "moderne",
    "moderni",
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
    "strategie",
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
    "mi dai",
    "dammi",
    "vorrei",
    "voglio",
    "hai regole",
    "regole",
    "suggerisc",
    "suggerimenti",
    "consigli",
    "consiglio",
    "consigliami",
    "idee",
    "come posso",
    "come faccio",
    "cosa posso",
    "cosa devo",
    "fammi",
    "preparami",
    "spiegami",
  ]);

  const currentAsksAdvice = hasAny(currentText, [
    "mi aiuti",
    "aiutami",
    "mi dai",
    "dammi",
    "vorrei",
    "voglio",
    "suggerimenti",
    "consigli",
    "consiglio",
    "consigliami",
    "idee",
    "come posso",
    "come faccio",
    "cosa posso",
    "cosa devo",
    "fammi",
    "preparami",
    "spiegami",
  ]);

  const currentHospitality = hasAny(currentText, [
    "bon ton",
    "galateo",
    "ospitalita",
    "hospitality",
    "accoglienza",
    "sala",
    "servizio",
    "cliente",
    "clienti",
    "reclamo",
    "recensione",
    "recensioni",
    "customer care",
    "esperienza cliente",
    "staff",
    "marketing",
    "fidelizzazione",
  ]);

  const isOnlyContinuation =
    /^(ok|si|va bene|procedi|prepara|preparala|preparalo|fallo|falla|fai|trasformala|trasformalo|trasforma|creala|crealo|fammi|scrivila|scrivilo|piu corta|piu corto|piu breve|breve|corta|mandamela|mandamelo|mandala|mandalo|whatsapp|piu elegante|piu formale|elegante|formale)(\s+\w+){0,4}$/.test(
      currentText,
    );

  const detected =
    !isOnlyContinuation &&
    (hospitality || strategy) &&
    (asksAdvice || wantsWeb || (currentAsksAdvice && currentHospitality));

  let topic = "ospitalità e servizio";
  let currentTopic = "";

  if (hasAny(text, ["accoglienza"])) {
    topic = "accoglienza clienti";
  } else if (hasAny(text, ["bon ton", "galateo"])) {
    topic = "bon ton e accoglienza";
  } else if (hasAny(text, ["reclamo", "cliente arrabbiato", "cliente nervoso"])) {
    topic = "gestione dei clienti delicati";
  } else if (hasAny(text, ["recensione", "recensioni", "reputation"])) {
    topic = "recensioni e reputazione";
  } else if (hasAny(text, ["marketing", "offerta", "campagna", "social"])) {
    topic = "marketing e comunicazione cliente";
  } else if (hasAny(text, ["sala", "servizio", "cameriere", "maitre"])) {
    topic = "servizio di sala";
  }

  if (hasAny(currentText, ["accoglienza"])) {
    currentTopic = "accoglienza clienti";
  } else if (hasAny(currentText, ["bon ton", "galateo"])) {
    currentTopic = "bon ton e accoglienza";
  } else if (
    hasAny(currentText, ["reclamo", "cliente arrabbiato", "cliente nervoso"])
  ) {
    currentTopic = "gestione dei clienti delicati";
  } else if (hasAny(currentText, ["recensione", "recensioni", "reputation"])) {
    currentTopic = "recensioni e reputazione";
  } else if (hasAny(currentText, ["marketing", "offerta", "campagna", "social"])) {
    currentTopic = "marketing e comunicazione cliente";
  } else if (
    hasAny(currentText, ["sala", "servizio", "cameriere", "maitre"])
  ) {
    currentTopic = "servizio di sala";
  }

  return {
    detected,
    wantsWeb,
    topic,
    currentTopic,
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
    "mi dai",
    "dammi",
    "vorrei",
    "voglio",
    "spiegami",
    "come funziona",
    "come posso",
    "come faccio",
    "cosa posso",
    "cosa devo",
    "che mi dici",
    "cosa mi dici",
    "idee",
    "consigli",
    "consiglio",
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
    "allergeni",
    "allergene",
    "intolleranze",
    "intolleranza",
    "glutine",
    "celiaco",
    "celiaca",
    "privacy",
    "marketing",
    "recensioni",
    "prenotazioni",
    "tavoli",
    "accoglienza",
    "ospitalita",
    "hospitality",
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
  const topic = detected.currentTopic || detected.topic || "ospitalità e servizio";

  rememberFallbackAdviceContext({
    kind: "hospitality",
    topic,
  });

  if (topic === "accoglienza clienti") {
    return [
      detected.wantsWeb
        ? "Faccio una ricerca esterna applicata al locale: il web mi serve come confronto, ma la risposta deve restare pratica per accoglienza e sala."
        : "Io lavorerei sull’accoglienza in 5 momenti, perché il cliente non giudica solo il tavolo: giudica come si sente dal primo contatto all’uscita.",
      "",
      detected.wantsWeb
        ? "Cercherei spunti in quattro aree: hospitality e guest experience, ristorazione e customer care, hotel premium, recensioni e ritorno cliente. Da lì tirerei fuori solo ciò che lo staff può usare davvero."
        : "",
      "",
      "",
      "1. Prima dell’arrivo",
      "Manderei un WhatsApp curato ma semplice: orario, area prenotata, indicazioni utili, eventuale parcheggio e una frase calda tipo: “Ti aspettiamo, abbiamo preparato tutto per la tua serata.”",
      "",
      "2. Ingresso",
      "Quando possibile, saluto col nome: “Buonasera Marco, ben arrivati.” Anche se dura tre secondi, cambia subito la percezione. Il cliente sente che non è un numero.",
      "",
      "3. Attesa",
      "Se il tavolo non è pronto, niente silenzio. Serve una micro-attenzione: “Vi faccio accomodare qui due minuti, vi tengo aggiornati io.” Meglio ancora se lo staff può offrire acqua, un piccolo assaggio o almeno presenza visibile.",
      "",
      "4. Arrivo al tavolo",
      "Il primo passaggio del cameriere deve essere chiaro: “Vi lascio sistemare, torno subito per raccontarvi le proposte di oggi.” Così il tavolo non si sente abbandonato.",
      "",
      "5. Dopo visita",
      "Il giorno dopo, per clienti importanti o feste, puoi mandare un messaggio leggero: “Grazie per essere stati da noi ieri, speriamo sia stata una bella serata.” È una piccola cosa, ma crea ritorno.",
      "",
      "Io partirei da una regola semplice per lo staff: ogni cliente deve ricevere almeno un gesto di riconoscimento, una spiegazione chiara e una chiusura gentile.",
      "",
      "Se vuoi, te la trasformo in una checklist breve per sala e accoglienza.",
    ].join("\n");
  }

  if (topic === "gestione dei clienti delicati") {
    return [
      "Qui la cosa importante è non discutere: bisogna recuperare il cliente e proteggere la sala.",
      "",
      "Io userei questa sequenza:",
      "",
      "1. Ascolto breve",
      "Lascia finire il cliente senza interrompere. Il tono deve dire: ti sto prendendo sul serio.",
      "",
      "2. Frase ponte",
      "“Capisco, verifico subito e troviamo una soluzione.” È meglio di spiegare troppo presto.",
      "",
      "3. Soluzione concreta",
      "Sposta tavolo, correggi piatto, richiama il responsabile o proponi un gesto reale. Piccolo, ma concreto.",
      "",
      "4. Controllo finale",
      "Dopo qualche minuto qualcuno deve tornare: “Va meglio adesso?” Qui spesso salvi la serata.",
      "",
      "5. Allineamento staff",
      "Mai commenti in sala. Si parla fuori vista e si rientra tutti con la stessa linea.",
      "",
      "Se vuoi, ti preparo anche 10 frasi pronte per reclami, ritardi, piatti contestati e clienti nervosi.",
    ].join("\n");
  }

  if (topic === "recensioni e reputazione") {
    return [      "Le recensioni non vanno gestite solo quando arrivano: vanno preparate durante il servizio.",
      "Sì. Le recensioni non vanno gestite solo quando arrivano: vanno preparate durante il servizio.",
      "",
      "Io lavorerei così:",
      "",
      "1. Prima si previene",
      "I clienti scontenti vanno intercettati in sala, non dopo su Google.",
      "",
      "2. Si chiede feedback al momento giusto",
      "Non a tutti in modo freddo. Meglio ai tavoli che hanno vissuto una buona esperienza o una situazione recuperata bene.",
      "",
      "3. Risposte brevi e professionali",
      "Alle recensioni negative: niente difesa lunga, niente tono piccato. Ringraziamento, presa in carico, invito al contatto diretto.",
      "",
      "4. Memoria dei casi",
      "Se un problema si ripete, non è una recensione: è un segnale operativo.",
      "",
      "5. Valorizzare i complimenti",
      "Quando un cliente nomina un cameriere, una serata o un piatto, quello diventa materiale utile per staff e comunicazione.",
      "",
      "Se vuoi, ti preparo un modello di risposta per recensioni negative, neutre e positive.",
    ].join("\n");
  }

  if (topic === "marketing e comunicazione cliente") {
    return [
      "Sì. Io partirei da una comunicazione meno rumorosa e più utile: il cliente deve sentire che il locale gli sta parlando, non che sta ricevendo pubblicità.",
      "",
      "Idee pratiche:",
      "",
      "1. Messaggi legati ai momenti reali",
      "Compleanno, ritorno dopo una festa, prenotazione importante, evento speciale o cliente abituale.",
      "",
      "2. Offerte più eleganti",
      "Meglio “abbiamo pensato a una serata per…” che “sconto del 10%”. Il prezzo non deve essere sempre il protagonista.",
      "",
      "3. WhatsApp con una sola azione",
      "Un messaggio deve avere un obiettivo: confermare, invitare, ringraziare o far prenotare.",
      "",
      "4. Segmenti semplici",
      "Famiglie, coppie, feste, aziende, clienti abituali. Pochi gruppi, ma chiari.",
      "",
      "5. Ritorno dopo visita",
      "Un ringraziamento ben scritto vale più di una campagna fredda.",
      "",
      "Se vuoi, ti preparo 5 messaggi WhatsApp premium già pronti per clienti, feste e ritorno prenotazione.",
    ].join("\n");
  }

  return [
    detected.wantsWeb
      ? `Su ${topic} partirei da fonti solide come confronto, ma la risposta deve restare applicabile al locale.`
      : `Su ${topic} ho una linea chiara. Te la do operativa, senza passare dal manuale.`,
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
    detected.wantsWeb
      ? "Il web lo uso come confronto, ma parto già da quello che so applicare al locale."
      : "Partiamo dal concreto.",
    "",
    "Io la imposterei così:",
    "",
    "1. Obiettivo",
    "Prima capiamo cosa vuoi migliorare davvero: esperienza cliente, tempi, vendita, ordine interno, staff o reputazione.",
    "",
    "2. Azioni semplici",
    "Meglio poche regole chiare che una guida lunga. Ogni idea deve diventare un gesto osservabile durante il servizio.",
    "",
    "3. Staff",
    "La cosa va tradotta in frasi, ruoli e momenti precisi: chi fa cosa, quando lo fa e come lo comunica al cliente.",
    "",
    "4. Controllo",
    "Dopo qualche giorno va verificato se ha funzionato: meno reclami, più ritorni, sala più ordinata, clienti più seguiti.",
    "",
    "Dimmi il punto che vuoi migliorare e te lo trasformo in una procedura breve, un messaggio cliente o una checklist staff.",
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
      : "Per chiuderla mi manca il dato operativo: ruolo e ore settimanali, se non li hai già scritti.";

  return [
    "Ok, te la preparo davvero. Non ti do un numero finto: ti metto in mano la scheda che serve per arrivare al costo azienda.",
    "",
    "Dati già presi:",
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

type MenuEngineeringScope =
  | "pizzeria"
  | "cucina"
  | "bar"
  | "cocktail_bar"
  | "banqueting"
  | "generic";

function inferMenuEngineeringScope(message: string): MenuEngineeringScope {
  const text = normalizeFallbackText(message || "");

  if (
    hasAny(text, [
      "pizzeria",
      "pizza",
      "pizze",
      "impasto",
      "margherita",
      "marinara",
      "forno",
    ])
  ) {
    return "pizzeria";
  }

  if (
    hasAny(text, [
      "cucina",
      "antipasti",
      "antipasto",
      "primi",
      "primo",
      "secondi",
      "secondo",
      "contorni",
      "piatto",
      "piatti",
      "degustazione",
    ])
  ) {
    return "cucina";
  }

  if (
    hasAny(text, [
      "cocktail bar",
      "cocktail",
      "drink",
      "miscelazione",
      "aperitivo",
      "aperitivi",
    ])
  ) {
    return "cocktail_bar";
  }

  if (
    hasAny(text, [
      "banqueting",
      "evento",
      "eventi",
      "festa",
      "feste",
      "buffet",
      "ricevimento",
    ])
  ) {
    return "banqueting";
  }

  if (
    hasAny(text, [
      "bar",
      "banco",
      "caffetteria",
      "colazione",
      "panini",
      "toast",
      "tramezzini",
    ])
  ) {
    return "bar";
  }

  return "generic";
}

function detectMenuEngineeringFoodCostIntent(message: string): boolean {
  const text = normalizeFallbackText(message || "");

  if (!text) return false;

  const scope = inferMenuEngineeringScope(text);

  const hasMenu = hasAny(text, [
    "menu",
    "carta",
    "proposta menu",
    "menu semplice",
    "menu semplici",
    "menu engineering",
    "degustazione",
    "linea",
    "proposta",
  ]);

  const hasFoodCost = hasAny(text, [
    "food cost",
    "margine",
    "margini",
    "costo basso",
    "costi bassi",
    "basso food cost",
    "costo piatto",
    "prezzo consigliato",
    "conveniente",
    "convenienti",
    "economico",
    "economici",
  ]);

  const asksConstruction = hasAny(text, [
    "creami",
    "fammi",
    "dammi",
    "creare",
    "crea",
    "costruire",
    "costruisci",
    "fare",
    "fai",
    "preparare",
    "prepara",
    "prepari",
    "preparami",
    "prepararmi",
    "impostare",
    "imposta",
    "imposti",
    "lavorare",
    "semplice",
    "semplici",
    "basso",
    "bassi",
    "economico",
    "economici",
    "conveniente",
    "convenienti",
  ]);

  const pageContextOverride =
    /\b(sono|sto|mi trovo)\s+in\s+\w+\s+ma\s+(voglio|devo|vorrei|mi serve)\b/.test(
      text,
    ) &&
    (hasMenu || hasFoodCost);

  return (
    pageContextOverride ||
    (hasMenu && hasFoodCost) ||
    (scope !== "generic" && hasMenu && (hasFoodCost || asksConstruction))
  );
}


function detectPrintableMenuFoodCostTableIntent(args: {
  userMessage: string;
  previousUserMessage: string;
}): boolean {
  const current = normalizeFallbackText(args.userMessage || "");
  const previous = normalizeFallbackText(args.previousUserMessage || "");

  if (!current || !previous) return false;

  const asksTable = hasAny(current, [
    "tabella",
    "stampabile",
    "stampa",
    "stampare",
    "scheda",
    "schema",
    "preparamela",
    "preparami la tabella",
    "fammi la tabella",
    "falla stampabile",
    "versione stampabile",
  ]);

  const previousWasMenuFoodCost =
    detectMenuEngineeringFoodCostIntent(previous) ||
    hasAny(previous, ["menu", "pizzeria", "pizza", "food cost", "margine"]);

  return asksTable && previousWasMenuFoodCost;
}

function detectMenuEngineeringContinuationIntent(args: {
  userMessage: string;
  previousUserMessage: string;
}): boolean {
  const current = normalizeFallbackText(args.userMessage || "");
  const previous = normalizeFallbackText(args.previousUserMessage || "");

  if (!current || !previous) return false;

  const previousWasMenuRequest =
    detectMenuEngineeringFoodCostIntent(previous) ||
    hasAny(previous, [
      "menu pizzeria",
      "menu pizza",
      "pizzeria",
      "pizza",
      "pizze",
      "menu",
      "food cost",
      "margine",
      "prezzo consigliato",
    ]);

  if (!previousWasMenuRequest) return false;

  const wantsWebSearch = hasAny(current, [
    "cercali tu",
    "cercale tu",
    "cerca tu",
    "cerca nel web",
    "cercali nel web",
    "cerca online",
    "cercali online",
    "trovali tu",
    "trovamele tu",
    "nel web",
    "online",
    "internet",
    "fonti",
  ]);

  const wantsPrintable = hasAny(current, [
    "tabella",
    "stampabile",
    "stampa",
    "stampare",
    "fammi la tabella",
    "falla stampabile",
    "versione stampabile",
    "preparamela",
    "preparami la tabella",
  ]);

  return wantsWebSearch || wantsPrintable;
}

function buildPrintablePizzeriaFoodCostTableAnswer(): string {
  return [
    "Ok. Te la metto già in formato tabella stampabile, così puoi usarla come prima bozza operativa per cucina e pizzeria.",
    "",
    "TABELLA STAMPABILE - MENU PIZZERIA A BASSO FOOD COST",
    "",
    "Data: ____________________",
    "Servizio / periodo: ____________________",
    "Responsabile: ____________________",
    "",
    "| # | Pizza | Ingredienti principali | Regola food cost | Ruolo nel menu | Note operative |",
    "|---|---|---|---|---|---|",
    "| 1 | Margherita del locale | Pomodoro, mozzarella, basilico, olio buono | Ingredienti base, alta rotazione | Margine | Base da tenere sempre stabile e veloce |",
    "| 2 | Marinara rinforzata | Pomodoro, aglio, origano, olio, capperi o olive dosate | Costo basso, topping controllato | Margine alto | Buona per dare valore senza appesantire costo |",
    "| 3 | Patate e rosmarino | Base bianca, patate sottili, rosmarino, olio | Patate economiche, resa alta | Volume | Ottima se l’impasto regge bene la cottura |",
    "| 4 | Zucchine e ricotta | Base bianca, zucchine, ricotta a ciuffi, pepe o menta | Verdura semplice, ricotta dosata | Elegante economica | Da usare anche come proposta vegetariana |",
    "| 5 | Salsiccia e cipolla | Pomodoro o bianca, salsiccia pesata, cipolla | Proteina controllata al grammo | Vendita forte | Non abbondare con la salsiccia, deve dare sapore |",
    "| 6 | Ortolana di stagione | Verdure di stagione già presenti in linea | Recupero intelligente e rotazione | Antispreco | Deve cambiare con la stagione e il magazzino |",
    "| 7 | Bianca mortadella dosata | Fiordilatte o ricotta, mortadella a uscita forno | Ingrediente immagine dosato | Piatto immagine | Grammatura rigida, non usarla come riempitivo |",
    "| 8 | Pizza del giorno | Ingredienti da spingere o consumare prima | Riduce sprechi e protegge margine | Flessibile | Da decidere in briefing o prima del servizio |",
    "",
    "CONTROLLO FOOD COST",
    "",
    "| Pizza | Costo porzione | Prezzo vendita | Food cost % | Margine lordo | Stato |",
    "|---|---:|---:|---:|---:|---|",
    "| Margherita del locale | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
    "| Marinara rinforzata | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
    "| Patate e rosmarino | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
    "| Zucchine e ricotta | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
    "| Salsiccia e cipolla | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
    "| Ortolana di stagione | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
    "| Bianca mortadella dosata | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
    "| Pizza del giorno | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
    "",
    "REGOLE DI LINEA",
    "",
    "□ Usare pochi ingredienti comuni su più pizze.",
    "□ Pesare sempre mozzarella, proteine e topping costosi.",
    "□ Tenere almeno 3 pizze di margine forte.",
    "□ Tenere massimo 1 o 2 pizze immagine con costo più alto.",
    "□ Usare la pizza del giorno per ridurre sprechi e spingere ingredienti da consumare.",
    "□ Controllare ogni settimana quali pizze vendono, quali pesano troppo e quali rallentano il forno.",
    "",
    "TARGET INIZIALE",
    "Per le pizze di margine partirei con un obiettivo prudente intorno al 22-28% di food cost.",
    "Le pizze immagine possono stare più alte, ma solo se aiutano vendita, percezione o posizionamento del locale.",
    "",
    "Prossimo passo utile: inserire costi reali e prezzi vendita, così Nora può calcolare food cost %, margine lordo e quali pizze conviene spingere.",
  ].join("\n");
}

function buildMenuEngineeringFoodCostAnswer(args: {
  userMessage: string;
  previousUserMessage?: string | null;
}): string {
  const sourceText = `${args.previousUserMessage || ""} ${args.userMessage || ""}`;
  const scope = inferMenuEngineeringScope(sourceText);
  const text = normalizeFallbackText(sourceText);
  const mentionsDashboard = hasAny(text, ["dashboard", "cockpit", "pagina"]);
  const currentText = normalizeFallbackText(args.userMessage || "");

  const wantsWebCosts = hasAny(currentText, [
    "cercali tu",
    "cercale tu",
    "cerca tu",
    "cerca nel web",
    "cercali nel web",
    "cerca online",
    "cercali online",
    "trovali tu",
    "trovamele tu",
    "nel web",
    "online",
    "internet",
    "fonti",
  ]);

  if (wantsWebCosts) {
    const scopeLabel =
      scope === "pizzeria" ? "pizzeria"
      : scope === "cucina" ? "cucina"
      : scope === "bar" ? "bar"
      : scope === "cocktail_bar" ? "cocktail bar"
      : scope === "banqueting" ? "banqueting"
      : "ristorazione";

    return [
      `Per i costi reali di ${scopeLabel} il web è utile, ma i numeri veri vengono dai tuoi fornitori, non da un benchmark generico.`,
      "",
      "Quello che posso fare:",
      "1. Cercare prezzi medi di mercato per ingrediente come punto di partenza.",
      "2. Costruire la tabella con quei valori stimati, già marcati come 'da verificare con fornitore'.",
      "3. Quando hai i costi reali, li sostituiamo e il food cost diventa preciso.",
      "",
      "Vuoi che parta con i prezzi medi di mercato come base di lavoro?",
    ].join("\n");
  }

  if (scope === "pizzeria") {
    return [
      mentionsDashboard
        ? "Ok, lasciamo stare la pagina in cui sei: qui stiamo lavorando su pizzeria, menu e food cost."
        : "Ok, pizzeria. Ti preparo una prima linea semplice, furba e con food cost basso.",
      "",
      "Obiettivo",
      "Tenere poche basi comuni, ingredienti che girano su più pizze e topping costosi usati solo come accento, non come riempitivo.",
      "",
      "Menu pizzeria a basso food cost",
      "",
      "1. Margherita del locale",
      "Pomodoro, mozzarella, basilico, olio buono. È la base margine: pochi ingredienti, massima rotazione.",
      "",
      "2. Marinara rinforzata",
      "Pomodoro, aglio, origano, olio, capperi o olive dosate. Food cost basso, percezione più alta della marinara classica.",
      "",
      "3. Patate e rosmarino",
      "Base bianca, patate sottili, rosmarino, olio. Costa poco, riempie bene e lavora forte se l’impasto è buono.",
      "",
      "4. Zucchine e ricotta",
      "Base bianca, zucchine, ricotta a ciuffi, pepe o menta. Ingredienti semplici, effetto più elegante.",
      "",
      "5. Salsiccia e cipolla",
      "Pomodoro o bianca, salsiccia dosata, cipolla. La salsiccia dà valore percepito, ma va pesata bene.",
      "",
      "6. Ortolana di stagione",
      "Verdure già presenti in cucina o linea pizzeria. Deve cambiare con la stagione, non diventare un magazzino di ingredienti fermi.",
      "",
      "7. Bianca mortadella dosata",
      "Ricotta o fiordilatte leggero, mortadella a uscita forno, granella solo se sostenibile. Piatto immagine, ma con grammatura rigida.",
      "",
      "8. Pizza del giorno",
      "Una pizza variabile con ingredienti da spingere o da consumare prima. Qui recuperi margine e riduci sprechi.",
      "",
      "Regola food cost",
      "Target iniziale prudente: 22-28% sulle pizze di margine, più alto solo sulle pizze immagine. Senza costi reali non dichiarerei percentuali definitive.",
      "",
      "Tabella stampabile",
      "",
      "| # | Pizza | Ingredienti principali | Regola food cost | Ruolo nel menu | Note operative |",
      "|---|---|---|---|---|---|",
      "| 1 | Margherita del locale | Pomodoro, mozzarella, basilico, olio buono | Ingredienti base, alta rotazione | Margine | Base da tenere sempre stabile e veloce |",
      "| 2 | Marinara rinforzata | Pomodoro, aglio, origano, olio, capperi o olive dosate | Costo basso, topping controllato | Margine alto | Buona per dare valore senza appesantire costo |",
      "| 3 | Patate e rosmarino | Base bianca, patate sottili, rosmarino, olio | Patate economiche, resa alta | Volume | Ottima se l’impasto regge bene la cottura |",
      "| 4 | Zucchine e ricotta | Base bianca, zucchine, ricotta a ciuffi, pepe o menta | Verdura semplice, ricotta dosata | Elegante economica | Da usare anche come proposta vegetariana |",
      "| 5 | Salsiccia e cipolla | Pomodoro o bianca, salsiccia pesata, cipolla | Proteina controllata al grammo | Vendita forte | Non abbondare con la salsiccia, deve dare sapore |",
      "| 6 | Ortolana di stagione | Verdure di stagione già presenti in linea | Recupero intelligente e rotazione | Antispreco | Deve cambiare con la stagione e il magazzino |",
      "| 7 | Bianca mortadella dosata | Fiordilatte o ricotta, mortadella a uscita forno | Ingrediente immagine dosato | Piatto immagine | Grammatura rigida, non usarla come riempitivo |",
      "| 8 | Pizza del giorno | Ingredienti da spingere o consumare prima | Riduce sprechi e protegge margine | Flessibile | Da decidere in briefing o prima del servizio |",
      "",
      "Controllo food cost",
      "",
      "| Pizza | Costo porzione | Prezzo vendita | Food cost % | Margine lordo | Stato |",
      "|---|---:|---:|---:|---:|---|",
      "| Margherita del locale | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
      "| Marinara rinforzata | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
      "| Patate e rosmarino | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
      "| Zucchine e ricotta | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
      "| Salsiccia e cipolla | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
      "| Ortolana di stagione | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
      "| Bianca mortadella dosata | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
      "| Pizza del giorno | € ____ | € ____ | ____ % | € ____ | □ ok  □ da rivedere |",
      "",
      "Prossimo passo utile",
      "Inserire costi reali e prezzi vendita, così posso calcolare food cost %, margine lordo e quali pizze conviene spingere.",
    ].join("\n");
  }

  if (scope === "cucina") {
    return [
      mentionsDashboard
        ? "Ok, lasciamo stare la pagina in cui sei: il tema vero è menu cucina e food cost."
        : "Ok, cucina. Ti preparo una traccia semplice a basso food cost.",
      "",
      "Linea consigliata",
      "",
      "1. Antipasto furbo",
      "Focaccia, verdure di stagione, crema o salsa base. Basso costo, buona percezione, produzione anticipabile.",
      "",
      "2. Primo di margine",
      "Pasta con base vegetale, crema, pomodoro lavorato o ragù povero ben fatto. Qui il margine deve essere alto.",
      "",
      "3. Secondo controllato",
      "Proteina semplice con grammatura stretta e contorno economico ma curato. La proteina non deve scappare di peso.",
      "",
      "4. Contorno vendibile",
      "Patate, verdure, insalata rinforzata o legumi. Deve costare poco ma sembrare pensato.",
      "",
      "5. Dolce semplice",
      "Crema, semifreddo, torta della casa o dessert al cucchiaio. Pochi componenti, porzionatura chiara.",
      "",
      "Regola",
      "Poche basi, tante uscite. Ogni preparazione deve servire almeno due piatti, altrimenti pesa troppo sulla linea.",
      "",
      "Prossimo passo: ti preparo la tabella food cost piatto per piatto con prezzo consigliato.",
    ].join("\n");
  }

  if (scope === "bar") {
    return [
      "Ok, bar. Qui il food cost basso si gioca su rotazione, preparazioni semplici e pochi prodotti che lavorano tanto.",
      "",
      "Linea base",
      "1. Toast o focaccia semplice ad alta rotazione",
      "2. Panino con due varianti massimo",
      "3. Insalata fredda con base comune",
      "4. Tagliere piccolo controllato a porzione",
      "5. Dolce secco o monoporzione con buona conservazione",
      "",
      "Regola",
      "Ogni ingrediente deve comparire in più uscite. Se serve per un solo prodotto, va valutato bene.",
      "",
      "Prossimo passo: preparo una mini carta bar con costi stimati e margini obiettivo.",
    ].join("\n");
  }

  if (scope === "cocktail_bar") {
    return [
      "Ok, cocktail bar. Qui il margine si protegge con ricette corte, garnish semplici e prodotti usati su più drink.",
      "",
      "Linea semplice",
      "1. Spritz signature con variante del locale",
      "2. Americano o Negroni controllato",
      "3. Gin tonic con scelta limitata",
      "4. Sour semplice con sciroppo base comune",
      "5. Analcolico premium con costo basso e buona percezione",
      "",
      "Regola",
      "La bottigliera non deve esplodere: pochi distillati, garnish comuni, dosi rigide.",
      "",
      "Prossimo passo: preparo drink, dose, costo bicchiere, prezzo vendita e margine.",
    ].join("\n");
  }

  if (scope === "banqueting") {
    return [
      "Ok, banqueting. Qui il food cost basso si fa con menu scalabile, preparazioni anticipate e servizio semplice.",
      "",
      "Struttura furba",
      "1. Benvenuto semplice e scenografico",
      "2. Antipasto condivisibile o buffet controllato",
      "3. Primo unico ad alta resa",
      "4. Secondo con contorno già incluso",
      "5. Dolce semplice da porzionare",
      "",
      "Regola",
      "Il menu evento deve essere facile da servire, non solo economico. Se sala e cucina si bloccano, il margine sparisce.",
      "",
      "Prossimo passo: preparo una proposta evento con costo stimato per persona e prezzo consigliato.",
    ].join("\n");
  }

  return [
    "Ok. Qui lavoriamo su menu e food cost, non sulla pagina in cui sei.",
    "",
    "Prima impostazione",
    "",
    "1. Scegliamo il reparto",
    "Pizzeria, cucina, bar, cocktail bar o banqueting.",
    "",
    "2. Costruiamo pochi prodotti strategici",
    "Ingredienti comuni, preparazioni anticipate, grammature chiare.",
    "",
    "3. Separiamo piatti di margine e piatti immagine",
    "Non tutto deve avere lo stesso ruolo: alcuni prodotti vendono, altri fanno percezione, altri fanno margine.",
    "",
    "4. Calcoliamo davvero",
    "Per ogni voce servono costo porzione, prezzo vendita, food cost %, margine lordo e prezzo consigliato.",
    "",
    "Dimmi il reparto e te lo preparo già in forma di menu.",
  ].join("\n");
}

export function buildContextAwareAdvancedMotorFailureAnswer(args: {
  userMessage: string;
  parsed: ParsedIntent;
  uiContext?: AssistantUiContext | null;
  docsContextText?: string;
  previousUserMessage?: string | null;
}): string {
  const menuEngineeringFoodCostIntent = detectMenuEngineeringFoodCostIntent(
    args.userMessage,
  );
  const menuEngineeringContinuationIntent =
    detectMenuEngineeringContinuationIntent({
      userMessage: args.userMessage,
      previousUserMessage: args.previousUserMessage || "",
    });

  const currentCustomerComplaintRequest = detectCustomerComplaintRequest(
    args.userMessage,
  );

  if (currentCustomerComplaintRequest) {
    rememberCustomerComplaintContext();
  }

  const earlyCustomerComplaintContinuationIntent =
    detectCustomerComplaintContinuationIntent({
      userMessage: args.userMessage,
      previousUserMessage: args.previousUserMessage || "",
    });

  if (earlyCustomerComplaintContinuationIntent) {
    return buildCustomerComplaintContinuationAnswer(
      earlyCustomerComplaintContinuationIntent,
    );
  }

  const operationalDirectAnswer =
    menuEngineeringFoodCostIntent || menuEngineeringContinuationIntent
      ? { shouldUse: false, answer: "" }
      : buildNoraOperationalDirectAnswer({
          userMessage: args.userMessage,
          previousUserMessage: args.previousUserMessage,
        });

  if (operationalDirectAnswer.shouldUse && operationalDirectAnswer.answer) {
    return operationalDirectAnswer.answer;
  }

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
    /\b(food cost|ricetta|margine|prezzo consigliato|costo piatto)\b/i.test(
      userMessage,
    ) ||
    (/\b(menu|piatto|pizzeria|pizza|pizze)\b/i.test(userMessage) &&
      /\b(food cost|margine|costo basso|costi bassi|prezzo consigliato)\b/i.test(
        userMessage,
      ));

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

  if (
    isNoraCapabilitiesQuestion(userMessage) ||
    isRepeatedNoraCapabilitiesQuestion({
      userMessage,
      previousUserMessage,
    })
  ) {
    return buildNoraCapabilitiesSelfPresentationAnswer();
  }

  const hospitalityChecklistPreparationIntent =
    detectHospitalityChecklistPreparationIntent({
      userMessage,
      previousUserMessage,
    });

  const fallbackContinuationIntent = detectFallbackContinuationIntent(userMessage);
  const recentAdviceContext = readRecentFallbackAdviceContext();

  if (
    fallbackContinuationIntent.wantsPrintableChecklist &&
    recentAdviceContext?.kind === "hospitality"
  ) {
    return buildPrintableHospitalityChecklistAnswer({
      topic: recentAdviceContext.topic,
    });
  }

  if (
    fallbackContinuationIntent.wantsPreparation &&
    recentAdviceContext?.kind === "hospitality"
  ) {
    return buildHospitalityChecklistPreparationAnswer({
      previousUserMessage: recentAdviceContext.topic,
    });
  }

  if (
    fallbackContinuationIntent.wantsSources &&
    recentAdviceContext?.kind === "hospitality"
  ) {
    return buildHospitalitySourcesFallbackAnswer({
      topic: recentAdviceContext.topic,
    });
  }

  const hospitalityKnowledgeIntent = detectHospitalityKnowledgeIntent({
    userMessage,
    previousUserMessage,
  });

  const regulatedSourceFallbackIntent = detectRegulatedSourceFallbackIntent({
    userMessage,
    previousUserMessage,
  });

  const generalKnowledgeOrResearchIntent = detectGeneralKnowledgeOrResearchIntent({
    userMessage,
    previousUserMessage,
  });

  if (hospitalityChecklistPreparationIntent) {
    return buildHospitalityChecklistPreparationAnswer({
      previousUserMessage,
    });
  }

  if (hospitalityKnowledgeIntent.detected) {
    return buildHospitalityKnowledgeFallbackAnswer({
      userMessage,
      previousUserMessage,
    });
  }

  if (regulatedSourceFallbackIntent.detected) {
    return buildRegulatedSourceFallbackAnswer({
      topic: regulatedSourceFallbackIntent.topic,
    });
  }

  if (
    detectPrintableMenuFoodCostTableIntent({
      userMessage,
      previousUserMessage,
    })
  ) {
    return buildPrintablePizzeriaFoodCostTableAnswer();
  }

  if (menuEngineeringFoodCostIntent || menuEngineeringContinuationIntent) {
    return buildMenuEngineeringFoodCostAnswer({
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
      "Ottimo, partiamo dalla ricetta, così calcoliamo in maniera efficaceil margine.",
      "",
      "Per farlo bene mi servono dati veri:",
      "1. ricetta e grammature",
      "2. costo ingredienti",
      "3. resa/scarto e porzioni",
      "4. prezzo vendita o margine desiderato",
      "",
      "Dimmi il piatto e quello che hai già in mano, anche solo ricetta o costi ingredienti. Poi lo mettiamo giù bene insieme.",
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
      "1. prenotazioni e fasce più cariche",
      "2. reparti scoperti: sala, cucina, accoglienza, pass",
      "3. persone disponibili e vincoli orari",
      "",
      "Se WePAX ha già prenotazioni e coperti parto da lì. Se manca qualcosa, dimmi solo la fascia che ti preoccupa di più.",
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
        "2. Poi guarda il **Percorso HACCP** per capire cosa è rimasto indietro.",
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
        "2. Controlla il riepilogo del giorno per vedere se c'è qualcosa fuori posto.",
        "3. Se vedi asset attivi e stato rapido, parti da lì per capire dove intervenire.",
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
        "2. In questo momento la fase aperta è **Stato del giorno**.",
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
        "3. Poi torna qui e chiudi quello che è rimasto aperto.",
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
      "Apriamo il turno con ordine: prima carico, priorità e punti dove rischi di restare scoperto.",
      "",
      "1. Guarda prima come parte il turno.",
      "2. Controlla prenotazioni, priorità e dove rischi di restare scoperto.",
      "3. Se serve, andiamo subito su sala, cucina o accoglienza.",
    ].join("\n");
  }

  if (onServiceEnd) {
    return [
      "Chiudiamolo pulito: senza anomalie da portare al turno successivo.",
      "",
      "1. Parti dal riepilogo finale del servizio.",
      "2. Guarda cosa è rimasto aperto o fatto a metà.",
      "3. Chiudi prima consegne, anomalie e cose da lasciare al turno dopo.",
    ].join("\n");
  }

  if (onDirector || onCockpit) {
    return [
      "Stringiamo il quadro.",
      "",
      "Partiamo dal punto che ti pesa di più adesso: servizio, squadra, prenotazioni, evento, riordini o un cliente delicato.",
      "",
      "Se ce l'hai davanti, lo stringiamo insieme e decidiamo la prossima mossa.",
    ].join("\n");
  }

  if (onDocs) {
    return [
      "Va bene.",
      "",
      "Dimmi il punto preciso che vuoi sciogliere.",
      "Restiamo lì e, se serve, te lo traduco in passaggi pratici.",
    ].join("\n");
  }

  function buildNoraConversationalFallback(args: {
  userMessage: string;
}): string {
  const text = normalizeFallbackText(args.userMessage || "");

  // Urgenza di servizio live
  if (
    hasAny(text, ["stasera", "adesso", "ora", "subito", "questo momento", "turno"]) &&
    hasAny(text, ["tavolo", "sala", "squadra", "cliente", "problema", "situazione", "cucina"])
  ) {
    return "Dimmi il punto che ti pesa di più adesso e lo stringiamo insieme.";
  }

  // Domanda strategica o gestionale
  if (
    hasAny(text, ["responsabile", "assumo", "capo sala", "ruolo", "gerarchia", "struttura"])
  ) {
    return "Prima di darti una linea, dimmi il contesto: stai decidendo adesso o hai tempo per ragionarci bene?";
  }

  // Domanda su menu o food cost senza reparto
  if (hasAny(text, ["menu", "carta", "food cost", "margine", "piatto"])) {
    return "Ok, lavoriamo sul menu. Dimmi il reparto — cucina, pizzeria, bar o banqueting — e ti preparo subito una prima traccia.";
  }

  // Domanda su staff o turni senza fascia
  if (hasAny(text, ["turni", "squadra", "staff", "personale", "copertura", "planning"])) {
    return "Guardiamo la squadra insieme. Dimmi la fascia che ti preoccupa di più o il reparto scoperto.";
  }

  // Domanda su cliente o comunicazione
  if (hasAny(text, ["cliente", "clienti", "messaggio", "whatsapp", "rispondo", "reclamo"])) {
    return "Ti preparo una risposta concreta. Dimmi il caso specifico — reclamo, conferma, annullo o altro — e lo chiudiamo subito.";
  }

  // Fallback finale pulito
  return "Dimmi il punto e ci andiamo subito.";
}

  return buildNoraConversationalFallback({ userMessage });
}
