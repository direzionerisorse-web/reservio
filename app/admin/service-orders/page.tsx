// app/admin/service-orders/page.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ClipboardCheck,
  RefreshCw,
  CalendarDays,
  Search,
  Link2,
  Eye,
  Send,
  TriangleAlert,
} from "lucide-react";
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

function isFutureIso(dateISO?: string | null) {
  if (!dateISO) return false;
  const t = new Date(dateISO).getTime();
  if (Number.isNaN(t)) return false;
  return t > Date.now();
}

function getErrorMessage(error: unknown): string {
  if (typeof error === "object" && error && "message" in error) {
    const maybeMessage = (error as { message?: unknown }).message;
    if (typeof maybeMessage === "string" && maybeMessage.trim()) {
      return maybeMessage;
    }
  }
  return "Errore caricamento ordini di servizio";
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

type DeliverySummaryRaw = {
  id: string | null;
  order_id: string | null;
  status: string | null;
  opened_at: string | null;
  sent_at: string | null;
  dispatch_token_expires_at?: string | null;
};

type DeliverySummary = {
  id: string;
  order_id: string;
  status: string;
  opened_at?: string;
  sent_at?: string;
  dispatch_token_expires_at?: string;
};

type OrderDeliveryStats = {
  total: number;
  opened: number;
  sent: number;
  failed: number;
  activeLinks: number;
  latestEventAt?: string;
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

function normalizeDeliverySummary(raw: DeliverySummaryRaw): DeliverySummary | null {
  const id = asNonEmptyString(raw.id);
  const order_id = asNonEmptyString(raw.order_id);
  if (!id || !order_id) return null;

  return {
    id,
    order_id,
    status: asNonEmptyString(raw.status) ?? "draft",
    opened_at: asNonEmptyString(raw.opened_at),
    sent_at: asNonEmptyString(raw.sent_at),
    dispatch_token_expires_at: asNonEmptyString(raw.dispatch_token_expires_at),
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

function maxIso(a?: string, b?: string) {
  if (!a) return b;
  if (!b) return a;
  return new Date(a).getTime() >= new Date(b).getTime() ? a : b;
}

function computeDeliveryStats(list: DeliverySummary[]): Record<string, OrderDeliveryStats> {
  const map: Record<string, OrderDeliveryStats> = {};

  for (const d of list) {
    if (!map[d.order_id]) {
      map[d.order_id] = {
        total: 0,
        opened: 0,
        sent: 0,
        failed: 0,
        activeLinks: 0,
        latestEventAt: undefined,
      };
    }

    const cur = map[d.order_id];
    cur.total += 1;

    if (d.opened_at) cur.opened += 1;
    if (d.sent_at || d.status === "sent_manual") cur.sent += 1;
    if (d.status === "failed") cur.failed += 1;
    if (isFutureIso(d.dispatch_token_expires_at)) cur.activeLinks += 1;

    cur.latestEventAt = maxIso(
      cur.latestEventAt,
      d.opened_at || d.sent_at || d.dispatch_token_expires_at,
    );
  }

  return map;
}

function DeliveryBadge({
  label,
  tone = "default",
  icon,
}: {
  label: string;
  tone?: "default" | "cyan" | "emerald" | "amber" | "rose";
  icon?: React.ReactNode;
}) {
  const toneClass =
    tone === "cyan"
      ? "border-cyan-400/25 bg-cyan-500/10 text-cyan-200"
      : tone === "emerald"
        ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-200"
        : tone === "amber"
          ? "border-amber-400/25 bg-amber-500/10 text-amber-200"
          : tone === "rose"
            ? "border-rose-400/25 bg-rose-500/10 text-rose-200"
            : "border-white/10 bg-white/5 text-slate-200";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] ${toneClass}`}
    >
      {icon}
      {label}
    </span>
  );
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
  const [deliveryStatsByOrder, setDeliveryStatsByOrder] = useState<
    Record<string, OrderDeliveryStats>
  >({});

  const reload = async () => {
    try {
      setError(null);
      setLoading(true);

      if (!rid) {
        setRows([]);
        setDeliveryStatsByOrder({});
        setLoading(false);
        return;
      }

      const ordersQuery = supabase
        .from("ops_service_orders")
        .select(
          "id,restaurant_id,service_date,title,message,targets,created_at,updated_at",
        )
        .eq("restaurant_id", rid)
        .order("service_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(200);

      const deliveriesQuery = supabase
        .from("ops_service_order_deliveries")
        .select("id,order_id,status,opened_at,sent_at,dispatch_token_expires_at")
        .eq("restaurant_id", rid)
        .order("created_at", { ascending: false })
        .limit(1000);

      const [{ data: orderData, error: orderErr }, { data: delData, error: delErr }] =
        await Promise.all([ordersQuery, deliveriesQuery]);

      if (orderErr) throw orderErr;
      if (delErr) throw delErr;

      const list: DBRowRaw[] = Array.isArray(orderData)
        ? (orderData as unknown as DBRowRaw[])
        : [];

      const normalized: Row[] = [];
      for (const raw of list) {
        const n = normalizeRow(raw);
        if (n) normalized.push(n);
      }

      const delListRaw: DeliverySummaryRaw[] = Array.isArray(delData)
        ? (delData as unknown as DeliverySummaryRaw[])
        : [];

      const normalizedDeliveries: DeliverySummary[] = [];
      for (const raw of delListRaw) {
        const n = normalizeDeliverySummary(raw);
        if (n) normalizedDeliveries.push(n);
      }

      setRows(normalized);
      setDeliveryStatsByOrder(computeDeliveryStats(normalizedDeliveries));
      setLoading(false);
    } catch (e: unknown) {
      setLoading(false);
      setError(getErrorMessage(e));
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
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
            <ClipboardCheck className="h-6 w-6 text-slate-100" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-50 md:text-3xl">
              Ordini di Servizio
            </h1>
            <p className="mt-1 text-xs text-slate-400 md:text-sm">
              Lista operativa. Da qui vedi subito link attivi, aperture e invii.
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
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
          >
            <RefreshCw
              className={`h-4 w-4 ${
                loading ? "animate-spin motion-reduce:animate-none" : ""
              }`}
            />
            Aggiorna
          </button>
        </div>
      </header>

      <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex items-center gap-3 rounded-xl border border-slate-700/60 bg-slate-900/60 px-3 py-2 focus-within:border-cyan-400/70">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cerca per titolo o note…"
            className="w-full bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
          />
        </div>

        {error ? (
          <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
            {error}
          </div>
        ) : null}
      </section>

      <section className="mt-6 overflow-hidden rounded-2xl border border-white/10">
        <div className="grid grid-cols-12 bg-white/[0.03] px-4 py-3 text-[11px] uppercase tracking-[0.2em] text-slate-400">
          <div className="col-span-3 xl:col-span-2">Data</div>
          <div className="col-span-5 xl:col-span-4">Titolo</div>
          <div className="col-span-2 hidden md:block">Targets</div>
          <div className="col-span-2 hidden xl:block">Agg.</div>
          <div className="col-span-4 text-right md:col-span-2 xl:col-span-2">Apri</div>
        </div>

        {loading ? (
          <div className="px-4 py-10 text-center text-sm text-slate-400">
            Caricamento…
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-slate-400">
            Nessun ordine di servizio.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {filtered.map((r) => {
              const stats = deliveryStatsByOrder[r.id];
              return (
                <div key={r.id} className="grid grid-cols-12 px-4 py-4">
                  <div className="col-span-3 flex items-center gap-2 text-sm text-slate-100 xl:col-span-2">
                    <CalendarDays className="h-4 w-4 text-slate-400" />
                    {fmtDateOnly(r.service_date ?? null)}
                  </div>

                  <div className="col-span-5 min-w-0 xl:col-span-4">
                    <div className="text-sm font-semibold text-slate-100">
                      {r.title || "Ordine di servizio"}
                    </div>

                    <div className="mt-1 line-clamp-2 whitespace-pre-wrap text-xs text-slate-400">
                      {r.message || "—"}
                    </div>

                    {stats ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <DeliveryBadge
                          label={`${stats.total} consegne`}
                          icon={<ClipboardCheck className="h-3.5 w-3.5" />}
                        />

                        {stats.activeLinks > 0 ? (
                          <DeliveryBadge
                            label={`${stats.activeLinks} link attivi`}
                            tone="cyan"
                            icon={<Link2 className="h-3.5 w-3.5" />}
                          />
                        ) : null}

                        {stats.opened > 0 ? (
                          <DeliveryBadge
                            label={`${stats.opened} aperti`}
                            tone="emerald"
                            icon={<Eye className="h-3.5 w-3.5" />}
                          />
                        ) : null}

                        {stats.sent > 0 ? (
                          <DeliveryBadge
                            label={`${stats.sent} inviati`}
                            tone="amber"
                            icon={<Send className="h-3.5 w-3.5" />}
                          />
                        ) : null}

                        {stats.failed > 0 ? (
                          <DeliveryBadge
                            label={`${stats.failed} falliti`}
                            tone="rose"
                            icon={<TriangleAlert className="h-3.5 w-3.5" />}
                          />
                        ) : null}
                      </div>
                    ) : (
                      <div className="mt-3 text-xs text-slate-500">
                        Nessuna consegna registrata.
                      </div>
                    )}
                  </div>

                  <div className="col-span-2 hidden items-center md:flex">
                    <span className="text-xs text-slate-300/90">
                      {targetsSummary(r.targets)}
                    </span>
                  </div>

                  <div className="col-span-2 hidden flex-col justify-center xl:flex">
                    <span className="text-xs text-slate-400">
                      {fmtDateTime(r.updated_at ?? null)}
                    </span>
                    {stats?.latestEventAt ? (
                      <span className="mt-1 text-[11px] text-slate-500">
                        ultimo evento: {fmtDateTime(stats.latestEventAt)}
                      </span>
                    ) : null}
                  </div>

                  <div className="col-span-4 flex items-center justify-end md:col-span-2 xl:col-span-2">
                    <Link
                      href={`/admin/service-orders/${encodeURIComponent(r.id)}`}
                      prefetch={false}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
                    >
                      Apri
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}