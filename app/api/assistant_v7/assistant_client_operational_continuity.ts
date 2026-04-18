import type { AssistantAction } from "./1_core";
import type { AssistantUiContext } from "./assistant_nora_prompt";

type ClientOperationalRecentTurn = {
  lastUserMessage?: string;
  lastAssistantLead?: string;
  lastModuleKey?: string;
  lastPageKey?: string;
  currentIntent?: string;
  currentPriority?: string;
  lastMicroGoal?: string;
  lastRecommendedNextStep?: string;
} | null;

type ClientOperationalSnapshot = {
  flowType?: string;
  agendaKind?: string;
  agendaTopic?: string;
  taskKind?: string;
  taskDomain?: string;
  motionState?: string;
  motionTurns?: number;
  currentStep?: string;
  nextUsefulAction?: string;
  primaryPendingQuestion?: string;
  protectedDomains?: string[];
  constraintLabels?: string[];
  timeframe?: string;
  serviceMoment?: string;
  reservationFocus?: string;
  department?: string;
  setupScope?: string;
  riskLabel?: string;
} | null;

function normalizeClientContinuityText(input: unknown) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function inferClientContinuityDomain(args: {
  pageKey?: string | null;
  moduleKey?: string | null;
}) {
  const pageKey = normalizeClientContinuityText(args.pageKey);
  const moduleKey = normalizeClientContinuityText(args.moduleKey);
  const combined = [pageKey, moduleKey].filter(Boolean).join(" ");

  if (!combined) return "generic";
  if (
    combined.includes("reservation") ||
    combined.includes("prenot") ||
    combined.includes("calendar") ||
    combined.includes("calendario") ||
    combined.includes("checkin") ||
    combined.includes("customer") ||
    combined.includes("cliente") ||
    combined.includes("table") ||
    combined.includes("tavoli")
  ) {
    return "front_of_house";
  }

  if (
    combined.includes("setup") ||
    combined.includes("settings") ||
    combined.includes("config") ||
    combined.includes("anagrafica") ||
    combined.includes("team access") ||
    combined.includes("access")
  ) {
    return "setup";
  }

  if (
    combined.includes("staff") ||
    combined.includes("service") ||
    combined.includes("cockpit") ||
    combined.includes("briefing") ||
    combined.includes("debrief") ||
    combined.includes("reorder")
  ) {
    return "operations";
  }

  if (combined.includes("director")) return "director";
  if (combined.includes("doc") || combined.includes("manuale")) return "docs";
  if (combined.includes("analytic")) return "analytics";
  if (combined.includes("event")) return "events";
  if (combined.includes("haccp")) return "haccp";

  return "generic";
}

function isClientContinuityFollowUpMessage(input: unknown) {
  const text = normalizeClientContinuityText(input);
  if (!text) return false;

  const tokens = text.split(" ").filter(Boolean);
  if (text.length <= 72 || tokens.length <= 11) return true;

  return (
    /\b(ok|okay|va bene|perfetto|si|sì|vai|procedi|continua|andiamo|fallo|fai tu|esatto|giusto|bene|ora|adesso)\b/.test(
      text,
    ) ||
    /\b(non|anzi|correggo|riparti|riprendiamo|da qui|come detto|quello di prima|quella di prima)\b/.test(
      text,
    )
  );
}

export function buildClientOperationalContinuityPromptBlock(
  recentTurn?: ClientOperationalRecentTurn,
) {
  if (!recentTurn || typeof recentTurn !== "object") return "";

  const currentPriority = String(recentTurn.currentPriority || "").trim();
  const currentIntent = String(recentTurn.currentIntent || "").trim();
  const lastMicroGoal = String(recentTurn.lastMicroGoal || "").trim();
  const lastRecommendedNextStep = String(
    recentTurn.lastRecommendedNextStep || "",
  ).trim();
  const lastAssistantLead = String(recentTurn.lastAssistantLead || "").trim();
  const lastUserMessage = String(recentTurn.lastUserMessage || "").trim();
  const lastModuleKey = String(recentTurn.lastModuleKey || "").trim();
  const lastPageKey = String(recentTurn.lastPageKey || "").trim();

  const lines = [
    currentPriority ? `- Priorita aperta: ${currentPriority}` : "",
    currentIntent ? `- Intento in corso: ${currentIntent}` : "",
    lastMicroGoal ? `- Micro-obiettivo dichiarato: ${lastMicroGoal}` : "",
    lastRecommendedNextStep
      ? `- Ultima direzione data da Nora: ${lastRecommendedNextStep}`
      : "",
    !lastRecommendedNextStep && lastAssistantLead
      ? `- Ultima direzione data da Nora: ${lastAssistantLead}`
      : "",
    lastUserMessage ? `- Ultimo messaggio utile utente: ${lastUserMessage}` : "",
    lastModuleKey ? `- Modulo aperto prima: ${lastModuleKey}` : "",
    lastPageKey ? `- Schermata aperta prima: ${lastPageKey}` : "",
  ].filter(Boolean);

  if (!lines.length) return "";

  return [
    "CONTINUITA_OPERATIVA_BREVE_CLIENT",
    "- Se il messaggio attuale e coerente con questi segnali, riprendi il filo senza rifare domande gia chiarite.",
    "- Se il pathname o il modulo attuale cambiano ma il messaggio sembra prosecuzione, non lasciare che la schermata nuova cancelli il filo operativo gia vivo.",
    "- Usa questo blocco solo come memoria breve di continuita, non come verita assoluta.",
    ...lines,
  ].join("\n");
}

export function buildClientOperationalSnapshotPromptBlock(
  snapshot?: ClientOperationalSnapshot,
) {
  if (!snapshot || typeof snapshot !== "object") return "";

  const lines = [
    snapshot.taskKind ? `- Blocco operativo aperto: ${snapshot.taskKind}` : "",
    snapshot.taskDomain ? `- Dominio aperto: ${snapshot.taskDomain}` : "",
    snapshot.motionState ? `- Stato del blocco: ${snapshot.motionState}` : "",
    typeof snapshot.motionTurns === "number"
      ? `- Turni senza sblocco: ${snapshot.motionTurns}`
      : "",
    snapshot.currentStep ? `- Step corrente: ${snapshot.currentStep}` : "",
    snapshot.nextUsefulAction
      ? `- Prossima azione utile: ${snapshot.nextUsefulAction}`
      : "",
    snapshot.primaryPendingQuestion
      ? `- Punto ancora da chiudere: ${snapshot.primaryPendingQuestion}`
      : "",
    snapshot.timeframe ? `- Tempo attivo: ${snapshot.timeframe}` : "",
    snapshot.serviceMoment ? `- Servizio attivo: ${snapshot.serviceMoment}` : "",
    snapshot.reservationFocus
      ? `- Focus prenotazioni: ${snapshot.reservationFocus}`
      : "",
    snapshot.department ? `- Reparto attivo: ${snapshot.department}` : "",
    snapshot.setupScope ? `- Pezzo setup aperto: ${snapshot.setupScope}` : "",
    snapshot.riskLabel ? `- Rischio da tenere vivo: ${snapshot.riskLabel}` : "",
    Array.isArray(snapshot.constraintLabels) && snapshot.constraintLabels.length
      ? `- Vincoli vivi: ${snapshot.constraintLabels.join(" | ")}`
      : "",
    Array.isArray(snapshot.protectedDomains) && snapshot.protectedDomains.length
      ? `- Domini da non mischiare: ${snapshot.protectedDomains.join(", ")}`
      : "",
  ].filter(Boolean);

  if (!lines.length) return "";

  return [
    "STATO_OPERATIVO_STRUTTURATO_CLIENT",
    "- Questo blocco descrive il lavoro aperto in modo compatto: usalo per restare sul punto e non diluire la risposta.",
    "- Se il messaggio nuovo e coerente, mantieni step, vincoli e prossima azione del blocco aperto.",
    "- Se il messaggio cambia davvero dominio, puoi uscire da questo blocco solo se il cambio e netto.",
    ...lines,
  ].join("\n");
}

export function buildClientOperationalSnapshotRecoveryDecision(args: {
  userMessage: string;
  snapshot?: ClientOperationalSnapshot;
  activeFlowType?: string | null;
  existingData?: Record<string, unknown> | null;
  uiContext?: AssistantUiContext | null;
}) {
  const snapshot = args.snapshot;
  if (!snapshot || typeof snapshot !== "object") return null;
  if (!isClientContinuityFollowUpMessage(args.userMessage)) return null;

  const motionState = normalizeClientContinuityText(snapshot.motionState);
  if (motionState !== "stalled" && motionState !== "stuck") return null;

  const pendingQuestion = String(snapshot.primaryPendingQuestion || "").trim();
  const nextUsefulAction = String(snapshot.nextUsefulAction || "").trim();
  const riskLabel = String(snapshot.riskLabel || "").trim();
  const currentStep = String(snapshot.currentStep || "").trim();
  const taskKind = String(snapshot.taskKind || "").trim();
  const taskDomain = normalizeClientContinuityText(snapshot.taskDomain);
  const timeframe = normalizeClientContinuityText(snapshot.timeframe);
  const serviceMoment = normalizeClientContinuityText(snapshot.serviceMoment);
  const reservationFocus = normalizeClientContinuityText(snapshot.reservationFocus);
  const department = normalizeClientContinuityText(snapshot.department);
  const setupScope = normalizeClientContinuityText(snapshot.setupScope);
  const motionTurns =
    typeof snapshot.motionTurns === "number" && Number.isFinite(snapshot.motionTurns)
      ? Math.max(0, snapshot.motionTurns)
      : 0;

  if (!pendingQuestion && !nextUsefulAction) return null;

  const domainLead =
    taskKind || taskDomain
      ? `Restiamo dentro ${taskKind || taskDomain} senza cambiare binario.`
      : "Restiamo sul blocco operativo gia aperto senza cambiare binario.";
  const stepLead = currentStep ? `Lo step vivo e ${currentStep}.` : "";
  const riskLead = riskLabel
    ? `Il rischio da tenere vivo qui e ${riskLabel}.`
    : "";
  const pathname = normalizeClientContinuityText(args.uiContext?.pathname);
  const pageKey = normalizeClientContinuityText(args.uiContext?.pageKey);
  const moduleKey = normalizeClientContinuityText(args.uiContext?.moduleKey);
  const uiIsDirector =
    pathname.includes("/admin/director") ||
    pageKey.includes("director") ||
    moduleKey.includes("director");
  const staffScope = [department, timeframe, serviceMoment].filter(Boolean).join(" ");
  const reservationScope = [reservationFocus, timeframe, serviceMoment]
    .filter(Boolean)
    .join(" ");
  const setupScopeLabel =
    setupScope === "identity"
      ? "anagrafica del locale"
      : setupScope === "areas_tables"
        ? "sale e tavoli"
        : setupScope === "booking_rules"
          ? "regole prenotazioni"
          : setupScope === "team_access"
            ? "accessi squadra"
            : "";
  const maneuverLead =
    taskDomain === "setup"
      ? uiIsDirector
        ? setupScopeLabel
          ? `Dal Director teniamo il quadro, ma la manovra vera resta su ${setupScopeLabel}.`
          : "Dal Director teniamo il quadro, ma la manovra vera resta sul setup aperto."
        : setupScopeLabel
          ? `Restiamo su ${setupScopeLabel} senza saltare ad altro.`
          : "Restiamo sul setup aperto senza saltare ad altro."
      : taskDomain === "staff"
        ? uiIsDirector
          ? staffScope
            ? `Il Director qui ci serve solo come regia: la mossa vera resta sulla squadra ${staffScope}.`
            : "Il Director qui ci serve solo come regia: la mossa vera resta sulla squadra."
          : staffScope
            ? `Restiamo sulla squadra ${staffScope} senza cambiare binario.`
            : "Restiamo sulla squadra senza cambiare binario."
        : taskDomain === "reservations"
          ? uiIsDirector
            ? reservationScope
              ? `Il Director qui ci aiuta a leggere la pressione, ma la mossa vera resta su ${reservationScope}.`
              : "Il Director qui ci aiuta a leggere la pressione, ma la mossa vera resta sulle prenotazioni aperte."
            : reservationScope
              ? `Restiamo su ${reservationScope} senza riaprire altri moduli.`
              : "Restiamo sulle prenotazioni aperte senza riaprire altri moduli."
          : taskDomain === "operations" && uiIsDirector
            ? "Usiamo il Director solo per tenere il polso, ma chiudiamo prima il blocco operativo aperto."
            : domainLead;
  const stuckLead =
    motionState === "stuck"
      ? motionTurns >= 4
        ? `Qui siamo fermi sullo stesso punto da ${motionTurns} passaggi.`
        : "Qui ci stiamo incartando sullo stesso punto."
      : "Qui il blocco non si sta sbloccando da solo.";

  const answer = pendingQuestion
    ? [
        stuckLead,
        maneuverLead,
        stepLead,
        `Chiudiamo prima questo nodo: ${pendingQuestion}`,
        riskLead,
        "Appena mi dai questo pezzo, ripartiamo senza allargare il perimetro.",
      ]
        .filter(Boolean)
        .join(" ")
    : [
        stuckLead,
        maneuverLead,
        stepLead,
        `Non allarghiamo adesso: facciamo solo questa mossa: ${nextUsefulAction}`,
        riskLead,
      ]
        .filter(Boolean)
        .join(" ");

  return {
    answer,
    action: { type: "none" } as AssistantAction,
    flowSuggested:
      args.activeFlowType && args.existingData
        ? {
            type: args.activeFlowType,
            data: args.existingData,
          }
        : undefined,
    reason: pendingQuestion
      ? `client_operational_snapshot_${motionState}_pending_question`
      : `client_operational_snapshot_${motionState}_next_action`,
  };
}

export function buildClientOperationalLaneBias(args: {
  recentTurn?: {
    currentIntent?: string;
    currentPriority?: string;
    lastMicroGoal?: string;
    lastRecommendedNextStep?: string;
    lastModuleKey?: string;
    lastPageKey?: string;
  } | null;
  uiContext?: AssistantUiContext | null;
  userMessage: string;
  currentLane: string;
  operationalSituationalQuestion: boolean;
  shouldPreferOperationalReply: boolean;
  isReservationIntentNow: boolean;
  taskStateLaneActive: boolean;
  lightOperationalLaneActive: boolean;
  hasClientContinuityPromptBlock: boolean;
}) {
  if (
    args.isReservationIntentNow ||
    args.taskStateLaneActive ||
    args.lightOperationalLaneActive ||
    !args.hasClientContinuityPromptBlock
  ) {
    return null;
  }

  if (
    args.currentLane !== "docs_help_reply" &&
    args.currentLane !== "llm_general_reply"
  ) {
    return null;
  }

  const recentTurn = args.recentTurn;
  if (!recentTurn || typeof recentTurn !== "object") return null;

  const continuityAnchorCount = [
    recentTurn.currentPriority,
    recentTurn.currentIntent,
    recentTurn.lastMicroGoal,
    recentTurn.lastRecommendedNextStep,
  ]
    .map((item) => String(item || "").trim())
    .filter(Boolean).length;

  if (continuityAnchorCount < 2 && !String(recentTurn.currentPriority || "").trim()) {
    return null;
  }

  const currentDomain = inferClientContinuityDomain({
    pageKey: args.uiContext?.pageKey || null,
    moduleKey: args.uiContext?.moduleKey || null,
  });
  const previousDomain = inferClientContinuityDomain({
    pageKey: recentTurn.lastPageKey || null,
    moduleKey: recentTurn.lastModuleKey || null,
  });
  const followUpLike = isClientContinuityFollowUpMessage(args.userMessage);
  const crossDomainShift =
    currentDomain !== "generic" &&
    previousDomain !== "generic" &&
    currentDomain !== previousDomain;
  const uiMayDistractFromThread =
    currentDomain === "docs" ||
    currentDomain === "analytics" ||
    currentDomain === "generic";

  const shouldBias =
    args.operationalSituationalQuestion ||
    args.shouldPreferOperationalReply ||
    (followUpLike && uiMayDistractFromThread) ||
    (followUpLike && crossDomainShift);

  if (!shouldBias) return null;

  const reason =
    followUpLike && crossDomainShift
      ? "client_operational_continuity_bias_cross_module_followup"
      : followUpLike && uiMayDistractFromThread
        ? "client_operational_continuity_bias_against_ui_drift"
        : "client_operational_continuity_bias_against_docs_fallback";

  return {
    preferredLane: "local_operational_reply" as const,
    reason,
    currentDomain,
    previousDomain,
  };
}
