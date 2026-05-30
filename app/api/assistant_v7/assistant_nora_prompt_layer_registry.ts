/**
 * assistant_nora_prompt_layer_registry.ts
 *
 * Registro runtime dei layer prompt di Nora.
 *
 * Scopo:
 * decidere quali blocchi entrano nel prompt, perché sono attivi e quali
 * restano spenti per evitare sovrapposizione, rumore e "bosco" di regole
 * concorrenti.
 *
 * Regole stabili:
 * - identity è sempre attivo: è il distillato breve da docs/nora.canon.md;
 * - ogni layer deve avere un motivo concreto per essere attivo;
 * - i rehearsal non entrano nel runtime normale;
 * - questo file non chiama DB, non scrive memoria, non modifica flow;
 * - buildNoraLayerInputFromContext è il punto di ingresso consigliato:
 *   legge segnali runtime già calcolati e produce input registry deterministico.
 *
 * File correlati da non duplicare:
 * - assistant_nora_identity.ts
 * - assistant_nora_local_voice.ts
 * - assistant_nora_collaborative_voice.ts
 * - assistant_nora_visible_language_guard.ts
 * - assistant_nora_final_voice_guard.ts
 *
 * Fonte canonica: docs/nora.canon.md
 */

export type NoraPromptLayerId =
  | "identity"
  | "memory"
  | "source_governance"
  | "regulated_response"
  | "whatsapp_presence"
  | "labor_cost"
  | "director_response"
  | "hospitality_support"
  | "local_voice"
  | "conversation_continuity"
  | "task_state"
  | "operational_grounding"
  | "rehearsal";

export type NoraPromptLayerDomain =
  | "always"
  | "memory"
  | "sources"
  | "regulated"
  | "customer_message"
  | "labor"
  | "director"
  | "hospitality"
  | "voice"
  | "continuity"
  | "task"
  | "operations"
  | "test_only";

export type NoraPromptLayerDecision = {
  id: NoraPromptLayerId;
  domain: NoraPromptLayerDomain;
  active: boolean;
  reason: string;
};

export type NoraPromptLayerRegistryInput = {
  isCustomerMessageRequest?: boolean;
  isWhatsAppRequest?: boolean;
  isLaborRequest?: boolean;
  isRegulatedRequest?: boolean;
  hasGovernedSources?: boolean;
  hasMemoryContext?: boolean;
  hasActiveFlow?: boolean;
  hasTaskState?: boolean;
  hasOperationalSignals?: boolean;
  hasDirectorContext?: boolean;
  needsHospitalitySupport?: boolean;
  needsLocalVoice?: boolean;
  includeRehearsalLayers?: boolean;
};

export type NoraPromptLayerRegistryResult = {
  version: "nora_prompt_layer_registry_v1";
  layers: NoraPromptLayerDecision[];
  activeLayerIds: NoraPromptLayerId[];
  inactiveLayerIds: NoraPromptLayerId[];
  auditSummary: string;
};

/**
 * Segnali già prodotti dal runtime esistente.
 *
 * Tutti i campi sono opzionali:
 * se un segnale non è ancora agganciato, resta undefined e il layer
 * corrispondente resta spento per default.
 *
 * Questo tipo non deve chiamare direttamente altri helper.
 * Serve solo come contratto leggero tra runtime esistente e registry.
 */
export type NoraRuntimeSignals = {
  /**
   * Fonti e temi regolati.
   * Da alimentare con detector/regole già presenti su fonti governate,
   * temi regolati, AI Docs, CCNL, HACCP, allergeni, privacy.
   */
  regulatedRequest?: boolean;
  sourceBacked?: boolean;
  regulatedTopics?: string[];

  /**
   * Memoria.
   * Da alimentare con memoria tenant-safe, memoria giorno,
   * correzioni recenti, preferenze operative o memoria stile.
   */
  hasMemoryItems?: boolean;
  hasStyleMemory?: boolean;
  hasCorrections?: boolean;

  /**
   * Flow e task.
   * Da alimentare con active flow, task state, agenda o continuità operativa.
   */
  activeFlowType?: string | null;
  taskStateActive?: boolean;

  /**
   * Director e segnali operativi.
   * Da alimentare con Director context, card, segnali live o pressione operativa.
   */
  directorCardsPresent?: boolean;
  operationalSignalsPresent?: boolean;

  /**
   * Canali e messaggi cliente.
   * Da alimentare con comandi WhatsApp, bozza cliente o richiesta messaggio.
   */
  whatsappCommandDetected?: boolean;
  customerMessageDetected?: boolean;

  /**
   * Topic specifici.
   * Da alimentare con detector lavoro/CCNL/costo lavoro,
   * contesto hospitality o voce locale quando già disponibile.
   */
  laborTopicDetected?: boolean;
  hospitalityContextActive?: boolean;
  localVoiceContextActive?: boolean;

  /**
   * Test/audit.
   * Da usare solo in test o audit espliciti, mai nel runtime normale.
   */
  includeRehearsalLayers?: boolean;
};

/**
 * Costruisce il NoraPromptLayerRegistryInput dai segnali reali del runtime.
 *
 * È il punto di ingresso consigliato:
 * invece di impostare molti booleani sparsi nel codice chiamante,
 * passa qui i segnali già calcolati e lascia decidere al registry.
 */
export function buildNoraLayerInputFromContext(
  signals: NoraRuntimeSignals = {},
): NoraPromptLayerRegistryInput {
  const activeFlowType = String(signals.activeFlowType || "").trim();

  const hasMemoryContext =
    !!signals.hasMemoryItems ||
    !!signals.hasStyleMemory ||
    !!signals.hasCorrections;

  const hasGovernedSources = !!signals.sourceBacked;

  const isRegulatedRequest =
    !!signals.regulatedRequest ||
    !!(signals.regulatedTopics && signals.regulatedTopics.length > 0);

  const isWhatsAppRequest = !!signals.whatsappCommandDetected;

  const isCustomerMessageRequest =
    !!signals.customerMessageDetected || isWhatsAppRequest;

  const isLaborRequest = !!signals.laborTopicDetected;

  const hasActiveFlow = activeFlowType.length > 0;

  const hasTaskState = !!signals.taskStateActive;

  const hasOperationalSignals =
    !!signals.operationalSignalsPresent || !!signals.directorCardsPresent;

  const hasDirectorContext = !!signals.directorCardsPresent;

  const needsHospitalitySupport = !!signals.hospitalityContextActive;

  const needsLocalVoice = !!signals.localVoiceContextActive;

  const includeRehearsalLayers = !!signals.includeRehearsalLayers;

  return {
    isCustomerMessageRequest,
    isWhatsAppRequest,
    isLaborRequest,
    isRegulatedRequest,
    hasGovernedSources,
    hasMemoryContext,
    hasActiveFlow,
    hasTaskState,
    hasOperationalSignals,
    hasDirectorContext,
    needsHospitalitySupport,
    needsLocalVoice,
    includeRehearsalLayers,
  };
}

function decideLayer(args: {
  id: NoraPromptLayerId;
  domain: NoraPromptLayerDomain;
  active: boolean;
  activeReason: string;
  inactiveReason: string;
}): NoraPromptLayerDecision {
  return {
    id: args.id,
    domain: args.domain,
    active: args.active,
    reason: args.active ? args.activeReason : args.inactiveReason,
  };
}

export function buildNoraPromptLayerRegistry(
  input: NoraPromptLayerRegistryInput = {},
): NoraPromptLayerRegistryResult {
  const isCustomerMessageRequest = !!input.isCustomerMessageRequest;
  const isWhatsAppRequest = !!input.isWhatsAppRequest;
  const isLaborRequest = !!input.isLaborRequest;
  const isRegulatedRequest = !!input.isRegulatedRequest;
  const hasGovernedSources = !!input.hasGovernedSources;
  const hasMemoryContext = !!input.hasMemoryContext;
  const hasActiveFlow = !!input.hasActiveFlow;
  const hasTaskState = !!input.hasTaskState;
  const hasOperationalSignals = !!input.hasOperationalSignals;
  const hasDirectorContext = !!input.hasDirectorContext;
  const needsHospitalitySupport = !!input.needsHospitalitySupport;
  const needsLocalVoice = !!input.needsLocalVoice;
  const includeRehearsalLayers = !!input.includeRehearsalLayers;

  const layers: NoraPromptLayerDecision[] = [
    decideLayer({
      id: "identity",
      domain: "always",
      active: true,
      activeReason: "identity_runtime_is_always_the_short_canon_distillate",
      inactiveReason: "identity_runtime_should_not_be_disabled",
    }),
    decideLayer({
      id: "memory",
      domain: "memory",
      active: hasMemoryContext,
      activeReason: "memory_context_available_and_relevant",
      inactiveReason: "no_relevant_memory_context",
    }),
    decideLayer({
      id: "source_governance",
      domain: "sources",
      active: hasGovernedSources || isRegulatedRequest,
      activeReason: hasGovernedSources
        ? "governed_sources_available"
        : "regulated_request_requires_source_discipline",
      inactiveReason: "no_governed_sources_or_regulated_request",
    }),
    decideLayer({
      id: "regulated_response",
      domain: "regulated",
      active: isRegulatedRequest,
      activeReason: "regulated_topic_requires_prudence_and_source_boundaries",
      inactiveReason: "request_is_not_regulated",
    }),
    decideLayer({
      id: "whatsapp_presence",
      domain: "customer_message",
      active: isWhatsAppRequest || isCustomerMessageRequest,
      activeReason: isWhatsAppRequest
        ? "whatsapp_command_or_message_request_detected"
        : "customer_message_request_detected",
      inactiveReason: "no_customer_message_or_whatsapp_request",
    }),
    decideLayer({
      id: "labor_cost",
      domain: "labor",
      active: isLaborRequest,
      activeReason: "labor_or_cost_of_work_topic_detected",
      inactiveReason: "request_is_not_about_labor_or_cost_of_work",
    }),
    decideLayer({
      id: "director_response",
      domain: "director",
      active: hasDirectorContext || hasOperationalSignals,
      activeReason: hasDirectorContext
        ? "director_context_available"
        : "operational_signals_available",
      inactiveReason: "no_director_context_or_operational_signals",
    }),
    decideLayer({
      id: "hospitality_support",
      domain: "hospitality",
      active: needsHospitalitySupport,
      activeReason: "hospitality_context_active_for_this_request",
      inactiveReason: "hospitality_support_not_needed",
    }),
    decideLayer({
      id: "local_voice",
      domain: "voice",
      active: needsLocalVoice,
      activeReason: "local_voice_context_active_for_this_request",
      inactiveReason: "local_voice_not_needed",
    }),
    decideLayer({
      id: "conversation_continuity",
      domain: "continuity",
      active: hasActiveFlow,
      activeReason: "active_flow_requires_continuity",
      inactiveReason: "no_active_flow_to_continue",
    }),
    decideLayer({
      id: "task_state",
      domain: "task",
      active: hasTaskState,
      activeReason: "task_state_active_and_relevant",
      inactiveReason: "no_relevant_task_state",
    }),
    decideLayer({
      id: "operational_grounding",
      domain: "operations",
      active: hasOperationalSignals,
      activeReason: "operational_signals_available",
      inactiveReason: "no_operational_signals_available",
    }),
    decideLayer({
      id: "rehearsal",
      domain: "test_only",
      active: includeRehearsalLayers,
      activeReason: "rehearsal_layers_explicitly_enabled_for_test_or_audit",
      inactiveReason: "rehearsal_layers_disabled_in_normal_runtime",
    }),
  ];

  const activeLayerIds = layers
    .filter((layer) => layer.active)
    .map((layer) => layer.id);

  const inactiveLayerIds = layers
    .filter((layer) => !layer.active)
    .map((layer) => layer.id);

  return {
    version: "nora_prompt_layer_registry_v1",
    layers,
    activeLayerIds,
    inactiveLayerIds,
    auditSummary: `active_layers=${activeLayerIds.join(",") || "none"}; inactive_layers=${inactiveLayerIds.join(",") || "none"}`,
  };
}

/**
 * Meta da includere nei log della request per tracciabilità audit.
 * Non contiene dati cliente, tenant o contenuti sensibili.
 */
export function buildNoraPromptLayerRegistryMeta(
  registry: NoraPromptLayerRegistryResult,
): Record<string, string> {
  return {
    noraPromptLayerRegistryVersion: registry.version,
    noraPromptLayerRegistryActiveLayers: registry.activeLayerIds.join(","),
    noraPromptLayerRegistryInactiveLayers: registry.inactiveLayerIds.join(","),
    noraPromptLayerRegistryAudit: registry.auditSummary,
  };
}