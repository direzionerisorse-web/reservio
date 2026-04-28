import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type RestaurantProfile = {
  id: string;
  name: string | null;
  public_display_name: string | null;
  slug: string | null;
  logo_url: string | null;
  phone: string | null;
  email: string | null;
  owner_email: string | null;
};

function safeText(value: unknown, max = 500) {
  return String(value ?? "")
    .trim()
    .slice(0, Math.max(0, max));
}

function makeSupabaseAdmin() {
  const url =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "";

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE ||
    "";

  if (!url || !key) {
    throw new Error("Dati ristorante non disponibili.");
  }

  return createClient<Database>(url, key, {
    auth: { persistSession: false },
    global: {
      headers: {
        "X-Client-Info": "wepax-restaurant-profile",
      },
    },
  });
}

function normalizeRestaurantProfile(row: unknown): RestaurantProfile | null {
  if (!row || typeof row !== "object" || Array.isArray(row)) return null;

  const source = row as Record<string, unknown>;
  const id = safeText(source.id);

  if (!id) return null;

  return {
    id,
    name: safeText(source.name) || null,
    public_display_name: safeText(source.public_display_name) || null,
    slug: safeText(source.slug) || null,
    logo_url: safeText(source.logo_url) || null,
    phone: safeText(source.phone) || null,
    email: safeText(source.email) || null,
    owner_email: safeText(source.owner_email) || null,
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  const restaurantId = safeText(
    searchParams.get("restaurantId") ||
      searchParams.get("restaurant_id") ||
      req.headers.get("x-restaurant-id") ||
      req.headers.get("x-tenant-id") ||
      "",
  );

  if (!restaurantId) {
    return NextResponse.json(
      {
        ok: false,
        error: "Ristorante non selezionato.",
        restaurant: null,
      },
      { status: 400 },
    );
  }

  try {
    const supabase = makeSupabaseAdmin();

    const { data, error } = await supabase
      .from("restaurants")
      .select("id,name,public_display_name,slug,logo_url,phone,email,owner_email")
      .eq("id", restaurantId)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message || "Dati ristorante non leggibili.",
          restaurant: null,
        },
        { status: 500 },
      );
    }

    const restaurant = normalizeRestaurantProfile(data);

    if (!restaurant) {
      return NextResponse.json(
        {
          ok: false,
          error: "Ristorante non trovato.",
          restaurant: null,
        },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        restaurant,
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Dati ristorante non disponibili.";

    return NextResponse.json(
      {
        ok: false,
        error: message,
        restaurant: null,
      },
      { status: 500 },
    );
  }
}