// supabase/functions/generate_daily_analytics/index.ts

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
  try {
    const { trigger } = await req.json().catch(() => ({ trigger: "manual" }));

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // ========================
    // Calcola ieri
    // ========================
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    const yStart = new Date(yesterday);
    const yEnd = new Date(yesterday);
    yEnd.setHours(23, 59, 59, 999);

    const yDateStr = yesterday.toISOString().split("T")[0];

    // ========================
    // Step 1: Leggi aree dinamiche
    // ========================
    const { data: areas, error: areasError } = await supabase
      .from("restaurant_areas")
      .select("id, name");

    if (areasError)
      throw new Error("Errore lettura aree: " + areasError.message);

    const areaPax: Record<string, number> = {};
    areas.forEach((a) => {
      areaPax[a.name] = 0;
    });

    // ========================
    // Step 2: Prenotazioni di ieri
    // ========================
    const { data: reservations, error: resError } = await supabase
      .from("reservations")
      .select("id, guests, area, time, created_at")
      .gte("created_at", yStart.toISOString())
      .lte("created_at", yEnd.toISOString());

    if (resError) throw new Error("Errore prenotazioni: " + resError.message);

    const totalReservations = reservations.length;
    let totalGuests = 0;

    const hourlyMap: Record<string, number> = {};

    // ========================
    // Step 3: Calcoli
    // ========================
    for (const r of reservations) {
      const pax = Number(r.guests ?? 0);
      const area = r.area;
      const time = r.time;

      totalGuests += pax;

      if (area && areaPax[area] !== undefined) {
        areaPax[area] += pax;
      }

      if (time) {
        if (!hourlyMap[time]) hourlyMap[time] = 0;
        hourlyMap[time] += pax;
      }
    }

    // Picco orario
    let peakHour: string | null = null;
    let peakGuests = 0;

    for (const [h, v] of Object.entries(hourlyMap)) {
      if (v > peakGuests) {
        peakHour = h;
        peakGuests = v;
      }
    }

    // ========================
    // Step 4: Inserisci nello storico
    // ========================
    const { error: insertError } = await supabase
      .from("analytics_daily_summary")
      .insert([
        {
          date: yDateStr,
          total_reservations: totalReservations,
          total_guests: totalGuests,
          areas: areaPax, // <- JSON dinamico
          peak_hour: peakHour,
          peak_guests: peakGuests,
        },
      ]);

    if (insertError) {
      throw new Error("Errore inserimento storico: " + insertError.message);
    }

    return new Response(
      JSON.stringify({
        ok: true,
        trigger,
        date: yDateStr,
      }),
      {
        headers: { "Content-Type": "application/json" },
      },
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
