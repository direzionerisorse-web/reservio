import type { MemoryContextItem } from "./assistant_memory_context";
import type { NoraMemoryIdentity } from "./assistant_nora_memory_identity";
import type { NoraMemoryRecallPolicy } from "./assistant_nora_memory_recall_policy";

export type NoraMemoryDecayMode =
  | "fresh"
  | "soft_session"
  | "stale_verify"
  | "expired_block"
  | "persistent_protected";

export type NoraMemoryDecayPolicy = {
  shouldUse: true;
  version: "N.memory.decay.1";
  mode: NoraMemoryDecayMode;
  reason: string;
  freshnessDays: number | null;
  savedDecisionCount: number;
  continuityItemCount: number;
  canDriveAnswer: boolean;
  mustAskOrVerifyIfUsed: boolean;
  mustAvoidFutureClaim: boolean;
  decayLine: string;
  boundaryLine: string;
  promptBlock: string;
  summary: string;
};

function safeLower(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

function parseIsoDate(value?: string | null) {
  const raw = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;

  const [year, month, day] = raw.split("-").map(Number);
  if (!year || !month || !day) return null;

  return Date.UTC(year, month - 1, day);
}

function datePartFromCreatedAt(value?: string | null) {
  const raw = String(value || "").trim();
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
}

function daysBetween(referenceDate?: string | null, itemDate?: string | null) {
  const referenceMs = parseIsoDate(referenceDate);
  const itemMs = parseIsoDate(itemDate);
  if (referenceMs === null || itemMs === null) return null;

  const dayMs = 1000 * 60 * 60 * 24;
  return Math.floor((referenceMs - itemMs) / dayMs);
}

function itemDate(item: MemoryContextItem) {
  return (
    String(item.service_date || "").trim() ||
    datePartFromCreatedAt(item.created_at) ||
    ""
  );
}

function countSavedNoraDecisions(items: MemoryContextItem[]) {
  return (items || []).filter(
    (item) =>
      safeLower(item.kind) === "nora_persistent_operational_decision" &&
      (item.title || item.summary || item.details),
  ).length;
}

function countContinuityItems(items: MemoryContextItem[]) {
  return (items || []).filter((item) => item.title || item.summary || item.details)
    .length;
}

function freshestAgeDays(args: {
  referenceServiceDate?: string | null;
  items: MemoryContextItem[];
}) {
  const ages = (args.items || [])
    .map((item) =>
      daysBetween(args.referenceServiceDate ?? null, itemDate(item)),
    )
    .filter(
      (age): age is number => typeof age === "number" && Number.isFinite(age),
    );

  if (!ages.length) return null;
  return Math.min(...ages.map((age) => Math.abs(age)));
}

function lineFor(mode: NoraMemoryDecayMode) {
  switch (mode) {
    case "persistent_protected":
      return "Memoria persistente protetta: puo restare viva oltre il turno se e pertinente al punto aperto.";
    case "fresh":
      return "Memoria fresca: puo aiutare la risposta del momento, senza diventare promessa di futuro.";
    case "soft_session":
      return "Memoria morbida: vale per continuare il discorso, non per fissare un'abitudine del locale.";
    case "stale_verify":
      return "Memoria da verificare: prima di usarla come base, controlla se e ancora valida.";
    case "expired_block":
    default:
      return "Memoria scaduta o debole: non deve guidare la risposta.";
  }
}

function boundaryFor(mode: NoraMemoryDecayMode) {
  switch (mode) {
    case "persistent_protected":
      return "Riprendila come punto gia presente, ma non dire che e stata salvata adesso.";
    case "fresh":
      return "Usala solo se serve al prossimo passo operativo.";
    case "soft_session":
      return "Non dire che Nora la ricordera in futuro.";
    case "stale_verify":
      return "Chiedi conferma o appoggiati a dati/fonte validi prima di farla pesare.";
    case "expired_block":
    default:
      return "Non inventare continuita partendo da questa traccia.";
  }
}

function resolveDecay(args: {
  identity: NoraMemoryIdentity;
  recallPolicy: NoraMemoryRecallPolicy;
  continuityItems: MemoryContextItem[];
  referenceServiceDate?: string | null;
}): {
  mode: NoraMemoryDecayMode;
  reason: string;
  canDriveAnswer: boolean;
  mustAskOrVerifyIfUsed: boolean;
  mustAvoidFutureClaim: boolean;
  freshnessDays: number | null;
} {
  const freshnessDays = freshestAgeDays({
    referenceServiceDate: args.referenceServiceDate ?? null,
    items: args.continuityItems,
  });
  const savedDecisionCount = countSavedNoraDecisions(args.continuityItems);
  const identityKind = args.identity.kind;
  const recallMode = args.recallPolicy.mode;

  if (recallMode === "block_recall" || identityKind === "discardable_noise") {
    return {
      mode: "expired_block",
      reason: "recall_blocked_or_noise",
      canDriveAnswer: false,
      mustAskOrVerifyIfUsed: false,
      mustAvoidFutureClaim: true,
      freshnessDays,
    };
  }

  if (
    savedDecisionCount > 0 &&
    recallMode === "use_now" &&
    (freshnessDays === null || freshnessDays <= 21)
  ) {
    return {
      mode: "persistent_protected",
      reason: "saved_decision_recalled_inside_window",
      canDriveAnswer: true,
      mustAskOrVerifyIfUsed: false,
      mustAvoidFutureClaim: false,
      freshnessDays,
    };
  }

  if (
    identityKind === "regulated_rule" ||
    identityKind === "external_source" ||
    identityKind === "numeric_data" ||
    identityKind === "local_preference" ||
    recallMode === "verify_before_use"
  ) {
    return {
      mode: "stale_verify",
      reason: `verify_identity:${identityKind}`,
      canDriveAnswer: false,
      mustAskOrVerifyIfUsed: true,
      mustAvoidFutureClaim: true,
      freshnessDays,
    };
  }

  if (freshnessDays !== null && freshnessDays > 21) {
    return {
      mode: "expired_block",
      reason: "memory_outside_operational_window",
      canDriveAnswer: false,
      mustAskOrVerifyIfUsed: true,
      mustAvoidFutureClaim: true,
      freshnessDays,
    };
  }

  if (identityKind === "session_context" || identityKind === "open_decision") {
    return {
      mode: "soft_session",
      reason: `soft_identity:${identityKind}`,
      canDriveAnswer: recallMode === "use_now" || recallMode === "use_as_context",
      mustAskOrVerifyIfUsed: false,
      mustAvoidFutureClaim: true,
      freshnessDays,
    };
  }

  if (recallMode === "use_now" || recallMode === "use_as_context") {
    return {
      mode: "fresh",
      reason: `fresh_recall:${recallMode}`,
      canDriveAnswer: recallMode === "use_now",
      mustAskOrVerifyIfUsed: false,
      mustAvoidFutureClaim: true,
      freshnessDays,
    };
  }

  return {
    mode: "soft_session",
    reason: "background_or_unrequested_memory",
    canDriveAnswer: false,
    mustAskOrVerifyIfUsed: false,
    mustAvoidFutureClaim: true,
    freshnessDays,
  };
}

function buildPromptBlock(policy: Omit<NoraMemoryDecayPolicy, "promptBlock">) {
  return [
    "NORA_MEMORY_DECAY_V1",
    `- mode: ${policy.mode}`,
    `- reason: ${policy.reason}`,
    `- freshness_days: ${policy.freshnessDays === null ? "unknown" : policy.freshnessDays}`,
    `- saved_decision_count: ${policy.savedDecisionCount}`,
    `- continuity_item_count: ${policy.continuityItemCount}`,
    `- can_drive_answer: ${policy.canDriveAnswer ? "yes" : "no"}`,
    `- must_verify_if_used: ${policy.mustAskOrVerifyIfUsed ? "yes" : "no"}`,
    `- avoid_future_claim: ${policy.mustAvoidFutureClaim ? "yes" : "no"}`,
    `- Decadimento: ${policy.decayLine}`,
    `- Confine: ${policy.boundaryLine}`,
    "- Regola: la memoria non resta viva per sempre solo perche esiste.",
    "- Se la memoria e vecchia, non pertinente o debole, Nora la lascia sullo sfondo.",
    "- Se la memoria e morbida o di sessione, non promettere che restera nel futuro.",
  ].join("\n");
}

export function buildNoraMemoryDecayPolicy(args: {
  identity: NoraMemoryIdentity;
  recallPolicy: NoraMemoryRecallPolicy;
  continuityItems?: MemoryContextItem[] | null;
  referenceServiceDate?: string | null;
}): NoraMemoryDecayPolicy {
  const continuityItems = Array.isArray(args.continuityItems)
    ? args.continuityItems
    : [];
  const resolved = resolveDecay({
    identity: args.identity,
    recallPolicy: args.recallPolicy,
    continuityItems,
    referenceServiceDate: args.referenceServiceDate ?? null,
  });
  const policyWithoutPrompt: Omit<NoraMemoryDecayPolicy, "promptBlock"> = {
    shouldUse: true,
    version: "N.memory.decay.1",
    mode: resolved.mode,
    reason: resolved.reason,
    freshnessDays: resolved.freshnessDays,
    savedDecisionCount: countSavedNoraDecisions(continuityItems),
    continuityItemCount: countContinuityItems(continuityItems),
    canDriveAnswer: resolved.canDriveAnswer,
    mustAskOrVerifyIfUsed: resolved.mustAskOrVerifyIfUsed,
    mustAvoidFutureClaim: resolved.mustAvoidFutureClaim,
    decayLine: lineFor(resolved.mode),
    boundaryLine: boundaryFor(resolved.mode),
    summary: `memory_decay:${resolved.mode}:${resolved.reason}`,
  };

  return {
    ...policyWithoutPrompt,
    promptBlock: buildPromptBlock(policyWithoutPrompt),
  };
}
