// app/admin/events/menus/print/[id]/page.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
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

  const res = await fetch(`/api/admin/event-inquiries/${encodeURIComponent(cleanId)}`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });

  const json = (await res.json().catch(() => null)) as
    | Record<string, unknown>
    | null;

  if (!res.ok) {
    throw new Error(String(json?.error || json?.message || `HTTP ${res.status}`));
  }

  const payload =
    json?.item ||
    json?.inquiry ||
    json?.data ||
    json;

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
  if (!s) return "—";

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

function formatDateTimeIT(value: string | null | undefined) {
  const s = safeStr(value, 80);
  if (!s) return "—";

  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;

  return d.toLocaleString("it-IT");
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

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [restaurantName, setRestaurantName] = useState("");
  const [menuRow, setMenuRow] = useState<EventMenuRow | null>(null);
  const [inquiryRow, setInquiryRow] = useState<EventInquiryRow | null>(null);

  const menuItems = useMemo(
    () => normalizeMenuItems(menuRow?.items),
    [menuRow?.items],
  );

  const printCss = useMemo(() => {
    return `
@page { size: A4 portrait; margin: 12mm; }
html, body { background: #ffffff !important; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.noprint { display:none !important; }

:root{
  --ink: #0b1220;
  --muted: #475569;
  --line: #e5e7eb;
  --soft: #f8fafc;
}

.wrap { font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial; color: var(--ink); }
.topbar { display:flex; align-items:flex-start; justify-content:space-between; gap: 10px; }
.h1 { font-size: 20px; font-weight: 900; letter-spacing: -0.02em; margin:0; }
.sub { margin-top: 4px; font-size: 11px; color: var(--muted); }
.kpis { display:flex; gap: 8px; flex-wrap:wrap; margin-top: 12px; }
.kpi { border: 1px solid var(--line); border-radius: 999px; padding: 6px 10px; font-size: 11px; background: #fff; }
.kpi strong { font-weight: 900; }

.card { border: 1px solid var(--line); border-radius: 14px; overflow:hidden; background: #fff; }
.cardHead { padding: 8px 10px; background: var(--soft); border-bottom: 1px solid var(--line); display:flex; align-items:center; justify-content:space-between; gap: 8px; }
.cardTitle { font-size: 12px; font-weight: 900; }
.cardBody { padding: 12px; }

.grid2 { display:grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
.label { font-size: 10px; color: var(--muted); margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.08em; }
.value { font-size: 11.5px; font-weight: 700; white-space: pre-wrap; }

.menuBox { margin-top: 12px; border: 1px solid var(--line); border-radius: 14px; overflow:hidden; }
.menuBody { padding: 14px; }
.menuList { margin: 0; padding-left: 18px; }
.menuList li { margin: 0 0 8px 0; font-size: 12.5px; line-height: 1.5; }

.noteBox { margin-top: 12px; border: 1px solid var(--line); border-radius: 14px; padding: 14px; background: #fff; }
.noteTitle { font-size: 12px; font-weight: 900; margin-bottom: 8px; }
.noteText { font-size: 11.5px; line-height: 1.6; white-space: pre-wrap; color: #1f2937; }

.footer { margin-top: 12px; font-size: 9.5px; color: var(--muted); display:flex; justify-content:space-between; gap: 10px; }

@media print{
  .shrink { transform: scale(var(--print-scale, 0.985)); transform-origin: top left; width: 100%; }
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
        setError("ID menu non valido.");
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
            .select("id, name")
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
        setRestaurantName(restaurantRes.data?.name || storeRestaurantName || "");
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
  }, [menuId, restaurantId, storeRestaurantName]);

  if (!restaurantId) {
    return (
      <div className="p-4">
        <div className="text-sm text-red-700">Ristorante non selezionato.</div>
        <Link className="text-blue-600 underline" href="/admin/events/menus">
          Torna a Menu Eventi
        </Link>
      </div>
    );
  }

  if (!menuId) {
    return (
      <div className="p-4">
        <div className="text-sm text-red-700">ID menu mancante.</div>
        <Link className="text-blue-600 underline" href="/admin/events/menus">
          Torna a Menu Eventi
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white text-slate-900 min-h-screen">
      <style dangerouslySetInnerHTML={{ __html: printCss }} />

      <div className="noprint border-b bg-white/95 backdrop-blur sticky top-0">
        <div className="mx-auto max-w-4xl px-4 py-3 flex items-center gap-2">
          <Link
            className="rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50"
            href={
              inquiryRow?.id
                ? `/admin/events/manage/${encodeURIComponent(inquiryRow.id)}`
                : "/admin/events/menus"
            }
          >
            ← Indietro
          </Link>

          <button
            className="rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50"
            onClick={() => window.print()}
            type="button"
          >
            Stampa
          </button>

          <div className="ml-auto text-xs text-slate-500">
            A4 · Base export PDF
          </div>
        </div>
      </div>

      <div
        className={cls("wrap shrink mx-auto max-w-4xl px-4 py-5")}
        style={{ ["--print-scale" as any]: 0.985 }}
      >
        {loading ? (
          <div className="text-sm text-slate-600">Caricamento…</div>
        ) : error ? (
          <div className="text-sm text-red-700">{error}</div>
        ) : menuRow ? (
          <>
            <div className="topbar">
              <div>
                <h1 className="h1">{safeStr(menuRow.name, 200) || "Menu evento"}</h1>
                <div className="sub">
                  {restaurantName || "Ristorante"} · Proposta menu cliente
                </div>
              </div>

              <div className="kpis">
                <div className="kpi">
                  <strong>Cliente</strong> {safeStr(inquiryRow?.full_name, 120) || "—"}
                </div>
                <div className="kpi">
                  <strong>Data</strong>{" "}
                  {inquiryRow?.preferred_date
                    ? formatDateIT(inquiryRow.preferred_date)
                    : "—"}
                </div>
                <div className="kpi">
                  <strong>Ora</strong> {safeStr(inquiryRow?.preferred_time, 20) || "—"}
                </div>
                <div className="kpi">
                  <strong>Pax</strong>{" "}
                  {typeof inquiryRow?.guests_total === "number"
                    ? inquiryRow.guests_total
                    : "—"}
                </div>
              </div>
            </div>

            <div className="grid2">
              <div className="card">
                <div className="cardHead">
                  <div className="cardTitle">Dettagli evento</div>
                  <div className="sub">Scheda collegata</div>
                </div>
                <div className="cardBody">
                  <div className="label">Referente</div>
                  <div className="value">{safeStr(inquiryRow?.full_name, 160) || "—"}</div>

                  <div style={{ height: 10 }} />

                  <div className="label">Telefono</div>
                  <div className="value">{safeStr(inquiryRow?.phone, 60) || "—"}</div>

                  <div style={{ height: 10 }} />

                  <div className="label">Email</div>
                  <div className="value">{safeStr(inquiryRow?.email, 160) || "—"}</div>
                </div>
              </div>

              <div className="card">
                <div className="cardHead">
                  <div className="cardTitle">Informazioni menu</div>
                  <div className="sub">
                    Aggiornato: {formatDateTimeIT(menuRow.updated_at)}
                  </div>
                </div>
                <div className="cardBody">
                  <div className="label">Template origine</div>
                  <div className="value">{safeStr(menuRow.template_id, 120) || "Personalizzato"}</div>

                  <div style={{ height: 10 }} />

                  <div className="label">Scheda evento</div>
                  <div className="value">{safeStr(menuRow.inquiry_id, 80) || "—"}</div>
                </div>
              </div>
            </div>

            <div className="menuBox">
              <div className="cardHead">
                <div className="cardTitle">Composizione menu</div>
                <div className="sub">
                  {menuItems.length} {menuItems.length === 1 ? "voce" : "voci"}
                </div>
              </div>

              <div className="menuBody">
                {menuItems.length ? (
                  <ul className="menuList">
                    {menuItems.map((item, idx) => (
                      <li key={`menu-print-item:${idx}`}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <div className="value">Nessuna voce disponibile.</div>
                )}
              </div>
            </div>

            {safeStr(menuRow.notes, 12000) ? (
              <div className="noteBox">
                <div className="noteTitle">Note menu</div>
                <div className="noteText">{safeStr(menuRow.notes, 12000)}</div>
              </div>
            ) : null}

            {safeStr(inquiryRow?.message, 12000) ? (
              <div className="noteBox">
                <div className="noteTitle">Richiesta cliente</div>
                <div className="noteText">{safeStr(inquiryRow?.message, 12000)}</div>
              </div>
            ) : null}

            <div className="footer">
              <div>WePAX · Event Menu Print</div>
              <div>{new Date().toLocaleString("it-IT")}</div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}