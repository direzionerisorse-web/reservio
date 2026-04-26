// app/admin/events/inquiries/page.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Mail,
  Phone,
  MessageSquare,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowLeft,
  CalendarDays,
  Clock4,
  Tag,
  MessageCircle,
  Send,
  AtSign,
  X,
  ClipboardCheck,
  FileText,
  ArrowRight,
  LayoutList,
} from "lucide-react";
import { useRestaurantStore } from "@/lib/store";
import { supabase } from "@/lib/supabaseClient";

type InquiryStatusUI = "new" | "contacted" | "confirmed" | "cancelled" | "closed";
type InquiryStatusFilter = "all" | InquiryStatusUI;

const STATUS_LABEL: Record<InquiryStatusUI, string> = {
  new: "Da richiamare",
  contacted: "In lavorazione",
  confirmed: "Confermato",
  cancelled: "Annullato",
  closed: "Chiusa",
};

function asStatusUI(v: any): InquiryStatusUI {
  const s = String(v || "").trim().toLowerCase();
  if (s === "contacted") return "contacted";
  if (s === "confirmed") return "confirmed";
  if (s === "cancelled" || s === "canceled") return "cancelled";
  if (s === "closed") return "closed";
  return "new";
}

function fmtDT(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtDateOnly(dateISO?: string | null) {
  if (!dateISO) return "—";
  const d = new Date(dateISO);
  if (Number.isNaN(d.getTime())) return String(dateISO);
  return d.toLocaleDateString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function fmtTimeHHMM(timeLike?: string | null) {
  const s = String(timeLike || "").trim();
  if (!s) return "—";
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return s;
  const hh = String(m[1]).padStart(2, "0");
  const mm = String(m[2]).padStart(2, "0");
  return `${hh}:${mm}`;
}

function digitsOnly(s: string) {
  return String(s || "").replace(/[^\d]/g, "");
}

function normalizePhoneForLinks(phoneRaw?: string | null) {
  const raw = String(phoneRaw || "").trim();
  if (!raw) return "";
  const hasPlus = raw.startsWith("+");
  const d = digitsOnly(raw);
  if (!d) return "";
  return hasPlus ? `+${d}` : `+${d}`;
}

function whatsappHref(phoneRaw?: string | null, text?: string) {
  const p = normalizePhoneForLinks(phoneRaw);
  if (!p) return "";
  const t = encodeURIComponent(String(text || "").trim());
  const base = `https://wa.me/${p.replace("+", "")}`;
  return t ? `${base}?text=${t}` : base;
}

function telegramHref(text?: string, phoneRaw?: string | null) {
  const p = normalizePhoneForLinks(phoneRaw);
  const prefix = p ? `Telefono: ${p}\n` : "";
  const full = encodeURIComponent(`${prefix}${String(text || "").trim()}`);
  return `https://t.me/share/url?text=${full}`;
}

function mailtoHref(email?: string | null, subject?: string, body?: string) {
  const e = String(email || "").trim();
  if (!e) return "";
  const s = encodeURIComponent(String(subject || "").trim());
  const b = encodeURIComponent(String(body || "").trim());
  const qs = [`subject=${s}`, `body=${b}`].filter(Boolean).join("&");
  return `mailto:${e}${qs ? `?${qs}` : ""}`;
}

function statusPillCls(s: InquiryStatusUI) {
  if (s === "new")
    return "bg-cyan-500/15 text-cyan-100 border-cyan-500/30";
  if (s === "contacted")
    return "bg-amber-500/15 text-amber-100 border-amber-500/30";
  if (s === "confirmed")
    return "bg-emerald-500/15 text-emerald-100 border-emerald-500/30";
  if (s === "cancelled")
    return "bg-rose-500/15 text-rose-100 border-rose-500/30";
  return "bg-slate-500/15 text-slate-200 border-slate-500/30";
}

function statusIcon(s: InquiryStatusUI) {
  if (s === "new") return <Clock className="w-4 h-4" />;
  if (s === "contacted") return <CheckCircle2 className="w-4 h-4" />;
  if (s === "confirmed") return <CheckCircle2 className="w-4 h-4" />;
  if (s === "cancelled") return <XCircle className="w-4 h-4" />;
  return <X className="w-4 h-4" />;
}

type EventMini = {
  id: string;
  title: string | null;
  event_type_code: string | null;
};

function normalizeEventMini(row: any): EventMini | null {
  if (!row) return null;
  const id = String(row.id || "").trim();
  if (!id) return null;
  return {
    id,
    title: row.title ? String(row.title) : null,
    event_type_code: row.event_type_code ? String(row.event_type_code) : null,
  };
}

function getInquirySheetHref(input: { id?: string | null }) {
  const id = String(input?.id || "").trim();
  if (!id) return "/admin/events/manage";
  return `/admin/events/manage/${encodeURIComponent(id)}`;
}

function hasOperationalSheetLike(input: {
  status?: string | null;
  event_id?: string | null;
}) {
  const status = asStatusUI(input?.status);
  const eventId = String(input?.event_id || "").trim();
  if (eventId) return true;
  return status !== "new";
}

function linkedCustomerIdFromMeta(meta: unknown): string | null {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return null;
  const raw = (meta as Record<string, unknown>).customer_id;
  const id = typeof raw === "string" ? raw.trim() : "";
  return id || null;
}

async function listEventInquiriesFromApi(input: {
  restaurantId: string;
  status: InquiryStatusFilter;
  search: string;
  page: number;
  pageSize: number;
}) {
  const qp = new URLSearchParams();
  qp.set("restaurantId", input.restaurantId);
  qp.set("status", input.status);
  qp.set("search", input.search);
  qp.set("page", String(input.page));
  qp.set("pageSize", String(input.pageSize));

  const res = await fetch(`/api/events/manage?${qp.toString()}`, {
  method: "GET",
  cache: "no-store",
});

const payload = (await res
  .json()
  .catch(() => null)) as EventInquiriesApiResponse | null;

  if (!res.ok || payload?.ok === false) {
    const message =
      payload?.error ||
      payload?.message ||
      payload?.reason ||
      `Caricamento richieste non riuscito (codice ${res.status})`;
    throw new Error(String(message));
  }

  const rows = Array.isArray(payload?.rows)
    ? payload.rows
    : Array.isArray(payload?.inquiries)
      ? payload.inquiries
      : [];

  return {
    inquiries: rows,
    count: typeof payload?.count === "number" ? payload.count : rows.length,
  };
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

  const payload = await res.json().catch(() => null);

if (!res.ok) {
  const msg =
    (payload && (payload.error || payload.message)) ||
    `Aggiornamento non riuscito (codice ${res.status})`;
  throw new Error(String(msg));
}

return payload;
}

type EventInquiryRow = {
  id: string;
  restaurant_id?: string | null;
  full_name?: string | null;
  phone?: string | null;
  email?: string | null;
  adults?: number | null;
  children?: number | null;
  guests_total?: number | null;
  preferred_date?: string | null;
  preferred_time?: string | null;
  status?: string | null;
  message?: string | null;
  event_id?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  meta?: Record<string, unknown> | null;
  service_order_id?: string | null;
};

type EventInquiriesApiResponse = {
  ok?: boolean;
  rows?: EventInquiryRow[];
  inquiries?: EventInquiryRow[];
  count?: number;
  error?: string;
  message?: string;
  reason?: string;
};

export default function AdminEventInquiriesPage() {
  const restaurantId = useRestaurantStore((s: any) => {
    return (s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null) as string | null;
  });

  const rid = useMemo(() => String(restaurantId || "").trim(), [restaurantId]);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [items, setItems] = useState<EventInquiryRow[]>([]);
  const [count, setCount] = useState<number>(0);

  const [status, setStatus] = useState<InquiryStatusFilter>("all");
  const [search, setSearch] = useState<string>("");

  const [page, setPage] = useState<number>(1);
  const pageSize = 25;

  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [eventsMap, setEventsMap] = useState<Record<string, EventMini>>({});

  const selected = useMemo(() => {
    if (!selectedId) return null;
    return items.find((x) => x.id === selectedId) ?? null;
  }, [selectedId, items]);

  const selectedEvent = useMemo(() => {
    const eid = String((selected as any)?.event_id || "").trim();
    if (!eid) return null;
    return eventsMap[eid] ?? null;
  }, [selected, eventsMap]);

  useEffect(() => {
    setSelectedId(null);
  }, [rid]);

  const reload = async (opts?: { pageOverride?: number }) => {
    try {
      setError(null);
      setLoading(true);

      if (!rid) {
        setItems([]);
        setCount(0);
        setEventsMap({});
        setLoading(false);
        return;
      }

      const usePage = Math.max(1, opts?.pageOverride ?? page);

      const res = await listEventInquiriesFromApi({
        restaurantId: rid,
        status,
        search,
        page: usePage,
        pageSize,
      });

      const nextItems = (res.inquiries || []) as EventInquiryRow[];
      setItems(nextItems);
      setCount(res.count || 0);

      const eids = Array.from(
        new Set(
          nextItems
            .map((x: any) => String(x?.event_id || "").trim())
            .filter(Boolean),
        ),
      );

      if (eids.length === 0) {
        setEventsMap({});
        setLoading(false);
        return;
      }

      const { data: evData } = await supabase
        .from("events")
        .select("id,title,event_type_code")
        .eq("restaurant_id", rid)
        .in("id", eids);

      if (Array.isArray(evData)) {
        const map: Record<string, EventMini> = {};
        for (const r of evData) {
          const nm = normalizeEventMini(r);
          if (nm) map[nm.id] = nm;
        }
        setEventsMap(map);
      }

      setLoading(false);
    } catch (e: any) {
      setLoading(false);
      setError(e?.message || "Errore caricamento richieste");
    }
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rid, status, page]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setPage(1);
      void reload({ pageOverride: 1 });
    }, 250);

    return () => {
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    // Lettura richieste evento via route server.
    // La realtime diretta su event_inquiries resta disattivata qui per evitare rumore RLS lato browser.
  }, [rid, status, page, pageSize, search]);

  const totalPages = useMemo(() => {
    if (!count) return 1;
    return Math.max(1, Math.ceil(count / pageSize));
  }, [count]);

  const filteredItems = useMemo(() => {
    if (status === "all") return items;
    const want = status;
    return items.filter((x: any) => asStatusUI(x?.status) === want);
  }, [items, status]);

  const quickCounts = useMemo(() => {
    const out: Record<InquiryStatusUI, number> = {
      new: 0,
      contacted: 0,
      confirmed: 0,
      cancelled: 0,
      closed: 0,
    };
    for (const it of items as any[]) {
      const s = asStatusUI(it?.status);
      out[s] = (out[s] || 0) + 1;
    }
    return out;
  }, [items]);

  const followupCount = useMemo(
    () => quickCounts.new + quickCounts.contacted,
    [quickCounts],
  );

  const setInquiryStatus = async (id: string, next: InquiryStatusUI) => {
    try {
      if (!id) return;
      setBusyId(id);
      setError(null);

      if (!rid) throw new Error("Seleziona prima il ristorante.");

      const payload = await patchInquiryStatusEnterprise({
        id,
        restaurantId: rid,
        status: next,
      });

      const updatedRow = (payload?.inquiry ?? payload?.data ?? null) as any;
      const serviceOrderId = payload?.service_order_id
        ? String(payload.service_order_id)
        : null;

      if (updatedRow) {
        setItems((old) =>
          old.map((x: any) => {
            if (x.id !== String(updatedRow.id)) return x;
            const merged: any = { ...x, ...updatedRow };
            if (serviceOrderId) merged.service_order_id = serviceOrderId;
            return merged as any;
          }),
        );
      } else {
        await reload();
      }
    } catch (e: any) {
      setError(e?.message || "Errore aggiornamento stato");
    } finally {
      setBusyId(null);
    }
  };

  const contactTextFor = (it: any) => {
    const who = String(it?.full_name || "").trim();
    const date = fmtDateOnly(it?.preferred_date);
    const time = fmtTimeHHMM(it?.preferred_time);
    const pax = Math.max(
      0,
      Number(it?.guests_total ?? 0) ||
        (Number(it?.adults ?? 0) || 0) + (Number(it?.children ?? 0) || 0),
    );
    const evTitle = (() => {
      const eid = String(it?.event_id || "").trim();
      const ev = eid ? eventsMap[eid] : null;
      return ev?.title || ev?.event_type_code || "";
    })();
    const evPart = evTitle ? ` (${evTitle})` : "";
    return `Ciao ${who || ""}, ho visto la tua richiesta per un evento${evPart}.\nData: ${date} Ore: ${time}\nPersone: ${pax}\nPossiamo sentirci?`;
  };

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-1">
            <Link
              href="/admin/events"
              prefetch={false}
              className="inline-flex items-center gap-2 rounded-xl px-3 py-2 border border-white/10 bg-white/5 hover:bg-white/10 text-sm text-slate-200"
              title="Torna a Eventi & Preventivi"
            >
              <ArrowLeft className="w-4 h-4" />
              Torna a Eventi & Preventivi
            </Link>
          </div>

          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Richieste cliente
            </div>

            <h1 className="mt-3 text-2xl md:text-3xl font-black tracking-tight text-slate-50">
              Richieste eventi
            </h1>
            <p className="text-xs md:text-sm text-slate-400 mt-1">
              Qui lavori le richieste in arrivo e le porti alla scheda evento.
            </p>

            {!rid ? (
              <p className="mt-2 text-xs text-amber-200/90">
                Per vedere le richieste, prima seleziona il ristorante nelle impostazioni.
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/events/manage"
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2 border border-white/10 bg-white/5 hover:bg-white/10 text-sm text-slate-200"
          >
            <LayoutList className="w-4 h-4" />
            Apri agenda eventi
          </Link>

          <button
            type="button"
            onClick={() => void reload()}
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2 border border-white/10 bg-white/5 hover:bg-white/10 text-sm text-slate-200"
          >
            <RefreshCw
              className={`w-4 h-4 ${
                loading ? "animate-spin motion-reduce:animate-none" : ""
              }`}
            />
            Aggiorna
          </button>
        </div>
      </header>

      <section className="mt-6 rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/[0.06] via-white/[0.03] to-white/[0.02] p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-xs uppercase tracking-[0.18em] text-cyan-200">
              Passaggio operativo
            </div>
            <p className="mt-1 text-sm text-slate-300">
              Parti dalla richiesta cliente, fai il contatto e apri la scheda evento senza creare doppioni.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPage(1);
                setStatus("new");
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100 hover:bg-amber-500/20"
            >
              <Clock className="w-4 h-4" />
              Solo da richiamare
            </button>

            <Link
              href="/admin/events/manage"
              prefetch={false}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-slate-200 hover:bg-white/[0.06]"
            >
              <FileText className="w-4 h-4" />
              Vai alle schede
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-4 md:grid-cols-4">
        <div className="rounded-3xl border border-cyan-500/15 bg-gradient-to-br from-cyan-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
          <div className="mb-3 text-xs uppercase tracking-[0.18em] text-cyan-200">
            Richieste visibili
          </div>
          <div className="text-3xl font-black text-slate-50">{filteredItems.length}</div>
          <p className="mt-2 text-sm text-slate-400">Richieste nel filtro attuale.</p>
        </div>

        <div className="rounded-3xl border border-amber-500/15 bg-gradient-to-br from-amber-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
          <div className="mb-3 text-xs uppercase tracking-[0.18em] text-amber-200">
            Da seguire
          </div>
          <div className="text-3xl font-black text-slate-50">{followupCount}</div>
          <p className="mt-2 text-sm text-slate-400">Da richiamare o in lavorazione.</p>
        </div>

        <div className="rounded-3xl border border-emerald-500/15 bg-gradient-to-br from-emerald-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
          <div className="mb-3 text-xs uppercase tracking-[0.18em] text-emerald-200">
            Confermate
          </div>
          <div className="text-3xl font-black text-slate-50">{quickCounts.confirmed}</div>
          <p className="mt-2 text-sm text-slate-400">Richieste già confermate.</p>
        </div>

        <div className="rounded-3xl border border-violet-500/15 bg-gradient-to-br from-violet-500/[0.06] via-white/[0.03] to-white/[0.02] p-5">
          <div className="mb-3 text-xs uppercase tracking-[0.18em] text-violet-200">
            Scheda pronta
          </div>
          <div className="text-3xl font-black text-slate-50">
            {items.filter((row) => hasOperationalSheetLike(row)).length}
          </div>
          <p className="mt-2 text-sm text-slate-400">
            Richieste che puoi aprire direttamente come scheda.
          </p>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex-1 flex items-center gap-3 rounded-xl bg-slate-900/60 border border-slate-700/60 px-3 py-2 focus-within:border-cyan-400/70">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca per nome, email o telefono…"
                className="w-full bg-transparent outline-none text-sm placeholder:text-slate-500 text-slate-100"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={status}
                onChange={(e) => {
                  setPage(1);
                  setStatus(e.target.value as InquiryStatusFilter);
                }}
                className="rounded-xl bg-slate-900/60 border border-slate-700/60 px-3 py-2 text-sm text-slate-100"
                aria-label="Filtro stato"
              >
                <option value="all">Tutte</option>
                <option value="new">Da richiamare</option>
                <option value="contacted">In lavorazione</option>
                <option value="confirmed">Confermati</option>
                <option value="cancelled">Annullati</option>
                <option value="closed">Chiuse</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", "Tutte", count],
                ["new", "Da richiamare", quickCounts.new],
                ["contacted", "In lavorazione", quickCounts.contacted],
                ["confirmed", "Confermate", quickCounts.confirmed],
                ["cancelled", "Annullate", quickCounts.cancelled],
                ["closed", "Chiuse", quickCounts.closed],
              ] as Array<[InquiryStatusFilter, string, number]>
            ).map(([k, label, n]) => {
              const active = status === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setStatus(k);
                  }}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition ${
                    active
                      ? "border-white/20 bg-white/10 text-slate-50"
                      : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]"
                  }`}
                >
                  <span className="font-semibold">{label}</span>
                  <span className="rounded-full bg-black/20 px-2 py-0.5 text-[11px] text-slate-200">
                    {n}
                  </span>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
              {error}
            </div>
          )}
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 overflow-hidden">
        <div className="grid grid-cols-12 bg-white/[0.03] px-4 py-3 text-[11px] uppercase tracking-[0.2em] text-slate-400">
          <div className="col-span-4">Cliente</div>
          <div className="col-span-2">Data</div>
          <div className="col-span-2">Orario</div>
          <div className="col-span-2">Tipo evento</div>
          <div className="col-span-1">Persone</div>
          <div className="col-span-1 text-right">Stato</div>
        </div>

        {loading ? (
          <div className="px-4 py-10 text-center text-slate-400 text-sm">
            Caricamento…
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="px-4 py-10 text-center text-slate-400 text-sm">
            Nessuna richiesta trovata.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {filteredItems.map((it: any) => {
              const s = asStatusUI(it?.status);
              const pax = Math.max(
                0,
                Number(it?.guests_total ?? 0) ||
                  (Number(it?.adults ?? 0) || 0) + (Number(it?.children ?? 0) || 0),
              );
              const isBusy = busyId === String(it.id);
              const eid = String(it?.event_id || "").trim();
              const ev = eid ? eventsMap[eid] : null;
              const evLabel = ev?.title || ev?.event_type_code || "—";
              const sheetHref = getInquirySheetHref(it);
              const hasSheet = hasOperationalSheetLike(it);
              const linkedCustomerId = linkedCustomerIdFromMeta(it?.meta);

              return (
                <div
                  key={String(it.id)}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedId(String(it.id))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedId(String(it.id));
                    }
                  }}
                  className="w-full grid grid-cols-12 px-4 py-3 text-left hover:bg-white/[0.03] transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
                >
                  <div className="col-span-4">
                    <div className="text-sm font-semibold text-slate-100">
                      {it.full_name || "—"}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5" /> {it.email || "—"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5" /> {it.phone || "—"}
                      </span>
                    </div>

                    <div className="mt-1 text-[11px] text-slate-500">
                      Arrivata: {fmtDT(it.created_at)}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        href={sheetHref}
                        prefetch={false}
                        onClick={(e) => e.stopPropagation()}
                        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          hasSheet
                            ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-100 hover:bg-cyan-500/15"
                            : "border-emerald-500/30 bg-emerald-500/10 text-emerald-100 hover:bg-emerald-500/15"
                        }`}
                        title={hasSheet ? "Apri scheda evento" : "Crea scheda evento"}
                      >
                        <FileText className="w-4 h-4" />
                        {hasSheet ? "Apri scheda" : "Crea scheda"}
                      </Link>

                      {linkedCustomerId ? (
                        <Link
                          href={`/admin/customers?customerId=${encodeURIComponent(linkedCustomerId)}`}
                          prefetch={false}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-100 transition hover:bg-violet-500/15"
                          title="Apri scheda cliente collegata"
                        >
                          <ArrowRight className="w-4 h-4" />
                          Scheda cliente
                        </Link>
                      ) : null}
                    </div>
                  </div>

                  <div className="col-span-2 flex items-center gap-2 text-sm text-slate-100">
                    <CalendarDays className="w-4 h-4 text-slate-400" />
                    {fmtDateOnly(it.preferred_date)}
                  </div>

                  <div className="col-span-2 flex items-center gap-2 text-sm text-slate-100">
                    <Clock4 className="w-4 h-4 text-slate-400" />
                    <span className="font-semibold">
                      {fmtTimeHHMM(it.preferred_time)}
                    </span>
                  </div>

                  <div className="col-span-2 flex items-center gap-2 text-sm text-slate-100 min-w-0">
                    <Tag className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate">{evLabel}</span>
                  </div>

                  <div className="col-span-1 flex items-center">
                    <div className="text-sm font-semibold text-slate-100">
                      {pax}
                    </div>
                  </div>

                  <div className="col-span-1 flex items-center justify-end">
                    <span
                      className={`inline-flex items-center gap-2 rounded-full border ${
                        s === "contacted"
                          ? "px-3 py-1.5 text-[13px] font-bold"
                          : "px-2.5 py-1 text-xs font-semibold"
                      } ${statusPillCls(s)}`}
                      title={STATUS_LABEL[s]}
                    >
                      {statusIcon(s)}
                      {STATUS_LABEL[s]}
                    </span>
                    {isBusy ? (
                      <span className="ml-2 text-[11px] text-slate-500">…</span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between px-4 py-3 bg-white/[0.02] text-xs text-slate-400">
          <div>
            Totale:{" "}
            <span className="text-slate-200 font-semibold">{count}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg px-2 py-1 border border-white/10 bg-white/5 hover:bg-white/10 disabled:opacity-50"
            >
              Prev
            </button>
            <div className="text-slate-300">
              Pagina <span className="font-semibold">{page}</span> / {totalPages}
            </div>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg px-2 py-1 border border-white/10 bg-white/5 hover:bg-white/10 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {selected && (
        <div className="fixed inset-0 z-[80]">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setSelectedId(null)}
          />
          <div className="absolute right-0 top-0 h-full w-full max-w-xl bg-slate-950 border-l border-white/10 p-5 overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs text-slate-400 uppercase tracking-[0.2em]">
                  Richiesta cliente
                </div>
                <div className="text-xl font-black text-slate-50 mt-1 truncate">
                  {selected.full_name || "—"}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Arrivata: {fmtDT((selected as any).created_at)}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {(() => {
                    const s = asStatusUI((selected as any)?.status);
                    return (
                      <span
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] font-bold ${statusPillCls(
                          s,
                        )}`}
                      >
                        {statusIcon(s)}
                        {STATUS_LABEL[s]}
                      </span>
                    );
                  })()}
                </div>
              </div>

              <button
                type="button"
                className="rounded-xl px-3 py-2 border border-white/10 bg-white/5 hover:bg-white/10 text-sm text-slate-200"
                onClick={() => setSelectedId(null)}
              >
                Chiudi
              </button>
            </div>

            {(() => {
              const it: any = selected;
              const msgText = contactTextFor(it);
              const wa = whatsappHref(it?.phone, msgText);
              const tg = telegramHref(msgText, it?.phone);
              const mail = mailtoHref(
                it?.email,
                "Richiesta preventivo evento",
                msgText,
              );
              const phoneOk = Boolean(normalizePhoneForLinks(it?.phone));
              const emailOk = Boolean(String(it?.email || "").trim());

              const st = asStatusUI(it?.status);
              const serviceOrderId = it?.service_order_id
                ? String(it.service_order_id)
                : null;

              const showServiceOrder =
                st === "confirmed" && Boolean(serviceOrderId);

              const sheetHref = getInquirySheetHref(it);
              const hasSheet = hasOperationalSheetLike(it);
              const linkedCustomerId = linkedCustomerIdFromMeta(it?.meta);
              const privacyAccepted =
                it?.meta && typeof it.meta === "object"
                  ? (it.meta as Record<string, unknown>).privacy_consent === true
                  : false;
              const marketingConsent =
                it?.meta && typeof it.meta === "object"
                  ? (it.meta as Record<string, unknown>).marketing_consent === true
                  : false;

              return (
                <>
                  <div className="mt-5 space-y-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={sheetHref}
                        prefetch={false}
                        className={`inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 border ${
                          hasSheet
                            ? "border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-100"
                            : "border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-100"
                        }`}
                        title={hasSheet ? "Apri la scheda evento" : "Crea la scheda evento"}
                      >
                        <FileText className="w-5 h-5" />
                        {hasSheet ? "Apri scheda evento" : "Crea scheda evento"}
                      </Link>

                      {showServiceOrder ? (
                        <Link
                          href={`/admin/service-orders/${encodeURIComponent(
                            serviceOrderId!,
                          )}`}
                          prefetch={false}
                          className="inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-100"
                          title="Apri l'ordine di servizio"
                        >
                          <ClipboardCheck className="w-5 h-5" />
                          Apri ordine di servizio
                        </Link>
                      ) : null}

                      {linkedCustomerId ? (
                        <Link
                          href={`/admin/customers?customerId=${encodeURIComponent(linkedCustomerId)}`}
                          prefetch={false}
                          className="inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 border border-violet-500/30 bg-violet-500/10 hover:bg-violet-500/20 text-violet-100"
                          title="Apri scheda cliente collegata"
                        >
                          <ArrowRight className="w-5 h-5" />
                          Apri scheda cliente
                        </Link>
                      ) : null}
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <div className="text-xs text-slate-400 uppercase tracking-[0.18em]">
                        Scheda cliente
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-200">
                        <span className="rounded-full border border-white/10 bg-black/10 px-3 py-1.5">
                          {linkedCustomerId
                            ? "Cliente collegato"
                            : "Cliente non ancora collegato"}
                        </span>
                        <span className="rounded-full border border-white/10 bg-black/10 px-3 py-1.5">
                          Privacy: {privacyAccepted ? "acquisita" : "non tracciata"}
                        </span>
                        <span className="rounded-full border border-white/10 bg-black/10 px-3 py-1.5">
                          Marketing: {marketingConsent ? "consentito" : "non consentito"}
                        </span>
                      </div>

                      {linkedCustomerId ? (
                        <div className="mt-3 text-xs text-slate-500">
                          Customer ID: {linkedCustomerId}
                        </div>
                      ) : null}
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <div className="text-xs text-slate-400 uppercase tracking-[0.18em]">
                        Contatti rapidi
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <a
                          href={wa || "#"}
                          target="_blank"
                          rel="noreferrer"
                          className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 border text-sm ${
                            phoneOk
                              ? "border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-100"
                              : "border-white/10 bg-white/5 text-slate-500 cursor-not-allowed pointer-events-none"
                          }`}
                          title="Apri WhatsApp"
                        >
                          <MessageCircle className="w-4 h-4" />
                          WhatsApp
                        </a>

                        <a
                          href={tg}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 rounded-xl px-3 py-2 border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20 text-sky-100 text-sm"
                          title="Apri Telegram"
                        >
                          <Send className="w-4 h-4" />
                          Telegram
                        </a>

                        <a
                          href={mail || "#"}
                          className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 border text-sm ${
                            emailOk
                              ? "border-violet-500/30 bg-violet-500/10 hover:bg-violet-500/20 text-violet-100"
                              : "border-white/10 bg-white/5 text-slate-500 cursor-not-allowed pointer-events-none"
                          }`}
                          title="Invia email"
                        >
                          <AtSign className="w-4 h-4" />
                          Email
                        </a>
                      </div>

                      <div className="mt-3 text-xs text-slate-400">
                        {it?.email ? (
                          <span className="inline-flex items-center gap-1 mr-3">
                            <Mail className="w-3.5 h-3.5" /> {it.email}
                          </span>
                        ) : null}
                        {it?.phone ? (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5" /> {it.phone}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <div className="text-xs text-slate-400 uppercase tracking-[0.18em]">
                        Dettagli evento
                      </div>

                      <div className="mt-2 grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-white/10 bg-black/10 p-3">
                          <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                            Data
                          </div>
                          <div className="mt-1 text-slate-100 font-semibold">
                            {fmtDateOnly(it?.preferred_date)}
                          </div>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-black/10 p-3">
                          <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                            Orario
                          </div>
                          <div className="mt-1 text-slate-100 font-semibold">
                            {fmtTimeHHMM(it?.preferred_time)}
                          </div>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-black/10 p-3 col-span-2">
                          <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                            Tipo evento
                          </div>
                          <div className="mt-1 text-slate-100 font-semibold">
                            {selectedEvent?.title ||
                              selectedEvent?.event_type_code ||
                              "—"}
                          </div>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-black/10 p-3 col-span-2">
                          <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                            Persone
                          </div>
                          <div className="mt-1 text-slate-100 font-semibold">
                            {Math.max(
                              0,
                              Number(it?.guests_total ?? 0) ||
                                (Number(it?.adults ?? 0) || 0) +
                                  (Number(it?.children ?? 0) || 0),
                            )}{" "}
                            <span className="text-slate-400 text-sm font-normal">
                              ({Number(it?.adults ?? 0) || 0} adulti,{" "}
                              {Number(it?.children ?? 0) || 0} bimbi)
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <div className="text-xs text-slate-400 uppercase tracking-[0.18em]">
                        Messaggio cliente
                      </div>
                      <div className="mt-2 text-slate-200 whitespace-pre-wrap">
                        {it?.message || "—"}
                      </div>
                      <div className="mt-3 text-xs text-slate-500 inline-flex items-center gap-2">
                        <MessageSquare className="w-4 h-4" />
                        Messaggio già pronto per WhatsApp, Telegram o email.
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === String(it?.id)}
                        onClick={() =>
                          void setInquiryStatus(String(it?.id), "contacted")
                        }
                        className="rounded-xl px-4 py-2 border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-100 disabled:opacity-50"
                        title="Metti in lavorazione"
                      >
                        In lavorazione
                      </button>

                      <button
                        type="button"
                        disabled={busyId === String(it?.id)}
                        onClick={() =>
                          void setInquiryStatus(String(it?.id), "confirmed")
                        }
                        className="rounded-xl px-4 py-2 border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-100 disabled:opacity-50"
                        title="Conferma"
                      >
                        Conferma
                      </button>

                      <button
                        type="button"
                        disabled={busyId === String(it?.id)}
                        onClick={() =>
                          void setInquiryStatus(String(it?.id), "cancelled")
                        }
                        className="rounded-xl px-4 py-2 border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-100 disabled:opacity-50"
                        title="Annulla"
                      >
                        Annulla
                      </button>

                      <button
                        type="button"
                        disabled={busyId === String(it?.id)}
                        onClick={() =>
                          void setInquiryStatus(String(it?.id), "closed")
                        }
                        className="rounded-xl px-4 py-2 border border-slate-500/30 bg-slate-500/10 hover:bg-slate-500/20 text-slate-100 disabled:opacity-50"
                        title="Chiudi"
                      >
                        Chiudi
                      </button>

                      <Link
                        href={sheetHref}
                        prefetch={false}
                        className="inline-flex items-center gap-2 rounded-xl px-4 py-2 border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-100"
                        title="Apri gestione operativa della richiesta"
                      >
                        <ArrowRight className="w-4 h-4" />
                        Vai alla scheda
                      </Link>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
