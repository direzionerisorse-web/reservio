import {
  GROQ_API_KEY,
  GROQ_BASE_URL,
  DEFAULT_GROQ_CHAT_MODEL,
} from "./assistant_groq_runtime";

export type NoraChatProviderId = "groq" | "gemini";

export type NoraChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type NoraChatProviderAttempt = {
  provider: NoraChatProviderId;
  model: string;
  attempted: boolean;
  ok: boolean;
  error: string | null;
  latencyMs: number;
  timeoutMs: number | null;
};

export type NoraChatProviderPlan = {
  order: NoraChatProviderId[];
  primaryProvider: NoraChatProviderId | null;
  primaryModel: string | null;
  configuredProviders: NoraChatProviderId[];
};

export type NoraChatCompletion = {
  provider: NoraChatProviderId;
  model: string;
  content: string;
  raw: unknown;
  attempts: NoraChatProviderAttempt[];
};

export class NoraChatProviderError extends Error {
  attempts: NoraChatProviderAttempt[];

  constructor(message: string, attempts: NoraChatProviderAttempt[]) {
    super(message);
    this.name = "NoraChatProviderError";
    Object.setPrototypeOf(this, NoraChatProviderError.prototype);
    this.attempts = attempts.map((attempt) => ({ ...attempt }));
  }
}

const DEFAULT_PROVIDER_TIMEOUT_MS = 14_000;
const MIN_PROVIDER_TIMEOUT_MS = 3_000;
const MAX_PROVIDER_TIMEOUT_MS = 45_000;

function envText(key: string) {
  return String(process.env[key] || "").trim();
}

function envNumber(key: string) {
  const parsed = Number(envText(key));
  return Number.isFinite(parsed) ? parsed : null;
}

function getProviderTimeoutMs() {
  const configured = envNumber("NORA_CHAT_PROVIDER_TIMEOUT_MS");
  const value = configured ?? DEFAULT_PROVIDER_TIMEOUT_MS;
  return Math.max(
    MIN_PROVIDER_TIMEOUT_MS,
    Math.min(MAX_PROVIDER_TIMEOUT_MS, Math.round(value)),
  );
}

function isAbortError(error: unknown) {
  return (
    error instanceof DOMException && error.name === "AbortError"
  ) || (error instanceof Error && error.name === "AbortError");
}

async function withProviderTimeout<T>(
  timeoutMs: number,
  run: (signal: AbortSignal) => Promise<T>,
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await run(controller.signal);
  } catch (error) {
    if (isAbortError(error)) {
      throw new Error(`provider_timeout_${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function parseProviderOrder(): NoraChatProviderId[] {
  const raw = envText("NORA_CHAT_PROVIDER_ORDER") || "groq,gemini";
  const out = raw
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter((item): item is NoraChatProviderId => item === "groq" || item === "gemini");
  return out.length ? Array.from(new Set(out)) : ["groq", "gemini"];
}

function providerModel(provider: NoraChatProviderId) {
  if (provider === "groq") return envText("GROQ_CHAT_MODEL") || DEFAULT_GROQ_CHAT_MODEL;
  return envText("GEMINI_CHAT_MODEL") || "gemini-2.5-flash";
}

function providerApiKey(provider: NoraChatProviderId) {
  if (provider === "groq") return GROQ_API_KEY;
  return envText("GEMINI_API_KEY") || envText("GOOGLE_API_KEY");
}

function isProviderConfigured(provider: NoraChatProviderId) {
  return !!providerApiKey(provider);
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return String(error || "unknown_provider_error");
}

export function getNoraChatProviderPlan(): NoraChatProviderPlan {
  const order = parseProviderOrder();
  const configuredProviders = order.filter(isProviderConfigured);
  const primaryProvider = configuredProviders[0] || null;
  return {
    order,
    primaryProvider,
    primaryModel: primaryProvider ? providerModel(primaryProvider) : null,
    configuredProviders,
  };
}

export function hasConfiguredNoraChatProvider() {
  return getNoraChatProviderPlan().configuredProviders.length > 0;
}

export function getNoraChatProviderErrorAttempts(error: unknown) {
  if (error instanceof NoraChatProviderError) {
    return error.attempts.map((attempt) => ({ ...attempt }));
  }

  const maybeAttempts = (error as { attempts?: unknown } | null)?.attempts;
  return Array.isArray(maybeAttempts)
    ? (maybeAttempts as NoraChatProviderAttempt[]).map((attempt) => ({ ...attempt }))
    : [];
}

async function callGroqChatProvider(args: {
  messages: NoraChatMessage[];
  temperature: number;
  model: string;
  signal?: AbortSignal;
}) {
  if (!GROQ_API_KEY) throw new Error("missing_groq_api_key");

  const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method: "POST",
    signal: args.signal,
    headers: {
      Authorization: `Bearer ${GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: args.model,
      temperature: args.temperature,
      messages: args.messages,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`groq_http_${res.status}:${text.slice(0, 300)}`);
  }

  const raw = await res.json();
  const content = String(raw?.choices?.[0]?.message?.content || "").trim();
  if (!content) throw new Error("groq_empty_content");
  return { content, raw };
}

async function callGeminiChatProvider(args: {
  messages: NoraChatMessage[];
  temperature: number;
  model: string;
  signal?: AbortSignal;
}) {
  const apiKey = providerApiKey("gemini");
  if (!apiKey) throw new Error("missing_gemini_api_key");

  const systemText = args.messages
    .filter((message) => message.role === "system")
    .map((message) => message.content)
    .join("\n\n")
    .trim();
  const conversation = args.messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    }));

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(args.model)}:generateContent`,
    {
      method: "POST",
      signal: args.signal,
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: systemText ? { parts: [{ text: systemText }] } : undefined,
        contents: conversation,
        generationConfig: {
          temperature: args.temperature,
        },
      }),
    },
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`gemini_http_${res.status}:${text.slice(0, 300)}`);
  }

  const raw = await res.json();
  const content = String(
    raw?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part?.text || "")
      .join("") || "",
  ).trim();
  if (!content) throw new Error("gemini_empty_content");
  return { content, raw };
}

async function callProvider(args: {
  provider: NoraChatProviderId;
  messages: NoraChatMessage[];
  temperature: number;
  model: string;
  signal?: AbortSignal;
}) {
  if (args.provider === "groq") {
    return callGroqChatProvider(args);
  }
  return callGeminiChatProvider(args);
}

export async function callNoraChat(
  messages: NoraChatMessage[],
  options?: {
    temperature?: number;
    modelByProvider?: Partial<Record<NoraChatProviderId, string>>;
  },
): Promise<NoraChatCompletion> {
  const plan = getNoraChatProviderPlan();
  const temperature = options?.temperature ?? 0.35;
  const providerTimeoutMs = getProviderTimeoutMs();
  const attempts: NoraChatProviderAttempt[] = [];

  for (const provider of plan.order) {
    const model = options?.modelByProvider?.[provider] || providerModel(provider);
    const startedAt = Date.now();

    if (!isProviderConfigured(provider)) {
      attempts.push({
        provider,
        model,
        attempted: false,
        ok: false,
        error: `missing_${provider}_api_key`,
        latencyMs: Date.now() - startedAt,
        timeoutMs: null,
      });
      continue;
    }

    try {
      const result = await withProviderTimeout(providerTimeoutMs, (signal) =>
        callProvider({
          provider,
          messages,
          temperature,
          model,
          signal,
        }),
      );
      attempts.push({
        provider,
        model,
        attempted: true,
        ok: true,
        error: null,
        latencyMs: Date.now() - startedAt,
        timeoutMs: providerTimeoutMs,
      });
      return {
        provider,
        model,
        content: result.content,
        raw: result.raw,
        attempts,
      };
    } catch (error) {
      attempts.push({
        provider,
        model,
        attempted: true,
        ok: false,
        error: errorMessage(error),
        latencyMs: Date.now() - startedAt,
        timeoutMs: providerTimeoutMs,
      });
    }
  }

  const lastError =
    attempts
      .map((attempt) => attempt.error)
      .filter(Boolean)
      .pop() || "no_chat_provider_available";
  throw new NoraChatProviderError(lastError, attempts);
}
