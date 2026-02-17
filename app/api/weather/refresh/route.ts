import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getEnv(name: string): string {
  return (process.env[name] || "").trim();
}

function getBearer(req: Request): string | null {
  const h =
    req.headers.get("authorization") || req.headers.get("Authorization");
  if (!h) return null;
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m?.[1]?.trim() || null;
}

function safeStr(v: unknown, maxLen = 300): string {
  const s = String(v ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (!s) return "";
  return s.length > maxLen ? s.slice(0, maxLen - 1) + "…" : s;
}

function safeNum(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function isValidLatLon(lat: number | null, lon: number | null): boolean {
  if (lat == null || lon == null) return false;
  if (lat < -90 || lat > 90) return false;
  if (lon < -180 || lon > 180) return false;
  if (Math.abs(lat) < 1e-9 && Math.abs(lon) < 1e-9) return false; // reject 0,0
  return true;
}

function normalizeGeoQuery(raw: string): string {
  return raw
    .replace(/\|+/g, " ")
    .replace(/[^\p{L}\p{N}\s,.-]/gu, " ")
    .replace(/\s+/g, " ")
    .replace(/,\s*,+/g, ", ")
    .replace(/\s*,\s*/g, ", ")
    .trim()
    .replace(/(^,)|(,$)/g, "")
    .trim();
}

async function geocodeOpenMeteo(
  query: string,
): Promise<{ lat: number; lon: number; name?: string } | null> {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", query);
  url.searchParams.set("count", "1");
  url.searchParams.set("language", "it");
  url.searchParams.set("format", "json");

  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  if (!res.ok) return null;

  const j = (await res.json()) as any;
  const r0 = Array.isArray(j?.results) ? j.results[0] : null;
  const lat = Number(r0?.latitude);
  const lon = Number(r0?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  return { lat, lon, name: r0?.name };
}

/**
 * Open-Meteo forecast + current
 */
async function fetchOpenMeteo3DaysWithCurrent(
  lat: number,
  lon: number,
): Promise<{
  dates: string[];
  weather_code: (number | null)[];
  temperature_max: (number | null)[];
  temperature_min: (number | null)[];
  rain_prob_max: (number | null)[];
  current_temperature: number | null;
  current_weather_code: number | null;
  current_observed_at: string | null;
} | null> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set("timezone", "Europe/Rome");
  url.searchParams.set("forecast_days", "3");

  url.searchParams.set(
    "daily",
    "weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
  );
  url.searchParams.set("current", "temperature_2m,weathercode");

  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  if (!res.ok) return null;

  const j = (await res.json()) as any;

  const daily = j?.daily;
  const dates = daily?.time as string[] | undefined;
  if (!Array.isArray(dates) || dates.length === 0) return null;

  const weathercode = daily?.weathercode as (number | null)[] | undefined;
  const tmax = daily?.temperature_2m_max as (number | null)[] | undefined;
  const tmin = daily?.temperature_2m_min as (number | null)[] | undefined;
  const rain = daily?.precipitation_probability_max as
    | (number | null)[]
    | undefined;

  const cur = j?.current ?? null;
  const currentTemperature = cur ? safeNum(cur.temperature_2m) : null;
  const currentWeatherCode = cur ? safeNum(cur.weathercode) : null;
  const currentTimeRaw = safeStr(cur?.time, 64) || null;

  // Convert Open-Meteo "local time" string to ISO (best-effort)
  const currentObservedAt = currentTimeRaw
    ? new Date(currentTimeRaw).toISOString()
    : null;

  return {
    dates,
    weather_code: Array.isArray(weathercode)
      ? weathercode
      : dates.map(() => null),
    temperature_max: Array.isArray(tmax) ? tmax : dates.map(() => null),
    temperature_min: Array.isArray(tmin) ? tmin : dates.map(() => null),
    rain_prob_max: Array.isArray(rain) ? rain : dates.map(() => null),
    current_temperature: currentTemperature,
    current_weather_code: currentWeatherCode,
    current_observed_at: currentObservedAt,
  };
}

export async function POST(req: Request) {
  try {
    const supabaseUrl =
      getEnv("SUPABASE_URL") || getEnv("NEXT_PUBLIC_SUPABASE_URL");
    const serviceKey = getEnv("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey =
      getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") || getEnv("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !serviceKey || !anonKey) {
      return NextResponse.json(
        {
          ok: false,
          error: "Weather refresh not configured",
          missing: {
            SUPABASE_URL: !supabaseUrl,
            SUPABASE_SERVICE_ROLE_KEY: !serviceKey,
            NEXT_PUBLIC_SUPABASE_ANON_KEY: !anonKey,
          },
        },
        { status: 503 },
      );
    }

    const token = getBearer(req);
    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Missing Authorization Bearer token" },
        { status: 401 },
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      restaurantId?: string;
    };
    const restaurantId = safeStr(body.restaurantId, 60);
    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "Missing restaurantId" },
        { status: 400 },
      );
    }

    // validate user token
    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: userRes, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userRes?.user?.id) {
      return NextResponse.json(
        { ok: false, error: "Invalid user token" },
        { status: 401 },
      );
    }
    const authUserId = userRes.user.id;

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // membership check
    const { data: memRow, error: memErr } = await admin
      .from("restaurant_members")
      .select("id")
      .eq("restaurant_id", restaurantId)
      .eq("auth_user_id", authUserId)
      .maybeSingle();

    if (memErr) {
      return NextResponse.json(
        { ok: false, error: "Membership check failed" },
        { status: 500 },
      );
    }
    if (!memRow?.id) {
      return NextResponse.json(
        { ok: false, error: "Not a member of this restaurant" },
        { status: 403 },
      );
    }

    const { data: r, error: rErr } = await admin
      .from("restaurants")
      .select(
        "id,name,address,city,country,geo_lat,geo_lon,geo_source,geo_updated_at",
      )
      .eq("id", restaurantId)
      .maybeSingle();

    if (rErr || !r) {
      return NextResponse.json(
        { ok: false, error: "Restaurant not found" },
        { status: 404 },
      );
    }

    let lat = safeNum((r as any).geo_lat);
    let lon = safeNum((r as any).geo_lon);
    let geoSource = safeStr((r as any).geo_source, 60);
    let geoQueryUsed = "";

    if (!isValidLatLon(lat, lon)) {
      lat = null;
      lon = null;
    }

    if (lat == null || lon == null) {
      const address = normalizeGeoQuery(safeStr((r as any).address, 180));
      const city = normalizeGeoQuery(safeStr((r as any).city, 120));
      const country = normalizeGeoQuery(safeStr((r as any).country, 120));
      const name = normalizeGeoQuery(safeStr((r as any).name, 120));

      const candidates = [
        normalizeGeoQuery([address, city, country].filter(Boolean).join(", ")),
        normalizeGeoQuery([city, country].filter(Boolean).join(", ")),
        normalizeGeoQuery([name, city, country].filter(Boolean).join(", ")),
        normalizeGeoQuery(city),
      ].filter((x) => x && x.length >= 3);

      if (!candidates.length) {
        return NextResponse.json(
          {
            ok: false,
            error: "Missing location fields for geocoding",
            hint: "Compila in Impostazioni ristorante almeno CITY + COUNTRY (o indirizzo completo).",
          },
          { status: 400 },
        );
      }

      const uniq: string[] = [];
      for (const c of candidates) if (!uniq.includes(c)) uniq.push(c);

      for (const cand of uniq) {
        const geo = await geocodeOpenMeteo(cand);
        if (geo && isValidLatLon(geo.lat, geo.lon)) {
          geoQueryUsed = cand;
          lat = geo.lat;
          lon = geo.lon;
          break;
        }
      }

      if (!isValidLatLon(lat, lon)) {
        return NextResponse.json(
          {
            ok: false,
            error: "Geocoding failed (open-meteo geocoding)",
            query: uniq[0] || "",
            tried: uniq,
            hint: "Completa CITY (es. 'Cagliari') e COUNTRY (es. 'IT') nell'anagrafica ristorante.",
          },
          { status: 502 },
        );
      }

      const now = new Date().toISOString();
      const { error: upGeoErr } = await admin
        .from("restaurants")
        .update({
          geo_lat: lat,
          geo_lon: lon,
          geo_source: "geocoded",
          geo_updated_at: now,
        })
        .eq("id", restaurantId);

      geoSource = !upGeoErr
        ? "geocoded"
        : geoSource || "geocoded_failed_to_persist";
    } else {
      geoSource = geoSource || "stored";
    }

    const forecast = await fetchOpenMeteo3DaysWithCurrent(lat!, lon!);
    if (!forecast) {
      return NextResponse.json(
        {
          ok: false,
          error: "Weather fetch failed (open-meteo forecast)",
          geo: { lat, lon, source: geoSource },
        },
        { status: 502 },
      );
    }

    const nowIso = new Date().toISOString();

    const rows = forecast.dates.map((d, i) => {
      const tMax = forecast.temperature_max[i];
      const tMin = forecast.temperature_min[i];

      // daily temperature: media tra min/max (trend planning)
      const dailyTemp =
        tMax != null && tMin != null
          ? Math.round(((Number(tMax) + Number(tMin)) / 2) * 10) / 10
          : tMax != null
            ? Number(tMax)
            : null;

      return {
        restaurant_id: restaurantId,
        date: d,

        weather_code:
          forecast.weather_code[i] == null
            ? null
            : String(forecast.weather_code[i]),
        temperature: dailyTemp,
        rain_percentage: forecast.rain_prob_max[i],

        current_temperature: forecast.current_temperature,
        current_weather_code:
          forecast.current_weather_code == null
            ? null
            : String(forecast.current_weather_code),
        current_observed_at: forecast.current_observed_at,

        expected_occupancy_impact: null,
        created_at: nowIso,
      };
    });

    const { error: upErr } = await admin
      .from("weather_integration")
      .upsert(rows, {
        onConflict: "restaurant_id,date",
        ignoreDuplicates: false,
      });

    if (upErr) {
      return NextResponse.json(
        { ok: false, error: "Upsert failed", details: upErr.message },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      restaurantId,
      geo: { lat, lon, source: geoSource },
      geocode_query: geoQueryUsed || null,
      upserted: rows.length,
      dates: forecast.dates,
      current: {
        temperature: forecast.current_temperature,
        weather_code: forecast.current_weather_code,
        observed_at: forecast.current_observed_at,
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown error";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
