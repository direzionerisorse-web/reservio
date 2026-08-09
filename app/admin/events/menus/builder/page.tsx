
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import {
  ArrowLeft,
  FileText,
  Printer,
  UtensilsCrossed,
  Save,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  UserPlus2,
  FileDown,
  Mail,
  MessageCircle,
  Calculator,
  WalletCards,
  BadgeEuro,
} from "lucide-react";

type MenuTemplate = {
  id: string;
  name: string;
  notes: string;
  items: string[];
};

function normalizeSavedMenuTemplate(value: unknown): MenuTemplate | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const id = String(row.id ?? "").trim();
  const name = String(row.name ?? "").trim();
  if (!id || !name) return null;

  return {
    id,
    name,
    notes: String(row.notes ?? "").trim(),
    items: Array.isArray(row.items)
      ? row.items.map((item) => String(item ?? "").trim()).filter(Boolean)
      : [],
  };
}

type EventInquiryRow = {
  id: string;
  restaurant_id: string;
  full_name?: string | null;
  phone?: string | null;
  email?: string | null;
  preferred_date?: string | null;
  preferred_time?: string | null;
  adults?: number | null;
  children?: number | null;
  guests_total?: number | null;
  status?: string | null;
  message?: string | null;
  created_at?: string | null;
};

type RestaurantProfile = {
  id?: string | null;
  name?: string | null;
  public_display_name?: string | null;
  logo_url?: string | null;
  email?: string | null;
  phone?: string | null;
};

type RestaurantProfileApiResponse = {
  ok?: boolean;
  restaurant?: RestaurantProfile;
  profile?: RestaurantProfile;
  data?: RestaurantProfile;
  error?: string;
  message?: string;
};

type EventInquiriesListApiResponse = {
  ok?: boolean;
  rows?: unknown[];
  items?: unknown[];
  data?: unknown[];
  error?: string;
  reason?: string;
  message?: string;
};

type AdminEventInquiryApiResponse = {
  ok?: boolean;
  item?: EventInquiryRow;
  inquiry?: EventInquiryRow;
  data?: EventInquiryRow;
  error?: string;
  message?: string;
};

type QuickEventInquiryApiResponse = {
  ok?: boolean;
  item?: EventInquiryRow;
  inquiry?: EventInquiryRow;
  data?: EventInquiryRow;
  error?: string;
  message?: string;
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

type MenuSection = {
  title: string;
  items: string[];
};

const MENU_CATEGORY_DEFS = [
  {
    key: "antipasti",
    title: "Antipasti / entrée",
    placeholder: "Entrée di benvenuto\nAntipasto servito",
  },
  { key: "primi", title: "Primi piatti", placeholder: "Trofie al ragù" },
  { key: "secondi", title: "Secondi piatti", placeholder: "Secondo principale" },
  { key: "contorni", title: "Contorni", placeholder: "Verdure di stagione" },
  { key: "dessert", title: "Dessert / frutta", placeholder: "Tiramisù della casa" },
  { key: "bevande", title: "Bevande", placeholder: "Acqua, vino e caffè" },
] as const;

type MenuCategoryKey = (typeof MENU_CATEGORY_DEFS)[number]["key"];
type MenuCategoryDraft = Record<MenuCategoryKey, string>;

const EMPTY_MENU_CATEGORY_DRAFT: MenuCategoryDraft = {
  antipasti: "",
  primi: "",
  secondi: "",
  contorni: "",
  dessert: "",
  bevande: "",
};

const MENU_TEMPLATES: MenuTemplate[] = [
  {
    id: "menu-evento-classico",
    name: "Menu Evento Classico",
    notes: "Menu equilibrato, adatto a gruppi familiari e ricorrenze.",
    items: [
      "Antipasto misto della casa",
      "Primo stagionale",
      "Secondo con contorno",
      "Dessert",
      "Acqua, vino e caffè",
    ],
  },
  {
    id: "menu-battesimo",
    name: "Menu Battesimo / Comunione",
    notes: "Struttura elegante ma gestibile, con servizio fluido.",
    items: [
      "Entrée di benvenuto",
      "Antipasto servito",
      "Due primi",
      "Secondo principale",
      "Torta / dessert finale",
    ],
  },
  {
    id: "menu-azienda",
    name: "Menu Aziendale",
    notes: "Pensato per tempi chiari, servizio ordinato e proposta sobria.",
    items: [
      "Antipasto leggero",
      "Primo unico o doppio primo",
      "Secondo rapido da servizio",
      "Dessert compatto",
      "Bevande concordate",
    ],
  },
  {
    id: "menu-degustazione-premium",
    name: "Menu Degustazione Premium",
    notes: "Per occasioni dove il menu è parte centrale dell’esperienza.",
    items: [
      "Percorso antipasti",
      "Primo signature",
      "Secondo premium",
      "Dessert dedicato",
      "Abbinamento vini opzionale",
    ],
  },
];

function safeValue(v: string | null) {
  return String(v || "").trim();
}

function safeProfileValue(v: unknown) {
  return String(v || "").trim();
}

function safeOneLine(v: unknown) {
  return String(v || "")
    .replace(/\s+/g, " ")
    .trim();
}

function safeNullableString(v: unknown): string | null {
  const s = safeOneLine(v);
  return s ? s : null;
}

function safeNullableNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;

  if (typeof v === "string") {
    const n = Number(v.replace(",", ".").trim());
    return Number.isFinite(n) ? n : null;
  }

  return null;
}

function formatShortDate(value: string | null | undefined) {
  const raw = safeOneLine(value);
  if (!raw) return "Data da definire";

  const date = new Date(`${raw}T12:00:00`);
  if (Number.isNaN(date.getTime())) return raw;

  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatShortTime(value: string | null | undefined) {
  const raw = safeOneLine(value);
  if (!raw) return "Ora da definire";

  const match = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return raw;

  return `${String(match[1]).padStart(2, "0")}:${match[2]}`;
}

function statusLabel(status: string | null | undefined) {
  const s = safeOneLine(status).toLowerCase();

  if (s === "contacted") return "In lavorazione";
  if (s === "confirmed") return "Confermata";
  if (s === "closed") return "Chiusa";
  if (s === "cancelled" || s === "canceled") return "Annullata";

  return "Da seguire";
}

function normalizeInquiryFromList(value: unknown): EventInquiryRow | null {
  if (!value || typeof value !== "object") return null;

  const row = value as Record<string, unknown>;
  const id = safeNullableString(row.id);
  const restaurantId = safeNullableString(row.restaurant_id ?? row.restaurantId);

  if (!id || !restaurantId) return null;

  return {
    id,
    restaurant_id: restaurantId,
    full_name: safeNullableString(row.full_name ?? row.fullName),
    phone: safeNullableString(row.phone),
    email: safeNullableString(row.email),
    preferred_date: safeNullableString(row.preferred_date ?? row.preferredDate),
    preferred_time: safeNullableString(row.preferred_time ?? row.preferredTime),
    adults: safeNullableNumber(row.adults),
    children: safeNullableNumber(row.children),
    guests_total: safeNullableNumber(row.guests_total ?? row.guestsTotal),
    status: safeNullableString(row.status),
    message: safeNullableString(row.message),
    created_at: safeNullableString(row.created_at ?? row.createdAt),
  };
}

function inferGuestBreakdown(input: {
  adults?: number | string | null;
  children?: number | string | null;
  guestsTotal?: number | string | null;
}) {
  const adultValue = safeNullableNumber(input.adults);
  const childValue = safeNullableNumber(input.children);
  const totalValue = safeNullableNumber(input.guestsTotal);

  const hasAdults = adultValue !== null && adultValue >= 0;
  const hasChildren = childValue !== null && childValue >= 0;
  const hasTotal = totalValue !== null && totalValue > 0;

  const adults = hasAdults
    ? adultValue
    : hasTotal && hasChildren
      ? Math.max(0, totalValue - childValue)
      : hasTotal
        ? totalValue
        : 0;

  const children = hasChildren
    ? childValue
    : hasTotal && hasAdults
      ? Math.max(0, totalValue - adultValue)
      : 0;

  const total = Math.max(
    0,
    hasTotal ? totalValue : adults + children,
  );

  return {
    adults: Math.max(0, Math.round(adults)),
    children: Math.max(0, Math.round(children)),
    total: Math.max(0, Math.round(total)),
  };
}

function sortInquiryOptions(a: EventInquiryRow, b: EventInquiryRow) {
  const dateA = safeOneLine(a.preferred_date) || "9999-12-31";
  const dateB = safeOneLine(b.preferred_date) || "9999-12-31";

  if (dateA !== dateB) return dateA.localeCompare(dateB);

  const timeA = safeOneLine(a.preferred_time);
  const timeB = safeOneLine(b.preferred_time);

  if (timeA !== timeB) return timeA.localeCompare(timeB);

  return safeOneLine(a.full_name).localeCompare(safeOneLine(b.full_name));
}

function parseNonNegativeInt(value: string) {
  const n = Number.parseInt(String(value || "").trim(), 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function parseMoneyValue(value: string) {
  const normalized = String(value || "")
    .trim()
    .replace(/\./g, "")
    .replace(",", ".");

  const n = Number(normalized);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function formatEuro(value: number) {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

function normalizeMenuItems(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  const flat: string[] = [];
  for (const item of value) {
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (trimmed) flat.push(trimmed);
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
          const trimmed = nested.trim();
          if (trimmed) flat.push(trimmed);
        }
      }
    }
  }

  return flat;
}

function syncBuilderUrl(params: {
  templateId: string;
  mode: string;
  eventSheetId: string;
  clientName: string;
  eventDate: string;
  guests: string;
  adults: string;
  children: string;
  adultPrice: string;
  childPrice: string;
}) {
  if (typeof window === "undefined") return;

  const qp = new URLSearchParams();
  if (params.templateId) qp.set("template", params.templateId);
  if (params.mode) qp.set("mode", params.mode);
  if (params.eventSheetId) qp.set("eventSheetId", params.eventSheetId);
  if (params.clientName) qp.set("clientName", params.clientName);
  if (params.eventDate) qp.set("eventDate", params.eventDate);
  if (params.guests) qp.set("guests", params.guests);
  if (params.adults) qp.set("adults", params.adults);
  if (params.children) qp.set("children", params.children);
  if (params.adultPrice) qp.set("adultPrice", params.adultPrice);
  if (params.childPrice) qp.set("childPrice", params.childPrice);

  const next = `/admin/events/menus/builder?${qp.toString()}`;
  window.history.replaceState({}, "", next);
}

function formatEventDate(value: string) {
  const raw = value.trim();
  if (!raw) return "Da definire";

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;

  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function normalizePhoneForShare(phoneRaw: string | null | undefined) {
  const raw = String(phoneRaw || "").trim();
  if (!raw) return "";

  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return "";

  if (raw.startsWith("+")) return digits;
  if (digits.startsWith("39")) return digits;
  return `39${digits}`;
}

function getWhatsAppShareHref(phoneRaw: string | null | undefined, text: string) {
  const phone = normalizePhoneForShare(phoneRaw);
  if (!phone) return "";

  return `https://wa.me/${phone}?text=${encodeURIComponent(text.trim())}`;
}

function getMailShareHref(
  emailRaw: string | null | undefined,
  subject: string,
  body: string,
) {
  const email = String(emailRaw || "").trim();
  if (!email) return "";

  const qp = new URLSearchParams();
  qp.set("subject", subject.trim());
  qp.set("body", body.trim());

  return `mailto:${email}?${qp.toString()}`;
}

function sanitizeFileName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9-_ ]+/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .toLowerCase();
}

function inferSectionTitle(item: string) {
  const normalized = item.toLowerCase();

  const explicitSection = item.match(
    /^([A-Za-zÀ-ÿ0-9 '&/.-]{2,40})\s*:\s+(.+)$/,
  );
  if (explicitSection) {
    const possibleTitle = explicitSection[1]?.trim();
    if (possibleTitle && possibleTitle.split(/\s+/).length <= 4) {
      return possibleTitle;
    }
  }

  if (
    normalized.includes("entrée") ||
    normalized.includes("entree") ||
    normalized.includes("benvenuto")
  ) {
    return "Entrée";
  }

  if (normalized.includes("antipast")) return "Antipasti";

  if (
    normalized.includes("prim") ||
    normalized.includes("risotto") ||
    normalized.includes("pasta")
  ) {
    return "Primi";
  }

  if (
    normalized.includes("second") ||
    normalized.includes("arrosto") ||
    normalized.includes("grigli") ||
    normalized.includes("filetto") ||
    normalized.includes("maial") ||
    normalized.includes("manzo") ||
    normalized.includes("pesce")
  ) {
    return "Secondi";
  }

  if (
    normalized.includes("contorno") ||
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
    return "Dessert";
  }

  if (
    normalized.includes("vino") ||
    normalized.includes("bevande") ||
    normalized.includes("acqua") ||
    normalized.includes("caff") ||
    normalized.includes("drink")
  ) {
    return "Bevande";
  }

  return "Proposta menu";
}

function normalizeSectionItem(item: string) {
  const explicitSection = item.match(
    /^([A-Za-zÀ-ÿ0-9 '&/.-]{2,40})\s*:\s+(.+)$/,
  );

  if (explicitSection) {
    const content = explicitSection[2]?.trim();
    return content || item.trim();
  }

  return item.trim();
}

function menuCategoryKeyFromSectionTitle(title: string): MenuCategoryKey | null {
  const normalized = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (normalized.includes("entree") || normalized.includes("benvenuto")) {
    return "antipasti";
  }

  if (normalized.includes("antipast")) return "antipasti";
  if (normalized.includes("prim")) return "primi";
  if (normalized.includes("second")) return "secondi";
  if (normalized.includes("contorn")) return "contorni";
  if (
    normalized.includes("dessert") ||
    normalized.includes("dolc") ||
    normalized.includes("frutta")
  ) {
    return "dessert";
  }
  if (
    normalized.includes("bevand") ||
    normalized.includes("vino") ||
    normalized.includes("acqua") ||
    normalized.includes("caffe")
  ) {
    return "bevande";
  }

  return null;
}

function menuCategoryDraftFromItems(items: string[]): MenuCategoryDraft {
  const draft: MenuCategoryDraft = { ...EMPTY_MENU_CATEGORY_DRAFT };

  for (const rawItem of items) {
    const trimmed = rawItem.trim();
    if (!trimmed) continue;

    const title = inferSectionTitle(trimmed);
    const item = normalizeSectionItem(trimmed);
    const line = item.trim();
    if (!line) continue;

    const key = menuCategoryKeyFromSectionTitle(title);

    if (key) {
      draft[key] = [draft[key], line].filter(Boolean).join("\n");
    } else {
      draft.primi = [draft.primi, line].filter(Boolean).join("\n");
    }
  }

  return draft;
}

function menuSectionsFromCategoryDraft(draft: MenuCategoryDraft): MenuSection[] {
  return MENU_CATEGORY_DEFS.flatMap((category) => {
    const items = draft[category.key]
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);

    return items.length ? [{ title: category.title, items }] : [];
  });
}

function cleanItemsFromCategoryDraft(draft: MenuCategoryDraft) {
  return menuSectionsFromCategoryDraft(draft).flatMap((section) =>
    section.items.map((item) => `${section.title}: ${item}`),
  );
}

async function fetchImageAsBytes(url: string): Promise<{
  data: Uint8Array;
  type: "png" | "jpg" | "gif" | "bmp";
} | null> {
  const cleanUrl = url.trim();
  if (!cleanUrl) return null;

  try {
    const response = await fetch(cleanUrl);
    if (!response.ok) return null;

    const contentType = response.headers.get("content-type") || "";
    const buffer = await response.arrayBuffer();

    let type: "png" | "jpg" | "gif" | "bmp" = "png";

    if (contentType.includes("jpeg") || contentType.includes("jpg")) type = "jpg";
    else if (contentType.includes("gif")) type = "gif";
    else if (contentType.includes("bmp")) type = "bmp";
    else type = "png";

    return {
      data: new Uint8Array(buffer),
      type,
    };
  } catch {
    return null;
  }
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function pickRestaurantProfileFromPayload(
  payload: RestaurantProfileApiResponse | null,
): RestaurantProfile | null {
  const candidate =
    payload?.restaurant || payload?.profile || payload?.data || null;

  if (!candidate) return null;

  return {
    id: candidate.id ?? null,
    name: candidate.name ?? null,
    public_display_name: candidate.public_display_name ?? null,
    logo_url: candidate.logo_url ?? null,
    email: candidate.email ?? null,
    phone: candidate.phone ?? null,
  };
}

async function loadRestaurantProfile(input: {
  restaurantId: string;
}): Promise<RestaurantProfile | null> {
  const restaurantId = input.restaurantId.trim();
  if (!restaurantId) return null;

  const qp = new URLSearchParams();
  qp.set("restaurantId", restaurantId);

  const res = await fetch(`/api/admin/restaurant-profile?${qp.toString()}`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: {
      "x-restaurant-id": restaurantId,
    },
  });

  const payload = (await res.json().catch(() => null)) as
    | RestaurantProfileApiResponse
    | null;

  if (!res.ok || payload?.ok === false) return null;

  return pickRestaurantProfileFromPayload(payload);
}

function pickEventInquiryFromApiPayload(
  payload: AdminEventInquiryApiResponse | QuickEventInquiryApiResponse | null,
): EventInquiryRow | null {
  const candidate = payload?.item || payload?.inquiry || payload?.data || null;

  if (!candidate?.id || !candidate.restaurant_id) return null;

  return {
    id: String(candidate.id),
    restaurant_id: String(candidate.restaurant_id),
    full_name: candidate.full_name ?? null,
    phone: candidate.phone ?? null,
    email: candidate.email ?? null,
    preferred_date: candidate.preferred_date ?? null,
    preferred_time: candidate.preferred_time ?? null,
    adults: candidate.adults ?? null,
    children: candidate.children ?? null,
    guests_total:
      typeof candidate.guests_total === "number"
        ? candidate.guests_total
        : null,
    status: candidate.status ?? null,
    message: candidate.message ?? null,
    created_at: candidate.created_at ?? null,
  };
}

async function loadEventInquiryFromApi(id: string): Promise<EventInquiryRow> {
  const cleanId = id.trim();

  if (!cleanId) {
    throw new Error("Scheda evento non valida.");
  }

  const res = await fetch(
    `/api/admin/event-inquiries/${encodeURIComponent(cleanId)}`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    },
  );

  const payload = (await res.json().catch(() => null)) as
    | AdminEventInquiryApiResponse
    | null;

  if (!res.ok || payload?.ok === false) {
    throw new Error(
      String(
        payload?.error ||
          payload?.message ||
          `Lettura scheda evento non riuscita (${res.status}).`,
      ),
    );
  }

  const inquiry = pickEventInquiryFromApiPayload(payload);

  if (!inquiry) {
    throw new Error("Scheda evento non trovata o non leggibile.");
  }

  return inquiry;
}

async function loadEventInquiriesList(input: {
  restaurantId: string;
}): Promise<EventInquiryRow[]> {
  const restaurantId = input.restaurantId.trim();
  if (!restaurantId) return [];

  const qs = new URLSearchParams({ restaurantId });

  const res = await fetch(`/api/events/manage?${qs.toString()}`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: {
      "x-restaurant-id": restaurantId,
    },
  });

  const payload = (await res.json().catch(() => null)) as
    | EventInquiriesListApiResponse
    | null;

  if (!res.ok || payload?.ok === false) {
    throw new Error(
      payload?.reason ||
        payload?.error ||
        payload?.message ||
        "Richieste evento non leggibili.",
    );
  }

  const rawRows = Array.isArray(payload?.rows)
    ? payload.rows
    : Array.isArray(payload?.items)
      ? payload.items
      : Array.isArray(payload?.data)
        ? payload.data
        : [];

  return rawRows
    .map((item) => normalizeInquiryFromList(item))
    .filter((item): item is EventInquiryRow => item !== null)
    .sort(sortInquiryOptions);
}

async function createQuickEventInquiryFromApi(input: {
  restaurantId: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  preferredDate: string | null;
  preferredTime: string | null;
  adults: number;
  children: number;
  message: string | null;
}): Promise<EventInquiryRow> {
  const res = await fetch("/api/public/event-inquiries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      restaurant_id: input.restaurantId,
      full_name: input.fullName,
      phone: input.phone,
      email: input.email,
      preferred_date: input.preferredDate,
      preferred_time: input.preferredTime,
      adults: input.adults,
      children: input.children,
      guests_total: input.adults + input.children,
      message: input.message,
      status: "new",
      source: "manual_builder",
    }),
  });

  const payload = (await res.json().catch(() => null)) as
    | QuickEventInquiryApiResponse
    | null;

  if (!res.ok || payload?.ok === false) {
    throw new Error(
      String(
        payload?.error ||
          payload?.message ||
          `Creazione scheda evento non riuscita (${res.status}).`,
      ),
    );
  }

  const inquiry = pickEventInquiryFromApiPayload(payload);

  if (!inquiry) {
    throw new Error("Scheda evento creata ma risposta non leggibile.");
  }

  return inquiry;
}

function buildPdfPrintHtml(params: {
  restaurantName: string;
  logoUrl: string;
  menuName: string;
  clientName: string;
  eventDate: string;
  guests: string;
  adultPrice: string;
  childPrice: string;
  adults: string;
  children: string;
  quoteTotal: string;
  deposit: string;
  balance: string;
  notes: string;
  sections: MenuSection[];
}) {
  const menuName = escapeHtml(params.menuName || "Menu evento");
  const clientName = escapeHtml(params.clientName || "Cliente da definire");
  const eventDate = escapeHtml(params.eventDate || "Da definire");
  const guests = escapeHtml(params.guests || "Da definire");
  const adultPrice = escapeHtml(params.adultPrice || "Da definire");
  const childPrice = escapeHtml(params.childPrice || "Da definire");
  const adults = escapeHtml(params.adults || "0");
  const children = escapeHtml(params.children || "0");
  const quoteTotal = escapeHtml(params.quoteTotal || "Da definire");
  const deposit = escapeHtml(params.deposit || "Nessun acconto indicato");
  const balance = escapeHtml(params.balance || "Da definire");
  const notes = escapeHtml(params.notes || "");
  const logoUrl = params.logoUrl.trim();
  const restaurantName = escapeHtml(params.restaurantName || "Il tuo ristorante");
  const menuLineCount =
    params.sections.reduce((total, section) => total + section.items.length, 0) +
    (params.notes
      ? params.notes.split(/\r?\n/).filter((line) => line.trim()).length
      : 0);
  const densityClass =
    menuLineCount >= 24
      ? "density-ultra"
      : menuLineCount >= 15
        ? "density-tight"
        : menuLineCount >= 9
          ? "density-compact"
          : "density-comfort";

  const shouldShowQuote =
    params.quoteTotal !== "Da definire" ||
    params.adultPrice !== "Da definire" ||
    params.childPrice !== "Da definire" ||
    params.deposit !== "Nessun acconto indicato" ||
    params.balance !== "Da definire";

  const notesBlock = notes
    ? `
      <section class="notes-card">
        <div class="notes-text">${notes.replace(/\n/g, "<br/>")}</div>
      </section>
    `
    : "";

  const sectionsBlock = params.sections.length
    ? params.sections
        .map((section) => {
          const title = escapeHtml(section.title);
          const items = section.items
            .map((item) => `<li>${escapeHtml(item)}</li>`)
            .join("");

          return `
            <section class="menu-section">
              <div class="menu-section-title">${title}</div>
              <ul class="menu-list">
                ${items}
              </ul>
            </section>
          `;
        })
        .join("")
    : `
      <section class="empty-menu">
        Nessuna voce menu inserita.
      </section>
    `;

  const quoteBlock = shouldShowQuote
    ? `
      <section class="quote-card">
        <div class="quote-title">Condizioni economiche</div>

        <div class="quote-row">
          <span>Adulti</span>
          <strong>${adults} × ${adultPrice}</strong>
        </div>

        <div class="quote-row">
          <span>Bambini</span>
          <strong>${children} × ${childPrice}</strong>
        </div>

        ${
          params.deposit !== "Nessun acconto indicato"
            ? `
              <div class="quote-row">
                <span>Acconto</span>
                <strong>${deposit}</strong>
              </div>

              <div class="quote-row">
                <span>Saldo</span>
                <strong>${balance}</strong>
              </div>
            `
            : ""
        }

        <div class="quote-total">
          <span>Totale proposta</span>
          <span>${quoteTotal}</span>
        </div>
      </section>
    `
    : "";

  return `
<!DOCTYPE html>
<html lang="it">
  <head>
    <meta charset="utf-8" />
    <title>${menuName}</title>
    <style>
      @page {
        size: A4;
        margin: 7mm;
      }

      * {
        box-sizing: border-box;
      }

      html,
      body {
        padding: 0;
        margin: 0;
        background: #ffffff;
        color: #0f172a;
        font-family: Inter, "Segoe UI", Arial, sans-serif;
      }

      body {
        padding: 0;
      }

      .sheet {
        width: 100%;
        max-width: 760px;
        margin: 0 auto;
        background: #ffffff;
        border: 1px solid #edf0f4;
        border-radius: 4px;
        overflow: hidden;
      }

      .hero {
        padding: 10px 34px 8px;
        background: #ffffff;
        text-align: center;
      }

      .logo-stage {
        margin: 0 auto 6px;
        min-height: 54px;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .brand-logo {
        width: 210px;
        max-width: 64%;
        max-height: 54px;
        object-fit: contain;
      }

      .brand-fallback {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 190px;
        min-height: 44px;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        background: #ffffff;
        font-size: 11px;
        letter-spacing: 0.14em;
        font-weight: 800;
        color: #0f172a;
      }

      .restaurant-name {
        margin-top: 0;
        font-size: 11px;
        font-weight: 800;
        color: #0f172a;
      }

      .proposal-title {
        margin-top: 8px;
        font-size: 12px;
        line-height: 1.18;
        font-weight: 700;
        color: #0f172a;
      }

      .menu-title {
        margin-top: 5px;
      }

      .menu-title h1 {
        margin: 0;
        font-size: 15px;
        line-height: 1.18;
        letter-spacing: 0;
        font-weight: 700;
        color: #0f172a;
      }

      .meta-grid {
        display: flex;
        justify-content: center;
        gap: 10px;
        padding: 7px 34px 5px;
        border-top: 1px solid #edf0f4;
        border-bottom: 1px solid #edf0f4;
        color: #475569;
        font-size: 10px;
      }

      .meta-card {
        display: inline;
      }

      .meta-label {
        display: inline;
        font-weight: 700;
        color: #334155;
      }

      .meta-value {
        display: inline;
        color: #475569;
        font-weight: 500;
      }

      .content {
        padding: 12px 48px 10px;
      }

      .content-title {
        display: none;
      }

      .notes-card {
        max-width: 78%;
        border: 0;
        background: transparent;
        padding: 0;
        margin: 0 auto 14px;
        text-align: center;
      }

      .section-label {
        font-size: 8px;
        font-weight: 800;
        letter-spacing: 0.08em;
        color: #64748b;
        margin-bottom: 5px;
      }

      .notes-text {
        font-size: 10.5px;
        line-height: 1.45;
        color: #475569;
        text-align: center;
      }

      .menu-section {
        break-inside: avoid;
        border-top: 1px solid #edf0f4;
        padding-top: 8px;
        margin-top: 8px;
        text-align: center;
      }

      .menu-section:first-of-type {
        margin-top: 0;
      }

      .menu-section-title {
        display: block;
        padding-bottom: 0;
        border-bottom: 0;
        color: #0f172a;
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }

      .menu-list {
        list-style: none;
        margin: 5px 0 0;
        padding: 0;
      }

      .menu-list li {
        margin-bottom: 3px;
        color: #1e293b;
        font-size: 11.2px;
        line-height: 1.3;
      }

      .density-compact .notes-text,
      .density-compact .menu-list li {
        font-size: 10.7px;
        line-height: 1.18;
        margin-bottom: 2px;
      }

      .density-tight .notes-text,
      .density-tight .menu-list li {
        font-size: 9.7px;
        line-height: 1.12;
        margin-bottom: 1px;
      }

      .density-tight .menu-section {
        padding-top: 5px;
        margin-top: 5px;
      }

      .density-ultra .notes-text,
      .density-ultra .menu-list li {
        font-size: 8.8px;
        line-height: 1.08;
        margin-bottom: 0;
      }

      .density-ultra .menu-section {
        padding-top: 4px;
        margin-top: 4px;
      }

      .density-ultra .hero {
        padding-top: 7px;
        padding-bottom: 7px;
      }

      .density-ultra .logo-stage {
        min-height: 42px;
        margin-bottom: 4px;
      }

      .density-ultra .brand-logo {
        max-height: 42px;
      }

      .empty-menu {
        border: 1px dashed #cbd5e1;
        border-radius: 8px;
        padding: 16px;
        color: #64748b;
        font-size: 12px;
      }

      .quote-card {
        margin: 4px auto 10px;
        width: min(520px, calc(100% - 96px));
        border-top: 1px solid #edf0f4;
        padding: 8px 0 0;
        break-inside: avoid;
      }

      .quote-title {
        text-align: center;
        font-size: 9px;
        letter-spacing: 0.08em;
        font-weight: 700;
        color: #334155;
        text-transform: uppercase;
        margin-bottom: 6px;
      }

      .quote-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        padding: 3px 0;
        border-top: 0;
        font-size: 10px;
        color: #475569;
      }

      .quote-row:first-of-type {
        border-top: none;
      }

      .quote-row strong {
        color: #0f172a;
        font-weight: 800;
      }

      .quote-total {
        margin-top: 5px;
        padding-top: 6px;
        border-top: 1px solid #edf0f4;
        display: flex;
        justify-content: space-between;
        gap: 14px;
        font-size: 11px;
        font-weight: 800;
        color: #0f172a;
      }

      .footer {
        border-top: 1px solid #edf0f4;
        text-align: center;
        padding: 6px 20px 7px;
        font-size: 9px;
        color: #94a3b8;
      }

      @media print {
        html,
        body {
          background: #ffffff;
        }

        .sheet {
          max-width: 100%;
          border-radius: 0;
          border: none;
        }
      }
    </style>
  </head>

  <body>
    <main class="sheet ${densityClass}">
      <section class="hero">
        <div class="logo-stage">
          ${
            logoUrl
              ? `<img class="brand-logo" src="${escapeHtml(logoUrl)}" alt="Logo ristorante" />`
              : `<div class="brand-fallback">MENU</div>`
          }
        </div>

        <div class="restaurant-name">${restaurantName}</div>
        <div class="proposal-title">Proposta menu Sig./Sig.ra ${clientName}</div>

        <div class="menu-title">
          <h1>${menuName}</h1>
        </div>
      </section>

      <section class="meta-grid">
        <div class="meta-card">
          <span class="meta-label">Cliente: </span>
          <div class="meta-value">${clientName}</div>
        </div>

        <div class="meta-card">
          <span class="meta-label">Data: </span>
          <div class="meta-value">${eventDate}</div>
        </div>

        <div class="meta-card">
          <span class="meta-label">Pax: </span>
          <div class="meta-value">${guests}</div>
        </div>

      </section>

      <section class="content">
        <div class="content-title">Menu</div>
        ${notesBlock}
        ${sectionsBlock}
      </section>

      ${quoteBlock}

      <footer class="footer">
        Proposta valida salvo conferma finale del ristorante
      </footer>
    </main>
  </body>
</html>
  `;
}
function PrintOnlyMenuDocument({
  restaurantName,
  logoUrl,
  menuName,
  clientName,
  eventDate,
  guests,
  adults,
  children,
  adultPrice,
  childPrice,
  quoteTotal,
  deposit,
  balance,
  notes,
  sections,
}: {
  restaurantName: string;
  logoUrl: string;
  menuName: string;
  clientName: string;
  eventDate: string;
  guests: string;
  adults: string;
  children: string;
  adultPrice: string;
  childPrice: string;
  quoteTotal: string;
  deposit: string;
  balance: string;
  notes: string;
  sections: MenuSection[];
}) {
  const shouldShowQuote =
    quoteTotal !== "Da definire" ||
    adultPrice !== "Da definire" ||
    childPrice !== "Da definire" ||
    deposit !== "Nessun acconto indicato" ||
    balance !== "Da definire";
  const menuLineCount =
    sections.reduce((total, section) => total + section.items.length, 0) +
    (notes ? notes.split(/\r?\n/).filter((line) => line.trim()).length : 0);
  const densityClass =
    menuLineCount >= 24
      ? "density-ultra"
      : menuLineCount >= 15
        ? "density-tight"
        : menuLineCount >= 9
          ? "density-compact"
          : "density-comfort";

  return (
    <div className="hidden print:block">
      <style jsx global>{`
        @media print {
          @page {
            size: A4;
            margin: 7mm;
          }

          html,
          body {
            background: white !important;
          }

          body * {
            visibility: hidden !important;
          }

          .wepax-print-document,
          .wepax-print-document * {
            visibility: visible !important;
          }

          .wepax-print-document {
            position: absolute !important;
            inset: 0 auto auto 0 !important;
            width: 100% !important;
            background: white !important;
            color: #0f172a !important;
            font-family: Inter, "Segoe UI", Arial, sans-serif !important;
          }

          .wepax-print-page {
            width: 100%;
            min-height: 100vh;
            padding: 0;
          }

          .wepax-print-card {
            border: 1px solid #edf0f4;
            border-radius: 4px;
            overflow: hidden;
            background: #ffffff;
          }

          .wepax-print-hero {
            padding: 10px 34px 8px;
            background: #ffffff;
            text-align: center;
          }

          .wepax-print-logo-stage {
            min-height: 54px;
            margin: 0 auto 6px;
            display: flex;
            align-items: center;
            justify-content: center;
          }

          .wepax-print-logo {
            width: 210px;
            max-width: 64%;
            max-height: 54px;
            object-fit: contain;
          }

          .wepax-print-logo-fallback {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 190px;
            min-height: 44px;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            background: #ffffff;
            font-size: 11px;
            font-weight: 800;
            letter-spacing: 0.14em;
            color: #0f172a;
          }

          .wepax-print-restaurant-name {
            margin-top: 0;
            font-size: 11px;
            font-weight: 800;
            color: #0f172a;
          }

          .wepax-print-proposal-title {
            margin-top: 8px;
            font-size: 12px;
            line-height: 1.18;
            font-weight: 700;
            color: #0f172a;
          }

          .wepax-print-title {
            margin-top: 5px;
            text-align: center;
          }

          .wepax-print-title h1 {
            margin: 0;
            font-size: 15px;
            line-height: 1.18;
            letter-spacing: 0;
            font-weight: 700;
            color: #0f172a;
          }

          .wepax-print-grid {
            display: flex;
            justify-content: center;
            gap: 10px;
            padding: 7px 34px 5px;
            border-top: 1px solid #edf0f4;
            border-bottom: 1px solid #edf0f4;
            color: #475569;
            font-size: 10px;
          }

          .wepax-print-field {
            display: inline;
          }

          .wepax-print-label {
            display: inline;
            font-weight: 700;
            color: #334155;
          }

          .wepax-print-value {
            display: inline;
            margin-top: 0;
            font-weight: 500;
            color: #475569;
          }

          .wepax-print-content {
            padding: 12px 48px 10px;
          }

          .wepax-print-content-title {
            display: none;
          }

          .wepax-print-notes {
            max-width: 78%;
            border: 0;
            background: transparent;
            padding: 0;
            margin: 0 auto 14px;
            color: #475569;
            font-size: 10.5px;
            line-height: 1.45;
            white-space: pre-wrap;
            text-align: center;
          }

          .wepax-print-section {
            break-inside: avoid;
            border-top: 1px solid #edf0f4;
            padding-top: 8px;
            margin-top: 8px;
            text-align: center;
          }

          .wepax-print-section:first-of-type {
            margin-top: 0;
          }

          .wepax-print-section-title {
            display: block;
            padding-bottom: 0;
            border-bottom: 0;
            color: #0f172a;
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 0.12em;
            text-transform: uppercase;
          }

          .wepax-print-list {
            list-style: none;
            margin: 5px 0 0;
            padding: 0;
          }

          .wepax-print-list li {
            margin-bottom: 3px;
            color: #1e293b;
            font-size: 11.2px;
            line-height: 1.3;
          }

          .density-compact .wepax-print-notes,
          .density-compact .wepax-print-list li {
            font-size: 10.7px;
            line-height: 1.18;
            margin-bottom: 2px;
          }

          .density-tight .wepax-print-notes,
          .density-tight .wepax-print-list li {
            font-size: 9.7px;
            line-height: 1.12;
            margin-bottom: 1px;
          }

          .density-tight .wepax-print-section {
            padding-top: 5px;
            margin-top: 5px;
          }

          .density-ultra .wepax-print-notes,
          .density-ultra .wepax-print-list li {
            font-size: 8.8px;
            line-height: 1.08;
            margin-bottom: 0;
          }

          .density-ultra .wepax-print-section {
            padding-top: 4px;
            margin-top: 4px;
          }

          .density-ultra .wepax-print-hero {
            padding-top: 7px;
            padding-bottom: 7px;
          }

          .density-ultra .wepax-print-logo-stage {
            min-height: 42px;
            margin-bottom: 4px;
          }

          .density-ultra .wepax-print-logo {
            max-height: 42px;
          }

          .wepax-print-empty {
            border: 1px dashed #cbd5e1;
            border-radius: 8px;
            padding: 16px;
            color: #64748b;
            font-size: 12px;
          }

          .wepax-print-quote {
            break-inside: avoid;
            margin: 4px auto 10px;
            width: min(520px, calc(100% - 96px));
            border-top: 1px solid #edf0f4;
            padding: 8px 0 0;
          }

          .wepax-print-quote-title {
            text-align: center;
            font-size: 9px;
            font-weight: 700;
            letter-spacing: 0.08em;
            color: #334155;
            text-transform: uppercase;
            margin-bottom: 6px;
          }

          .wepax-print-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 14px;
            padding: 3px 0;
            border-top: 0;
            font-size: 10px;
            color: #475569;
          }

          .wepax-print-row:first-of-type {
            border-top: 0;
          }

          .wepax-print-row strong {
            color: #0f172a;
            font-weight: 800;
          }

          .wepax-print-total {
            margin-top: 5px;
            padding-top: 6px;
            border-top: 1px solid #edf0f4;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 14px;
            font-size: 11px;
            font-weight: 800;
            color: #0f172a;
          }

          .wepax-print-footer {
            border-top: 1px solid #edf0f4;
            text-align: center;
            padding: 6px 20px 7px;
            color: #94a3b8;
            font-size: 9px;
          }
        }
      `}</style>

      <main className={`wepax-print-document ${densityClass}`}>
        <div className="wepax-print-page">
          <section className="wepax-print-card">
            <div className="wepax-print-hero">
              <div className="wepax-print-logo-stage">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="wepax-print-logo"
                    src={logoUrl}
                    alt="Logo ristorante"
                  />
                ) : (
                  <div className="wepax-print-logo-fallback">MENU</div>
                )}
              </div>

              <div className="wepax-print-restaurant-name">
                {restaurantName || "Il tuo ristorante"}
              </div>
              <div className="wepax-print-proposal-title">
                Proposta menu Sig./Sig.ra {clientName}
              </div>

              <div className="wepax-print-title">
                <h1>{menuName || "Menu evento"}</h1>
              </div>
            </div>

            <div className="wepax-print-grid">
              <div className="wepax-print-field">
                <span className="wepax-print-label">Cliente: </span>
                <span className="wepax-print-value">{clientName}</span>
              </div>

              <div className="wepax-print-field">
                <span className="wepax-print-label">Data: </span>
                <span className="wepax-print-value">{eventDate}</span>
              </div>

              <div className="wepax-print-field">
                <span className="wepax-print-label">Pax: </span>
                <span className="wepax-print-value">{guests}</span>
              </div>

            </div>

            <div className="wepax-print-content">
              <div className="wepax-print-content-title">Menu</div>

              {notes.trim() ? (
                <div className="wepax-print-notes">
                  {notes}
                </div>
              ) : null}

              {sections.length ? (
                sections.map((section, sectionIndex) => (
                  <section
                    key={`print-section:${section.title}:${sectionIndex}`}
                    className="wepax-print-section"
                  >
                    <div className="wepax-print-section-title">
                      {section.title}
                    </div>

                    <ul className="wepax-print-list">
                      {section.items.map((item, itemIndex) => (
                        <li key={`print-item:${section.title}:${itemIndex}`}>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </section>
                ))
              ) : (
                <div className="wepax-print-empty">
                  Nessuna voce menu inserita.
                </div>
              )}
            </div>

            {shouldShowQuote ? (
              <div className="wepax-print-quote">
                <div className="wepax-print-quote-title">
                  Condizioni economiche
                </div>

                <div className="wepax-print-row">
                  <span>Adulti</span>
                  <strong>
                    {adults} × {adultPrice}
                  </strong>
                </div>

                <div className="wepax-print-row">
                  <span>Bambini</span>
                  <strong>
                    {children} × {childPrice}
                  </strong>
                </div>

                {deposit !== "Nessun acconto indicato" ? (
                  <>
                    <div className="wepax-print-row">
                      <span>Acconto</span>
                      <strong>{deposit}</strong>
                    </div>

                    <div className="wepax-print-row">
                      <span>Saldo</span>
                      <strong>{balance}</strong>
                    </div>
                  </>
                ) : null}

                <div className="wepax-print-total">
                  <span>Totale proposta</span>
                  <span>{quoteTotal}</span>
                </div>
              </div>
            ) : null}

            <footer className="wepax-print-footer">
              Proposta valida salvo conferma finale del ristorante
            </footer>
          </section>
        </div>
      </main>
    </div>
  );
}

function InquiryOptionCard({
  inquiry,
  active,
  onClick,
}: {
  inquiry: EventInquiryRow;
  active: boolean;
  onClick: () => void;
}) {
  const guests =
    typeof inquiry.guests_total === "number" && inquiry.guests_total > 0
      ? inquiry.guests_total
      : typeof inquiry.adults === "number" || typeof inquiry.children === "number"
        ? (inquiry.adults || 0) + (inquiry.children || 0)
        : 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-2xl border p-4 text-left transition ${
        active
          ? "border-cyan-400/45 bg-cyan-500/14 shadow-[0_0_28px_rgba(34,211,238,0.10)]"
          : "border-white/10 bg-black/12 hover:border-cyan-300/25 hover:bg-white/[0.045]"
      }`}
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="truncate text-sm font-black text-slate-50">
            {inquiry.full_name || "Cliente da definire"}
          </div>

          <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-400">
            <span>{formatShortDate(inquiry.preferred_date)}</span>
            <span>•</span>
            <span>{formatShortTime(inquiry.preferred_time)}</span>
            <span>•</span>
            <span>{guests > 0 ? `${guests} pax` : "Pax da definire"}</span>
          </div>

          <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
            {inquiry.phone ? <span>{inquiry.phone}</span> : null}
            {inquiry.email ? <span>{inquiry.email}</span> : null}
          </div>
        </div>

        <div className="shrink-0 rounded-full border border-white/10 bg-white/[0.045] px-3 py-1 text-xs font-bold text-slate-300">
          {statusLabel(inquiry.status)}
        </div>
      </div>
    </button>
  );
}

function SummaryBox({
  label,
  value,
  help,
}: {
  label: string;
  value: string;
  help?: string;
}) {
  return (
    <div className="rounded-lg border border-white/[0.075] bg-white/[0.025] p-3">
      <div className="text-[11px] uppercase tracking-[0.08em] text-slate-500">
        {label}
      </div>
      <div className="mt-1 text-sm font-semibold text-slate-100">{value}</div>
      {help ? <div className="mt-1 text-xs text-slate-500">{help}</div> : null}
    </div>
  );
}

export default function EventMenuBuilderPage() {
  const sp = useSearchParams();
  const searchParamsSignature = sp.toString();

  const requestedTemplateId = safeValue(sp.get("template") || sp.get("menuId"));
  const mode = safeValue(sp.get("mode")) || "custom";
  const initialEventSheetId = safeValue(sp.get("eventSheetId"));
  const initialClientName = safeValue(sp.get("clientName"));
  const initialEventDate = safeValue(sp.get("eventDate"));
  const initialGuestsParam = safeValue(sp.get("guests"));
  const initialAdultsParam = safeValue(sp.get("adults"));
  const initialChildrenParam = safeValue(sp.get("children"));

  const initialGuestBreakdown = inferGuestBreakdown({
    adults: initialAdultsParam,
    children: initialChildrenParam,
    guestsTotal: initialGuestsParam,
  });

  const initialGuests =
    initialGuestsParam ||
    (initialGuestBreakdown.total > 0
      ? String(initialGuestBreakdown.total)
      : "");

  const initialAdults =
    initialAdultsParam ||
    (initialGuestBreakdown.adults > 0
      ? String(initialGuestBreakdown.adults)
      : "");

  const initialChildren =
    initialChildrenParam ||
    String(initialGuestBreakdown.children);
  const initialAdultPrice = safeValue(sp.get("adultPrice"));
  const initialChildPrice = safeValue(sp.get("childPrice"));
  const initialMenuName = safeValue(sp.get("menuName"));
  const initialMenuNotes = safeValue(sp.get("menuNotes"));
  const initialItemsRaw = safeValue(sp.get("items"));
  const initialItems = useMemo(
    () =>
      initialItemsRaw
        .split(/\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean),
    [initialItemsRaw],
  );

  const activeRestaurantId = useRestaurantStore((s: any) => {
    return (s?.restaurantId || s?.restaurant_id || s?.selectedRestaurantId || "")
      .toString()
      .trim();
  });

  const restaurantDisplayNameFromStore = useRestaurantStore((s: any) => {
    return (
      s?.restaurantName ||
      s?.restaurant_name ||
      s?.selectedRestaurantName ||
      s?.name ||
      ""
    )
      .toString()
      .trim();
  });

  const restaurantLogoUrlFromStore = useRestaurantStore((s: any) => {
    return (
      s?.restaurantLogo ||
      s?.restaurant_logo ||
      s?.selectedRestaurantLogo ||
      s?.logoUrl ||
      s?.logo_url ||
      ""
    )
      .toString()
      .trim();
  });

  const [menuTemplates, setMenuTemplates] = useState<MenuTemplate[]>(MENU_TEMPLATES);
  const [selectedTemplateId, setSelectedTemplateId] = useState(requestedTemplateId);
  const template = useMemo(
    () => menuTemplates.find((x) => x.id === selectedTemplateId) || null,
    [menuTemplates, selectedTemplateId],
  );

  const [linkedEventSheetId, setLinkedEventSheetId] = useState(initialEventSheetId);
  const [displayClientName, setDisplayClientName] = useState(initialClientName);
  const [displayEventDate, setDisplayEventDate] = useState(initialEventDate);
  const [displayGuests, setDisplayGuests] = useState(initialGuests);

  const [restaurantProfileName, setRestaurantProfileName] = useState("");
  const [restaurantProfileLogoUrl, setRestaurantProfileLogoUrl] = useState("");
  const [, setRestaurantProfileLoading] = useState(false);

  const initialTitle = useMemo(() => {
    if (initialMenuName) return initialMenuName;
    if (displayClientName) return `Menu evento • ${displayClientName}`;
    if (template?.name) return `${template.name} • Personalizzato`;
    return "Nuovo menu evento";
  }, [displayClientName, initialMenuName, template]);

  const [menuName, setMenuName] = useState(initialTitle);
  const [menuNotes, setMenuNotes] = useState(
    initialMenuNotes || template?.notes || "",
  );
  const [menuCategoryDraft, setMenuCategoryDraft] = useState<MenuCategoryDraft>(
    () => menuCategoryDraftFromItems(initialItems.length ? initialItems : template?.items || []),
  );
  const [restaurantId, setRestaurantId] = useState("");
  const [existingMenuId, setExistingMenuId] = useState("");
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [docxBusy, setDocxBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");
  const [docxError, setDocxError] = useState("");
  const [pdfError, setPdfError] = useState("");

  const [quickFullName, setQuickFullName] = useState(initialClientName);
  const [quickPhone, setQuickPhone] = useState("");
  const [quickEmail, setQuickEmail] = useState("");
  const [quickEventDate, setQuickEventDate] = useState(initialEventDate);
  const [quickEventTime, setQuickEventTime] = useState("");
  const [quickAdults, setQuickAdults] = useState(initialAdults);
  const [quickChildren, setQuickChildren] = useState(initialChildren);
  const [quickMessage, setQuickMessage] = useState("");
  const [quickCreateBusy, setQuickCreateBusy] = useState(false);
  const [quickCreateError, setQuickCreateError] = useState("");
  const [quickCreateSuccess, setQuickCreateSuccess] = useState("");
    const [availableInquiries, setAvailableInquiries] = useState<EventInquiryRow[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);
  const [inquiriesError, setInquiriesError] = useState("");
  const [inquirySearch, setInquirySearch] = useState("");

  const [adultPrice, setAdultPrice] = useState(initialAdultPrice);
  const [childPrice, setChildPrice] = useState(initialChildPrice);
  const [depositAmount, setDepositAmount] = useState("");

  useEffect(() => {
    setSelectedTemplateId(requestedTemplateId);
  }, [requestedTemplateId]);

  useEffect(() => {
    let cancelled = false;

    async function loadSavedMenuTemplates() {
      if (!activeRestaurantId) {
        setMenuTemplates(MENU_TEMPLATES);
        return;
      }

      try {
        const query = new URLSearchParams({ restaurantId: activeRestaurantId });
        const response = await fetch(`/api/admin/events/menus?${query.toString()}`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          headers: { "x-restaurant-id": activeRestaurantId },
        });
        const payload = (await response.json().catch(() => null)) as
          | { ok?: boolean; menus?: unknown[]; error?: string }
          | null;

        if (!response.ok || payload?.ok === false) {
          throw new Error(payload?.error || "Menu eventi non disponibili.");
        }

        const saved = Array.isArray(payload?.menus)
          ? payload.menus
              .map((item) => normalizeSavedMenuTemplate(item))
              .filter((item): item is MenuTemplate => item !== null)
          : [];
        if (cancelled) return;

        const savedIds = new Set(saved.map((item) => item.id));
        setMenuTemplates([
          ...saved,
          ...MENU_TEMPLATES.filter((item) => !savedIds.has(item.id)),
        ]);
      } catch {
        if (!cancelled) setMenuTemplates(MENU_TEMPLATES);
      }
    }

    void loadSavedMenuTemplates();
    return () => {
      cancelled = true;
    };
  }, [activeRestaurantId]);

  useEffect(() => {
    const nextMenuName =
      initialMenuName ||
      (initialClientName
        ? `Menu evento • ${initialClientName}`
        : template?.name
          ? `${template.name} • Personalizzato`
          : "Nuovo menu evento");

    const nextMenuNotes = initialMenuNotes || template?.notes || "";
    const nextMenuItems =
      initialItems.length > 0 ? initialItems : template?.items || [];

    setLinkedEventSheetId(initialEventSheetId);
    setDisplayClientName(initialClientName);
    setDisplayEventDate(initialEventDate);
    setDisplayGuests(initialGuests);

    setQuickFullName(initialClientName);
    setQuickEventDate(initialEventDate);
    setQuickAdults(initialAdults);
    setQuickChildren(initialChildren);

    setAdultPrice(initialAdultPrice);
    setChildPrice(initialChildPrice);

    setMenuName(nextMenuName);
    setMenuNotes(nextMenuNotes);
    setMenuCategoryDraft(menuCategoryDraftFromItems(nextMenuItems));

    setSaveError("");
    setSaveSuccess("");
    setDocxError("");
    setPdfError("");

    if (!initialEventSheetId) {
      setExistingMenuId("");
      setLoadError("");
    }
    }, [
    searchParamsSignature,
    initialAdultPrice,
    initialAdults,
    initialChildPrice,
    initialChildren,
    initialClientName,
    initialEventDate,
    initialEventSheetId,
    initialGuests,
    initialItems,
    initialMenuName,
    initialMenuNotes,
    template,
  ]);


  const resolvedRestaurantName =
    restaurantProfileName || restaurantDisplayNameFromStore || "Ristorante";

  const resolvedRestaurantLogoUrl =
    restaurantProfileLogoUrl || restaurantLogoUrlFromStore || "";

  const quickAdultsCount = useMemo(
    () => parseNonNegativeInt(quickAdults),
    [quickAdults],
  );

  const quickChildrenCount = useMemo(
    () => parseNonNegativeInt(quickChildren),
    [quickChildren],
  );

  const quickGuestsTotal = useMemo(() => {
    const total = quickAdultsCount + quickChildrenCount;
    return total > 0 ? total : 0;
  }, [quickAdultsCount, quickChildrenCount]);
    const filteredAvailableInquiries = useMemo(() => {
    const query = inquirySearch
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

    const base = availableInquiries.filter((inquiry) => {
      const s = safeOneLine(inquiry.status).toLowerCase();
      return s !== "closed" && s !== "cancelled" && s !== "canceled";
    });

    if (!query) return base.slice(0, 8);

    return base
      .filter((inquiry) => {
        const haystack = [
          inquiry.full_name,
          inquiry.phone,
          inquiry.email,
          inquiry.preferred_date,
          inquiry.preferred_time,
          inquiry.status,
          inquiry.message,
        ]
          .join(" ")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase();

        return haystack.includes(query);
      })
      .slice(0, 8);
  }, [availableInquiries, inquirySearch]);

  const adultPriceNumber = useMemo(
    () => parseMoneyValue(adultPrice),
    [adultPrice],
  );

  const childPriceNumber = useMemo(
    () => parseMoneyValue(childPrice),
    [childPrice],
  );

  const depositNumber = useMemo(
    () => parseMoneyValue(depositAmount),
    [depositAmount],
  );

  const quoteTotal = useMemo(() => {
    return quickAdultsCount * adultPriceNumber + quickChildrenCount * childPriceNumber;
  }, [quickAdultsCount, quickChildrenCount, adultPriceNumber, childPriceNumber]);

  const quoteBalance = useMemo(() => {
    return Math.max(0, quoteTotal - depositNumber);
  }, [quoteTotal, depositNumber]);

  const cleanItems = useMemo(
    () => cleanItemsFromCategoryDraft(menuCategoryDraft),
    [menuCategoryDraft],
  );

  const menuSections = useMemo(
    () => menuSectionsFromCategoryDraft(menuCategoryDraft),
    [menuCategoryDraft],
  );

  const canSave =
    !!linkedEventSheetId &&
    !!restaurantId &&
    !!menuName.trim() &&
    cleanItems.length > 0;

  const canCreateQuickSheet =
    !linkedEventSheetId &&
    !!restaurantId &&
    !!quickFullName.trim() &&
    quickGuestsTotal > 0;

  const canExportDocx =
    !!menuName.trim() &&
    cleanItems.length > 0 &&
    !loadingExisting &&
    !docxBusy;

  const canExportPdf =
    !!menuName.trim() &&
    cleanItems.length > 0 &&
    !loadingExisting &&
    !pdfBusy;

  const menuPrintHref = useMemo(() => {
    if (!existingMenuId) return "";
    return `/admin/events/menus/print/${encodeURIComponent(existingMenuId)}`;
  }, [existingMenuId]);

  useEffect(() => {
    if (!linkedEventSheetId && activeRestaurantId) {
      setRestaurantId(activeRestaurantId);
    }
  }, [linkedEventSheetId, activeRestaurantId]);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      const rid = restaurantId || activeRestaurantId;
      if (!rid) {
        setRestaurantProfileName("");
        setRestaurantProfileLogoUrl("");
        return;
      }

      setRestaurantProfileLoading(true);

      try {
        const profile = await loadRestaurantProfile({ restaurantId: rid });
        if (cancelled) return;

        setRestaurantProfileName(
          safeProfileValue(profile?.public_display_name) ||
            safeProfileValue(profile?.name),
        );
        setRestaurantProfileLogoUrl(safeProfileValue(profile?.logo_url));
      } catch {
        if (cancelled) return;
        setRestaurantProfileName("");
        setRestaurantProfileLogoUrl("");
      } finally {
        if (!cancelled) setRestaurantProfileLoading(false);
      }
    }

    void run();

    return () => {
      cancelled = true;
    };
  }, [restaurantId, activeRestaurantId]);

    useEffect(() => {
    let cancelled = false;

    async function run() {
      const rid = restaurantId || activeRestaurantId;

      if (!rid || linkedEventSheetId) {
        setAvailableInquiries([]);
        setInquiriesError("");
        setInquiriesLoading(false);
        return;
      }

      setInquiriesLoading(true);
      setInquiriesError("");

      try {
        const list = await loadEventInquiriesList({ restaurantId: rid });
        if (cancelled) return;

        setAvailableInquiries(list);
      } catch (error) {
        if (cancelled) return;

        setAvailableInquiries([]);
        setInquiriesError(
          error instanceof Error
            ? error.message
            : "Richieste evento non leggibili.",
        );
      } finally {
        if (!cancelled) setInquiriesLoading(false);
      }
    }

    void run();

    return () => {
      cancelled = true;
    };
  }, [restaurantId, activeRestaurantId, linkedEventSheetId]);

  useEffect(() => {
    let cancelled = false;

    async function loadLinkedMenu() {
      if (!linkedEventSheetId) {
        setExistingMenuId("");
        setLoadError("");
        return;
      }

      setLoadingExisting(true);
      setLoadError("");
      setSaveSuccess("");
      setDocxError("");
      setPdfError("");

      let inquiry: EventInquiryRow;

      try {
        inquiry = await loadEventInquiryFromApi(linkedEventSheetId);
      } catch (error) {
        if (cancelled) return;

        setRestaurantId("");
        setExistingMenuId("");
        setLoadError(
          error instanceof Error
            ? error.message
            : "Scheda evento non trovata o non accessibile. Salvataggio menu bloccato.",
        );
        setLoadingExisting(false);
        return;
      }

      if (cancelled) return;

      setRestaurantId(inquiry.restaurant_id);

      if (inquiry.full_name && !displayClientName) {
        setDisplayClientName(inquiry.full_name);
      }

      if (inquiry.preferred_date && !displayEventDate) {
        setDisplayEventDate(inquiry.preferred_date);
      }

      const linkedGuestBreakdown = inferGuestBreakdown({
        adults: inquiry.adults,
        children: inquiry.children,
        guestsTotal: inquiry.guests_total,
      });

      if (linkedGuestBreakdown.total > 0 && !displayGuests) {
        setDisplayGuests(String(linkedGuestBreakdown.total));

        if (!quickAdults && !quickChildren) {
          setQuickAdults(String(linkedGuestBreakdown.adults));
          setQuickChildren(String(linkedGuestBreakdown.children));
        }
      }

      const menuRes = await supabase
        .from("event_menus")
        .select(
          "id, inquiry_id, restaurant_id, name, notes, items, template_id, created_at, updated_at",
        )
        .eq("inquiry_id", linkedEventSheetId)
        .eq("restaurant_id", inquiry.restaurant_id)
        .order("updated_at", { ascending: false })
        .limit(1);

      if (cancelled) return;

      if (menuRes.error) {
        setExistingMenuId("");
        setLoadError("Menu esistente non leggibile. Puoi comunque riprovare.");
        setLoadingExisting(false);
        return;
      }

      const row = (menuRes.data?.[0] as EventMenuRow | undefined) || undefined;

      if (row) {
        setExistingMenuId(row.id);
        setMenuName(row.name || initialTitle);
        setMenuNotes(row.notes || "");
        setMenuCategoryDraft(menuCategoryDraftFromItems(normalizeMenuItems(row.items)));
      } else {
        setExistingMenuId("");
      }

      setLoadingExisting(false);
    }

    void loadLinkedMenu();

    return () => {
      cancelled = true;
    };
  }, [
    linkedEventSheetId,
    initialTitle,
    displayClientName,
    displayEventDate,
    displayGuests,
    quickAdults,
    quickChildren,
  ]);

  function handleLinkExistingInquiry(inquiry: EventInquiryRow) {
    const guestBreakdown = inferGuestBreakdown({
      adults: inquiry.adults,
      children: inquiry.children,
      guestsTotal: inquiry.guests_total,
    });

    const guests = guestBreakdown.total;
    const adults = guestBreakdown.adults;
    const children = guestBreakdown.children;

    setLinkedEventSheetId(inquiry.id);
    setRestaurantId(inquiry.restaurant_id);
    setDisplayClientName(inquiry.full_name || "");
    setDisplayEventDate(inquiry.preferred_date || "");
    setDisplayGuests(guests > 0 ? String(guests) : "");

    setQuickFullName(inquiry.full_name || "");
    setQuickPhone(inquiry.phone || "");
    setQuickEmail(inquiry.email || "");
    setQuickEventDate(inquiry.preferred_date || "");
    setQuickEventTime(inquiry.preferred_time || "");
    setQuickAdults(adults > 0 ? String(adults) : "");
    setQuickChildren(children > 0 ? String(children) : "");
    setQuickMessage(inquiry.message || "");

    setQuickCreateError("");
    setQuickCreateSuccess("Scheda evento collegata correttamente.");

    if (!menuName.trim() || menuName === "Nuovo menu evento") {
      setMenuName(
        inquiry.full_name
          ? `Menu evento • ${inquiry.full_name}`
          : "Menu evento",
      );
    }

    syncBuilderUrl({
      templateId: selectedTemplateId,
      mode,
      eventSheetId: inquiry.id,
      clientName: inquiry.full_name || "",
      eventDate: inquiry.preferred_date || "",
      guests: guests > 0 ? String(guests) : "",
      adults: adults > 0 ? String(adults) : "",
      children: String(children),
      adultPrice,
      childPrice,
    });
  }

  async function handleCreateQuickEventSheet() {
    if (linkedEventSheetId) {
      setQuickCreateError("");
      return;
    }

    if (!restaurantId) {
      setQuickCreateError(
        "Ristorante non disponibile. Ricarica la pagina o seleziona il ristorante corretto.",
      );
      setQuickCreateSuccess("");
      return;
    }

    const fullName = quickFullName.trim();
    if (!fullName) {
      setQuickCreateError("Inserisci almeno il nome del cliente o referente.");
      setQuickCreateSuccess("");
      return;
    }

    if (quickGuestsTotal <= 0) {
      setQuickCreateError("Inserisci almeno un ospite tra adulti e bambini.");
      setQuickCreateSuccess("");
      return;
    }

    const guestsTotal = quickAdultsCount + quickChildrenCount;

    setQuickCreateBusy(true);
    setQuickCreateError("");
    setQuickCreateSuccess("");

    const payload = {
      restaurant_id: restaurantId,
      full_name: fullName,
      phone: quickPhone.trim() || null,
      email: quickEmail.trim() || null,
      preferred_date: quickEventDate.trim() || null,
      preferred_time: quickEventTime.trim() || null,
      adults: quickAdultsCount,
      children: quickChildrenCount,
      message: quickMessage.trim() || null,
      status: "new",
      source: "manual_builder",
    };

    let data: EventInquiryRow;

    try {
      data = await createQuickEventInquiryFromApi({
        restaurantId,
        fullName,
        phone: payload.phone,
        email: payload.email,
        preferredDate: payload.preferred_date,
        preferredTime: payload.preferred_time,
        adults: quickAdultsCount,
        children: quickChildrenCount,
        message: payload.message,
      });
    } catch (error) {
      setQuickCreateBusy(false);
      setQuickCreateError(
        error instanceof Error
          ? error.message
          : "Creazione scheda evento non riuscita.",
      );
      return;
    }

    setLinkedEventSheetId(data.id);
    setRestaurantId(data.restaurant_id);
    setDisplayClientName(fullName);
    setDisplayEventDate(quickEventDate.trim());
    setDisplayGuests(String(guestsTotal));
    setQuickCreateBusy(false);
    setQuickCreateSuccess("Scheda evento creata e collegata correttamente.");

    if (!menuName.trim() || menuName === "Nuovo menu evento") {
      setMenuName(`Menu evento • ${fullName}`);
    }

    syncBuilderUrl({
      templateId: selectedTemplateId,
      mode,
      eventSheetId: data.id,
      clientName: fullName,
      eventDate: quickEventDate.trim(),
      guests: String(guestsTotal),
      adults: String(quickAdultsCount),
      children: String(quickChildrenCount),
      adultPrice,
      childPrice,
    });
  }

  async function handleSaveMenu() {
    if (!linkedEventSheetId) {
      setSaveError(
        "Scheda evento mancante. Crea o collega una scheda evento prima di salvare il menu.",
      );
      setSaveSuccess("");
      return;
    }

    if (!restaurantId) {
      setSaveError("Ristorante non disponibile. Salvataggio bloccato.");
      setSaveSuccess("");
      return;
    }

    const cleanName = menuName.trim();
    if (!cleanName) {
      setSaveError("Inserisci un nome menu prima di salvare.");
      setSaveSuccess("");
      return;
    }

    if (!cleanItems.length) {
      setSaveError("Inserisci almeno una voce menu prima di salvare.");
      setSaveSuccess("");
      return;
    }

    setSaveBusy(true);
    setSaveError("");
    setSaveSuccess("");
    setDocxError("");
    setPdfError("");

    const quoteLines =
      quoteTotal > 0
        ? [
            "",
            "Prospetto economico",
            `Adulti: ${quickAdultsCount} × ${formatEuro(adultPriceNumber)}`,
            `Bambini: ${quickChildrenCount} × ${formatEuro(childPriceNumber)}`,
            `Totale preventivo: ${formatEuro(quoteTotal)}`,
            depositNumber > 0 ? `Acconto: ${formatEuro(depositNumber)}` : "",
            depositNumber > 0 ? `Saldo previsto: ${formatEuro(quoteBalance)}` : "",
          ]
            .filter(Boolean)
            .join("\n")
        : "";

    const payload = {
      restaurant_id: restaurantId,
      inquiry_id: linkedEventSheetId,
      name: cleanName,
      notes: `${menuNotes.trim()}${quoteLines ? `\n${quoteLines}` : ""}`.trim() || null,
      items: cleanItems,
      template_id: selectedTemplateId || null,
    };

    if (existingMenuId) {
      const { error } = await supabase
        .from("event_menus")
        .update(payload)
        .eq("id", existingMenuId)
        .eq("restaurant_id", restaurantId)
        .eq("inquiry_id", linkedEventSheetId);

      if (error) {
        setSaveBusy(false);
        setSaveError(error.message || "Salvataggio menu non riuscito.");
        return;
      }

      setSaveBusy(false);
      setSaveSuccess("Menu aggiornato correttamente.");
      return;
    }

    const { data, error } = await supabase
      .from("event_menus")
      .insert(payload)
      .select("id")
      .single<{ id: string }>();

    if (error || !data?.id) {
      setSaveBusy(false);
      setSaveError(error?.message || "Creazione menu non riuscita.");
      return;
    }

    setExistingMenuId(data.id);
    setSaveBusy(false);
    setSaveSuccess("Menu salvato correttamente.");
  }

  async function handleExportDocx() {
    const cleanName = menuName.trim();
    if (!cleanName) {
      setDocxError("Inserisci un nome menu prima di esportare il DOCX.");
      return;
    }

    if (!cleanItems.length) {
      setDocxError("Inserisci almeno una voce menu prima di esportare il DOCX.");
      return;
    }

    setDocxBusy(true);
    setDocxError("");
    setPdfError("");
    setSaveError("");
    setSaveSuccess("");

    try {
      const logoAsset = await fetchImageAsBytes(resolvedRestaurantLogoUrl);

      const resolvedClientName =
        displayClientName || quickFullName || "Cliente da definire";
      const resolvedEventDate = formatEventDate(displayEventDate || quickEventDate);
      const resolvedGuests =
        (displayGuests || (quickGuestsTotal > 0 ? String(quickGuestsTotal) : "")).trim() ||
        "Da definire";
      const resolvedEventSheet =
        linkedEventSheetId.trim() || "Non ancora collegata";
      const resolvedNotes = menuNotes.trim();

      const headerTable = new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 38, type: WidthType.PERCENTAGE },
                borders: {
                  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                },
                children: logoAsset
                  ? [
                      new Paragraph({
                        alignment: AlignmentType.LEFT,
                        children: [
                          new ImageRun({
                            type: logoAsset.type,
                            data: logoAsset.data,
                            transformation: { width: 150, height: 72 },
                          }),
                        ],
                      }),
                    ]
                  : [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: "MENU",
                            bold: true,
                            size: 24,
                            color: "0F766E",
                          }),
                        ],
                      }),
                    ],
              }),
              new TableCell({
                width: { size: 62, type: WidthType.PERCENTAGE },
                borders: {
                  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({
                        text: resolvedRestaurantName,
                        bold: true,
                        size: 24,
                        color: "0F172A",
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 60 },
                    children: [
                      new TextRun({
                        text: `Proposta menu Sig./Sig.ra ${resolvedClientName}`,
                        size: 18,
                        color: "475569",
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      });

      const infoTable = new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.SINGLE, size: 6, color: "D5DDE5" },
          bottom: { style: BorderStyle.SINGLE, size: 6, color: "D5DDE5" },
          left: { style: BorderStyle.SINGLE, size: 6, color: "D5DDE5" },
          right: { style: BorderStyle.SINGLE, size: 6, color: "D5DDE5" },
          insideHorizontal: { style: BorderStyle.SINGLE, size: 6, color: "E5E7EB" },
          insideVertical: { style: BorderStyle.SINGLE, size: 6, color: "E5E7EB" },
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: "Cliente",
                        bold: true,
                        color: "0F766E",
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 70 },
                    children: [new TextRun({ text: resolvedClientName, color: "0F172A" })],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: "Data evento",
                        bold: true,
                        color: "0F766E",
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 70 },
                    children: [new TextRun({ text: resolvedEventDate, color: "0F172A" })],
                  }),
                ],
              }),
            ],
          }),
          new TableRow({
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: "Pax previsti",
                        bold: true,
                        color: "0F766E",
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 70 },
                    children: [new TextRun({ text: resolvedGuests, color: "0F172A" })],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: "Scheda evento",
                        bold: true,
                        color: "0F766E",
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 70 },
                    children: [new TextRun({ text: resolvedEventSheet, color: "0F172A" })],
                  }),
                ],
              }),
            ],
          }),
          new TableRow({
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: "Prezzo adulto",
                        bold: true,
                        color: "0F766E",
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 70 },
                    children: [
                      new TextRun({
                        text: adultPriceNumber > 0 ? formatEuro(adultPriceNumber) : "Da definire",
                        color: "0F172A",
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: "Prezzo bambino",
                        bold: true,
                        color: "0F766E",
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 70 },
                    children: [
                      new TextRun({
                        text: childPriceNumber > 0 ? formatEuro(childPriceNumber) : "Da definire",
                        color: "0F172A",
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          new TableRow({
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: "Totale preventivo",
                        bold: true,
                        color: "0F766E",
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 70 },
                    children: [
                      new TextRun({
                        text: quoteTotal > 0 ? formatEuro(quoteTotal) : "Da definire",
                        bold: true,
                        color: "0F172A",
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: "Saldo previsto",
                        bold: true,
                        color: "0F766E",
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 70 },
                    children: [
                      new TextRun({
                        text: quoteTotal > 0 ? formatEuro(quoteBalance) : "Da definire",
                        color: "0F172A",
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      });

      const sectionParagraphs: Paragraph[] = [];
      for (const section of menuSections) {
        sectionParagraphs.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 160, after: 70 },
            border: {
              bottom: {
                color: "D7E2E8",
                size: 8,
                style: BorderStyle.SINGLE,
              },
            },
            children: [
              new TextRun({
                text: section.title,
                bold: true,
                size: 18,
                color: "0F766E",
              }),
            ],
          }),
        );

        for (const sectionItem of section.items) {
          sectionParagraphs.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { before: 20, after: 45 },
              children: [
                new TextRun({
                  text: sectionItem,
                  size: 18,
                  color: "1E293B",
                }),
              ],
            }),
          );
        }
      }

      const children = [
        headerTable,
        new Paragraph({ spacing: { after: 70 } }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 80 },
          children: [
            new TextRun({
              text: cleanName,
              bold: true,
              size: 22,
              color: "0F172A",
            }),
          ],
        }),
        infoTable,
        ...(resolvedNotes
          ? [
              new Paragraph({
                heading: HeadingLevel.HEADING_3,
                spacing: { before: 140, after: 60 },
                children: [
                  new TextRun({
                    text: "Note del menu",
                    bold: true,
                    size: 18,
                    color: "0F766E",
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 90 },
                children: [
                  new TextRun({
                    text: resolvedNotes,
                    size: 17,
                    color: "334155",
                  }),
                ],
              }),
            ]
          : []),
        ...sectionParagraphs,
        new Paragraph({
          spacing: { before: 160 },
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: "Proposta valida salvo conferma finale del ristorante",
              italics: true,
              size: 16,
              color: "94A3B8",
            }),
          ],
        }),
      ];

      const doc = new Document({
        creator: "WePAX",
        title: cleanName,
        description: "Proposta menu",
        sections: [
          {
            properties: {
              page: {
                margin: {
                  top: 600,
                  right: 600,
                  bottom: 520,
                  left: 600,
                },
              },
            },
            children,
          },
        ],
      });

      const blob = await Packer.toBlob(doc);
      const fileBaseName =
        sanitizeFileName(cleanName) || `menu-evento-${Date.now()}`;
      triggerBlobDownload(blob, `${fileBaseName}.docx`);
    } catch (error: any) {
      setDocxError(
        error?.message || "Esportazione DOCX non riuscita. Riprova tra poco.",
      );
    } finally {
      setDocxBusy(false);
    }
  }

  async function handleExportPdf() {
    const cleanName = menuName.trim();
    if (!cleanName) {
      setPdfError("Inserisci un nome menu prima di esportare il PDF.");
      return;
    }

    if (!cleanItems.length) {
      setPdfError("Inserisci almeno una voce menu prima di esportare il PDF.");
      return;
    }

    setPdfBusy(true);
    setPdfError("");
    setDocxError("");
    setSaveError("");
    setSaveSuccess("");

    try {
      const resolvedClientName =
        displayClientName || quickFullName || "Cliente da definire";
      const resolvedEventDate = formatEventDate(displayEventDate || quickEventDate);
      const resolvedGuests =
        (displayGuests || (quickGuestsTotal > 0 ? String(quickGuestsTotal) : "")).trim() ||
        "Da definire";
      const resolvedNotes = menuNotes.trim();

      const html = buildPdfPrintHtml({
        restaurantName: resolvedRestaurantName,
        logoUrl: resolvedRestaurantLogoUrl,
        menuName: cleanName,
        clientName: resolvedClientName,
        eventDate: resolvedEventDate,
        guests: resolvedGuests,
        adultPrice: adultPriceNumber > 0 ? formatEuro(adultPriceNumber) : "Da definire",
        childPrice: childPriceNumber > 0 ? formatEuro(childPriceNumber) : "Da definire",
        adults: String(quickAdultsCount),
        children: String(quickChildrenCount),
        quoteTotal: quoteTotal > 0 ? formatEuro(quoteTotal) : "Da definire",
        deposit: depositNumber > 0 ? formatEuro(depositNumber) : "Nessun acconto indicato",
        balance: quoteTotal > 0 ? formatEuro(quoteBalance) : "Da definire",
        notes: resolvedNotes,
        sections: menuSections,
      });

      const fileBaseName =
        sanitizeFileName(cleanName) || `menu-evento-${Date.now()}`;
      const blobUrl = URL.createObjectURL(
        new Blob([html], { type: "text/html;charset=utf-8" }),
      );
      const printWindow = window.open(
        blobUrl,
        `wepax-menu-${fileBaseName}`,
        "width=980,height=1200",
      );

      if (!printWindow) {
        URL.revokeObjectURL(blobUrl);
        setPdfError("Popup bloccato dal browser. Consenti l'apertura della finestra per esportare il PDF.");
        setPdfBusy(false);
        return;
      }

      let didPrint = false;
      const triggerPrint = () => {
        if (didPrint) return;
        didPrint = true;
        printWindow.focus();
        printWindow.print();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
      };

      printWindow.addEventListener("load", () => {
        window.setTimeout(triggerPrint, 250);
      }, { once: true });
      window.setTimeout(triggerPrint, 900);
    } catch (error: any) {
      setPdfError(
        error?.message || "Esportazione PDF non riuscita. Riprova con il popup abilitato.",
      );
    } finally {
      setPdfBusy(false);
    }
  }

  const saveLabel = existingMenuId ? "Aggiorna menu" : "Salva menu";
  const shareClientName =
    displayClientName || quickFullName || "cliente";
  const shareEventDate = formatEventDate(displayEventDate || quickEventDate);
  const shareGuests =
    displayGuests ||
    (quickGuestsTotal > 0 ? String(quickGuestsTotal) : "") ||
    "da definire";
  const shareTotal = quoteTotal > 0 ? formatEuro(quoteTotal) : "da definire";
  const shareSubject = `Proposta menu ${menuName || "evento"}`;
  const shareBody = [
    `Ciao ${shareClientName},`,
    "",
    `ti mando la proposta menu per ${shareEventDate}.`,
    `Menu: ${menuName || "Menu evento"}`,
    `Persone: ${shareGuests}`,
    `Totale indicativo: ${shareTotal}`,
    "",
    "Ti allego la proposta completa in PDF.",
    "",
    `A presto,`,
    resolvedRestaurantName,
  ].join("\n");
  const shareWhatsAppHref = getWhatsAppShareHref(quickPhone, shareBody);
  const shareEmailHref = getMailShareHref(quickEmail, shareSubject, shareBody);
  const builderFlowSteps = [
    {
      icon: UserPlus2,
      title: "Cliente",
      text: linkedEventSheetId
        ? displayClientName || quickFullName || "Scheda collegata"
        : "Scegli richiesta o crea scheda",
      active: Boolean(linkedEventSheetId || quickFullName.trim()),
    },
    {
      icon: FileText,
      title: "Richiesta",
      text: linkedEventSheetId ? "Agganciata" : "Da collegare",
      active: Boolean(linkedEventSheetId),
    },
    {
      icon: UtensilsCrossed,
      title: "Menu",
      text: cleanItems.length
        ? `${cleanItems.length} voci inserite`
        : "Da completare",
      active: cleanItems.length > 0,
    },
    {
      icon: FileDown,
      title: "Proposta PDF",
      text: canExportPdf ? "Pronta da salvare" : "Completa il menu",
      active: canExportPdf,
    },
  ];

  return (
    <>
      <PrintOnlyMenuDocument
        restaurantName={resolvedRestaurantName}
        logoUrl={resolvedRestaurantLogoUrl}
        menuName={menuName || "Menu evento"}
        clientName={displayClientName || quickFullName || "Cliente da definire"}
        eventDate={formatEventDate(displayEventDate || quickEventDate)}
        guests={
          displayGuests ||
          (quickGuestsTotal > 0 ? String(quickGuestsTotal) : "") ||
          "Da definire"
        }
        adults={String(quickAdultsCount)}
        children={String(quickChildrenCount)}
        adultPrice={
          adultPriceNumber > 0 ? formatEuro(adultPriceNumber) : "Da definire"
        }
        childPrice={
          childPriceNumber > 0 ? formatEuro(childPriceNumber) : "Da definire"
        }
        quoteTotal={quoteTotal > 0 ? formatEuro(quoteTotal) : "Da definire"}
        deposit={
          depositNumber > 0 ? formatEuro(depositNumber) : "Nessun acconto indicato"
        }
        balance={quoteTotal > 0 ? formatEuro(quoteBalance) : "Da definire"}
        notes={menuNotes.trim()}
        sections={menuSections}
      />

      <div className="mx-auto max-w-7xl print:hidden">
      <header className="mb-6 py-2 print:hidden">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <Link
              href="/admin/events/menus"
              className="inline-flex items-center gap-2 rounded-lg bg-white/[0.045] px-3 py-2 text-sm font-semibold text-slate-300 ring-1 ring-white/[0.08] transition hover:bg-white/[0.08] hover:text-cyan-100"
            >
              <ArrowLeft className="h-4 w-4" />
              Torna ai menu eventi
            </Link>

            <div className="mt-5">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-cyan-200 ring-1 ring-cyan-500/16">
                  <UtensilsCrossed className="h-3.5 w-3.5" />
                  Menu evento
                </div>

                <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-50">
                  Prepara il menu cliente
                </h1>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                  Scrivi il menu, controlla prezzo e pax, poi salva il PDF e
                  allegalo al cliente.
                </p>
              </div>
            </div>
          </div>

        </div>
      </header>

      <section className="mb-6 grid gap-3 md:grid-cols-4 print:hidden">
        {builderFlowSteps.map((step) => {
          const Icon = step.icon;

          return (
            <div
              key={step.title}
              className={[
                "rounded-2xl border p-4",
                step.active
                  ? "border-cyan-300/20 bg-cyan-300/[0.055]"
                  : "border-white/[0.075] bg-white/[0.025]",
              ].join(" ")}
            >
              <div
                className={[
                  "flex h-9 w-9 items-center justify-center rounded-xl ring-1",
                  step.active
                    ? "bg-cyan-300/10 text-cyan-100 ring-cyan-300/20"
                    : "bg-white/[0.045] text-slate-500 ring-white/[0.08]",
                ].join(" ")}
              >
                <Icon className="h-4 w-4" />
              </div>
              <h2 className="mt-3 text-sm font-semibold text-slate-50">
                {step.title}
              </h2>
              <p className="mt-1 text-sm leading-5 text-slate-400">{step.text}</p>
            </div>
          );
        })}
      </section>

      {(loadingExisting ||
        loadError ||
        saveError ||
        saveSuccess ||
        docxError ||
        pdfError ||
        quickCreateError ||
        quickCreateSuccess) && (
        <section className="mb-6 grid gap-3 print:hidden">
          {loadingExisting ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin" />
              Caricamento menu collegato in corso…
            </div>
          ) : null}

          {loadError ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
              <AlertTriangle className="h-4 w-4" />
              {loadError}
            </div>
          ) : null}

          {quickCreateError ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
              <AlertTriangle className="h-4 w-4" />
              {quickCreateError}
            </div>
          ) : null}

          {saveError ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
              <AlertTriangle className="h-4 w-4" />
              {saveError}
            </div>
          ) : null}

          {docxError ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
              <AlertTriangle className="h-4 w-4" />
              {docxError}
            </div>
          ) : null}

          {pdfError ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
              <AlertTriangle className="h-4 w-4" />
              {pdfError}
            </div>
          ) : null}

          {quickCreateSuccess ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
              <CheckCircle2 className="h-4 w-4" />
              {quickCreateSuccess}
            </div>
          ) : null}

          {saveSuccess ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
              <CheckCircle2 className="h-4 w-4" />
              {saveSuccess}
            </div>
          ) : null}
        </section>
      )}

      {!linkedEventSheetId ? (
        <section className="mb-6 rounded-lg border border-white/[0.075] bg-white/[0.025] p-5 print:hidden">
          <div className="mb-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-amber-200">
            <UserPlus2 className="h-4 w-4" />
            Collega cliente e richiesta
          </div>

          <p className="mb-5 text-sm leading-6 text-amber-100/90">
            Puoi agganciare questo menu a una richiesta già arrivata, oppure
            creare una nuova scheda senza uscire dal preventivo.
          </p>

          <div className="rounded-lg border border-white/[0.075] bg-white/[0.025] p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="text-sm font-semibold text-cyan-100">
                  Richieste già arrivate
                </div>
                <p className="mt-1 text-sm leading-5 text-slate-400">
                  Scegli una richiesta e i dati del cliente verranno inseriti
                  automaticamente nella proposta.
                </p>
              </div>

              <label className="w-full lg:max-w-sm">
                <span className="mb-2 block text-xs uppercase tracking-[0.16em] text-slate-500">
                  Cerca richiesta
                </span>
                <input
                  value={inquirySearch}
                  onChange={(e) => setInquirySearch(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-black/18 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                  placeholder="Nome, telefono, data…"
                />
              </label>
            </div>

            {inquiriesLoading ? (
              <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-black/15 px-4 py-3 text-sm text-slate-300">
                <Loader2 className="h-4 w-4 animate-spin" />
                Lettura richieste evento…
              </div>
            ) : inquiriesError ? (
              <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                <AlertTriangle className="h-4 w-4" />
                {inquiriesError}
              </div>
            ) : filteredAvailableInquiries.length ? (
              <div className="mt-4 grid gap-3 lg:grid-cols-2">
                {filteredAvailableInquiries.map((inquiry) => (
                  <InquiryOptionCard
                    key={inquiry.id}
                    inquiry={inquiry}
                    active={linkedEventSheetId === inquiry.id}
                    onClick={() => handleLinkExistingInquiry(inquiry)}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-dashed border-white/10 bg-black/12 p-4 text-sm text-slate-400">
                Nessuna richiesta disponibile con questi filtri. Puoi creare una
                nuova scheda qui sotto senza passare da altre pagine.
              </div>
            )}
          </div>

          <div className="mt-5 border-t border-white/10 pt-5">
            <div className="mb-4">
              <div className="text-sm font-semibold text-amber-100">
                Oppure crea una nuova scheda
              </div>
              <p className="mt-1 text-sm leading-5 text-slate-400">
                Usa questa parte solo se la richiesta cliente non è ancora
                presente nell’agenda eventi.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="flex flex-col gap-2">
                <span className="text-sm text-slate-200">
                  Nome cliente / referente
                </span>
                <input
                  value={quickFullName}
                  onChange={(e) => setQuickFullName(e.target.value)}
                  className="rounded-lg border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                  placeholder="Es. Mario Rossi"
                />
              </label>

              <label className="flex flex-col gap-2">
                <span className="text-sm text-slate-200">Telefono</span>
                <input
                  value={quickPhone}
                  onChange={(e) => setQuickPhone(e.target.value)}
                  className="rounded-lg border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                  placeholder="Es. 3331234567"
                />
              </label>

              <label className="flex flex-col gap-2">
                <span className="text-sm text-slate-200">Email</span>
                <input
                  value={quickEmail}
                  onChange={(e) => setQuickEmail(e.target.value)}
                  className="rounded-lg border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                  placeholder="Es. cliente@email.it"
                />
              </label>

              <div className="grid gap-4 md:col-span-2 md:grid-cols-3">
                <label className="flex flex-col gap-2">
                  <span className="text-sm text-slate-200">Adulti</span>
                  <input
                    value={quickAdults}
                    onChange={(e) => setQuickAdults(e.target.value)}
                    className="rounded-lg border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                    placeholder="Es. 24"
                    inputMode="numeric"
                  />
                </label>

                <label className="flex flex-col gap-2">
                  <span className="text-sm text-slate-200">Bambini</span>
                  <input
                    value={quickChildren}
                    onChange={(e) => setQuickChildren(e.target.value)}
                    className="rounded-lg border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                    placeholder="Es. 6"
                    inputMode="numeric"
                  />
                </label>

                <div className="flex flex-col gap-2">
                  <span className="text-sm text-slate-200">Totale pax</span>
                  <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/10 px-4 py-3 text-sm font-semibold text-cyan-100">
                    {quickGuestsTotal > 0 ? quickGuestsTotal : "—"}
                  </div>
                </div>
              </div>

              <label className="flex flex-col gap-2">
                <span className="text-sm text-slate-200">Data evento</span>
                <input
                  type="date"
                  value={quickEventDate}
                  onChange={(e) => setQuickEventDate(e.target.value)}
                  className="rounded-lg border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none"
                />
              </label>

              <label className="flex flex-col gap-2">
                <span className="text-sm text-slate-200">Ora preferita</span>
                <input
                  type="time"
                  value={quickEventTime}
                  onChange={(e) => setQuickEventTime(e.target.value)}
                  className="rounded-lg border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none"
                />
              </label>
            </div>

            <label className="mt-4 flex flex-col gap-2">
              <span className="text-sm text-slate-200">Note iniziali</span>
              <textarea
                value={quickMessage}
                onChange={(e) => setQuickMessage(e.target.value)}
                rows={4}
                className="rounded-lg border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                placeholder="Es. Chiamata telefonica, richiesta per compleanno, preferenze, allergie, budget…"
              />
            </label>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void handleCreateQuickEventSheet()}
                disabled={!canCreateQuickSheet || quickCreateBusy}
                className="inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/15 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {quickCreateBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus2 className="h-4 w-4" />
                )}
                Crea scheda evento
              </button>
            </div>
          </div>
        </section>
      ) : null}

      <section className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-5">
          <section className="rounded-lg border border-white/[0.075] bg-white/[0.025] p-5">
            <div className="mb-4 text-xs font-semibold uppercase tracking-[0.08em] text-cyan-300">
              1. Nome e note
            </div>

            <div className="grid gap-4">
              <label className="flex flex-col gap-2">
                <span className="text-sm text-slate-300">Parti da un menu salvato</span>
                <select
                  value={selectedTemplateId}
                  onChange={(event) => setSelectedTemplateId(event.target.value)}
                  className="rounded-lg border border-white/10 bg-[#111827] px-4 py-3 text-sm text-slate-100 outline-none ring-0"
                >
                  <option value="">Nessuna base: menu libero</option>
                  {menuTemplates.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <span className="text-xs text-slate-500">
                  La scelta compila nome, note e portate; puoi poi modificarli.
                </span>
              </label>

              <label className="flex flex-col gap-2">
                <span className="text-sm text-slate-300">Nome menu</span>
                <input
                  value={menuName}
                  onChange={(e) => setMenuName(e.target.value)}
                  className="rounded-lg border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none ring-0 placeholder:text-slate-500"
                  placeholder="Es. Menu evento • Rossi"
                />
              </label>

            </div>

            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-white/[0.045] px-3 py-1 text-slate-400 ring-1 ring-white/[0.075]">
                {mode === "custom" ? "Proposta personalizzata" : "Da modello"}
              </span>
              <span className="rounded-full bg-white/[0.045] px-3 py-1 text-slate-400 ring-1 ring-white/[0.075]">
                {template?.name || "Nessuna base selezionata"}
              </span>
              <span className="rounded-full bg-white/[0.045] px-3 py-1 text-slate-400 ring-1 ring-white/[0.075]">
                {linkedEventSheetId ? "Scheda collegata" : "Scheda non collegata"}
              </span>
            </div>

            <label className="mt-4 flex flex-col gap-2">
              <span className="text-sm text-slate-300">Note menu</span>
              <textarea
                value={menuNotes}
                onChange={(e) => setMenuNotes(e.target.value)}
                rows={4}
                className="rounded-lg border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none ring-0 placeholder:text-slate-500"
                placeholder="Descrizione, stile servizio, bevande incluse, note commerciali…"
              />
            </label>
          </section>

          <section className="rounded-lg border border-white/[0.075] bg-white/[0.025] p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-emerald-200">
                  <BadgeEuro className="h-4 w-4" />
                  2. Prezzi e totale
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Inserisci prezzi e acconto: il totale si aggiorna subito.
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-4">
              <label className="flex flex-col gap-2">
                <span className="text-sm text-slate-300">Prezzo adulto</span>
                <input
                  value={adultPrice}
                  onChange={(e) => setAdultPrice(e.target.value)}
                  className="rounded-lg border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                  placeholder="Es. 45"
                  inputMode="decimal"
                />
              </label>

              <label className="flex flex-col gap-2">
                <span className="text-sm text-slate-300">Prezzo bambino</span>
                <input
                  value={childPrice}
                  onChange={(e) => setChildPrice(e.target.value)}
                  className="rounded-lg border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                  placeholder="Es. 25"
                  inputMode="decimal"
                />
              </label>

              <label className="flex flex-col gap-2">
                <span className="text-sm text-slate-300">Acconto</span>
                <input
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="rounded-lg border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                  placeholder="Es. 300"
                  inputMode="decimal"
                />
              </label>

              <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/10 p-4">
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.08em] text-cyan-200/80">
                  <Calculator className="h-3.5 w-3.5" />
                  Totale
                </div>
                <div className="mt-2 text-2xl font-semibold text-white">
                  {quoteTotal > 0 ? formatEuro(quoteTotal) : "—"}
                </div>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <SummaryBox
                label="Adulti"
                value={`${quickAdultsCount} × ${
                  adultPriceNumber > 0 ? formatEuro(adultPriceNumber) : "—"
                }`}
              />

              <SummaryBox
                label="Bambini"
                value={`${quickChildrenCount} × ${
                  childPriceNumber > 0 ? formatEuro(childPriceNumber) : "—"
                }`}
              />

              <SummaryBox
                label="Saldo previsto"
                value={quoteTotal > 0 ? formatEuro(quoteBalance) : "—"}
                help={depositNumber > 0 ? `Acconto: ${formatEuro(depositNumber)}` : undefined}
              />
            </div>
          </section>

          <section className="rounded-lg border border-white/[0.075] bg-white/[0.025] p-5">
            <div className="mb-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-emerald-200">
                  3. Menu
                </div>
                <div className="mt-1 text-sm text-slate-300">
                  Scrivi una voce per riga. Le categorie vuote non compaiono nella proposta.
                </div>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {MENU_CATEGORY_DEFS.map((category) => (
                <label key={category.key} className="flex flex-col gap-2">
                  <span className="text-sm font-semibold text-slate-200">
                    {category.title}
                  </span>
                  <textarea
                    value={menuCategoryDraft[category.key]}
                    onChange={(e) =>
                      setMenuCategoryDraft((prev) => ({
                        ...prev,
                        [category.key]: e.target.value,
                      }))
                    }
                    rows={3}
                    className="min-h-[92px] rounded-lg border border-white/10 bg-black/20 px-4 py-3 text-sm leading-6 text-slate-100 outline-none ring-0 placeholder:text-slate-500"
                    placeholder={`${category.placeholder}\nUn'altra voce se serve`}
                  />
                </label>
              ))}
            </div>
          </section>
        </div>

        <aside className="xl:sticky xl:top-4 xl:self-start">
          <section className="rounded-lg border border-white/[0.075] bg-white/[0.025] p-5">
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-cyan-200">
                  <WalletCards className="h-4 w-4" />
                  Anteprima cliente
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  Quello che vede il cliente quando salvi il PDF.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveMenu()}
                  disabled={!canSave || saveBusy || loadingExisting}
                  className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-500/15 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saveBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {saveLabel}
                </button>

                <button
                  type="button"
                  onClick={() => void handleExportPdf()}
                  disabled={!canExportPdf}
                  className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-3 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-500/15 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {pdfBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileDown className="h-4 w-4" />
                  )}
                  PDF
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-slate-50 p-5 text-slate-950 shadow-[0_24px_70px_rgba(0,0,0,0.28)]">
              <div className="text-center">
                {resolvedRestaurantLogoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={resolvedRestaurantLogoUrl}
                    alt={`Logo ${resolvedRestaurantName}`}
                    className="mx-auto mb-4 max-h-14 max-w-40 object-contain"
                  />
                ) : null}
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  Proposta menu Sig./Sig.ra{" "}
                  {displayClientName || quickFullName || "Cliente"}
                </div>

                <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">
                  {menuName || "Nuovo menu evento"}
                </h2>

                <div className="mt-2 text-sm text-slate-500">
                  {formatEventDate(displayEventDate || quickEventDate)} ·{" "}
                  {displayGuests ||
                    (quickGuestsTotal > 0 ? String(quickGuestsTotal) : "") ||
                    "Pax da definire"}{" "}
                  pax
                </div>
              </div>

              {menuNotes.trim() ? (
                <div className="mx-auto mt-5 max-w-[86%] whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-4 text-center text-sm leading-6 text-slate-700">
                  {menuNotes}
                </div>
              ) : null}

              <div className="mt-5">
                {menuSections.length ? (
                  <div className="space-y-4">
                    {menuSections.map((section, sectionIndex) => (
                      <div key={`section:${section.title}:${sectionIndex}`}>
                        <div className="border-b border-slate-300 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">
                          {section.title}
                        </div>

                        <ul className="mt-3 space-y-1.5 text-sm leading-6 text-slate-800">
                          {section.items.map((item, idx) => (
                            <li key={`preview:${section.title}:${idx}`}>
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">
                    Inserisci le portate a sinistra: qui vedrai il menu pronto
                    per il cliente.
                  </div>
                )}
              </div>

              <div className="mt-5 grid gap-3 border-t border-slate-200 pt-4 text-sm md:grid-cols-3">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                    Adulto
                  </div>
                  <div className="mt-1 font-semibold text-slate-950">
                    {adultPriceNumber > 0 ? formatEuro(adultPriceNumber) : "Da definire"}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                    Bambino
                  </div>
                  <div className="mt-1 font-semibold text-slate-950">
                    {childPriceNumber > 0 ? formatEuro(childPriceNumber) : "Da definire"}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                    Totale
                  </div>
                  <div className="mt-1 text-lg font-semibold text-slate-950">
                    {quoteTotal > 0 ? formatEuro(quoteTotal) : "Da definire"}
                  </div>
                  {depositNumber > 0 && quoteTotal > 0 ? (
                    <div className="mt-1 text-xs text-slate-500">
                      Saldo {formatEuro(quoteBalance)}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-amber-300/20 bg-amber-300/10 px-3 py-2 text-xs leading-5 text-amber-50 sm:col-span-2">
                Prima genera il PDF, poi allegalo al messaggio per il cliente.
              </div>

              {shareWhatsAppHref ? (
                <Link
                  href={shareWhatsAppHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-500/15"
                >
                  <MessageCircle className="h-4 w-4" />
                  Messaggio WhatsApp
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2 text-sm font-semibold text-slate-500"
                  title="Manca il telefono cliente"
                >
                  <MessageCircle className="h-4 w-4" />
                  Messaggio WhatsApp
                </button>
              )}

              {shareEmailHref ? (
                <Link
                  href={shareEmailHref}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-4 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-500/15"
                >
                  <Mail className="h-4 w-4" />
                  Messaggio email
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2 text-sm font-semibold text-slate-500"
                  title="Manca l'email cliente"
                >
                  <Mail className="h-4 w-4" />
                  Messaggio email
                </button>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/[0.08]"
              >
                <Printer className="h-4 w-4" />
                Stampa o salva PDF
              </button>

              <button
                type="button"
                onClick={() => void handleExportDocx()}
                disabled={!canExportDocx}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {docxBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileDown className="h-4 w-4" />
                )}
                DOCX
              </button>

              {existingMenuId ? (
                <Link
                  href={menuPrintHref}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-500/15"
                >
                  <Printer className="h-4 w-4" />
                  Stampa salvato
                </Link>
              ) : null}

              <Link
                href="/admin/events/menus"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/[0.08]"
              >
                <ArrowLeft className="h-4 w-4" />
                Cambia base
              </Link>

              {linkedEventSheetId ? (
                <Link
                  href={`/admin/events/manage/${encodeURIComponent(linkedEventSheetId)}`}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-4 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-500/15 sm:col-span-2"
                >
                  <FileText className="h-4 w-4" />
                  Torna alla scheda evento
                </Link>
              ) : null}
            </div>

            <div className="mt-4 rounded-lg border border-white/[0.075] bg-black/10 p-3 text-xs leading-5 text-slate-400">
              {resolvedRestaurantLogoUrl
                ? "Logo pronto per stampa e PDF."
                : "Logo non disponibile: la proposta resta leggibile e pulita."}
            </div>
          </section>
        </aside>
      </section>
      </div>
    </>
  );
}
