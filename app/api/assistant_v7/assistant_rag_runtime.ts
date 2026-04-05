// app/api/assistant_v7/assistant_rag_runtime.ts
// RAG Runtime Helpers
// Estrae dal runtime Groq il blocco RAG tenant-aware
// senza cambiare il comportamento operativo.

import { createClient } from "@supabase/supabase-js";

const RAG_RPC_FUNCTION =
  process.env.RAG_RPC_FUNCTION || "match_assistant_knowledge";

const RAG_RPC_FUNCTION_TEXT =
  process.env.RAG_RPC_FUNCTION_TEXT || "match_assistant_knowledge_text";

const RAG_MAX_CHUNKS = Number(process.env.RAG_MAX_CHUNKS || 6);

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";

const SUPABASE_SERVICE =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE ||
  "";

function sbAdmin() {
  if (!SUPABASE_URL) throw new Error("Missing SUPABASE_URL");
  if (!SUPABASE_SERVICE) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY");
  return createClient(SUPABASE_URL, SUPABASE_SERVICE, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export interface RagChunk {
  id?: string;
  content: string;
  source?: string | null;
  metadata?: unknown;
  score?: number;
}

function buildContextText(chunks: RagChunk[]): string {
  return chunks.map((c, idx) => `[[DOC_${idx + 1}]]\n${c.content}`).join("\n\n");
}

function normalizeRagRowsToChunks(data: unknown): RagChunk[] {
  const chunks: RagChunk[] = [];
  if (!Array.isArray(data)) return chunks;

  for (const row of data) {
    const safeRow = row as Record<string, unknown>;
    chunks.push({
      id:
        typeof safeRow.id === "string"
          ? safeRow.id
          : typeof safeRow.doc_id === "string"
            ? safeRow.doc_id
            : undefined,
      content:
        typeof safeRow.content === "string"
          ? safeRow.content
          : typeof safeRow.chunk === "string"
            ? safeRow.chunk
            : "",
      source:
        typeof safeRow.source === "string"
          ? safeRow.source
          : typeof safeRow.path === "string"
            ? safeRow.path
            : null,
      metadata:
        safeRow.metadata && typeof safeRow.metadata === "object"
          ? safeRow.metadata
          : null,
      score:
        typeof safeRow.score === "number"
          ? safeRow.score
          : typeof safeRow.similarity === "number"
            ? safeRow.similarity
            : undefined,
    });
  }

  return chunks.filter((c) => String(c.content || "").trim().length > 0);
}

async function tryRagRpcEmbedding(opts: {
  sb: ReturnType<typeof sbAdmin>;
  embedding: number[];
  restaurantId?: string | null;
}): Promise<RagChunk[]> {
  const rpcArgs: Record<string, unknown> = {
    query_embedding: opts.embedding,
    match_count: RAG_MAX_CHUNKS,
    match_threshold: 0.75,
  };
  if (opts.restaurantId) rpcArgs.restaurant_id = opts.restaurantId;

  const { data, error } = await opts.sb.rpc(RAG_RPC_FUNCTION, rpcArgs);
  if (error) {
    console.warn("RAG RPC embedding error (ignored):", error.message);
    return [];
  }

  return normalizeRagRowsToChunks(data);
}

async function tryRagRpcText(opts: {
  sb: ReturnType<typeof sbAdmin>;
  query: string;
  restaurantId?: string | null;
}): Promise<RagChunk[]> {
  const rpcArgsText: Record<string, unknown> = {
    query_text: opts.query,
    match_count: RAG_MAX_CHUNKS,
    match_threshold: 0.0,
  };
  if (opts.restaurantId) rpcArgsText.restaurant_id = opts.restaurantId;

  try {
    const { data, error } = await opts.sb.rpc(
      RAG_RPC_FUNCTION_TEXT,
      rpcArgsText,
    );
    if (!error) return normalizeRagRowsToChunks(data);
    console.warn("RAG RPC text error (ignored):", error.message);
  } catch (e) {
    console.warn("RAG RPC text call failed (ignored):", e);
  }

  try {
    const { data, error } = await opts.sb.rpc(RAG_RPC_FUNCTION, rpcArgsText);
    if (!error) return normalizeRagRowsToChunks(data);
    console.warn("RAG RPC fallback query_text error (ignored):", error.message);
  } catch (e) {
    console.warn("RAG RPC fallback query_text call failed (ignored):", e);
  }

  return [];
}

export async function fetchRagContext(args: {
  query: string;
  restaurantId?: string | null;
  createEmbedding: (input: string) => Promise<number[] | null>;
}): Promise<{ contextText: string; chunks: RagChunk[] }> {
  try {
    const sb = sbAdmin();
    const restaurantId = args.restaurantId ?? null;

    const embedding = await args.createEmbedding(args.query);
    if (embedding && embedding.length) {
      const chunks = await tryRagRpcEmbedding({
        sb,
        embedding,
        restaurantId,
      });
      const contextText = chunks.length ? buildContextText(chunks) : "";
      return { contextText, chunks };
    }

    const chunksText = await tryRagRpcText({
      sb,
      query: args.query,
      restaurantId,
    });
    const contextText = chunksText.length ? buildContextText(chunksText) : "";
    return { contextText, chunks: chunksText };
  } catch (err) {
    console.warn("fetchRagContext error (ignored):", err);
    return { contextText: "", chunks: [] };
  }
}