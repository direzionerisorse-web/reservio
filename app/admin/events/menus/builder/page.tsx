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
  PenSquare,
  Printer,
  Sparkles,
  UtensilsCrossed,
  Plus,
  Trash2,
  Save,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  UserPlus2,
  FileDown,
} from "lucide-react";

type MenuTemplate = {
  id: string;
  name: string;
  notes: string;
  items: string[];
};

type EventInquiryRow = {
  id: string;
  restaurant_id: string;
  full_name?: string | null;
  preferred_date?: string | null;
  guests_total?: number | null;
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
}) {
  if (typeof window === "undefined") return;

  const qp = new URLSearchParams();
  if (params.templateId) qp.set("template", params.templateId);
  if (params.mode) qp.set("mode", params.mode);
  if (params.eventSheetId) qp.set("eventSheetId", params.eventSheetId);
  if (params.clientName) qp.set("clientName", params.clientName);
  if (params.eventDate) qp.set("eventDate", params.eventDate);
  if (params.guests) qp.set("guests", params.guests);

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

  if (
    normalized.includes("antipast")
  ) return "Antipasti";

  if (
    normalized.includes("primo") ||
    normalized.includes("risotto") ||
    normalized.includes("pasta")
  ) {
    return "Primi";
  }

  if (
    normalized.includes("secondo") ||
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

function buildMenuSections(items: string[]): MenuSection[] {
  const order = [
    "Entrée",
    "Antipasti",
    "Primi",
    "Secondi",
    "Contorni",
    "Dessert",
    "Bevande",
    "Proposta menu",
  ];

  const grouped = new Map<string, string[]>();

  for (const rawItem of items) {
    const trimmed = rawItem.trim();
    if (!trimmed) continue;

    const title = inferSectionTitle(trimmed);
    const normalizedItem = normalizeSectionItem(trimmed);
    const current = grouped.get(title) || [];
    current.push(normalizedItem);
    grouped.set(title, current);
  }

  const orderedSections: MenuSection[] = [];

  for (const title of order) {
    const sectionItems = grouped.get(title);
    if (sectionItems?.length) {
      orderedSections.push({ title, items: sectionItems });
      grouped.delete(title);
    }
  }

  for (const [title, sectionItems] of grouped.entries()) {
    if (sectionItems.length) {
      orderedSections.push({ title, items: sectionItems });
    }
  }

  return orderedSections;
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
function pickEventInquiryFromApiPayload(
  payload: AdminEventInquiryApiResponse | QuickEventInquiryApiResponse | null,
): EventInquiryRow | null {
  const candidate =
    payload?.item ||
    payload?.inquiry ||
    payload?.data ||
    null;

  if (!candidate?.id || !candidate.restaurant_id) return null;

  return {
    id: String(candidate.id),
    restaurant_id: String(candidate.restaurant_id),
    full_name: candidate.full_name ?? null,
    preferred_date: candidate.preferred_date ?? null,
    guests_total:
      typeof candidate.guests_total === "number"
        ? candidate.guests_total
        : null,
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
  notes: string;
  sections: MenuSection[];
}) {
  const restaurantName = escapeHtml(params.restaurantName || "WePAX Events");
  const menuName = escapeHtml(params.menuName || "Menu evento");
  const clientName = escapeHtml(params.clientName || "Cliente da definire");
  const eventDate = escapeHtml(params.eventDate || "Da definire");
  const guests = escapeHtml(params.guests || "Da definire");
  const notes = escapeHtml(params.notes || "");
  const logoUrl = params.logoUrl.trim();

  const notesBlock = notes
    ? `
      <section class="notes-card">
        <div class="section-label">NOTE MENU</div>
        <div class="notes-text">${notes.replace(/\n/g, "<br/>")}</div>
      </section>
    `
    : "";

  const sectionsBlock = params.sections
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
    .join("");

  return `
<!DOCTYPE html>
<html lang="it">
  <head>
    <meta charset="utf-8" />
    <title>${menuName}</title>
    <style>
      @page {
        size: A4;
        margin: 16mm;
      }

      * {
        box-sizing: border-box;
      }

      html, body {
        padding: 0;
        margin: 0;
        background: #eef2f7;
        color: #0f172a;
        font-family: Inter, "Segoe UI", Arial, sans-serif;
      }

      body {
        padding: 24px;
      }

      .sheet {
        max-width: 820px;
        margin: 0 auto;
        background: #ffffff;
        border: 1px solid #dbe4ee;
        border-radius: 24px;
        overflow: hidden;
        box-shadow: 0 24px 60px rgba(15, 23, 42, 0.14);
      }

      .hero {
        padding: 28px 32px 24px;
        background:
          radial-gradient(circle at top right, rgba(59, 130, 246, 0.14), transparent 28%),
          radial-gradient(circle at top left, rgba(16, 185, 129, 0.12), transparent 30%),
          linear-gradient(135deg, #ffffff 0%, #f8fbff 100%);
        border-bottom: 1px solid #dce7f3;
      }

      .hero-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 16px;
      }

      .brand-logo-wrap {
        width: 82px;
        height: 82px;
        border-radius: 22px;
        background: linear-gradient(135deg, #ecfeff 0%, #eff6ff 100%);
        border: 1px solid #cde5f3;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        flex-shrink: 0;
      }

      .brand-logo {
        max-width: 72px;
        max-height: 72px;
        object-fit: contain;
      }

      .brand-fallback {
        font-size: 13px;
        letter-spacing: 0.24em;
        font-weight: 800;
        color: #0f766e;
      }

      .brand-kicker {
        font-size: 11px;
        letter-spacing: 0.22em;
        font-weight: 800;
        color: #0f766e;
        margin-bottom: 8px;
      }

      .brand-name {
        font-size: 28px;
        line-height: 1.15;
        font-weight: 800;
        color: #0f172a;
      }

      .brand-subtitle {
        margin-top: 8px;
        font-size: 15px;
        color: #475569;
      }

      .menu-title {
        margin-top: 28px;
        text-align: center;
      }

      .menu-title h1 {
        margin: 0;
        font-size: 30px;
        line-height: 1.15;
        font-weight: 800;
        color: #0f172a;
      }

      .menu-title p {
        margin: 10px 0 0;
        font-size: 14px;
        color: #64748b;
      }

      .meta-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
        padding: 24px 32px 10px;
      }

      .meta-card {
        border: 1px solid #dbe4ee;
        border-radius: 18px;
        background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
        padding: 16px 18px;
        min-height: 84px;
      }

      .meta-label {
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.16em;
        color: #0f766e;
        margin-bottom: 8px;
      }

      .meta-value {
        font-size: 16px;
        line-height: 1.45;
        color: #0f172a;
        font-weight: 600;
      }

      .content {
        padding: 10px 32px 34px;
      }

      .notes-card {
        border: 1px solid #e0e7ef;
        border-radius: 18px;
        background: linear-gradient(180deg, #fcfdff 0%, #f8fafc 100%);
        padding: 18px 20px;
        margin-bottom: 20px;
      }

      .section-label {
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.16em;
        color: #7c3aed;
        margin-bottom: 10px;
      }

      .notes-text {
        font-size: 15px;
        line-height: 1.75;
        color: #334155;
      }

      .menu-section {
        border-top: 1px solid #dbe4ee;
        padding: 20px 0 0;
        margin-top: 18px;
      }

      .menu-section:first-of-type {
        margin-top: 0;
      }

      .menu-section-title {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        font-size: 15px;
        font-weight: 800;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: #0f766e;
        padding-bottom: 8px;
        border-bottom: 2px solid #c8d7e6;
      }

      .menu-list {
        margin: 14px 0 0;
        padding: 0 0 0 22px;
      }

      .menu-list li {
        margin: 0 0 10px;
        color: #1e293b;
        font-size: 16px;
        line-height: 1.7;
      }

      .footer {
        border-top: 1px solid #dbe4ee;
        text-align: center;
        padding: 18px 24px 22px;
        font-size: 12px;
        color: #94a3b8;
      }

      @media print {
        html, body {
          background: #ffffff;
        }

        body {
          padding: 0;
        }

        .sheet {
          max-width: 100%;
          border: none;
          border-radius: 0;
          box-shadow: none;
        }
      }
    </style>
  </head>
  <body>
    <main class="sheet">
      <section class="hero">
        <div class="hero-top">
          <div class="brand">
            <div class="brand-logo-wrap">
              ${
                logoUrl
                  ? `<img class="brand-logo" src="${escapeHtml(logoUrl)}" alt="Logo ristorante" />`
                  : `<div class="brand-fallback">MENU</div>`
              }
            </div>

            <div>
              <div class="brand-kicker">PROPOSTA MENU CLIENTE</div>
              <div class="brand-name">${restaurantName}</div>
              <div class="brand-subtitle">Documento professionale generato da WePAX Events</div>
            </div>
          </div>
        </div>

        <div class="menu-title">
          <h1>${menuName}</h1>
          <p>Layout ottimizzato per stampa o salvataggio in PDF</p>
        </div>
      </section>

      <section class="meta-grid">
        <div class="meta-card">
          <div class="meta-label">CLIENTE</div>
          <div class="meta-value">${clientName}</div>
        </div>

        <div class="meta-card">
          <div class="meta-label">DATA EVENTO</div>
          <div class="meta-value">${eventDate}</div>
        </div>

        <div class="meta-card">
          <div class="meta-label">PAX PREVISTI</div>
          <div class="meta-value">${guests}</div>
        </div>

        <div class="meta-card">
          <div class="meta-label">FORMATO</div>
          <div class="meta-value">Menu cliente professionale</div>
        </div>
      </section>

      <section class="content">
        ${notesBlock}
        ${sectionsBlock}
      </section>

      <footer class="footer">
        Documento generato da WePAX • Event Menu Builder
      </footer>
    </main>
  </body>
</html>
  `;
}

export default function EventMenuBuilderPage() {
  const sp = useSearchParams();

  const templateId = safeValue(sp.get("template"));
  const mode = safeValue(sp.get("mode")) || "custom";
  const initialEventSheetId = safeValue(sp.get("eventSheetId"));
  const initialClientName = safeValue(sp.get("clientName"));
  const initialEventDate = safeValue(sp.get("eventDate"));
  const initialGuests = safeValue(sp.get("guests"));

  const activeRestaurantId = useRestaurantStore((s: any) => {
    return (s?.restaurantId || s?.restaurant_id || s?.selectedRestaurantId || "")
      .toString()
      .trim();
  });

  const restaurantDisplayName = useRestaurantStore((s: any) => {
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

  const restaurantLogoUrl = useRestaurantStore((s: any) => {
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

  const template = useMemo(
    () => MENU_TEMPLATES.find((x) => x.id === templateId) || null,
    [templateId],
  );

  const [linkedEventSheetId, setLinkedEventSheetId] = useState(initialEventSheetId);
  const [displayClientName, setDisplayClientName] = useState(initialClientName);
  const [displayEventDate, setDisplayEventDate] = useState(initialEventDate);
  const [displayGuests, setDisplayGuests] = useState(initialGuests);

  const initialTitle = useMemo(() => {
    if (displayClientName) return `Menu evento • ${displayClientName}`;
    if (template?.name) return `${template.name} • Personalizzato`;
    return "Nuovo menu evento";
  }, [displayClientName, template]);

  const [menuName, setMenuName] = useState(initialTitle);
  const [menuNotes, setMenuNotes] = useState(template?.notes || "");
  const [items, setItems] = useState<string[]>(template?.items || [""]);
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
  const [quickAdults, setQuickAdults] = useState(initialGuests || "");
  const [quickChildren, setQuickChildren] = useState("");
  const [quickMessage, setQuickMessage] = useState("");
  const [quickCreateBusy, setQuickCreateBusy] = useState(false);
  const [quickCreateError, setQuickCreateError] = useState("");
  const [quickCreateSuccess, setQuickCreateSuccess] = useState("");

  const quickGuestsTotal = useMemo(() => {
    const adults = Number.parseInt(quickAdults.trim(), 10);
    const children = Number.parseInt(quickChildren.trim(), 10);

    const safeAdults = Number.isFinite(adults) && adults > 0 ? adults : 0;
    const safeChildren = Number.isFinite(children) && children >= 0 ? children : 0;

    const total = safeAdults + safeChildren;
    return total > 0 ? total : 0;
  }, [quickAdults, quickChildren]);

  function updateItem(index: number, value: string) {
    setItems((prev) => prev.map((x, i) => (i === index ? value : x)));
  }

  function addItem() {
    setItems((prev) => [...prev, ""]);
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  const cleanItems = useMemo(
    () => items.map((x) => x.trim()).filter(Boolean),
    [items],
  );

  const menuSections = useMemo(() => buildMenuSections(cleanItems), [cleanItems]);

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

      if (
        typeof inquiry.guests_total === "number" &&
        inquiry.guests_total > 0 &&
        !displayGuests
      ) {
        setDisplayGuests(String(inquiry.guests_total));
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
        setItems(
          normalizeMenuItems(row.items).length ? normalizeMenuItems(row.items) : [""],
        );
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
  ]);

  async function handleCreateQuickEventSheet() {
    if (linkedEventSheetId) {
      setQuickCreateError("");
      return;
    }

    if (!restaurantId) {
      setQuickCreateError(
        "Tenant non disponibile. Apri il builder dal ristorante corretto o ricarica la pagina.",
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

    const adultsNum = Number.parseInt(quickAdults.trim(), 10);
    const childrenNum = Number.parseInt(quickChildren.trim(), 10);

    const adults =
      Number.isFinite(adultsNum) && adultsNum > 0 ? adultsNum : null;
    const children =
      Number.isFinite(childrenNum) && childrenNum >= 0 ? childrenNum : 0;

    if (!adults || adults <= 0) {
      setQuickCreateError("Inserisci almeno il numero degli adulti.");
      setQuickCreateSuccess("");
      return;
    }

    const guestsTotal = adults + children;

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
      adults,
      children,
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
        adults,
        children,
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
      templateId,
      mode,
      eventSheetId: data.id,
      clientName: fullName,
      eventDate: quickEventDate.trim(),
      guests: String(guestsTotal),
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
      setSaveError("Restaurant non risolto dalla scheda evento. Salvataggio bloccato.");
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

    const payload = {
      restaurant_id: restaurantId,
      inquiry_id: linkedEventSheetId,
      name: cleanName,
      notes: menuNotes.trim() || null,
      items: cleanItems,
      template_id: templateId || null,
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
      const logoAsset = await fetchImageAsBytes(restaurantLogoUrl);

      const resolvedRestaurantName = restaurantDisplayName || "WePAX Events";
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
                width: { size: 18, type: WidthType.PERCENTAGE },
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
                            transformation: { width: 78, height: 78 },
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
                width: { size: 82, type: WidthType.PERCENTAGE },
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
                        size: 30,
                        color: "0F172A",
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 60 },
                    children: [
                      new TextRun({
                        text: "Proposta menu cliente",
                        italics: true,
                        size: 22,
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
        ],
      });

      const sectionParagraphs: Paragraph[] = [];
      for (const section of menuSections) {
        sectionParagraphs.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 300, after: 120 },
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
                size: 24,
                color: "0F766E",
              }),
            ],
          }),
        );

        for (const sectionItem of section.items) {
          sectionParagraphs.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { before: 40, after: 80 },
              children: [
                new TextRun({
                  text: sectionItem,
                  size: 24,
                  color: "1E293B",
                }),
              ],
            }),
          );
        }
      }

      const children = [
        headerTable,
        new Paragraph({ spacing: { after: 220 } }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 80, after: 100 },
          children: [
            new TextRun({
              text: cleanName,
              bold: true,
              size: 34,
              color: "0F172A",
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 260 },
          children: [
            new TextRun({
              text: "Documento cliente - proposta professionale",
              italics: true,
              size: 22,
              color: "64748B",
            }),
          ],
        }),
        infoTable,
        ...(resolvedNotes
          ? [
              new Paragraph({
                heading: HeadingLevel.HEADING_3,
                spacing: { before: 280, after: 100 },
                children: [
                  new TextRun({
                    text: "Note del menu",
                    bold: true,
                    size: 24,
                    color: "0F766E",
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 180 },
                children: [
                  new TextRun({
                    text: resolvedNotes,
                    size: 22,
                    color: "334155",
                  }),
                ],
              }),
            ]
          : []),
        ...sectionParagraphs,
        new Paragraph({
          spacing: { before: 320 },
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: "Documento generato da WePAX - Event Menu Builder",
              italics: true,
              size: 18,
              color: "94A3B8",
            }),
          ],
        }),
      ];

      const doc = new Document({
        creator: "WePAX",
        title: cleanName,
        description: "Menu cliente professionale esportato dal builder eventi",
        sections: [
          {
            properties: {
              page: {
                margin: {
                  top: 900,
                  right: 900,
                  bottom: 900,
                  left: 900,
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
        error?.message || "Export DOCX non riuscito. Verifica libreria o branding disponibile.",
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
      const resolvedRestaurantName = restaurantDisplayName || "WePAX Events";
      const resolvedClientName =
        displayClientName || quickFullName || "Cliente da definire";
      const resolvedEventDate = formatEventDate(displayEventDate || quickEventDate);
      const resolvedGuests =
  (displayGuests || (quickGuestsTotal > 0 ? String(quickGuestsTotal) : "")).trim() ||
  "Da definire";
      const resolvedNotes = menuNotes.trim();

      const printWindow = window.open("", "_blank", "noopener,noreferrer,width=980,height=1200");

      if (!printWindow) {
        setPdfError("Popup bloccato dal browser. Consenti l'apertura della finestra per esportare il PDF.");
        setPdfBusy(false);
        return;
      }

      const html = buildPdfPrintHtml({
        restaurantName: resolvedRestaurantName,
        logoUrl: restaurantLogoUrl,
        menuName: cleanName,
        clientName: resolvedClientName,
        eventDate: resolvedEventDate,
        guests: resolvedGuests,
        notes: resolvedNotes,
        sections: menuSections,
      });

      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();

      const triggerPrint = () => {
        printWindow.focus();
        printWindow.print();
      };

      if ("requestAnimationFrame" in printWindow) {
        printWindow.requestAnimationFrame(() => {
          window.setTimeout(triggerPrint, 250);
        });
      } else {
        window.setTimeout(triggerPrint, 350);
      }
    } catch (error: any) {
      setPdfError(
        error?.message || "Export PDF non riuscito. Riprova con il popup abilitato.",
      );
    } finally {
      setPdfBusy(false);
    }
  }

  const saveLabel = existingMenuId ? "Aggiorna menu" : "Salva menu";

  return (
    <div className="mx-auto max-w-6xl print:max-w-none">
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between print:hidden">
        <div>
          <Link
            href="/admin/events/menus"
            className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-cyan-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna a Menu Eventi
          </Link>

          <div className="mt-3 flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/15 to-emerald-500/10 shadow-[0_10px_30px_rgba(8,145,178,0.12)]">
              <UtensilsCrossed className="h-5 w-5 text-cyan-100" />
            </div>

            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-200">
                <Sparkles className="h-3.5 w-3.5" />
                Events Enterprise 2030
              </div>

              <h1 className="mt-3 text-2xl font-black text-slate-50">
                Builder Menu Evento
              </h1>

              <p className="mt-1 text-sm text-slate-400">
                Componi una proposta menu personalizzata partendo da un template
                o da zero.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-sm text-emerald-200">
            <Sparkles className="h-4 w-4" />
            Builder V1
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2 text-sm text-slate-100 transition hover:bg-white/[0.08]"
          >
            <Printer className="h-4 w-4" />
            Stampa bozza
          </button>

          <button
            type="button"
            onClick={() => void handleExportPdf()}
            disabled={!canExportPdf}
            className="inline-flex items-center gap-2 rounded-2xl border border-fuchsia-500/30 bg-fuchsia-500/10 px-4 py-2 text-sm text-fuchsia-100 transition hover:bg-fuchsia-500/15 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pdfBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileDown className="h-4 w-4" />
            )}
            Export PDF
          </button>

          <button
            type="button"
            onClick={() => void handleExportDocx()}
            disabled={!canExportDocx}
            className="inline-flex items-center gap-2 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-sm text-violet-100 transition hover:bg-violet-500/15 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {docxBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileDown className="h-4 w-4" />
            )}
            Export DOCX
          </button>

          {existingMenuId ? (
            <Link
              href={menuPrintHref}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100 transition hover:bg-emerald-500/15"
            >
              <Printer className="h-4 w-4" />
              Stampa menu
            </Link>
          ) : null}

          <button
            type="button"
            onClick={() => void handleSaveMenu()}
            disabled={!canSave || saveBusy || loadingExisting}
            className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-500/15 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saveBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saveLabel}
          </button>
        </div>
      </header>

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
        <section className="mb-6 rounded-3xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 to-orange-500/5 p-5 print:hidden">
          <div className="mb-4 inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-amber-200">
            <UserPlus2 className="h-4 w-4" />
            Crea scheda evento rapida
          </div>

          <p className="mb-4 text-sm text-amber-100/90">
            Questo menu non è ancora collegato a una scheda evento. Per evitare menu
            orfani, crea prima una scheda evento rapida con i dati minimi del cliente.
          </p>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className="text-sm text-slate-200">Nome cliente / referente</span>
              <input
                value={quickFullName}
                onChange={(e) => setQuickFullName(e.target.value)}
                className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                placeholder="Es. Mario Rossi"
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm text-slate-200">Telefono</span>
              <input
                value={quickPhone}
                onChange={(e) => setQuickPhone(e.target.value)}
                className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                placeholder="Es. 3331234567"
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm text-slate-200">Email</span>
              <input
                value={quickEmail}
                onChange={(e) => setQuickEmail(e.target.value)}
                className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                placeholder="Es. cliente@email.it"
              />
            </label>

            <div className="grid gap-4 md:grid-cols-3 md:col-span-2">
              <label className="flex flex-col gap-2">
                <span className="text-sm text-slate-200">Adulti</span>
                <input
                  value={quickAdults}
                  onChange={(e) => setQuickAdults(e.target.value)}
                  className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                  placeholder="Es. 24"
                  inputMode="numeric"
                />
              </label>

              <label className="flex flex-col gap-2">
                <span className="text-sm text-slate-200">Bambini</span>
                <input
                  value={quickChildren}
                  onChange={(e) => setQuickChildren(e.target.value)}
                  className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                  placeholder="Es. 6"
                  inputMode="numeric"
                />
              </label>

              <div className="flex flex-col gap-2">
                <span className="text-sm text-slate-200">Totale pax</span>
                <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/10 px-4 py-3 text-sm font-semibold text-cyan-100">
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
                className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none"
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm text-slate-200">Ora preferita</span>
              <input
                type="time"
                value={quickEventTime}
                onChange={(e) => setQuickEventTime(e.target.value)}
                className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none"
              />
            </label>
          </div>

          <label className="mt-4 flex flex-col gap-2">
            <span className="text-sm text-slate-200">Nota iniziale richiesta</span>
            <textarea
              value={quickMessage}
              onChange={(e) => setQuickMessage(e.target.value)}
              rows={4}
              className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
              placeholder="Es. Chiamata telefonica, richiesta per compleanno, preferenza tavolo, allergie, budget…"
            />
          </label>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleCreateQuickEventSheet()}
              disabled={!canCreateQuickSheet || quickCreateBusy}
              className="inline-flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/15 px-4 py-2 text-sm text-amber-100 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {quickCreateBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus2 className="h-4 w-4" />
              )}
              Crea scheda evento rapida
            </button>

            <div className="inline-flex items-center rounded-2xl border border-white/10 bg-black/10 px-4 py-2 text-sm text-slate-300">
              Tenant attivo: {restaurantId || "non disponibile"}
            </div>
          </div>
        </section>
      ) : null}

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-3xl border border-cyan-500/15 bg-gradient-to-br from-cyan-500/[0.06] via-white/[0.03] to-white/[0.02] p-5 md:col-span-2">
          <div className="mb-4 text-xs uppercase tracking-[0.18em] text-cyan-300">
            Identità menu
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className="text-sm text-slate-300">Nome menu</span>
              <input
                value={menuName}
                onChange={(e) => setMenuName(e.target.value)}
                className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none ring-0 placeholder:text-slate-500"
                placeholder="Es. Menu evento • Rossi"
              />
            </label>

            <div className="rounded-2xl border border-cyan-500/15 bg-cyan-500/[0.06] p-4">
              <div className="text-[11px] uppercase tracking-[0.16em] text-cyan-200/80">
                Modalità
              </div>
              <div className="mt-1 text-sm text-slate-100">
                {mode === "custom" ? "Personalizzato" : "Template"}
              </div>
            </div>

            <div className="rounded-2xl border border-violet-500/15 bg-violet-500/[0.06] p-4">
              <div className="text-[11px] uppercase tracking-[0.16em] text-violet-200/80">
                Template di partenza
              </div>
              <div className="mt-1 text-sm text-slate-100">
                {template?.name || "Nessun template"}
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-500/15 bg-emerald-500/[0.06] p-4">
              <div className="text-[11px] uppercase tracking-[0.16em] text-emerald-200/80">
                Scheda evento collegata
              </div>
              <div className="mt-1 text-sm text-slate-100">
                {linkedEventSheetId || "Non collegata"}
              </div>
            </div>
          </div>

          <label className="mt-4 flex flex-col gap-2">
            <span className="text-sm text-slate-300">Note menu</span>
            <textarea
              value={menuNotes}
              onChange={(e) => setMenuNotes(e.target.value)}
              rows={4}
              className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none ring-0 placeholder:text-slate-500"
              placeholder="Descrizione, stile servizio, bevande incluse, note commerciali…"
            />
          </label>
        </div>

        <div className="rounded-3xl border border-fuchsia-500/15 bg-gradient-to-br from-fuchsia-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
          <div className="mb-4 text-xs uppercase tracking-[0.18em] text-fuchsia-200">
            Contesto evento
          </div>

          <div className="space-y-3 text-sm">
            <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
              <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                Cliente
              </div>
              <div className="mt-1 text-slate-200">
                {displayClientName || quickFullName || "—"}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
              <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                Data evento
              </div>
              <div className="mt-1 text-slate-200">
                {displayEventDate || quickEventDate || "—"}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
              <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                Pax
              </div>
              <div className="mt-1 text-slate-200">
                {displayGuests || (quickGuestsTotal > 0 ? String(quickGuestsTotal) : "") || "—"}
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-500/15 bg-emerald-500/[0.06] p-3">
              <div className="text-[11px] uppercase tracking-[0.16em] text-emerald-200/80">
                Stato persistenza
              </div>
              <div className="mt-1 text-slate-100">
                {!linkedEventSheetId
                  ? "Prima crea la scheda evento rapida"
                  : existingMenuId
                    ? "Menu già salvato"
                    : "Pronto per primo salvataggio"}
              </div>
            </div>

            <div className="rounded-2xl border border-violet-500/15 bg-violet-500/[0.06] p-3">
              <div className="text-[11px] uppercase tracking-[0.16em] text-violet-200/80">
                Branding ristorante
              </div>
              <div className="mt-1 text-slate-100">
                {restaurantDisplayName || "Non disponibile in store"}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {restaurantLogoUrl
                  ? "Logo disponibile per export PDF e DOCX"
                  : "Logo non trovato in store: export senza logo"}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {linkedEventSheetId ? (
              <Link
                href={`/admin/events/manage/${encodeURIComponent(linkedEventSheetId)}`}
                className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-500/15"
              >
                <FileText className="h-4 w-4" />
                Torna alla scheda evento
              </Link>
            ) : null}

            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={!canExportPdf}
              className="inline-flex items-center gap-2 rounded-2xl border border-fuchsia-500/30 bg-fuchsia-500/10 px-4 py-2 text-sm text-fuchsia-100 transition hover:bg-fuchsia-500/15 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pdfBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="h-4 w-4" />
              )}
              Export PDF professionale
            </button>

            <button
              type="button"
              onClick={() => void handleExportDocx()}
              disabled={!canExportDocx}
              className="inline-flex items-center gap-2 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-sm text-violet-100 transition hover:bg-violet-500/15 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {docxBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="h-4 w-4" />
              )}
              Export DOCX professionale
            </button>

            {existingMenuId ? (
              <Link
                href={menuPrintHref}
                className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100 transition hover:bg-emerald-500/15"
              >
                <Printer className="h-4 w-4" />
                Stampa menu
              </Link>
            ) : null}

            <Link
              href="/admin/events/menus"
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2 text-sm text-slate-100 transition hover:bg-white/[0.08]"
            >
              <PenSquare className="h-4 w-4" />
              Cambia template
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-emerald-500/15 bg-gradient-to-br from-emerald-500/[0.05] via-white/[0.03] to-white/[0.02] p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.18em] text-emerald-200">
              Struttura menu
            </div>
            <div className="mt-1 text-sm text-slate-300">
              Aggiungi, modifica o rimuovi voci del menu.
            </div>
          </div>

          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100 transition hover:bg-emerald-500/15"
          >
            <Plus className="h-4 w-4" />
            Aggiungi voce
          </button>
        </div>

        <div className="space-y-3">
          {items.map((item, idx) => (
            <div
              key={`item:${idx}`}
              className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-black/10 p-3 sm:flex-row sm:items-center"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-500/20 bg-cyan-500/10 text-sm font-semibold text-cyan-200">
                {idx + 1}
              </div>

              <input
                value={item}
                onChange={(e) => updateItem(idx, e.target.value)}
                className="flex-1 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-100 outline-none ring-0 placeholder:text-slate-500"
                placeholder="Es. Antipasto della casa"
              />

              <button
                type="button"
                onClick={() => removeItem(idx)}
                className="inline-flex items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3 py-3 text-rose-200 transition hover:bg-rose-500/15"
                title="Rimuovi voce"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-cyan-500/15 bg-gradient-to-br from-cyan-500/[0.05] via-white/[0.03] to-white/[0.02] p-5">
        <div className="mb-4 text-xs uppercase tracking-[0.18em] text-cyan-200">
          Anteprima menu
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/10 p-5">
          <h2 className="text-xl font-bold text-slate-50">
            {menuName || "Nuovo menu evento"}
          </h2>

          <div className="mt-2 text-sm text-slate-400">
            {(displayClientName || quickFullName) ? (
              <>Cliente: {displayClientName || quickFullName} • </>
            ) : null}
            {(displayEventDate || quickEventDate) ? (
              <>Data: {displayEventDate || quickEventDate} • </>
            ) : null}
            {(displayGuests || quickGuestsTotal > 0) ? (
              <>Pax: {displayGuests || String(quickGuestsTotal)}</>
            ) : null}
          </div>

          {menuNotes.trim() ? (
            <div className="mt-4 rounded-2xl border border-violet-500/15 bg-violet-500/[0.06] p-4 whitespace-pre-wrap text-sm leading-6 text-slate-300">
              {menuNotes}
            </div>
          ) : null}

          <div className="mt-5">
            <div className="mb-2 text-sm font-semibold text-slate-200">
              Composizione
            </div>

            {menuSections.length ? (
              <div className="space-y-4">
                {menuSections.map((section, sectionIndex) => (
                  <div
                    key={`section:${section.title}:${sectionIndex}`}
                    className="rounded-2xl border border-white/10 bg-black/20 p-4"
                  >
                    <div className="text-sm font-semibold uppercase tracking-[0.14em] text-cyan-200">
                      {section.title}
                    </div>

                    <ul className="mt-3 space-y-2 text-sm text-slate-300">
                      {section.items.map((item, idx) => (
                        <li key={`preview:${section.title}:${idx}`}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-slate-500">
                Nessuna voce inserita.
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-dashed border-fuchsia-500/20 bg-gradient-to-br from-fuchsia-500/[0.05] to-white/[0.02] p-5">
        <div className="mb-2 text-xs uppercase tracking-[0.18em] text-fuchsia-200">
          Step successivo già pronto
        </div>

        <p className="text-sm text-slate-300">
          Builder aggiornato con export PDF professionale, export DOCX professionale,
          separazione portate e supporto branding/logo se presenti nello store attivo.
        </p>
      </section>
    </div>
  );
}