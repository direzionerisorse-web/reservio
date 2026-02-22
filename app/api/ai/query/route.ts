import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { supabase } from "@/lib/supabaseClient";

// -----------------------------
// Tenant helpers (cookie-first, query only in dev/explicit debug)
// -----------------------------
function canUseQueryRestaurantId(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const flag = String(process.env.ALLOW_DEBUG_RESTAURANT_QUERY || "").trim();
  return flag === "1" || flag.toLowerCase() === "true";
}

function isLikelyUuid(v: string) {
  return /^[0-9a-fA-F-]{32,36}$/.test(v);
}

function getCookieFromHeader(cookieHeader: string | null, name: string) {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";").map((s) => s.trim());
  for (const p of parts) {
    const eq = p.indexOf("=");
    if (eq <= 0) continue;
    const k = p.slice(0, eq).trim();
    const v = p.slice(eq + 1).trim();
    if (k === name) return decodeURIComponent(v);
  }
  return null;
}

function getRestaurantIdFromRequest(req: Request): {
  restaurantId: string | null;
  source: "cookie" | "query" | "none";
} {
  const cookieHeader = req.headers.get("cookie");
  const ridFromCookie =
    getCookieFromHeader(cookieHeader, "active-restaurant-id") ||
    getCookieFromHeader(cookieHeader, "restaurant_id");

  if (ridFromCookie && ridFromCookie.trim())
    return { restaurantId: ridFromCookie.trim(), source: "cookie" };

  if (canUseQueryRestaurantId()) {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("restaurantId") || searchParams.get("restaurant_id") || "").trim();
    if (q) return { restaurantId: q, source: "query" };
  }

  return { restaurantId: null, source: "none" };
}

function getDbClientOrThrow() {
  const sb = supabaseAdmin() || supabase;
  if (!sb) throw new Error("supabase client unavailable");
  return sb;
}

// -----------------------------
// Fetch hardening (timeout + retry/backoff)
// -----------------------------
function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function isTransientStatus(status: number) {
  return (
    status === 408 ||
    status === 425 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  );
}

async function fetchJsonWithTimeout(url: string, init: RequestInit, timeoutMs: number) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    const json = await res.json().catch(() => null);
    return { res, json };
  } finally {
    clearTimeout(id);
  }
}

async function groqFetchWithRetry(url: string, init: RequestInit) {
  const maxAttempts = 4;
  let lastErr: any = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const { res, json } = await fetchJsonWithTimeout(url, init, 18_000);

      if (!res.ok) {
        const status = res.status;
        const msg = String(json?.error?.message || json?.error || json?.message || res.statusText || "");
        const err = new Error(`Groq HTTP ${status}${msg ? `: ${msg}` : ""}`);
        (err as any).status = status;
        (err as any).payload = json;
        if (isTransientStatus(status)) throw err;
        return { ok: false as const, status, json, error: err };
      }

      return { ok: true as const, status: res.status, json };
    } catch (e: any) {
      lastErr = e;
      const status = Number(e?.status);
      const transient =
        Number.isFinite(status)
          ? isTransientStatus(status)
          : String(e?.name || "").toLowerCase() === "aborterror" ||
            String(e?.message || "").toLowerCase().includes("timeout");

      if (!transient) break;

      const base = status === 429 ? 900 : 450;
      const backoff = base * Math.pow(1.7, attempt - 1);
      const jitter = Math.floor(Math.random() * 180);
      await sleep(Math.min(6500, Math.floor(backoff + jitter)));
    }
  }

  return { ok: false as const, status: 0, json: null, error: lastErr };
}

// -----------------------------
// OpenAI embeddings (optional) — fallback to keyword search when unavailable/quota
// -----------------------------
function hasOpenAIKey() {
  return !!String(process.env.OPENAI_API_KEY || "").trim();
}

function isQuotaOrAuthError(json: any) {
  const code = String(json?.error?.code || "").toLowerCase();
  const type = String(json?.error?.type || "").toLowerCase();
  const msg = String(json?.error?.message || "").toLowerCase();
  return (
    code.includes("insufficient_quota") ||
    msg.includes("exceeded your current quota") ||
    msg.includes("billing") ||
    code.includes("invalid_api_key") ||
    msg.includes("didn't provide an api key") ||
    type.includes("insufficient_quota")
  );
}

async function openaiEmbeddingsBestEffort(input: string) {
  if (!hasOpenAIKey()) return { ok: false as const, status: 0, json: null };

  const maxAttempts = 3;
  let last: any = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const { res, json } = await fetchJsonWithTimeout(
      "https://api.openai.com/v1/embeddings",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "text-embedding-3-small",
          input,
        }),
      },
      18_000
    );

    if (!res.ok) {
      last = { status: res.status, json };
      // su quota/auth non ha senso ritentare
      if (isQuotaOrAuthError(json)) return { ok: false as const, status: res.status, json };
      if (!isTransientStatus(res.status)) return { ok: false as const, status: res.status, json };

      const base = res.status === 429 ? 900 : 450;
      const backoff = base * Math.pow(1.7, attempt - 1);
      const jitter = Math.floor(Math.random() * 180);
      await sleep(Math.min(6500, Math.floor(backoff + jitter)));
      continue;
    }

    return { ok: true as const, status: res.status, json };
  }

  return { ok: false as const, status: last?.status || 0, json: last?.json || null };
}

// -----------------------------
// Helpers: safe context + tenant-safe filtering
// -----------------------------
function safeString(v: any, max = 4000) {
  const s = String(v ?? "");
  if (s.length <= max) return s;
  return s.slice(0, max);
}

function sanitizeContext(input: any) {
  const c = input && typeof input === "object" ? input : {};
  const out: any = {};
  for (const k of Object.keys(c)) {
    if (k === "matched_docs") continue; // non fidarti del client
    const v = (c as any)[k];
    if (typeof v === "string") out[k] = safeString(v, 800);
    else if (typeof v === "number" || typeof v === "boolean") out[k] = v;
    else if (v && typeof v === "object") out[k] = JSON.parse(JSON.stringify(v));
  }
  return out;
}

function enforceTenantScope(matches: any[] | null | undefined, restaurantId: string | null) {
  const list = Array.isArray(matches) ? matches : [];
  if (!restaurantId) {
    // GLOBAL only: restaurant_id must be null/empty if present
    return list.filter((m) => !m?.restaurant_id);
  }
  // TENANT + fallback GLOBAL
  return list.filter((m) => !m?.restaurant_id || String(m.restaurant_id) === String(restaurantId));
}

function buildKbContext(matches: any[]) {
  const safe = matches
    .slice(0, 6)
    .map((m) => {
      const title = safeString(m?.title || "Documento", 140);
      const content = safeString(m?.content || "", 8000);
      return `### ${title}\n${content}`;
    })
    .join("\n\n");

  return safe || "Nessuna conoscenza trovata.";
}

function tokenHints(message: string) {
  // keyword extractor semplice: prende parole >=3, toglie duplicati, max 8
  const w = String(message || "")
    .toLowerCase()
    .replace(/[^a-z0-9àèéìòù\s]/gi, " ")
    .split(/\s+/g)
    .map((x) => x.trim())
    .filter((x) => x.length >= 3);

  const stop = new Set(["come", "che", "per", "con", "senza", "una", "uno", "dei", "delle", "del", "dalla", "dallo", "dove", "quando", "quanto", "cosa"]);
  const out: string[] = [];
  for (const t of w) {
    if (stop.has(t)) continue;
    if (!out.includes(t)) out.push(t);
    if (out.length >= 8) break;
  }
  return out;
}

async function keywordSearchDocs(sb: any, restaurantId: string | null, message: string) {
  // fallback pragmatico: prendiamo una shortlist e filtriamo in JS
  const limit = restaurantId ? 260 : 200;

  const baseSel = "id,title,section,content,tags,meta,created_at,updated_at,restaurant_id";

  const rows: any[] = [];

  try {
    if (restaurantId) {
      const { data: tenant, error: e1 } = await sb
        .from("ai_docs")
        .select(baseSel)
        .eq("restaurant_id", restaurantId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (e1) console.error("ai_docs keyword tenant load error:", e1);
      if (Array.isArray(tenant)) rows.push(...tenant);

      const { data: glob, error: e2 } = await sb
        .from("ai_docs")
        .select(baseSel)
        .is("restaurant_id", null)
        .order("created_at", { ascending: false })
        .limit(180);

      if (e2) console.error("ai_docs keyword global load error:", e2);
      if (Array.isArray(glob)) rows.push(...glob);
    } else {
      const { data: glob, error: e2 } = await sb
        .from("ai_docs")
        .select(baseSel)
        .is("restaurant_id", null)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (e2) console.error("ai_docs keyword global load error:", e2);
      if (Array.isArray(glob)) rows.push(...glob);
    }
  } catch (e) {
    console.error("ai_docs keyword load throw:", e);
  }

  const safe = enforceTenantScope(rows, restaurantId);

  const needles = tokenHints(message);
  const hay = (d: any) =>
    `${String(d?.title || "")}\n${String(d?.section || "")}\n${String(d?.content || "")}`.toLowerCase();

  const scored = safe
    .map((d) => {
      const h = hay(d);
      let score = 0;
      for (const n of needles) if (h.includes(n)) score += 1;
      // bonus: sezione AUTO del manuale
      const sec = String(d?.section || "");
      if (sec.toUpperCase().startsWith("AUTO:")) score += 1;
      return { d, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 6).map((x) => x.d);
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({} as any));
    const message: string = safeString(body?.message || "", 6000);
    const context = sanitizeContext(body?.context || {});
    const isVoice = context?.input_type === "voice";

    if (!message.trim()) {
      return NextResponse.json({ ok: false, error: "Messaggio vuoto" }, { status: 400 });
    }

    // Serve Groq per chat
    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({ ok: false, error: "Servizio AI non configurato." }, { status: 200 });
    }

    // Tenant detection (cookie-first)
    const ridInfo = getRestaurantIdFromRequest(req);
    const restaurantId = ridInfo.restaurantId ? ridInfo.restaurantId.trim() : null;

    if (restaurantId && !isLikelyUuid(restaurantId)) {
      return NextResponse.json({ ok: false, error: "Ristorante non valido." }, { status: 400 });
    }

    const sb = getDbClientOrThrow();

    // 1) EMBEDDING UTENTE (best-effort) → fallback keyword se quota/errore
    let matchesRaw: any[] = [];
    let usedMode: "embeddings" | "keyword" = "keyword";

    const embedRes = await openaiEmbeddingsBestEffort(message);
    const userEmbedding = (embedRes.ok ? embedRes.json : null)?.data?.[0]?.embedding;

    if (embedRes.ok && userEmbedding) {
      usedMode = "embeddings";

      // 2) CERCA I DOCUMENTI PIÙ VICINI (RAG) — tenant-safe by filtering
      try {
        const { data: matches, error: matchErr } = await sb.rpc("match_ai_docs", {
          query_embedding: userEmbedding,
          match_threshold: 0.55,
          match_count: 8,
        });

        if (matchErr) {
          console.error("ERRORE match_ai_docs:", matchErr);
        } else if (Array.isArray(matches)) {
          matchesRaw = matches as any[];
        }
      } catch (e) {
        console.error("ERRORE match_ai_docs (rpc throw):", e);
      }
    } else {
      // Fallback keyword search
      matchesRaw = await keywordSearchDocs(sb, restaurantId, message);
    }

    // ✅ fail-closed: niente cross-tenant leak
    const matches = enforceTenantScope(matchesRaw, restaurantId).slice(0, 6);
    const kbContext = buildKbContext(matches);

    // 3) GENERAZIONE RISPOSTA (RAG + VOICE MODE)
    const system = `
Sei "WePAX AI", assistente operativo del ristorante.
Usa questi documenti come conoscenza (prima quelli del ristorante, poi quelli generali):

${kbContext}

Regole:
- Rispondi sempre concreto e operativo (passi, controlli, cosa fare adesso).
- Se manca un'informazione nei documenti, dillo chiaramente e proponi cosa verificare nel gestionale.
- Non inventare prenotazioni, numeri o dati reali.
- Se utile, proponi azioni/pulsanti in modo descrittivo (es. "Apri: Prenotazioni → Oggi").
- Tono chiaro e professionale.
${isVoice ? `- L'input è vocale: aggiungi in fondo una versione breve "Sintesi (voce)" di 1-2 frasi.` : ""}
`.trim();

    const chatRes = await groqFetchWithRetry("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: String(process.env.GROQ_CHAT_MODEL || "llama-3.3-70b-versatile"),
        temperature: 0.2,
        messages: [
          { role: "system", content: system },
          { role: "user", content: message },
        ],
      }),
    });

    const aiResponse = safeString((chatRes.ok ? chatRes.json : null)?.choices?.[0]?.message?.content || "", 24_000);

    if (!chatRes.ok || !aiResponse.trim()) {
      return NextResponse.json({ ok: false, error: "In questo momento non riesco a rispondere. Riprova tra poco." }, { status: 200 });
    }

    // 4) LOG DELLA INTERAZIONE (best-effort)
    try {
      await sb.from("interaction_logs").insert([
        {
          user_message: message,
          ai_response: aiResponse,
          context: {
            ...context,
            isVoice,
            restaurantId: restaurantId || null,
            restaurantIdSource: ridInfo.source,
            rag_mode: usedMode,
            embedding_status: embedRes.ok ? embedRes.status : embedRes.status || null,
            embedding_error_code: String(embedRes?.json?.error?.code || "") || null,
            matched_docs: matches.map((m: any) => ({
              id: m?.id,
              title: m?.title,
              section: m?.section,
              restaurant_id: m?.restaurant_id || null,
              score: m?.similarity ?? m?.score ?? null,
            })),
          },
        },
      ]);
    } catch (e) {
      console.error("interaction_logs insert failed:", e);
    }

    return NextResponse.json({
      ok: true,
      answer: aiResponse,
      matched: matches || [],
      restaurantId: restaurantId || null,
      restaurantIdSource: ridInfo.source,
      rag_mode: usedMode,
    });
  } catch (err: any) {
    console.error("AI QUERY ERROR:", err);
    return NextResponse.json({ ok: false, error: "Errore interno" }, { status: 500 });
  }
}
