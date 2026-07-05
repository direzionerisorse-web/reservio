/**
 * assistant_nora_request_arbitrator.ts
 *
 * Arbitrator unico della request di Nora.
 *
 * Scopo:
 * decidere, prima di chiamare qualsiasi router specialistico, che tipo
 * di richiesta sta arrivando, con quale dominio operativo e con quale
 * confidenza.
 *
 * Regole stabili:
 * - nessuna chiamata DB;
 * - nessuna scrittura;
 * - nessun side effect;
 * - deterministic-first;
 * - non sostituisce i router specialistici: li precede;
 * - predisposto per ricevere il prompt layer registry quando sarà agganciato.
 *
 * Boundary 2026-07-05:
 * TurnIntentResolver is now the primary turn-precedence layer exposed to the
 * main prompt. This arbitrator remains downstream/right-hemisphere support: it
 * shapes reasoning posture, winning-domain flavor, proactive signals, and flow
 * interpretation after the live turn has already been classified. It must not
 * override explicit command/navigation/correction/continuation precedence.
 *
 * Fonte canonica: docs/nora.canon.md
 */

export type NoraRequestKind =
  | "active_flow_continuation"
  | "prepared_action_confirmation"
  | "correction"
  | "selection"
  | "navigation"
  | "regulated_question"
  | "customer_message_request"
  | "labor_question"
  | "reservation_request"
  | "new_operational_request"
  | "general_question";

export type NoraWinningDomain =
  | "reservations"
  | "tables"
  | "staff"
  | "events"
  | "menu"
  | "haccp"
  | "service"
  | "reorder"
  | "customers"
  | "memory"
  | "docs"
  | "labor"
  | "whatsapp"
  | "director"
  | "setup"
  | "navigation"
  | "general";

export type NoraArbitrationConfidence = "low" | "medium" | "high";

export type NoraRequestArbitration = {
  version: "nora_request_arbitrator_v1";
  kind: NoraRequestKind;
  confidence: NoraArbitrationConfidence;
  winningDomain: NoraWinningDomain;
  reason: string;
  lockActiveFlow: boolean;
  requiresConfirmation: boolean;
  isRegulated: boolean;
  signals: {
    hasActiveFlow: boolean;
    activeFlowType: string | null;
    taskStateActive: boolean;
    pendingActionPresent: boolean;
    confirmationLike: boolean;
    correctionLike: boolean;
    selectionLike: boolean;
    navigationLike: boolean;
    regulatedLike: boolean;
    laborLike: boolean;
    customerMessageLike: boolean;
    reservationLike: boolean;
    operationalLike: boolean;
  };
};

export type NoraArbitratorInput = {
  userMessage: string;

  activeFlowType?: string | null;
  taskStateActive?: boolean;
  pendingAction?: string | null;

  isResetIntent?: boolean;
  isCorrectionIntent?: boolean;
  isNavigationCommand?: boolean;
  isDirectConfirmation?: boolean;

  regulatedRequest?: boolean;
  regulatedTopics?: string[];
  laborTopicDetected?: boolean;

  whatsappCommandDetected?: boolean;
  customerMessageDetected?: boolean;

  domainFromMessage?: string | null;
  domainFromPage?: string | null;
  domainFinal?: string | null;

  registryActiveLayerIds?: string[];
};

const CONFIRMATION_PATTERNS = [
  /^(sì|si|ok|okay|confermo|conferma|vai|procedi|salva|mandalo|manda|invia|pubblica|esegui|fatto|va bene|d'accordo)[\s!.]*$/i,
];

const CORRECTION_PATTERNS = [
  /\b(no|aspetta|sbagliato|non è così|ti correggo|non intendevo|non volevo dire|fermati|stop|riparti|ricominciamo|non ho detto|non stavo dicendo|non sto configurando|stai sbagliando|non è questo|anzi)\b/i,
];

const SELECTION_PATTERNS = [
  /^(la |il )?(prima|primo|seconda|secondo|terza|terzo|quarta|quarto|quinta|quinto)$/i,
  /^[1-9]\d?$/i,
];

const NAVIGATION_PATTERNS = [
  /\b(apri|aprimi|portami|vai|torna|mostra|fammi vedere|naviga|entra)\b.{0,50}\b(menu|prenotazioni|riordini|staff|clienti|turni|haccp|impostazioni|aree|cockpit|director|eventi|ordini|sala|tavoli|archivio|manuale)\b/i,
];

function normalizeText(input: unknown): string {
  return String(input ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function safeText(input: unknown): string {
  return String(input ?? "").trim();
}

function detectConfirmation(message: string): boolean {
  return CONFIRMATION_PATTERNS.some((pattern) => pattern.test(message));
}

function detectCorrection(message: string): boolean {
  return CORRECTION_PATTERNS.some((pattern) => pattern.test(message));
}

function detectSelection(message: string): boolean {
  return SELECTION_PATTERNS.some((pattern) => pattern.test(message));
}

function detectNavigation(message: string): boolean {
  return NAVIGATION_PATTERNS.some((pattern) => pattern.test(message));
}

function detectRegulated(message: string): boolean {
  return /\b(haccp|allergen[ieo]|privacy|gdpr|ccnl|contratto|busta paga|contributi|inail|nas|asl|sicurezza|licenza|permesso|normativa|legge|legale|fipe)\b/i.test(
    message,
  );
}

function detectLabor(message: string): boolean {
  return /\b(costo lavoro|assumere|assunzione|cameriere|cuoco|commis|livello|ccnl|netto|lordo|tfr|rol|ferie|tredicesima|quattordicesima|contributi|busta paga|paga)\b/i.test(
    message,
  );
}

function detectCustomerMessage(message: string): boolean {
  return /\b(whatsapp|messaggio|scrivi al cliente|manda al cliente|invia al cliente|conferma.*prenotazione|testo per il cliente|bozza cliente)\b/i.test(
    message,
  );
}

function detectReservation(message: string): boolean {
  return /\b(prenotazion[ei]|prenota|tavolo per|coperti|pax|check[- ]?in|disdire|annullare prenotazione|spostare prenotazione)\b/i.test(
    message,
  );
}

function detectOperational(message: string): boolean {
  return /\b(servizio|sala|cucina|bar|turni|staff|squadra|haccp|tavoli|area|evento|preventivo|riordino|briefing|debrief|ordini di servizio|copertura|criticità|urgenza|stasera|oggi)\b/i.test(
    message,
  );
}

function mapDomainToWinning(domain: string | null | undefined): NoraWinningDomain {
  if (!domain) return "general";

  const d = domain.toLowerCase();

  if (d.includes("reservation") || d.includes("prenotaz")) return "reservations";
  if (d.includes("table") || d.includes("tavol") || d.includes("sala")) return "tables";
  if (d.includes("staff") || d.includes("turni") || d.includes("personale")) return "staff";
  if (d.includes("event") || d.includes("evento") || d.includes("preventiv")) return "events";
  if (d.includes("menu") || d.includes("food") || d.includes("archivio")) return "menu";
  if (d.includes("haccp") || d.includes("temperatura") || d.includes("igiene")) return "haccp";
  if (d.includes("service") || d.includes("servizio") || d.includes("briefing")) return "service";
  if (d.includes("reorder") || d.includes("riordin") || d.includes("scorte")) return "reorder";
  if (d.includes("customer") || d.includes("client") || d.includes("rubrica")) return "customers";
  if (d.includes("memory") || d.includes("memoria")) return "memory";
  if (d.includes("docs") || d.includes("document") || d.includes("manuale")) return "docs";
  if (d.includes("labor") || d.includes("lavoro") || d.includes("ccnl") || d.includes("costo")) return "labor";
  if (d.includes("whatsapp") || d.includes("messaggio")) return "whatsapp";
  if (d.includes("director") || d.includes("cockpit") || d.includes("segnali")) return "director";
  if (d.includes("setup") || d.includes("impostaz") || d.includes("configur")) return "setup";
  if (d.includes("navigation") || d.includes("navigate")) return "navigation";

  return "general";
}

function buildResult(args: {
  kind: NoraRequestKind;
  confidence: NoraArbitrationConfidence;
  winningDomain: NoraWinningDomain;
  reason: string;
  lockActiveFlow: boolean;
  requiresConfirmation: boolean;
  isRegulated: boolean;
  signals: NoraRequestArbitration["signals"];
}): NoraRequestArbitration {
  return {
    version: "nora_request_arbitrator_v1",
    kind: args.kind,
    confidence: args.confidence,
    winningDomain: args.winningDomain,
    reason: args.reason,
    lockActiveFlow: args.lockActiveFlow,
    requiresConfirmation: args.requiresConfirmation,
    isRegulated: args.isRegulated,
    signals: args.signals,
  };
}

export function buildNoraRequestArbitration(
  input: NoraArbitratorInput,
): NoraRequestArbitration {
  const rawMessage = safeText(input.userMessage);
  const message = normalizeText(rawMessage);

  const activeFlowType = safeText(input.activeFlowType);
  const hasActiveFlow = activeFlowType.length > 0;
  const taskStateActive = !!input.taskStateActive;
  const pendingActionPresent = safeText(input.pendingAction).length > 0;

  const confirmationLike =
    !!input.isDirectConfirmation || detectConfirmation(message);
  const correctionLike =
    !!input.isCorrectionIntent || !!input.isResetIntent || detectCorrection(message);
  const selectionLike = detectSelection(message);
  const navigationLike =
    !!input.isNavigationCommand || detectNavigation(message);
  const laborLike = !!input.laborTopicDetected || detectLabor(message);
  const regulatedLike =
    !!input.regulatedRequest ||
    !!input.regulatedTopics?.length ||
    laborLike ||
    detectRegulated(message);
  const customerMessageLike =
    !!input.customerMessageDetected ||
    !!input.whatsappCommandDetected ||
    detectCustomerMessage(message);
  const reservationLike =
    activeFlowType.includes("reservation") || detectReservation(message);
  const operationalLike = detectOperational(message);

  const inferredDomain = mapDomainToWinning(
    input.domainFinal || input.domainFromMessage || input.domainFromPage,
  );

  const fallbackDomain =
    customerMessageLike ? "whatsapp" :
    laborLike ? "labor" :
    reservationLike ? "reservations" :
    operationalLike ? "service" :
    inferredDomain;

  const winningDomain =
    inferredDomain !== "general" ? inferredDomain : fallbackDomain;

  const signals: NoraRequestArbitration["signals"] = {
    hasActiveFlow,
    activeFlowType: hasActiveFlow ? activeFlowType : null,
    taskStateActive,
    pendingActionPresent,
    confirmationLike,
    correctionLike,
    selectionLike,
    navigationLike,
    regulatedLike,
    laborLike,
    customerMessageLike,
    reservationLike,
    operationalLike,
  };

  if (!message) {
    return buildResult({
      kind: "general_question",
      confidence: "low",
      winningDomain: "general",
      reason: "empty_message",
      lockActiveFlow: false,
      requiresConfirmation: false,
      isRegulated: false,
      signals,
    });
  }

  if (correctionLike) {
    return buildResult({
      kind: "correction",
      confidence: "high",
      winningDomain: hasActiveFlow ? winningDomain : "general",
      reason: hasActiveFlow
        ? `correction_breaks_active_flow=${activeFlowType}`
        : "correction_or_reset_intent_detected",
      lockActiveFlow: false,
      requiresConfirmation: false,
      isRegulated: false,
      signals,
    });
  }

  if (pendingActionPresent && confirmationLike) {
    return buildResult({
      kind: "prepared_action_confirmation",
      confidence: "high",
      winningDomain,
      reason: `pending_action=${input.pendingAction}_confirmed`,
      lockActiveFlow: false,
      requiresConfirmation: false,
      isRegulated: regulatedLike,
      signals,
    });
  }

  if (hasActiveFlow && selectionLike) {
    return buildResult({
      kind: "selection",
      confidence: "high",
      winningDomain,
      reason: `selection_inside_active_flow=${activeFlowType}`,
      lockActiveFlow: true,
      requiresConfirmation: false,
      isRegulated: regulatedLike,
      signals,
    });
  }

  if (hasActiveFlow && confirmationLike) {
    return buildResult({
      kind: "active_flow_continuation",
      confidence: "high",
      winningDomain,
      reason: `confirmation_inside_active_flow=${activeFlowType}`,
      lockActiveFlow: true,
      requiresConfirmation: false,
      isRegulated: regulatedLike,
      signals,
    });
  }

  if (hasActiveFlow && !navigationLike) {
    return buildResult({
      kind: "active_flow_continuation",
      confidence: taskStateActive ? "high" : "medium",
      winningDomain,
      reason: taskStateActive
        ? `active_flow_with_task_state=${activeFlowType}`
        : `active_flow_without_task_state=${activeFlowType}`,
      lockActiveFlow: true,
      requiresConfirmation: false,
      isRegulated: regulatedLike,
      signals,
    });
  }

  if (navigationLike) {
    return buildResult({
      kind: "navigation",
      confidence: "high",
      winningDomain: winningDomain === "general" ? "navigation" : winningDomain,
      reason: "navigation_command_detected",
      lockActiveFlow: false,
      requiresConfirmation: false,
      isRegulated: false,
      signals,
    });
  }

  if (laborLike) {
    return buildResult({
      kind: "labor_question",
      confidence: "high",
      winningDomain: "labor",
      reason: "labor_or_cost_of_work_topic_detected",
      lockActiveFlow: false,
      requiresConfirmation: false,
      isRegulated: true,
      signals,
    });
  }

  if (regulatedLike) {
    return buildResult({
      kind: "regulated_question",
      confidence: "high",
      winningDomain: winningDomain === "general" ? "docs" : winningDomain,
      reason: `regulated_topics=${input.regulatedTopics?.join(",") || "generic"}`,
      lockActiveFlow: false,
      requiresConfirmation: false,
      isRegulated: true,
      signals,
    });
  }

  if (customerMessageLike) {
    return buildResult({
      kind: "customer_message_request",
      confidence: "high",
      winningDomain: "whatsapp",
      reason: input.whatsappCommandDetected
        ? "whatsapp_command_detected"
        : "customer_message_request_detected",
      lockActiveFlow: false,
      requiresConfirmation: true,
      isRegulated: false,
      signals,
    });
  }

  if (reservationLike) {
    return buildResult({
      kind: "reservation_request",
      confidence: "medium",
      winningDomain: "reservations",
      reason: "reservation_like_request_detected",
      lockActiveFlow: false,
      requiresConfirmation: false,
      isRegulated: false,
      signals,
    });
  }

  if (winningDomain !== "general" || operationalLike) {
    return buildResult({
      kind: "new_operational_request",
      confidence: winningDomain !== "general" ? "medium" : "low",
      winningDomain: winningDomain !== "general" ? winningDomain : "service",
      reason: `domain_from_message_or_page=${input.domainFinal || input.domainFromMessage || input.domainFromPage || "operational_keyword"}`,
      lockActiveFlow: false,
      requiresConfirmation: false,
      isRegulated: false,
      signals,
    });
  }

  return buildResult({
    kind: "general_question",
    confidence: "low",
    winningDomain: "general",
    reason: "no_specific_signal_detected",
    lockActiveFlow: false,
    requiresConfirmation: false,
    isRegulated: false,
    signals,
  });
}

export function buildNoraArbitrationMeta(
  arbitration: NoraRequestArbitration,
): Record<string, string> {
  return {
    noraArbitratorVersion: arbitration.version,
    noraArbitratorKind: arbitration.kind,
    noraArbitratorDomain: arbitration.winningDomain,
    noraArbitratorConfidence: arbitration.confidence,
    noraArbitratorReason: arbitration.reason,
    noraArbitratorLockFlow: String(arbitration.lockActiveFlow),
    noraArbitratorRequiresConfirmation: String(arbitration.requiresConfirmation),
    noraArbitratorRegulated: String(arbitration.isRegulated),
  };
}
