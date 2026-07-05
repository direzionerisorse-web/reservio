import type { NoraChatProviderId } from "./assistant_chat_provider_router";

export type NoraAiTokenUsage = {
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  raw: unknown;
};

export type NoraAiCostEstimate = {
  currency: "USD";
  inputUsdPerMillion: number | null;
  outputUsdPerMillion: number | null;
  inputCostUsd: number | null;
  outputCostUsd: number | null;
  totalCostUsd: number | null;
  source: "configured" | "known_pricing" | "unknown";
};

export type NoraAiUsageCostMeta = {
  provider: NoraChatProviderId | null;
  model: string | null;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  inputUsdPerMillion: number | null;
  outputUsdPerMillion: number | null;
  inputCostUsd: number | null;
  outputCostUsd: number | null;
  totalCostUsd: number | null;
  costSource: NoraAiCostEstimate["source"];
};

type Pricing = {
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
};

function safeNumber(input: unknown): number | null {
  const value = Number(input);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function normalizeModel(input: unknown) {
  return String(input || "").trim().toLowerCase();
}

function readNestedNumber(source: any, paths: string[][]) {
  for (const path of paths) {
    let current = source;
    for (const key of path) {
      current = current?.[key];
    }
    const value = safeNumber(current);
    if (value !== null) return value;
  }
  return null;
}

function envPricing(provider: NoraChatProviderId | null, model: string | null): Pricing | null {
  const providerKey = String(provider || "unknown").toUpperCase();
  const modelKey = normalizeModel(model)
    .replace(/[^A-Z0-9]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase();
  const modelInputKey = modelKey
    ? `NORA_AI_PRICE_${providerKey}_${modelKey}_INPUT_USD_PER_MILLION`
    : null;
  const modelOutputKey = modelKey
    ? `NORA_AI_PRICE_${providerKey}_${modelKey}_OUTPUT_USD_PER_MILLION`
    : null;
  const genericInputKey = `NORA_AI_PRICE_${providerKey}_INPUT_USD_PER_MILLION`;
  const genericOutputKey = `NORA_AI_PRICE_${providerKey}_OUTPUT_USD_PER_MILLION`;

  const input =
    safeNumber(modelInputKey ? process.env[modelInputKey] : null) ??
    safeNumber(process.env[genericInputKey]);
  const output =
    safeNumber(modelOutputKey ? process.env[modelOutputKey] : null) ??
    safeNumber(process.env[genericOutputKey]);
  if (input === null || output === null) return null;
  return { inputUsdPerMillion: input, outputUsdPerMillion: output };
}

function knownPricing(provider: NoraChatProviderId | null, model: string | null): Pricing | null {
  const normalized = normalizeModel(model);
  if (provider === "groq") {
    if (normalized.includes("llama-3.1-8b") || normalized.includes("llama3-8b")) {
      return { inputUsdPerMillion: 0.05, outputUsdPerMillion: 0.08 };
    }
    if (normalized.includes("llama-3.3-70b") || normalized.includes("llama3-70b")) {
      return { inputUsdPerMillion: 0.59, outputUsdPerMillion: 0.79 };
    }
    if (normalized.includes("openai/gpt-oss-20b") || normalized.includes("gpt-oss-20b")) {
      return { inputUsdPerMillion: 0.075, outputUsdPerMillion: 0.3 };
    }
    if (normalized.includes("openai/gpt-oss-120b") || normalized.includes("gpt-oss-120b")) {
      return { inputUsdPerMillion: 0.15, outputUsdPerMillion: 0.6 };
    }
    if (normalized.includes("llama-4-scout") || normalized.includes("scout")) {
      return { inputUsdPerMillion: 0.11, outputUsdPerMillion: 0.34 };
    }
    if (normalized.includes("qwen3-32b") || normalized.includes("qwen3 32b")) {
      return { inputUsdPerMillion: 0.29, outputUsdPerMillion: 0.59 };
    }
  }

  return null;
}

export function extractNoraAiTokenUsage(args: {
  provider: NoraChatProviderId | null;
  raw: unknown;
}): NoraAiTokenUsage {
  const raw = args.raw as any;
  const promptTokens = readNestedNumber(raw, [
    ["usage", "prompt_tokens"],
    ["usage", "input_tokens"],
    ["usageMetadata", "promptTokenCount"],
  ]);
  const completionTokens = readNestedNumber(raw, [
    ["usage", "completion_tokens"],
    ["usage", "output_tokens"],
    ["usageMetadata", "candidatesTokenCount"],
  ]);
  const explicitTotal = readNestedNumber(raw, [
    ["usage", "total_tokens"],
    ["usageMetadata", "totalTokenCount"],
  ]);
  const totalTokens =
    explicitTotal ??
    (promptTokens !== null || completionTokens !== null
      ? (promptTokens || 0) + (completionTokens || 0)
      : null);

  return {
    promptTokens,
    completionTokens,
    totalTokens,
    raw: args.provider === "groq" ? raw?.usage ?? null : raw?.usageMetadata ?? null,
  };
}

export function estimateNoraAiCost(args: {
  provider: NoraChatProviderId | null;
  model: string | null;
  usage: NoraAiTokenUsage;
}): NoraAiCostEstimate {
  const configured = envPricing(args.provider, args.model);
  const known = configured ?? knownPricing(args.provider, args.model);
  const source: NoraAiCostEstimate["source"] = configured
    ? "configured"
    : known
      ? "known_pricing"
      : "unknown";

  if (!known) {
    return {
      currency: "USD",
      inputUsdPerMillion: null,
      outputUsdPerMillion: null,
      inputCostUsd: null,
      outputCostUsd: null,
      totalCostUsd: null,
      source,
    };
  }

  const inputCostUsd =
    args.usage.promptTokens === null
      ? null
      : (args.usage.promptTokens / 1_000_000) * known.inputUsdPerMillion;
  const outputCostUsd =
    args.usage.completionTokens === null
      ? null
      : (args.usage.completionTokens / 1_000_000) * known.outputUsdPerMillion;
  const totalCostUsd =
    inputCostUsd === null && outputCostUsd === null
      ? null
      : (inputCostUsd || 0) + (outputCostUsd || 0);

  return {
    currency: "USD",
    inputUsdPerMillion: known.inputUsdPerMillion,
    outputUsdPerMillion: known.outputUsdPerMillion,
    inputCostUsd,
    outputCostUsd,
    totalCostUsd,
    source,
  };
}

export function buildNoraAiUsageCostMeta(args: {
  provider: NoraChatProviderId | null;
  model: string | null;
  raw: unknown;
}): NoraAiUsageCostMeta {
  const usage = extractNoraAiTokenUsage({ provider: args.provider, raw: args.raw });
  const cost = estimateNoraAiCost({
    provider: args.provider,
    model: args.model,
    usage,
  });

  return {
    provider: args.provider,
    model: args.model,
    promptTokens: usage.promptTokens,
    completionTokens: usage.completionTokens,
    totalTokens: usage.totalTokens,
    inputUsdPerMillion: cost.inputUsdPerMillion,
    outputUsdPerMillion: cost.outputUsdPerMillion,
    inputCostUsd: cost.inputCostUsd,
    outputCostUsd: cost.outputCostUsd,
    totalCostUsd: cost.totalCostUsd,
    costSource: cost.source,
  };
}
