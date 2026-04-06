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