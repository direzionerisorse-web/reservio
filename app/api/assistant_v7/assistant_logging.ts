// app/api/assistant_v7/assistant_logging.ts
// Helper piccoli e puri per logging routing-aware Assistant v7

export type AssistantContextLayer = "director" | "memory" | "docs" | "rag";

export type AssistantKnowledgeLane =
  | "local"
  | "docs"
  | "rag"
  | "mixed"
  | "fallback";

export type AssistantRoutingLogMetaInput = {
  directorContextUsed?: boolean;
  memoryContextUsed?: boolean;
  docsUsed?: boolean;
  ragUsed?: boolean;
  ragAttempted?: boolean;
  ragSkippedReason?: string | null;
  docsAttempted?: boolean;
  routingReason?: string | null;
  contextSufficiencyScore?: number | null;
  selectedProvider?: "groq" | "gemini" | null;
  selectedModel?: string | null;
  totalLatencyMs?: number | null;
  laneLatencyMs?: number | null;
};

export type AssistantRoutingLogMeta = {
  contextLayersUsed: AssistantContextLayer[];
  knowledgeLane: AssistantKnowledgeLane;
  ragAttempted: boolean;
  ragUsed: boolean;
  ragSkippedReason: string | null;
  docsAttempted: boolean;
  docsUsed: boolean;
  routingReason: string | null;
  contextSufficiencyScore: number | null;
  selectedProvider: "groq" | "gemini" | null;
  selectedModel: string | null;
  totalLatencyMs: number | null;
  laneLatencyMs: number | null;
};

function asBool(v: unknown): boolean {
  return v === true;
}

function asNullableString(v: unknown): string | null {
  const s = String(v ?? "").trim();
  return s ? s : null;
}

function asNullableNumber(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function deriveContextLayersUsed(input: {
  directorContextUsed?: boolean;
  memoryContextUsed?: boolean;
  docsUsed?: boolean;
  ragUsed?: boolean;
}): AssistantContextLayer[] {
  const out: AssistantContextLayer[] = [];

  if (asBool(input.directorContextUsed)) out.push("director");
  if (asBool(input.memoryContextUsed)) out.push("memory");
  if (asBool(input.docsUsed)) out.push("docs");
  if (asBool(input.ragUsed)) out.push("rag");

  return out;
}

export function deriveKnowledgeLane(input: {
  directorContextUsed?: boolean;
  memoryContextUsed?: boolean;
  docsUsed?: boolean;
  ragUsed?: boolean;
  ragAttempted?: boolean;
  routingReason?: string | null;
}): AssistantKnowledgeLane {
  const usedDirector = asBool(input.directorContextUsed);
  const usedMemory = asBool(input.memoryContextUsed);
  const usedDocs = asBool(input.docsUsed);
  const usedRag = asBool(input.ragUsed);
  const ragAttempted = asBool(input.ragAttempted);
  const routingReason = asNullableString(input.routingReason);

  const usedLocal = usedDirector || usedMemory;
  const usedCount =
    Number(usedLocal) + Number(usedDocs) + Number(usedRag);

  if (usedCount >= 2) return "mixed";
  if (usedDocs) return "docs";
  if (usedRag) return "rag";
  if (usedLocal) return "local";

  if (
    ragAttempted ||
    routingReason === "fallback_safety" ||
    routingReason === "knowledge_gap" ||
    routingReason === "explicit_explanation_request"
  ) {
    return "fallback";
  }

  return "fallback";
}

export function buildAssistantRoutingLogMeta(
  input: AssistantRoutingLogMetaInput,
): AssistantRoutingLogMeta {
  const contextLayersUsed = deriveContextLayersUsed(input);
  const knowledgeLane = deriveKnowledgeLane(input);

  return {
    contextLayersUsed,
    knowledgeLane,
    ragAttempted: asBool(input.ragAttempted),
    ragUsed: asBool(input.ragUsed),
    ragSkippedReason: asNullableString(input.ragSkippedReason),
    docsAttempted: asBool(input.docsAttempted),
    docsUsed: asBool(input.docsUsed),
    routingReason: asNullableString(input.routingReason),
    contextSufficiencyScore: asNullableNumber(input.contextSufficiencyScore),
    selectedProvider:
      input.selectedProvider === "groq" || input.selectedProvider === "gemini"
        ? input.selectedProvider
        : null,
    selectedModel: asNullableString(input.selectedModel),
    totalLatencyMs: asNullableNumber(input.totalLatencyMs),
    laneLatencyMs: asNullableNumber(input.laneLatencyMs),
  };
}