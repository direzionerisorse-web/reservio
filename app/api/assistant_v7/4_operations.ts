// app/api/assistant_v7/4_operations.ts
// Layer operativo per WePax AI ULTRA OPERATOR v7
// - chiama il cervello Groq
// - crea/modifica prenotazioni reali
// - registra messaggi WhatsApp di conferma + genera QR (centralizzato)
// - genera report "situazione oggi" con dati reali (prenotazioni + tavoli)

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { runReservationPostInsert } from "@/lib/reservations/post-insert.server";
import { v4 as uuidv4 } from "uuid";

import {
  AssistantReply,
  ReservationDraft,
  buildReply,
  getActiveFlow,
  notificationManager,
} from "./1_core";

import { ParsedIntent } from "./2_nlp_and_parsing";

import {
  GroqBrainResult,
  processUserMessageWithGroqBrain,
} from "./3_groq_and_rag";

// ============================================================
// TIPI DI I/O DEL LAYER OPERATIVO
// ============================================================

export type AssistantUiContext = {
  pathname: string;
  pageKey: string;
  moduleKey: string;
  source: "widget" | "docs" | "sidebar" | "cockpit" | "unknown";
  inputMode: "text" | "voice";
  doc?: {
    id?: string | number;
    title?: string | null;
    section?: string | null;
    tags?: string[] | null;
    excerpt?: string | null;
  };
};

export interface OperatorExecutionOptions {
  autoCreateReservations?: boolean;
  autoSendWhatsApp?: boolean;
  restaurantId?: string | null;
  sessionId?: string | null;
  uiContext?: AssistantUiContext | null;
}

export interface OperatorOperationsMeta {
  createdReservationId?: string;
  whatsappMessageId?: string | null;
  errors: string[];
  reservationMissingFields?: string[];
}

export interface OperatorExecutionResult {
  reply: AssistantReply;
  brain: GroqBrainResult;
  operations: OperatorOperationsMeta;
}

// ============================================================
// UTIL DATE (LOCALE, NO UTC)
// ============================================================

function getLocalISODate(d: Date = new Date()): string {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10); // YYYY-MM-DD in locale
}

function getLocalHHMM(d: Date = new Date()): string {
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

// ============================================================
// UTIL DB (SERVER-ONLY): SOLO supabaseAdmin
// ============================================================

function getDbClientOrThrow(): any {
  const sb = supabaseAdmin();
  if (!sb) throw new Error("Missing SUPABASE env (supabaseAdmin unavailable)");
  return sb;
}

function getDbClientOrNull(): any | null {
  try {
    return getDbClientOrThrow();
  } catch {
    return null;
  }
}

function normPhone(v: any) {
  return String(v || "")
    .trim()
    .replace(/\s+/g, "");
}

function normalizeUserMessageForOps(v: string) {
  return String(v || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 4000);
}

// ============================================================
// TIPI SUPPORTO: REPORT "SITUAZIONE OGGI"
// ============================================================

interface TodayAreaStats {
  name: string;
  totalTables: number;
  occupiedTables: number;
  freeTables: number;
  loadPercent: number;
  paxToday: number;
  reservationsToday: number;
}

interface TodaySlotStatus {
  time: string;
  pax: number;
  reservations: number;
  capacity: number;
  loadPercent: number;
}

interface TodayStatusData {
  date: string;
  dateItalian: string;
  now: string;
  totalPax: number;
  totalReservations: number;
  areas: TodayAreaStats[];
  slots: TodaySlotStatus[];
  specialNotes: string[];
}

// ============================================================
// VALIDAZIONE DRAFT PRENOTAZIONE
// ============================================================

interface DraftValidationResult {
  missing: string[];
  totalPax: number;
}

function validateReservationDraft(
  draft: ReservationDraft,
): DraftValidationResult {
  const missing: string[] = [];

  const totalPax =
    draft.pax ?? ((draft.adults ?? 0) + (draft.children ?? 0) || 1);

  if (!draft.date) missing.push("data");
  if (!draft.time) missing.push("ora");
  if (!totalPax || totalPax <= 0) missing.push("pax");
  if (!draft.name) missing.push("nome");
  if (!draft.phone) missing.push("telefono");

  return { missing, totalPax };
}

function normalizeUiPath(v?: string | null) {
  return String(v || "").trim().toLowerCase();
}

function isReservationModuleContext(uiContext?: AssistantUiContext | null) {
  const pageKey = normalizeUiPath(uiContext?.pageKey);
  const moduleKey = normalizeUiPath(uiContext?.moduleKey);
  const pathname = normalizeUiPath(uiContext?.pathname);

  return (
    pageKey === "reservations" ||
    pageKey === "prenotazioni" ||
    pageKey === "reservation_form" ||
    moduleKey === "reservations" ||
    moduleKey === "prenotazioni" ||
    moduleKey === "reservation_form" ||
    pathname.includes("/admin/reservations") ||
    pathname.includes("/admin/prenotazioni") ||
    pathname.includes("/admin/calendar") ||
    pathname.includes("/admin/checkin")
  );
}

function isBlockedReservationContext(uiContext?: AssistantUiContext | null) {
  const pageKey = normalizeUiPath(uiContext?.pageKey);
  const moduleKey = normalizeUiPath(uiContext?.moduleKey);
  const pathname = normalizeUiPath(uiContext?.pathname);

  const blockedKeys = [
    "haccp",
    "service_start",
    "service_end",
    "ops_briefing",
    "ops_debrief",
    "director",
    "cockpit_live",
    "reorders",
    "docs",
    "analytics",
    "staff",
    "service_orders",
    "staff_service_orders",
    "events",
  ];

  return (
    blockedKeys.includes(pageKey) ||
    blockedKeys.includes(moduleKey) ||
    pathname.includes("/admin/haccp") ||
    pathname.includes("/admin/service/start") ||
    pathname.includes("/admin/service/end") ||
    pathname.includes("/admin/ops/briefing") ||
    pathname.includes("/admin/ops/debrief") ||
    pathname.includes("/admin/director") ||
    pathname.includes("/admin/cockpit-live") ||
    pathname.includes("/admin/reorders") ||
    pathname.includes("/admin/docs") ||
    pathname.includes("/admin/analytics") ||
    pathname.includes("/admin/staff") ||
    pathname.includes("/admin/service-orders") ||
    pathname.includes("/admin/events")
  );
}

function isReservationLikeUserMessage(message: string) {
  const m = normalizeUserMessageForOps(message).toLowerCase();
  if (!m) return false;

  const strongHints = [
    "prenot",
    "booking",
    "nuova prenotazione",
    "crea prenotazione",
    "tavolo per",
    "a nome",
    "telefono",
    "cellulare",
    "whatsapp",
  ];

  const hasStrongHint = strongHints.some((x) => m.includes(x));
  const hasPax = /\b\d{1,3}\s*(pax|persone|coperti|posti)\b/.test(m);
  const hasTime =
    /\balle\s+\d{1,2}\b/.test(m) || /\b\d{1,2}[:.]\d{2}\b/.test(m);
  const hasDateWord = /\b(oggi|domani|dopodomani|stasera)\b/.test(m);

  return hasStrongHint || (hasPax && (hasTime || hasDateWord));
}

function hasStructuredReservationSignals(draft?: ReservationDraft | null) {
  if (!draft) return false;

  return Boolean(
    draft.date ||
      draft.time ||
      draft.name ||
      draft.phone ||
      draft.pax ||
      draft.adults ||
      draft.children ||
      draft.area ||
      draft.notes,
  );
}

function hasDraftEnoughToAttemptCreate(draft?: ReservationDraft | null) {
  if (!draft) return false;

  const signalCount = [
    !!draft.date,
    !!draft.time,
    !!draft.name,
    !!draft.phone,
    typeof draft.pax === "number" && draft.pax > 0,
    typeof draft.adults === "number" && draft.adults > 0,
    typeof draft.children === "number" && draft.children > 0,
    !!draft.area,
  ].filter(Boolean).length;

  const strongCombo =
    (!!draft.date && !!draft.time) ||
    (!!draft.date && !!draft.pax) ||
    (!!draft.time && !!draft.pax) ||
    (!!draft.name && !!draft.phone);

  return strongCombo || signalCount >= 3;
}

function shouldTryAutoCreateReservation(args: {
  userMessage: string;
  parsed: ParsedIntent;
  uiContext?: AssistantUiContext | null;
  draft?: ReservationDraft | null;
  reply?: AssistantReply | null;
}) {
  const parsed = args.parsed;

  const explicitCreate =
    parsed.type === "create_reservation" ||
    parsed.flowType === "create_reservation" ||
    args.reply?.meta?.flowSuggested?.type === "create_reservation";

  const onReservationModule = isReservationModuleContext(args.uiContext);
  const blockedContext = isBlockedReservationContext(args.uiContext);
  const reservationLikeMessage = isReservationLikeUserMessage(args.userMessage);
  const structuredDraft = hasStructuredReservationSignals(args.draft);
  const enoughDraftSignal = hasDraftEnoughToAttemptCreate(args.draft);

  // Se siamo già dentro un flow create_reservation e il draft aggregato
  // è ormai sufficiente, il follow-up va tentato anche se il singolo
  // messaggio corrente non ripete tutti i segnali di prenotazione.
  if (explicitCreate && structuredDraft && enoughDraftSignal) {
    return true;
  }

  // Hard block:
  // se siamo in un modulo operativo non-prenotazioni, NON basta
  // né il parser, né il flowSuggested, né un draft sporco.
  // In questi casi si sblocca solo con un messaggio realmente da prenotazione.
  if (blockedContext && !onReservationModule) {
    return reservationLikeMessage && enoughDraftSignal;
  }

  if (explicitCreate) {
    return (
      reservationLikeMessage &&
      (onReservationModule || structuredDraft) &&
      enoughDraftSignal
    );
  }

  return onReservationModule && reservationLikeMessage && enoughDraftSignal;
}

function shouldAppendReservationMissingTail(reply?: AssistantReply | null) {
  const answer = String(reply?.answer || "").toLowerCase();
  const meta = reply?.meta || {};

  if (meta?.reservationNeedsClarification) return false;
  if (
    Array.isArray(meta?.reservationMissingFields) &&
    meta.reservationMissingFields.length
  ) {
    return false;
  }

  if (
    answer.includes("non la registro ancora") ||
    answer.includes("mi mancano o vanno sistemati") ||
    answer.includes("quello che ho capito finora") ||
    answer.includes("dimmi solo il dato da completare o correggere") ||
    answer.includes("per completare la prenotazione mi mancano")
  ) {
    return false;
  }

  return true;
}

// ============================================================
// CREAZIONE PRENOTAZIONE REALE
// ============================================================

async function createReservationFromDraft(
  draft: ReservationDraft,
  options: OperatorExecutionOptions,
): Promise<{ ok: boolean; id?: string; error?: string; missing?: string[] }> {
  const { missing, totalPax } = validateReservationDraft(draft);

  if (missing.length > 0) {
    return { ok: false, missing };
  }

  if (!options.restaurantId) {
    return {
      ok: false,
      error:
        "restaurantId mancante: in modalità SaaS è obbligatorio per creare prenotazioni",
    };
  }

  try {
    const sb = getDbClientOrThrow();

    const reservationId = uuidv4();

    const insertPayload: any = {
      id: reservationId,
      restaurant_id: options.restaurantId,
      name: draft.name || "",
      phone: normPhone(draft.phone),
      date: draft.date || "",
      time: draft.time || "",
      pax: totalPax,
      adults: draft.adults ?? null,
      children: draft.children ?? null,
      guests_adults: (draft as any).guests_adults ?? null,
      guests_children: (draft as any).guests_children ?? null,
      area: draft.area || "",
      notes: draft.notes || "",
      special_requests: (draft as any).special_requests || "",
      table_number: (draft as any).table_number ?? null,
      status: (draft as any).status || "confirmed",
      source: draft.source || "chat",
      meta: draft.meta || {},
    };

    const { data, error } = await sb
      .from("reservations")
      .insert([insertPayload])
      .select()
      .single();

    if (error) {
      console.error("createReservationFromDraft error:", error);
      return { ok: false, error: error.message };
    }

    return { ok: true, id: String(data?.id) };
  } catch (err: any) {
    console.error("createReservationFromDraft exception:", err);
    return { ok: false, error: String(err?.message || err) };
  }
}

// ============================================================
// REPORT "SITUAZIONE OGGI" - DATI REALI DA SUPABASE
// ============================================================
//
// Tabelle usate:
// - reservations        -> pax, area, time, notes, table_number, status
// - restaurant_areas    -> id, name, max_tables
// - table_occupancy     -> table_number, area_id, status, current_reservation_id, capacity

const DEFAULT_SLOT_CAPACITY = 240;

function formatItalianDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}

async function getTodayOperationalStatus(
  restaurantId?: string | null,
): Promise<TodayStatusData> {
  const fallbackNow = new Date();
  const fallbackDate = getLocalISODate(fallbackNow);
  const fallbackTime = getLocalHHMM(fallbackNow);

  const emptyResult = (specialIssue?: string): TodayStatusData => ({
    date: fallbackDate,
    dateItalian: formatItalianDate(fallbackDate),
    now: fallbackTime,
    totalPax: 0,
    totalReservations: 0,
    areas: [],
    slots: [],
    specialNotes: specialIssue ? [specialIssue] : [],
  });

  const sb = getDbClientOrNull();
  if (!sb) {
    return emptyResult("Dati del giorno non disponibili in questo momento.");
  }

  try {
    const nowDate = new Date();
    const today = getLocalISODate(nowDate);
    const nowTime = getLocalHHMM(nowDate);

    const dateItalian = formatItalianDate(today);

    let areasQuery = sb.from("restaurant_areas").select("id, name, max_tables");
    if (restaurantId) areasQuery = areasQuery.eq("restaurant_id", restaurantId);

    const { data: areasData, error: areasError } = await areasQuery;
    if (areasError) {
      console.warn(
        "getTodayOperationalStatus restaurant_areas error:",
        areasError.message,
      );
    }
    const areas = areasData || [];

    let reservationsQuery = sb.from("reservations").select("*").eq("date", today);

    if (restaurantId)
      reservationsQuery = reservationsQuery.eq("restaurant_id", restaurantId);

    const { data: reservationsData, error: reservationsError } =
      await reservationsQuery;
    if (reservationsError) {
      console.warn(
        "getTodayOperationalStatus reservations error:",
        reservationsError.message,
      );
    }
    const reservations = (reservationsData || []).filter((r: any) => {
      const status = String(r?.status || "").toLowerCase();
      return status !== "cancelled" && status !== "canceled" && status !== "no_show";
    });

    const areaStatsMap = new Map<string, TodayAreaStats>();

    for (const a of areas as any[]) {
      areaStatsMap.set(a.name, {
        name: a.name,
        totalTables: 0,
        occupiedTables: 0,
        freeTables: 0,
        loadPercent: 0,
        paxToday: 0,
        reservationsToday: 0,
      });
    }

    if (!areas.length && reservations.length) {
      const uniqueAreas = Array.from(
        new Set(
          (reservations as any[]).map((r) => r.area).filter((a: any) => !!a),
        ),
      );
      for (const name of uniqueAreas) {
        if (!areaStatsMap.has(name)) {
          areaStatsMap.set(name, {
            name,
            totalTables: 0,
            occupiedTables: 0,
            freeTables: 0,
            loadPercent: 0,
            paxToday: 0,
            reservationsToday: 0,
          });
        }
      }
    }

    for (const r of reservations as any[]) {
      const areaName: string = r.area || "SENZA AREA";
      const pax: number =
        typeof r.pax === "number" && !isNaN(r.pax)
          ? r.pax
          : (r.adults ?? r.guests_adults ?? 0) +
              (r.children ?? r.guests_children ?? 0) ||
            1;

      if (!areaStatsMap.has(areaName)) {
        areaStatsMap.set(areaName, {
          name: areaName,
          totalTables: 0,
          occupiedTables: 0,
          freeTables: 0,
          loadPercent: 0,
          paxToday: 0,
          reservationsToday: 0,
        });
      }

      const current = areaStatsMap.get(areaName)!;
      current.paxToday += pax;
      current.reservationsToday += 1;
    }

    for (const a of areas as any[]) {
      let tablesQuery = sb
        .from("table_occupancy")
        .select("id, status, current_reservation_id")
        .eq("area_id", a.id);

      if (restaurantId) {
        tablesQuery = tablesQuery.eq("restaurant_id", restaurantId);
      }

      const { data: tablesData, error: tablesError } = await tablesQuery;
      if (tablesError) {
        console.warn(
          "getTodayOperationalStatus table_occupancy error:",
          tablesError.message,
        );
        continue;
      }

      const tables = tablesData || [];
      const totalTables = tables.length;

      const occupiedTables = tables.filter((t: any) => {
        if (t.current_reservation_id) return true;
        if (!t.status) return false;
        const st = String(t.status).toLowerCase();
        return st !== "free" && st !== "libero";
      }).length;

      const stats = areaStatsMap.get(a.name);
      if (stats) {
        stats.totalTables = totalTables;
        stats.occupiedTables = occupiedTables;
        stats.freeTables = Math.max(0, totalTables - occupiedTables);
        stats.loadPercent =
          stats.totalTables > 0
            ? Math.round((stats.occupiedTables / stats.totalTables) * 100)
            : 0;
      }
    }

    const areasStats = Array.from(areaStatsMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );

    const slotMap = new Map<string, TodaySlotStatus>();

    for (const r of reservations as any[]) {
      const time: string = r.time || "??:??";
      const pax: number =
        typeof r.pax === "number" && !isNaN(r.pax)
          ? r.pax
          : (r.adults ?? r.guests_adults ?? 0) +
              (r.children ?? r.guests_children ?? 0) ||
            1;

      if (!slotMap.has(time)) {
        slotMap.set(time, {
          time,
          pax: 0,
          reservations: 0,
          capacity: DEFAULT_SLOT_CAPACITY,
          loadPercent: 0,
        });
      }

      const s = slotMap.get(time)!;
      s.pax += pax;
      s.reservations += 1;
    }

    const slots = Array.from(slotMap.values()).sort((a, b) =>
      a.time.localeCompare(b.time),
    );

    for (const s of slots) {
      s.loadPercent = s.capacity > 0 ? Math.round((s.pax / s.capacity) * 100) : 0;
    }

    const specialNotesSet = new Set<string>();

    for (const r of reservations as any[]) {
      const rawNotes =
        (r.notes || "").toString().toLowerCase() +
        " " +
        (r.special_requests || "").toString().toLowerCase();

      if (!rawNotes.trim()) continue;

      if (rawNotes.includes("compleann")) specialNotesSet.add("🎉 Compleanno");
      if (rawNotes.includes("torta")) specialNotesSet.add("🍰 Torta");
      if (rawNotes.includes("passeggin")) specialNotesSet.add("👶 Passeggino");
      if (rawNotes.includes("disab")) specialNotesSet.add("♿ Disabile");
    }

    const specialNotes = Array.from(specialNotesSet);

    const totalPax = (reservations as any[]).reduce((sum: number, r: any) => {
      const pax: number =
        typeof r.pax === "number" && !isNaN(r.pax)
          ? r.pax
          : (r.adults ?? r.guests_adults ?? 0) +
              (r.children ?? r.guests_children ?? 0) ||
            1;
      return sum + pax;
    }, 0);

    const totalReservations = reservations.length;

    return {
      date: today,
      dateItalian,
      now: nowTime,
      totalPax,
      totalReservations,
      areas: areasStats,
      slots,
      specialNotes,
    };
  } catch (err: any) {
    console.warn("getTodayOperationalStatus error (ignored):", err);
    return emptyResult("Dati del giorno non disponibili in questo momento.");
  }
}

// ============================================================
// FORMATTER: REPORT "SITUAZIONE OGGI" IN MARKDOWN
// ============================================================

function formatTodayStatusMarkdown(status: TodayStatusData): string {
  const {
    now,
    dateItalian,
    totalPax,
    totalReservations,
    areas,
    slots,
    specialNotes,
  } = status;

  let md = "";

  md += `## 📊 Situazione del locale - Oggi (${dateItalian})\n`;
  md += `*(aggiornato alle **${now}**)*\n\n`;

  const totalTables = areas.reduce((sum, a) => sum + a.totalTables, 0);
  const totalOccTables = areas.reduce((sum, a) => sum + a.occupiedTables, 0);
  const globalLoad =
    totalTables > 0 ? Math.round((totalOccTables / totalTables) * 100) : 0;

  md += `### 👥 Riepilogo generale\n`;
  md += `| Voce | Valore |\n`;
  md += `|------|--------|\n`;
  md += `| Ospiti totali | **${totalPax}** |\n`;
  md += `| Prenotazioni | **${totalReservations}** |\n`;
  md += `| Tavoli occupati (totale) | **${totalOccTables} / ${totalTables}** |\n`;
  md += `| Carico globale | **${globalLoad}%** |\n\n`;

  md += `### 🧩 Aree del locale\n`;
  if (!areas.length) {
    md += `Nessuna area configurata al momento.\n\n`;
  } else {
    for (const a of areas) {
      const icon =
        a.loadPercent >= 80 ? "🔴" : a.loadPercent >= 60 ? "🟡" : "🟢";
      md += `#### ${icon} ${a.name}\n`;
      md += `- Ospiti oggi: **${a.paxToday}**\n`;
      md += `- Prenotazioni: **${a.reservationsToday}**\n`;
      md += `- Tavoli: **${a.occupiedTables}/${a.totalTables} occupati**\n`;
      md += `- Carico tavoli: **${a.loadPercent}%**\n\n`;
    }
  }

  md += `### 🕒 Situazione fasce orarie\n`;
  if (!slots.length) {
    md += `Nessuna prenotazione registrata per oggi.\n\n`;
  } else {
    md += `| Orario | Prenotati | Prenotazioni | Capacità (stimata) | Carico |\n`;
    md += `|--------|-----------|--------------|---------------------|--------|\n`;
    for (const s of slots) {
      const icon =
        s.loadPercent >= 80 ? "🔴" : s.loadPercent >= 60 ? "🟡" : "🟢";
      md += `| ${s.time} | ${s.pax} | ${s.reservations} | ${s.capacity} | ${icon} ${s.loadPercent}% |\n`;
    }
    md += `\n`;
  }

  md += `### 🎂 Note operative speciali\n`;
  if (!specialNotes.length) {
    md += `Nessuna nota speciale rilevata nelle prenotazioni.\n\n`;
  } else {
    for (const note of specialNotes) {
      md += `- ${note}\n`;
    }
    md += `\n`;
  }

  md += `### ⚠️ Criticità e raccomandazioni\n`;
  const criticalSlots = slots.filter((s) => s.loadPercent >= 80);
  if (!criticalSlots.length && globalLoad < 80) {
    md += `Nessuna criticità particolare al momento. Puoi continuare a distribuire le prenotazioni in modo uniforme.\n`;
  } else {
    if (criticalSlots.length) {
      for (const s of criticalSlots) {
        md += `- 🔥 Fascia ${s.time} molto carica: ${s.pax} coperti (~${s.loadPercent}% della capacità). Valuta di proporre orari adiacenti.\n`;
      }
    }
    if (globalLoad >= 80) {
      md += `- 🔴 Carico globale molto alto: valuta di non sovraccaricare ulteriormente la serata.\n`;
    }
  }

  return md;
}

// ============================================================
// ENTRYPOINT: OPERATORE AI COMPLETO v7
// ============================================================

export async function runAssistantOperatorV7(
  userMessage: string,
  options: OperatorExecutionOptions = {},
): Promise<OperatorExecutionResult> {
  const normalizedUserMessage = normalizeUserMessageForOps(userMessage);

  const effective: OperatorExecutionOptions = {
    autoCreateReservations: options.autoCreateReservations ?? true,
    autoSendWhatsApp: options.autoSendWhatsApp ?? false,
    restaurantId: options.restaurantId ?? null,
    sessionId: options.sessionId ?? null,
    uiContext: options.uiContext ?? null,
  };

  const brain = await processUserMessageWithGroqBrain(normalizedUserMessage, {
    restaurantId: effective.restaurantId ?? null,
    sessionId: effective.sessionId ?? null,
    uiContext: effective.uiContext ?? null,
  });

  const operations: OperatorOperationsMeta = {
    errors: [],
  };

  const parsed: ParsedIntent = brain.parsedIntent;

  if (parsed.type === "check_status" || parsed.type === "check_today_status") {
    try {
      const status = await getTodayOperationalStatus(effective.restaurantId);
      const md = formatTodayStatusMarkdown(status);

      const reply = buildReply(
        `Ecco la situazione aggiornata di oggi alle ore ${status.now}:\n\n${md}`,
        { type: "none" },
        {
          intent: parsed,
          todayStatus: status,
          uiContext: effective.uiContext
            ? {
                pathname: effective.uiContext.pathname,
                pageKey: effective.uiContext.pageKey,
                moduleKey: effective.uiContext.moduleKey,
                source: effective.uiContext.source,
                inputMode: effective.uiContext.inputMode,
                docTitle: effective.uiContext.doc?.title || null,
                docSection: effective.uiContext.doc?.section || null,
              }
            : null,
        },
      );

      const brainWithReply: GroqBrainResult = {
        ...brain,
        reply,
      };

      return { reply, brain: brainWithReply, operations };
    } catch (err: any) {
      const msg =
        "Non sono riuscito a recuperare la situazione di oggi. Controlla i dati operativi del locale o riprova tra poco.";
      notificationManager.addAlert(
        "warning",
        "Errore situazione oggi",
        String(err?.message || err),
      );

      const reply = buildReply(msg, { type: "none" }, {
        intent: parsed,
        uiContext: effective.uiContext
          ? {
              pathname: effective.uiContext.pathname,
              pageKey: effective.uiContext.pageKey,
              moduleKey: effective.uiContext.moduleKey,
              source: effective.uiContext.source,
              inputMode: effective.uiContext.inputMode,
            }
          : null,
      });

      const brainWithReply: GroqBrainResult = {
        ...brain,
        reply,
      };

      operations.errors.push(
        String(err?.message || "Errore recupero situazione oggi"),
      );

      return { reply, brain: brainWithReply, operations };
    }
  }

  let reply: AssistantReply = brain.reply;

  if (!effective.autoCreateReservations) {
    return { reply, brain, operations };
  }

  let draft: ReservationDraft | null = null;

  const flow = getActiveFlow(
    effective.restaurantId ?? null,
    effective.sessionId ?? null,
  );
  if (flow?.data) draft = { ...flow.data };
  else if (parsed.reservationDraft) draft = { ...parsed.reservationDraft };

  const shouldAttemptReservationCreation = shouldTryAutoCreateReservation({
    userMessage: normalizedUserMessage,
    parsed,
    uiContext: effective.uiContext ?? null,
    draft,
    reply,
  });

  if (!shouldAttemptReservationCreation) {
    return { reply, brain, operations };
  }

  if (!draft) {
    operations.errors.push("Nessun draft prenotazione riconosciuto");
    return { reply, brain, operations };
  }

  const createResult = await createReservationFromDraft(draft, effective);

  if (!createResult.ok) {
    if (createResult.missing) {
      operations.reservationMissingFields = createResult.missing;

      if (shouldAppendReservationMissingTail(reply)) {
        reply = buildReply(
          reply.answer +
            `\n\nPer completare la prenotazione mi mancano: ${createResult.missing.join(", ")}.`,
          reply.action || { type: "none" },
          {
            ...(reply.meta || {}),
            reservationMissingFields: createResult.missing,
          },
        );
      } else {
        reply = buildReply(reply.answer, reply.action || { type: "none" }, {
          ...(reply.meta || {}),
          reservationMissingFields: createResult.missing,
        });
      }
    } else if (createResult.error) {
      operations.errors.push(createResult.error);
      notificationManager.addAlert(
        "warning",
        "Errore creazione prenotazione",
        createResult.error,
      );

      reply = buildReply(
        reply.answer +
          "\n\n⚠️ Non sono riuscito a registrare la prenotazione nel sistema.",
        reply.action || { type: "none" },
        { ...(reply.meta || {}), reservationCreateError: createResult.error },
      );
    }

    return { reply, brain, operations };
  }

  const reservationId = createResult.id!;
  operations.createdReservationId = reservationId;

  try {
    if (!effective.restaurantId) throw new Error("restaurantId mancante");
    const sb = getDbClientOrThrow();

    const post = await runReservationPostInsert({
      sb,
      reservationId,
      restaurantId: effective.restaurantId,
      sendWhatsApp: !!effective.autoSendWhatsApp,
    });

    operations.whatsappMessageId = post.whatsappMessageId ?? null;
    if (post.error) operations.errors.push(post.error);
  } catch (err: any) {
    operations.errors.push(String(err?.message || err));
    notificationManager.addAlert(
      "info",
      "Post-insert non completato",
      String(err?.message || err),
    );
  }

  reply = buildReply(
    reply.answer + `\n\n✅ Prenotazione registrata (ID #${reservationId}).`,
    reply.action,
    {
      ...(reply.meta || {}),
      reservationId,
      autoWhatsApp: effective.autoSendWhatsApp,
    },
  );

  return { reply, brain, operations };
}