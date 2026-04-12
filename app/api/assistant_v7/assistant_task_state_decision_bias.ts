import type { NoraTaskStateV1 } from "./assistant_task_state";

export type TaskStateDecisionBias = {
  shouldForceContinuationDecision: boolean;
  promptBlock: string;
  reason: string;
};

function normalizeTaskStateDecisionText(input: unknown): string {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function taskStateTargetDayLabel(input: unknown): string {
  const target = String(input || "").trim();
  const match = target.match(/\/admin\/staff\/day\/(\d{4}-\d{2}-\d{2})/i);
  if (!match?.[1]) return "";
  const [, year, month, day] = match[1].match(/^(\d{4})-(\d{2})-(\d{2})$/) || [];
  if (!year || !month || !day) return "";
  return `${day}/${month}`;
}

function isShortContinuationSignal(text: string): boolean {
  if (!text) return false;
  const tokens = text.split(" ").filter(Boolean);
  return text.length <= 56 || tokens.length <= 9;
}

function isAffirmativeContinuation(text: string): boolean {
  if (!text) return false;

  return (
    /\b(ok|okay|va bene|perfetto|si|sì|vai|procedi|continua|andiamo|fallo|fai tu|ci sta|esatto|giusto|bene|adesso|ora)\b/.test(
      text,
    ) ||
    /^(ok|vai|procedi|continua|andiamo|si|sì)$/i.test(text)
  );
}

function hasStaffPlanningOperationalDraft(taskState: NoraTaskStateV1) {
  const liveDemand =
    taskState.collectedFacts.liveDemand &&
    typeof taskState.collectedFacts.liveDemand === "object"
      ? (taskState.collectedFacts.liveDemand as Record<string, unknown>)
      : null;
  if (!liveDemand) return false;

  return !!(
    (liveDemand.staffingDraft && typeof liveDemand.staffingDraft === "object") ||
    (liveDemand.writeAssistPlan &&
      typeof liveDemand.writeAssistPlan === "object") ||
    (liveDemand.finalPlanDecision &&
      typeof liveDemand.finalPlanDecision === "object")
  );
}

function isBlockingPendingQuestion(taskState: NoraTaskStateV1, questionKey: string) {
  if (taskState.taskKind === "staff_planning") {
    if (questionKey === "department_optional") return false;

    if (questionKey === "service_moment") {
      return !(
        taskState.entityRef?.serviceMoment === "lunch" ||
        taskState.entityRef?.serviceMoment === "dinner" ||
        taskState.entityRef?.serviceMoment === "full_day" ||
        hasStaffPlanningOperationalDraft(taskState)
      );
    }

    if (questionKey === "planning_basis") {
      return !(
        taskState.collectedFacts.planningBasis === "booked" ||
        taskState.collectedFacts.planningBasis === "standard" ||
        hasStaffPlanningOperationalDraft(taskState)
      );
    }

    if (questionKey === "timeframe") {
      return !(
        taskState.entityRef?.timeframe === "today" ||
        taskState.entityRef?.timeframe === "tomorrow" ||
        taskState.entityRef?.timeframe === "week" ||
        typeof taskState.entityRef?.date === "string"
      );
    }
  }

  if (taskState.taskKind === "restaurant_setup" && questionKey === "setup_next_block") {
    return false;
  }

  if (taskState.taskKind === "reservation_management" && questionKey === "timeframe") {
    return !(
      taskState.entityRef?.timeframe === "today" ||
      taskState.entityRef?.timeframe === "tomorrow" ||
      taskState.entityRef?.timeframe === "week" ||
      typeof taskState.entityRef?.date === "string"
    );
  }

  return true;
}

function buildPromptBlock(taskState: NoraTaskStateV1) {
  const primaryPendingQuestion = taskState.pendingQuestions.find(
    (question) => question.required && isBlockingPendingQuestion(taskState, question.key),
  );
  const missingSignalLine = primaryPendingQuestion
    ? `- segnale_mancante_prioritario: ${primaryPendingQuestion.key}`
    : "";
  const plannerReviewStage =
    typeof taskState.nextUsefulAction.payload?.plannerReviewStage === "string"
      ? taskState.nextUsefulAction.payload.plannerReviewStage
      : "";
  const plannerReviewTargetDay = taskStateTargetDayLabel(
    taskState.nextUsefulAction.payload?.target,
  );
  const plannerReviewWillApply =
    typeof taskState.nextUsefulAction.payload?.reviewWillApplyCount === "number"
      ? taskState.nextUsefulAction.payload.reviewWillApplyCount
      : null;
  const plannerReviewConfirm =
    typeof taskState.nextUsefulAction.payload?.reviewConfirmCount === "number"
      ? taskState.nextUsefulAction.payload.reviewConfirmCount
      : null;
  const plannerReviewDeptLine =
    typeof taskState.nextUsefulAction.payload?.reviewDeptId === "string" &&
    taskState.nextUsefulAction.payload.reviewDeptId.trim()
      ? "- review_planner_reparto_attivo: si"
      : "";
  const plannerReviewTargetLine = plannerReviewTargetDay
    ? `- review_planner_giorno: ${plannerReviewTargetDay}`
    : "";
  const plannerReviewModeLine =
    taskState.nextUsefulAction.kind === "prepare" ||
    taskState.nextUsefulAction.kind === "navigate"
      ? `- review_planner_modalita: ${taskState.nextUsefulAction.kind}`
      : "";
  const plannerReviewCountsLine =
    plannerReviewWillApply != null || plannerReviewConfirm != null
      ? `- review_planner_numeri: pronte=${plannerReviewWillApply ?? 0}, conferme=${plannerReviewConfirm ?? 0}`
      : "";
  const plannerReviewStageLine =
    plannerReviewStage === "review_in_progress" ||
    plannerReviewStage === "review_ready_to_close" ||
    plannerReviewStage === "partial_apply_pending_confirm"
      ? `- review_planner_stato: ${plannerReviewStage}`
      : "";
  const reservationTimeframe =
    taskState.taskKind === "reservation_management" &&
    (taskState.entityRef?.timeframe === "today" ||
      taskState.entityRef?.timeframe === "tomorrow" ||
      taskState.entityRef?.timeframe === "week")
      ? String(taskState.entityRef?.timeframe)
      : "";
  const reservationServiceMoment =
    taskState.taskKind === "reservation_management" &&
    (taskState.entityRef?.serviceMoment === "lunch" ||
      taskState.entityRef?.serviceMoment === "dinner" ||
      taskState.entityRef?.serviceMoment === "full_day")
      ? String(taskState.entityRef?.serviceMoment)
      : "";
  const reservationFocus =
    taskState.taskKind === "reservation_management" &&
    (taskState.entityRef?.reservationFocus === "reservations" ||
      taskState.entityRef?.reservationFocus === "calendar" ||
      taskState.entityRef?.reservationFocus === "checkin" ||
      taskState.entityRef?.reservationFocus === "customers")
      ? String(taskState.entityRef?.reservationFocus)
      : "";
  const reservationFocusDomainLine = reservationFocus
    ? `- prenotazioni_focus_modulo: ${reservationFocus}`
    : "";
  const reservationFocusLine = reservationTimeframe
    ? `- prenotazioni_focus_tempo: ${reservationTimeframe}`
    : "";
  const reservationServiceLine = reservationServiceMoment
    ? `- prenotazioni_focus_servizio: ${reservationServiceMoment}`
    : "";
  const tableFocusLine =
    taskState.taskKind === "table_management"
      ? "- tavoli_focus_attivo: sala_e_mappa_tavoli"
      : "";

  return [
    "DECISIONE_LAVORO_APERTO:",
    `- step_corrente: ${String(taskState.currentStep || "").trim() || "filo_aperto"}`,
    missingSignalLine,
    plannerReviewStageLine,
    plannerReviewTargetLine,
    plannerReviewModeLine,
    plannerReviewCountsLine,
    plannerReviewDeptLine,
    reservationFocusDomainLine,
    reservationFocusLine,
    reservationServiceLine,
    tableFocusLine,
    `- prossima_azione_utile: ${String(taskState.nextUsefulAction.label || "").trim() || "mantieni il filo aperto"}`,
    "- Questo stato non e solo memoria: decide il prossimo passo utile da chiudere adesso.",
    "- Se manca un segnale richiesto, chiedi quello e non allargare la risposta.",
    plannerReviewStageLine
      ? plannerReviewTargetDay
        ? "- Se la review Nora e gia aperta sul planner, resta su quel giorno e su quel reparto senza riaprire orientamenti generici."
        : "- Se la review Nora e gia aperta sul planner, resta su quel reparto e non riaprire orientamenti generici."
      : "",
    plannerReviewStage === "review_ready_to_close" &&
    taskState.nextUsefulAction.kind === "prepare"
      ? "- Se review_planner_modalita e prepare, comportati come se fossi gia dentro il planner: non proporre navigate e nomina subito quante righe pronte si chiudono adesso."
      : "",
    plannerReviewStage === "review_ready_to_close" &&
    taskState.nextUsefulAction.kind === "navigate"
      ? "- Se review_planner_modalita e navigate, riporta subito al planner corretto con giorno/reparto e nomina quante righe pronte si chiudono appena arrivi."
      : "",
    plannerReviewStage === "partial_apply_pending_confirm"
      ? "- Se ci sono conferme residue, parla solo delle righe da confermare e non mescolare questo stato con la chiusura finale."
      : "",
    taskState.taskKind === "reservation_management" && reservationTimeframe
      ? "- Se il tempo prenotazioni e gia definito, resta ancorato a quel giorno o periodo e porta avanti solo quel blocco."
      : "",
    taskState.taskKind === "reservation_management" && reservationFocus === "calendar"
      ? "- Se il filo aperto riguarda il calendario, parla come controllo calendario e non tornare alla prenotazione generica."
      : "",
    taskState.taskKind === "reservation_management" && reservationFocus === "checkin"
      ? "- Se il filo aperto riguarda il check-in, parla come arrivi e ingressi da gestire adesso."
      : "",
    taskState.taskKind === "reservation_management" && reservationFocus === "customers"
      ? "- Se il filo aperto riguarda i clienti, parla come scheda cliente e storico, non come prenotazione generica."
      : "",
    taskState.taskKind === "reservation_management" && reservationServiceMoment
      ? "- Se il servizio e gia definito, non riaprire orientamenti larghi: resta su quel servizio."
      : "",
    taskState.taskKind === "table_management"
      ? "- Se il filo aperto riguarda tavoli o piantina, resta sulla sala e non deviare su setup largo o prenotazioni generiche."
      : "",
    "- Se il segnale manca gia poco o il lavoro e pronto, chiudi il prossimo passo utile invece di tornare generico.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildTaskStateDecisionBias(args: {
  taskState?: NoraTaskStateV1 | null;
  detourShieldActive?: boolean;
  userMessage: string;
}): TaskStateDecisionBias | null {
  const taskState = args.taskState ?? null;
  if (!taskState || !args.detourShieldActive) return null;

  const text = normalizeTaskStateDecisionText(args.userMessage);
  if (!text) return null;

  const requiredPendingQuestion = taskState.pendingQuestions.find(
    (question) =>
      question.required && isBlockingPendingQuestion(taskState, question.key),
  );

  const shouldForce =
    isAffirmativeContinuation(text) ||
    (isShortContinuationSignal(text) &&
      (!!requiredPendingQuestion || taskState.nextUsefulAction.kind !== "hold"));

  if (!shouldForce) return null;

  return {
    shouldForceContinuationDecision: true,
    promptBlock: buildPromptBlock(taskState),
    reason:
      typeof taskState.nextUsefulAction.payload?.plannerReviewStage === "string" &&
      (taskState.nextUsefulAction.payload.plannerReviewStage === "review_in_progress" ||
        taskState.nextUsefulAction.payload.plannerReviewStage === "review_ready_to_close" ||
        taskState.nextUsefulAction.payload.plannerReviewStage ===
          "partial_apply_pending_confirm")
        ? `task_state_planner_review_${taskState.nextUsefulAction.payload.plannerReviewStage}`
        : requiredPendingQuestion
          ? `task_state_required_signal_${requiredPendingQuestion.key}`
          : `task_state_next_action_${taskState.nextUsefulAction.kind}`,
  };
}
