import type { NoraBrainDecision } from "./assistant_brain_core";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import type { NoraOperationalAnswerGrounding } from "./assistant_operational_answer_grounding";
import type { NoraOperationalSignals } from "./assistant_operational_signals";
import type {
  NoraPersistentOperationalPriorityKind,
  NoraTemporalOperationalIntelligence,
} from "./assistant_temporal_operational_intelligence";

export type NoraPersistentOperationalDecisionMode =
  | "close_now"
  | "keep_under_watch"
  | "handover"
  | "schedule"
  | "background";

export type NoraPersistentOperationalDecision = {
  shouldUse: boolean;
  mode: NoraPersistentOperationalDecisionMode;
  priorityKind: NoraPersistentOperationalPriorityKind | null;
  decisionLine: string | null;
  ownerLine: string | null;
  checkpointLine: string | null;
  promptBlock: string;
  facts: string[];
};

function safeLower(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

function includesAny(text: string, tokens: string[]) {
  return tokens.some((token) => text.includes(token));
}

function isServiceEndContext(uiContext?: AssistantUiContext | null) {
  const pageKey = safeLower(uiContext?.pageKey);
  const moduleKey = safeLower(uiContext?.moduleKey);
  const pathname = safeLower(uiContext?.pathname);
  const combined = [pageKey, moduleKey, pathname].filter(Boolean).join(" ");

  return (
    combined.includes("service/end") ||
    combined.includes("service_end") ||
    combined.includes("debrief") ||
    combined.includes("handover")
  );
}

function isFutureMessage(userMessage: string) {
  const msg = safeLower(userMessage);
  return includesAny(msg, [
    "domani",
    "prossimo",
    "prossima",
    "settimana",
    "piu avanti",
    "futuro",
    "program",
    "pianific",
    "prepar",
  ]);
}

function isImmediateMessage(userMessage: string) {
  const msg = safeLower(userMessage);
  return includesAny(msg, [
    "adesso",
    "ora",
    "subito",
    "urgente",
    "scopert",
    "blocc",
    "fermo",
    "criticit",
    "cosa faccio",
    "prossima mossa",
  ]);
}

function hasLivePressure(args: {
  grounding?: NoraOperationalAnswerGrounding | null;
  operationalSignals?: NoraOperationalSignals | null;
}) {
  const grounding = args.grounding ?? null;
  const operationalSignals = args.operationalSignals ?? null;

  return (
    grounding?.priorityLevel === "urgent" ||
    operationalSignals?.serviceLoad === "critical" ||
    operationalSignals?.waitingPressure === "high" ||
    operationalSignals?.areaPressure?.some((area) => area.level === "high") ||
    false
  );
}

function resolveDecisionMode(args: {
  priorityKind: NoraPersistentOperationalPriorityKind;
  userMessage: string;
  uiContext?: AssistantUiContext | null;
  brainDecision?: NoraBrainDecision | null;
  grounding?: NoraOperationalAnswerGrounding | null;
  operationalSignals?: NoraOperationalSignals | null;
  temporalIntelligence: NoraTemporalOperationalIntelligence;
}): NoraPersistentOperationalDecisionMode {
  const livePressure = hasLivePressure({
    grounding: args.grounding ?? null,
    operationalSignals: args.operationalSignals ?? null,
  });
  const immediateMessage = isImmediateMessage(args.userMessage);
  const futureMessage = isFutureMessage(args.userMessage);
  const serviceEndContext = isServiceEndContext(args.uiContext ?? null);
  const lane = safeLower(args.brainDecision?.lane);
  const focus = args.temporalIntelligence.horizonFocus;

  if (args.priorityKind === "handover" || args.priorityKind === "next_turn") {
    return "handover";
  }

  if (serviceEndContext) {
    return "handover";
  }

  if (
    livePressure &&
    (args.priorityKind === "staff" ||
      args.priorityKind === "delivery" ||
      args.priorityKind === "reorder")
  ) {
    return "close_now";
  }

  if (immediateMessage && args.priorityKind === "staff") {
    return "close_now";
  }

  if (args.priorityKind === "event") {
    return futureMessage || focus === "future_preparation"
      ? "schedule"
      : "keep_under_watch";
  }

  if (args.priorityKind === "reorder" || args.priorityKind === "delivery") {
    return focus === "future_preparation" ? "schedule" : "keep_under_watch";
  }

  if (args.priorityKind === "haccp" || args.priorityKind === "communications") {
    return focus === "future_preparation" ? "schedule" : "keep_under_watch";
  }

  if (args.priorityKind === "staff") {
    return futureMessage || lane === "director_operational"
      ? "schedule"
      : "keep_under_watch";
  }

  return "background";
}

function buildDecisionLine(args: {
  mode: NoraPersistentOperationalDecisionMode;
  priorityKind: NoraPersistentOperationalPriorityKind;
}) {
  switch (args.mode) {
    case "close_now":
      return "Questo punto non lo lascerei appeso: va chiuso prima di aprire un altro fronte.";
    case "keep_under_watch":
      return "Questo punto va tenuto sotto controllo nel turno, senza trasformarlo in emergenza se i dati non lo dicono.";
    case "handover":
      return "Questo punto va lasciato in consegna in modo pulito, cosi il turno dopo non riparte al buio.";
    case "schedule":
      return "Questo punto va programmato, con prossimo controllo chiaro e responsabilita leggibile.";
    case "background":
      return "Questo punto resta sfondo utile, ma non deve guidare la risposta se il presente dice altro.";
  }
}

function buildOwnerLine(kind: NoraPersistentOperationalPriorityKind) {
  switch (kind) {
    case "event":
      return "Chi segue eventi deve riprendere menu, reparto coinvolto e copertura staff.";
    case "staff":
      return "Chi gestisce la squadra deve riprendere copertura, reparto scoperto e fascia critica.";
    case "reorder":
      return "Chi segue acquisti o reparto deve verificare richiesta, priorita e materiale mancante.";
    case "haccp":
      return "Chi segue i controlli HACCP deve riprendere registro, punto aperto e chiusura del controllo.";
    case "communications":
      return "Chi segue comunicazioni o notifiche deve verificare invio, canale e recupero se non e partito.";
    case "delivery":
      return "Il reparto destinatario deve confermare presa in carico o completamento.";
    case "handover":
      return "Il responsabile del passaggio deve lasciare proprietario, punto aperto e prossimo controllo.";
    case "next_turn":
      return "Il turno successivo deve trovare priorita, responsabile e prima verifica gia leggibili.";
  }
}

function buildCheckpointLine(args: {
  mode: NoraPersistentOperationalDecisionMode;
  kind: NoraPersistentOperationalPriorityKind;
}) {
  if (args.mode === "close_now") {
    return "Ricontrollalo prima di cambiare fronte operativo.";
  }

  if (args.mode === "handover") {
    return "Ricontrollalo nel passaggio consegne o all'apertura del prossimo turno.";
  }

  switch (args.kind) {
    case "event":
      return "Ricontrollalo al prossimo passaggio eventi, prima che menu, sala o staff diventino lavoro da rincorrere.";
    case "staff":
      return "Ricontrollalo prima di confermare il turno o quando cambia il carico prenotazioni.";
    case "reorder":
      return "Ricontrollalo prima del prossimo servizio o prima della chiusura acquisti.";
    case "haccp":
      return "Ricontrollalo prima del servizio o prima di chiudere il registro del turno.";
    case "communications":
      return "Ricontrollalo quando serve conferma dell'invio o prima del prossimo contatto operativo.";
    case "delivery":
      return "Ricontrollalo quando il reparto apre, prende in carico o consegna la risposta.";
    case "handover":
      return "Ricontrollalo nel passaggio consegne.";
    case "next_turn":
      return "Ricontrollalo all'inizio del prossimo turno.";
  }
}

export function buildNoraPersistentOperationalDecision(args: {
  userMessage: string;
  uiContext?: AssistantUiContext | null;
  brainDecision?: NoraBrainDecision | null;
  grounding?: NoraOperationalAnswerGrounding | null;
  operationalSignals?: NoraOperationalSignals | null;
  temporalIntelligence: NoraTemporalOperationalIntelligence;
}): NoraPersistentOperationalDecision {
  const priorityKind = args.temporalIntelligence.persistentPriorityKind;

  if (!priorityKind || !args.temporalIntelligence.persistentPriorityLine) {
    return {
      shouldUse: false,
      mode: "background",
      priorityKind: null,
      decisionLine: null,
      ownerLine: null,
      checkpointLine: null,
      promptBlock: "",
      facts: [],
    };
  }

  const mode = resolveDecisionMode({
    priorityKind,
    userMessage: args.userMessage,
    uiContext: args.uiContext ?? null,
    brainDecision: args.brainDecision ?? null,
    grounding: args.grounding ?? null,
    operationalSignals: args.operationalSignals ?? null,
    temporalIntelligence: args.temporalIntelligence,
  });
  const decisionLine = buildDecisionLine({ mode, priorityKind });
  const ownerLine = buildOwnerLine(priorityKind);
  const checkpointLine = buildCheckpointLine({ mode, kind: priorityKind });

  const facts = [
    `persistent_decision_mode=${mode}`,
    `persistent_decision_kind=${priorityKind}`,
    `persistent_decision_line=${decisionLine}`,
    `persistent_decision_owner=${ownerLine}`,
    `persistent_decision_checkpoint=${checkpointLine}`,
  ];

  const promptBlock = [
    "NORA_PERSISTENT_OPERATIONAL_DECISION",
    "- Usa questa decisione per dare peso alla priorita persistente viva del locale.",
    "- Non trasformare memoria persistente in emergenza se il modo decisionale non lo richiede.",
    "- Se il modo e close_now, stringi sulla chiusura prima di aprire altro.",
    "- Se il modo e keep_under_watch, trattalo come presidio del turno.",
    "- Se il modo e handover, lascia una consegna corta e riprendibile.",
    "- Se il modo e schedule, programma il prossimo controllo senza inventare date o responsabili non presenti.",
    "- Se il modo e background, non far guidare la risposta da questo punto se il live dice altro.",
    `MODO_DECISIONE: ${mode}`,
    `PRIORITA_PERSISTENTE: ${args.temporalIntelligence.persistentPriorityLine}`,
    `DECISIONE_OPERATIVA: ${decisionLine}`,
    `PROPRIETARIO_OPERATIVO: ${ownerLine}`,
    `PROSSIMO_CONTROLLO: ${checkpointLine}`,
  ].join("\n");

  return {
    shouldUse: true,
    mode,
    priorityKind,
    decisionLine,
    ownerLine,
    checkpointLine,
    promptBlock,
    facts,
  };
}
