import type { AssistantReply } from "./1_core";
import type { ParsedIntent } from "./2_nlp_and_parsing";

export interface GroqBrainResult {
  reply: AssistantReply;
  parsedIntent: ParsedIntent;
  usedLLM: boolean;
  ragContext?: string;
  rawModelResponse?: any;
}

export type TutorContextMeta = {
  contextLayersUsed: Array<"director" | "memory" | "docs" | "rag">;
  ragAttempted?: boolean;
  ragUsed?: boolean;
  ragSkippedReason?: string | null;
  docsAttempted?: boolean;
  docsUsed?: boolean;
  routingReason?: string | null;
  contextSufficiencyScore?: number | null;
  selectedProvider?: "groq" | "gemini" | null;
  selectedModel?: string | null;
  operationalResponseLane?: string | null;
  operationalResponseLaneReason?: string | null;
  memoryDriven?: boolean;
  memoryLead?: string[] | null;
};
