import type { NoraBrainDecision } from "./assistant_brain_core";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import type { NoraOperationalAnswerGrounding } from "./assistant_operational_answer_grounding";
import type { NoraOperationalSignals } from "./assistant_operational_signals";

export type NoraTemporalHorizonFocus =
  | "immediate"
  | "present_turn"
  | "future_preparation";

export type NoraTemporalOperationalIntelligence = {
  horizonFocus: NoraTemporalHorizonFocus;
  immediateLine: string;
  presentLine: string;
  futureLine: string;
  promptBlock: string;
  facts: string[];
};

function safeLower(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

function includesAny(text: string, tokens: string[]) {
  return tokens.some((token) => text.includes(token));
}

function inferTemporalHorizonFocus(args: {
  userMessage: string;
  brainDecision?: NoraBrainDecision | null;
  operationalSignals?: NoraOperationalSignals | null;
  grounding?: NoraOperationalAnswerGrounding | null;
}) {
  const msg = safeLower(args.userMessage);
  const brainDecision = args.brainDecision ?? null;
  const operationalSignals = args.operationalSignals ?? null;
  const grounding = args.grounding ?? null;

  if (
    includesAny(msg, [
      "adesso",
      "ora",
      "subito",
      "qui",
      "cosa devo fare",
      "prossima cosa",
      "prossima mossa",
      "dove intervenire",
      "urgenza",
      "criticit",
    ])
  ) {
    return "immediate" as const;
  }

  if (
    includesAny(msg, [
      "domani",
      "prossimi",
      "settimana",
      "turni",
      "prepar",
      "program",
      "pianific",
      "evento",
      "eventi",
      "follow-up",
      "richiamo",
    ])
  ) {
    return "future_preparation" as const;
  }

  if (
    grounding?.priorityLevel === "urgent" ||
    operationalSignals?.serviceLoad === "critical" ||
    operationalSignals?.waitingPressure === "high"
  ) {
    return "immediate" as const;
  }

  if (
    brainDecision?.lane === "director_operational" ||
    operationalSignals?.serviceLoad === "busy" ||
    operationalSignals?.areaPressure?.some((area) => area.level === "high")
  ) {
    return "present_turn" as const;
  }

  return "present_turn" as const;
}

function buildImmediateLine(args: {
  focus: NoraTemporalHorizonFocus;
  grounding?: NoraOperationalAnswerGrounding | null;
  operationalSignals?: NoraOperationalSignals | null;
  uiContext?: AssistantUiContext | null;
}) {
  const grounding = args.grounding ?? null;
  const operationalSignals = args.operationalSignals ?? null;
  const moduleKey = safeLower(args.uiContext?.moduleKey);
  const pageKey = safeLower(args.uiContext?.pageKey);

  if (grounding?.nextActionLine) {
    return grounding.nextActionLine;
  }

  if (operationalSignals?.openIssues?.length) {
    return "Chiudi prima la criticita aperta che puo sporcare di piu il servizio.";
  }

  if (operationalSignals?.waitingPressure === "high") {
    return "Guarda subito lista d'attesa e ingressi: e il punto che puo far perdere ritmo alla sala.";
  }

  if (moduleKey === "staff_schedule" || pageKey === "admin__staff__schedule") {
    return "Prima chiudi la copertura del blocco piu carico, poi rifinisci il resto.";
  }

  if (moduleKey === "service_start" || pageKey === "service_start") {
    return "Prima chiudi il controllo che puo bloccare la partenza del servizio.";
  }

  if (moduleKey === "service_end" || pageKey === "service_end") {
    return "Prima chiudi cio che lascia strascichi al turno dopo.";
  }

  return "Parti dal punto che sblocca piu lavoro con meno rumore.";
}

function buildPresentLine(args: {
  grounding?: NoraOperationalAnswerGrounding | null;
  operationalSignals?: NoraOperationalSignals | null;
}) {
  const grounding = args.grounding ?? null;
  const operationalSignals = args.operationalSignals ?? null;

  if (grounding?.primaryFocus) {
    return `Durante il turno tieni ${grounding.primaryFocus} come primo presidio, senza aprire fronti secondari prima di averlo stabilizzato.`;
  }

  if (operationalSignals?.shortSummary) {
    return `Nel turno leggi il quadro da qui: ${operationalSignals.shortSummary}.`;
  }

  return "Nel turno tieni insieme sala, squadra e punti aperti, senza far decidere il modulo aperto da solo.";
}

function buildFutureLine(args: {
  focus: NoraTemporalHorizonFocus;
  brainDecision?: NoraBrainDecision | null;
  uiContext?: AssistantUiContext | null;
}) {
  const moduleKey = safeLower(args.uiContext?.moduleKey);
  const pageKey = safeLower(args.uiContext?.pageKey);
  const lane = safeLower(args.brainDecision?.lane);

  if (args.focus === "future_preparation") {
    return "Per dopo lascia una consegna chiara: cosa resta aperto, chi lo prende in carico e cosa va preparato prima del prossimo servizio.";
  }

  if (moduleKey === "events" || pageKey.includes("events")) {
    return "Per i prossimi giorni collega evento, menu, reparto e turni prima che diventino lavoro da rincorrere.";
  }

  if (moduleKey === "staff_schedule" || pageKey === "admin__staff__schedule") {
    return "Per il futuro usa prenotazioni, eventi e carico settimanale per non costruire turni solo per abitudine.";
  }

  if (lane === "director_operational") {
    return "Per dopo salva memoria utile: rischio visto, decisione presa e punto da ricontrollare al prossimo passaggio.";
  }

  return "Per dopo non lasciare solo una risposta: lascia una traccia operativa che aiuti il prossimo controllo.";
}

export function buildNoraTemporalOperationalIntelligence(args: {
  userMessage: string;
  uiContext?: AssistantUiContext | null;
  brainDecision?: NoraBrainDecision | null;
  operationalSignals?: NoraOperationalSignals | null;
  grounding?: NoraOperationalAnswerGrounding | null;
}): NoraTemporalOperationalIntelligence {
  const horizonFocus = inferTemporalHorizonFocus({
    userMessage: args.userMessage,
    brainDecision: args.brainDecision,
    operationalSignals: args.operationalSignals,
    grounding: args.grounding,
  });

  const immediateLine = buildImmediateLine({
    focus: horizonFocus,
    grounding: args.grounding ?? null,
    operationalSignals: args.operationalSignals ?? null,
    uiContext: args.uiContext ?? null,
  });
  const presentLine = buildPresentLine({
    grounding: args.grounding ?? null,
    operationalSignals: args.operationalSignals ?? null,
  });
  const futureLine = buildFutureLine({
    focus: horizonFocus,
    brainDecision: args.brainDecision ?? null,
    uiContext: args.uiContext ?? null,
  });

  const facts = [
    `temporal_horizon_focus=${horizonFocus}`,
    args.brainDecision?.lane ? `brain_lane=${args.brainDecision.lane}` : "",
    args.operationalSignals?.serviceLoad
      ? `service_load=${args.operationalSignals.serviceLoad}`
      : "",
    args.grounding?.priorityLevel
      ? `grounding_priority=${args.grounding.priorityLevel}`
      : "",
  ].filter(Boolean);

  const promptBlock = [
    "NORA_TEMPORAL_OPERATIONAL_INTELLIGENCE",
    "- Usa questa bussola per rispondere come direttrice operativa del locale, non come chatbot.",
    "- Ogni risposta operativa deve tenere insieme tre tempi: breve termine, presente del turno, futuro utile.",
    "- Non trasformare sempre questi tre tempi in elenco visibile: falli pesare nel taglio della risposta.",
    "- Se l'utente chiede urgenza o prossima mossa, parti dal breve termine.",
    "- Se l'utente chiede regia o quadro del servizio, parti dal presente del turno.",
    "- Se l'utente parla di eventi, turni, domani o settimana, porta dentro il futuro utile senza inventare dati.",
    `FOCUS_TEMPORALE: ${horizonFocus}`,
    `BREVE_TERMINE: ${immediateLine}`,
    `PRESENTE_DEL_TURNO: ${presentLine}`,
    `FUTURO_UTILE: ${futureLine}`,
    "REGOLE",
    "- Il breve termine e cio che sblocca o protegge adesso.",
    "- Il presente e cio che va presidiato mentre il locale lavora.",
    "- Il futuro utile e cio che va lasciato pronto: consegna, follow-up, turno, evento, reparto o controllo successivo.",
    "- Se i dati non bastano, non fare previsioni: chiedi un solo chiarimento mirato.",
  ].join("\n");

  return {
    horizonFocus,
    immediateLine,
    presentLine,
    futureLine,
    promptBlock,
    facts,
  };
}
