// app/api/assistant_v7/assistant_interlocutor_memory.ts
// Memoria ravvicinata dell'interlocutore.
// Serve a mantenere continuità leggera tra messaggi vicini,
// senza sostituire il messaggio attuale e senza diventare memoria lunga.

import {
  sanitizeUiContext,
} from "./assistant_ui_context";

import type { AssistantUiContext } from "./assistant_nora_prompt";
import type {
  NoraInterlocutorAdaptation,
  NoraInterlocutorEmotionalState,
  NoraInterlocutorGuidanceStyle,
  NoraInterlocutorPressureLevel,
  NoraInterlocutorRole,
} from "./assistant_interlocutor_adaptation";

export type InterlocutorMemoryReuseReason =
  | "same_tone"
  | "same_pressure"
  | "same_role"
  | "same_guidance_style"
  | "same_flow"
  | "same_ui_context"
  | "multi_signal_match"
  | "recent_but_weak"
  | "not_reused";

export type InterlocutorMemoryReuseConfidence =
  | "low"
  | "medium"
  | "high";

export type NoraRecentInterlocutorReuseMeta = {
  reused: boolean;
  reason: InterlocutorMemoryReuseReason;
  confidence: InterlocutorMemoryReuseConfidence;
  ageMs: number | null;
  sameSession: boolean;
  degraded: boolean;
};

export type NoraInterlocutorMemory = {
  lastRoleGuess: NoraInterlocutorRole | null;
  lastPressureLevel: NoraInterlocutorPressureLevel | null;
  lastEmotionalState: NoraInterlocutorEmotionalState | null;
  lastGuidanceStyle: NoraInterlocutorGuidanceStyle | null;
  lastShouldDeEscalate: boolean;
  lastShouldBeMoreDirective: boolean;
  lastShouldAnticipateRisks: boolean;
  lastShouldKeepItShort: boolean;
  lastAdaptationSummary: string | null;
  lastActiveFlowType: string | null;
  lastModuleKey: string | null;
  lastPageKey: string | null;
  updatedAt: number;
};

type LocalInterlocutorMemoryState = {
  key: string;
  memory: NoraInterlocutorMemory;
};

const localInterlocutorMemoryByConversation = new Map<
  string,
  LocalInterlocutorMemoryState
>();

const INTERLOCUTOR_MEMORY_TTL_MS = 12 * 60 * 1000;
const INTERLOCUTOR_MEMORY_STRONG_WINDOW_MS = 3 * 60 * 1000;
const INTERLOCUTOR_MEMORY_MEDIUM_WINDOW_MS = 7 * 60 * 1000;

function normalizeText(input: unknown) {
  return String(input || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function degradeConfidence(
  confidence: InterlocutorMemoryReuseConfidence,
): InterlocutorMemoryReuseConfidence {
  if (confidence === "high") return "medium";
  return "low";
}

export function buildInterlocutorMemoryConversationKey(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
}) {
  const restaurantId = String(args.restaurantId || "").trim() || "no_restaurant";
  const sessionId = String(args.sessionId || "").trim() || "no_session";
  return `${restaurantId}::${sessionId}`;
}

export function readLocalInterlocutorMemory(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
}): NoraInterlocutorMemory | null {
  const key = buildInterlocutorMemoryConversationKey(args);
  const hit = localInterlocutorMemoryByConversation.get(key);

  if (!hit?.memory) return null;

  const ageMs = Date.now() - Number(hit.memory.updatedAt || 0);
  if (ageMs > INTERLOCUTOR_MEMORY_TTL_MS) {
    localInterlocutorMemoryByConversation.delete(key);
    return null;
  }

  return hit.memory;
}

export function evaluateRecentInterlocutorReuse(args: {
  currentPressureLevel?: NoraInterlocutorPressureLevel | null;
  currentEmotionalState?: NoraInterlocutorEmotionalState | null;
  activeFlowType?: string | null;
  uiContext?: AssistantUiContext | null;
  recentMemory?: NoraInterlocutorMemory | null;
  nowTs?: number;
}): NoraRecentInterlocutorReuseMeta {
  const recentMemory = args.recentMemory ?? null;
  if (!recentMemory) {
    return {
      reused: false,
      reason: "not_reused",
      confidence: "low",
      ageMs: null,
      sameSession: false,
      degraded: false,
    };
  }

  const nowTs = Number(args.nowTs || Date.now());
  const ageMs = Math.max(0, nowTs - Number(recentMemory.updatedAt || 0));

  if (ageMs > INTERLOCUTOR_MEMORY_TTL_MS) {
    return {
      reused: false,
      reason: "not_reused",
      confidence: "low",
      ageMs,
      sameSession: true,
      degraded: false,
    };
  }

  const uiContext = sanitizeUiContext(args.uiContext ?? null);
  const currentModuleKey = normalizeText(uiContext?.moduleKey);
  const currentPageKey = normalizeText(uiContext?.pageKey);
  const currentFlow = normalizeText(args.activeFlowType);
  const currentPressure = args.currentPressureLevel ?? null;
  const currentEmotion = args.currentEmotionalState ?? null;

  const memoryModuleKey = normalizeText(recentMemory.lastModuleKey);
  const memoryPageKey = normalizeText(recentMemory.lastPageKey);
  const memoryFlow = normalizeText(recentMemory.lastActiveFlowType);

  const samePressure =
    !!currentPressure &&
    !!recentMemory.lastPressureLevel &&
    currentPressure === recentMemory.lastPressureLevel;

  const sameTone =
    !!currentEmotion &&
    !!recentMemory.lastEmotionalState &&
    currentEmotion === recentMemory.lastEmotionalState;

  const sameFlow =
    !!currentFlow &&
    !!memoryFlow &&
    currentFlow === memoryFlow;

  const sameUiContext =
    (!!currentModuleKey &&
      !!memoryModuleKey &&
      currentModuleKey === memoryModuleKey) ||
    (!!currentPageKey &&
      !!memoryPageKey &&
      currentPageKey === memoryPageKey);

  const sameRole = recentMemory.lastRoleGuess != null &&
    recentMemory.lastRoleGuess !== "unknown";

  const sameGuidanceStyle = recentMemory.lastGuidanceStyle != null;

  let matchCount = 0;
  if (samePressure) matchCount += 1;
  if (sameTone) matchCount += 1;
  if (sameFlow) matchCount += 1;
  if (sameUiContext) matchCount += 1;
  if (sameRole) matchCount += 1;
  if (sameGuidanceStyle) matchCount += 1;

  let reused = false;
  let confidence: InterlocutorMemoryReuseConfidence = "low";
  let reason: InterlocutorMemoryReuseReason = "not_reused";

  if (matchCount >= 3 && ageMs <= INTERLOCUTOR_MEMORY_STRONG_WINDOW_MS) {
    reused = true;
    confidence = "high";
    reason = "multi_signal_match";
  } else if (matchCount >= 2 && ageMs <= INTERLOCUTOR_MEMORY_MEDIUM_WINDOW_MS) {
    reused = true;
    confidence = "medium";
    reason = sameFlow
      ? "same_flow"
      : sameUiContext
        ? "same_ui_context"
        : sameTone
          ? "same_tone"
          : samePressure
            ? "same_pressure"
            : sameRole
              ? "same_role"
              : sameGuidanceStyle
                ? "same_guidance_style"
                : "multi_signal_match";
  } else if (
    matchCount >= 1 &&
    ageMs <= INTERLOCUTOR_MEMORY_STRONG_WINDOW_MS
  ) {
    reused = true;
    confidence = "low";
    reason = sameTone
      ? "same_tone"
      : samePressure
        ? "same_pressure"
        : sameFlow
          ? "same_flow"
          : sameUiContext
            ? "same_ui_context"
            : sameRole
              ? "same_role"
              : sameGuidanceStyle
                ? "same_guidance_style"
                : "recent_but_weak";
  } else if (ageMs <= INTERLOCUTOR_MEMORY_STRONG_WINDOW_MS) {
    reused = true;
    confidence = "low";
    reason = "recent_but_weak";
  }

  let degraded = false;

  if (
    reused &&
    currentPressure &&
    recentMemory.lastPressureLevel &&
    currentPressure !== "low" &&
    recentMemory.lastPressureLevel !== "low" &&
    currentPressure !== recentMemory.lastPressureLevel
  ) {
    confidence = degradeConfidence(confidence);
    degraded = true;
  }

  if (
    reused &&
    currentEmotion &&
    recentMemory.lastEmotionalState &&
    currentEmotion !== "neutral" &&
    recentMemory.lastEmotionalState !== "neutral" &&
    currentEmotion !== recentMemory.lastEmotionalState
  ) {
    confidence = degradeConfidence(confidence);
    degraded = true;
  }

  if (!reused || confidence === "low" && degraded && !sameFlow && !sameUiContext) {
    if (!sameFlow && !sameUiContext && !sameTone && !samePressure) {
      return {
        reused: false,
        reason: "not_reused",
        confidence: "low",
        ageMs,
        sameSession: true,
        degraded,
      };
    }
  }

  return {
    reused,
    reason,
    confidence,
    ageMs,
    sameSession: true,
    degraded,
  };
}

function shouldPersistInterlocutorMemory(args: {
  adaptation?: NoraInterlocutorAdaptation | null;
}) {
  const adaptation = args.adaptation ?? null;
  if (!adaptation) return false;

  if (adaptation.roleGuess !== "unknown") return true;
  if (adaptation.pressureLevel !== "low") return true;
  if (adaptation.emotionalState !== "neutral") return true;
  if (adaptation.guidanceStyle !== "consultative") return true;
  if (adaptation.shouldDeEscalate) return true;
  if (adaptation.shouldBeMoreDirective) return true;
  if (adaptation.shouldAnticipateRisks) return true;
  if (adaptation.shouldKeepItShort) return true;

  return false;
}

export function writeLocalInterlocutorMemory(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
  uiContext?: AssistantUiContext | null;
  activeFlowType?: string | null;
  adaptation?: NoraInterlocutorAdaptation | null;
}) {
  const adaptation = args.adaptation ?? null;
  if (!shouldPersistInterlocutorMemory({ adaptation })) return;

  const uiContext = sanitizeUiContext(args.uiContext ?? null);

  const memory: NoraInterlocutorMemory = {
    lastRoleGuess: adaptation?.roleGuess || null,
    lastPressureLevel: adaptation?.pressureLevel || null,
    lastEmotionalState: adaptation?.emotionalState || null,
    lastGuidanceStyle: adaptation?.guidanceStyle || null,
    lastShouldDeEscalate: !!adaptation?.shouldDeEscalate,
    lastShouldBeMoreDirective: !!adaptation?.shouldBeMoreDirective,
    lastShouldAnticipateRisks: !!adaptation?.shouldAnticipateRisks,
    lastShouldKeepItShort: !!adaptation?.shouldKeepItShort,
    lastAdaptationSummary: adaptation?.adaptationSummary || null,
    lastActiveFlowType: String(args.activeFlowType || "").trim() || null,
    lastModuleKey: String(uiContext?.moduleKey || "").trim() || null,
    lastPageKey: String(uiContext?.pageKey || "").trim() || null,
    updatedAt: Date.now(),
  };

  const key = buildInterlocutorMemoryConversationKey(args);

  localInterlocutorMemoryByConversation.set(key, {
    key,
    memory,
  });
}