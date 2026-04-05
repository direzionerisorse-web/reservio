import {
  sanitizeUiContext,
} from "./assistant_ui_context";

import type {
  NoraOperationalAnswerGrounding,
  NoraOperationalVoiceMemory,
} from "./assistant_operational_answer_grounding";
import type { AssistantUiContext } from "./assistant_nora_prompt";

type LocalOperationalVoiceMemoryState = {
  key: string;
  memory: NoraOperationalVoiceMemory;
};

const localOperationalVoiceMemoryByConversation = new Map<
  string,
  LocalOperationalVoiceMemoryState
>();

export function buildOperationalVoiceMemoryConversationKey(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
}) {
  const restaurantId = String(args.restaurantId || "").trim() || "no_restaurant";
  const sessionId = String(args.sessionId || "").trim() || "no_session";
  return `${restaurantId}::${sessionId}`;
}

export function readLocalOperationalVoiceMemory(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
}): NoraOperationalVoiceMemory | null {
  const key = buildOperationalVoiceMemoryConversationKey(args);
  const hit = localOperationalVoiceMemoryByConversation.get(key);
  return hit?.memory || null;
}

export function writeLocalOperationalVoiceMemory(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
  uiContext?: AssistantUiContext | null;
  grounding?: NoraOperationalAnswerGrounding | null;
}) {
  const grounding = args.grounding ?? null;
  if (!grounding?.shouldUse) return;

  const uiContext = sanitizeUiContext(args.uiContext ?? null);

  const memory: NoraOperationalVoiceMemory = {
    lastProfile: grounding.voiceProfileId,
    lastCadence: grounding.voiceCadence,
    lastLead: grounding.voiceLeadLine || null,
    lastActionFrame: grounding.voiceActionFrameLine || null,
    lastModuleKey: String(uiContext?.moduleKey || "").trim() || null,
    lastPageKey: String(uiContext?.pageKey || "").trim() || null,
    lastFocusKind: grounding.focusKind,
    lastPrimaryFocus: grounding.primaryFocus || null,
    updatedAt: Date.now(),
  };

  const key = buildOperationalVoiceMemoryConversationKey(args);

  localOperationalVoiceMemoryByConversation.set(key, {
    key,
    memory,
  });
}