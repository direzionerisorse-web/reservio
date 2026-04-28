// app/admin/events/menus/print/[id]/page.tsx
"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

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

type EventInquiryRow = {
  id: string;
  restaurant_id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  guests_total: number | null;
  preferred_date: string | null;
  preferred_time: string | null;
  message: string | null;
  status: string | null;
  source: string | null;
};

type RestaurantRow = {
  id: string;
  name: string | null;
  public_display_name?: string | null;
  logo_url?: string | null;
};

type MenuSection = {
  title: string;
  items: string[];
};

function cls(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function safeStr(v: unknown, max = 4000) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  return s.length > max ? s.slice(0, max) : s;
}

function safeRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function safeNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;

  if (typeof value === "string") {
    const parsed = Number(value.replace(",", ".").trim());
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function normalizeInquiryPayload(value: unknown): EventInquiryRow | null {
  const row = safeRecord(value);
  if (!row) return null;

  const id = safeStr(row.id, 120);
  const restaurantId = safeStr(row.restaurant_id, 120);
  if (!id || !restaurantId) return null;

  return {
    id,
    restaurant_id: restaurantId,
    full_name: safeStr(row.full_name, 240) || null,
    phone: safeStr(row.phone, 80) || null,
    email: safeStr(row.email, 240) || null,
    guests_total: safeNumber(row.guests_total),
    preferred_date: safeStr(row.preferred_date, 40) || null,
    preferred_time: safeStr(row.preferred_time, 40) || null,
    message: safeStr(row.message, 12000) || null,
    status: safeStr(row.status, 80) || null,
    source: safeStr(row.source, 120) || null,
  };
}

async function loadInquiryFromApi(id: string): Promise<EventInquiryRow | null> {
  const cleanId = safeStr(id, 160);
  if (!cleanId) return null;

  const res = await fetch(
    `/api/admin/event-inquiries/${encodeURIComponent(cleanId)}`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    },
  );

  const json = (await res.json().catch(() => null)) as
    | Record<string, unknown>
    | null;

  if (!res.ok) {
    throw new Error(
      String(json?.error || json?.message || `Lettura scheda non riuscita`),
    );
  }

  const payload = json?.item || json?.inquiry || json?.data || json;

  return normalizeInquiryPayload(payload);
}

function normalizeMenuItems(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  const out: string[] = [];

  for (const item of value) {
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (trimmed) out.push(trimmed);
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
          if (trimmed) out.push(trimmed);
        }
      }
    }
  }

  return out;
}

function formatDateIT(iso: string | null | undefined) {
  const s = safeStr(iso, 40);
  if (!s) return "Da definire";

  const match = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return s;

  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(y, m - 1, d);

  return dt.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatTimeIT(value: string | null | undefined) {
  const raw = safeStr(value, 40);
  if (!raw) return "Da definire";

  const match = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return raw;

  return `${String(match[1]).padStart(2, "0")}:${match[2]}`;
}

function formatDateTimeIT(value: string | null | undefined) {
  const s = safeStr(value, 80);
  if (!s) return "—";

  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;

  return d.toLocaleString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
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

function extractQuoteLines(notes: string) {
  const lines = notes
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const start = lines.findIndex((line) =>
    line.toLowerCase().includes("prospetto economico"),
  );

  if (start < 0) {
    return {
      cleanNotes: notes.trim(),
      quoteLines: [] as string[],
    };
  }

  return {
    cleanNotes: lines.slice(0, start).join("\n").trim(),
    quoteLines: lines.slice(start + 1),
  };
}

function PrintField({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  return (
    <div className="print-field">
      <div className="print-label">{label}</div>
      <div className="print-value">{safeStr(value, 500) || "Da definire"}</div>
    </div>
  );
}

export default function EventMenuPrintPage() {
  const params = useParams<{ id: string }>();
  const menuId = useMemo(() => String(params?.id || "").trim(), [params]);

  const store: any = useRestaurantStore() as any;
  const restaurantId: string | null =
    store?.restaurantId ??
    store?.restaurant_id ??
    store?.currentRestaurantId ??
    store?.restaurant?.id ??
    null;

  const storeRestaurantName =
    safeStr(store?.restaurantName, 200) ||
    safeStr(store?.restaurant_name, 200) ||
    safeStr(store?.selectedRestaurantName, 200) ||
    safeStr(store?.name, 200) ||
    safeStr(store?.restaurant?.name, 200);

  const storeRestaurantLogo =
    safeStr(store?.restaurantLogo, 500) ||
    safeStr(store?.restaurant_logo, 500) ||
    safeStr(store?.selectedRestaurantLogo, 500) ||
    safeStr(store?.logoUrl, 500) ||
    safeStr(store?.logo_url, 500) ||
    safeStr(store?.restaurant?.logo_url, 500);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [restaurantName, setRestaurantName] = useState("");
  const [restaurantLogoUrl, setRestaurantLogoUrl] = useState("");
  const [menuRow, setMenuRow] = useState<EventMenuRow | null>(null);
  const [inquiryRow, setInquiryRow] = useState<EventInquiryRow | null>(null);

  const menuItems = useMemo(
    () => normalizeMenuItems(menuRow?.items),
    [menuRow?.items],
  );

  const menuSections = useMemo(() => buildMenuSections(menuItems), [menuItems]);

  const notesData = useMemo(() => {
    return extractQuoteLines(safeStr(menuRow?.notes, 12000));
  }, [menuRow?.notes]);

  const printCss = useMemo(() => {
    return `
@page {
  size: A4 portrait;
  margin: 13mm;
}

html,
body {
  background: #ffffff !important;
}

* {
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

body {
  margin: 0;
}

.noprint {
  display: none !important;
}

.print-shell {
  font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial;
  color: #0f172a;
  background: #ffffff;
}

.print-page {
  max-width: 820px;
  margin: 0 auto;
}

.print-card {
  border: 1px solid #dbe4ee;
  border-radius: 26px;
  overflow: hidden;
  background: #ffffff;
}

.print-hero {
  padding: 28px 32px 26px;
  border-bottom: 1px solid #dbe4ee;
  background:
    radial-gradient(circle at top right, rgba(14, 165, 233, 0.10), transparent 30%),
    radial-gradient(circle at top left, rgba(16, 185, 129, 0.08), transparent 28%),
    linear-gradient(135deg, #ffffff 0%, #f8fafc 100%);
}

.print-brand {
  display: grid;
  grid-template-columns: 180px 1fr;
  align-items: center;
  gap: 26px;
}

.print-logo-wrap {
  width: 180px;
  height: 96px;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  overflow: hidden;
}

.print-logo {
  width: 170px !important;
  height: 90px !important;
  object-fit: contain;
  object-position: left center;
}

.print-logo-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 150px;
  height: 74px;
  border-radius: 20px;
  border: 1px solid #dbe4ee;
  background: #ffffff;
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 0.22em;
  color: #0f766e;
}

.print-kicker {
  font-size: 10px;
  font-weight: 950;
  letter-spacing: 0.24em;
  color: #0f766e;
  text-transform: uppercase;
}

.print-restaurant {
  margin-top: 8px;
  font-size: 32px;
  line-height: 1.05;
  font-weight: 950;
  color: #0f172a;
}

.print-subtitle {
  margin-top: 8px;
  font-size: 14px;
  color: #475569;
}

.print-title {
  margin-top: 30px;
  text-align: left;
}

.print-title h1 {
  margin: 0;
  font-size: 34px;
  line-height: 1.12;
  letter-spacing: -0.035em;
  font-weight: 950;
  color: #0f172a;
}

.print-title p {
  margin: 9px 0 0;
  font-size: 14px;
  color: #64748b;
}

.print-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  padding: 20px 32px 4px;
}

.print-field {
  border: 1px solid #dbe4ee;
  border-radius: 16px;
  background: #ffffff;
  padding: 13px 14px;
  min-height: 72px;
}

.print-label {
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.15em;
  color: #0f766e;
  text-transform: uppercase;
}

.print-value {
  margin-top: 8px;
  font-size: 14px;
  line-height: 1.42;
  font-weight: 750;
  color: #0f172a;
  white-space: pre-wrap;
}

.print-content {
  padding: 22px 32px 30px;
}

.print-menu-heading {
  margin: 0 0 18px;
  font-size: 11px;
  font-weight: 950;
  letter-spacing: 0.18em;
  color: #0f766e;
  text-transform: uppercase;
}

.print-section {
  break-inside: avoid;
  border-top: 1px solid #dbe4ee;
  padding-top: 18px;
  margin-top: 18px;
}

.print-section:first-of-type {
  margin-top: 0;
}

.print-section-title {
  display: inline-block;
  padding-bottom: 7px;
  border-bottom: 2px solid #0f766e;
  color: #0f766e;
  font-size: 14px;
  font-weight: 950;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.print-list {
  margin: 15px 0 0;
  padding-left: 22px;
}

.print-list li {
  margin-bottom: 10px;
  color: #0f172a;
  font-size: 16px;
  line-height: 1.62;
}

.print-notes {
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  background: #f8fafc;
  padding: 16px 18px;
  margin-bottom: 18px;
  color: #334155;
  font-size: 14px;
  line-height: 1.65;
  white-space: pre-wrap;
}

.print-quote {
  break-inside: avoid;
  margin: 24px 0 0;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  background: #fbfdff;
  padding: 13px 15px;
}

.print-quote-title {
  font-size: 9.5px;
  font-weight: 950;
  letter-spacing: 0.16em;
  color: #64748b;
  text-transform: uppercase;
  margin-bottom: 8px;
}

.print-quote-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 5px 0;
  border-top: 1px solid #eef2f7;
  font-size: 12.5px;
  color: #475569;
}

.print-quote-line:first-of-type {
  border-top: none;
}

.print-footer {
  border-top: 1px solid #dbe4ee;
  text-align: center;
  padding: 15px 20px 18px;
  color: #94a3b8;
  font-size: 11px;
}

.screen-wrap {
  background: #020617;
  color: #e5e7eb;
  min-height: 100vh;
}

.screen-toolbar {
  position: sticky;
  top: 0;
  z-index: 10;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(2, 6, 23, 0.92);
  backdrop-filter: blur(14px);
}

.screen-toolbar-inner {
  max-width: 980px;
  margin: 0 auto;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.screen-button {
  border: 1px solid rgba(255, 255, 255, 0.10);
  background: rgba(255, 255, 255, 0.045);
  color: #e5e7eb;
  border-radius: 14px;
  padding: 9px 13px;
  font-size: 13px;
  font-weight: 800;
}

.screen-button:hover {
  background: rgba(255, 255, 255, 0.08);
}

.screen-page {
  max-width: 920px;
  margin: 0 auto;
  padding: 26px 16px 38px;
}

.screen-paper {
  background: #ffffff;
  color: #0f172a;
  border-radius: 28px;
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.35);
}

@media print {
  .noprint {
    display: none !important;
  }

  .screen-wrap {
    background: #ffffff !important;
    min-height: auto !important;
  }

  .screen-page {
    max-width: none !important;
    padding: 0 !important;
  }

  .screen-paper {
    box-shadow: none !important;
    border-radius: 0 !important;
  }

  .print-page {
    max-width: none !important;
  }

  .print-card {
    border-radius: 0 !important;
    border: none !important;
  }
}
`;
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setLoading(true);
      setError("");

      if (!restaurantId) {
        setError("Ristorante non selezionato.");
        setLoading(false);
        return;
      }

      if (!menuId) {
        setError("Menu non valido.");
        setLoading(false);
        return;
      }

      const menuRes = await supabase
        .from("event_menus")
        .select(
          "id, inquiry_id, restaurant_id, name, notes, items, template_id, created_at, updated_at",
        )
        .eq("id", menuId)
        .eq("restaurant_id", restaurantId)
        .maybeSingle<EventMenuRow>();

      if (cancelled) return;

      if (menuRes.error || !menuRes.data?.id) {
        setError("Menu evento non trovato o non accessibile.");
        setLoading(false);
        return;
      }

      const menu = menuRes.data;
      setMenuRow(menu);

      try {
        const [inquiry, restaurantRes] = await Promise.all([
          loadInquiryFromApi(menu.inquiry_id),
          supabase
            .from("restaurants")
            .select("id, name, public_display_name, logo_url")
            .eq("id", menu.restaurant_id)
            .maybeSingle<RestaurantRow>(),
        ]);

        if (cancelled) return;

        if (inquiry && inquiry.restaurant_id !== menu.restaurant_id) {
          setError("Scheda evento non coerente con il ristorante attivo.");
          setLoading(false);
          return;
        }

        setInquiryRow(inquiry);

        const dbRestaurantName =
          safeStr(restaurantRes.data?.public_display_name, 200) ||
          safeStr(restaurantRes.data?.name, 200);

        const dbRestaurantLogo = safeStr(restaurantRes.data?.logo_url, 500);

        setRestaurantName(dbRestaurantName || storeRestaurantName || "Ristorante");
        setRestaurantLogoUrl(dbRestaurantLogo || storeRestaurantLogo || "");
        setLoading(false);
      } catch (apiError) {
        if (cancelled) return;

        const message =
          apiError instanceof Error
            ? apiError.message
            : "Scheda evento collegata non leggibile.";

        setError(message || "Scheda evento collegata non leggibile.");
        setLoading(false);
      }
    }

    void run();

    return () => {
      cancelled = true;
    };
  }, [menuId, restaurantId, storeRestaurantName, storeRestaurantLogo]);

  if (!restaurantId) {
    return (
      <div className="p-4">
        <div className="text-sm text-red-700">Ristorante non selezionato.</div>
        <Link className="text-blue-600 underline" href="/admin/events/menus">
          Torna ai menu eventi
        </Link>
      </div>
    );
  }

  if (!menuId) {
    return (
      <div className="p-4">
        <div className="text-sm text-red-700">Menu mancante.</div>
        <Link className="text-blue-600 underline" href="/admin/events/menus">
          Torna ai menu eventi
        </Link>
      </div>
    );
  }

  const clientName = safeStr(inquiryRow?.full_name, 180) || "Cliente da definire";
  const eventDate = formatDateIT(inquiryRow?.preferred_date);
  const eventTime = formatTimeIT(inquiryRow?.preferred_time);
  const guests =
    typeof inquiryRow?.guests_total === "number" && inquiryRow.guests_total > 0
      ? String(inquiryRow.guests_total)
      : "Da definire";

  return (
    <div className="screen-wrap">
      <style dangerouslySetInnerHTML={{ __html: printCss }} />

      <div className="screen-toolbar noprint">
        <div className="screen-toolbar-inner">
          <Link
            className="screen-button"
            href={
              inquiryRow?.id
                ? `/admin/events/manage/${encodeURIComponent(inquiryRow.id)}`
                : "/admin/events/menus"
            }
          >
            ← Indietro
          </Link>

          <button
            className="screen-button"
            onClick={() => window.print()}
            type="button"
          >
            Stampa
          </button>

          <Link className="screen-button" href="/admin/events/menus">
            Menu eventi
          </Link>

          <div className="ml-auto text-xs text-slate-400">
            Formato A4 pronto per il cliente
          </div>
        </div>
      </div>

      <main className="screen-page">
        <div className="screen-paper">
          <div className={cls("print-shell", "print-page")}>
            {loading ? (
              <div className="p-8 text-sm text-slate-600">Caricamento…</div>
            ) : error ? (
              <div className="p-8 text-sm text-red-700">{error}</div>
            ) : menuRow ? (
              <section className="print-card">
                <div className="print-hero">
                  <div className="print-brand">
                    <div className="print-logo-wrap">
                      {restaurantLogoUrl ? (
                        <Image
                          src={restaurantLogoUrl}
                          alt="Logo ristorante"
                          width={170}
                          height={90}
                          className="print-logo"
                          unoptimized
                        />
                      ) : (
                        <div className="print-logo-fallback">MENU</div>
                      )}
                    </div>

                    <div>
                      <div className="print-kicker">Proposta menu cliente</div>
                      <div className="print-restaurant">
                        {restaurantName || "Ristorante"}
                      </div>
                      <div className="print-subtitle">
                        Menu preparato per l’evento
                      </div>
                    </div>
                  </div>

                  <div className="print-title">
                    <h1>{safeStr(menuRow.name, 220) || "Menu evento"}</h1>
                    <p>Documento pronto per stampa o salvataggio in PDF</p>
                  </div>
                </div>

                <div className="print-grid">
                  <PrintField label="Cliente" value={clientName} />
                  <PrintField label="Data evento" value={eventDate} />
                  <PrintField label="Ora" value={eventTime} />
                  <PrintField label="Pax previsti" value={guests} />
                </div>

                <div className="print-content">
                  {notesData.cleanNotes ? (
                    <div className="print-notes">{notesData.cleanNotes}</div>
                  ) : null}

                  {menuSections.length ? (
                    <>
                      <div className="print-menu-heading">Menu proposto</div>

                      {menuSections.map((section, sectionIndex) => (
                        <section
                          className="print-section"
                          key={`menu-section:${section.title}:${sectionIndex}`}
                        >
                          <div className="print-section-title">
                            {section.title}
                          </div>

                          <ul className="print-list">
                            {section.items.map((item, itemIndex) => (
                              <li
                                key={`menu-item:${section.title}:${itemIndex}`}
                              >
                                {item}
                              </li>
                            ))}
                          </ul>
                        </section>
                      ))}
                    </>
                  ) : (
                    <div className="print-notes">Nessuna voce menu inserita.</div>
                  )}

                  {notesData.quoteLines.length ? (
                    <div className="print-quote">
                      <div className="print-quote-title">Prospetto economico</div>

                      {notesData.quoteLines.map((line, index) => (
                        <div
                          className="print-quote-line"
                          key={`quote-line:${index}`}
                        >
                          <span>{line}</span>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {safeStr(inquiryRow?.message, 12000) ? (
                    <div className="print-notes mt-4">
                      <strong>Richiesta cliente</strong>
                      <br />
                      {safeStr(inquiryRow?.message, 12000)}
                    </div>
                  ) : null}
                </div>

                <footer className="print-footer">
                  Documento preparato con WePAX · Aggiornato il{" "}
                  {formatDateTimeIT(menuRow.updated_at)}
                </footer>
              </section>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}