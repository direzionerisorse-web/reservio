"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { useRestaurantStore } from "@/lib/store";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
);

interface AreaData {
  area: string;
  total: number;
}

function getTodayISO() {
  return new Date().toISOString().split("T")[0];
}

function isUuidLike(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    v,
  );
}

export default function RealTimeOccupancy() {
  const [areas, setAreas] = useState<AreaData[]>([]);
  const [loading, setLoading] = useState(true);
  const [areaNameById, setAreaNameById] = useState<Record<string, string>>({});

  const today = useMemo(() => getTodayISO(), []);

  const restaurantId = useRestaurantStore((s: any) => {
    return (
      s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null
    );
  });

  // 1) Carico mappa aree (id -> name) per tradurre area_id e anche eventuali UUID finiti nel testo
  useEffect(() => {
    let alive = true;

    const loadAreas = async () => {
      if (!restaurantId) {
        setAreaNameById({});
        return;
      }

      const { data, error } = await supabase
        .from("restaurant_areas")
        .select("id,name")
        .eq("restaurant_id", restaurantId);

      if (!alive) return;

      if (error) {
        console.warn(
          "RealTimeOccupancy: errore lettura restaurant_areas:",
          error.message,
        );
        setAreaNameById({});
        return;
      }

      const m: Record<string, string> = {};
      for (const a of data || []) {
        const id = String((a as any).id);
        const name = String((a as any).name || id);
        m[id] = name;
      }
      setAreaNameById(m);
    };

    loadAreas();
    return () => {
      alive = false;
    };
  }, [restaurantId]);

  // 2) Fetch prenotazioni e aggrego per areaLabel (mai UUID)
  const fetchData = async () => {
    setLoading(true);
    try {
      let q = supabase
        .from("reservations")
        .select("area, area_id, pax, status, date, restaurant_id")
        .eq("date", today)
        .in("status", ["confirmed", "pending", "completed"]);

      if (restaurantId) q = q.eq("restaurant_id", restaurantId);

      const { data, error } = await q;

      if (error) {
        console.error(
          "RealTimeOccupancy: errore lettura reservations:",
          error.message,
        );
        setAreas([]);
        return;
      }

      const map: Record<string, number> = {};

      for (const r of data || []) {
        const aid = (r as any).area_id ? String((r as any).area_id) : "";
        const atxt = (r as any).area ? String((r as any).area) : "";
        const pax = Number((r as any).pax || 0);

        // label: area_id -> name, altrimenti area testo (solo se non UUID),
        // altrimenti prova a tradurre l’UUID testuale come id area,
        // altrimenti fallback neutro (NO UUID a schermo).
        let label = "Area non specificata";

        if (aid && areaNameById[aid]) label = areaNameById[aid];
        else if (atxt && !isUuidLike(atxt)) label = atxt;
        else if (atxt && isUuidLike(atxt) && areaNameById[atxt])
          label = areaNameById[atxt];
        else if (aid && !areaNameById[aid] && aid)
          label = "Area non specificata";
        else label = "Area non specificata";

        map[label] = (map[label] || 0) + pax;
      }

      const arr = Object.keys(map)
        .map((k) => ({ area: k, total: map[k] }))
        .sort((a, b) => b.total - a.total);

      setAreas(arr);
    } catch (err) {
      console.error("RealTimeOccupancy: errore imprevisto:", err);
      setAreas([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    const ch = supabase
      .channel(`occupancy-reservations:${restaurantId || "no-tenant"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reservations" },
        (payload) => {
          const rec: any = payload.new || payload.old;
          const okDate = rec?.date === today;
          const okTenant = !restaurantId || rec?.restaurant_id === restaurantId;
          if (okDate && okTenant) fetchData();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
    // ricalcola quando cambia la mappa aree (es: RLS ok o rinomina area)
  }, [today, restaurantId, Object.keys(areaNameById).length]);

  if (loading)
    return (
      <div className="text-xs text-slate-500 uppercase">Caricamento live…</div>
    );

  return (
    <div className="space-y-2">
      {areas.map((a) => (
        <div key={a.area} className="flex justify-between text-sm">
          <span className="text-slate-400">{a.area}</span>
          <span className="font-bold text-teal-300">{a.total} ospiti</span>
        </div>
      ))}

      {!areas.length && (
        <div className="text-center text-xs text-slate-500">
          Nessuna presenza live
        </div>
      )}
    </div>
  );
}
