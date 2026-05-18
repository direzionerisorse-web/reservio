import { restaurantMenuSafeText } from "./restaurant-menu-normalize";

export const RESTAURANT_MENU_ITEM_STATUSES = [
  "to_review",
  "ready",
  "published",
  "hidden",
  "archived",
] as const;

export const RESTAURANT_MENU_ITEM_AVAILABILITY_STATUSES = [
  "available",
  "unavailable",
  "sold_out",
  "seasonal",
] as const;

export const RESTAURANT_MENU_ITEM_KINDS = [
  "dish",
  "drink",
  "wine",
  "cocktail",
  "dessert",
  "service",
  "supplement",
  "info",
  "ingredient",
  "other",
] as const;

export const RESTAURANT_MENU_ALLERGEN_CODES = [
  "gluten",
  "crustaceans",
  "eggs",
  "fish",
  "peanuts",
  "soybeans",
  "milk",
  "nuts",
  "celery",
  "mustard",
  "sesame",
  "sulphites",
  "lupin",
  "molluscs",
] as const;

export type RestaurantMenuItemStatus = (typeof RESTAURANT_MENU_ITEM_STATUSES)[number];
export type RestaurantMenuItemAvailabilityStatus =
  (typeof RESTAURANT_MENU_ITEM_AVAILABILITY_STATUSES)[number];
export type RestaurantMenuItemKind = (typeof RESTAURANT_MENU_ITEM_KINDS)[number];
export type RestaurantMenuAllergenCode = (typeof RESTAURANT_MENU_ALLERGEN_CODES)[number];

export type RestaurantMenuAllergenMap = Partial<Record<RestaurantMenuAllergenCode, boolean>>;

export type RestaurantMenuArchiveItem = {
  id: string;
  restaurantId: string;
  name: string;
  category: string;
  kind: RestaurantMenuItemKind;
  descriptionCustomer: string;
  descriptionInternal: string;
  ingredients: string[];
  allergensSuggested: RestaurantMenuAllergenMap;
  allergensConfirmed: RestaurantMenuAllergenMap;
  allergensReviewedAt: string | null;
  priceLabel: string;
  priceAmount: number | null;
  currency: string;
  foodCostAmount: number | null;
  marginAmount: number | null;
  marginPercent: number | null;
  photoMode: "none" | "real" | "enhanced" | "illustrative";
  status: RestaurantMenuItemStatus;
  availabilityStatus: RestaurantMenuItemAvailabilityStatus;
  sourceFileId: string | null;
  sourceMenuId: string | null;
  sourceSectionTitle: string;
  createdAt: string | null;
  updatedAt: string | null;
};

export type RestaurantMenuArchiveItemDbRow = {
  id?: unknown;
  restaurant_id?: unknown;
  name?: unknown;
  category?: unknown;
  kind?: unknown;
  description_customer?: unknown;
  description_internal?: unknown;
  ingredients?: unknown;
  allergens_suggested?: unknown;
  allergens_confirmed?: unknown;
  allergens_reviewed_at?: unknown;
  price_label?: unknown;
  price_amount?: unknown;
  currency?: unknown;
  food_cost_amount?: unknown;
  margin_amount?: unknown;
  margin_percent?: unknown;
  photo_mode?: unknown;
  status?: unknown;
  availability_status?: unknown;
  source_file_id?: unknown;
  source_menu_id?: unknown;
  source_section_title?: unknown;
  created_at?: unknown;
  updated_at?: unknown;
};

const ITEM_STATUS_SET = new Set<string>(RESTAURANT_MENU_ITEM_STATUSES);
const ITEM_AVAILABILITY_SET = new Set<string>(RESTAURANT_MENU_ITEM_AVAILABILITY_STATUSES);
const ITEM_KIND_SET = new Set<string>(RESTAURANT_MENU_ITEM_KINDS);
const ALLERGEN_CODE_SET = new Set<string>(RESTAURANT_MENU_ALLERGEN_CODES);

function firstText(values: unknown[], max: number) {
  for (const value of values) {
    const text = restaurantMenuSafeText(value, max);
    if (text) return text;
  }

  return "";
}

function numberOrNull(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeStringList(value: unknown, maxItems: number, maxText: number) {
  const source = Array.isArray(value) ? value : [];
  const seen = new Set<string>();
  const out: string[] = [];

  for (const item of source) {
    const text = restaurantMenuSafeText(item, maxText);
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    out.push(text);
    if (out.length >= maxItems) break;
  }

  return out;
}

export function normalizeRestaurantMenuAllergens(value: unknown): RestaurantMenuAllergenMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};

  const raw = value as Record<string, unknown>;
  const out: RestaurantMenuAllergenMap = {};

  for (const [key, enabled] of Object.entries(raw)) {
    if (!ALLERGEN_CODE_SET.has(key)) continue;
    if (enabled === true) {
      out[key as RestaurantMenuAllergenCode] = true;
    }
  }

  return out;
}

export function normalizeRestaurantMenuArchiveItem(
  row: RestaurantMenuArchiveItemDbRow,
): RestaurantMenuArchiveItem | null {
  const id = firstText([row.id], 120);
  const restaurantId = firstText([row.restaurant_id], 120);
  const name = firstText([row.name], 180);

  if (!id || !restaurantId || !name) return null;

  const kind = restaurantMenuSafeText(row.kind, 40);
  const status = restaurantMenuSafeText(row.status, 40);
  const availability = restaurantMenuSafeText(row.availability_status, 40);
  const photoMode = restaurantMenuSafeText(row.photo_mode, 40);

  return {
    id,
    restaurantId,
    name,
    category: firstText([row.category], 140),
    kind: ITEM_KIND_SET.has(kind) ? (kind as RestaurantMenuItemKind) : "dish",
    descriptionCustomer: firstText([row.description_customer], 800),
    descriptionInternal: firstText([row.description_internal], 800),
    ingredients: normalizeStringList(row.ingredients, 80, 120),
    allergensSuggested: normalizeRestaurantMenuAllergens(row.allergens_suggested),
    allergensConfirmed: normalizeRestaurantMenuAllergens(row.allergens_confirmed),
    allergensReviewedAt: firstText([row.allergens_reviewed_at], 80) || null,
    priceLabel: firstText([row.price_label], 80),
    priceAmount: numberOrNull(row.price_amount),
    currency: firstText([row.currency], 8) || "EUR",
    foodCostAmount: numberOrNull(row.food_cost_amount),
    marginAmount: numberOrNull(row.margin_amount),
    marginPercent: numberOrNull(row.margin_percent),
    photoMode:
      photoMode === "real" || photoMode === "enhanced" || photoMode === "illustrative"
        ? photoMode
        : "none",
    status: ITEM_STATUS_SET.has(status) ? (status as RestaurantMenuItemStatus) : "to_review",
    availabilityStatus: ITEM_AVAILABILITY_SET.has(availability)
      ? (availability as RestaurantMenuItemAvailabilityStatus)
      : "available",
    sourceFileId: firstText([row.source_file_id], 120) || null,
    sourceMenuId: firstText([row.source_menu_id], 120) || null,
    sourceSectionTitle: firstText([row.source_section_title], 140),
    createdAt: firstText([row.created_at], 80) || null,
    updatedAt: firstText([row.updated_at], 80) || null,
  };
}
