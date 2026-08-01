"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import {
  isOperationalReservation,
  normalizeReservationStatus,
  reservationPax,
} from "@/lib/reservations/core";

type StatsBlock = {
  totalReservations: number;
  totalGuests: number;
  adults: number;
  children: number;
  uniqueAreas: number;
  confirmed: number;
  pending: number;
  completed: number;
  arriving: number;
};

type Stats = {
  today: StatsBlock;
  next7: StatsBlock; // include da domani a +7 giorni (futuro prossimo)
  updatedAt: number;
};

function isoDateLocal(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysIso(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map((n) => parseInt(n, 10));
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return isoDateLocal(dt);
}

function isUuidLike(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    v,
  );
}

function emptyBlock(): StatsBlock {
  return {
    totalReservations: 0,
    totalGuests: 0,
    adults: 0,
    children: 0,
    uniqueAreas: 0,
    confirmed: 0,
    pending: 0,
    completed: 0,
    arriving: 0,
  };
}

function computeBlock(rows: any[], areaNameById: Record<string, string>) {
  const block = emptyBlock();
  const operationalRows = rows.filter((row) =>
    isOperationalReservation(row?.status),
  );

  block.totalReservations = operationalRows.length;
  block.totalGuests = operationalRows.reduce((s, r) => s + reservationPax(r), 0);
  block.adults = operationalRows.reduce(
    (s, r) => s + (Number(r?.guests_adults ?? 0) || 0),
    0,
  );
  block.children = operationalRows.reduce(
    (s, r) => s + (Number(r?.guests_children ?? 0) || 0),
    0,
  );

  const areaSet = new Set<string>();
  for (const r of operationalRows) {
    const aid = r?.area_id ? String(r.area_id) : "";
    const atxt = r?.area ? String(r.area) : "";

    const label =
      (aid && areaNameById[aid]) ||
      (atxt && !isUuidLike(atxt) ? atxt : "") ||
      (aid ? aid : "") ||
      (atxt ? atxt : "—");

    areaSet.add(label);
  }
  block.uniqueAreas = areaSet.size;

  for (const r of operationalRows) {
    const st = normalizeReservationStatus(r?.status);
    if (st === "confirmed") block.confirmed += 1;
    if (st === "pending") block.pending += 1;
    if (st === "completed") block.completed += 1;
    if (st === "arriving") block.arriving += 1;
  }

  return block;
}

export default function AnalyticsStatsMini() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [areaNameById, setAreaNameById] = useState<Record<string, string>>({});

  const today = useMemo(() => isoDateLocal(new Date()), []);
  const toDate = useMemo(() => addDaysIso(today, 7), [today]); // oggi..+7
  const fromFuture = useMemo(() => addDaysIso(today, 1), [today]); // domani

  const restaurantId = useRestaurantStore((s: any) => {
    return (s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null) as string | null;
  });

  // Aree (per mostrare nomi “puliti”)
  useEffect(() => {
    let alive = true;

    const loadAreas = async () => {
      if (!restaurantId) {
        if (alive) setAreaNameById({});
        if (alive) setErrorMessage("Seleziona un ristorante per caricare le analytics.");
        return;
      }

      const { data, error } = await supabase
        .from("restaurant_areas")
        .select("id,name")
        .eq("restaurant_id", restaurantId);

      if (!alive) return;
      if (error) {
        setAreaNameById({});
        setErrorMessage("Impossibile caricare le aree del ristorante.");
        return;
      }

      const m: Record<string, string> = {};
      for (const a of data || []) {
        m[String((a as any).id)] = String((a as any).name || (a as any).id);
      }
      setAreaNameById(m);
    };

    void loadAreas();
    return () => {
      alive = false;
    };
  }, [restaurantId]);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      if (!restaurantId) {
        setStats(null);
        setErrorMessage("Seleziona un ristorante per caricare le analytics.");
        return;
      }
      // NB: unico fetch: oggi..+7, poi split in client
      let q = supabase
        .from("reservations")
        .select(
          "area, area_id, pax, guests_adults, guests_children, status, date, restaurant_id",
        )
        .gte("date", today)
        .lte("date", toDate);

      if (restaurantId) q = q.eq("restaurant_id", restaurantId);

      const { data, error } = await q;
      if (error) {
        setStats(null);
        setErrorMessage("Impossibile caricare le prenotazioni per le analytics.");
        return;
      }

      const rows = (data || []) as any[];
      const rowsToday = rows.filter((r) => String(r?.date || "") === today);
      const rowsNext = rows.filter((r) => {
        const d = String(r?.date || "");
        return d >= fromFuture && d <= toDate;
      });

      const out: Stats = {
        today: computeBlock(rowsToday, areaNameById),
        next7: computeBlock(rowsNext, areaNameById),
        updatedAt: Date.now(),
      };

      setStats(out);
    } catch {
      setStats(null);
      setErrorMessage("Errore inatteso durante il calcolo delle analytics.");
    } finally {
      setLoading(false);
    }
  }, [restaurantId, today, toDate, fromFuture, areaNameById]);

  useEffect(() => {
    void fetchStats();

    const channel = supabase
      .channel(`realtime-analytics:${restaurantId || "no-tenant"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reservations" },
        (payload) => {
          const rec: any = payload.new || payload.old;
          const d = String(rec?.date || "");
          const okRange = d >= today && d <= toDate;
          const okTenant = !restaurantId || rec?.restaurant_id === restaurantId;
          if (okRange && okTenant) void fetchStats();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchStats, restaurantId, today, toDate]);

  if (loading) {
    return <div className="text-xs text-slate-500 uppercase">Caricamento…</div>;
  }

  if (!stats) {
    return (
      <div className="text-xs text-red-300">
        {errorMessage || "Dati non disponibili"}
      </div>
    );
  }

  const t = stats.today;
  const n = stats.next7;

  return (
    <div className="space-y-3 text-[13px]">
      {/* OGGI */}
      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] tracking-wide text-slate-300/80 uppercase">
            Oggi
          </span>
          <span className="text-[11px] text-slate-300/60">
            Aggiornato:{" "}
            {new Date(stats.updatedAt).toLocaleTimeString("it-IT", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>

        <Row
          label="Prenotazioni"
          value={t.totalReservations}
          valueClass="text-teal-300"
        />
        <Row label="Ospiti" value={t.totalGuests} valueClass="text-teal-300" />
        <Row
          label="Adulti / Bambini"
          value={`${t.adults} / ${t.children}`}
          valueClass="text-teal-300"
        />
        <Row
          label="Aree coinvolte"
          value={t.uniqueAreas}
          valueClass="text-teal-300"
        />

        <div className="mt-2 grid grid-cols-3 gap-2">
          <MiniPill
            label="Confermate"
            value={t.confirmed}
            cls="text-amber-200 border-amber-300/20 bg-amber-500/10"
          />
          <MiniPill
            label="In attesa"
            value={t.pending}
            cls="text-emerald-200 border-emerald-300/20 bg-emerald-500/10"
          />
          <MiniPill
            label="Arrivate"
            value={t.arriving}
            cls="text-purple-200 border-purple-300/20 bg-purple-500/10"
          />
        </div>
      </div>

      {/* PROSSIMI 7 GIORNI */}
      <div className="rounded-xl border border-white/10 bg-white/4 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] tracking-wide text-slate-300/80 uppercase">
            Prossimi 7 giorni
          </span>
          <span className="text-[11px] text-slate-300/60">
            {fromFuture} → {toDate}
          </span>
        </div>

        <Row
          label="Prenotazioni previste"
          value={n.totalReservations}
          valueClass="text-cyan-200"
        />
        <Row
          label="Ospiti previsti"
          value={n.totalGuests}
          valueClass="text-cyan-200"
        />
        <Row
          label="Aree coinvolte"
          value={n.uniqueAreas}
          valueClass="text-cyan-200"
        />

        <div className="mt-2 grid grid-cols-3 gap-2">
          <MiniPill
            label="Confermate"
            value={n.confirmed}
            cls="text-amber-200 border-amber-300/20 bg-amber-500/10"
          />
          <MiniPill
            label="In attesa"
            value={n.pending}
            cls="text-emerald-200 border-emerald-300/20 bg-emerald-500/10"
          />
          <MiniPill
            label="Arrivate"
            value={n.arriving}
            cls="text-purple-200 border-purple-300/20 bg-purple-500/10"
          />
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: number | string;
  valueClass?: string;
}) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-400">{label}</span>
      <span className={`font-bold ${valueClass || "text-slate-200"}`}>
        {value}
      </span>
    </div>
  );
}

function MiniPill({
  label,
  value,
  cls,
}: {
  label: string;
  value: number;
  cls: string;
}) {
  return (
    <div className={`rounded-lg border px-2 py-1 ${cls}`}>
      <div className="text-[10px] opacity-80">{label}</div>
      <div className="text-[13px] font-semibold leading-tight">{value}</div>
    </div>
  );
}
