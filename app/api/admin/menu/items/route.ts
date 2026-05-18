import { NextRequest, NextResponse } from "next/server";

import {
  assertRestaurantMenuAdminAccess,
  restaurantMenuAdminErrorResponse,
  restaurantMenuAdminSafeText,
} from "@/lib/restaurant-menu/restaurant-menu-admin-access";
import {
  RESTAURANT_MENU_ITEM_AVAILABILITY_STATUSES,
  RESTAURANT_MENU_ITEM_STATUSES,
  normalizeRestaurantMenuArchiveItem,
  type RestaurantMenuArchiveItemDbRow,
} from "@/lib/restaurant-menu/restaurant-menu-items-normalize";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const ITEM_SELECT =
  "id,restaurant_id,name,category,kind,description_customer,description_internal,ingredients,allergens_suggested,allergens_confirmed,allergens_reviewed_at,price_label,price_amount,currency,food_cost_amount,margin_amount,margin_percent,photo_mode,status,availability_status,source_file_id,source_menu_id,source_section_title,created_at,updated_at";

const STATUS_SET = new Set<string>(RESTAURANT_MENU_ITEM_STATUSES);
const AVAILABILITY_SET = new Set<string>(RESTAURANT_MENU_ITEM_AVAILABILITY_STATUSES);

function readLimit(value: unknown) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 60;
  return Math.min(120, Math.max(1, Math.round(parsed)));
}

function normalizeFilter(value: unknown, allowed: Set<string>) {
  const text = restaurantMenuAdminSafeText(value, 40);
  return allowed.has(text) ? text : "";
}

function normalizeSearchQuery(value: unknown) {
  return restaurantMenuAdminSafeText(value, 120)
    .replace(/[%,()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export async function GET(req: NextRequest) {
  try {
    const { restaurantId } = await assertRestaurantMenuAdminAccess(req, "read");
    const supabase = supabaseAdmin();

    if (!supabase) {
      return NextResponse.json(
        {
          ok: false,
          error: "Archivio piatti non disponibile.",
          items: [],
          categories: [],
        },
        { status: 500 },
      );
    }

    const { searchParams } = new URL(req.url);
    const query = normalizeSearchQuery(searchParams.get("q"));
    const category = restaurantMenuAdminSafeText(searchParams.get("category"), 140);
    const status = normalizeFilter(searchParams.get("status"), STATUS_SET);
    const availability = normalizeFilter(searchParams.get("availability"), AVAILABILITY_SET);
    const includeArchived = searchParams.get("includeArchived") === "1";
    const limit = readLimit(searchParams.get("limit"));

    let dbQuery = supabase
      .from("restaurant_menu_items")
      .select(ITEM_SELECT)
      .eq("restaurant_id", restaurantId)
      .order("updated_at", { ascending: false })
      .limit(limit);

    if (!includeArchived) {
      dbQuery = dbQuery.neq("status", "archived");
    }

    if (category) {
      dbQuery = dbQuery.eq("category", category);
    }

    if (status) {
      dbQuery = dbQuery.eq("status", status);
    }

    if (availability) {
      dbQuery = dbQuery.eq("availability_status", availability);
    }

    if (query) {
      dbQuery = dbQuery.or(
        [
          `name.ilike.%${query}%`,
          `category.ilike.%${query}%`,
          `description_customer.ilike.%${query}%`,
          `description_internal.ilike.%${query}%`,
        ].join(","),
      );
    }

    const { data, error } = await dbQuery;

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: "Archivio piatti non leggibile.",
          items: [],
          categories: [],
        },
        { status: 500 },
      );
    }

    const items = (data || [])
      .map((row) => normalizeRestaurantMenuArchiveItem(row as RestaurantMenuArchiveItemDbRow))
      .filter((item): item is NonNullable<typeof item> => item !== null);
    const categories = Array.from(
      new Set(items.map((item) => item.category).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, "it"));

    return NextResponse.json(
      {
        ok: true,
        items,
        categories,
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return restaurantMenuAdminErrorResponse(error, "Archivio piatti non disponibile.", {
      items: [],
      categories: [],
    });
  }
}
