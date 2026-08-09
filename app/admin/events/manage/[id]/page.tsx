//app/admin/events/manage/[id]/page.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import {
  ArrowLeft,
  Calendar,
  Clock3,
  Mail,
  Phone,
  Printer,
  Users2,
  ExternalLink,
  MessageSquare,
  UtensilsCrossed,
  Pencil,
  CheckCircle2,
  ClipboardCheck,
  XCircle,
  Archive,
  RefreshCw,
} from "lucide-react";

type InquiryStatusUI = "new" | "contacted" | "confirmed" | "cancelled" | "closed";

type InquiryDetail = {
  id: string;
  restaurant_id?: string | null;
  event_id?: string | null;
  full_name?: string | null;
  phone?: string | null;
  email?: string | null;
  adults?: number | null;
  children?: number | null;
  guests_total?: number | null;
  preferred_date?: string | null;
  preferred_time?: string | null;
  message?: string | null;
  status?: string | null;
  source?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  request_id?: string | null;
  actor_user_id?: string | null;
  service_order_id?: string | null;
  areas?: Array<{
    id: string;
    name: string;
    is_primary?: boolean;
  }>;
  meta?: Record<string, unknown> | null;
};

type EventMenuRow = {
  id: string;
  inquiry_id: string;
  restaurant_id: string;
  name: string;
  notes: string | null;
  items: unknown;
  template_id: string | null;
  created_at: string;
  updated_at: string;
};

type DisplayEventMenu = EventMenuRow & {
  fromMetaSnapshot?: boolean;
};

type MenuSection = {
  title: string;
  items: string[];
};

const MENU_SECTION_ORDER = [
  "Antipasti / entrée",
  "Primi piatti",
  "Secondi piatti",
  "Contorni",
  "Dessert / frutta",
  "Bevande",
] as const;

type CommunicationItem = {
  key: string;
  title: string;
  body: string;
  at?: string | null;
  channel?: string | null;
  direction?: "in" | "out" | "note" | null;
};

function statusLabel(status: string | null | undefined) {
  const s = String(status || "").trim().toLowerCase();

  if (s === "contacted") return "In lavorazione";
  if (s === "confirmed") return "Confermato";
  if (s === "cancelled" || s === "canceled") return "Annullato";
  if (s === "closed") return "Chiusa";
  return "Da richiamare";
}

function statusChipCls(status: string | null | undefined) {
  const s = String(status || "").trim().toLowerCase();

  if (s === "confirmed") {
    return "border-emerald-500/30 bg-emerald-500/15 text-emerald-200";
  }
  if (s === "contacted") {
    return "border-sky-500/30 bg-sky-500/15 text-sky-200";
  }
  if (s === "cancelled" || s === "canceled") {
    return "border-rose-500/30 bg-rose-500/15 text-rose-200";
  }
  if (s === "closed") {
    return "border-slate-500/30 bg-slate-500/15 text-slate-300";
  }

  return "border-amber-500/30 bg-amber-500/15 text-amber-200";
}

function fmtDate(value: string | null | undefined) {
  const s = String(value || "").trim();
  if (!s) return "—";

  const d = new Date(`${s}T12:00:00`);
  if (Number.isNaN(d.getTime())) return s;

  return d.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function fmtDateTime(value: string | null | undefined) {
  const s = String(value || "").trim();
  if (!s) return "—";

  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;

  return d.toLocaleString("it-IT");
}

function safeString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const s = value.trim();
  return s ? s : null;
}

function safeRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function safeArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function readMetaNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, value);
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.replace(",", "."));
    return Number.isFinite(parsed) ? Math.max(0, parsed) : null;
  }
  return null;
}

function linkedCustomerIdFromMeta(meta: Record<string, unknown> | null | undefined) {
  const raw = meta?.customer_id;
  const id = typeof raw === "string" ? raw.trim() : "";
  return id || null;
}

function pickTimestamp(input: Record<string, unknown>): string | null {
  return (
    safeString(input.at) ||
    safeString(input.created_at) ||
    safeString(input.createdAt) ||
    safeString(input.timestamp) ||
    safeString(input.sent_at) ||
    safeString(input.sentAt) ||
    safeString(input.updated_at) ||
    null
  );
}

function pickBody(input: Record<string, unknown>): string | null {
  return (
    safeString(input.body) ||
    safeString(input.message) ||
    safeString(input.text) ||
    safeString(input.note) ||
    safeString(input.summary) ||
    safeString(input.content) ||
    null
  );
}

function pickTitle(input: Record<string, unknown>): string | null {
  return (
    safeString(input.title) ||
    safeString(input.label) ||
    safeString(input.subject) ||
    safeString(input.type) ||
    safeString(input.kind) ||
    null
  );
}

function pickChannel(input: Record<string, unknown>): string | null {
  return (
    safeString(input.channel) ||
    safeString(input.via) ||
    safeString(input.medium) ||
    null
  );
}

function pickDirection(
  input: Record<string, unknown>,
): "in" | "out" | "note" | null {
  const raw = String(
    input.direction || input.dir || input.flow || input.kind || "",
  )
    .trim()
    .toLowerCase();

  if (!raw) return null;
  if (
    raw.includes("in") ||
    raw.includes("inbound") ||
    raw.includes("ricev") ||
    raw.includes("cliente")
  ) {
    return "in";
  }
  if (
    raw.includes("out") ||
    raw.includes("outbound") ||
    raw.includes("send") ||
    raw.includes("invi")
  ) {
    return "out";
  }
  return "note";
}

function getMetaCommunicationCandidates(
  meta: Record<string, unknown> | null | undefined,
): unknown[] {
  if (!meta) return [];

  const buckets = [
    meta.communications,
    meta.communication_history,
    meta.communicationHistory,
    meta.messages,
    meta.timeline,
    meta.notes,
    meta.activity,
    meta.events,
    meta.log,
    meta.logs,
    meta.followups,
    meta.follow_ups,
  ];

  for (const bucket of buckets) {
    const arr = safeArray(bucket);
    if (arr.length) return arr;
  }

  return [];
}

function normalizeCommunicationChannel(
  value: string | null | undefined,
):
  | "phone"
  | "email"
  | "whatsapp"
  | "preventivo"
  | "sistema"
  | "manuale"
  | "altro"
  | null {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return null;

  if (
    raw.includes("phone") ||
    raw.includes("tel") ||
    raw.includes("call") ||
    raw.includes("voice") ||
    raw.includes("telefon")
  ) {
    return "phone";
  }

  if (
    raw.includes("mail") ||
    raw.includes("email") ||
    raw.includes("e-mail")
  ) {
    return "email";
  }

  if (
    raw.includes("whatsapp") ||
    raw.includes("wa") ||
    raw.includes("chat")
  ) {
    return "whatsapp";
  }

  if (
    raw.includes("preventivo") ||
    raw.includes("inquiry") ||
    raw.includes("form")
  ) {
    return "preventivo";
  }

  if (
    raw.includes("system") ||
    raw.includes("sistema") ||
    raw.includes("auto")
  ) {
    return "sistema";
  }

  if (
    raw.includes("manual") ||
    raw.includes("nota") ||
    raw.includes("staff") ||
    raw.includes("operatore")
  ) {
    return "manuale";
  }

  return "altro";
}

function communicationChannelLabel(value: string | null | undefined) {
  const normalized = normalizeCommunicationChannel(value);

  if (normalized === "phone") return "Telefono";
  if (normalized === "email") return "Email";
  if (normalized === "whatsapp") return "WhatsApp";
  if (normalized === "preventivo") return "Richiesta preventivo";
  if (normalized === "sistema") return "Sistema";
  if (normalized === "manuale") return "Inserimento manuale";
  if (normalized === "altro") return safeString(value) || "Altro";
  return "Canale non indicato";
}

function communicationChannelChipCls(value: string | null | undefined) {
  const normalized = normalizeCommunicationChannel(value);

  if (normalized === "phone") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-100";
  }
  if (normalized === "email") {
    return "border-sky-500/30 bg-sky-500/10 text-sky-100";
  }
  if (normalized === "whatsapp") {
    return "border-lime-500/30 bg-lime-500/10 text-lime-100";
  }
  if (normalized === "preventivo") {
    return "border-amber-500/30 bg-amber-500/10 text-amber-100";
  }
  if (normalized === "sistema") {
    return "border-slate-500/30 bg-slate-500/10 text-slate-200";
  }
  if (normalized === "manuale") {
    return "border-violet-500/30 bg-violet-500/10 text-violet-100";
  }

  return "border-white/10 bg-white/[0.04] text-slate-300";
}

function inferCommunicationTitle(
  inputTitle: string | null,
  direction: CommunicationItem["direction"],
  channel: string | null | undefined,
) {
  if (inputTitle) return inputTitle;

  const normalizedChannel = normalizeCommunicationChannel(channel);

  if (direction === "in" && normalizedChannel === "phone") {
    return "Chiamata ricevuta dal cliente";
  }
  if (direction === "out" && normalizedChannel === "phone") {
    return "Chiamata effettuata al cliente";
  }
  if (direction === "in" && normalizedChannel === "email") {
    return "Email ricevuta dal cliente";
  }
  if (direction === "out" && normalizedChannel === "email") {
    return "Email inviata al cliente";
  }
  if (direction === "in" && normalizedChannel === "whatsapp") {
    return "Messaggio WhatsApp del cliente";
  }
  if (direction === "out" && normalizedChannel === "whatsapp") {
    return "Messaggio WhatsApp inviato";
  }
  if (direction === "note") {
    return "Nota interna";
  }
  if (direction === "in") {
    return "Contatto in ingresso";
  }
  if (direction === "out") {
    return "Contatto in uscita";
  }

  return "Comunicazione";
}

function extractCommunications(row: InquiryDetail | null): CommunicationItem[] {
  if (!row) return [];

  const out: CommunicationItem[] = [];

  const initialMessage = safeString(row.message);
  if (initialMessage) {
    out.push({
      key: `initial:${row.id}`,
      title: "Richiesta iniziale del cliente",
      body: initialMessage,
      at: row.created_at || null,
      channel: row.source || "preventivo",
      direction: "in",
    });
  }

  const meta = safeRecord(row.meta);
  const metaItems = getMetaCommunicationCandidates(meta);

  for (let i = 0; i < metaItems.length; i += 1) {
    const item = safeRecord(metaItems[i]);
    if (!item) continue;

    const body = pickBody(item);
    if (!body) continue;

    const direction = pickDirection(item);
    const channel = pickChannel(item);
    const title = inferCommunicationTitle(pickTitle(item), direction, channel);

    out.push({
      key: `meta:${i}`,
      title,
      body,
      at: pickTimestamp(item),
      channel,
      direction,
    });
  }

  const lastUpdate = safeString(row.updated_at);
  const createdAt = safeString(row.created_at);
  if (lastUpdate && createdAt && lastUpdate !== createdAt) {
    out.push({
      key: `update:${row.id}`,
      title: "Aggiornamento scheda",
      body: `La scheda è stata aggiornata. Stato attuale: ${statusLabel(row.status)}.`,
      at: row.updated_at || null,
      channel: "sistema",
      direction: "note",
    });
  }

  out.sort((a, b) => {
    const ta = a.at ? new Date(a.at).getTime() : 0;
    const tb = b.at ? new Date(b.at).getTime() : 0;
    return ta - tb;
  });

  return out;
}

function directionLabel(direction: CommunicationItem["direction"]) {
  if (direction === "in") return "Cliente → locale";
  if (direction === "out") return "Locale → cliente";
  return "Nota interna";
}

function directionChipCls(direction: CommunicationItem["direction"]) {
  if (direction === "in") {
    return "border-emerald-500/30 bg-emerald-500/15 text-emerald-200";
  }
  if (direction === "out") {
    return "border-sky-500/30 bg-sky-500/15 text-sky-200";
  }
  return "border-violet-500/30 bg-violet-500/15 text-violet-200";
}

function directionCardCls(direction: CommunicationItem["direction"]) {
  if (direction === "in") {
    return "border-emerald-500/20 bg-emerald-500/[0.06]";
  }
  if (direction === "out") {
    return "border-sky-500/20 bg-sky-500/[0.06]";
  }
  return "border-violet-500/20 bg-violet-500/[0.06]";
}

function normalizeMenuItems(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  const out: string[] = [];

  for (const item of value) {
    if (typeof item === "string") {
      const s = item.trim();
      if (s) out.push(s);
      continue;
    }

    if (
      item &&
      typeof item === "object" &&
      "items" in item &&
      Array.isArray((item as { items?: unknown }).items)
    ) {
      for (const nested of (item as { items?: unknown[] }).items || []) {
        if (typeof nested === "string") {
          const s = nested.trim();
          if (s) out.push(s);
        }
      }
    }
  }

  return out;
}

function buildMenuSnapshotFromMeta(row: InquiryDetail | null): DisplayEventMenu | null {
  const meta = safeRecord(row?.meta);
  if (!row?.id || !row.restaurant_id || !meta) return null;

  const menu = safeRecord(meta.event_menu);
  const name =
    safeString(menu?.name) ||
    safeString(meta.menu_name) ||
    safeString(meta.event_menu_name);

  if (!name) return null;

  const adultPrice =
    readMetaNumber(menu?.adult_price) ??
    readMetaNumber(meta.menu_adult_price) ??
    readMetaNumber(meta.event_menu_adult_price);
  const childPrice =
    readMetaNumber(menu?.child_price) ??
    readMetaNumber(meta.menu_child_price) ??
    readMetaNumber(meta.event_menu_child_price);
  const notes = safeString(menu?.notes) || safeString(meta.menu_notes);
  const priceNotes = [
    adultPrice !== null ? `Prezzo adulto: ${adultPrice} €` : "",
    childPrice !== null ? `Prezzo bambino: ${childPrice} €` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    id: `meta:${row.id}`,
    inquiry_id: row.id,
    restaurant_id: row.restaurant_id,
    name,
    notes: [notes, priceNotes].filter(Boolean).join("\n\n") || null,
    items: safeArray(menu?.items).length ? menu?.items : meta.menu_items,
    template_id:
      safeString(menu?.template_id) ||
      safeString(meta.menu_template_id) ||
      null,
    created_at: row.created_at || "",
    updated_at: row.updated_at || row.created_at || "",
    fromMetaSnapshot: true,
  };
}

function inferMenuSectionTitle(item: string) {
  const normalized = item
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const explicitSection = item.match(
    /^([A-Za-zÀ-ÿ0-9 '&/.-]{2,40})\s*:\s+(.+)$/,
  );

  if (explicitSection) {
    const possibleTitle = String(explicitSection[1] || "").trim();
    if (possibleTitle) {
      const normalizedTitle = possibleTitle
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

      if (
        normalizedTitle.includes("entree") ||
        normalizedTitle.includes("antipast")
      ) {
        return "Antipasti / entrée";
      }
      if (normalizedTitle.includes("prim")) return "Primi piatti";
      if (normalizedTitle.includes("second")) return "Secondi piatti";
      if (normalizedTitle.includes("contorn")) return "Contorni";
      if (
        normalizedTitle.includes("dessert") ||
        normalizedTitle.includes("frutta")
      ) {
        return "Dessert / frutta";
      }
      if (normalizedTitle.includes("bevand")) return "Bevande";
    }
  }

  if (
    normalized.includes("entree") ||
    normalized.includes("benvenuto") ||
    normalized.includes("antipast")
  ) {
    return "Antipasti / entrée";
  }
  if (
    normalized.includes("prim") ||
    normalized.includes("risotto") ||
    normalized.includes("pasta")
  ) {
    return "Primi piatti";
  }
  if (
    normalized.includes("second") ||
    normalized.includes("arrosto") ||
    normalized.includes("grigli") ||
    normalized.includes("filetto") ||
    normalized.includes("manzo") ||
    normalized.includes("pesce")
  ) {
    return "Secondi piatti";
  }
  if (
    normalized.includes("contorn") ||
    normalized.includes("verdure") ||
    normalized.includes("patate")
  ) {
    return "Contorni";
  }
  if (
    normalized.includes("dessert") ||
    normalized.includes("dolce") ||
    normalized.includes("torta") ||
    normalized.includes("frutta")
  ) {
    return "Dessert / frutta";
  }
  if (
    normalized.includes("vino") ||
    normalized.includes("bevand") ||
    normalized.includes("acqua") ||
    normalized.includes("caff")
  ) {
    return "Bevande";
  }

  return "Primi piatti";
}

function normalizeMenuSectionItem(item: string) {
  const explicitSection = item.match(
    /^([A-Za-zÀ-ÿ0-9 '&/.-]{2,40})\s*:\s+(.+)$/,
  );

  if (explicitSection) {
    const content = explicitSection[2]?.trim();
    return content || item.trim();
  }

  return item.trim();
}

function buildMenuSections(items: string[]): MenuSection[] {
  const grouped = new Map<string, string[]>();

  for (const rawItem of items) {
    const trimmed = rawItem.trim();
    if (!trimmed) continue;

    const title = inferMenuSectionTitle(trimmed);
    const item = normalizeMenuSectionItem(trimmed);
    if (!item) continue;

    grouped.set(title, [...(grouped.get(title) || []), item]);
  }

  return MENU_SECTION_ORDER.flatMap((title) => {
    const sectionItems = grouped.get(title) || [];
    return sectionItems.length ? [{ title, items: sectionItems }] : [];
  });
}

function eventOperationalLabel(row: InquiryDetail | null) {
  if (!row) return "Scheda evento";
  if (row.service_order_id) return "Evento preso in carico";
  if (row.event_id) return "Evento collegato";
  if (String(row.status || "").trim().toLowerCase() === "confirmed") {
    return "Evento confermato da organizzare";
  }
  if (String(row.status || "").trim().toLowerCase() === "contacted") {
    return "Evento in gestione";
  }
  return "Richiesta evento da lavorare";
}

function eventOperationalChipCls(row: InquiryDetail | null) {
  if (!row) {
    return "border-white/10 bg-white/[0.04] text-slate-300";
  }
  if (row.service_order_id) {
    return "border-cyan-500/30 bg-cyan-500/15 text-cyan-100";
  }
  if (row.event_id) {
    return "border-violet-500/30 bg-violet-500/15 text-violet-100";
  }
  if (String(row.status || "").trim().toLowerCase() === "confirmed") {
    return "border-emerald-500/30 bg-emerald-500/15 text-emerald-200";
  }
  if (String(row.status || "").trim().toLowerCase() === "contacted") {
    return "border-sky-500/30 bg-sky-500/15 text-sky-200";
  }
  return "border-amber-500/30 bg-amber-500/15 text-amber-200";
}

function serviceReadinessLabel(row: InquiryDetail | null) {
  if (!row) return "Stato servizio non disponibile";
  if (row.service_order_id) return "Servizio operativo collegato";
  if (String(row.status || "").trim().toLowerCase() === "confirmed") {
    return "Evento confermato, servizio da aprire";
  }
  if (String(row.status || "").trim().toLowerCase() === "contacted") {
    return "Evento in lavorazione, presa in carico non ancora completa";
  }
  return "Richiesta non ancora presa in carico dal servizio";
}

function serviceReadinessText(row: InquiryDetail | null) {
  if (!row) return "Verifica scheda non disponibile.";

  if (row.service_order_id) {
    return "L’evento è già entrato nel flusso operativo. Da qui puoi aprire subito il servizio collegato e proseguire con organizzazione e operatività.";
  }

  if (String(row.status || "").trim().toLowerCase() === "confirmed") {
    return "Il cliente risulta confermato, ma il servizio operativo non è ancora agganciato. Il prossimo passaggio naturale è collegare o aprire il flusso di servizio.";
  }

  if (String(row.status || "").trim().toLowerCase() === "contacted") {
    return "La richiesta è in gestione commerciale o organizzativa. Prima della piena operatività manca ancora il collegamento del servizio.";
  }

  return "La scheda è ancora in fase iniziale. Quando l’evento entrerà davvero nel flusso operativo, qui comparirà il collegamento diretto al servizio.";
}

function servicePanelCls(row: InquiryDetail | null) {
  if (!row) return "border-white/10 bg-black/10";
  if (row.service_order_id) {
    return "border-cyan-500/20 bg-cyan-500/[0.06]";
  }
  if (String(row.status || "").trim().toLowerCase() === "confirmed") {
    return "border-emerald-500/20 bg-emerald-500/[0.06]";
  }
  return "border-dashed border-white/10 bg-black/10";
}

function nextOperationalStep(row: InquiryDetail | null) {
  if (!row) return "Verificare dati scheda.";
  if (row.service_order_id) {
    return "Aprire il servizio e proseguire con l’organizzazione operativa.";
  }
  if (String(row.status || "").trim().toLowerCase() === "confirmed") {
    return "Collegare il servizio operativo all’evento.";
  }
  if (row.event_id) {
    return "Verificare menu e avanzamento operativo dell’evento collegato.";
  }
  if (String(row.status || "").trim().toLowerCase() === "contacted") {
    return "Proseguire contatto cliente e definizione operativa.";
  }
  return "Richiamare il cliente e qualificare la richiesta.";
}

function bookingsAreaLabel(row: InquiryDetail | null) {
  if (!row?.event_id) return "Registro presenze non ancora attivo";
  return "Registro presenze evento";
}

function eventAreasText(row: InquiryDetail | null) {
  const names = (row?.areas ?? [])
    .map((area) => safeString(area.name))
    .filter((name): name is string => Boolean(name));
  if (names.length) return names.join(", ");
  return safeString(row?.meta?.preferred_area) || "Da definire";
}

function bookingsAreaText(row: InquiryDetail | null) {
  if (!row?.event_id) {
    return "Lo useremo quando l’evento avrà una lista presenze reale da controllare. Per ora lavora su scheda, menu e servizio.";
  }
  return "Qui potrai controllare presenze e arrivi quando il registro sarà collegato alla scheda.";
}

function flowStateKey(
  row: InquiryDetail | null,
): "request" | "working" | "event-linked" | "confirmed" | "service-linked" {
  if (!row) return "request";
  if (row.service_order_id) return "service-linked";
  if (row.event_id) return "event-linked";

  const status = String(row.status || "").trim().toLowerCase();
  if (status === "confirmed") return "confirmed";
  if (status === "contacted") return "working";
  return "request";
}

function flowStateLabel(row: InquiryDetail | null) {
  const key = flowStateKey(row);
  if (key === "service-linked") return "Scheda allineata al servizio";
  if (key === "confirmed") return "Confermata, manca il servizio";
  if (key === "event-linked") return "Evento collegato, operatività parziale";
  if (key === "working") return "In lavorazione";
  return "Richiesta iniziale";
}

function flowStateText(row: InquiryDetail | null) {
  const key = flowStateKey(row);
  if (key === "service-linked") {
    return "La richiesta, la scheda e il servizio risultano coerenti. Il flusso operativo è attivo.";
  }
  if (key === "confirmed") {
    return "La conferma esiste, ma non c’è ancora il collegamento al servizio. È il principale punto da chiudere.";
  }
  if (key === "event-linked") {
    return "Esiste un evento collegato, ma il servizio non è ancora agganciato. La scheda è in uno stato intermedio da completare.";
  }
  if (key === "working") {
    return "La richiesta è stata presa in carico ma non è ancora arrivata a conferma piena o servizio.";
  }
  return "La scheda rappresenta ancora la richiesta iniziale del cliente. Va qualificata e portata avanti.";
}

function flowStateChipCls(row: InquiryDetail | null) {
  const key = flowStateKey(row);
  if (key === "service-linked") {
    return "border-cyan-500/30 bg-cyan-500/15 text-cyan-100";
  }
  if (key === "confirmed") {
    return "border-emerald-500/30 bg-emerald-500/15 text-emerald-200";
  }
  if (key === "event-linked") {
    return "border-violet-500/30 bg-violet-500/15 text-violet-100";
  }
  if (key === "working") {
    return "border-sky-500/30 bg-sky-500/15 text-sky-200";
  }
  return "border-amber-500/30 bg-amber-500/15 text-amber-200";
}

function summaryCardTone(ok: boolean) {
  return ok
    ? "border-emerald-500/20 bg-emerald-500/[0.06] text-emerald-100"
    : "border-amber-500/20 bg-amber-500/[0.06] text-amber-100";
}

async function loadInquiryFromApi(id: string): Promise<InquiryDetail> {
  const res = await fetch(`/api/admin/event-inquiries/${encodeURIComponent(id)}`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });

  const json = (await res.json().catch(() => null)) as
    | Record<string, unknown>
    | null;

  if (!res.ok) {
    throw new Error(String(json?.error || `HTTP ${res.status}`));
  }

  const payload =
    (json?.item as InquiryDetail | undefined) ||
    (json?.inquiry as InquiryDetail | undefined) ||
    (json?.data as InquiryDetail | undefined) ||
    (json as InquiryDetail);

  if (!payload?.id) {
    throw new Error("Scheda evento non trovata.");
  }

  return payload;
}

async function patchInquiryStatusEnterprise(input: {
  id: string;
  restaurantId: string;
  status: InquiryStatusUI;
}) {
  const res = await fetch(
    `/api/admin/event-inquiries/${encodeURIComponent(input.id)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurant_id: input.restaurantId,
        status: input.status,
      }),
    },
  );

  let payload: any;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const msg =
      (payload && (payload.error || payload.message)) ||
      `Aggiornamento non riuscito (codice ${res.status})`;
    throw new Error(String(msg));
  }

  return payload;
}

function InfoRow({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string | number | null | undefined;
  tone?: "default" | "cyan" | "emerald" | "violet" | "amber";
}) {
  const toneClass =
    tone === "cyan"
      ? "border-cyan-500/15 bg-cyan-500/[0.06]"
      : tone === "emerald"
        ? "border-emerald-500/15 bg-emerald-500/[0.06]"
        : tone === "violet"
          ? "border-violet-500/15 bg-violet-500/[0.06]"
          : tone === "amber"
            ? "border-amber-500/15 bg-amber-500/[0.06]"
            : "border-white/10 bg-black/10";

  const labelClass =
    tone === "cyan"
      ? "text-cyan-200/80"
      : tone === "emerald"
        ? "text-emerald-200/80"
        : tone === "violet"
          ? "text-violet-200/80"
          : tone === "amber"
            ? "text-amber-200/80"
            : "text-slate-500";

  return (
    <div className={`flex flex-col gap-1 rounded-2xl border p-3 ${toneClass}`}>
      <div className={`text-[11px] uppercase tracking-[0.16em] ${labelClass}`}>
        {label}
      </div>
      <div className="text-sm text-slate-100">{value || "—"}</div>
    </div>
  );
}

function ActionButton({
  label,
  icon,
  onClick,
  disabled,
  tone = "default",
}: {
  label: string;
  icon: JSX.Element;
  onClick: () => void;
  disabled?: boolean;
  tone?: "default" | "primary" | "success" | "warning" | "danger" | "muted";
}) {
  const cls =
    tone === "primary"
      ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-100 hover:bg-cyan-500/20"
      : tone === "success"
        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-100 hover:bg-emerald-500/20"
        : tone === "warning"
          ? "border-amber-500/30 bg-amber-500/10 text-amber-100 hover:bg-amber-500/20"
          : tone === "danger"
            ? "border-rose-500/30 bg-rose-500/10 text-rose-100 hover:bg-rose-500/20"
            : tone === "muted"
              ? "border-slate-500/30 bg-slate-500/10 text-slate-200 hover:bg-slate-500/20"
              : "border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/[0.08]";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${cls}`}
    >
      {icon}
      {label}
    </button>
  );
}

export default function EventManageDetailPage() {
  const params = useParams<{ id: string }>();
  const id = useMemo(() => String(params?.id || "").trim(), [params]);

  const [row, setRow] = useState<InquiryDetail | null>(null);
  const [linkedMenu, setLinkedMenu] = useState<EventMenuRow | null>(null);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<InquiryStatusUI | null>(null);

  const reloadDetail = async () => {
    if (!id) return;

    setErr(null);

    try {
      const payload = await loadInquiryFromApi(id);
      setRow(payload);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Errore caricamento scheda.");
    }
  };

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!id) {
        setErr("ID scheda non valido.");
        setLoading(false);
        return;
      }

      try {
        setErr(null);

        const payload = await loadInquiryFromApi(id);
        if (!cancelled) setRow(payload);
      } catch (e) {
        if (!cancelled) {
          setErr(
            e instanceof Error ? e.message : "Errore caricamento scheda.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    let cancelled = false;

    async function loadLinkedMenu() {
      if (!row?.id || !row.restaurant_id) {
        setLinkedMenu(null);
        setMenuError(null);
        return;
      }

      setMenuLoading(true);
      setMenuError(null);

      const { data, error } = await supabase
        .from("event_menus")
        .select(
          "id, inquiry_id, restaurant_id, name, notes, items, template_id, created_at, updated_at",
        )
        .eq("inquiry_id", row.id)
        .eq("restaurant_id", row.restaurant_id)
        .order("updated_at", { ascending: false })
        .limit(1);

      if (cancelled) return;

      if (error) {
        setLinkedMenu(null);
        setMenuError("Menu collegato non leggibile al momento.");
        setMenuLoading(false);
        return;
      }

      const firstRow = (data?.[0] as EventMenuRow | undefined) || null;
      setLinkedMenu(firstRow);
      setMenuLoading(false);
    }

    void loadLinkedMenu();

    return () => {
      cancelled = true;
    };
  }, [row?.id, row?.restaurant_id]);

  const communications = useMemo(() => extractCommunications(row), [row]);

  const latestCommunication = useMemo(() => {
    if (!communications.length) return null;
    return communications[communications.length - 1] || null;
  }, [communications]);

  const communicationStats = useMemo(() => {
    const incoming = communications.filter((item) => item.direction === "in").length;
    const outgoing = communications.filter((item) => item.direction === "out").length;
    const notes = communications.filter((item) => item.direction === "note").length;

    return {
      total: communications.length,
      incoming,
      outgoing,
      notes,
    };
  }, [communications]);

  const menuBuilderHref = useMemo(() => {
    const qp = new URLSearchParams();
    qp.set("mode", "custom");
    if (row?.id) qp.set("eventSheetId", row.id);
    if (row?.full_name) qp.set("clientName", row.full_name);
    if (row?.preferred_date) qp.set("eventDate", row.preferred_date);
    if (typeof row?.guests_total === "number") {
      qp.set("guests", String(row.guests_total));
    }
    return `/admin/events/menus/builder?${qp.toString()}`;
  }, [row]);

  const menuPrintHref = useMemo(() => {
    if (!linkedMenu?.id) return "";
    return `/admin/events/menus/print/${encodeURIComponent(linkedMenu.id)}`;
  }, [linkedMenu?.id]);

  const effectiveMenu = useMemo<DisplayEventMenu | null>(
    () => linkedMenu || buildMenuSnapshotFromMeta(row),
    [linkedMenu, row],
  );

  const effectiveMenuItems = useMemo(
    () => normalizeMenuItems(effectiveMenu?.items),
    [effectiveMenu?.items],
  );

  const effectiveMenuSections = useMemo(
    () => buildMenuSections(effectiveMenuItems),
    [effectiveMenuItems],
  );

  const bookingsHref = useMemo(() => {
    const qp = new URLSearchParams();
    if (row?.id) qp.set("inquiryId", row.id);
    if (row?.event_id) qp.set("eventId", row.event_id);
    return `/admin/events/bookings?${qp.toString()}`;
  }, [row]);

  const summaryItems = useMemo(() => {
    const confirmed = String(row?.status || "").trim().toLowerCase() === "confirmed";
    const serviceLinked = Boolean(row?.service_order_id);
    const menuLinked = Boolean(effectiveMenu?.id);
    const contactUpdated = Boolean(latestCommunication);
    const participantsEnabled = Boolean(row?.event_id);

    return [
      {
        key: "flow",
        label: "Flusso",
        value: flowStateLabel(row),
        ok: serviceLinked || confirmed || Boolean(row?.event_id),
      },
      {
        key: "service",
        label: "Servizio",
        value: serviceLinked ? "Collegato" : confirmed ? "Da aprire" : "Non pronto",
        ok: serviceLinked,
      },
      {
        key: "menu",
        label: "Menu",
        value: menuLinked ? "Presente" : "Da creare",
        ok: menuLinked,
      },
      {
        key: "contatto",
        label: "Contatto recente",
        value: contactUpdated ? "Presente" : "Da aggiornare",
        ok: contactUpdated,
      },
      {
        key: "partecipazioni",
        label: "Partecipazioni",
        value: participantsEnabled ? "Disponibili" : "Secondarie",
        ok: participantsEnabled,
      },
    ];
  }, [effectiveMenu?.id, latestCommunication, row]);

  const operationalChecklist = useMemo(() => {
    const hasContact = Boolean(row?.phone || row?.email);
    const hasDateTime = Boolean(row?.preferred_date && row?.preferred_time);
    const hasGuests = typeof row?.guests_total === "number" && row.guests_total > 0;
    const menuLinked = Boolean(effectiveMenu?.id);
    const confirmed = String(row?.status || "").trim().toLowerCase() === "confirmed";
    const serviceLinked = Boolean(row?.service_order_id);
    const registerLinked = Boolean(row?.event_id);

    return [
      {
        key: "contact",
        label: "Contatto cliente",
        ready: hasContact,
        text: hasContact ? "Telefono o email presenti" : "Manca un contatto",
      },
      {
        key: "date",
        label: "Data e ora",
        ready: hasDateTime,
        text: hasDateTime ? "Giorno e orario pronti" : "Data o ora da completare",
      },
      {
        key: "guests",
        label: "Coperti",
        ready: hasGuests,
        text: hasGuests ? `${row?.guests_total} coperti previsti` : "Coperti da definire",
      },
      {
        key: "menu",
        label: "Menu",
        ready: menuLinked,
        text: menuLinked ? "Menu collegato" : "Menu da creare",
      },
      {
        key: "service",
        label: "Servizio",
        ready: serviceLinked,
        text: serviceLinked
          ? "Servizio operativo collegato"
          : confirmed
            ? "Da collegare al servizio"
            : "Conferma prima l'evento",
      },
      {
        key: "register",
        label: "Registro presenze",
        ready: registerLinked,
        text: registerLinked ? "Registro disponibile" : "Da attivare solo se serve",
      },
    ];
  }, [effectiveMenu?.id, row]);

  const currentStatus = useMemo(() => {
    const s = String(row?.status || "").trim().toLowerCase();
    if (s === "contacted") return "contacted";
    if (s === "confirmed") return "confirmed";
    if (s === "cancelled" || s === "canceled") return "cancelled";
    if (s === "closed") return "closed";
    return "new";
  }, [row?.status]);

  const linkedCustomerId = useMemo(
    () => linkedCustomerIdFromMeta(row?.meta),
    [row?.meta],
  );

  const privacyAccepted = useMemo(
    () => row?.meta?.privacy_consent === true,
    [row?.meta],
  );

  const marketingConsent = useMemo(
    () => row?.meta?.marketing_consent === true,
    [row?.meta],
  );

  const setInquiryStatus = async (next: InquiryStatusUI) => {
    if (!row?.id || !row.restaurant_id) {
      setErr("Dati scheda non sufficienti per aggiornare lo stato.");
      return;
    }

    try {
      setActionBusy(next);
      setErr(null);

      const payload = await patchInquiryStatusEnterprise({
        id: row.id,
        restaurantId: row.restaurant_id,
        status: next,
      });

      const updatedRow = (payload?.inquiry ?? payload?.data ?? null) as InquiryDetail | null;
      const serviceOrderId = payload?.service_order_id
        ? String(payload.service_order_id)
        : null;

      if (updatedRow) {
        setRow((prev) => ({
          ...(prev || {}),
          ...updatedRow,
          service_order_id:
            serviceOrderId || updatedRow.service_order_id || prev?.service_order_id || null,
        }));
      } else {
        await reloadDetail();
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Errore aggiornamento stato.");
    } finally {
      setActionBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl print:max-w-none">
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between print:hidden">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/events/manage"
              className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-cyan-200"
            >
              <ArrowLeft className="h-4 w-4" />
              Torna alle schede evento
            </Link>

            <Link
              href="/admin/events/inquiries"
              className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-cyan-200"
            >
              <ArrowLeft className="h-4 w-4" />
              Torna alle richieste
            </Link>
          </div>

          <div className="mt-3 flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/15 to-emerald-500/10 shadow-[0_10px_30px_rgba(8,145,178,0.12)]">
              <Calendar className="h-5 w-5 text-cyan-100" />
            </div>

            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-200">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Scheda evento operativa
              </div>

              <h1 className="mt-3 text-2xl font-black text-slate-50">
                Scheda evento
              </h1>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusChipCls(
                    row?.status,
                  )}`}
                >
                  {statusLabel(row?.status)}
                </span>

                <span
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${eventOperationalChipCls(
                    row,
                  )}`}
                >
                  {eventOperationalLabel(row)}
                </span>

                <span
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${flowStateChipCls(
                    row,
                  )}`}
                >
                  {flowStateLabel(row)}
                </span>
              </div>

              <p className="mt-3 text-sm text-slate-400">
                Qui devi poter decidere e agire subito, senza girare in tondo.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2 text-sm text-slate-100 transition hover:bg-white/[0.08]"
          >
            <Printer className="h-4 w-4" />
            Stampa scheda
          </button>

          {linkedMenu?.id ? (
            <Link
              href={menuPrintHref}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100 transition hover:bg-emerald-500/15"
            >
              <Printer className="h-4 w-4" />
              Stampa menu
            </Link>
          ) : null}

          <Link
            href={menuBuilderHref}
            className="inline-flex items-center gap-2 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-sm text-violet-100 transition hover:bg-violet-500/15"
          >
            <UtensilsCrossed className="h-4 w-4" />
            {effectiveMenu ? "Modifica menu" : "Crea menu"}
          </Link>

          {row?.service_order_id ? (
            <Link
              href={`/admin/service-orders/${encodeURIComponent(
                row.service_order_id,
              )}`}
              className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-100 transition hover:bg-cyan-500/15"
            >
              <ExternalLink className="h-4 w-4" />
              Apri servizio
            </Link>
          ) : null}
        </div>
      </header>

      {loading ? (
        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-sm text-slate-400">
          Caricamento scheda evento…
        </div>
      ) : null}

      {!loading && err ? (
        <div className="rounded-3xl border border-rose-500/20 bg-rose-500/10 p-6 text-sm text-rose-100">
          {err}
        </div>
      ) : null}

      {!loading && !err && row ? (
        <div className="space-y-6">
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 print:hidden">
            <div className="mb-4 flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
              <ClipboardCheck className="h-4 w-4 text-slate-500" />
              Azioni rapide
            </div>

            <div className="flex flex-wrap gap-2">
              <ActionButton
                label="Prendi in carico"
                icon={<ClipboardCheck className="h-4 w-4" />}
                onClick={() => void setInquiryStatus("contacted")}
                disabled={actionBusy !== null || currentStatus === "contacted"}
                tone="primary"
              />

              <ActionButton
                label="Conferma"
                icon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() => void setInquiryStatus("confirmed")}
                disabled={actionBusy !== null || currentStatus === "confirmed"}
                tone="success"
              />

              <ActionButton
                label="Non accettata"
                icon={<XCircle className="h-4 w-4" />}
                onClick={() => void setInquiryStatus("cancelled")}
                disabled={actionBusy !== null || currentStatus === "cancelled"}
                tone="danger"
              />

              <ActionButton
                label="Chiudi"
                icon={<Archive className="h-4 w-4" />}
                onClick={() => void setInquiryStatus("closed")}
                disabled={actionBusy !== null || currentStatus === "closed"}
                tone="muted"
              />

              <ActionButton
                label="Riporta da richiamare"
                icon={<RefreshCw className="h-4 w-4" />}
                onClick={() => void setInquiryStatus("new")}
                disabled={actionBusy !== null || currentStatus === "new"}
                tone="warning"
              />

              <Link
                href={menuBuilderHref}
                className="inline-flex items-center gap-2 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-sm text-violet-100 transition hover:bg-violet-500/15"
              >
                <UtensilsCrossed className="h-4 w-4" />
                {effectiveMenu ? "Apri menu" : "Crea menu"}
              </Link>

              {row.event_id ? (
                <Link
                  href={bookingsHref}
                  className="inline-flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-100 transition hover:bg-amber-500/15"
                >
                  <ExternalLink className="h-4 w-4" />
                  Apri registro
                </Link>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-slate-400">
                  <ExternalLink className="h-4 w-4" />
                  Registro attivo solo con evento collegato
                </span>
              )}

              {row.service_order_id ? (
                <Link
                  href={`/admin/service-orders/${encodeURIComponent(
                    row.service_order_id,
                  )}`}
                  className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-500/15"
                >
                  <ExternalLink className="h-4 w-4" />
                  Apri servizio
                </Link>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-slate-400">
                  <ExternalLink className="h-4 w-4" />
                  Servizio disponibile dopo collegamento operativo
                </span>
              )}
            </div>

            {actionBusy ? (
              <div className="mt-3 text-xs text-slate-400">
                Aggiornamento stato in corso…
              </div>
            ) : null}
          </section>

          <section className="rounded-3xl border border-cyan-500/15 bg-gradient-to-br from-cyan-500/[0.06] via-white/[0.03] to-white/[0.02] p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <h2 className="text-2xl font-bold text-slate-50">
                  {row.full_name || "Cliente evento"}
                </h2>

                <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-300">
                  {row.preferred_date ? (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      {fmtDate(row.preferred_date)}
                    </span>
                  ) : null}

                  {row.preferred_time ? (
                    <span className="inline-flex items-center gap-1">
                      <Clock3 className="h-4 w-4" />
                      {row.preferred_time}
                    </span>
                  ) : null}

                  {typeof row.guests_total === "number" ? (
                    <span className="inline-flex items-center gap-1">
                      <Users2 className="h-4 w-4" />
                      {row.guests_total} coperti
                    </span>
                  ) : null}
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <InfoRow
                    label="Data evento"
                    value={fmtDate(row.preferred_date)}
                    tone="cyan"
                  />
                  <InfoRow
                    label="Orario"
                    value={row.preferred_time}
                    tone="amber"
                  />
                  <InfoRow
                    label="Coperti previsti"
                    value={row.guests_total}
                    tone="emerald"
                  />
                </div>

                <div className="mt-4 rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                    Prossimo passo operativo
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-100">
                    {nextOperationalStep(row)}
                  </div>
                  <div className="mt-2 text-sm leading-6 text-slate-300">
                    {flowStateText(row)}
                  </div>
                </div>
              </div>

              <div className="w-full max-w-md space-y-3">
                <div className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-300">
                  Scheda evento pronta per menu, sala e servizio.
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        Scheda cliente
                      </div>
                      <div className="mt-1 text-sm font-semibold text-slate-100">
                        {linkedCustomerId
                          ? "Cliente collegato al booking pubblico"
                          : "Cliente non ancora collegato"}
                      </div>
                    </div>

                    {linkedCustomerId ? (
                      <Link
                        href={`/admin/customers?customerId=${encodeURIComponent(linkedCustomerId)}`}
                        className="inline-flex items-center gap-2 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs font-medium text-violet-100 transition hover:bg-violet-500/15"
                      >
                        <ExternalLink className="h-4 w-4" />
                        Apri cliente
                      </Link>
                    ) : null}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-300">
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                      Privacy: {privacyAccepted ? "acquisita" : "non tracciata"}
                    </span>
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                      Marketing: {marketingConsent ? "consentito" : "non consentito"}
                    </span>
                  </div>

                  {linkedCustomerId ? (
                    <div className="mt-3 text-xs text-slate-500">
                      Cliente collegato.
                    </div>
                  ) : null}
                </div>

                <div className={`rounded-2xl border p-4 ${servicePanelCls(row)}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                        Presa in carico servizio
                      </div>
                      <div className="mt-1 text-sm font-semibold text-slate-100">
                        {serviceReadinessLabel(row)}
                      </div>
                    </div>

                    {row.service_order_id ? (
                      <span className="rounded-full border border-cyan-500/30 bg-cyan-500/15 px-2 py-0.5 text-[11px] text-cyan-100">
                        Collegato
                      </span>
                    ) : String(row.status || "").trim().toLowerCase() ===
                      "confirmed" ? (
                      <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-200">
                        Da aprire
                      </span>
                    ) : (
                      <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-slate-400">
                        Non collegato
                      </span>
                    )}
                  </div>

                  <div className="mt-3 text-sm leading-6 text-slate-300">
                    {serviceReadinessText(row)}
                  </div>

                  <div className="mt-3 rounded-2xl border border-white/10 bg-black/10 px-3 py-3 text-xs text-slate-400">
                    {row.service_order_id
                      ? `Riferimento servizio operativo: ${row.service_order_id}`
                      : "Appena l’evento viene agganciato al flusso operativo, qui comparirà il collegamento diretto al servizio."}
                  </div>

                  {row.service_order_id ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        href={`/admin/service-orders/${encodeURIComponent(
                          row.service_order_id,
                        )}`}
                        className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-100 transition hover:bg-cyan-500/15"
                      >
                        <ExternalLink className="h-4 w-4" />
                        Apri servizio
                      </Link>

                      <span className="inline-flex items-center rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-slate-400">
                        Evento già entrato nel flusso operativo
                      </span>
                    </div>
                  ) : (
                    <div className="mt-3">
                      <div className="inline-flex items-center rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-slate-400">
                        Nessun servizio operativo ancora collegato
                      </div>
                    </div>
                  )}
                </div>

                {latestCommunication ? (
                  <div className="rounded-2xl border border-fuchsia-500/15 bg-fuchsia-500/[0.06] p-4">
                    <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-fuchsia-200">
                      <MessageSquare className="h-3.5 w-3.5" />
                      Ultimo contatto utile
                    </div>

                    <div className="mt-2 flex items-center gap-2 flex-wrap">
                      <div className="text-sm font-semibold text-slate-100">
                        {latestCommunication.title}
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] ${directionChipCls(
                          latestCommunication.direction,
                        )}`}
                      >
                        {directionLabel(latestCommunication.direction)}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] ${communicationChannelChipCls(
                          latestCommunication.channel,
                        )}`}
                      >
                        {communicationChannelLabel(latestCommunication.channel)}
                      </span>
                    </div>

                    <div className="mt-2 line-clamp-3 text-sm leading-6 text-slate-200">
                      {latestCommunication.body}
                    </div>

                    <div className="mt-2 text-xs text-slate-400">
                      {latestCommunication.at
                        ? fmtDateTime(latestCommunication.at)
                        : "Data non disponibile"}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-slate-400">
                  Quadro operativo
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <div className="text-sm font-semibold text-slate-100">
                    {flowStateLabel(row)}
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] ${flowStateChipCls(
                      row,
                    )}`}
                  >
                    Stato flusso
                  </span>
                </div>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
                  {flowStateText(row)}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  href="/admin/events/inquiries"
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-slate-200 transition hover:bg-white/[0.07]"
                >
                  <ExternalLink className="h-4 w-4" />
                  Apri richieste
                </Link>

                <Link
                  href="/admin/events/manage"
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-slate-200 transition hover:bg-white/[0.07]"
                >
                  <ExternalLink className="h-4 w-4" />
                  Apri lista schede
                </Link>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {summaryItems.map((item) => (
                <div
                  key={item.key}
                  className={`rounded-2xl border p-4 ${summaryCardTone(item.ok)}`}
                >
                  <div className="text-[11px] uppercase tracking-[0.16em] opacity-80">
                    {item.label}
                  </div>
                  <div className="mt-1 text-sm font-semibold">{item.value}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-slate-400">
                  Checklist evento
                </div>
                <h2 className="mt-1 text-lg font-black text-slate-50">
                  Cosa manca prima del servizio
                </h2>
              </div>

              <Link
                href={menuBuilderHref}
                className="inline-flex items-center gap-2 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-sm text-violet-100 transition hover:bg-violet-500/15"
              >
                <UtensilsCrossed className="h-4 w-4" />
                {effectiveMenu ? "Controlla menu" : "Crea menu"}
              </Link>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {operationalChecklist.map((item) => (
                <div
                  key={item.key}
                  className={`rounded-2xl border p-4 ${
                    item.ready
                      ? "border-emerald-500/18 bg-emerald-500/[0.055]"
                      : "border-amber-500/18 bg-amber-500/[0.055]"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                        item.ready
                          ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-100"
                          : "border-amber-400/25 bg-amber-500/10 text-amber-100"
                      }`}
                    >
                      {item.ready ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Clock3 className="h-4 w-4" />
                      )}
                    </div>

                    <div>
                      <div className="text-sm font-black text-slate-50">
                        {item.label}
                      </div>
                      <div className="mt-1 text-sm leading-5 text-slate-300">
                        {item.text}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-3xl border border-emerald-500/15 bg-gradient-to-br from-emerald-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
              <div className="mb-4 text-xs uppercase tracking-[0.18em] text-emerald-200">
                Cliente e contatti
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <InfoRow label="Referente" value={row.full_name} tone="emerald" />
                <InfoRow label="Telefono" value={row.phone} tone="emerald" />
                <InfoRow label="Email" value={row.email} tone="emerald" />
                <InfoRow
                  label="Canale di arrivo"
                  value={communicationChannelLabel(row.source)}
                  tone="emerald"
                />
              </div>

              <div className="mt-4 flex flex-wrap gap-3 text-sm">
                {row.phone ? (
                  <a
                    href={`tel:${row.phone}`}
                    className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-slate-100 transition hover:bg-black/20"
                  >
                    <Phone className="h-4 w-4" />
                    Chiama cliente
                  </a>
                ) : null}

                {row.email ? (
                  <a
                    href={`mailto:${row.email}`}
                    className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-black/10 px-3 py-2 text-slate-100 transition hover:bg-black/20"
                  >
                    <Mail className="h-4 w-4" />
                    Invia email
                  </a>
                ) : null}
              </div>

              <div className="mt-4 rounded-2xl border border-white/10 bg-black/10 p-4 text-sm leading-6 text-slate-200 whitespace-pre-wrap">
                {String(row.message || "").trim() || "Nessuna nota disponibile."}
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-3xl border border-violet-500/15 bg-gradient-to-br from-violet-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
                <div className="mb-4 text-xs uppercase tracking-[0.18em] text-violet-200">
                  Dati del servizio
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <InfoRow label="Adulti" value={row.adults} tone="violet" />
                  <InfoRow label="Bambini" value={row.children} tone="violet" />
                  <InfoRow label="Totale coperti" value={row.guests_total} tone="violet" />
                  <InfoRow label="Aree" value={eventAreasText(row)} tone="violet" />
                  <InfoRow
                    label="Servizio operativo"
                    value={
                      row.service_order_id ? "Già collegato" : "Non ancora collegato"
                    }
                    tone="violet"
                  />
                </div>

                <div className="mt-4 rounded-2xl border border-white/10 bg-black/10 p-4 text-sm text-slate-300">
                  Qui trovi i dati essenziali per organizzare presa in carico, menu e servizio in sala.
                </div>
              </div>

              <div className="rounded-3xl border border-amber-500/15 bg-gradient-to-br from-amber-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="text-xs uppercase tracking-[0.18em] text-amber-200">
                      Registro presenze
                    </div>
                    <div className="mt-2 text-sm font-semibold text-slate-100">
                      {bookingsAreaLabel(row)}
                    </div>
                    <div className="mt-2 text-sm leading-6 text-slate-300">
                      {bookingsAreaText(row)}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    {row.event_id ? (
                      <Link
                        href={bookingsHref}
                        className="inline-flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-100 transition hover:bg-amber-500/15"
                      >
                        <ExternalLink className="h-4 w-4" />
                        Apri registro
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-slate-400">
                        <ExternalLink className="h-4 w-4" />
                        Attive solo con evento collegato
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-violet-500/15 bg-gradient-to-br from-violet-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
            <div className="mb-4 inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-violet-200">
              <UtensilsCrossed className="h-4 w-4" />
              Menu collegato
            </div>

            {menuLoading ? (
              <div className="rounded-2xl border border-white/10 bg-black/10 p-4 text-sm text-slate-400">
                Caricamento menu collegato…
              </div>
            ) : menuError ? (
              <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100">
                {menuError}
              </div>
            ) : effectiveMenu ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-emerald-500/15 bg-emerald-500/[0.06] p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="text-lg font-semibold text-slate-50">
                          {effectiveMenu.name || "Menu evento"}
                        </div>

                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-200">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {effectiveMenu.fromMetaSnapshot
                            ? "Menu da preventivo"
                            : "Menu collegato"}
                        </span>
                      </div>

                      <div className="mt-1 text-xs text-slate-400">
                        Ultimo aggiornamento: {fmtDateTime(effectiveMenu.updated_at)}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {linkedMenu?.id ? (
                        <Link
                          href={menuPrintHref}
                          className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100 transition hover:bg-emerald-500/15"
                        >
                          <Printer className="h-4 w-4" />
                          Stampa menu
                        </Link>
                      ) : null}

                      <Link
                        href={menuBuilderHref}
                        className="inline-flex items-center gap-2 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-sm text-violet-100 transition hover:bg-violet-500/15"
                      >
                        <Pencil className="h-4 w-4" />
                        Apri o modifica menu
                      </Link>
                    </div>
                  </div>
                </div>

                {String(effectiveMenu.notes || "").trim() ? (
                  <div className="rounded-2xl border border-violet-500/15 bg-black/10 p-4 whitespace-pre-wrap text-sm leading-6 text-slate-200">
                    {effectiveMenu.notes}
                  </div>
                ) : null}

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="mb-3 text-sm font-semibold text-slate-200">
                    Menu previsto
                  </div>

                  {effectiveMenuSections.length ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {effectiveMenuSections.map((section) => (
                        <div
                          key={`event-menu-section:${section.title}`}
                          className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3"
                        >
                          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-violet-100">
                            {section.title}
                          </div>

                          <div className="mt-2 space-y-1.5 text-sm leading-5 text-slate-300">
                            {section.items.map((item, idx) => (
                              <div key={`event-menu-item:${section.title}:${idx}`}>
                                {item}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-sm text-slate-500">
                      Nessuna portata disponibile nel menu collegato.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-black/10 p-4 text-sm text-slate-400">
                Nessun menu collegato a questa scheda evento. Puoi crearne uno
                subito dal pulsante in alto.
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-fuchsia-500/15 bg-gradient-to-br from-fuchsia-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
            <div className="mb-4 inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-fuchsia-200">
              <MessageSquare className="h-4 w-4" />
              Storico contatti
            </div>

            {communications.length ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-4">
                  <InfoRow
                    label="Totale voci"
                    value={communicationStats.total}
                    tone="violet"
                  />
                  <InfoRow
                    label="Cliente → locale"
                    value={communicationStats.incoming}
                    tone="emerald"
                  />
                  <InfoRow
                    label="Locale → cliente"
                    value={communicationStats.outgoing}
                    tone="cyan"
                  />
                  <InfoRow
                    label="Note interne"
                    value={communicationStats.notes}
                    tone="amber"
                  />
                </div>

                <div className="space-y-3">
                  {communications.map((item) => {
                    const isLatest = latestCommunication?.key === item.key;

                    return (
                      <div
                        key={item.key}
                        className={`rounded-2xl border p-4 ${
                          isLatest
                            ? "border-fuchsia-500/20 bg-fuchsia-500/[0.06]"
                            : directionCardCls(item.direction)
                        }`}
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <div className="text-sm font-semibold text-slate-100">
                                {item.title}
                              </div>

                              <span
                                className={`rounded-full border px-2 py-0.5 text-[11px] ${directionChipCls(
                                  item.direction,
                                )}`}
                              >
                                {directionLabel(item.direction)}
                              </span>

                              <span
                                className={`rounded-full border px-2 py-0.5 text-[11px] ${communicationChannelChipCls(
                                  item.channel,
                                )}`}
                              >
                                {communicationChannelLabel(item.channel)}
                              </span>

                              {isLatest ? (
                                <span className="rounded-full border border-fuchsia-500/20 bg-fuchsia-500/10 px-2 py-0.5 text-[11px] text-fuchsia-100">
                                  Ultimo contatto
                                </span>
                              ) : null}
                            </div>

                            <div className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-200">
                              {item.body}
                            </div>
                          </div>

                          <div className="shrink-0 text-xs text-slate-500">
                            {item.at ? fmtDateTime(item.at) : "Data non disponibile"}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-black/10 p-4 text-sm text-slate-400">
                Nessuno storico contatti strutturato disponibile. In questa prima
                versione vedi richiesta iniziale, eventuali note e aggiornamenti principali.
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
              <div className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-400">
                Aggiornamenti
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <InfoRow label="Creata il" value={fmtDateTime(row.created_at)} />
                <InfoRow label="Aggiornata il" value={fmtDateTime(row.updated_at)} />
                <InfoRow label="Stato attuale" value={statusLabel(row.status)} />
                <InfoRow
                  label="Canale di arrivo"
                  value={communicationChannelLabel(row.source)}
                />
              </div>

              <p className="mt-4 text-sm leading-6 text-slate-400">
                I riferimenti tecnici restano nel sistema, ma qui teniamo solo
                quello che serve per lavorare l'evento.
              </p>
            </section>
        </div>
      ) : null}
    </div>
  );
}
