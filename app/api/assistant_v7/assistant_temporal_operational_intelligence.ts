import type { NoraBrainDecision } from "./assistant_brain_core";
import type { MemoryContextItem } from "./assistant_memory_context";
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
  persistentPriorityKind: NoraPersistentOperationalPriorityKind | null;
  persistentPriorityLine: string | null;
  persistentPriorityNextLine: string | null;
  persistentPrioritySavedByNora: boolean;
  promptBlock: string;
  facts: string[];
};

export type NoraPersistentOperationalPriorityKind =
  | "event"
  | "staff"
  | "reorder"
  | "haccp"
  | "communications"
  | "delivery"
  | "handover"
  | "next_turn";

type NoraPersistentOperationalPriority = {
  kind: NoraPersistentOperationalPriorityKind;
  label: string;
  sourceTitle: string;
  serviceDate: string | null;
  reasonLine: string;
  nextKeepAliveLine: string;
  facts: string[];
  score: number;
  savedByNora: boolean;
};

function safeLower(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function includesAny(text: string, tokens: string[]) {
  return tokens.some((token) => text.includes(token));
}

function compactText(value: unknown) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function compactItemText(item: MemoryContextItem) {
  return compactText(
    [item.kind, item.title, item.summary, item.details]
      .filter(Boolean)
      .join(" "),
  );
}

function hasResolvedPersistentSignal(text: string) {
  return includesAny(text, [
    "risolto",
    "risolta",
    "chiuso",
    "chiusa",
    "completato",
    "completata",
    "annullato",
    "annullata",
    "rientrato",
    "rientrata",
  ]);
}

function classifyPersistentPriorityKind(
  item: MemoryContextItem,
): NoraPersistentOperationalPriorityKind | null {
  const kind = safeLower(item.kind);
  const text = safeLower(compactItemText(item));
  const evidence = asRecord(item.evidence);
  const evidencePriorityKind = safeLower(evidence?.priority_kind);

  if (!text || hasResolvedPersistentSignal(text)) return null;

  if (kind === "nora_persistent_operational_decision") {
    if (
      evidencePriorityKind === "event" ||
      evidencePriorityKind === "staff" ||
      evidencePriorityKind === "reorder" ||
      evidencePriorityKind === "haccp" ||
      evidencePriorityKind === "communications" ||
      evidencePriorityKind === "delivery" ||
      evidencePriorityKind === "handover" ||
      evidencePriorityKind === "next_turn"
    ) {
      return evidencePriorityKind;
    }

    const decisionMode = safeLower(evidence?.decision_mode);
    if (decisionMode === "handover") return "handover";
  }

  if (
    kind === "event_inquiry_confirmed" ||
    (kind === "nora_operational_reminder" &&
      includesAny(text, ["preventivo", "evento", "eventi", "banchetto"])) ||
    includesAny(text, ["evento", "eventi", "preventivo confermato", "banchetto"])
  ) {
    return "event";
  }

  if (
    kind === "staff_service_order_v2" ||
    (kind === "nora_operational_reminder" &&
      includesAny(text, ["staff", "turni", "presenze", "copertura"])) ||
    includesAny(text, [
      "ordine di servizio",
      "ordini di servizio",
      "staff",
      "turno",
      "turni",
      "squadra",
      "copertura",
    ])
  ) {
    return "staff";
  }

  if (
    kind === "reorder_dispatched" ||
    (kind === "nora_operational_reminder" &&
      includesAny(text, ["riordino", "riordini", "scorte", "acquisti"])) ||
    includesAny(text, ["riordino", "riordini", "scorte", "magazzino", "acquisti"])
  ) {
    return "reorder";
  }

  if (
    kind === "haccp_followup" ||
    (kind === "nora_operational_reminder" &&
      includesAny(text, ["haccp", "pulizie", "sanificazione", "temperature", "frigo"]))
  ) {
    return "haccp";
  }

  if (
    kind === "nora_operational_reminder" &&
    includesAny(text, ["telegram", "notifica", "notifiche", "messaggio", "invio"])
  ) {
    return "communications";
  }

  if (
    kind === "handover_note" ||
    includesAny(text, ["passaggio consegne", "consegne operative"])
  ) {
    return "handover";
  }

  if (
    kind.includes("dispatch") ||
    kind.includes("delivery") ||
    includesAny(text, ["consegna", "consegne", "link reparto", "inviato al reparto"])
  ) {
    return "delivery";
  }

  if (
    kind === "shift_closed" ||
    kind === "debrief" ||
    includesAny(text, ["turno dopo", "prossimo turno", "domani", "follow-up"])
  ) {
    return "next_turn";
  }

  return null;
}

function persistentPriorityLabel(kind: NoraPersistentOperationalPriorityKind) {
  switch (kind) {
    case "event":
      return "evento";
    case "staff":
      return "staff e copertura";
    case "reorder":
      return "riordino e scorte";
    case "haccp":
      return "HACCP e controlli";
    case "communications":
      return "comunicazioni";
    case "delivery":
      return "consegna a reparto";
    case "handover":
      return "passaggio consegne";
    case "next_turn":
      return "prossimo turno";
  }
}

function buildPersistentReasonLine(args: {
  kind: NoraPersistentOperationalPriorityKind;
  sourceTitle: string;
}) {
  switch (args.kind) {
    case "event":
      return `Resta vivo un evento da collegare al lavoro del locale: ${args.sourceTitle}.`;
    case "staff":
      return `Resta vivo un punto di squadra o copertura da non perdere: ${args.sourceTitle}.`;
    case "reorder":
      return `Resta vivo un punto di riordino o scorte da riportare nel prossimo controllo: ${args.sourceTitle}.`;
    case "haccp":
      return `Resta vivo un controllo HACCP da non lasciare sullo sfondo: ${args.sourceTitle}.`;
    case "communications":
      return `Resta vivo un controllo comunicazioni o notifiche da verificare: ${args.sourceTitle}.`;
    case "delivery":
      return `Resta viva una consegna a reparto da verificare oltre il messaggio: ${args.sourceTitle}.`;
    case "handover":
      return `Resta vivo un passaggio consegne da tenere agganciato al turno: ${args.sourceTitle}.`;
    case "next_turn":
      return `Resta vivo un punto per il turno successivo: ${args.sourceTitle}.`;
  }
}

function buildPersistentNextLine(kind: NoraPersistentOperationalPriorityKind) {
  switch (kind) {
    case "event":
      return "Lascia allineati evento, reparto, copertura staff e prossima verifica operativa.";
    case "staff":
      return "Lascia chiari copertura, reparto scoperto e chi deve riprendere il punto.";
    case "reorder":
      return "Lascia chiaro cosa e stato richiesto, a quale reparto e cosa va ricontrollato prima del prossimo servizio.";
    case "haccp":
      return "Lascia chiaro quale controllo HACCP va chiuso, da chi e prima di quale servizio.";
    case "communications":
      return "Lascia chiaro quale invio o canale va verificato e cosa fare se non risulta partito.";
    case "delivery":
      return "Lascia chiaro se il reparto ha aperto, preso in carico o completato la consegna.";
    case "handover":
      return "Lascia una consegna corta: cosa resta aperto, chi se ne occupa e quando ricontrollarlo.";
    case "next_turn":
      return "Lascia al prossimo turno una priorita leggibile, non solo una nota di sfondo.";
  }
}

function messagePersistentKindBias(
  userMessage: string,
): NoraPersistentOperationalPriorityKind | null {
  const msg = safeLower(userMessage);

  if (includesAny(msg, ["evento", "eventi", "preventivo"])) return "event";
  if (includesAny(msg, ["staff", "turno", "turni", "squadra", "copertura"])) {
    return "staff";
  }
  if (includesAny(msg, ["riordino", "riordini", "scorte", "magazzino"])) {
    return "reorder";
  }
  if (includesAny(msg, ["haccp", "pulizie", "sanificazione", "temperature"])) {
    return "haccp";
  }
  if (includesAny(msg, ["telegram", "notifica", "notifiche", "messaggio"])) {
    return "communications";
  }
  if (includesAny(msg, ["consegna", "consegne", "reparto"])) return "delivery";
  if (includesAny(msg, ["passaggio consegne", "handover"])) return "handover";
  if (includesAny(msg, ["turno dopo", "prossimo turno", "domani"])) {
    return "next_turn";
  }

  return null;
}

function uiPersistentKindBias(
  uiContext?: AssistantUiContext | null,
): NoraPersistentOperationalPriorityKind | null {
  const pageKey = safeLower(uiContext?.pageKey);
  const moduleKey = safeLower(uiContext?.moduleKey);
  const pathname = safeLower(uiContext?.pathname);
  const combined = [pageKey, moduleKey, pathname].filter(Boolean).join(" ");

  if (combined.includes("event")) return "event";
  if (combined.includes("staff")) return "staff";
  if (combined.includes("reorder")) return "reorder";
  if (combined.includes("haccp")) return "haccp";
  if (combined.includes("notify") || combined.includes("telegram")) {
    return "communications";
  }
  if (combined.includes("service-order") || combined.includes("service_order")) {
    return "delivery";
  }
  if (combined.includes("service/end") || combined.includes("debrief")) {
    return "handover";
  }
  if (combined.includes("service/start")) return "next_turn";

  return null;
}

function buildPersistentOperationalPriority(args: {
  userMessage: string;
  uiContext?: AssistantUiContext | null;
  brainDecision?: NoraBrainDecision | null;
  grounding?: NoraOperationalAnswerGrounding | null;
  memoryItems?: MemoryContextItem[] | null;
}) {
  const items = Array.isArray(args.memoryItems) ? args.memoryItems : [];
  if (!items.length) return null;

  const messageBias = messagePersistentKindBias(args.userMessage);
  const uiBias = uiPersistentKindBias(args.uiContext ?? null);
  const lane = safeLower(args.brainDecision?.lane);
  const groundingFocus = safeLower(args.grounding?.primaryFocus);

  const candidates = items
    .map((item, index) => {
      const kind = classifyPersistentPriorityKind(item);
      if (!kind) return null;

      const sourceTitle =
        compactText(item.title) ||
        compactText(item.summary) ||
        persistentPriorityLabel(kind);
      const sourceKind = safeLower(item.kind);
      const evidence = asRecord(item.evidence);
      const savedByNora =
        sourceKind === "nora_persistent_operational_decision";

      let score = 10 - Math.min(index, 6);
      if (savedByNora) score += 4;
      if (kind === messageBias) score += 8;
      if (kind === uiBias) score += 5;
      if (kind === "handover" || kind === "next_turn") score += 2;
      if (
        lane === "director_operational" &&
        (kind === "handover" || kind === "next_turn" || kind === "staff")
      ) {
        score += 2;
      }
      if (groundingFocus && safeLower(sourceTitle).includes(groundingFocus)) {
        score += 2;
      }

      return {
        kind,
        label: persistentPriorityLabel(kind),
        sourceTitle,
        serviceDate: compactText(item.service_date) || null,
        reasonLine: buildPersistentReasonLine({ kind, sourceTitle }),
        nextKeepAliveLine: buildPersistentNextLine(kind),
        facts: [
          `persistent_priority_kind=${kind}`,
          `persistent_priority_label=${persistentPriorityLabel(kind)}`,
          `persistent_priority_source=${sourceTitle}`,
          item.service_date ? `persistent_priority_service_date=${item.service_date}` : "",
          savedByNora ? "persistent_priority_saved_by_nora=yes" : "",
          savedByNora && evidence?.decision_mode
            ? `persistent_priority_saved_decision_mode=${String(evidence.decision_mode)}`
            : "",
        ].filter(Boolean),
        score,
        savedByNora,
      } satisfies NoraPersistentOperationalPriority;
    })
    .filter((x): x is NoraPersistentOperationalPriority => !!x);

  if (!candidates.length) return null;

  return candidates.sort((a, b) => b.score - a.score)[0] || null;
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
  persistentPriority?: NoraPersistentOperationalPriority | null;
}) {
  const moduleKey = safeLower(args.uiContext?.moduleKey);
  const pageKey = safeLower(args.uiContext?.pageKey);
  const lane = safeLower(args.brainDecision?.lane);
  const persistentPriority = args.persistentPriority ?? null;

  if (persistentPriority) {
    return persistentPriority.nextKeepAliveLine;
  }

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
  memoryItems?: MemoryContextItem[] | null;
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
  const persistentPriority = buildPersistentOperationalPriority({
    userMessage: args.userMessage,
    uiContext: args.uiContext ?? null,
    brainDecision: args.brainDecision ?? null,
    grounding: args.grounding ?? null,
    memoryItems: args.memoryItems ?? null,
  });
  const futureLine = buildFutureLine({
    focus: horizonFocus,
    brainDecision: args.brainDecision ?? null,
    uiContext: args.uiContext ?? null,
    persistentPriority,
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
    ...(persistentPriority?.facts || []),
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
    persistentPriority
      ? `PRIORITA_PERSISTENTE_VIVA: ${persistentPriority.reasonLine}`
      : "",
    persistentPriority
      ? `PRIORITA_PERSISTENTE_PROSSIMO_CONTROLLO: ${persistentPriority.nextKeepAliveLine}`
      : "",
    "REGOLE",
    "- Il breve termine e cio che sblocca o protegge adesso.",
    "- Il presente e cio che va presidiato mentre il locale lavora.",
    "- Il futuro utile e cio che va lasciato pronto: consegna, follow-up, turno, evento, reparto o controllo successivo.",
    "- Se PRIORITA_PERSISTENTE_VIVA e presente, falla pesare come memoria proprietaria del locale: non trasformarla in urgenza inventata, ma non lasciarla cadere dal turno.",
    "- Se la priorita arriva da una decisione Nora salvata, trattala come continuita confermata dal sistema, non come nuovo salvataggio appena avvenuto.",
    "- Collega il futuro utile a eventi, staff, riordini, consegne o passaggio al turno dopo solo quando il segnale e davvero presente nei contesti.",
    "- Se i dati non bastano, non fare previsioni: chiedi un solo chiarimento mirato.",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    horizonFocus,
    immediateLine,
    presentLine,
    futureLine,
    persistentPriorityKind: persistentPriority?.kind || null,
    persistentPriorityLine: persistentPriority?.reasonLine || null,
    persistentPriorityNextLine: persistentPriority?.nextKeepAliveLine || null,
    persistentPrioritySavedByNora: persistentPriority?.savedByNora || false,
    promptBlock,
    facts,
  };
}
