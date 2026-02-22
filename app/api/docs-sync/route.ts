// app/api/docs-sync/route.ts
import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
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

function getRestaurantIdFromRequest(req: Request): {
  restaurantId: string | null;
  source: "cookie" | "query" | "none";
} {
  const cookieHeader = req.headers.get("cookie");
  const ridFromCookie =
    getCookieFromHeader(cookieHeader, "active-restaurant-id") ||
    getCookieFromHeader(cookieHeader, "restaurant_id");

  if (ridFromCookie && ridFromCookie.trim()) {
    return { restaurantId: ridFromCookie.trim(), source: "cookie" };
  }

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
  return (
    status === 429 ||
    msg.includes("429") ||
    msg.includes("rate limit") ||
    msg.includes("rate_limit")
  );
}

function isTransientError(err: any) {
  const status = Number(err?.status || err?.statusCode || err?.response?.status);
  if (Number.isFinite(status)) {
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

async function groqChatWithRetry(
  groq: Groq,
  messages: Array<{ role: "system" | "user"; content: string }>,
) {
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

const FIXED_OUTLINE: OutlineChapter[] = [
  {
    id: "prenotazioni",
    title: "Prenotazioni",
    focus: "Gestire prenotazioni, calendario, oggi, nuova prenotazione e archivio",
    tags: ["prenotazioni", "calendario", "oggi", "clienti", "operativo"],
  },
  {
    id: "checkin-reception",
    title: "Check-in & Reception",
    focus: "Accoglienza, check-in, gestione arrivi e stato clienti in ingresso",
    tags: ["accoglienza", "check-in", "arrivi", "reception", "operativo"],
  },
  {
    id: "gestione-tavoli",
    title: "Gestione Tavoli",
    focus: "Stati tavoli, occupazione, arrivi, prenotati, blocchi e rotazione sala",
    tags: ["tavoli", "sala", "stati", "rotazione", "operativo"],
  },
  {
    id: "assegnazione-tavoli",
    title: "Assegnazione Tavoli",
    focus: "Assegnare un tavolo a una prenotazione e rimetterlo disponibile quando finisce",
    tags: ["assegnazione", "tavoli", "prenotazioni", "operativo"],
  },
  {
    id: "piantina-sala",
    title: "Piantina Sala",
    focus: "Usare la piantina per vedere la sala e intervenire velocemente sui tavoli",
    tags: ["piantina", "sala", "tavoli", "operativo"],
  },
  {
    id: "cockpit-control-center",
    title: "Centro di Controllo (Cockpit)",
    focus: "Riepilogo live della sala: arrivi, carico, tempi, criticità e decisioni rapide",
    tags: ["cockpit", "controllo", "live", "sala", "operativo"],
  },
  {
    id: "ordine-di-servizio",
    title: "Ordine di Servizio",
    focus: "Gestire flusso servizio: priorità, tempi, note operative e coordinamento sala",
    tags: ["servizio", "priorità", "tempi", "note", "operativo"],
  },
  {
    id: "pos",
    title: "POS / Cassa",
    focus: "Gestione conti, ordini, pagamenti e stato tavoli con ordine",
    tags: ["cassa", "conti", "pagamenti", "ordini", "operativo"],
  },
  {
    id: "clienti",
    title: "Elenco Clienti",
    focus: "Rubrica clienti, storico, preferenze e contatti utili",
    tags: ["clienti", "rubrica", "storico", "contatti", "operativo"],
  },
  {
    id: "staff-hub",
    title: "Staff Hub",
    focus: "Strumenti rapidi per il team: comunicazioni, attività, checklist e note",
    tags: ["staff", "team", "checklist", "note", "operativo"],
  },
  {
    id: "turni-presenze",
    title: "Turni & Presenze",
    focus: "Gestire turni, presenze e copertura del servizio",
    tags: ["turni", "presenze", "staff", "copertura", "operativo"],
  },
  {
    id: "briefing-debrief",
    title: "Briefing & Debrief",
    focus: "Briefing pre-servizio e debrief post-servizio: cosa fare e cosa controllare",
    tags: ["briefing", "debrief", "servizio", "controllo", "operativo"],
  },
  {
    id: "ai-director",
    title: "Direttore (AI Director)",
    focus: "Suggerimenti operativi, spiegazioni e azioni consigliate in modo semplice",
    tags: ["direttore", "ai", "decisioni", "operativo"],
  },
  {
    id: "notifiche",
    title: "Notifiche",
    focus: "Avvisi al team e canali di comunicazione per eventi importanti",
    tags: ["notifiche", "avvisi", "team", "operativo"],
  },
  {
    id: "analytics",
    title: "Analytics",
    focus: "Riepiloghi, report, indicatori e analisi andamento",
    tags: ["report", "riepiloghi", "analisi", "operativo"],
  },
  {
    id: "impostazioni-iniziali",
    title: "Impostazioni Iniziali del Ristorante",
    focus: "Impostare dati base, orari, aree, regole e configurazione iniziale",
    tags: ["impostazioni", "ristorante", "orari", "aree", "configurazione"],
  },
  {
    id: "gestisci-aree",
    title: "Gestisci Aree",
    focus: "Creare e organizzare aree (sala, esterno, bimbi, ecc.) e la loro logica operativa",
    tags: ["aree", "sala", "configurazione", "operativo"],
  },
];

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

  const matchers: Array<{ id: string; rx: RegExp; fallbackRx?: RegExp }> = [
    { id: "prenotazioni", rx: /(prenot|booking|reservation|guest|pax|calendar|calendario|archivio)/i },
    { id: "checkin-reception", rx: /(check[\s-]?in|reception|accoglien|arriv|host|front|door)/i, fallbackRx: /(prenot|reservation|guest|pax)/i },
    { id: "gestione-tavoli", rx: /(gestione[-_ ]?tavol|table(s)?|tavol|occupancy|occupaz|seated|fullyseated|checkout|block|blocked|reserved|arriving)/i, fallbackRx: /(floor|plan|piantina|sala)/i },
    { id: "assegnazione-tavoli", rx: /(assegn|assign|assignment|n[°o]?\s*tav|table_id|tableid|settable|marktable|unsettable|occupancy|reservation.*table|table.*reservation)/i, fallbackRx: /(tavol|table|occupancy|seated|checkout)/i },
    { id: "piantina-sala", rx: /(floor[\s-]?plan|piantina|layout|map|canvas|drag|drop|tables?[-_ ]?map|advancedfloorplan|floorplanpage|sala)/i, fallbackRx: /(tavol|table|occupancy)/i },
    { id: "cockpit-control-center", rx: /(cockpit|control[\s-]?center|live|realtime|timeline|kpi|queue|service|snapshot|rt|channels?)/i, fallbackRx: /(director|ai|analysis)/i },
    { id: "ordine-di-servizio", rx: /(ordine[-_ ]?di[-_ ]?servizio|service[-_ ]?order|service[-_ ]?queue|queue|tempi|timer|wait|attesa|priorit|pass|bump|course|runner)/i, fallbackRx: /(cockpit|timeline|kpi|service)/i },
    { id: "pos", rx: /(pos|receipt|conto|cassa|order|ordine|pagament|payment|checkout|fattur|scontrin)/i },
    { id: "clienti", rx: /(clienti|customers?|rubrica|contacts?|phone|telefono|mail|email|anagrafic|loyalty|fidelity)/i },
    { id: "staff-hub", rx: /(staff[\s-]?hub|staff|team|persona|users?|ruoli|role|permessi|members)/i, fallbackRx: /(turni|shift|schedule)/i },
    { id: "turni-presenze", rx: /(turni|shift|schedule|rota|presenz|attendance|timesheet|clock[\s-]?in|clock[\s-]?out)/i, fallbackRx: /(staff|team)/i },
    { id: "briefing-debrief", rx: /(briefing|debrief|audio|voice|note|memo|report|fine[\s-]?servizio|pre[\s-]?servizio)/i, fallbackRx: /(ops|director|ai|timeline)/i },
    { id: "ai-director", rx: /(ai|assistant|director|decision|cards?|explain|analysis|ops|memory|knowledge|docs)/i, fallbackRx: /(notify|notific|telegram|whatsapp)/i },
    { id: "notifiche", rx: /(telegram|whatsapp|notify|notific|channel|alert|message|sms)/i },
    { id: "analytics", rx: /(analytics|report|export|stats|metric|chart|graf|kpi|trend)/i, fallbackRx: /(snapshot|history)/i },
    { id: "impostazioni-iniziali", rx: /(impostazioni|settings|wizard|setup|config|branding|orari|hours|opening|chius|policy)/i, fallbackRx: /(aree|areas?)/i },
    { id: "gestisci-aree", rx: /(gestisci[-_ ]?aree|aree|areas?|zone|sezioni|rooms?|tables?[-_ ]?areas?)/i, fallbackRx: /(impostazioni|settings|wizard)/i },
  ];

  const m = matchers.find((x) => id.includes(x.id));
  const rx = m?.rx;
  const fb = m?.fallbackRx;

  const scorePath = (p: string) => {
    let s = 0;
    if (/app\/admin\//i.test(p)) s += 3;
    if (/components\//i.test(p)) s += 2;
    if (/cockpit/i.test(p)) s += id.includes("cockpit") ? 3 : 0;
    if (/floor|plan|piantina/i.test(p)) s += id.includes("piantina") ? 4 : 0;
    if (/table|tavol/i.test(p)) s += id.includes("tavoli") ? 2 : 0;
    if (/assistant|director|ai/i.test(p)) s += id.includes("ai") ? 3 : 0;
    return s;
  };

  const pickTop = (list: string[]) =>
    list
      .slice()
      .sort((a, b) => scorePath(b) - scorePath(a) || a.localeCompare(b))
      .slice(0, MAX_FILES_PER_CHAPTER);

  const hits = rx ? allFilesRel.filter((p) => rx.test(p)) : [];
  if (hits.length) return pickTop(hits);

  const fbHits = fb ? allFilesRel.filter((p) => fb.test(p)) : [];
  if (fbHits.length) return pickTop(fbHits);

  return pickTop(allFilesRel);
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
//  Guard: evita salvare come OK contenuti “errore / 429 / rate limit”
// -----------------------------
function looksLikeRateLimitContent(text: string) {
  const t = String(text || "").toLowerCase();

  if (
    t.includes(" 429") ||
    t.includes("429 ") ||
    t.includes("error 429") ||
    t.includes("http 429") ||
    t.includes("status 429")
  )
    return true;
  if (t.includes("rate limit") || t.includes("rate_limit")) return true;
  if (t.includes("too many requests")) return true;

  if (t.includes("overloaded") || t.includes("overload") || t.includes("temporarily unavailable"))
    return true;
  if (t.includes("try again later") || t.includes("riprova più tardi") || t.includes("riprova tra poco"))
    return true;

  if (t.includes("groq") && (t.includes("error") || t.includes("request") || t.includes("limit")))
    return true;

  const head = t.slice(0, 220);
  if (head.includes("error") && (head.includes("request") || head.includes("limit") || head.includes("429")))
    return true;

  return false;
}

// -----------------------------
//  Hash helpers (anti-duplicati)
// -----------------------------
function sha256(text: string) {
  return crypto.createHash("sha256").update(text || "", "utf8").digest("hex");
}

function normalizeForHash(text: string) {
  // Normalizzazione leggera: evita versioni diverse solo per spazi multipli
  return String(text || "").replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").trim();
}

// -----------------------------
//  DB helpers: versione attiva per section
// -----------------------------
async function getActiveDocRow(
  sb: any,
  restaurantId: string,
  section: string,
) {
  const { data, error } = await sb
    .from("ai_docs")
    .select("id, version, content_hash, updated_at")
    .eq("restaurant_id", restaurantId)
    .eq("section", section)
    .eq("is_active", true)
    .order("version", { ascending: false })
    .limit(1);

  if (error) throw error;
  return (data?.[0] as any) || null;
}

async function deactivateActiveForSection(
  sb: any,
  restaurantId: string,
  section: string,
) {
  const { error } = await sb
    .from("ai_docs")
    .update({ is_active: false })
    .eq("restaurant_id", restaurantId)
    .eq("section", section)
    .eq("is_active", true);

  if (error) throw error;
}

// -----------------------------
//  POST: rigenera documentazione
// -----------------------------
export async function POST(req: Request) {
  try {
    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        { ok: false, error: "Configurazione mancante: servizio documentazione non disponibile." },
        { status: 200 },
      );
    }

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! });

    const ridInfo = getRestaurantIdFromRequest(req);
    const restaurantId = ridInfo.restaurantId;

    if (!restaurantId) {
      const hint = canUseQueryRestaurantId()
        ? "Seleziona il ristorante oppure usa la modalità di prova."
        : "Seleziona il ristorante.";
      return NextResponse.json(
        { ok: false, error: `Ristorante non selezionato. ${hint}` },
        { status: 400 },
      );
    }

    if (!isLikelyUuid(restaurantId)) {
      return NextResponse.json({ ok: false, error: "Ristorante non valido." }, { status: 400 });
    }

    const sb = getDbClientOrThrow();
    const rootDir = process.cwd();

    // 1) raccolgo i file
    const filesAbs = collectFiles(rootDir);
    if (!filesAbs.length) {
      return NextResponse.json(
        { ok: false, error: "Nessun contenuto trovato per creare il manuale." },
        { status: 200 },
      );
    }

    const filesRel = filesAbs.map((p) => path.relative(rootDir, p));

    // 2) OUTLINE (FISSO, ENTERPRISE) — il modello NON decide la struttura
    const finalChapters: OutlineChapter[] = FIXED_OUTLINE.map(ensureChapterDefaults);

    // 3) Genero capitoli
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
          content: "",
          tags: Array.from(new Set([...ch.tags, "da-riprovare"])).slice(0, 12),
          source_files: pickedFiles.slice(0, 120),
          status: "error",
          error_hint: rateLimited ? "rate-limit" : "temporaneo",
        });
        continue;
      }

      const txt = (res.text || "").trim();

      // pulizia soft se il modello prova a “parlare tecnico”
      const cleaned = txt
        .replace(
          /\b(next\.?js|react|supabase|rls|api|endpoint|database|query|hook|componenti?|typescript|build|deploy)\b/gi,
          "",
        )
        .replace(/\s{2,}/g, " ")
        .trim();

      if (looksLikeRateLimitContent(cleaned)) {
        generated.push({
          chapter: ch,
          content: "",
          tags: Array.from(new Set([...ch.tags, "da-riprovare"])).slice(0, 12),
          source_files: pickedFiles.slice(0, 120),
          status: "error",
          error_hint: "rate-limit",
        });
        continue;
      }

      if (!cleaned || cleaned.length < 200) {
        generated.push({
          chapter: ch,
          content: "",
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

    const okItems = generated.filter((g) => g.status === "ok");
    if (okItems.length === 0) {
      // Non sovrascrivere manuale esistente se oggi non riusciamo
      return NextResponse.json(
        {
          ok: false,
          error: "In questo momento non è possibile aggiornare il manuale. Riprova tra poco.",
          restaurantId,
          restaurantIdSource: ridInfo.source,
        },
        { status: 200 },
      );
    }

    // 4) WRITE STRATEGY ENTERPRISE:
    // - NIENTE DELETE.
    // - Per ogni sezione ok:
    //   - se hash uguale -> skip
    //   - se hash diverso -> disattiva attiva e inserisci nuova version
    // - Sezione error -> NON tocchiamo la versione attiva (rimane quella buona)
    let inserted = 0;
    let updated = 0;
    let skipped = 0;
    let unchanged = 0;
    const chapterResults: Array<{
      section: string;
      status: "inserted" | "updated" | "skipped" | "unchanged" | "error";
      version?: number;
      reason?: string;
    }> = [];

    for (let idx = 0; idx < generated.length; idx++) {
      const g = generated[idx];
      const sectionKey = `AUTO:${g.chapter.id}`;

      if (g.status !== "ok") {
        skipped++;
        chapterResults.push({
          section: sectionKey,
          status: "error",
          reason: g.error_hint || "generazione-fallita",
        });
        continue;
      }

      const normalized = normalizeForHash(g.content);
      const contentHash = sha256(normalized);

      const prev = await getActiveDocRow(sb, restaurantId, sectionKey);

      // Se non è cambiato: non fare nulla (enterprise: zero rumore)
      if (prev?.content_hash && String(prev.content_hash) === contentHash) {
        unchanged++;
        chapterResults.push({
          section: sectionKey,
          status: "unchanged",
          version: Number(prev.version || 1),
        });
        continue;
      }

      // Se non avevamo hash storico (vecchie righe), ma il testo è identico: consideriamo unchanged best-effort
      // (per evitare doppi dopo migration)
      if (!prev?.content_hash && prev?.id) {
        // Non possiamo confrontare il testo senza caricarlo (pesante). Andiamo pragmatici:
        // se non c'è hash, trattiamo come "updated" per stabilizzare.
      }

      const nextVersion = Number(prev?.version || 1) + (prev ? 1 : 0);

      // Deactivate previous active (if any), then insert new
      if (prev?.id) {
        await deactivateActiveForSection(sb, restaurantId, sectionKey);
      }

      const meta = {
        chapter_id: g.chapter.id,
        chapter_title: g.chapter.title,
        chapter_order: idx + 1,
        display_title: g.chapter.title,
        status: "ok",
        error_hint: null,
        source_files: g.source_files,
        section_key: sectionKey,
        generator: "docs-sync-v4",
        generated_at: new Date().toISOString(),
      };

      const row = {
        title: g.chapter.title,
        section: sectionKey,
        content: g.content,
        tags: g.tags,
        meta,
        restaurant_id: restaurantId,
        is_active: true,
        version: prev ? nextVersion : 1,
        content_hash: contentHash,
      };

      const insRes = await sb.from("ai_docs").insert([row]);
      if (insRes.error) {
        console.error("Errore inserimento ai_docs:", insRes.error);
        // Se insert fallisce, proviamo a non lasciare “nessuna attiva” (best-effort):
        // qui non riattiviamo prev perché non abbiamo update inverso affidabile senza transazione.
        // In pratica però l’errore è raro, e comunque arriva alert immediato.
        throw insRes.error;
      }

      inserted++;
      if (prev?.id) updated++;

      chapterResults.push({
        section: sectionKey,
        status: prev?.id ? "updated" : "inserted",
        version: prev?.id ? nextVersion : 1,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        message: "Manuale aggiornato (versioning attivo).",
        restaurantId,
        restaurantIdSource: ridInfo.source,
        files_scanned: filesRel.length,
        chapters_total: finalChapters.length,
        inserted,
        updated,
        unchanged,
        skipped,
        section_format: "AUTO:<chapter_id>",
        details: chapterResults,
      },
      { status: 200 },
    );
  } catch (err: any) {
    console.error("DOCS-SYNC ERROR:", err);
    return NextResponse.json(
      { ok: false, error: "Operazione non riuscita. Riprova tra poco." },
      { status: 200 },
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
    mode: "versioning+active+hash",
  });
}
