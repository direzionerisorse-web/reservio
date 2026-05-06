import type { NoraDirectUserCommandDecision } from "./assistant_nora_direct_user_command";
import type { NoraIntentionCoreDecision } from "./assistant_nora_intention_core";

export type NoraIntentionMemoryKind =
  | "open_whatsapp"
  | "operational_advice"
  | "regulated_guidance"
  | "food_cost"
  | "source_research"
  | "system_action"
  | "repair";

export type NoraIntentionMemoryNextAction =
  | "ask_phone"
  | "lookup_contact"
  | "choose_contact"
  | "ask_missing_data"
  | "continue_goal"
  | "complete";

export type NoraIntentionMemoryItem = {
  kind: NoraIntentionMemoryKind;
  domain: string;
  goalLabel: string;
  recipientName: string | null;
  sourceUserMessage: string;
  missingSlots: string[];
  nextAction: NoraIntentionMemoryNextAction;
  reason: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: number;
};

export type NoraIntentionMemoryDecision = {
  active: NoraIntentionMemoryItem | null;
  syntheticPreviousUserMessage: string | null;
  promptBlock: string;
  reason: string;
};

const INTENTION_MEMORY_TTL_MS = 1000 * 60 * 12;
const MAX_INTENTION_MEMORY_ITEMS = 500;
const intentionMemoryByKey = new Map<string, NoraIntentionMemoryItem>();

function nowMs() {
  return Date.now();
}

function nowIso() {
  return new Date().toISOString();
}

function safeText(value: unknown, max = 240) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function makeKey(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
}) {
  const restaurantKey = safeText(args.restaurantId, 160) || "none";
  const sessionKey = safeText(args.sessionId, 180) || "none";
  return `rid:${restaurantKey}|sid:${sessionKey}`;
}

function cleanupIntentionMemory() {
  const t = nowMs();
  for (const [key, item] of intentionMemoryByKey.entries()) {
    if (!item || item.expiresAt <= t) intentionMemoryByKey.delete(key);
  }

  if (intentionMemoryByKey.size <= MAX_INTENTION_MEMORY_ITEMS) return;

  const sorted = Array.from(intentionMemoryByKey.entries()).sort(
    (a, b) => a[1].expiresAt - b[1].expiresAt,
  );
  const overflow = intentionMemoryByKey.size - MAX_INTENTION_MEMORY_ITEMS;
  for (const [key] of sorted.slice(0, overflow)) {
    intentionMemoryByKey.delete(key);
  }
}

function normalizeIntentionText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isIntentionFollowUpForAddressBook(message: string) {
  const text = normalizeIntentionText(message);
  return (
    /\b(prendilo|prendila|cercalo|cercala|trovalo|trovala|cerca|rubrica|contatto|contatti)\b/.test(
      text,
    ) &&
    /\b(rubrica|contatto|contatti|clienti|cliente)\b/.test(text)
  );
}

function buildPromptBlock(item: NoraIntentionMemoryItem) {
  return [
    "NORA_INTENTION_MEMORY_V1",
    `- Obiettivo vivo: ${item.goalLabel}`,
    `- Dominio: ${item.domain}`,
    item.recipientName ? `- Persona/oggetto: ${item.recipientName}` : "",
    item.missingSlots.length
      ? `- Dati mancanti: ${item.missingSlots.join(", ")}`
      : "",
    `- Prossima mossa: ${item.nextAction}`,
    "- Regola: prima continua questo obiettivo vivo; non aprire menu generici e non farti guidare dalla pagina se il seguito è coerente.",
    "- Se l'utente dà il dato mancante o indica dove prenderlo, usa quel dato e procedi.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function resolveNoraIntentionMemory(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
  userMessage: string;
}): NoraIntentionMemoryDecision {
  cleanupIntentionMemory();

  const key = makeKey(args);
  const active = intentionMemoryByKey.get(key) || null;
  if (!active) {
    return {
      active: null,
      syntheticPreviousUserMessage: null,
      promptBlock: "",
      reason: "no_active_intention",
    };
  }

  const addressBookFollowUp =
    active.kind === "open_whatsapp" &&
    active.missingSlots.includes("phone") &&
    isIntentionFollowUpForAddressBook(args.userMessage);

  return {
    active,
    syntheticPreviousUserMessage: addressBookFollowUp
      ? active.sourceUserMessage
      : null,
    promptBlock: buildPromptBlock(active),
    reason: addressBookFollowUp
      ? "active_whatsapp_intention_address_book_followup"
      : "active_intention_available",
  };
}

export function clearNoraIntentionMemory(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
}) {
  intentionMemoryByKey.delete(makeKey(args));
}

export function rememberNoraIntentionFromDirectCommand(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
  userMessage: string;
  decision: NoraDirectUserCommandDecision;
  completed: boolean;
  nextAction?: NoraIntentionMemoryNextAction;
  reason?: string | null;
}) {
  cleanupIntentionMemory();

  if (!args.decision.detected || args.decision.kind !== "open_whatsapp") return;

  const key = makeKey(args);
  if (args.completed) {
    intentionMemoryByKey.delete(key);
    return;
  }

  const createdAt = nowIso();
  const existing = intentionMemoryByKey.get(key);
  const recipientName =
    args.decision.recipientName || existing?.recipientName || null;
  const sourceUserMessage =
    args.decision.sourceUserMessage ||
    existing?.sourceUserMessage ||
    safeText(args.userMessage, 240);

  intentionMemoryByKey.set(key, {
    kind: "open_whatsapp",
    domain: "customers",
    goalLabel: recipientName
      ? `aprire WhatsApp per ${recipientName}`
      : "aprire WhatsApp per un contatto",
    recipientName,
    sourceUserMessage,
    missingSlots: args.decision.phone ? [] : ["phone"],
    nextAction: args.nextAction || "ask_phone",
    reason: safeText(args.reason || args.decision.reason, 160),
    createdAt: existing?.createdAt || createdAt,
    updatedAt: createdAt,
    expiresAt: nowMs() + INTENTION_MEMORY_TTL_MS,
  });
}

export function rememberNoraIntentionFromCore(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
  decision: NoraIntentionCoreDecision;
}) {
  cleanupIntentionMemory();

  if (
    !args.decision.detected ||
    args.decision.kind === "unknown" ||
    args.decision.kind === "system_action"
  ) {
    return;
  }

  const key = makeKey(args);
  const createdAt = nowIso();
  const existing = intentionMemoryByKey.get(key);

  intentionMemoryByKey.set(key, {
    kind: args.decision.kind,
    domain: args.decision.domain,
    goalLabel: args.decision.goalLabel,
    recipientName: existing?.recipientName || null,
    sourceUserMessage: safeText(args.decision.sourceUserMessage, 240),
    missingSlots: args.decision.missingSlots,
    nextAction: args.decision.missingSlots.length
      ? "ask_missing_data"
      : "continue_goal",
    reason: safeText(args.decision.reason, 160),
    createdAt: existing?.createdAt || createdAt,
    updatedAt: createdAt,
    expiresAt: nowMs() + INTENTION_MEMORY_TTL_MS,
  });
}
