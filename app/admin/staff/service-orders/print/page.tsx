// app/admin/staff/service-orders/print/page.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

type Department = {
  id: string;
  name?: string | null;

  // contatti possibili (fallback)
  contact_name?: string | null;
  referent_name?: string | null;
  manager_name?: string | null;
  contact?: string | null;

  phone?: string | null;
  notify_phone?: string | null;
  whatsapp_phone?: string | null;
  notify_whatsapp?: string | null;

  telegram_chat_id?: string | null;
  telegram?: string | null;

  [k: string]: any;
};

type ServiceShiftRow = {
  restaurant_id: string;
  service_date: string;
  notes?: string | null;
  expected_pax?: number | null;
  label?: string | null;
  [k: string]: any;
};

type ServiceOrderModel = {
  event_type: string;
  event_time: string;
  location: string;

  adults: number;
  children: number;

  menu: string;
  drinks: string;

  dept_tasks: Record<string, string>;

  recommendations: string;
  internal_notes: string;

  updated_at_iso?: string;
  version: number;

  // extra “2030” (se li aggiungi in futuro non rompe)
  contact_name?: string;
  contact_phone?: string;
};

const MARKER = "WEPAX_SERVICE_ORDER_JSON_V1:";

function isISODate(v: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function safeStr(v: unknown, max = 4000) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  return s.length > max ? s.slice(0, max) : s;
}

function asNumberOrNull(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const n = Number(String(v ?? "").trim());
  return Number.isFinite(n) ? n : null;
}

// DBRaw -> normalize -> UI
function normalizeServiceShiftRow(raw: unknown): ServiceShiftRow | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;

  const restaurant_id = safeStr(r.restaurant_id, 80);
  const service_date = safeStr(r.service_date, 20);
  if (!restaurant_id || !service_date || !isISODate(service_date)) return null;

  const notes = safeStr(r.notes, 20000) || "";
  const label = safeStr(r.label, 120) || "";
  const expected_pax = asNumberOrNull(r.expected_pax);

  return {
    restaurant_id,
    service_date,
    notes: notes ? notes : null,
    label: label ? label : null,
    expected_pax: expected_pax == null ? null : expected_pax,
  };
}

function safeParseServiceOrder(
  notes: string | null | undefined,
): ServiceOrderModel | null {
  if (!notes) return null;
  const t = notes.trim();
  if (!t.startsWith(MARKER)) return null;

  const json = t.slice(MARKER.length).trim();
  try {
    const obj = JSON.parse(json);
    if (obj && typeof obj === "object") return obj as ServiceOrderModel;
  } catch {
    return null;
  }
  return null;
}

function emptyModel(): ServiceOrderModel {
  return {
    event_type: "",
    event_time: "",
    location: "",
    adults: 0,
    children: 0,
    menu: "",
    drinks: "",
    dept_tasks: {},
    recommendations: "",
    internal_notes: "",
    version: 1,
  };
}

function cls(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function formatDateIT(iso: string) {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  const y = Number(m[1]);
  const mm = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(y, mm - 1, d);
  return dt.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function pickContactName(dep: Department) {
  const v =
    dep.contact_name ??
    dep.referent_name ??
    dep.manager_name ??
    dep.contact ??
    null;
  const s = String(v ?? "").trim();
  return s || "—";
}

function pickPhone(dep: Department) {
  const v =
    dep.phone ??
    dep.notify_phone ??
    dep.whatsapp_phone ??
    dep.notify_whatsapp ??
    null;
  const s = String(v ?? "").trim();
  return s || "—";
}

export default function StaffServiceOrdersPrintPage() {
  const sp = useSearchParams();
  const store: any = useRestaurantStore() as any;

  const restaurantId: string | null =
    store?.restaurantId ??
    store?.restaurant_id ??
    store?.currentRestaurantId ??
    store?.restaurant?.id ??
    null;

  const date = sp.get("date") || "";

  const [loading, setLoading] = useState(true);
  const [restaurantName, setRestaurantName] = useState<string>("");

  const [departments, setDepartments] = useState<Department[]>([]);
  const [model, setModel] = useState<ServiceOrderModel>(emptyModel());
  const [legacyNotes, setLegacyNotes] = useState<string>("");

  const totalPax = useMemo(() => {
    const a = Number.isFinite(model.adults) ? Math.max(0, model.adults) : 0;
    const c = Number.isFinite(model.children) ? Math.max(0, model.children) : 0;
    return a + c;
  }, [model.adults, model.children]);

  const printCss = useMemo(() => {
    return `
@page { size: A4 portrait; margin: 10mm; }
html, body { background: #ffffff !important; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.noprint { display:none !important; }

:root{
  --ink: #0b1220;
  --muted: #475569;
  --line: #e5e7eb;
  --soft: #f8fafc;
  --chip: #0f172a;
}

.wrap { font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial; color: var(--ink); }
.topbar { display:flex; align-items:flex-start; justify-content:space-between; gap: 10px; }
.h1 { font-size: 16px; font-weight: 900; letter-spacing: -0.02em; margin:0; }
.sub { margin-top: 3px; font-size: 11px; color: var(--muted); }
.kpis { display:flex; gap: 8px; flex-wrap:wrap; margin-top: 10px; }
.kpi { border: 1px solid var(--line); border-radius: 999px; padding: 6px 10px; font-size: 11px; background: #fff; }
.kpi strong { font-weight: 900; }

.grid { display:grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
.card { border: 1px solid var(--line); border-radius: 12px; overflow:hidden; background: #fff; }
.cardHead { padding: 8px 10px; background: var(--soft); border-bottom: 1px solid var(--line); display:flex; align-items:center; justify-content:space-between; gap: 8px; }
.cardTitle { font-size: 12px; font-weight: 900; }
.cardBody { padding: 10px; }
.label { font-size: 10px; color: var(--muted); margin-bottom: 4px; }
.value { font-size: 11.5px; font-weight: 700; white-space: pre-wrap; }

.badgesCol { display:flex; flex-direction:column; gap: 8px; }
.badgeBig { border: 1px solid var(--line); border-radius: 12px; padding: 10px; background: #fff; }
.badgeBig h3 { margin:0; font-size: 12px; font-weight: 900; }
.badgeBig pre { margin: 6px 0 0 0; font-size: 11px; white-space: pre-wrap; font-family: ui-sans-serif, system-ui; color: #111827; }

.depts { margin-top: 10px; border: 1px solid var(--line); border-radius: 12px; overflow:hidden; }
.deptRow { border-top: 1px solid var(--line); padding: 8px 10px; }
.deptRow:first-child { border-top: none; }
.deptTop { display:flex; align-items:flex-start; justify-content:space-between; gap: 10px; }
.deptName { font-weight: 900; font-size: 11.5px; }
.deptMeta { font-size: 10px; color: var(--muted); margin-top: 2px; }
.deptTask { margin-top: 6px; border: 1px solid var(--line); border-radius: 10px; padding: 8px; background: #fff; font-size: 11px; white-space: pre-wrap; }

.footer { margin-top: 10px; font-size: 9.5px; color: var(--muted); display:flex; justify-content:space-between; gap: 10px; }
.small { font-size: 9.5px; color: var(--muted); }

@media print{
  .shrink { transform: scale(var(--print-scale, 0.98)); transform-origin: top left; width: 100%; }
}
`;
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setLoading(true);

      if (!restaurantId || !date) {
        setLoading(false);
        return;
      }

      const [rRes, depRes, shiftRes] = await Promise.all([
        supabase
          .from("restaurants")
          .select("id,name")
          .eq("id", restaurantId)
          .maybeSingle(),
        supabase
          .from("ops_departments")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .order("name", { ascending: true }),
        supabase
          .from("service_shifts")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .eq("service_date", date)
          .maybeSingle(),
      ]);

      if (cancelled) return;

      setRestaurantName(rRes.data?.name || "");
      setDepartments(((depRes.data as any[]) || []) as Department[]);

      const shift = normalizeServiceShiftRow(shiftRes.data ?? null);
      const parsed = safeParseServiceOrder(shift?.notes);

      if (parsed) {
        const base = emptyModel();
        setModel({
          ...base,
          ...parsed,
          adults: Number(parsed.adults ?? 0) || 0,
          children: Number(parsed.children ?? 0) || 0,
          dept_tasks: { ...(parsed.dept_tasks || {}) },
        });
        setLegacyNotes("");
      } else {
        setLegacyNotes(shift?.notes || "");
        setModel(emptyModel());
      }

      setLoading(false);
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [restaurantId, date]);

  if (!restaurantId) {
    return (
      <div className="p-4">
        <div className="text-sm text-red-700">Ristorante non selezionato.</div>
        <Link className="text-blue-600 underline" href="/admin/settings">
          Apri Settings
        </Link>
      </div>
    );
  }

  if (!date) {
    return (
      <div className="p-4">
        <div className="text-sm text-red-700">Data mancante.</div>
        <Link
          className="text-blue-600 underline"
          href="/admin/staff/service-orders"
        >
          Torna a Service Orders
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
            href={`/admin/staff/service-orders?date=${encodeURIComponent(date)}`}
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
            A4 · 1 pagina (layout compatto)
          </div>
        </div>
      </div>

      <div
        className={cls("wrap shrink mx-auto max-w-4xl px-4 py-5")}
        style={{ ["--print-scale" as any]: 0.98 }}
      >
        {loading ? (
          <div className="text-sm text-slate-600">Caricamento…</div>
        ) : (
          <>
            {/* TOP */}
            <div className="topbar">
              <div>
                <h1 className="h1">Ordine di servizio</h1>
                <div className="sub">
                  {restaurantName || "Ristorante"} · {formatDateIT(date)}
                </div>
              </div>

              <div className="kpis">
                <div className="kpi">
                  <strong>Pax</strong> {totalPax}
                </div>
                <div className="kpi">
                  <strong>Adulti</strong> {Math.max(0, model.adults || 0)}
                </div>
                <div className="kpi">
                  <strong>Bambini</strong> {Math.max(0, model.children || 0)}
                </div>
                <div className="kpi">
                  <strong>Ora</strong> {model.event_time || "—"}
                </div>
                <div className="kpi">
                  <strong>Luogo</strong> {model.location || "—"}
                </div>
              </div>
            </div>

            {/* EVENT + MENU/DRINKS */}
            <div className="grid">
              <div className="card">
                <div className="cardHead">
                  <div className="cardTitle">Evento</div>
                  <div className="small">
                    {model.updated_at_iso
                      ? `Aggiornato: ${new Date(model.updated_at_iso).toLocaleString(
                          "it-IT",
                        )}`
                      : ""}
                  </div>
                </div>
                <div className="cardBody">
                  <div className="label">Tipo</div>
                  <div className="value">{model.event_type?.trim() || "—"}</div>

                  <div style={{ height: 8 }} />

                  <div className="label">Note operative</div>
                  <div className="value">
                    {model.internal_notes?.trim() || "—"}
                  </div>
                </div>
              </div>

              <div className="badgesCol">
                <div className="badgeBig">
                  <h3>Menu</h3>
                  <pre>{model.menu?.trim() || "—"}</pre>
                </div>
                <div className="badgeBig">
                  <h3>Bevande</h3>
                  <pre>{model.drinks?.trim() || "—"}</pre>
                </div>
              </div>
            </div>

            {/* REPARTI */}
            <div className="depts" style={{ marginTop: 10 }}>
              <div className="cardHead">
                <div className="cardTitle">Istruzioni per reparto</div>
                <div className="small">
                  Ogni reparto vede solo il suo blocco (qui è la stampa completa
                  interna)
                </div>
              </div>

              {departments.length ? (
                departments.map((d) => {
                  const name = String(d.name ?? "Reparto").trim() || "Reparto";
                  const contact = pickContactName(d);
                  const phone = pickPhone(d);
                  const task =
                    String(model.dept_tasks?.[d.id] ?? "").trim() || "—";

                  return (
                    <div key={d.id} className="deptRow">
                      <div className="deptTop">
                        <div>
                          <div className="deptName">{name}</div>
                          <div className="deptMeta">
                            Referente: <strong>{contact}</strong> · Tel:{" "}
                            <strong>{phone}</strong>
                          </div>
                        </div>
                      </div>
                      <div className="deptTask">{task}</div>
                    </div>
                  );
                })
              ) : (
                <div className="deptRow">
                  <div className="small">Nessun reparto configurato.</div>
                </div>
              )}
            </div>

            {/* RACCOMANDAZIONI */}
            <div className="card" style={{ marginTop: 10 }}>
              <div className="cardHead">
                <div className="cardTitle">Raccomandazioni</div>
                <div className="small">Solo interno</div>
              </div>
              <div className="cardBody">
                <div className="value">
                  {model.recommendations?.trim() || "—"}
                </div>

                {legacyNotes ? (
                  <div
                    style={{
                      marginTop: 10,
                      borderTop: "1px solid #e5e7eb",
                      paddingTop: 10,
                    }}
                  >
                    <div className="label">Note precedenti (storico)</div>
                    <div className="value">{legacyNotes}</div>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="footer">
              <div>WePAX · Service Orders</div>
              <div>{new Date().toLocaleString("it-IT")}</div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}