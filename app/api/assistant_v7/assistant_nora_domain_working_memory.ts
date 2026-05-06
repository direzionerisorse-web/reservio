import type {
  NoraIntentionCoreDecision,
  NoraIntentionCoreDomain,
  NoraIntentionCoreKind,
} from "./assistant_nora_intention_core";
import type {
  NoraIntentionReplyPlan,
  NoraIntentionReplyPosture,
} from "./assistant_nora_intention_reply";

export type NoraDomainWorkingMemoryItem = {
  domain: NoraIntentionCoreDomain;
  kind: NoraIntentionCoreKind;
  posture: NoraIntentionReplyPosture;
  goalLabels: string[];
  sourceSignals: string[];
  missingSlots: string[];
  regulated: boolean;
  needsSources: boolean;
  answerShape: string[];
  lastUserMessage: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: number;
};

export type NoraDomainWorkingMemoryDecision = {
  active: NoraDomainWorkingMemoryItem | null;
  promptBlock: string;
  reason: string;
};

const DOMAIN_WORKING_MEMORY_TTL_MS = 1000 * 60 * 20;
const MAX_DOMAIN_WORKING_MEMORY_ITEMS = 500;
const domainWorkingMemoryByKey = new Map<string, NoraDomainWorkingMemoryItem>();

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

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isLikelyShortFollowUp(message: string) {
  const text = normalizeText(message);
  if (!text) return false;
  if (text.split(" ").length <= 5) return true;
  return /\b(ok|si|va bene|falla|fallo|prepara|continua|meglio|piu|con fonti|stampabile|checklist|messaggio|procedura)\b/.test(
    text,
  );
}

function makeKey(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
}) {
  const restaurantKey = safeText(args.restaurantId, 160) || "none";
  const sessionKey = safeText(args.sessionId, 180) || "none";
  return `rid:${restaurantKey}|sid:${sessionKey}`;
}

function cleanupDomainWorkingMemory() {
  const t = nowMs();
  for (const [key, item] of domainWorkingMemoryByKey.entries()) {
    if (!item || item.expiresAt <= t) domainWorkingMemoryByKey.delete(key);
  }

  if (domainWorkingMemoryByKey.size <= MAX_DOMAIN_WORKING_MEMORY_ITEMS) return;

  const sorted = Array.from(domainWorkingMemoryByKey.entries()).sort(
    (a, b) => a[1].expiresAt - b[1].expiresAt,
  );
  const overflow = domainWorkingMemoryByKey.size - MAX_DOMAIN_WORKING_MEMORY_ITEMS;
  for (const [key] of sorted.slice(0, overflow)) {
    domainWorkingMemoryByKey.delete(key);
  }
}

function uniqueKeepLast(values: string[], max: number) {
  const normalized = values
    .map((value) => safeText(value, 180))
    .filter(Boolean);
  const reversedUnique: string[] = [];

  for (const value of [...normalized].reverse()) {
    if (!reversedUnique.includes(value)) reversedUnique.push(value);
    if (reversedUnique.length >= max) break;
  }

  return reversedUnique.reverse();
}

function buildSourceSignals(decision: NoraIntentionCoreDecision) {
  const signals: string[] = [];
  if (decision.needsSources) signals.push("servono fonti quando disponibili");
  if (decision.regulated) signals.push("tema regolato: prudenza e conferma");
  if (decision.domain === "food_cost_menu") {
    signals.push("numeri solo se presenti o forniti dal locale");
  }
  return signals;
}

function buildPromptBlock(item: NoraDomainWorkingMemoryItem) {
  return [
    "NORA_DOMAIN_WORKING_MEMORY_V1",
    `- Area viva: ${item.domain}`,
    `- Tipo lavoro: ${item.kind}`,
    `- Postura: ${item.posture}`,
    item.goalLabels.length
      ? `- Obiettivi recenti: ${item.goalLabels.join(" | ")}`
      : "",
    item.sourceSignals.length
      ? `- Confini: ${item.sourceSignals.join(" | ")}`
      : "",
    item.missingSlots.length
      ? `- Dati ancora mancanti: ${item.missingSlots.join(", ")}`
      : "",
    item.answerShape.length
      ? `- Forma utile: ${item.answerShape.join(" | ")}`
      : "",
    "- Regola: usa questa memoria come tavolo di lavoro della conversazione, non come fonte di verita.",
    "- Se il seguito e breve o sporco, continua l'area viva prima di chiedere categorie.",
    "- Se il tema e regolato o numerico, resta prudente e non inventare dati.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildNoraDomainWorkingMemory(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
  userMessage: string;
  decision: NoraIntentionCoreDecision;
  replyPlan: NoraIntentionReplyPlan;
}): NoraDomainWorkingMemoryDecision {
  cleanupDomainWorkingMemory();

  const key = makeKey(args);
  const existing = domainWorkingMemoryByKey.get(key) || null;

  if (!args.decision.detected) {
    const shouldUseExisting = !!existing && isLikelyShortFollowUp(args.userMessage);
    return {
      active: shouldUseExisting ? existing : null,
      promptBlock: shouldUseExisting && existing ? buildPromptBlock(existing) : "",
      reason: shouldUseExisting
        ? "existing_domain_working_memory_followup"
        : "no_domain_working_memory",
    };
  }

  const now = nowIso();
  const sameDomainExisting =
    existing && existing.domain === args.decision.domain ? existing : null;
  const item: NoraDomainWorkingMemoryItem = {
    domain: args.decision.domain,
    kind: args.decision.kind,
    posture: args.replyPlan.posture,
    goalLabels: uniqueKeepLast(
      [...(sameDomainExisting?.goalLabels || []), args.decision.goalLabel],
      5,
    ),
    sourceSignals: uniqueKeepLast(
      [
        ...(sameDomainExisting?.sourceSignals || []),
        ...buildSourceSignals(args.decision),
      ],
      5,
    ),
    missingSlots: uniqueKeepLast(args.decision.missingSlots, 4),
    regulated: args.decision.regulated,
    needsSources: args.decision.needsSources,
    answerShape: args.replyPlan.answerShape.slice(0, 4),
    lastUserMessage: safeText(args.userMessage, 240),
    createdAt: sameDomainExisting?.createdAt || now,
    updatedAt: now,
    expiresAt: nowMs() + DOMAIN_WORKING_MEMORY_TTL_MS,
  };

  domainWorkingMemoryByKey.set(key, item);

  return {
    active: item,
    promptBlock: buildPromptBlock(item),
    reason: existing
      ? "domain_working_memory_updated"
      : "domain_working_memory_created",
  };
}
