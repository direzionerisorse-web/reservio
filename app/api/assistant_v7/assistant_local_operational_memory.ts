import { sanitizeUiContext } from "./assistant_ui_context";

import type { AssistantUiContext } from "./assistant_nora_prompt";
import type { NoraTaskStateV1 } from "./assistant_task_state";

export type NoraLocalOperationalRecentTurn = {
  lastUserMessage?: string;
  lastAssistantLead?: string;
  lastModuleKey?: string;
  lastPageKey?: string;
  currentIntent?: string;
  currentPriority?: string;
  lastMicroGoal?: string;
  lastRecommendedNextStep?: string;
};

export type NoraLocalOperationalSnapshot = {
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
};

type NoraLocalOperationalMemory = {
  recentTurn: NoraLocalOperationalRecentTurn | null;
  snapshot: NoraLocalOperationalSnapshot | null;
  updatedAt: number;
};

type LocalOperationalMemoryState = {
  key: string;
  memory: NoraLocalOperationalMemory;
};

const localOperationalMemoryByConversation = new Map<
  string,
  LocalOperationalMemoryState
>();

const LOCAL_OPERATIONAL_MEMORY_TTL_MS = 12 * 60 * 1000;

function safeText(input: unknown, max = 240) {
  return String(input ?? "").trim().slice(0, Math.max(0, max));
}

function toTextArray(input: unknown, max = 120) {
  if (!Array.isArray(input)) return [];
  return input.map((item) => safeText(item, max)).filter(Boolean);
}

function firstRequiredPendingQuestion(taskState?: NoraTaskStateV1 | null) {
  if (!taskState?.pendingQuestions?.length) return "";
  return safeText(
    taskState.pendingQuestions.find((question) => question.required)?.question,
    240,
  );
}

function buildTaskStateConstraintLabels(taskState?: NoraTaskStateV1 | null) {
  if (!taskState?.constraints?.length) return [];

  return taskState.constraints
    .map((constraint) => safeText(constraint.value, 160))
    .filter(Boolean)
    .slice(0, 4);
}

function buildTaskStateSnapshot(taskState?: NoraTaskStateV1 | null) {
  if (!taskState) return null;

  const timeframe = safeText(
    taskState.entityRef?.timeframe || taskState.collectedFacts.timeframe,
    80,
  );
  const serviceMoment = safeText(
    taskState.entityRef?.serviceMoment || taskState.collectedFacts.serviceMoment,
    80,
  );
  const reservationFocus = safeText(
    taskState.entityRef?.reservationFocus || taskState.collectedFacts.reservationFocus,
    80,
  );
  const department = safeText(
    taskState.entityRef?.department || taskState.collectedFacts.department,
    80,
  );
  const setupScope = safeText(taskState.collectedFacts.setupScope, 80);
  const riskLabel = safeText(taskState.collectedFacts.riskLabel, 160);

  return {
    agendaKind: safeText(taskState.collectedFacts.agendaKind, 80) || undefined,
    agendaTopic: safeText(taskState.collectedFacts.topic, 80) || undefined,
    taskKind: safeText(taskState.taskKind, 80) || undefined,
    taskDomain: safeText(taskState.domain, 80) || undefined,
    currentStep: safeText(taskState.currentStep, 120) || undefined,
    nextUsefulAction: safeText(taskState.nextUsefulAction.label, 240) || undefined,
    primaryPendingQuestion:
      firstRequiredPendingQuestion(taskState) || undefined,
    protectedDomains:
      toTextArray(taskState.antiCollisionHints?.protectedDomains, 80) || undefined,
    constraintLabels: buildTaskStateConstraintLabels(taskState) || undefined,
    timeframe: timeframe || undefined,
    serviceMoment: serviceMoment || undefined,
    reservationFocus: reservationFocus || undefined,
    department: department || undefined,
    setupScope: setupScope || undefined,
    riskLabel: riskLabel || undefined,
  } satisfies NoraLocalOperationalSnapshot;
}

function buildRecentTurnFromTaskState(args: {
  taskState?: NoraTaskStateV1 | null;
  operationalPriority?: string | null;
  userMessage?: string | null;
  answer?: string | null;
  uiContext?: AssistantUiContext | null;
}) {
  const taskState = args.taskState ?? null;
  if (!taskState) return null;

  const uiContext = sanitizeUiContext(args.uiContext ?? null);

  return {
    lastUserMessage: safeText(args.userMessage, 240) || undefined,
    lastAssistantLead: safeText(args.answer, 240) || undefined,
    lastModuleKey: safeText(uiContext?.moduleKey, 120) || undefined,
    lastPageKey: safeText(uiContext?.pageKey, 120) || undefined,
    currentIntent: safeText(taskState.taskKind, 120) || undefined,
    currentPriority:
      safeText(args.operationalPriority, 120) ||
      safeText(taskState.domain, 120) ||
      undefined,
    lastMicroGoal:
      firstRequiredPendingQuestion(taskState) ||
      safeText(taskState.currentStep, 120) ||
      undefined,
    lastRecommendedNextStep:
      safeText(taskState.nextUsefulAction.label, 240) || undefined,
  } satisfies NoraLocalOperationalRecentTurn;
}

function hasRecentTurnSignals(
  recentTurn?: NoraLocalOperationalRecentTurn | null,
) {
  if (!recentTurn) return false;

  return [
    recentTurn.currentIntent,
    recentTurn.currentPriority,
    recentTurn.lastMicroGoal,
    recentTurn.lastRecommendedNextStep,
    recentTurn.lastModuleKey,
    recentTurn.lastPageKey,
  ]
    .map((item) => safeText(item, 160))
    .filter(Boolean).length >= 2;
}

function hasSnapshotSignals(snapshot?: NoraLocalOperationalSnapshot | null) {
  if (!snapshot) return false;

  return [
    snapshot.taskKind,
    snapshot.taskDomain,
    snapshot.currentStep,
    snapshot.nextUsefulAction,
    snapshot.primaryPendingQuestion,
    snapshot.setupScope,
    snapshot.reservationFocus,
    snapshot.department,
  ]
    .map((item) => safeText(item, 160))
    .filter(Boolean).length >= 2;
}

function mergeRecentTurn(
  primary?: NoraLocalOperationalRecentTurn | null,
  fallback?: NoraLocalOperationalRecentTurn | null,
) {
  if (!primary && !fallback) return null;

  return {
    lastUserMessage:
      safeText(primary?.lastUserMessage, 240) ||
      safeText(fallback?.lastUserMessage, 240) ||
      undefined,
    lastAssistantLead:
      safeText(primary?.lastAssistantLead, 240) ||
      safeText(fallback?.lastAssistantLead, 240) ||
      undefined,
    lastModuleKey:
      safeText(primary?.lastModuleKey, 120) ||
      safeText(fallback?.lastModuleKey, 120) ||
      undefined,
    lastPageKey:
      safeText(primary?.lastPageKey, 120) ||
      safeText(fallback?.lastPageKey, 120) ||
      undefined,
    currentIntent:
      safeText(primary?.currentIntent, 120) ||
      safeText(fallback?.currentIntent, 120) ||
      undefined,
    currentPriority:
      safeText(primary?.currentPriority, 120) ||
      safeText(fallback?.currentPriority, 120) ||
      undefined,
    lastMicroGoal:
      safeText(primary?.lastMicroGoal, 240) ||
      safeText(fallback?.lastMicroGoal, 240) ||
      undefined,
    lastRecommendedNextStep:
      safeText(primary?.lastRecommendedNextStep, 240) ||
      safeText(fallback?.lastRecommendedNextStep, 240) ||
      undefined,
  } satisfies NoraLocalOperationalRecentTurn;
}

function mergeSnapshot(
  primary?: NoraLocalOperationalSnapshot | null,
  fallback?: NoraLocalOperationalSnapshot | null,
) {
  if (!primary && !fallback) return null;

  return {
    flowType:
      safeText(primary?.flowType, 120) ||
      safeText(fallback?.flowType, 120) ||
      undefined,
    agendaKind:
      safeText(primary?.agendaKind, 120) ||
      safeText(fallback?.agendaKind, 120) ||
      undefined,
    agendaTopic:
      safeText(primary?.agendaTopic, 120) ||
      safeText(fallback?.agendaTopic, 120) ||
      undefined,
    taskKind:
      safeText(primary?.taskKind, 120) ||
      safeText(fallback?.taskKind, 120) ||
      undefined,
    taskDomain:
      safeText(primary?.taskDomain, 120) ||
      safeText(fallback?.taskDomain, 120) ||
      undefined,
    motionState:
      safeText(primary?.motionState, 120) ||
      safeText(fallback?.motionState, 120) ||
      undefined,
    motionTurns:
      typeof primary?.motionTurns === "number" && Number.isFinite(primary.motionTurns)
        ? Math.max(0, primary.motionTurns)
        : typeof fallback?.motionTurns === "number" &&
            Number.isFinite(fallback.motionTurns)
          ? Math.max(0, fallback.motionTurns)
          : undefined,
    currentStep:
      safeText(primary?.currentStep, 120) ||
      safeText(fallback?.currentStep, 120) ||
      undefined,
    nextUsefulAction:
      safeText(primary?.nextUsefulAction, 240) ||
      safeText(fallback?.nextUsefulAction, 240) ||
      undefined,
    primaryPendingQuestion:
      safeText(primary?.primaryPendingQuestion, 240) ||
      safeText(fallback?.primaryPendingQuestion, 240) ||
      undefined,
    protectedDomains:
      toTextArray(primary?.protectedDomains, 120).length
        ? toTextArray(primary?.protectedDomains, 120)
        : toTextArray(fallback?.protectedDomains, 120).length
          ? toTextArray(fallback?.protectedDomains, 120)
          : undefined,
    constraintLabels:
      toTextArray(primary?.constraintLabels, 160).length
        ? toTextArray(primary?.constraintLabels, 160)
        : toTextArray(fallback?.constraintLabels, 160).length
          ? toTextArray(fallback?.constraintLabels, 160)
          : undefined,
    timeframe:
      safeText(primary?.timeframe, 80) ||
      safeText(fallback?.timeframe, 80) ||
      undefined,
    serviceMoment:
      safeText(primary?.serviceMoment, 80) ||
      safeText(fallback?.serviceMoment, 80) ||
      undefined,
    reservationFocus:
      safeText(primary?.reservationFocus, 80) ||
      safeText(fallback?.reservationFocus, 80) ||
      undefined,
    department:
      safeText(primary?.department, 80) ||
      safeText(fallback?.department, 80) ||
      undefined,
    setupScope:
      safeText(primary?.setupScope, 80) ||
      safeText(fallback?.setupScope, 80) ||
      undefined,
    riskLabel:
      safeText(primary?.riskLabel, 160) ||
      safeText(fallback?.riskLabel, 160) ||
      undefined,
  } satisfies NoraLocalOperationalSnapshot;
}

function applySnapshotMotion(args: {
  previousSnapshot?: NoraLocalOperationalSnapshot | null;
  nextSnapshot?: NoraLocalOperationalSnapshot | null;
}) {
  const previousSnapshot = args.previousSnapshot ?? null;
  const nextSnapshot = args.nextSnapshot ?? null;
  if (!nextSnapshot) return null;

  const sameBlock =
    safeText(previousSnapshot?.taskKind, 120) === safeText(nextSnapshot.taskKind, 120) &&
    safeText(previousSnapshot?.taskDomain, 120) ===
      safeText(nextSnapshot.taskDomain, 120);
  const sameStep =
    safeText(previousSnapshot?.currentStep, 120) ===
    safeText(nextSnapshot.currentStep, 120);
  const samePendingQuestion =
    safeText(previousSnapshot?.primaryPendingQuestion, 240) ===
    safeText(nextSnapshot.primaryPendingQuestion, 240);
  const sameNextUsefulAction =
    safeText(previousSnapshot?.nextUsefulAction, 240) ===
    safeText(nextSnapshot.nextUsefulAction, 240);

  if (sameBlock && sameStep && (samePendingQuestion || sameNextUsefulAction)) {
    const previousTurns =
      typeof previousSnapshot?.motionTurns === "number" &&
      Number.isFinite(previousSnapshot.motionTurns)
        ? Math.max(0, previousSnapshot.motionTurns)
        : 0;
    const motionTurns = previousTurns + 1;

    return {
      ...nextSnapshot,
      motionState: motionTurns >= 3 ? "stuck" : "stalled",
      motionTurns,
    } satisfies NoraLocalOperationalSnapshot;
  }

  return {
    ...nextSnapshot,
    motionState: "advancing",
    motionTurns: 0,
  } satisfies NoraLocalOperationalSnapshot;
}

export function buildLocalOperationalMemoryConversationKey(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
}) {
  const restaurantId = String(args.restaurantId || "").trim() || "no_restaurant";
  const sessionId = String(args.sessionId || "").trim() || "no_session";
  return `${restaurantId}::${sessionId}`;
}

export function readLocalOperationalMemory(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
}) {
  const key = buildLocalOperationalMemoryConversationKey(args);
  const hit = localOperationalMemoryByConversation.get(key);
  if (!hit?.memory) return null;

  const ageMs = Date.now() - Number(hit.memory.updatedAt || 0);
  if (ageMs > LOCAL_OPERATIONAL_MEMORY_TTL_MS) {
    localOperationalMemoryByConversation.delete(key);
    return null;
  }

  return {
    recentTurn: hit.memory.recentTurn,
    snapshot: hit.memory.snapshot,
    updatedAt: hit.memory.updatedAt,
    ageMs,
  };
}

export function mergeOperationalContinuitySignals(args: {
  clientRecentTurn?: NoraLocalOperationalRecentTurn | null;
  clientOperationalSnapshot?: NoraLocalOperationalSnapshot | null;
  localMemory?: {
    recentTurn?: NoraLocalOperationalRecentTurn | null;
    snapshot?: NoraLocalOperationalSnapshot | null;
  } | null;
}) {
  return {
    recentTurn: mergeRecentTurn(
      args.clientRecentTurn ?? null,
      args.localMemory?.recentTurn ?? null,
    ),
    snapshot: mergeSnapshot(
      args.clientOperationalSnapshot ?? null,
      args.localMemory?.snapshot ?? null,
    ),
  };
}

export function writeLocalOperationalMemory(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
  uiContext?: AssistantUiContext | null;
  userMessage?: string | null;
  answer?: string | null;
  activeFlowType?: string | null;
  operationalPriority?: string | null;
  clientRecentTurn?: NoraLocalOperationalRecentTurn | null;
  clientOperationalSnapshot?: NoraLocalOperationalSnapshot | null;
  taskState?: NoraTaskStateV1 | null;
  turnIntentDomain?: string | null;
  turnIntentActionLabel?: string | null;
}) {
  const previousMemory = readLocalOperationalMemory(args);
  const taskStateRecentTurn = buildRecentTurnFromTaskState({
    taskState: args.taskState ?? null,
    operationalPriority: args.operationalPriority ?? null,
    userMessage: args.userMessage ?? null,
    answer: args.answer ?? null,
    uiContext: args.uiContext ?? null,
  });
  const taskStateSnapshot = buildTaskStateSnapshot(args.taskState ?? null);

  const turnIntentDomain = safeText(args.turnIntentDomain, 120);
  const turnIntentActionLabel = safeText(args.turnIntentActionLabel, 120);
  const turnIntentRecentTurn = turnIntentDomain
    ? ({
        lastUserMessage: safeText(args.userMessage, 240) || undefined,
        lastAssistantLead: safeText(args.answer, 240) || undefined,
        currentIntent: turnIntentActionLabel || turnIntentDomain,
        currentPriority: turnIntentDomain,
      } satisfies NoraLocalOperationalRecentTurn)
    : null;
  const recentTurn = mergeRecentTurn(
    turnIntentRecentTurn,
    mergeRecentTurn(args.clientRecentTurn ?? null, taskStateRecentTurn),
  );
  const turnIntentSnapshot = turnIntentDomain
    ? ({
        taskKind: turnIntentActionLabel || turnIntentDomain,
        taskDomain: turnIntentDomain,
        currentStep: "turn_intent_current_domain",
        nextUsefulAction: turnIntentActionLabel || undefined,
      } satisfies NoraLocalOperationalSnapshot)
    : null;
  const baseSnapshot = mergeSnapshot(
    turnIntentSnapshot,
    mergeSnapshot(args.clientOperationalSnapshot ?? null, taskStateSnapshot),
  );
  const snapshot = applySnapshotMotion({
    previousSnapshot: previousMemory?.snapshot ?? null,
    nextSnapshot: baseSnapshot
      ? {
          ...baseSnapshot,
          flowType:
            safeText(args.activeFlowType, 120) ||
            safeText(baseSnapshot.flowType, 120) ||
            undefined,
        }
      : null,
  });

  if (!hasRecentTurnSignals(recentTurn) && !hasSnapshotSignals(snapshot)) return;

  const key = buildLocalOperationalMemoryConversationKey(args);
  localOperationalMemoryByConversation.set(key, {
    key,
    memory: {
      recentTurn: hasRecentTurnSignals(recentTurn) ? recentTurn : null,
      snapshot: hasSnapshotSignals(snapshot) ? snapshot : null,
      updatedAt: Date.now(),
    },
  });
}
