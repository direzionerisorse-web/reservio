// app/api/public/restaurants/[slug]/route.ts

import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function getServerSupabaseAnon() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anon =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  return createClient(url, anon, { auth: { persistSession: false } });
}

type RestaurantRow = {
  id: string;
  name: string;
  slug: string;
  public_enabled: boolean;
  default_language: string | null;
  timezone: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  logo_url?: string | null;
  cover_url?: string | null;
  capacity_per_slot?: number | null;
  slot_step_minutes?: number | null;
  operating_hours?: any | null;
  closed_weekdays?: any | null;
  public_place_type?: string | null;
  public_display_name?: string | null;
  public_tagline?: string | null;
};

function numOrNull(v: any): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

// ✅ FIX #1: params deve essere Promise in Next.js 15
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    // ✅ FIX #2: Await params prima di accedere alle proprietà
    const { slug } = await params;

    const sb = supabaseAdmin() || getServerSupabaseAnon();
    if (!sb)
      return NextResponse.json(
        { error: "Missing SUPABASE env" },
        { status: 500 },
      );

    const cleanSlug = (slug || "").trim().toLowerCase();
    if (!cleanSlug)
      return NextResponse.json({ error: "Missing slug" }, { status: 400 });

    // Query restaurant data
    const { data, error } = await sb
      .from("restaurants")
      .select(
        "id, name, slug, public_enabled, default_language, timezone, phone, email, address, city, country, logo_url, cover_url, capacity_per_slot, slot_step_minutes, operating_hours, closed_weekdays, public_place_type, public_display_name, public_tagline",
      )
      .eq("slug", cleanSlug)
      .maybeSingle();

    if (error) throw error;

    const r = (data as RestaurantRow | null) ?? null;
    if (!r || !r.public_enabled) {
      return NextResponse.json(
        { error: "Restaurant not found / not public" },
        { status: 404 },
      );
    }

    // ✅ Global capacity from restaurant_settings (tenant scoped!)
    const { data: s, error: settingsError } = await sb
      .from("restaurant_settings")
      .select(
        "global_capacity, enable_time_slots, opening_time, closing_time, lunch_start_time, lunch_end_time, evening_start_time, evening_end_time, closed_days",
      )
      .eq("restaurant_id", r.id)
      .maybeSingle();

    if (settingsError) {
      // Non è critico se la tabella non esiste, continua comunque
      console.warn(
        "Warning fetching restaurant_settings:",
        settingsError.message,
      );
    }

    const globalCapacity = numOrNull((s as any)?.global_capacity);

    return NextResponse.json(
      {
        restaurant: {
          id: r.id,
          name: r.name,
          slug: r.slug,
          default_language: r.default_language ?? "it",
          timezone: r.timezone ?? "Europe/Rome",
          phone: r.phone ?? null,
          email: r.email ?? null,
          address: r.address ?? null,
          city: r.city ?? null,
          country: r.country ?? null,
          logo_url: r.logo_url ?? null,
          cover_url: r.cover_url ?? null,
          // ✅ Global capacity (from settings)
          global_capacity: globalCapacity ?? null,
          // Slot defaults
          capacity_per_slot: r.capacity_per_slot ?? 200,
          slot_step_minutes: r.slot_step_minutes ?? 15,
          operating_hours: r.operating_hours ?? null,
          closed_weekdays: Array.isArray(r.closed_weekdays)
            ? r.closed_weekdays
            : [],
          // Settings extras (backward compat)
          enable_time_slots: (s as any)?.enable_time_slots ?? null,
          opening_time: (s as any)?.opening_time ?? null,
          closing_time: (s as any)?.closing_time ?? null,
          lunch_start_time: (s as any)?.lunch_start_time ?? null,
          lunch_end_time: (s as any)?.lunch_end_time ?? null,
          evening_start_time: (s as any)?.evening_start_time ?? null,
          evening_end_time: (s as any)?.evening_end_time ?? null,
          closed_days: Array.isArray((s as any)?.closed_days)
            ? (s as any).closed_days
            : [],
          public_place_type: r.public_place_type ?? null,
          public_display_name: r.public_display_name ?? null,
          public_tagline: r.public_tagline ?? null,
        },
      },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  } catch (err: any) {
    console.error("[GET /api/public/restaurants/[slug]]", err);
    return NextResponse.json(
      { error: err?.message || "Server error" },
      { status: 500 },
    );
  }
}
