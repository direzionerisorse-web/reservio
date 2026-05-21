import { NextRequest, NextResponse } from "next/server";

import {
  assertRestaurantMenuAdminAccess,
  restaurantMenuAdminErrorResponse,
  restaurantMenuAdminSafeText,
} from "@/lib/restaurant-menu/restaurant-menu-admin-access";
import {
  RESTAURANT_MENU_ITEM_AVAILABILITY_STATUSES,
  RESTAURANT_MENU_ITEM_STATUSES,
  normalizeRestaurantMenuAllergens,
  normalizeRestaurantMenuArchiveItem,
  type RestaurantMenuArchiveItemDbRow,
} from "@/lib/restaurant-menu/restaurant-menu-items-normalize";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type RouteContext = {
  params: Promise<{
    id?: string;
  }>;
};

const ITEM_SELECT =
  "id,restaurant_id,name,category,kind,description_customer,description_internal,ingredients,allergens_suggested,allergens_confirmed,allergens_reviewed_at,price_label,price_amount,currency,food_cost_amount,margin_amount,margin_percent,photo_mode,status,availability_status,source_file_id,source_menu_id,source_section_title,created_at,updated_at";

const STATUS_SET = new Set<string>(RESTAURANT_MENU_ITEM_STATUSES);
const AVAILABILITY_SET = new Set<string>(RESTAURANT_MENU_ITEM_AVAILABILITY_STATUSES);
const PHOTO_MODE_SET = new Set(["none", "real", "enhanced", "illustrative"]);

function numberOrNull(value: unknown) {
  if (value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeStringList(value: unknown, maxItems: number, maxText: number) {
  const source = Array.isArray(value) ? value : [];
  const out: string[] = [];
  const seen = new Set<string>();

  for (const item of source) {
    const text = restaurantMenuAdminSafeText(item, maxText);
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    out.push(text);
    if (out.length >= maxItems) break;
  }

  return out;
}

async function getRouteId(context: RouteContext) {
  const params = await context.params;
  return restaurantMenuAdminSafeText(params?.id, 120);
}

function buildPatch(body: Record<string, unknown>, userId: string) {
  const patch: Record<string, unknown> = {
    updated_by: userId,
  };

  if ("name" in body) {
    const name = restaurantMenuAdminSafeText(body.name, 180);
    if (!name) throw new Error("Inserisci il nome della voce.");
    patch.name = name;
  }

  if ("category" in body) {
    patch.category = restaurantMenuAdminSafeText(body.category, 140);
  }

  if ("descriptionCustomer" in body || "description_customer" in body) {
    patch.description_customer = restaurantMenuAdminSafeText(
      body.descriptionCustomer ?? body.description_customer,
      800,
    );
  }

  if ("descriptionInternal" in body || "description_internal" in body) {
    patch.description_internal = restaurantMenuAdminSafeText(
      body.descriptionInternal ?? body.description_internal,
      800,
    );
  }

  if ("ingredients" in body) {
    patch.ingredients = normalizeStringList(body.ingredients, 80, 120);
  }

  if ("allergensConfirmed" in body || "allergens_confirmed" in body) {
    patch.allergens_confirmed = normalizeRestaurantMenuAllergens(
      body.allergensConfirmed ?? body.allergens_confirmed,
    );
    patch.allergens_reviewed_at = new Date().toISOString();
    patch.allergens_reviewed_by = userId;
  }

  if ("priceLabel" in body || "price_label" in body) {
    patch.price_label = restaurantMenuAdminSafeText(body.priceLabel ?? body.price_label, 80);
  }

  if ("priceAmount" in body || "price_amount" in body) {
    patch.price_amount = numberOrNull(body.priceAmount ?? body.price_amount);
  }

  if ("foodCostAmount" in body || "food_cost_amount" in body) {
    patch.food_cost_amount = numberOrNull(body.foodCostAmount ?? body.food_cost_amount);
  }

  if ("marginAmount" in body || "margin_amount" in body) {
    patch.margin_amount = numberOrNull(body.marginAmount ?? body.margin_amount);
  }

  if ("marginPercent" in body || "margin_percent" in body) {
    patch.margin_percent = numberOrNull(body.marginPercent ?? body.margin_percent);
  }

  if ("status" in body) {
    const status = restaurantMenuAdminSafeText(body.status, 40);
    if (!STATUS_SET.has(status)) throw new Error("Stato voce non valido.");
    patch.status = status;
    patch.archived_at = status === "archived" ? new Date().toISOString() : null;
  }

  if ("availabilityStatus" in body || "availability_status" in body) {
    const availability = restaurantMenuAdminSafeText(
      body.availabilityStatus ?? body.availability_status,
      40,
    );
    if (!AVAILABILITY_SET.has(availability)) throw new Error("Disponibilità non valida.");
    patch.availability_status = availability;
  }

  if ("photoMode" in body || "photo_mode" in body) {
    const photoMode = restaurantMenuAdminSafeText(body.photoMode ?? body.photo_mode, 40);
    if (!PHOTO_MODE_SET.has(photoMode)) throw new Error("Stato foto non valido.");
    patch.photo_mode = photoMode;
  }

  return patch;
}

function auditRows(args: {
  restaurantId: string;
  itemId: string;
  userId: string;
  before: RestaurantMenuArchiveItemDbRow;
  patch: Record<string, unknown>;
}) {
  const rows: Array<Record<string, unknown>> = [];
  const sensitiveFields: Record<string, string> = {
    price_label: "price_change",
    price_amount: "price_change",
    allergens_confirmed: "allergens_change",
    status: "publication_change",
    availability_status: "visibility_change",
    photo_mode: "visibility_change",
  };

  for (const [field, action] of Object.entries(sensitiveFields)) {
    if (!(field in args.patch)) continue;
    const beforeValue = args.before[field as keyof RestaurantMenuArchiveItemDbRow] ?? null;
    const afterValue = args.patch[field] ?? null;

    rows.push({
      restaurant_id: args.restaurantId,
      item_id: args.itemId,
      action,
      field_name: field,
      before_value: beforeValue === null ? null : JSON.parse(JSON.stringify(beforeValue)),
      after_value: afterValue === null ? null : JSON.parse(JSON.stringify(afterValue)),
      reason: "Modifica da Archivio piatti",
      source: "admin",
      created_by: args.userId,
      meta: {},
    });
  }

  return rows;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { restaurantId } = await assertRestaurantMenuAdminAccess(req, "read");
    const id = await getRouteId(context);

    if (!id) {
      return NextResponse.json(
        { ok: false, error: "Voce non valida.", item: null },
        { status: 400 },
      );
    }

    const supabase = supabaseAdmin();
    if (!supabase) {
      return NextResponse.json(
        { ok: false, error: "Archivio piatti non disponibile.", item: null },
        { status: 500 },
      );
    }

    const { data, error } = await supabase
      .from("restaurant_menu_items")
      .select(ITEM_SELECT)
      .eq("id", id)
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, error: "Voce non leggibile.", item: null },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      item: normalizeRestaurantMenuArchiveItem(data as RestaurantMenuArchiveItemDbRow),
    });
  } catch (error) {
    return restaurantMenuAdminErrorResponse(error, "Voce non disponibile.", { item: null });
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const { restaurantId, userId } = await assertRestaurantMenuAdminAccess(req, "write");
    const id = await getRouteId(context);

    if (!id) {
      return NextResponse.json(
        { ok: false, error: "Voce non valida.", item: null },
        { status: 400 },
      );
    }

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { ok: false, error: "Dati voce non validi.", item: null },
        { status: 400 },
      );
    }

    const supabase = supabaseAdmin();
    if (!supabase) {
      return NextResponse.json(
        { ok: false, error: "Archivio piatti non disponibile.", item: null },
        { status: 500 },
      );
    }

    const { data: existing, error: existingError } = await supabase
      .from("restaurant_menu_items")
      .select(ITEM_SELECT)
      .eq("id", id)
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (existingError || !existing) {
      return NextResponse.json(
        { ok: false, error: "Voce non leggibile.", item: null },
        { status: 404 },
      );
    }

    const patch = buildPatch(body, userId);

    const { data, error } = await supabase
      .from("restaurant_menu_items")
      .update(patch)
      .eq("id", id)
      .eq("restaurant_id", restaurantId)
      .select(ITEM_SELECT)
      .single();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, error: "Voce non aggiornata.", item: null },
        { status: 500 },
      );
    }

    const audits = auditRows({
      restaurantId,
      itemId: id,
      userId,
      before: existing as RestaurantMenuArchiveItemDbRow,
      patch,
    });

    if (audits.length) {
      await supabase.from("restaurant_menu_item_audit_logs").insert(audits);
    }

    return NextResponse.json({
      ok: true,
      item: normalizeRestaurantMenuArchiveItem(data as RestaurantMenuArchiveItemDbRow),
    });
  } catch (error) {
    return restaurantMenuAdminErrorResponse(error, "Voce non aggiornata.", { item: null });
  }
}
