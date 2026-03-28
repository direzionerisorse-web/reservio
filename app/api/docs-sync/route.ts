// app/api/docs-sync/route.ts
import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { supabase } from "@/lib/supabaseClient";
import { buildCuratedGuideText } from "./curatedManualGuides";

export const runtime = "nodejs";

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

// In prod: richiede anche secret esplicito
const SECRET_HEADER_NAME = "x-wpx-docs-sync-secret";
const SECRET_ENV_NAME = "DOCS_SYNC_SECRET";

// Cooldown best-effort (in-memory)
const COOLDOWN_MS_DEV = 60_000;
const COOLDOWN_MS_PROD = 180_000;
const lastRunByKey = new Map<string, number>();
const SKIP_COOLDOWN_FOR_DOCS_SYNC_BATCH = true;

type DocsSyncMode = "regen_all" | "regen_errors";
type DocsSyncBody = {
  mode?: DocsSyncMode;
};

function canUseQueryRestaurantId(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const flag = String(process.env.ALLOW_DEBUG_RESTAURANT_QUERY || "").trim();
  return flag === "1" || flag.toLowerCase() === "true";
}

// -----------------------------
// HELPER: cartelle da escludere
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
// HELPER: cammina nelle directory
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
// HELPER: spezza testo in chunk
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
// TENANT HELPERS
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
  source: "cookie" | "query" | "header" | "none";
} {
  const fromHeader =
    String(req.headers.get("x-tenant-id") || "").trim() ||
    String(req.headers.get("x-restaurant-id") || "").trim();

  if (fromHeader) {
    return { restaurantId: fromHeader, source: "header" };
  }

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
// AUTH + MEMBERSHIP (fail-closed)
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

  const custom = getCookieFromHeader(cookieHeader, "auth-token");
  if (custom && custom.trim()) return custom.trim();

  const direct = getCookieFromHeader(cookieHeader, "sb-access-token");
  if (direct && direct.trim()) return direct.trim();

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
// Request guards
// -----------------------------
function isManualTrigger(req: Request) {
  if (!REQUIRE_MANUAL_HEADER) return true;
  const v = String(req.headers.get(MANUAL_HEADER_NAME) || "").trim();
  return v === MANUAL_HEADER_VALUE;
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

// -----------------------------
// DB helper
// -----------------------------
function getDbClientOrThrow() {
  const sb = supabaseAdmin() || supabase;
  if (!sb) throw new Error("supabase client unavailable");
  return sb;
}

// -----------------------------
// PROMPT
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
// Groq helpers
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
// Outline & tagging helpers
// -----------------------------
type ChapterKind = "module" | "workflow" | "cross_module" | "guide";
type ChapterMaturity = "strong" | "partial" | "weak" | "missing";
type PublishMode = "full" | "guarded" | "skip";
type CoverageStatus = "full" | "partial" | "missing";
type AssistantReadiness = "high" | "medium" | "low";
type RetrievalPriority = "high" | "normal" | "low";
type ManualVisibility = "public" | "guarded" | "internal";
type CodeSupportLevel = "strong" | "medium" | "weak";

type OutlineChapter = {
  id: string;
  title: string;
  focus: string;
  tags: string[];
  kind?: ChapterKind;
};

type CuratedGuideParsed = {
  routeHint: string;
  sidebarPath: string;
  purpose: string;
  toneHint: string;
  usage: string[];
  checks: string[];
  avoid: string[];
  searchHints: string[];
};

type ChapterReadiness = {
  module_exists: boolean;
  route_exists: boolean;
  route_hints: string[];
  matched_page_routes: string[];
  matched_admin_pages: string[];
  matched_api_routes: string[];
  matched_component_files: string[];
  real_signals_count: number;
  source_files_count: number;
  chapter_text_length: number;
  curated_present: boolean;
  curated_only: boolean;
  code_support_level: CodeSupportLevel;
  maturity: ChapterMaturity;
  coverage_status: CoverageStatus;
  publish_mode: PublishMode;
  assistant_readiness: AssistantReadiness;
  retrieval_priority: RetrievalPriority;
  manual_visibility: ManualVisibility;
  reason: string[];
};

const FIXED_OUTLINE: OutlineChapter[] = [
  {
    id: "how-to-use-this-guide",
    title: "Come usare questa guida",
    focus: "Capire come leggere il manuale e in quale ordine usare il sistema nel locale",
    tags: ["manuale", "guida", "uso", "metodo", "operativo"],
    kind: "guide",
  },
  {
    id: "impostazioni-iniziali",
    title: "Impostazioni Iniziali del Ristorante",
    focus: "Impostare dati base, orari, aree, team, branding e configurazione iniziale",
    tags: ["impostazioni", "ristorante", "wizard", "orari", "configurazione"],
    kind: "workflow",
  },
  {
    id: "gestisci-aree",
    title: "Gestisci Aree",
    focus: "Creare, mantenere e organizzare aree del locale distinguendo aree cliente e aree interne",
    tags: ["aree", "sala", "configurazione", "locale", "operativo"],
    kind: "module",
  },
  {
    id: "staff",
    title: "Staff",
    focus: "Creare l’anagrafica del personale con reparto, figura e aree consentite",
    tags: ["staff", "persone", "reparti", "ruoli", "operativo"],
    kind: "module",
  },
  {
    id: "staff-hub",
    title: "Staff Hub",
    focus: "Leggere rapidamente la situazione della squadra e aprire i moduli del personale",
    tags: ["staff", "team", "hub", "coperture", "operativo"],
    kind: "module",
  },
  {
    id: "turni-presenze",
    title: "Turni & Presenze",
    focus: "Gestire turni, presenze e copertura del servizio reparto per reparto",
    tags: ["turni", "presenze", "staff", "copertura", "operativo"],
    kind: "module",
  },
  {
    id: "ordine-di-servizio",
    title: "Ordine di Servizio",
    focus: "Mandare istruzioni chiare ai reparti con tempi, aree, pax e note operative",
    tags: ["servizio", "reparti", "ordini", "note", "operativo"],
    kind: "module",
  },
  {
    id: "prenotazioni",
    title: "Prenotazioni",
    focus: "Gestire prenotazioni, calendario, oggi, nuova prenotazione e archivio",
    tags: ["prenotazioni", "calendario", "oggi", "clienti", "operativo"],
    kind: "module",
  },
  {
    id: "checkin-reception",
    title: "Check-in & Reception",
    focus: "Accoglienza, check-in, gestione arrivi e stato clienti in ingresso",
    tags: ["accoglienza", "check-in", "arrivi", "reception", "operativo"],
    kind: "module",
  },
  {
    id: "dashboard-today",
    title: "Dashboard Oggi",
    focus: "Avere una panoramica sintetica della giornata prima di entrare nel dettaglio operativo",
    tags: ["dashboard", "oggi", "giornata", "kpi", "operativo"],
    kind: "workflow",
  },
  {
    id: "gestione-tavoli",
    title: "Gestione Tavoli",
    focus: "Leggere stati tavoli, occupazione, arrivi, blocchi e controllo sala per area",
    tags: ["tavoli", "sala", "stati", "controllo", "operativo"],
    kind: "module",
  },
  {
    id: "assegnazione-tavoli",
    title: "Assegnazione Tavoli",
    focus: "Assegnare un tavolo a una prenotazione e mantenere pulita la lettura della sala",
    tags: ["assegnazione", "tavoli", "prenotazioni", "sala", "operativo"],
    kind: "workflow",
  },
  {
    id: "piantina-sala",
    title: "Piantina Sala",
    focus: "Usare la piantina per leggere la sala e intervenire rapidamente sui tavoli",
    tags: ["piantina", "sala", "tavoli", "live", "operativo"],
    kind: "module",
  },
  {
    id: "cockpit-control-center",
    title: "Centro di Controllo",
    focus: "Cabina live del servizio per leggere tavoli, aree, pressione della sala e note operative",
    tags: ["cockpit", "controllo", "live", "sala", "operativo"],
    kind: "module",
  },
  {
    id: "ai-director",
    title: "Direttore",
    focus: "Leggere segnalazioni operative, priorità e supporto decisionale durante la giornata",
    tags: ["direttore", "priorità", "decisioni", "segnalazioni", "operativo"],
    kind: "cross_module",
  },
  {
    id: "service-start-end",
    title: "Inizio Servizio e Fine Servizio",
    focus: "Aprire e chiudere il servizio in modo ordinato lasciando stato chiaro e memoria utile",
    tags: ["inizio-servizio", "fine-servizio", "turno", "controllo", "operativo"],
    kind: "workflow",
  },
  {
    id: "briefing-debrief",
    title: "Briefing & Debrief",
    focus: "Allineare la squadra prima del servizio e lasciare traccia utile alla fine",
    tags: ["briefing", "debrief", "servizio", "squadra", "operativo"],
    kind: "workflow",
  },
  {
    id: "events-and-quotes",
    title: "Eventi e Preventivi",
    focus: "Gestire richieste strutturate, preventivi, schede evento e collegamento ai reparti",
    tags: ["eventi", "preventivi", "menu", "scheda-evento", "operativo"],
    kind: "module",
  },
  {
    id: "reorders-and-purchase-sheet",
    title: "Riordino Reparti e Foglio Acquisti",
    focus: "Raccogliere mancanze dai reparti e consolidarle in modo ordinato",
    tags: ["riordino", "acquisti", "reparti", "foglio", "operativo"],
    kind: "module",
  },
  {
    id: "assistant-audio-docs",
    title: "Assistente AI, Audio AI e AI Docs",
    focus: "Usare l’AI come supporto pratico a procedure, contesto, briefing e memoria del locale",
    tags: ["assistente", "audio", "ai-docs", "procedure", "operativo"],
    kind: "cross_module",
  },
  {
    id: "haccp",
    title: "HACCP",
    focus: "Controllare stato verifiche, punti mancanti e attenzioni operative del blocco HACCP",
    tags: ["haccp", "controlli", "sicurezza", "checklist", "operativo"],
    kind: "module",
  },
  {
    id: "clienti",
    title: "Elenco Clienti",
    focus: "Gestire rubrica clienti, storico, contatti e memoria relazionale del locale",
    tags: ["clienti", "rubrica", "storico", "contatti", "operativo"],
    kind: "module",
  },
  {
    id: "pos",
    title: "POS / Cassa",
    focus: "Gestire conti, pagamenti e chiusura operativa del tavolo quando il flusso lo richiede",
    tags: ["cassa", "conti", "pagamenti", "ordine", "operativo"],
    kind: "module",
  },
  {
    id: "notifiche",
    title: "Notifiche",
    focus: "Gestire avvisi interni e comunicazioni operative verso reparti e responsabili",
    tags: ["notifiche", "avvisi", "team", "canali", "operativo"],
    kind: "cross_module",
  },
  {
    id: "analytics",
    title: "Analytics",
    focus: "Leggere riepiloghi, indicatori e andamento del locale in supporto alla direzione",
    tags: ["report", "riepiloghi", "analisi", "andamento", "operativo"],
    kind: "module",
  },
  {
    id: "go-live-daily-use",
    title: "Go-live e uso quotidiano",
    focus: "Partire bene con il locale e trasformare il sistema in metodo di lavoro quotidiano",
    tags: ["go-live", "uso-quotidiano", "routine", "metodo", "operativo"],
    kind: "guide",
  },
  {
    id: "giornata-operativa-del-ristoratore",
    title: "Giornata operativa del ristoratore",
    focus: "Leggere la giornata del locale come un flusso unico dall’apertura alla chiusura",
    tags: ["giornata", "ristoratore", "flusso", "apertura", "chiusura"],
    kind: "guide",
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
  const kind: ChapterKind = ch?.kind || "module";
  return { id, title, focus, tags: tags.length ? tags : ["manuale"], kind };
}

function safeBatchNumber(v: string | null, def: number, min: number, max: number) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

function normalizeRelPath(p: string) {
  return String(p || "").replace(/\\/g, "/");
}

function relPageFileToRoute(rel: string): string | null {
  const norm = normalizeRelPath(rel);
  const match = norm.match(/^app\/(.+)\/page\.(tsx|ts|jsx|js)$/i);
  if (!match) {
    if (/^app\/page\.(tsx|ts|jsx|js)$/i.test(norm)) return "/";
    return null;
  }
  const route = `/${match[1]}`.replace(/\/+/g, "/");
  return route === "/index" ? "/" : route.replace(/\/$/, "") || "/";
}

function buildExistingRouteSet(filesRel: string[]) {
  const out = new Set<string>();
  for (const rel of filesRel) {
    const route = relPageFileToRoute(rel);
    if (route) out.add(route);
  }
  return out;
}

function extractRoutesFromRouteHint(routeHint?: string): string[] {
  if (!routeHint) return [];
  const matches = String(routeHint).match(/\/[a-z0-9/[\]-]+/gi) || [];
  const clean = matches
    .map((r) => String(r).trim().replace(/\/+$/, ""))
    .filter(Boolean);
  return Array.from(new Set(clean));
}

function scoreCodeSupport(args: {
  chapterTextFull: string;
  sourceFiles: string[];
  matchedAdminPages: string[];
  matchedApiRoutes: string[];
  matchedComponentFiles: string[];
  routeExists: boolean;
}) {
  let score = 0;

  if (args.routeExists) score += 4;
  if (args.matchedAdminPages.length > 0) score += 2;
  if (args.matchedApiRoutes.length > 0) score += 1;
  if (args.matchedComponentFiles.length >= 2) score += 1;
  if (args.sourceFiles.length >= 3) score += 1;
  if (args.chapterTextFull.length >= 1800) score += 2;
  else if (args.chapterTextFull.length >= 700) score += 1;

  if (score >= 7) return { score, level: "strong" as CodeSupportLevel };
  if (score >= 4) return { score, level: "medium" as CodeSupportLevel };
  return { score, level: "weak" as CodeSupportLevel };
}

function parseCuratedGuideText(raw: string | undefined): CuratedGuideParsed {
  const lines = String(raw || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const headers = [
    "Route reale o attesa:",
    "Percorso sidebar:",
    "A cosa serve:",
    "Tono guida:",
    "Come si usa:",
    "Cosa controllare:",
    "Errori da evitare:",
    "Cosa non inventare / da evitare:",
    "Parole chiave operative:",
  ];

  const findValue = (prefix: string) => {
    const line = lines.find((l) => l.toLowerCase().startsWith(prefix.toLowerCase()));
    if (!line) return "";
    return line.slice(prefix.length).trim();
  };

  const takeItemsAfterAny = (labels: string[]) => {
    const idx = lines.findIndex((l) =>
      labels.some((label) => l.toLowerCase() === label.toLowerCase()),
    );
    if (idx < 0) return [] as string[];

    const out: string[] = [];
    for (let j = idx + 1; j < lines.length; j++) {
      const line = lines[j];
      if (
        headers.some((header) => line.toLowerCase() === header.toLowerCase()) ||
        /^(route reale o attesa:|percorso sidebar:|a cosa serve:|tono guida:)/i.test(line)
      ) {
        break;
      }
      if (line.startsWith("- ")) out.push(line.replace(/^- /, "").trim());
    }
    return out.filter(Boolean);
  };

  return {
    routeHint: findValue("Route reale o attesa:"),
    sidebarPath: findValue("Percorso sidebar:"),
    purpose: findValue("A cosa serve:"),
    toneHint: findValue("Tono guida:"),
    usage: takeItemsAfterAny(["Come si usa:"]),
    checks: takeItemsAfterAny(["Cosa controllare:"]),
    avoid: takeItemsAfterAny([
      "Errori da evitare:",
      "Cosa non inventare / da evitare:",
    ]),
    searchHints: takeItemsAfterAny(["Parole chiave operative:"]),
  };
}

function assessChapterReadiness(args: {
  chapter: OutlineChapter;
  sourceFiles: string[];
  chapterTextFull: string;
  curatedGuideText?: string;
  existingRoutes: Set<string>;
}): ChapterReadiness {
  const { chapter, sourceFiles, chapterTextFull, curatedGuideText, existingRoutes } = args;
  const kind = chapter.kind || "module";
  const curatedParsed = parseCuratedGuideText(curatedGuideText);
  const curatedPresent = !!String(curatedGuideText || "").trim();

  const normalizedFiles = sourceFiles.map(normalizeRelPath);

  const routeHints = extractRoutesFromRouteHint(curatedParsed.routeHint);
  const matchedPageRoutes = normalizedFiles
    .map(relPageFileToRoute)
    .filter((x): x is string => !!x);

  const matchedAdminPages = normalizedFiles.filter((p) => /^app\/admin\/.+\/page\.(tsx|ts|jsx|js)$/i.test(p));
  const matchedApiRoutes = normalizedFiles.filter((p) => /^app\/api\/.+\/route\.(ts|js)$/i.test(p));
  const matchedComponentFiles = normalizedFiles.filter((p) => /^components\/|^app\/admin\/.+_components\//i.test(p));

  const routeExists =
    routeHints.length > 0 &&
    routeHints.some((route) => existingRoutes.has(route));

  const { score: realSignalsCount, level } = scoreCodeSupport({
    chapterTextFull,
    sourceFiles: normalizedFiles,
    matchedAdminPages,
    matchedApiRoutes,
    matchedComponentFiles,
    routeExists,
  });

  const moduleExists = normalizedFiles.length > 0 || routeExists;
  const curatedOnly = curatedPresent && level === "weak" && chapterTextFull.trim().length < 450;

  let maturity: ChapterMaturity = "missing";
  if (level === "strong" && (routeExists || matchedAdminPages.length > 0)) {
    maturity = "strong";
  } else if (level === "medium" || (routeExists && normalizedFiles.length > 0)) {
    maturity = "partial";
  } else if (moduleExists || curatedPresent) {
    maturity = "weak";
  }

  let publishMode: PublishMode;
  if (kind === "guide") {
    publishMode = curatedPresent ? "full" : moduleExists ? "guarded" : "skip";
  } else if (kind === "cross_module") {
    if (maturity === "strong") publishMode = "full";
    else if (maturity === "partial" || (curatedPresent && moduleExists)) publishMode = "guarded";
    else publishMode = "skip";
  } else {
    if (maturity === "strong") publishMode = "full";
    else if (maturity === "partial" || (routeExists && curatedPresent)) publishMode = "guarded";
    else publishMode = "skip";
  }

  const coverageStatus: CoverageStatus =
    maturity === "strong" ? "full" : maturity === "missing" ? "missing" : "partial";

  const assistantReadiness: AssistantReadiness =
    publishMode === "full" && (kind === "module" || kind === "workflow")
      ? "high"
      : publishMode === "skip"
        ? "low"
        : "medium";

  const retrievalPriority: RetrievalPriority =
    kind === "guide"
      ? "low"
      : publishMode === "full" && (kind === "module" || kind === "workflow")
        ? "high"
        : publishMode === "guarded"
          ? "normal"
          : "low";

  const manualVisibility: ManualVisibility =
    publishMode === "full"
      ? "public"
      : publishMode === "guarded"
        ? "guarded"
        : "internal";

  const reason: string[] = [];

  if (routeHints.length === 0) {
    reason.push("route-hint-non-esplicito");
  }
  if (routeHints.length > 0 && !routeExists) {
    reason.push("route-hint-non-verificata");
  }
  if (matchedAdminPages.length === 0 && kind === "module") {
    reason.push("admin-page-non-trovata-tra-i-file-selezionati");
  }
  if (level === "weak") {
    reason.push("supporto-codice-debole");
  }
  if (curatedOnly) {
    reason.push("capitolo-basato-quasi-solo-su-guida-curata");
  }
  if (publishMode === "guarded") {
    reason.push("pubblicazione-guardata");
  }
  if (publishMode === "skip") {
    reason.push("capitolo-non-pronto-per-pubblicazione");
  }

  return {
    module_exists: moduleExists,
    route_exists: routeExists,
    route_hints: routeHints,
    matched_page_routes: matchedPageRoutes,
    matched_admin_pages: matchedAdminPages,
    matched_api_routes: matchedApiRoutes,
    matched_component_files: matchedComponentFiles,
    real_signals_count: realSignalsCount,
    source_files_count: normalizedFiles.length,
    chapter_text_length: chapterTextFull.length,
    curated_present: curatedPresent,
    curated_only: curatedOnly,
    code_support_level: level,
    maturity,
    coverage_status: coverageStatus,
    publish_mode: publishMode,
    assistant_readiness: assistantReadiness,
    retrieval_priority: retrievalPriority,
    manual_visibility: manualVisibility,
    reason,
  };
}

function buildReadinessGuardText(readiness: ChapterReadiness) {
  if (readiness.publish_mode === "full") return "";

  if (readiness.publish_mode === "guarded") {
    return `
STATO CAPITOLO:
- Questo capitolo NON è ancora da trattare come copertura completa.
- Scrivi un testo prudente e veritiero.
- Se una parte non è chiaramente confermata, usa formule come:
  - "Funzione in consolidamento"
  - "Funzione da verificare in pagina"
  - "Alcune parti possono essere ancora in preparazione"
- Non trasformare materiale parziale in descrizione definitiva.
`.trim();
  }

  return `
STATO CAPITOLO:
- Questo capitolo NON è pronto per la pubblicazione.
- Non produrre testo definitivo.
`.trim();
}

function buildChapterPrompt(
  ch: OutlineChapter,
  chapterText: string,
  curatedGuideText: string | undefined,
  readiness: ChapterReadiness,
) {
  const curatedParsed = parseCuratedGuideText(curatedGuideText);

  const curatedBlock = curatedGuideText?.trim()
    ? `MATERIALE EDITORIALE CURATO (PRIORITÀ ALTA):
${curatedGuideText.trim()}`
    : "";

  const codeBlock = chapterText.trim()
    ? `MATERIALE TECNICO DAL CODICE (SUPPORTO, NON VERITÀ ASSOLUTA):
${chapterText.trim()}`
    : "";

  const readinessBlock = buildReadinessGuardText(readiness);

  const curatedHintsBlock =
    curatedParsed.toneHint || curatedParsed.searchHints.length
      ? `
INDICAZIONI EDITORIALI CURATE:
${curatedParsed.toneHint ? `- Tono guida: ${curatedParsed.toneHint}` : ""}
${
  curatedParsed.searchHints.length
    ? `- Parole chiave operative: ${curatedParsed.searchHints.join(", ")}`
    : ""
}
`.trim()
      : "";

  return `
Scrivi il capitolo del manuale operativo.

CAPITOLO: ${ch.title}
FOCUS: ${ch.focus}
TAGS: ${ch.tags.join(", ")}
KIND: ${ch.kind || "module"}
MATURITY: ${readiness.maturity}
PUBLISH_MODE: ${readiness.publish_mode}
CODE_SUPPORT_LEVEL: ${readiness.code_support_level}
ROUTE_EXISTS: ${readiness.route_exists ? "yes" : "no"}

Regole fondamentali:
- Scrivi in ITALIANO, con linguaggio pratico da ristoratore.
- Dai PRIORITÀ al materiale editoriale curato, se presente.
- Usa il materiale tecnico del codice solo per confermare o arricchire ciò che è già plausibile.
- Se il materiale curato contiene un tono guida o parole chiave operative, rispettali.
- NON inventare pulsanti, menu, automazioni, stati o azioni che non emergono chiaramente dal materiale.
- Se una funzione non è certa, scrivi "Funzione da verificare in pagina" oppure "Funzione in preparazione".
- NON trasformare una console realtime in una semplice piantina statica.
- NON usare gergo tecnico di sviluppo o infrastruttura.
- Se c'è un percorso sidebar affidabile, usalo.
- Se il materiale mostra una pagina operativa reale, descrivi quello che l'operatore fa davvero.

${readinessBlock}

${curatedHintsBlock}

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
// Hash helpers
// -----------------------------
function sha256(text: string) {
  return crypto.createHash("sha256").update(text || "", "utf8").digest("hex");
}

function normalizeForHash(text: string) {
  return String(text || "").replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").trim();
}

function buildManualFromCuratedGuide(
  chapter: OutlineChapter,
  curatedText: string,
  readiness: ChapterReadiness,
): string {
  const parsed = parseCuratedGuideText(curatedText);
  const hasUsefulCurated =
    !!parsed.routeHint ||
    !!parsed.sidebarPath ||
    !!parsed.purpose ||
    parsed.usage.length > 0 ||
    parsed.checks.length > 0 ||
    parsed.avoid.length > 0;

  if (!hasUsefulCurated) return "";

  const out: string[] = [];
  out.push(`# ${chapter.title}`);

  if (readiness.publish_mode === "guarded") {
    out.push(
      "> Nota: questo capitolo è pubblicato in modalità prudente. Alcune funzioni possono essere ancora in consolidamento o da verificare in pagina.",
    );
  }

  out.push("## A cosa serve");
  out.push(
    parsed.purpose ||
      "Questa sezione del manuale spiega in modo pratico a cosa serve questa schermata e quando usarla nel lavoro del locale.",
  );

  out.push("## Dove la trovi");
  if (parsed.sidebarPath) {
    out.push(`La trovi nel percorso sidebar: ${parsed.sidebarPath}.`);
  } else if (parsed.routeHint) {
    out.push(`Riferimento della sezione: ${parsed.routeHint}.`);
  } else {
    out.push("Percorso da verificare nella sidebar del sistema.");
  }

  out.push("## Come si usa");
  if (parsed.usage.length) {
    parsed.usage.forEach((item, idxUsage) => out.push(`${idxUsage + 1}. ${item}`));
  } else {
    out.push("1. Apri la schermata corrispondente dalla sidebar.");
    out.push("2. Controlla i dati principali prima di intervenire.");
    out.push("3. Usa solo le azioni realmente presenti in pagina.");
  }

  out.push("## Cosa controllare");
  if (parsed.checks.length) {
    parsed.checks.forEach((item) => out.push(`- ${item}`));
  } else {
    out.push("- Controlla che i dati mostrati siano coerenti con il lavoro reale del locale.");
    out.push("- Verifica sempre prima di confermare o salvare.");
  }

  out.push("## Errori da evitare");
  if (parsed.avoid.length) {
    parsed.avoid.forEach((item) => out.push(`- ${item}`));
  } else {
    out.push("- Non usare questa schermata senza controllare il contesto della giornata.");
    out.push("- Non dare per certe funzioni che in pagina non sono chiaramente visibili.");
  }

  return out.join("\n\n").trim();
}

// -----------------------------
// DB helpers: versione attiva / ultima versione per section
// -----------------------------
async function getActiveDocRow(sb: any, restaurantId: string, section: string) {
  const { data, error } = await sb
    .from("ai_docs")
    .select("id, version, content_hash, is_active, updated_at, created_at, meta")
    .eq("restaurant_id", restaurantId)
    .eq("section", section)
    .eq("is_active", true)
    .order("version", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(1);

  if (error) throw error;
  return (data?.[0] as any) || null;
}

async function getLatestDocRowForSection(sb: any, restaurantId: string, section: string) {
  const { data, error } = await sb
    .from("ai_docs")
    .select("id, version, content_hash, is_active, updated_at, created_at, meta")
    .eq("restaurant_id", restaurantId)
    .eq("section", section)
    .order("version", { ascending: false })
    .order("updated_at", { ascending: false })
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

async function activateDocById(sb: any, docId: number | string) {
  const { error } = await sb
    .from("ai_docs")
    .update({ is_active: true })
    .eq("id", docId);

  if (error) throw error;
}

async function listLatestAutoDocsForRestaurant(sb: any, restaurantId: string) {
  const { data, error } = await sb
    .from("ai_docs")
    .select("id, section, version, updated_at, created_at, is_active, meta")
    .eq("restaurant_id", restaurantId)
    .like("section", "AUTO:%")
    .order("section", { ascending: true })
    .order("version", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

async function reconcileLatestActiveAutoDocsForRestaurant(
  sb: any,
  restaurantId: string,
) {
  const rows = await listLatestAutoDocsForRestaurant(sb, restaurantId);

  const latestBySection = new Map<string, any>();
  for (const row of rows) {
    const section = String(row?.section || "").trim();
    if (!section) continue;
    if (!latestBySection.has(section)) {
      latestBySection.set(section, row);
    }
  }

  let reactivatedCount = 0;

  for (const [, latest] of latestBySection.entries()) {
    await sb
      .from("ai_docs")
      .update({ is_active: false })
      .eq("restaurant_id", restaurantId)
      .eq("section", latest.section)
      .eq("is_active", true);

    await sb
      .from("ai_docs")
      .update({ is_active: true })
      .eq("id", latest.id);

    reactivatedCount += 1;
  }

  return {
    scannedRows: rows.length,
    sectionCount: latestBySection.size,
    reactivatedCount,
  };
}

async function getLatestAutoDocsMetaByChapterId(sb: any, restaurantId: string) {
  const rows = await listLatestAutoDocsForRestaurant(sb, restaurantId);
  const out = new Map<string, any>();

  for (const row of rows) {
    const meta = row?.meta && typeof row.meta === "object" ? row.meta : null;
    const chapterId = String(meta?.chapter_id || "").trim();
    if (!chapterId) continue;
    if (!out.has(chapterId)) {
      out.set(chapterId, row);
    }
  }

  return out;
}

function latestDocIsErrorLike(row: any): boolean {
  if (!row) return false;
  const meta = row?.meta && typeof row.meta === "object" ? row.meta : null;
  const status = String(meta?.status || "").trim().toLowerCase();
  const errorHint = String(meta?.error_hint || "").trim().toLowerCase();

  if (status === "error") return true;
  if (errorHint) return true;

  return false;
}

async function persistErrorChapterDoc(args: {
  sb: any;
  restaurantId: string;
  chapter: OutlineChapter;
  chapterOrder: number;
  sourceFiles: string[];
  readiness: ChapterReadiness;
  errorHint: string;
}) {
  const { sb, restaurantId, chapter, chapterOrder, sourceFiles, readiness, errorHint } = args;

  const sectionKey = `AUTO:${chapter.id}`;
  const latestPrev = await getLatestDocRowForSection(sb, restaurantId, sectionKey);
  const prevVersion = Number(latestPrev?.version || 0);
  const nextVersion = prevVersion > 0 ? prevVersion + 1 : 1;

  const placeholderContent = [
    `# ${chapter.title}`,
    "",
    "## Stato del capitolo",
    "Questa sezione del manuale non è ancora stata completata.",
    "",
    "## Cosa fare adesso",
    "Usa il pulsante di aggiornamento oppure riprova la generazione della sezione.",
  ].join("\n");

  const normalized = normalizeForHash(`${placeholderContent}\n${errorHint}`);
  const contentHash = sha256(normalized);

  await deactivateActiveForSection(sb, restaurantId, sectionKey);

  const meta = {
    chapter_id: chapter.id,
    chapter_title: chapter.title,
    chapter_order: chapterOrder,
    display_title: chapter.title,
    status: "error",
    error_hint: errorHint,
    source_files: sourceFiles,
    section_key: sectionKey,
    generator: "docs-sync-v6",
    generated_at: new Date().toISOString(),
    chapter_kind: chapter.kind || "module",
    coverage_status: readiness.coverage_status,
    module_maturity: readiness.maturity,
    assistant_readiness: readiness.assistant_readiness,
    retrieval_priority: readiness.retrieval_priority,
    manual_visibility: "guarded",
    route_verified: readiness.route_exists,
    route_hints: readiness.route_hints,
    matched_page_routes: readiness.matched_page_routes,
    matched_admin_pages: readiness.matched_admin_pages,
    matched_api_routes: readiness.matched_api_routes,
    matched_component_files: readiness.matched_component_files,
    real_signals_count: readiness.real_signals_count,
    publish_mode: "guarded",
    curated_only: readiness.curated_only,
    curated_present: readiness.curated_present,
    code_support_level: readiness.code_support_level,
    readiness_reason: Array.from(new Set([...(readiness.reason || []), `errore:${errorHint}`])),
  };

  const row = {
    title: chapter.title,
    section: sectionKey,
    content: placeholderContent,
    tags: Array.from(new Set([...(cleanTags(chapter.tags) || []), "da-riprovare"])).slice(0, 12),
    meta,
    restaurant_id: restaurantId,
    is_active: true,
    version: nextVersion,
    content_hash: contentHash,
  };

  const insRes = await sb.from("ai_docs").insert([row]);
  if (insRes.error) throw insRes.error;
}

// -----------------------------
// POST: rigenera documentazione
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

    const body = (await req.json().catch(() => ({}))) as DocsSyncBody;
    const mode: DocsSyncMode = body?.mode === "regen_errors" ? "regen_errors" : "regen_all";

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

    const reconcileInfo = await reconcileLatestActiveAutoDocsForRestaurant(
      sb,
      restaurantId,
    );

    if (!SKIP_COOLDOWN_FOR_DOCS_SYNC_BATCH) {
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
    }

    const rootDir = process.cwd();

    const filesAbs = collectFiles(rootDir);
    if (!filesAbs.length) {
      return NextResponse.json(
        { ok: false, error: "Nessun contenuto trovato per creare il manuale." },
        { status: 200 },
      );
    }

    const filesRel = filesAbs.map((p) => normalizeRelPath(path.relative(rootDir, p)));
    const existingRoutes = buildExistingRouteSet(filesRel);

    const allChapters: OutlineChapter[] = FIXED_OUTLINE.map(ensureChapterDefaults);

    let chaptersBase = allChapters;

    if (mode === "regen_errors") {
      const latestMetaByChapterId = await getLatestAutoDocsMetaByChapterId(sb, restaurantId);
      chaptersBase = allChapters.filter((ch) => latestDocIsErrorLike(latestMetaByChapterId.get(ch.id)));

      if (!chaptersBase.length) {
        return NextResponse.json(
          {
            ok: true,
            message: "Non ci sono sezioni in errore da riprovare in questo momento.",
            mode,
            restaurantId,
            restaurantIdSource: ridInfo.source,
            files_scanned: filesRel.length,
            chapters_total: 0,
            all_chapters_total: allChapters.length,
            batch_offset: 0,
            batch_limit: 0,
            batch_count: 0,
            batch_done: true,
            next_offset: null,
            inserted: 0,
            updated: 0,
            reactivated: 0,
            unchanged: 0,
            skipped: 0,
            section_format: "AUTO:<chapter_id>",
            reconcile_auto_docs: reconcileInfo,
            details: [],
          },
          { status: 200 },
        );
      }
    }

    const { searchParams } = new URL(req.url);
    const chapterOffset = safeBatchNumber(
      searchParams.get("offset"),
      0,
      0,
      Math.max(0, chaptersBase.length),
    );
    const chapterLimit = safeBatchNumber(searchParams.get("limit"), 8, 1, 27);

    const finalChapters: OutlineChapter[] = chaptersBase.slice(
      chapterOffset,
      Math.min(chaptersBase.length, chapterOffset + chapterLimit),
    );

    if (finalChapters.length === 0) {
      return NextResponse.json(
        {
          ok: true,
          message: "Nessun capitolo da generare in questo batch.",
          mode,
          restaurantId,
          restaurantIdSource: ridInfo.source,
          files_scanned: filesRel.length,
          chapters_total: 0,
          all_chapters_total: allChapters.length,
          candidate_chapters_total: chaptersBase.length,
          batch_offset: chapterOffset,
          batch_limit: chapterLimit,
          batch_count: 0,
          batch_done: true,
          next_offset: null,
          inserted: 0,
          updated: 0,
          reactivated: 0,
          unchanged: 0,
          skipped: 0,
          section_format: "AUTO:<chapter_id>",
          reconcile_auto_docs: reconcileInfo,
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
      status: "ok" | "error" | "skipped";
      error_hint?: string;
      readiness: ChapterReadiness;
    }> = [];

    for (let i = 0; i < finalChapters.length; i++) {
      const ch = finalChapters[i];

      console.log("[docs-sync] chapter:start", {
        chapter_id: ch.id,
        chapter_title: ch.title,
        batch_offset: chapterOffset,
        batch_limit: chapterLimit,
        mode,
      });

      const pickedFiles = pickFilesForChapter(filesRel, ch.id);
      const chapterTextFull = buildChapterText(rootDir, pickedFiles);

      const chapterChunks = chunkText(chapterTextFull, CHUNK_SIZE).slice(0, MAX_CHUNKS);
      const chapterText = chapterChunks.join("\n\n");
      const curatedGuideText = buildCuratedGuideText(ch.id);

      const readiness = assessChapterReadiness({
        chapter: ch,
        sourceFiles: pickedFiles,
        chapterTextFull,
        curatedGuideText,
        existingRoutes,
      });

      if (readiness.publish_mode === "skip") {
        console.log("[docs-sync] chapter:skip", {
          chapter_id: ch.id,
          chapter_title: ch.title,
          reason: readiness.reason,
          maturity: readiness.maturity,
          code_support_level: readiness.code_support_level,
        });

        generated.push({
          chapter: ch,
          content: "",
          tags: cleanTags(ch.tags).slice(0, 12),
          source_files: pickedFiles.slice(0, 120),
          status: "skipped",
          error_hint: "chapter-not-ready",
          readiness,
        });
        continue;
      }

      const res = await groqChatWithRetry(groq, [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: buildChapterPrompt(ch, chapterText, curatedGuideText, readiness),
        },
      ]);

      if (!res.ok) {
        const rateLimited = isRateLimitError((res as any).error);
        const fallbackCurated = buildManualFromCuratedGuide(ch, curatedGuideText, readiness);

        console.error("[docs-sync] chapter:error", {
          chapter_id: ch.id,
          chapter_title: ch.title,
          error_hint: rateLimited ? "rate-limit" : "temporaneo",
          source_files_count: pickedFiles.length,
          used_curated_fallback: !!fallbackCurated,
          publish_mode: readiness.publish_mode,
          maturity: readiness.maturity,
        });

        if (fallbackCurated) {
          generated.push({
            chapter: ch,
            content: fallbackCurated,
            tags: cleanTags(ch.tags).slice(0, 12),
            source_files: pickedFiles.slice(0, 120),
            status: "ok",
            readiness,
          });
          continue;
        }

        generated.push({
          chapter: ch,
          content: "",
          tags: Array.from(new Set([...ch.tags, "da-riprovare"])).slice(0, 12),
          source_files: pickedFiles.slice(0, 120),
          status: "error",
          error_hint: rateLimited ? "rate-limit" : "temporaneo",
          readiness,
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
          publish_mode: readiness.publish_mode,
          maturity: readiness.maturity,
        });

        generated.push({
          chapter: ch,
          content: "",
          tags: Array.from(new Set([...ch.tags, "da-riprovare"])).slice(0, 12),
          source_files: pickedFiles.slice(0, 120),
          status: "error",
          error_hint: "rate-limit",
          readiness,
        });
        continue;
      }

      if (!cleaned || cleaned.length < 200) {
        const fallbackCurated = buildManualFromCuratedGuide(ch, curatedGuideText, readiness);

        if (fallbackCurated) {
          generated.push({
            chapter: ch,
            content: fallbackCurated,
            tags: cleanTags(ch.tags).slice(0, 12),
            source_files: pickedFiles.slice(0, 120),
            status: "ok",
            readiness,
          });
          continue;
        }

        console.error("[docs-sync] chapter:error", {
          chapter_id: ch.id,
          chapter_title: ch.title,
          error_hint: "contenuto-mancante",
          source_files_count: pickedFiles.length,
          content_length: cleaned.length,
          publish_mode: readiness.publish_mode,
          maturity: readiness.maturity,
        });

        generated.push({
          chapter: ch,
          content: "",
          tags: Array.from(new Set([...ch.tags, "da-riprovare"])).slice(0, 12),
          source_files: pickedFiles.slice(0, 120),
          status: "error",
          error_hint: "contenuto-mancante",
          readiness,
        });
        continue;
      }

      const finalContent =
        readiness.publish_mode === "guarded"
          ? `> Nota: questo capitolo è pubblicato in modalità prudente. Alcune funzioni possono essere ancora in consolidamento o da verificare in pagina.\n\n${cleaned}`
          : cleaned;

      generated.push({
        chapter: ch,
        content: finalContent,
        tags: cleanTags(ch.tags).slice(0, 12),
        source_files: pickedFiles.slice(0, 120),
        status: "ok",
        readiness,
      });
    }

    const hasOkItems = generated.some((g) => g.status === "ok");

    let inserted = 0;
    let updated = 0;
    let skipped = 0;
    let unchanged = 0;
    let reactivated = 0;

    const chapterResults: Array<{
      section: string;
      status: "inserted" | "updated" | "skipped" | "unchanged" | "reactivated" | "error";
      version?: number;
      reason?: string;
      publish_mode?: PublishMode;
      maturity?: ChapterMaturity;
      coverage_status?: CoverageStatus;
      assistant_readiness?: AssistantReadiness;
    }> = [];

    for (let idx = 0; idx < generated.length; idx++) {
      const g = generated[idx];
      const sectionKey = `AUTO:${g.chapter.id}`;
      const chapterOrder = chapterOffset + idx + 1;

      if (g.status === "skipped") {
        skipped++;
        chapterResults.push({
          section: sectionKey,
          status: "skipped",
          reason: g.readiness.reason.join(", "),
          publish_mode: g.readiness.publish_mode,
          maturity: g.readiness.maturity,
          coverage_status: g.readiness.coverage_status,
          assistant_readiness: g.readiness.assistant_readiness,
        });
        continue;
      }

      if (g.status !== "ok") {
        await persistErrorChapterDoc({
          sb,
          restaurantId,
          chapter: g.chapter,
          chapterOrder,
          sourceFiles: g.source_files,
          readiness: g.readiness,
          errorHint: g.error_hint || "generazione-fallita",
        });

        skipped++;
        chapterResults.push({
          section: sectionKey,
          status: "error",
          reason: g.error_hint || "generazione-fallita",
          publish_mode: "guarded",
          maturity: g.readiness.maturity,
          coverage_status: g.readiness.coverage_status,
          assistant_readiness: g.readiness.assistant_readiness,
        });
        continue;
      }

      const normalized = normalizeForHash(g.content);
      const contentHash = sha256(normalized);

      const activePrev = await getActiveDocRow(sb, restaurantId, sectionKey);
      const latestPrev = await getLatestDocRowForSection(sb, restaurantId, sectionKey);
      const basisPrev = latestPrev || activePrev;

      if (basisPrev?.content_hash && String(basisPrev.content_hash) === contentHash) {
        if (!basisPrev.is_active) {
          await deactivateActiveForSection(sb, restaurantId, sectionKey);
          await activateDocById(sb, basisPrev.id);
          reactivated++;

          chapterResults.push({
            section: sectionKey,
            status: "reactivated",
            version: Number(basisPrev.version || 1),
            publish_mode: g.readiness.publish_mode,
            maturity: g.readiness.maturity,
            coverage_status: g.readiness.coverage_status,
            assistant_readiness: g.readiness.assistant_readiness,
          });
        } else {
          unchanged++;
          chapterResults.push({
            section: sectionKey,
            status: "unchanged",
            version: Number(basisPrev.version || 1),
            publish_mode: g.readiness.publish_mode,
            maturity: g.readiness.maturity,
            coverage_status: g.readiness.coverage_status,
            assistant_readiness: g.readiness.assistant_readiness,
          });
        }
        continue;
      }

      const prevVersion = Number(basisPrev?.version || 0);
      const nextVersion = prevVersion > 0 ? prevVersion + 1 : 1;

      await deactivateActiveForSection(sb, restaurantId, sectionKey);

      const meta = {
        chapter_id: g.chapter.id,
        chapter_title: g.chapter.title,
        chapter_order: chapterOrder,
        display_title: g.chapter.title,
        status: g.readiness.publish_mode === "guarded" ? "partial" : "ok",
        error_hint: null,
        source_files: g.source_files,
        section_key: sectionKey,
        generator: "docs-sync-v6",
        generated_at: new Date().toISOString(),
        chapter_kind: g.chapter.kind || "module",
        coverage_status: g.readiness.coverage_status,
        module_maturity: g.readiness.maturity,
        assistant_readiness: g.readiness.assistant_readiness,
        retrieval_priority: g.readiness.retrieval_priority,
        manual_visibility: g.readiness.manual_visibility,
        route_verified: g.readiness.route_exists,
        route_hints: g.readiness.route_hints,
        matched_page_routes: g.readiness.matched_page_routes,
        matched_admin_pages: g.readiness.matched_admin_pages,
        matched_api_routes: g.readiness.matched_api_routes,
        matched_component_files: g.readiness.matched_component_files,
        real_signals_count: g.readiness.real_signals_count,
        publish_mode: g.readiness.publish_mode,
        curated_only: g.readiness.curated_only,
        curated_present: g.readiness.curated_present,
        code_support_level: g.readiness.code_support_level,
        readiness_reason: g.readiness.reason,
      };

      const row = {
        title: g.chapter.title,
        section: sectionKey,
        content: g.content,
        tags: g.tags,
        meta,
        restaurant_id: restaurantId,
        is_active: true,
        version: nextVersion,
        content_hash: contentHash,
      };

      const insRes = await sb.from("ai_docs").insert([row]);
      if (insRes.error) {
        console.error("Errore inserimento ai_docs:", insRes.error);
        throw insRes.error;
      }

      inserted++;
      if (basisPrev?.id) updated++;

      chapterResults.push({
        section: sectionKey,
        status: basisPrev?.id ? "updated" : "inserted",
        version: nextVersion,
        publish_mode: g.readiness.publish_mode,
        maturity: g.readiness.maturity,
        coverage_status: g.readiness.coverage_status,
        assistant_readiness: g.readiness.assistant_readiness,
      });
    }

    const nextOffset =
      chapterOffset + finalChapters.length >= chaptersBase.length
        ? null
        : chapterOffset + finalChapters.length;

    if (!hasOkItems) {
      return NextResponse.json(
        {
          ok: false,
          error: "In questo momento non è possibile completare l’aggiornamento del manuale. Le sezioni non riuscite sono state segnate per un nuovo tentativo.",
          mode,
          restaurantId,
          restaurantIdSource: ridInfo.source,
          all_chapters_total: allChapters.length,
          candidate_chapters_total: chaptersBase.length,
          batch_offset: chapterOffset,
          batch_limit: chapterLimit,
          batch_count: finalChapters.length,
          batch_done: false,
          next_offset: nextOffset,
          reconcile_auto_docs: reconcileInfo,
          debug_details: generated.map((g) => ({
            chapter_id: g.chapter.id,
            chapter_title: g.chapter.title,
            status: g.status,
            error_hint: g.error_hint || null,
            source_files_count: g.source_files.length,
            content_length: g.content.length,
            publish_mode: g.readiness.publish_mode,
            maturity: g.readiness.maturity,
            coverage_status: g.readiness.coverage_status,
            assistant_readiness: g.readiness.assistant_readiness,
          })),
        },
        { status: 200 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message: "Manuale aggiornato (versioning attivo + readiness guard).",
        mode,
        restaurantId,
        restaurantIdSource: ridInfo.source,
        files_scanned: filesRel.length,
        chapters_total: finalChapters.length,
        all_chapters_total: allChapters.length,
        candidate_chapters_total: chaptersBase.length,
        batch_offset: chapterOffset,
        batch_limit: chapterLimit,
        batch_count: finalChapters.length,
        batch_done: nextOffset === null,
        next_offset: nextOffset,
        inserted,
        updated,
        reactivated,
        unchanged,
        skipped,
        section_format: "AUTO:<chapter_id>",
        reconcile_auto_docs: reconcileInfo,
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
    mode: "versioning+active+hash+batched+readiness",
    guardrails: {
      manual_header: `${MANUAL_HEADER_NAME}: ${MANUAL_HEADER_VALUE}`,
      secret_header: SECRET_HEADER_NAME,
      secret_env: SECRET_ENV_NAME,
      cooldown_ms: process.env.NODE_ENV === "production" ? COOLDOWN_MS_PROD : COOLDOWN_MS_DEV,
    },
  });
}