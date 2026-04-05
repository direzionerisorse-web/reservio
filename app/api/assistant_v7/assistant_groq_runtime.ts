// app/api/assistant_v7/assistant_groq_runtime.ts
// Runtime/config Groq isolato per Nora Brain AI.
// Mantiene comportamento invariato e resta piccolo, leggibile, riusabile.

export const GROQ_API_KEY =
  process.env.GROQ_API_KEY || process.env.NEXT_PUBLIC_GROQ_API_KEY || "";

export const GROQ_BASE_URL =
  process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";

export const DEFAULT_GROQ_CHAT_MODEL =
  process.env.GROQ_CHAT_MODEL || "llama-3.3-70b-versatile";

/**
 * Enterprise 2030:
 * - embeddings Groq spesso non disponibili (404)
 * - di default li teniamo OFF, e li abiliti solo se vuoi (env)
 *
 * Per abilitarli:
 *   GROQ_EMBEDDINGS_ENABLED=true
 *   GROQ_EMBEDDINGS_MODEL=<modello supportato da Groq>
 */
export const GROQ_EMBEDDINGS_ENABLED =
  String(process.env.GROQ_EMBEDDINGS_ENABLED || "").toLowerCase() === "true";

export const DEFAULT_GROQ_EMBEDDINGS_MODEL =
  process.env.GROQ_EMBEDDINGS_MODEL || ""; // vuoto = disabilitato

let warnedEmbeddingsOnce = false;
let warnedEmbeddings404 = false;

export async function createGroqEmbedding(
  input: string,
): Promise<number[] | null> {
  if (!GROQ_API_KEY) return null;

  if (!GROQ_EMBEDDINGS_ENABLED || !DEFAULT_GROQ_EMBEDDINGS_MODEL) {
    if (!warnedEmbeddingsOnce) {
      warnedEmbeddingsOnce = true;
      console.warn(
        "Groq embeddings disattivati (default). Abilita con GROQ_EMBEDDINGS_ENABLED=true + GROQ_EMBEDDINGS_MODEL.",
      );
    }
    return null;
  }

  try {
    const res = await fetch(`${GROQ_BASE_URL}/embeddings`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: DEFAULT_GROQ_EMBEDDINGS_MODEL,
        input,
      }),
    });

    if (res.status === 404) {
      if (!warnedEmbeddings404) {
        warnedEmbeddings404 = true;
        console.warn(
          "Groq embeddings non disponibili (404). RAG embeddings disattivato; useremo fallback testuale (se disponibile).",
        );
      }
      return null;
    }

    if (!res.ok) {
      console.warn("Groq Embeddings API error:", res.status, res.statusText);
      return null;
    }

    const json = await res.json();
    const vector = json?.data?.[0]?.embedding;
    if (!Array.isArray(vector)) return null;
    return vector as number[];
  } catch (err) {
    console.error("createGroqEmbedding error:", err);
    return null;
  }
}