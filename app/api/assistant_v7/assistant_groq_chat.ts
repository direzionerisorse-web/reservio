// app/api/assistant_v7/assistant_groq_chat.ts
// Wrapper low-level per chat Groq.
// SERVER-ONLY: nessuna logica di business Nora, solo chiamata provider.

import {
  GROQ_API_KEY,
  GROQ_BASE_URL,
  DEFAULT_GROQ_CHAT_MODEL,
} from "./assistant_groq_runtime";

export interface GroqChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GroqChatCompletionResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: "assistant";
      content: string | null;
    };
    finish_reason: string | null;
  }>;
  usage?: Record<string, any>;
}

export async function callGroqChat(
  messages: GroqChatMessage[],
  options?: { temperature?: number; model?: string },
): Promise<GroqChatCompletionResponse> {
  if (!GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY mancante: configurala nel file .env");
  }

  const model = options?.model || DEFAULT_GROQ_CHAT_MODEL;
  const temperature = options?.temperature ?? 0.4;

  const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature,
      messages,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Groq Chat API error: ${res.status} ${res.statusText} — ${text}`,
    );
  }

  return (await res.json()) as GroqChatCompletionResponse;
}