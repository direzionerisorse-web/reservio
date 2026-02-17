"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

type AreaRow = { id: string; name: string };

export function useAreaNameMap() {
  const restaurantId = useRestaurantStore(
    (s: any) => s?.restaurantId || s?.restaurant_id || s?.selectedRestaurantId,
  );

  const [map, setMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    const run = async () => {
      if (!restaurantId) return;
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from("restaurant_areas")
          .select("id,name")
          .eq("restaurant_id", restaurantId);

        if (error) throw error;
        if (!alive) return;

        const m: Record<string, string> = {};
        ((data || []) as AreaRow[]).forEach((a) => {
          if (a?.id) m[a.id] = a.name || a.id;
        });
        setMap(m);
      } catch {
        if (!alive) return;
        setMap({});
      } finally {
        if (!alive) return;
        setLoading(false);
      }
    };
    run();
    return () => {
      alive = false;
    };
  }, [restaurantId]);

  return useMemo(
    () => ({ areaNameById: map, loadingAreasMap: loading }),
    [map, loading],
  );
}
