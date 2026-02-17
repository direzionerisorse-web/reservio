// app/api/docs-sync/route.ts
import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import fs from "node:fs";
import path from "node:path";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { supabase } from "@/lib/supabaseClient";

export const runtime = "nodejs"; // obbligatorio per usare fs

// Scansioniamo solo cartelle "sicure"
const INCLUDED_DIRS = ["app", "components", "lib"];
const VALID_EXT = [".ts", ".tsx", ".js", ".jsx"];

// Limiti e comportamento "enterprise"
const MAX_FILES = 900;
const CHUNK_SIZE = 11000;
const MAX_CHUNKS = 10;
const MAX_FILES_PER_CHAPTER = 60;

// In prod: query restaurantId disabilitata (salvo override esplicito)
function canUseQueryRestaurantId(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const flag = String(process.env.ALLOW_DEBUG_RESTAURANT_QUERY || "").trim();
  return flag === "1" || flag.toLowerCase() === "true";
}

// -----------------------------
//  HELPER: cartelle da escludere
// -----------------------------
function isExcludedDir(p: string) {
  const lower = p.toLowerCase();
  return (
    lower.includes("node_modules") ||
    lower.includes(".next") ||
    lower.includes(".git") ||
    lower.includes("supabase/functions") ||
    lower.includes(".vercel")
  );
}

// -----------------------------
//  HELPER: cammina nelle directory
// -----------------------------
function collectFiles(rootDir: string): string[] {
  const results: string[] = [];

  function walk(current: string) {
    if (isExcludedDir(current)) return;

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);

      if (entry.isDirectory()) {
        walk(fullPath);
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        if (VALID_EXT.includes(ext)) {
          results.push(fullPath);
          if (results.length >= MAX_FILES) return;
        }
      }
    }
  }

  for (const dir of INCLUDED_DIRS) {
    const full = path.join(rootDir, dir);
    if (fs.existsSync(full)) {
      walk(full);
      if (results.length >= MAX_FILES) break;
    }
  }

  return results;
}

// -----------------------------
//  HELPER: spezza testo in chunk
// -----------------------------
function chunkText(text: string, maxLength = CHUNK_SIZE): string[] {
  const chunks: string[] = [];
  let current = "";

  const lines = text.split("\n");
  for (const line of lines) {
    if ((current + "\n" + line).length > maxLength) {
      if (current.trim().length > 0) chunks.push(current);
      current = line;
    } else {
      current += "\n" + line;
    }
  }

  if (current.trim().length > 0) chunks.push(current);
  return chunks;
}

// -----------------------------
//  TENANT HELPERS
// -----------------------------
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

function getRestaurantIdFromRequest(req: Request): { restaurantId: string | null; source: "cookie" | "query" | "none" } {
  const cookieHeader = req.headers.get("cookie");
  const ridFromCookie =
    getCookieFromHeader(cookieHeader, "active-restaurant-id") ||
    getCookieFromHeader(cookieHeader, "restaurant_id");

  if (ridFromCookie && ridFromCookie.trim()) return { restaurantId: ridFromCookie.trim(), source: "cookie" };

  if (canUseQueryRestaurantId()) {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("restaurantId") || "").trim();
    if (q) return { restaurantId: q, source: "query" };
  }

  return { restaurantId: null, source: "none" };
}

// -----------------------------
//  DB helper
// -----------------------------
function getDbClientOrThrow() {
  const sb = supabaseAdmin() || supabase;
  if (!sb) throw new Error("supabase client unavailable");
  return sb;
}

// -----------------------------
//  PROMPT: stile “ristoratore” (no gergo dev)
// -----------------------------
const SYSTEM_PROMPT = `
Sei il generatore del MANUALE OPERATIVO di un gestionale per ristoranti (WePAX).
Scrivi in ITALIANO, per ristoratori e staff (non per sviluppatori).

Regole IMPORTANTI:
- NON usare termini tecnici di sviluppo o infrastruttura (esempi vietati: Next.js, React, Supabase, RLS, API, endpoint, database, query, hook, componenti, TypeScript, build, deploy).
- Usa invece parole pratiche: "Schermata", "Menu", "Sezione", "Pulsante", "Filtro", "Lista", "Dettaglio", "Notifica", "Stampa", "Esporta".
- Niente “rumore”: niente log, stack trace, codici errore, messaggi tecnici.
- Se qualcosa non è chiaro dal materiale, scrivi: "Funzione in preparazione" e suggerisci cosa controllare nell’operatività.

Formato richiesto:
- Titolo chiaro
- "A cosa serve"
- "Dove la trovi"
- "Come si usa" (passi numerati)
- "Suggerimenti" (bullet)
- Se utile: "Possibili problemi (in parole semplici)" senza numeri tecnici (es: "Connessione lenta", "Accesso non autorizzato", "Dati mancanti").
`.trim();

// -----------------------------
//  Groq helpers: retry/backoff
// -----------------------------
function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function isRateLimitError(err: any) {
  const msg = String(err?.message || err || "").toLowerCase();
  const status = Number(err?.status || err?.statusCode || err?.response?.status);
  return status === 429 || msg.includes("429") || msg.includes("rate limit") || msg.includes("rate_limit");
}

function isTransientError(err: any) {
  const status = Number(err?.status || err?.statusCode || err?.response?.status);
  if (Number.isFinite(status)) {
    return status === 408 || status === 425 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
  }
  const msg = String(err?.message || err || "").toLowerCase();
  return (
    msg.includes("timeout") ||
    msg.includes("timed out") ||
    msg.includes("econnreset") ||
    msg.includes("socket") ||
    msg.includes("tempor") ||
    msg.includes("overload") ||
    msg.includes("unavailable") ||
    msg.includes("rate limit")
  );
}

async function groqChatWithRetry(groq: Groq, messages: Array<{ role: "system" | "user"; content: string }>) {
  const maxAttempts = 5;
  let lastErr: any = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const chat = await groq.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        temperature: 0.25,
        messages,
      });
      const text = chat.choices[0]?.message?.content?.trim() || "";
      return { ok: true as const, text };
    } catch (err: any) {
      lastErr = err;

      const transient = isTransientError(err);
      if (!transient) break;

      const base = isRateLimitError(err) ? 900 : 450;
      const backoff = base * Math.pow(1.8, attempt - 1);
      const jitter = Math.floor(Math.random() * 180);
      await sleep(Math.min(9000, Math.floor(backoff + jitter)));
    }
  }

  return { ok: false as const, error: lastErr };
}

// -----------------------------
//  Outline & tagging helpers
// -----------------------------
type OutlineChapter = {
  id: string; // stable key
  title: string; // shown title
  focus: string; // description
  tags: string[]; // 3-8 tags
};

function safeJsonParse<T>(s: string): T | null {
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
}

function normalizeTag(t: string) {
  return String(t || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9\-àèéìòù]/gi, "");
}

function cleanTags(tags: any): string[] {
  if (!Array.isArray(tags)) return [];
  const out = tags.map(normalizeTag).filter(Boolean);
  return Array.from(new Set(out)).slice(0, 12);
}

function ensureChapterDefaults(ch: OutlineChapter, idx: number): OutlineChapter {
  const id = String(ch?.id || "").trim() || `cap-${idx + 1}`;
  const title = String(ch?.title || "").trim() || `Capitolo ${idx + 1}`;
  const focus = String(ch?.focus || "").trim() || "Descrizione operativa";
  const tags = cleanTags(ch?.tags).slice(0, 8);
  return { id, title, focus, tags: tags.length ? tags : ["manuale"] };
}

function buildOutlinePrompt(sampleText: string) {
  return `
Voglio creare un indice (outline) di un manuale operativo per un gestionale ristorante.

In base al materiale qui sotto, restituisci SOLO un JSON valido (nessun testo extra) con questo formato:
{
  "chapters": [
    {
      "id": "prenotazioni",
      "title": "Prenotazioni",
      "focus": "A cosa serve e come si usa la gestione prenotazioni",
      "tags": ["prenotazioni","clienti","operativo"]
    }
  ]
}

Regole:
- 7-10 capitoli massimo
- titoli brevi e comprensibili
- tags: 3-8 parole chiave semplici (no termini tecnici)
- includi capitoli tipici se presenti: Prenotazioni, Tavoli/Sala, Riepilogo sala, POS, Impostazioni, Notifiche, Riepiloghi, Assistente, Staff/Turni.

MATERIALE (estratto):
${sampleText}
`.trim();
}

function buildChapterPrompt(ch: OutlineChapter, chapterText: string) {
  return `
Scrivi il capitolo del manuale operativo:

CAPITOLO: ${ch.title}
FOCUS: ${ch.focus}
TAGS: ${ch.tags.join(", ")}

Regole aggiuntive:
- Parla come se l’utente stesse usando il gestionale dal tablet o PC.
- Descrivi azioni pratiche e percorsi nel menu.
- Evita termini tecnici (sviluppo/infrastruttura).
- Spiega "quando usarlo" e "cosa controllare" in modo semplice.

MATERIALE (estratto rilevante):
${chapterText}
`.trim();
}

function pickFilesForChapter(allFilesRel: string[], chapterId: string) {
  const id = chapterId.toLowerCase();

  const matchers: Array<{ id: string; rx: RegExp }> = [
    { id: "prenotazioni", rx: /(prenot|booking|reservation|guest|pax)/i },
    { id: "tavoli", rx: /(table|tavol|floor|plan|occupancy|seated|checkout)/i },
    { id: "cockpit", rx: /(cockpit|live|realtime|timeline|kpi|queue|service)/i },
    { id: "pos", rx: /(pos|receipt|order|conto|cassa|payments?)/i },
    { id: "impostazioni", rx: /(settings|wizard|area|orari|branding|team)/i },
    { id: "notifiche", rx: /(telegram|whatsapp|notify|notific|channel)/i },
    { id: "analytics", rx: /(analytics|snapshot|report|export|stats)/i },
    { id: "ai", rx: /(ai|assistant|director|decision|docs|memory)/i },
    { id: "staff", rx: /(staff|turni|shift|schedule)/i },
  ];

  const m = matchers.find((x) => id.includes(x.id));
  const rx = m?.rx;

  const hits = rx ? allFilesRel.filter((p) => rx.test(p)) : [];
  if (hits.length) return hits.slice(0, MAX_FILES_PER_CHAPTER);

  return allFilesRel.slice(0, Math.min(MAX_FILES_PER_CHAPTER, allFilesRel.length));
}

function buildChapterText(rootDir: string, relPaths: string[]) {
  let txt = "";
  for (const rel of relPaths) {
    const full = path.join(rootDir, rel);

    let content: string;
    try {
      content = fs.readFileSync(full, "utf-8");
    } catch {
      continue;
    }

    if (!content.trim()) continue;

    txt += `\n\n===== FILE: ${rel} =====\n\n${content}`;
    if (txt.length > CHUNK_SIZE * 2) break;
  }
  return txt.trim();
}


// -----------------------------
//  POST: rigenera documentazione
// -----------------------------
export async function POST(req: Request) {
  try {
    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        { ok: false, error: "Configurazione mancante: servizio documentazione non disponibile." },
        { status: 200 }
      );
    }

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! });

    const ridInfo = getRestaurantIdFromRequest(req);
    const restaurantId = ridInfo.restaurantId;

    if (!restaurantId) {
      const hint =
        canUseQueryRestaurantId()
          ? "Seleziona il ristorante oppure usa la modalità di prova."
          : "Seleziona il ristorante.";
      return NextResponse.json({ ok: false, error: `Ristorante non selezionato. ${hint}` }, { status: 400 });
    }

    if (!isLikelyUuid(restaurantId)) {
      return NextResponse.json({ ok: false, error: "Ristorante non valido." }, { status: 400 });
    }

    const sb = getDbClientOrThrow();
    const rootDir = process.cwd();

    // 1) raccolgo i file
    const filesAbs = collectFiles(rootDir);
    if (!filesAbs.length) {
      return NextResponse.json({ ok: false, error: "Nessun contenuto trovato per creare il manuale." }, { status: 200 });
    }

    const filesRel = filesAbs.map((p) => path.relative(rootDir, p));

    // 2) sample per outline
    let sample = "";
    for (const rel of filesRel.slice(0, 80)) {
      const full = path.join(rootDir, rel);
      try {
        const c = fs.readFileSync(full, "utf-8");
        if (!c.trim()) continue;
        sample += `\n\n===== FILE: ${rel} =====\n\n${c}`;
        if (sample.length > CHUNK_SIZE) break;
      } catch {
        continue;
      }
    }
    sample = sample.trim();
    if (!sample) {
      return NextResponse.json({ ok: false, error: "Non c'è contenuto utile per creare il manuale." }, { status: 200 });
    }

    // 3) OUTLINE FIRST
    const outlineRes = await groqChatWithRetry(groq, [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: buildOutlinePrompt(sample) },
    ]);

    if (!outlineRes.ok) {
      return NextResponse.json(
        { ok: false, error: "Non riesco a creare l’indice del manuale in questo momento. Riprova tra poco." },
        { status: 200 }
      );
    }

    const parsed = safeJsonParse<{ chapters?: OutlineChapter[] }>(outlineRes.text);
    const rawChapters = Array.isArray(parsed?.chapters) ? parsed!.chapters! : [];
    const chapters = rawChapters.slice(0, 10).map(ensureChapterDefaults);

    const finalChapters: OutlineChapter[] =
      chapters.length > 0
        ? chapters
        : [
            { id: "prenotazioni", title: "Prenotazioni", focus: "Gestione prenotazioni e clienti", tags: ["prenotazioni", "clienti", "operativo"] },
            { id: "tavoli", title: "Tavoli / Sala", focus: "Gestione tavoli e stati in sala", tags: ["tavoli", "sala", "operativo"] },
            { id: "impostazioni", title: "Impostazioni", focus: "Configurazione base del ristorante", tags: ["impostazioni", "configurazione", "operativo"] },
            { id: "notifiche", title: "Notifiche", focus: "Avvisi e messaggi al team", tags: ["notifiche", "team", "operativo"] },
            { id: "riepiloghi", title: "Riepiloghi", focus: "Controlli e riepiloghi operativi", tags: ["riepiloghi", "controllo", "operativo"] },
          ];

    // 4) Genero capitoli
    const generated: Array<{
      chapter: OutlineChapter;
      content: string;
      tags: string[];
      source_files: string[];
      status: "ok" | "error";
      error_hint?: string;
    }> = [];

    for (let i = 0; i < finalChapters.length; i++) {
      const ch = finalChapters[i];

      const pickedFiles = pickFilesForChapter(filesRel, ch.id);
      const chapterTextFull = buildChapterText(rootDir, pickedFiles);

      const chapterChunks = chunkText(chapterTextFull, CHUNK_SIZE).slice(0, MAX_CHUNKS);
      const chapterText = chapterChunks.join("\n\n");

      const res = await groqChatWithRetry(groq, [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildChapterPrompt(ch, chapterText) },
      ]);

      if (!res.ok) {
        const rateLimited = isRateLimitError((res as any).error);

        generated.push({
          chapter: ch,
          content: "Sezione in aggiornamento. Riprova tra poco.",
          tags: Array.from(new Set([...ch.tags, "da-riprovare"])).slice(0, 12),
          source_files: pickedFiles.slice(0, 120),
          status: "error",
          error_hint: rateLimited ? "temporaneo" : "temporaneo",
        });
        continue;
      }

      const txt = (res.text || "").trim();

      // pulizia soft se il modello prova a “parlare tecnico”
      const cleaned = txt
        .replace(/\b(next\.?js|react|supabase|rls|api|endpoint|database|query|hook|componenti?|typescript|build|deploy)\b/gi, "")
        .replace(/\s{2,}/g, " ")
        .trim();

      if (!cleaned || cleaned.length < 200) {
        generated.push({
          chapter: ch,
          content: "Sezione in aggiornamento. Riprova tra poco.",
          tags: Array.from(new Set([...ch.tags, "da-riprovare"])).slice(0, 12),
          source_files: pickedFiles.slice(0, 120),
          status: "error",
          error_hint: "contenuto-mancante",
        });
        continue;
      }

      generated.push({
        chapter: ch,
        content: cleaned,
        tags: cleanTags(ch.tags).slice(0, 12),
        source_files: pickedFiles.slice(0, 120),
        status: "ok",
      });
    }

    const okCount = generated.filter((g) => g.status === "ok").length;
    if (okCount === 0) {
      // Non cancellare il manuale esistente se oggi non riusciamo
      return NextResponse.json(
        { ok: false, error: "In questo momento non è possibile aggiornare il manuale. Riprova tra poco.", restaurantId },
        { status: 200 }
      );
    }

    // 5) cancello vecchie AUTO:* SOLO per questo ristorante
    const delRes = await sb
      .from("ai_docs")
      .delete()
      .eq("restaurant_id", restaurantId)
      .ilike("section", "AUTO:%");

    if (delRes.error) {
      console.error("Errore cancellazione ai_docs:", delRes.error);
    }

    // 6) inserisco nuove sezioni (capitoli) con tags + meta (SENZA sporcare content)
    const rows = generated.map((g, idx) => {
      const meta = {
        chapter_id: g.chapter.id,
        chapter_title: g.chapter.title,
        status: g.status,
        error_hint: g.error_hint || null,
        source_files: g.source_files,
        generator: "docs-sync-v2",
        generated_at: new Date().toISOString(),
      };

      return {
        title: g.chapter.title,
        section: `AUTO: ${g.chapter.title} (${idx + 1}/${generated.length})`,
        content: g.content,
        tags: g.tags,
        meta,
        restaurant_id: restaurantId,
      };
    });

    const insRes = await sb.from("ai_docs").insert(rows);

    if (insRes.error) {
      console.error("Errore inserimento ai_docs:", insRes.error);
      return NextResponse.json(
        { ok: false, error: "Non riesco a salvare il manuale in questo momento. Riprova tra poco." },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message: "Manuale aggiornato con successo.",
        restaurantId,
        restaurantIdSource: ridInfo.source,
        files_scanned: filesRel.length,
        chapters_total: finalChapters.length,
        docs_inserted: rows.length,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("DOCS-SYNC ERROR:", err);
    return NextResponse.json(
      { ok: false, error: "Operazione non riuscita. Riprova tra poco." },
      { status: 200 }
    );
  }
}

// GET di test
export async function GET(req: Request) {
  const ridInfo = getRestaurantIdFromRequest(req);
  return NextResponse.json({
    ok: true,
    message: "Servizio documentazione attivo. Usa POST per aggiornare il manuale.",
    restaurantIdDetected: ridInfo.restaurantId || null,
    restaurantIdSource: ridInfo.source,
    queryRestaurantIdEnabled: canUseQueryRestaurantId(),
  });
}
