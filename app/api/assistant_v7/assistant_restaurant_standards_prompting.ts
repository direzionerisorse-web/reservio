// app/api/assistant_v7/assistant_restaurant_standards_prompting.ts
// Nora Restaurant Standards Prompting V1
// Trasforma il contesto standards del locale in una mini regola pronta
// per il prompting, senza mischiare scoring e costruzione del context.

import type {
  RestaurantStandardsConfidence,
} from "./assistant_restaurant_standards_context";
import type {
  RestaurantStandardType,
} from "./assistant_restaurant_standards_scoring";

export type RestaurantStandardsPromptHintStrength =
  | "background"
  | "supporting"
  | "guiding";

export type RestaurantStandardsPromptHint = {
  shouldMentionLocalStandards: boolean;
  shouldUseAsGuidance: boolean;
  shouldUseOnlyAsBackground: boolean;
  strength: RestaurantStandardsPromptHintStrength;
  dominantType: RestaurantStandardType | null;
  topTypes: RestaurantStandardType[];
  line: string;
};

type BuildRestaurantStandardsPromptHintArgs = {
  hasStandards: boolean;
  confidence: RestaurantStandardsConfidence;
  typedSourceCount: number;
  dominantType: RestaurantStandardType | null;
  topTypes: RestaurantStandardType[];
};

function standardTypeLabel(type: RestaurantStandardType): string {
  switch (type) {
    case "service_sequence":
      return "sequenza di servizio";
    case "opening":
      return "apertura";
    case "closing":
      return "chiusura";
    case "haccp":
      return "haccp";
    case "cleaning":
      return "pulizia";
    case "mise_en_place":
      return "mise en place";
    case "hospitality":
      return "accoglienza";
    case "roles":
      return "ruoli";
    default:
      return "standard locale";
  }
}

export function buildRestaurantStandardsPromptHint(
  args: BuildRestaurantStandardsPromptHintArgs,
): RestaurantStandardsPromptHint {
  const {
    hasStandards,
    confidence,
    typedSourceCount,
    dominantType,
    topTypes,
  } = args;

  if (!hasStandards || typedSourceCount <= 0) {
    return {
      shouldMentionLocalStandards: false,
      shouldUseAsGuidance: false,
      shouldUseOnlyAsBackground: true,
      strength: "background",
      dominantType: null,
      topTypes: [],
      line: "STANDARD_LOCALE_PROMPT_HINT: nessuno standard locale abbastanza forte da usare come guida attiva; se presenti, restano solo sullo sfondo.",
    };
  }

  if (confidence === "high" && typedSourceCount >= 2) {
    const dominant =
      dominantType && dominantType !== "generic"
        ? standardTypeLabel(dominantType)
        : null;

    return {
      shouldMentionLocalStandards: true,
      shouldUseAsGuidance: true,
      shouldUseOnlyAsBackground: false,
      strength: "guiding",
      dominantType,
      topTypes: topTypes.slice(0, 3),
      line: dominant
        ? `STANDARD_LOCALE_PROMPT_HINT: standards locali forti e coerenti; usali come guida pratica del posto, soprattutto su ${dominant}, senza superare live e grounding.`
        : "STANDARD_LOCALE_PROMPT_HINT: standards locali forti e coerenti; usali come guida pratica del posto, senza superare live e grounding.",
    };
  }

  if (confidence === "medium" || typedSourceCount >= 1) {
    return {
      shouldMentionLocalStandards: true,
      shouldUseAsGuidance: false,
      shouldUseOnlyAsBackground: false,
      strength: "supporting",
      dominantType,
      topTypes: topTypes.slice(0, 3),
      line: "STANDARD_LOCALE_PROMPT_HINT: standards locali utili ma non dominanti; usali solo come supporto di coerenza operativa se davvero pertinenti alla domanda.",
    };
  }

  return {
    shouldMentionLocalStandards: false,
    shouldUseAsGuidance: false,
    shouldUseOnlyAsBackground: true,
    strength: "background",
    dominantType: null,
    topTypes: [],
    line: "STANDARD_LOCALE_PROMPT_HINT: standards locali deboli o poco chiari; non forzarli nella risposta.",
  };
}