import type { NoraPersistentOperationalMemoryCandidate } from "./assistant_persistent_operational_memory_candidate";
import type {
  NoraPersistentOperationalMemoryUserConfirmationAudit,
  NoraPersistentOperationalMemoryWriteResult,
} from "./assistant_persistent_operational_memory_write";
import type { NoraMemoryDecayPolicy } from "./assistant_nora_memory_decay_policy";
import type { NoraMemoryGovernance } from "./assistant_nora_memory_governance";
import type { NoraMemoryIdentity } from "./assistant_nora_memory_identity";
import type { NoraMemoryRecallPolicy } from "./assistant_nora_memory_recall_policy";

export type NoraMemoryClaimMode =
  | "confirm_saved_now"
  | "recall_existing"
  | "use_quietly"
  | "verify_before_claim"
  | "no_memory_claim";

export type NoraMemoryClaimContract = {
  shouldUse: true;
  version: "N.memory.claim_contract.1";
  mode: NoraMemoryClaimMode;
  reason: string;
  canSaySavedNow: boolean;
  canSayRecallExisting: boolean;
  canSayKeepAlive: boolean;
  mustAvoidLearningClaim: boolean;
  mustAvoidPermanentPromise: boolean;
  visibleLine: string;
  promptBlock: string;
  summary: string;
};

export type NoraMemoryClaimFinalAudit = {
  shouldUse: true;
  version: "N.memory.claim_contract.final.1";
  mode: NoraMemoryClaimMode;
  reason: string;
  originalHadRiskyClaim: boolean;
  finalChanged: boolean;
  canSaySavedNow: boolean;
  canSayRecallExisting: boolean;
  canSayKeepAlive: boolean;
  warning: string | null;
  finalAnswer: string;
  summary: string;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function hasSavedClaim(text: string) {
  return /(\bin memoria\b|\bmemoria operativa\b|\bho imparato\b|\bl'ho imparato\b|\bl'ho lasciat[ao] in memoria|\blo tengo in memoria|\bricorder[ao]\b)/i.test(
    text,
  );
}

function hasRecallClaim(text: string) {
  return /(\bme lo ricordo\b|\bmi ricordo\b|\blo ricordo\b|\bricordo che\b)/i.test(
    text,
  );
}

function removeRiskyMemorySentences(answer: string, allow: {
  saved: boolean;
  recall: boolean;
}) {
  const normalized = String(answer || "").trim();
  if (!normalized) return normalized;

  const sentences = normalized.split(/(?<=[.!?])\s+/);
  const kept = sentences.filter((sentence) => {
    if (!allow.saved && hasSavedClaim(sentence)) return false;
    if (!allow.recall && hasRecallClaim(sentence)) return false;
    return true;
  });

  return kept.join(" ").replace(/\n{3,}/g, "\n\n").trim();
}

function visibleLineFor(mode: NoraMemoryClaimMode) {
  switch (mode) {
    case "confirm_saved_now":
      return "Puoi confermare il salvataggio solo con la frase deterministica del sistema.";
    case "recall_existing":
      return "Puoi riprendere il punto gia presente, senza dire che lo hai salvato adesso.";
    case "use_quietly":
      return "Usa la memoria come appoggio operativo, senza nominarla se non serve.";
    case "verify_before_claim":
      return "Prima di far pesare questa memoria, chiedi conferma o verifica il dato.";
    case "no_memory_claim":
    default:
      return "Non fare promesse di memoria, apprendimento o salvataggio.";
  }
}

function buildPromptBlock(contract: Omit<NoraMemoryClaimContract, "promptBlock">) {
  return [
    "NORA_MEMORY_CLAIM_CONTRACT_V1",
    `- mode: ${contract.mode}`,
    `- reason: ${contract.reason}`,
    `- puo_dire_salvato_adesso: ${contract.canSaySavedNow ? "si" : "no"}`,
    `- puo_dire_ripreso_da_memoria: ${contract.canSayRecallExisting ? "si" : "no"}`,
    `- puo_dire_tenuto_vivo: ${contract.canSayKeepAlive ? "si" : "no"}`,
    `- evita_imparato: ${contract.mustAvoidLearningClaim ? "si" : "no"}`,
    `- evita_promessa_futura: ${contract.mustAvoidPermanentPromise ? "si" : "no"}`,
    `- Regola visibile: ${contract.visibleLine}`,
    "- Nora non deve mai dire che ha salvato, imparato o ricordera in futuro se il sistema non lo conferma.",
    "- Se sta solo usando continuita o sessione, parla del prossimo passo del locale e non della memoria.",
    "- Se riprende una memoria gia esistente, non presentarla come salvataggio nuovo.",
  ].join("\n");
}

export function buildNoraMemoryClaimContract(args: {
  identity: NoraMemoryIdentity;
  governance: NoraMemoryGovernance;
  recallPolicy: NoraMemoryRecallPolicy;
  decayPolicy: NoraMemoryDecayPolicy;
  candidate: NoraPersistentOperationalMemoryCandidate;
}): NoraMemoryClaimContract {
  const canRecallExisting =
    args.recallPolicy.mode === "use_now" &&
    args.recallPolicy.savedDecisionCount > 0 &&
    args.decayPolicy.canDriveAnswer &&
    args.decayPolicy.mode !== "expired_block";
  const candidateMayBeSaved =
    args.candidate.shouldRemember &&
    args.governance.allowPersistentWrite &&
    args.identity.persistenceClass === "persistent_candidate";

  let mode: NoraMemoryClaimMode = "no_memory_claim";
  let reason = "no_confirmed_memory_claim";

  if (args.decayPolicy.mustAskOrVerifyIfUsed) {
    mode = "verify_before_claim";
    reason = args.decayPolicy.reason;
  } else if (canRecallExisting) {
    mode = "recall_existing";
    reason = "existing_saved_memory_recallable";
  } else if (candidateMayBeSaved) {
    mode = "use_quietly";
    reason = "candidate_pending_real_write";
  } else if (
    args.recallPolicy.canUseSessionMemory ||
    args.decayPolicy.mode === "soft_session"
  ) {
    mode = "use_quietly";
    reason = "session_or_context_memory_only";
  }

  const contractWithoutPrompt: Omit<NoraMemoryClaimContract, "promptBlock"> = {
    shouldUse: true,
    version: "N.memory.claim_contract.1",
    mode,
    reason,
    canSaySavedNow: false,
    canSayRecallExisting: canRecallExisting,
    canSayKeepAlive: candidateMayBeSaved || canRecallExisting,
    mustAvoidLearningClaim: true,
    mustAvoidPermanentPromise: mode !== "recall_existing",
    visibleLine: visibleLineFor(mode),
    summary: `memory_claim_contract:${mode}:${reason}`,
  };

  return {
    ...contractWithoutPrompt,
    promptBlock: buildPromptBlock(contractWithoutPrompt),
  };
}

export function applyNoraMemoryClaimContractToFinalAnswer(args: {
  answer: string;
  contract: NoraMemoryClaimContract;
  write: NoraPersistentOperationalMemoryWriteResult;
  confirmationAudit: NoraPersistentOperationalMemoryUserConfirmationAudit;
  confirmationLine: string | null;
}): NoraMemoryClaimFinalAudit {
  const raw = String(args.answer || "").trim();
  const lower = normalizeText(raw);
  const savedRisk = hasSavedClaim(lower);
  const recallRisk = hasRecallClaim(lower);
  const canSaySavedNow =
    args.write.saved &&
    args.write.verified &&
    args.confirmationAudit.confirmationAllowed;
  const canSayRecallExisting =
    args.contract.canSayRecallExisting ||
    (args.write.duplicate && args.write.verified);
  let finalAnswer = raw;

  if (savedRisk || recallRisk) {
    finalAnswer = removeRiskyMemorySentences(finalAnswer, {
      saved: canSaySavedNow,
      recall: canSayRecallExisting,
    });
  }

  if (
    args.confirmationLine &&
    canSaySavedNow &&
    !normalizeText(finalAnswer).includes(normalizeText(args.confirmationLine))
  ) {
    finalAnswer = `${finalAnswer.trim()}\n\n${args.confirmationLine}`.trim();
  }

  if (!finalAnswer) {
    finalAnswer =
      "Tengo il punto sul tavolo per questa risposta. Per renderlo memoria del locale serve un salvataggio confermato dal sistema.";
  }

  const finalChanged = finalAnswer !== raw;
  const warning =
    finalChanged && !canSaySavedNow && savedRisk
      ? "removed_unconfirmed_save_claim"
      : finalChanged && !canSayRecallExisting && recallRisk
        ? "removed_unconfirmed_recall_claim"
        : null;

  return {
    shouldUse: true,
    version: "N.memory.claim_contract.final.1",
    mode: canSaySavedNow ? "confirm_saved_now" : args.contract.mode,
    reason: warning || args.contract.reason,
    originalHadRiskyClaim: savedRisk || recallRisk,
    finalChanged,
    canSaySavedNow,
    canSayRecallExisting,
    canSayKeepAlive: args.contract.canSayKeepAlive || canSaySavedNow,
    warning,
    finalAnswer,
    summary: `memory_claim_final:${finalChanged ? "changed" : "kept"}:${warning || "ok"}`,
  };
}
