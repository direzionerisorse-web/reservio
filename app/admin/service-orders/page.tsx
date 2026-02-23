// app/admin/service-orders/page.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ClipboardCheck, RefreshCw, CalendarDays, Search } from "lucide-react";
import { useRestaurantStore } from "@/lib/store";
import { supabase } from "@/lib/supabaseClient";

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

function fmtDateTime(dateISO?: string | null) {
  if (!dateISO) return "—";
  const d = new Date(dateISO);
  if (Number.isNaN(d.getTime())) return String(dateISO);
  return d.toLocaleString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// -------------------------
// DBRaw → normalize → UI
// -------------------------
type DBRowRaw = {
  id: string | null;
  restaurant_id: string | null;
  service_date: string | null;
  title: string | null;
  message: string | null;
  targets: unknown | null;
  created_at: string | null;
  updated_at: string | null;
};

type Row = {
  id: string;
  restaurant_id: string;
  service_date?: string;
  title?: string;
  message: string;
  targets?: unknown;
  created_at?: string;
  updated_at?: string;
};

function asNonEmptyString(v: unknown): string | undefined {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s : undefined;
}

function normalizeRow(raw: DBRowRaw): Row | null {
  const id = asNonEmptyString(raw.id);
  const restaurant_id = asNonEmptyString(raw.restaurant_id);

  if (!id || !restaurant_id) return null;

  return {
    id,
    restaurant_id,
    service_date: asNonEmptyString(raw.service_date),
    title: asNonEmptyString(raw.title),
    message: typeof raw.message === "string" ? raw.message : "",
    targets: raw.targets ?? undefined,
    created_at: asNonEmptyString(raw.created_at),
    updated_at: asNonEmptyString(raw.updated_at),
  };
}

function targetsSummary(targets: unknown): string {
  if (!targets) return "—";
  if (Array.isArray(targets)) return `array(${targets.length})`;
  if (typeof targets === "object") {
    const keys = Object.keys(targets as Record<string, unknown>);
    if (keys.length === 0) return "obj(0)";
    const head = keys.slice(0, 3).join(", ");
    return keys.length > 3 ? `${head} +${keys.length - 3}` : head;
  }
  return typeof targets;
}

export default function AdminServiceOrdersPage() {
  const restaurantId = useRestaurantStore((s: unknown) => {
    const anyS = s as {
      restaurantId?: unknown;
      restaurant_id?: unknown;
      selectedRestaurantId?: unknown;
      selectedRestaurant?: { id?: unknown } | null;
    } | null;

    return (
      (anyS?.restaurantId ??
        anyS?.restaurant_id ??
        anyS?.selectedRestaurantId ??
        anyS?.selectedRestaurant?.id ??
        null) as unknown
    );
  });

  const rid = useMemo(() => {
    const s = typeof restaurantId === "string" ? restaurantId.trim() : "";
    return s || "";
  }, [restaurantId]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [search, setSearch] = useState("");

  const reload = async () => {
    try {
      setError(null);
      setLoading(true);

      if (!rid) {
        setRows([]);
        setLoading(false);
        return;
      }

      const q = supabase
        .from("ops_service_orders")
        .select(
          "id,restaurant_id,service_date,title,message,targets,created_at,updated_at"
        )
        .eq("restaurant_id", rid)
        .order("service_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(200);

      const { data, error: err } = await q;
      if (err) throw err;

      const list: DBRowRaw[] = Array.isArray(data)
        ? (data as unknown as DBRowRaw[])
        : [];

      const normalized: Row[] = [];
      for (const raw of list) {
        const n = normalizeRow(raw);
        if (n) normalized.push(n);
      }

      setRows(normalized);
      setLoading(false);
    } catch (e: unknown) {
      setLoading(false);
      const msg =
        typeof e === "object" && e && "message" in e
          ? String((e as any).message)
          : "Errore caricamento ordini di servizio";
      setError(msg);
    }
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rid]);

  const filtered = useMemo(() => {
    const s = String(search || "").trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) => {
      const t = String(r.title || "").toLowerCase();
      const m = String(r.message || "").toLowerCase();
      return t.includes(s) || m.includes(s);
    });
  }, [rows, search]);

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="h-11 w-11 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
            <ClipboardCheck className="w-6 h-6 text-slate-100" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-50">
              Ordini di Servizio
            </h1>
            <p className="text-xs md:text-sm text-slate-400 mt-1">
              Lista operativa (read-only). Apri un ordine per vedere i dettagli.
            </p>

            {!rid ? (
              <p className="mt-2 text-xs text-amber-200/90">
                Per continuare, seleziona prima il ristorante nelle impostazioni.
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2">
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

      <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex items-center gap-3 rounded-xl bg-slate-900/60 border border-slate-700/60 px-3 py-2 focus-within:border-cyan-400/70">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cerca per titolo o note…"
            className="w-full bg-transparent outline-none text-sm placeholder:text-slate-500 text-slate-100"
          />
        </div>

        {error ? (
          <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
            {error}
          </div>
        ) : null}
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 overflow-hidden">
        {/* 6 colonne: Data, Titolo/Note, Targets, Creato, Aggiornato, Apri */}
        <div className="grid grid-cols-12 bg-white/[0.03] px-4 py-3 text-[11px] uppercase tracking-[0.2em] text-slate-400">
          <div className="col-span-3">Data</div>
          <div className="col-span-5">Titolo</div>
          <div className="col-span-2 hidden md:block">Targets</div>
          <div className="col-span-2 hidden lg:block">Creato</div>
          <div className="col-span-2 hidden xl:block">Agg.</div>
          <div className="col-span-4 md:col-span-2 lg:col-span-2 xl:col-span-0 text-right">
            Apri
          </div>
        </div>

        {loading ? (
          <div className="px-4 py-10 text-center text-slate-400 text-sm">
            Caricamento…
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-4 py-10 text-center text-slate-400 text-sm">
            Nessun ordine di servizio.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {filtered.map((r) => (
              <div key={r.id} className="grid grid-cols-12 px-4 py-3">
                <div className="col-span-3 flex items-center gap-2 text-sm text-slate-100">
                  <CalendarDays className="w-4 h-4 text-slate-400" />
                  {fmtDateOnly(r.service_date ?? null)}
                </div>

                <div className="col-span-5">
                  <div className="text-sm font-semibold text-slate-100">
                    {r.title || "Ordine di servizio"}
                  </div>
                  <div className="mt-1 text-xs text-slate-400 line-clamp-2 whitespace-pre-wrap">
                    {r.message || "—"}
                  </div>
                </div>

                <div className="col-span-2 hidden md:flex items-center">
                  <span className="text-xs text-slate-300/90">
                    {targetsSummary(r.targets)}
                  </span>
                </div>

                <div className="col-span-2 hidden lg:flex items-center">
                  <span className="text-xs text-slate-400">
                    {fmtDateTime(r.created_at ?? null)}
                  </span>
                </div>

                <div className="col-span-2 hidden xl:flex items-center">
                  <span className="text-xs text-slate-400">
                    {fmtDateTime(r.updated_at ?? null)}
                  </span>
                </div>

                <div className="col-span-4 md:col-span-2 lg:col-span-2 xl:col-span-0 flex items-center justify-end">
                  <Link
                    href={`/admin/service-orders/${encodeURIComponent(r.id)}`}
                    prefetch={false}
                    className="inline-flex items-center gap-2 rounded-xl px-3 py-2 border border-white/10 bg-white/5 hover:bg-white/10 text-sm text-slate-200"
                  >
                    Apri
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}