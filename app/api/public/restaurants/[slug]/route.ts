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

type RestaurantLegalSettingsRow = {
  legal_business_name?: string | null;
  legal_address?: string | null;
  legal_city?: string | null;
  legal_postal_code?: string | null;
  legal_country?: string | null;
  legal_email?: string | null;
  legal_phone?: string | null;
  privacy_contact_email?: string | null;
  privacy_retention_reservations?: string | null;
  privacy_retention_inquiries?: string | null;
  privacy_extra_text?: string | null;
  terms_cancellation_policy?: string | null;
  terms_no_show_policy?: string | null;
  terms_event_policy?: string | null;
  terms_support_text?: string | null;
  marketing_consent_enabled?: boolean | null;
  marketing_consent_text?: string | null;
};

function numOrNull(v: any): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function safeString(v: any): string | null {
  const s = String(v ?? "").trim();
  return s ? s : null;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;

    const sb = supabaseAdmin() || getServerSupabaseAnon();
    if (!sb) {
      return NextResponse.json(
        { error: "Missing SUPABASE env" },
        { status: 500 },
      );
    }

    const cleanSlug = (slug || "").trim().toLowerCase();
    if (!cleanSlug) {
      return NextResponse.json({ error: "Missing slug" }, { status: 400 });
    }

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

    const { data: s, error: settingsError } = await sb
      .from("restaurant_settings")
      .select(
        "global_capacity, enable_time_slots, opening_time, closing_time, lunch_start_time, lunch_end_time, evening_start_time, evening_end_time, closed_days",
      )
      .eq("restaurant_id", r.id)
      .maybeSingle();

    if (settingsError) {
      console.warn(
        "Warning fetching restaurant_settings:",
        settingsError.message,
      );
    }

    let legal: RestaurantLegalSettingsRow | null = null;

    try {
      const { data: legalData, error: legalError } = await sb
        .from("restaurant_legal_settings")
        .select(
          "legal_business_name, legal_address, legal_city, legal_postal_code, legal_country, legal_email, legal_phone, privacy_contact_email, privacy_retention_reservations, privacy_retention_inquiries, privacy_extra_text, terms_cancellation_policy, terms_no_show_policy, terms_event_policy, terms_support_text, marketing_consent_enabled, marketing_consent_text",
        )
        .eq("restaurant_id", r.id)
        .maybeSingle();

      if (legalError) {
        const code = String((legalError as any)?.code || "");
        if (code !== "42P01" && code !== "42703") {
          console.warn(
            "Warning fetching restaurant_legal_settings:",
            legalError.message,
          );
        }
      } else {
        legal = (legalData as RestaurantLegalSettingsRow | null) ?? null;
      }
    } catch (legalErr: any) {
      console.warn(
        "Warning fetching restaurant_legal_settings:",
        legalErr?.message || legalErr,
      );
    }
    const globalCapacity = numOrNull((s as any)?.global_capacity);

    return NextResponse.json(
      {
        restaurant: {
          id: r.id,
          name: r.name,
          slug: r.slug,
          public_enabled: r.public_enabled === true,
          default_language: r.default_language ?? "it",
          timezone: r.timezone ?? "Europe/Rome",
          phone: r.phone ?? null,
          email: r.email ?? null,
          address: r.address ?? null,
          city: r.city ?? null,
          country: r.country ?? null,
          logo_url: r.logo_url ?? null,
          cover_url: r.cover_url ?? null,

          global_capacity: globalCapacity ?? null,
          capacity_per_slot: r.capacity_per_slot ?? 200,
          slot_step_minutes: r.slot_step_minutes ?? 15,
          operating_hours: r.operating_hours ?? null,
          closed_weekdays: Array.isArray(r.closed_weekdays)
            ? r.closed_weekdays
            : [],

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

          legal_business_name: safeString(legal?.legal_business_name),
          legal_address: safeString(legal?.legal_address),
          legal_city: safeString(legal?.legal_city),
          legal_postal_code: safeString(legal?.legal_postal_code),
          legal_country: safeString(legal?.legal_country),
          legal_email: safeString(legal?.legal_email),
          legal_phone: safeString(legal?.legal_phone),

          privacy_contact_email: safeString(legal?.privacy_contact_email),
          privacy_retention_reservations: safeString(
            legal?.privacy_retention_reservations,
          ),
          privacy_retention_inquiries: safeString(
            legal?.privacy_retention_inquiries,
          ),
          privacy_extra_text: safeString(legal?.privacy_extra_text),

          terms_cancellation_policy: safeString(
            legal?.terms_cancellation_policy,
          ),
          terms_no_show_policy: safeString(legal?.terms_no_show_policy),
          terms_event_policy: safeString(legal?.terms_event_policy),
          terms_support_text: safeString(legal?.terms_support_text),

          marketing_consent_enabled:
            legal?.marketing_consent_enabled === true,
          marketing_consent_text: safeString(legal?.marketing_consent_text),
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