import type { MemoryContextItem } from "./assistant_memory_context";

export type NoraMemoryUsePolicyMode =
  | "off"
  | "apply"
  | "prefer_recent_correction"
  | "verify_first"
  | "conflict_review";

export type NoraMemoryUsePolicy = {
  shouldUse: boolean;
  version: "N.nora.memory.use-policy.1";
  mode: NoraMemoryUsePolicyMode;
  reason: string;
  approvedCount: number;
  staleCount: number;
  conflictCount: number;
  unapprovedCount: number;
  policyLines: string[];
  promptBlock: string;
  summary: string;
};

export type NoraMemoryUsePolicyFinalAudit = {
  version: "N.nora.memory.use-policy.1";
  applied: boolean;
  reason: string;
  finalAnswer: string;
  summary: string;
};

function compactText(value: unknown, max = 240) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  return text.length <= max ? text : text.slice(0, Math.max(0, max - 1)).trim();
}

function normalizeText(value: unknown) {
  return compactText(value, 1800)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function evidenceStatus(item: MemoryContextItem) {
  return normalizeText(asRecord(item.evidence)?.status || "");
}

function isApproved(item: MemoryContextItem) {
  const status = evidenceStatus(item);
  return !status || status === "approved" || status === "active";
}

function isNoraMemory(item: MemoryContextItem) {
  return [
    "nora_style_preference",
    "nora_local_preference",
    "nora_procedure_preference",
    "nora_forbidden_phrase",
  ].includes(normalizeText(item.kind));
}

function itemText(item: MemoryContextItem) {
  return normalizeText(
    [item.kind, item.title, item.summary, item.details].filter(Boolean).join(" "),
  );
}

function createdAgeDays(item: MemoryContextItem) {
  const createdMs = Date.parse(String(item.created_at || ""));
  if (!Number.isFinite(createdMs)) return null;
  return Math.max(0, Math.floor((Date.now() - createdMs) / 86_400_000));
}

function serviceDateAgeDays(item: MemoryContextItem, referenceServiceDate?: string | null) {
  if (!item.service_date || !referenceServiceDate) return null;
  const itemMs = Date.parse(`${item.service_date}T00:00:00Z`);
  const refMs = Date.parse(`${referenceServiceDate}T00:00:00Z`);
  if (!Number.isFinite(itemMs) || !Number.isFinite(refMs)) return null;
  return Math.floor((refMs - itemMs) / 86_400_000);
}

function isStale(item: MemoryContextItem, referenceServiceDate?: string | null) {
  if (isNoraMemory(item) && !item.service_date) return false;

  const serviceAge = serviceDateAgeDays(item, referenceServiceDate);
  if (typeof serviceAge === "number" && serviceAge > 21) return true;

  const createdAge = createdAgeDays(item);
  return typeof createdAge === "number" && createdAge > 120 && !isNoraMemory(item);
}

function hasPositiveDirective(text: string) {
  return /\b(sempre|da ora in poi|preferiamo|facciamo|usa|apri|chiedi prima)\b/.test(
    text,
  );
}

function hasNegativeDirective(text: string) {
  return /\b(mai|non usare|non dire|non aprire|non facciamo|evita)\b/.test(text);
}

function detectConflicts(items: MemoryContextItem[]) {
  const active = (items || []).filter((item) => isApproved(item));
  const conflicts: string[] = [];

  for (let i = 0; i < active.length; i += 1) {
    const left = active[i];
    const leftText = itemText(left);
    if (!leftText) continue;

    for (let j = i + 1; j < active.length; j += 1) {
      const right = active[j];
      const rightText = itemText(right);
      if (!rightText) continue;

      const sameKind = normalizeText(left.kind) === normalizeText(right.kind);
      const bothNora = isNoraMemory(left) && isNoraMemory(right);
      const opposite =
        (hasPositiveDirective(leftText) && hasNegativeDirective(rightText)) ||
        (hasNegativeDirective(leftText) && hasPositiveDirective(rightText));

      if ((sameKind || bothNora) && opposite) {
        conflicts.push(
          compactText(`${left.title || left.kind} <> ${right.title || right.kind}`, 160),
        );
      }
    }
  }

  return Array.from(new Set(conflicts));
}

function resolveMode(args: {
  approvedCount: number;
  staleCount: number;
  conflictCount: number;
  recentCorrectionCount: number;
  unapprovedCount: number;
}): NoraMemoryUsePolicyMode {
  if (!args.approvedCount && !args.unapprovedCount) return "off";
  if (args.conflictCount > 0) return "conflict_review";
  if (args.staleCount > 0 || args.unapprovedCount > 0) return "verify_first";
  if (args.recentCorrectionCount > 0) return "prefer_recent_correction";
  return "apply";
}

function policyLinesFor(mode: NoraMemoryUsePolicyMode) {
  switch (mode) {
    case "conflict_review":
      return [
        "se due memorie sembrano in conflitto, non scegliere a caso",
        "usa la correzione piu recente solo per il tono, ma chiedi conferma per procedura o dati operativi",
        "spiega al ristoratore il dubbio in parole semplici e fai una sola domanda",
      ];
    case "verify_first":
      return [
        "se una memoria e vecchia, non approvata o poco chiara, usala solo come indizio",
        "non presentarla come regola del locale",
        "chiedi conferma prima di applicarla a procedure, clienti, menu, prezzi, allergeni o invii",
      ];
    case "prefer_recent_correction":
      return [
        "applica prima la correzione recente del titolare",
        "non ripetere l'errore appena corretto",
        "non dire che hai salvato la correzione se il writer non lo ha verificato",
      ];
    case "apply":
      return [
        "usa la memoria approvata per rendere la risposta piu aderente al locale",
        "i dati live e le conferme richieste restano davanti alla memoria",
        "non nominare memoria tecnica nella risposta visibile",
      ];
    case "off":
    default:
      return [];
  }
}

function buildPromptBlock(policy: Omit<NoraMemoryUsePolicy, "promptBlock">) {
  if (!policy.shouldUse) return "";

  return [
    "NORA_MEMORY_USE_POLICY_V1",
    `- mode: ${policy.mode}`,
    `- reason: ${policy.reason}`,
    `- approved_count: ${policy.approvedCount}`,
    `- stale_count: ${policy.staleCount}`,
    `- conflict_count: ${policy.conflictCount}`,
    `- unapproved_count: ${policy.unapprovedCount}`,
    "- Scopo: usare la memoria utile senza trasformarla in dogma.",
    "- Il dato live, la sicurezza del ristoratore e le conferme obbligatorie vincono sempre sulla memoria.",
    "REGOLE_USO_MEMORIA:",
    ...policy.policyLines.map((line) => `- ${line}`),
  ].join("\n");
}

export function buildNoraMemoryUsePolicy(args: {
  referenceServiceDate?: string | null;
  styleItems?: MemoryContextItem[] | null;
  localPreferenceItems?: MemoryContextItem[] | null;
  recentCorrectionItems?: MemoryContextItem[] | null;
  continuityItems?: MemoryContextItem[] | null;
}): NoraMemoryUsePolicy {
  const items = [
    ...(args.styleItems || []),
    ...(args.localPreferenceItems || []),
    ...(args.recentCorrectionItems || []),
    ...(args.continuityItems || []).filter((item) => !isNoraMemory(item)),
  ];
  const approvedItems = items.filter(isApproved);
  const staleCount = approvedItems.filter((item) =>
    isStale(item, args.referenceServiceDate),
  ).length;
  const unapprovedCount = items.length - approvedItems.length;
  const conflicts = detectConflicts(approvedItems);
  const recentCorrectionCount = (args.recentCorrectionItems || []).filter(isApproved).length;
  const mode = resolveMode({
    approvedCount: approvedItems.length,
    staleCount,
    conflictCount: conflicts.length,
    recentCorrectionCount,
    unapprovedCount,
  });
  const policyLines = policyLinesFor(mode);
  const reason =
    mode === "off"
      ? "no_memory_policy_needed"
      : mode === "conflict_review"
        ? "memory_conflict_requires_owner_review"
        : mode === "verify_first"
          ? "memory_needs_confirmation_before_strong_use"
          : mode === "prefer_recent_correction"
            ? "recent_correction_should_drive_response"
            : "approved_memory_can_shape_response";

  const withoutPrompt: Omit<NoraMemoryUsePolicy, "promptBlock"> = {
    shouldUse: mode !== "off",
    version: "N.nora.memory.use-policy.1",
    mode,
    reason,
    approvedCount: approvedItems.length,
    staleCount,
    conflictCount: conflicts.length,
    unapprovedCount,
    policyLines,
    summary:
      mode === "off"
        ? "memory_use_policy:off"
        : `memory_use_policy:${mode}:approved=${approvedItems.length}:stale=${staleCount}:conflicts=${conflicts.length}:unapproved=${unapprovedCount}`,
  };

  return {
    ...withoutPrompt,
    promptBlock: buildPromptBlock(withoutPrompt),
  };
}

export function applyNoraMemoryUsePolicyToFinalAnswer(args: {
  answer: string;
  policy: NoraMemoryUsePolicy;
}): NoraMemoryUsePolicyFinalAudit {
  const original = String(args.answer || "").trim();
  let finalAnswer = original;

  if (!args.policy.shouldUse || !original) {
    return {
      version: "N.nora.memory.use-policy.1",
      applied: false,
      reason: args.policy.reason,
      finalAnswer: original,
      summary: "memory_use_policy_final:off",
    };
  }

  if (args.policy.mode === "verify_first" || args.policy.mode === "conflict_review") {
    finalAnswer = finalAnswer
      .replace(/\b(da noi si fa sempre|questa e la regola del locale)\b/giu, "questa sembra la linea del locale")
      .replace(/\b(me lo ricordo|mi ricordo)\b/giu, "lo tengo presente qui");
  }

  const applied = finalAnswer !== original;

  return {
    version: "N.nora.memory.use-policy.1",
    applied,
    reason: applied ? "softened_unverified_memory_claim" : args.policy.reason,
    finalAnswer,
    summary: applied
      ? `memory_use_policy_final:applied:${args.policy.mode}`
      : `memory_use_policy_final:no_change:${args.policy.mode}`,
  };
}
