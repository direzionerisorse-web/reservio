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
const MAX_FILES = 300;
const CHUNK_SIZE = 3500;
const MAX_CHUNKS = 2;
const MAX_FILES_PER_CHAPTER = 8;

// Guard rails "DEV stability"
const REQUIRE_MANUAL_HEADER = true;
const MANUAL_HEADER_NAME = "x-wpx-manual";
const MANUAL_HEADER_VALUE = "1";

// In prod: richiede anche secret esplicito (evita trigger accidentali/esterni)
const SECRET_HEADER_NAME = "x-wpx-docs-sync-secret";
const SECRET_ENV_NAME = "DOCS_SYNC_SECRET";

// Cooldown best-effort (in-memory): evita doppio click / refresh aggressivi in DEV
const COOLDOWN_MS_DEV = 60_000; // 1 min
const COOLDOWN_MS_PROD = 180_000; // 3 min
const lastRunByKey = new Map<string, number>();

// In prod: query restaurantId disabilitata (salvo override esplicito)
function canUseQueryRestaurantId(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const flag = String(process.env.ALLOW_DEBUG_RESTAURANT_QUERY || "").trim();
  return flag === "1" || flag.toLowerCase() === "true";
}

// -----------------------------
//  HELPER: cartelle da escludere (segment-based, robusto)
// -----------------------------
function hasExcludedSegment(p: string, segment: string) {
  const norm = String(p || "").replace(/\\/g, "/").toLowerCase();
  const seg = String(segment || "").replace(/\\/g, "/").toLowerCase();
  return norm.split("/").includes(seg);
}

function containsExcludedPath(normLower: string, needle: string) {
  return normLower.includes(needle.toLowerCase());
}

function isExcludedDir(p: string) {
  const lower = String(p || "").replace(/\\/g, "/").toLowerCase();

  return (
    hasExcludedSegment(lower, "node_modules") ||
    hasExcludedSegment(lower, ".next") ||
    hasExcludedSegment(lower, ".git") ||
    hasExcludedSegment(lower, ".vercel") ||
    containsExcludedPath(lower, "supabase/functions")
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
//  AUTH + MEMBERSHIP (fail-closed)
// -----------------------------
function parseJsonSafe(raw: string): any | null {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function extractAccessTokenFromCookieHeader(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;

  // 0) cookie custom WePAX: auth-token=<JWT>
  const custom = getCookieFromHeader(cookieHeader, "auth-token");
  if (custom && custom.trim()) return custom.trim();

  // 1) cookie "sb-access-token" (alcuni setup)
  const direct = getCookieFromHeader(cookieHeader, "sb-access-token");
  if (direct && direct.trim()) return direct.trim();

  // 2) cookie "sb-*-auth-token" (Supabase auth helpers)
  const parts = cookieHeader.split(";").map((s) => s.trim());

  for (const p of parts) {
    const eq = p.indexOf("=");
    if (eq <= 0) continue;
    const k = p.slice(0, eq).trim();
    let v = p.slice(eq + 1).trim();
    if (!k) continue;

    const lk = k.toLowerCase();
    if (!lk.includes("auth-token")) continue;
    if (!lk.startsWith("sb-") && lk !== "supabase-auth-token") continue;

    try {
      v = decodeURIComponent(v);
    } catch {
      // ignore
    }

    const obj = parseJsonSafe(v);
    if (!obj) continue;

    if (Array.isArray(obj) && typeof obj[0] === "string" && obj[0].trim()) {
      return obj[0].trim();
    }

    if (typeof obj === "object" && typeof obj.access_token === "string" && obj.access_token.trim()) {
      return obj.access_token.trim();
    }
  }

  return null;
}

async function getAuthedUserOrNull(req: Request) {
  const cookieHeader = req.headers.get("cookie");
  const token = extractAccessTokenFromCookieHeader(cookieHeader);
  if (!token) return null;

  const sb = supabaseAdmin() || supabase;
  if (!sb) return null;

  try {
    const res = await sb.auth.getUser(token);
    const user = (res as any)?.data?.user || null;
    return user;
  } catch {
    return null;
  }
}

async function assertMemberOrThrow(sb: any, restaurantId: string, authUserId: string) {
  const { data, error } = await sb
    .from("restaurant_members")
    .select("id")
    .eq("restaurant_id", restaurantId)
    .eq("auth_user_id", authUserId)
    .limit(1);

  if (error) throw error;

  const row = (data?.[0] as any) || null;
  if (!row?.id) {
    const e: any = new Error("not-a-member");
    e.code = "NOT_MEMBER";
    throw e;
  }
}

// -----------------------------
//  Request guards (manual-only + secret + cooldown)
// -----------------------------
function isManualTrigger(req: Request) {
  if (!REQUIRE_MANUAL_HEADER) return true;
  const v = String(req.headers.get(MANUAL_HEADER_NAME) || "").trim();
  return v === MANUAL_HEADER_VALUE;
}

function isSecretOk(req: Request) {
  const configured = String(process.env[SECRET_ENV_NAME] || "").trim();
  const got = String(req.headers.get(SECRET_HEADER_NAME) || "").trim();

  if (configured && got && got === configured) return true;

  if (isManualTrigger(req) && safeOriginOk(req)) {
    return true;
  }

  if (process.env.NODE_ENV !== "production" && !configured) {
    return true;
  }

  return false;
}

function applyCooldownOrThrow(key: string) {
  const now = Date.now();
  const cooldownMs = process.env.NODE_ENV === "production" ? COOLDOWN_MS_PROD : COOLDOWN_MS_DEV;

  const prev = lastRunByKey.get(key) || 0;
  if (prev && now - prev < cooldownMs) {
    const e: any = new Error("cooldown");
    e.code = "COOLDOWN";
    e.retryAfterMs = cooldownMs - (now - prev);
    throw e;
  }

  lastRunByKey.set(key, now);
}

function safeOriginOk(req: Request) {
  const origin = String(req.headers.get("origin") || "").trim();
  const referer = String(req.headers.get("referer") || "").trim();

  const site = String(process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "").trim();

  if (!site) return true;
  if (origin) return origin.startsWith(site);
  if (referer) return referer.startsWith(site);

  return true;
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
- Se qualcosa non è chiaro dal materiale, scrivi: "Funzione in preparazione" oppure "Funzione da verificare in pagina".
- Non inventare azioni o pulsanti non confermati.

Formato richiesto:
- Titolo chiaro
- "A cosa serve"
- "Dove la trovi"
- "Come si usa" (passi numerati)
- "Cosa controllare"
- "Errori da evitare"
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
        temperature: 0.2,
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
  id: string;
  title: string;
  focus: string;
  tags: string[];
};

type CuratedChapterGuide = {
  routeHint?: string;
  sidebarPath?: string;
  purpose?: string;
  usage?: string[];
  checks?: string[];
  avoid?: string[];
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

const CURATED_GUIDE_BY_CHAPTER: Partial<Record<string, CuratedChapterGuide>> = {
  prenotazioni: {
    routeHint: "/admin/reservations / /admin/prenotazioni",
    sidebarPath: "Prenotazioni -> Calendario / Oggi / Nuova prenotazione / Archivio prenotazioni",
    purpose:
      "Gestire prenotazioni, calendario, giornata operativa, nuova prenotazione e storico con linguaggio pratico da ristoratore.",
    usage: [
      "Usa Calendario per leggere mese, settimana o lista e capire il carico del giorno.",
      "Usa Oggi per il colpo d’occhio operativo su persone, confermate, attese e distribuzione per area.",
      "Usa Nuova prenotazione per inserire manualmente una richiesta controllando prima orario, area e carico del giorno.",
      "Usa Archivio prenotazioni per rileggere giornate passate e recuperare storico clienti e coperti.",
    ],
    checks: [
      "Controlla sempre data, orario, area e stato prima di salvare.",
      "Guarda il carico del giorno per evitare squilibri di servizio.",
    ],
    avoid: [
      "Non promettere uno slot solo per accontentare il cliente se area e fascia non reggono.",
      "Non descrivere funzioni non certe come automazioni avanzate se non emergono chiaramente dal materiale.",
    ],
  },
  "checkin-reception": {
    routeHint: "/admin/checkin",
    sidebarPath: "Prenotazioni -> Check-in & Reception",
    purpose:
      "Registrare l’arrivo reale del cliente e separare bene ingresso, reception e passaggio alla sala.",
    usage: [
      "Apri la schermata di check-in dall’area Prenotazioni.",
      "Usa scanner QR o verifica nominativo secondo il flusso reale disponibile.",
      "Registra il check-in e controlla che compaia nella lista del giorno.",
    ],
    checks: [
      "Controlla che l’arrivo risulti davvero registrato nel riepilogo del giorno.",
      "Usa il check-in per allineare ingresso, tavoli e lettura del servizio.",
    ],
    avoid: ["Non trattare il check-in come semplice formalità."],
  },
  "gestione-tavoli": {
    routeHint: "/admin/tables/advanced-page",
    sidebarPath: "Prenotazioni -> Gestione tavoli",
    purpose:
      "Leggere la situazione reale della sala per aree e tavoli, con vista operativa e pannello laterale.",
    usage: [
      "Leggi in alto KPI, filtri e stato operativo generale.",
      "Usa i filtri area per concentrarti sulla zona che ti interessa.",
      "Clicca un tavolo per aprire dettagli e azioni nel pannello laterale.",
      "Usa la schermata come console operativa, non come semplice piantina statica.",
    ],
    checks: [
      "Controlla stato tavoli, prenotati in arrivo, offline o bloccati.",
      "Verifica coerenza tra area filtrata e tavoli mostrati.",
    ],
    avoid: [
      "Non descrivere questa pagina come semplice mappa di layout se il comportamento è realtime operativo.",
      "Non affermare che si possano creare o eliminare tavoli qui se il materiale non lo conferma chiaramente.",
    ],
  },
  "assegnazione-tavoli": {
    routeHint: "/admin/tables/advanced-page",
    sidebarPath: "Prenotazioni -> Gestione tavoli",
    purpose:
      "Assegnare un tavolo a una prenotazione e rimetterlo disponibile quando il flusso lo consente.",
    usage: [
      "Seleziona il tavolo dalla vista operativa.",
      "Apri il pannello laterale e usa solo le azioni realmente presenti.",
      "Collega il tavolo alla prenotazione corretta e ricontrolla area e stato.",
    ],
    checks: [
      "Verifica sempre che la prenotazione associata sia quella giusta.",
      "Controlla che lo stato del tavolo cambi davvero in modo coerente.",
    ],
    avoid: ["Non descrivere pulsanti o flussi non leggibili chiaramente dal materiale."],
  },
  "piantina-sala": {
    routeHint: "/admin/tables/advanced-page",
    sidebarPath: "Prenotazioni -> Gestione tavoli",
    purpose:
      "Visualizzare la sala come griglia operativa dei tavoli, con aree, stato realtime e pannello laterale.",
    usage: [
      "Apri Gestione tavoli e usa la vista principale della sala.",
      "Filtra per area quando vuoi isolare una zona del locale.",
      "Clicca un tavolo per leggerne i dettagli e usare le azioni rapide presenti.",
    ],
    checks: [
      "Controlla tavoli visibili, occupati, prenotati in arrivo e bloccati.",
      "Verifica che la lettura della sala corrisponda all’area selezionata.",
    ],
    avoid: [
      "Non scrivere che qui si creano o eliminano tavoli se il materiale non lo dimostra.",
      "Non chiamarla semplice piantina statica se la pagina è una console operativa realtime.",
    ],
  },
  "cockpit-control-center": {
    routeHint: "/admin/cockpit-live",
    sidebarPath: "Dashboard -> Centro di Controllo",
    purpose:
      "Usare la cabina di regia operativa del servizio per leggere tavoli, aree, stato sala, pressione e pannello operatore.",
    usage: [
      "Leggi in alto i numeri principali del servizio.",
      "Scendi sulle aree e osserva tavolo per tavolo.",
      "Quando selezioni un tavolo, usa il pannello laterale per dettagli e azioni rapide reali.",
    ],
    checks: [
      "Controlla aree, pressione del servizio e stato tavoli.",
      "Usa i filtri per pulire la lettura quando la sala è piena.",
    ],
    avoid: ["Non ridurre il Cockpit a semplice dashboard riassuntiva se la pagina è operativa e realtime."],
  },
  "ai-director": {
    routeHint: "/admin/director",
    sidebarPath: "Dashboard -> Direttore",
    purpose:
      "Leggere segnalazioni operative, priorità e dettaglio di supporto per capire dove intervenire prima.",
    usage: [
      "Apri Direttore dalla sidebar.",
      "Filtra per vista, stato o priorità se i volumi sono alti.",
      "Apri il dettaglio della segnalazione per capire il contesto operativo.",
    ],
    checks: ["Concentrati prima su segnalazioni nuove e ad alta priorità."],
    avoid: ["Non presentare il Direttore come sostituto del manager."],
  },
  "staff-hub": {
    routeHint: "/admin/staff/hub",
    sidebarPath: "Gestione -> Staff Hub",
    purpose:
      "Avere il centro rapido del personale con accesso a staff, turni, service orders e lettura operativa del giorno.",
    usage: [
      "Controlla i numeri rapidi in alto.",
      "Apri Anagrafica Staff, Schedule o Service Orders in base al bisogno.",
      "Usa questa schermata prima del briefing.",
    ],
    checks: ["Verifica coperture, assenze e prontezza dei reparti."],
  },
  "turni-presenze": {
    routeHint: "/admin/staff/schedule",
    sidebarPath: "Gestione -> Turni & Presenze",
    purpose:
      "Distribuire il personale reparto per reparto sulla settimana e preparare la copertura del servizio.",
    usage: [
      "Scegli settimana o giorno.",
      "Apri il reparto da sistemare.",
      "Usa preset se hai schemi ricorrenti.",
      "Stampa quando serve una copia pulita.",
    ],
    checks: ["Guarda il servizio reale prima di compilare i turni."],
  },
  "ordine-di-servizio": {
    routeHint: "/admin/service-orders",
    sidebarPath: "Gestione -> Service Orders",
    purpose:
      "Mandare ordini chiari ai reparti con riferimento servizio, area, pax e note operative.",
    usage: [
      "Compila i dati principali del servizio.",
      "Scrivi una nota generale solo se serve a tutti.",
      "Personalizza poi reparto per reparto.",
    ],
    checks: ["Controlla bene i reparti critici come Bar, Cucina, Pizzeria e Sala."],
  },
};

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

function safeBatchNumber(v: string | null, def: number, min: number, max: number) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

function buildCuratedGuideText(chapterId: string): string {
  const guide = CURATED_GUIDE_BY_CHAPTER[chapterId];
  if (!guide) return "";

  const lines: string[] = [];

  if (guide.routeHint) lines.push(`Route reale o attesa: ${guide.routeHint}`);
  if (guide.sidebarPath) lines.push(`Percorso sidebar: ${guide.sidebarPath}`);
  if (guide.purpose) lines.push(`A cosa serve: ${guide.purpose}`);

  if (guide.usage?.length) {
    lines.push("Come si usa:");
    for (const item of guide.usage) lines.push(`- ${item}`);
  }

  if (guide.checks?.length) {
    lines.push("Cosa controllare:");
    for (const item of guide.checks) lines.push(`- ${item}`);
  }

  if (guide.avoid?.length) {
    lines.push("Cosa non inventare / da evitare:");
    for (const item of guide.avoid) lines.push(`- ${item}`);
  }

  return lines.join("\n");
}

function buildChapterPrompt(
  ch: OutlineChapter,
  chapterText: string,
  curatedGuideText?: string,
) {
  const curatedBlock = curatedGuideText?.trim()
    ? `MATERIALE EDITORIALE CURATO (PRIORITÀ ALTA):
${curatedGuideText.trim()}`
    : "";

  const codeBlock = chapterText.trim()
    ? `MATERIALE TECNICO DAL CODICE (SUPPORTO, NON VERITÀ ASSOLUTA):
${chapterText.trim()}`
    : "";

  return `
Scrivi il capitolo del manuale operativo.

CAPITOLO: ${ch.title}
FOCUS: ${ch.focus}
TAGS: ${ch.tags.join(", ")}

Regole fondamentali:
- Scrivi in ITALIANO, con linguaggio pratico da ristoratore.
- Dai PRIORITÀ al materiale editoriale curato, se presente.
- Usa il materiale tecnico del codice solo per confermare o arricchire ciò che è già plausibile.
- NON inventare pulsanti, menu, automazioni, stati o azioni che non emergono chiaramente dal materiale.
- Se una funzione non è certa, scrivi "Funzione da verificare in pagina" oppure "Funzione in preparazione".
- NON trasformare una console realtime in una semplice piantina statica.
- NON usare gergo tecnico di sviluppo o infrastruttura.
- Se c'è un percorso sidebar affidabile, usalo.
- Se il materiale mostra una pagina operativa reale, descrivi quello che l'operatore fa davvero.

Formato richiesto:
# ${ch.title}
## A cosa serve
## Dove la trovi
## Come si usa
## Cosa controllare
## Errori da evitare

${curatedBlock}

${codeBlock}
`.trim();
}

function pickFilesForChapter(allFilesRel: string[], chapterId: string) {
  const id = chapterId.toLowerCase();

  const matchers: Array<{ id: string; rx: RegExp; fallbackRx?: RegExp }> = [
    { id: "prenotazioni", rx: /(prenot|booking|reservation|guest|pax|calendar|calendario|archivio)/i },
    {
      id: "checkin-reception",
      rx: /(check[\s-]?in|reception|accoglien|arriv|host|front|door)/i,
      fallbackRx: /(prenot|reservation|guest|pax)/i,
    },
    {
      id: "gestione-tavoli",
      rx: /(gestione[-_ ]?tavol|table(s)?|tavol|occupancy|occupaz|seated|fullyseated|checkout|block|blocked|reserved|arriving)/i,
      fallbackRx: /(floor|plan|piantina|sala)/i,
    },
    {
      id: "assegnazione-tavoli",
      rx: /(assegn|assign|assignment|n[°o]?\s*tav|table_id|tableid|settable|marktable|unsettable|occupancy|reservation.*table|table.*reservation)/i,
      fallbackRx: /(tavol|table|occupancy|seated|checkout)/i,
    },
    {
      id: "piantina-sala",
      rx: /(floor[\s-]?plan|piantina|layout|map|canvas|drag|drop|tables?[-_ ]?map|advancedfloorplan|floorplanpage|sala)/i,
      fallbackRx: /(tavol|table|occupancy)/i,
    },
    {
      id: "cockpit-control-center",
      rx: /(cockpit|control[\s-]?center|live|realtime|timeline|kpi|queue|service|snapshot|rt|channels?)/i,
      fallbackRx: /(director|ai|analysis)/i,
    },
    {
      id: "ordine-di-servizio",
      rx: /(ordine[-_ ]?di[-_ ]?servizio|service[-_ ]?order|service[-_ ]?queue|queue|tempi|timer|wait|attesa|priorit|pass|bump|course|runner)/i,
      fallbackRx: /(cockpit|timeline|kpi|service)/i,
    },
    { id: "pos", rx: /(pos|receipt|conto|cassa|order|ordine|pagament|payment|checkout|fattur|scontrin)/i },
    { id: "clienti", rx: /(clienti|customers?|rubrica|contacts?|phone|telefono|mail|email|anagrafic|loyalty|fidelity)/i },
    {
      id: "staff-hub",
      rx: /(staff[\s-]?hub|staff|team|persona|users?|ruoli|role|permessi|members)/i,
      fallbackRx: /(turni|shift|schedule)/i,
    },
    {
      id: "turni-presenze",
      rx: /(turni|shift|schedule|rota|presenz|attendance|timesheet|clock[\s-]?in|clock[\s-]?out)/i,
      fallbackRx: /(staff|team)/i,
    },
    {
      id: "briefing-debrief",
      rx: /(briefing|debrief|audio|voice|note|memo|report|fine[\s-]?servizio|pre[\s-]?servizio)/i,
      fallbackRx: /(ops|director|ai|timeline)/i,
    },
    {
      id: "ai-director",
      rx: /(ai|assistant|director|decision|cards?|explain|analysis|ops|memory|knowledge|docs)/i,
      fallbackRx: /(notify|notific|telegram|whatsapp)/i,
    },
    { id: "notifiche", rx: /(telegram|whatsapp|notify|notific|channel|alert|message|sms)/i },
    {
      id: "analytics",
      rx: /(analytics|report|export|stats|metric|chart|graf|kpi|trend)/i,
      fallbackRx: /(snapshot|history)/i,
    },
    {
      id: "impostazioni-iniziali",
      rx: /(impostazioni|settings|wizard|setup|config|branding|orari|hours|opening|chius|policy)/i,
      fallbackRx: /(aree|areas?)/i,
    },
    {
      id: "gestisci-aree",
      rx: /(gestisci[-_ ]?aree|aree|areas?|zone|sezioni|rooms?|tables?[-_ ]?areas?)/i,
      fallbackRx: /(impostazioni|settings|wizard)/i,
    },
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

  if (t.includes(" 429") || t.includes("429 ") || t.includes("error 429") || t.includes("http 429") || t.includes("status 429")) return true;
  if (t.includes("rate limit") || t.includes("rate_limit")) return true;
  if (t.includes("too many requests")) return true;

  if (t.includes("overloaded") || t.includes("overload") || t.includes("temporarily unavailable")) return true;
  if (t.includes("try again later") || t.includes("riprova più tardi") || t.includes("riprova tra poco")) return true;

  if (t.includes("groq") && (t.includes("error") || t.includes("request") || t.includes("limit"))) return true;

  const head = t.slice(0, 220);
  if (head.includes("error") && (head.includes("request") || head.includes("limit") || head.includes("429"))) return true;

  return false;
}

// -----------------------------
//  Hash helpers (anti-duplicati)
// -----------------------------
function sha256(text: string) {
  return crypto.createHash("sha256").update(text || "", "utf8").digest("hex");
}

function normalizeForHash(text: string) {
  return String(text || "").replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").trim();
}

// -----------------------------
//  DB helpers: versione attiva per section
// -----------------------------
async function getActiveDocRow(sb: any, restaurantId: string, section: string) {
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

async function deactivateActiveForSection(sb: any, restaurantId: string, section: string) {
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
    if (!isManualTrigger(req)) {
      return NextResponse.json(
        { ok: false, error: "Operazione non avviata. Usa il pulsante dedicato nella sezione Manuale." },
        { status: 403 },
      );
    }

    if (!safeOriginOk(req)) {
      return NextResponse.json(
        { ok: false, error: "Operazione non avviata da una schermata autorizzata." },
        { status: 403 },
      );
    }

    if (!isSecretOk(req)) {
      return NextResponse.json(
        { ok: false, error: "Operazione non autorizzata." },
        { status: 403 },
      );
    }

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        { ok: false, error: "Configurazione mancante: servizio documentazione non disponibile." },
        { status: 200 },
      );
    }

    const user = await getAuthedUserOrNull(req);
    if (!user?.id) {
      return NextResponse.json(
        { ok: false, error: "Accesso non autorizzato. Effettua l’accesso e riprova." },
        { status: 401 },
      );
    }

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! });

    const ridInfo = getRestaurantIdFromRequest(req);
    const restaurantId = ridInfo.restaurantId;

    if (!restaurantId) {
      const hint = canUseQueryRestaurantId()
        ? "Seleziona il ristorante oppure usa la modalità di prova."
        : "Seleziona il ristorante.";
      return NextResponse.json({ ok: false, error: `Ristorante non selezionato. ${hint}` }, { status: 400 });
    }

    if (!isLikelyUuid(restaurantId)) {
      return NextResponse.json({ ok: false, error: "Ristorante non valido." }, { status: 400 });
    }

    const sb = getDbClientOrThrow();

    try {
      await assertMemberOrThrow(sb, restaurantId, String(user.id));
    } catch (e: any) {
      if (String(e?.code || "") === "NOT_MEMBER") {
        return NextResponse.json({ ok: false, error: "Accesso non autorizzato per questo ristorante." }, { status: 403 });
      }
      throw e;
    }

    try {
      applyCooldownOrThrow(`${user.id}:${restaurantId}`);
    } catch (e: any) {
      if (String(e?.code || "") === "COOLDOWN") {
        const retryAfterMs = Number(e?.retryAfterMs || 0);
        const seconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
        return NextResponse.json(
          { ok: false, error: `Operazione già avviata di recente. Riprova tra ${seconds}s.` },
          { status: 429 },
        );
      }
      throw e;
    }

    const rootDir = process.cwd();

    const filesAbs = collectFiles(rootDir);
    if (!filesAbs.length) {
      return NextResponse.json(
        { ok: false, error: "Nessun contenuto trovato per creare il manuale." },
        { status: 200 },
      );
    }

    const filesRel = filesAbs.map((p) => path.relative(rootDir, p));

    const allChapters: OutlineChapter[] = FIXED_OUTLINE.map(ensureChapterDefaults);

    const { searchParams } = new URL(req.url);
    const chapterOffset = safeBatchNumber(
      searchParams.get("offset"),
      0,
      0,
      Math.max(0, allChapters.length),
    );
    const chapterLimit = safeBatchNumber(searchParams.get("limit"), 4, 1, 6);

    const finalChapters: OutlineChapter[] = allChapters.slice(
      chapterOffset,
      Math.min(allChapters.length, chapterOffset + chapterLimit),
    );

    if (finalChapters.length === 0) {
      return NextResponse.json(
        {
          ok: true,
          message: "Nessun capitolo da generare in questo batch.",
          restaurantId,
          restaurantIdSource: ridInfo.source,
          files_scanned: filesRel.length,
          chapters_total: 0,
          all_chapters_total: allChapters.length,
          batch_offset: chapterOffset,
          batch_limit: chapterLimit,
          batch_count: 0,
          batch_done: true,
          next_offset: null,
          inserted: 0,
          updated: 0,
          unchanged: 0,
          skipped: 0,
          section_format: "AUTO:<chapter_id>",
          details: [],
        },
        { status: 200 },
      );
    }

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

      console.log("[docs-sync] chapter:start", {
        chapter_id: ch.id,
        chapter_title: ch.title,
        batch_offset: chapterOffset,
        batch_limit: chapterLimit,
      });

      const pickedFiles = pickFilesForChapter(filesRel, ch.id);
      const chapterTextFull = buildChapterText(rootDir, pickedFiles);

      const chapterChunks = chunkText(chapterTextFull, CHUNK_SIZE).slice(0, MAX_CHUNKS);
      const chapterText = chapterChunks.join("\n\n");
      const curatedGuideText = buildCuratedGuideText(ch.id);

      const res = await groqChatWithRetry(groq, [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: buildChapterPrompt(ch, chapterText, curatedGuideText),
        },
      ]);

      if (!res.ok) {
        const rateLimited = isRateLimitError((res as any).error);

        console.error("[docs-sync] chapter:error", {
          chapter_id: ch.id,
          chapter_title: ch.title,
          error_hint: rateLimited ? "rate-limit" : "temporaneo",
          source_files_count: pickedFiles.length,
        });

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

      const cleaned = txt
        .replace(
          /\b(next\.?js|react|supabase|rls|api|endpoint|database|query|hook|componenti?|typescript|build|deploy)\b/gi,
          "",
        )
        .replace(/\s{2,}/g, " ")
        .trim();

      if (looksLikeRateLimitContent(cleaned)) {
        console.error("[docs-sync] chapter:error", {
          chapter_id: ch.id,
          chapter_title: ch.title,
          error_hint: "rate-limit",
          source_files_count: pickedFiles.length,
        });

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
        console.error("[docs-sync] chapter:error", {
          chapter_id: ch.id,
          chapter_title: ch.title,
          error_hint: "contenuto-mancante",
          source_files_count: pickedFiles.length,
          content_length: cleaned.length,
        });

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
      return NextResponse.json(
        {
          ok: false,
          error: "In questo momento non è possibile aggiornare il manuale. Riprova tra poco.",
          restaurantId,
          restaurantIdSource: ridInfo.source,
          all_chapters_total: allChapters.length,
          batch_offset: chapterOffset,
          batch_limit: chapterLimit,
          batch_count: finalChapters.length,
          batch_done: false,
          next_offset: chapterOffset + finalChapters.length,
          debug_details: generated.map((g) => ({
            chapter_id: g.chapter.id,
            chapter_title: g.chapter.title,
            status: g.status,
            error_hint: g.error_hint || null,
            source_files_count: g.source_files.length,
            content_length: g.content.length,
          })),
        },
        { status: 200 },
      );
    }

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

      if (prev?.content_hash && String(prev.content_hash) === contentHash) {
        unchanged++;
        chapterResults.push({
          section: sectionKey,
          status: "unchanged",
          version: Number(prev.version || 1),
        });
        continue;
      }

      const nextVersion = Number(prev?.version || 1) + (prev ? 1 : 0);

      if (prev?.id) {
        await deactivateActiveForSection(sb, restaurantId, sectionKey);
      }

      const meta = {
        chapter_id: g.chapter.id,
        chapter_title: g.chapter.title,
        chapter_order: chapterOffset + idx + 1,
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

    const nextOffset =
      chapterOffset + finalChapters.length >= allChapters.length
        ? null
        : chapterOffset + finalChapters.length;

    return NextResponse.json(
      {
        ok: true,
        message: "Manuale aggiornato (versioning attivo).",
        restaurantId,
        restaurantIdSource: ridInfo.source,
        files_scanned: filesRel.length,
        chapters_total: finalChapters.length,
        all_chapters_total: allChapters.length,
        batch_offset: chapterOffset,
        batch_limit: chapterLimit,
        batch_count: finalChapters.length,
        batch_done: nextOffset === null,
        next_offset: nextOffset,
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
    return NextResponse.json({ ok: false, error: "Operazione non riuscita. Riprova tra poco." }, { status: 200 });
  }
}

// GET di test
export async function GET(req: Request) {
  if (!isManualTrigger(req)) {
    return NextResponse.json(
      { ok: false, error: "Operazione non avviata. Usa il pulsante dedicato nella sezione Manuale." },
      { status: 403 },
    );
  }

  const user = await getAuthedUserOrNull(req);
  if (!user?.id) {
    return NextResponse.json(
      { ok: false, error: "Accesso non autorizzato. Effettua l’accesso e riprova." },
      { status: 401 },
    );
  }

  const ridInfo = getRestaurantIdFromRequest(req);

  return NextResponse.json({
    ok: true,
    message: "Servizio documentazione attivo. Usa POST per aggiornare il manuale.",
    restaurantIdDetected: ridInfo.restaurantId || null,
    restaurantIdSource: ridInfo.source,
    queryRestaurantIdEnabled: canUseQueryRestaurantId(),
    mode: "versioning+active+hash+batched",
    guardrails: {
      manual_header: `${MANUAL_HEADER_NAME}: ${MANUAL_HEADER_VALUE}`,
      secret_header: SECRET_HEADER_NAME,
      secret_env: SECRET_ENV_NAME,
      cooldown_ms: process.env.NODE_ENV === "production" ? COOLDOWN_MS_PROD : COOLDOWN_MS_DEV,
    },
  });
}