// lib/server/restaurant-context.ts

export type OperatingWindow = {
  start: string;
  end: string;
  cap?: number | null;
};

export type OperatingHours = Partial<
  Record<
    "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun",
    OperatingWindow[]
  >
>;

export type PublicRestaurantContext = {
  id: string;
  slug: string;
  timezone: string;
  default_language: string;

  // slot settings (default)
  capacity_per_slot: number;
  slot_step_minutes: number;

  // hours + closures rules
  operating_hours: OperatingHours | null;
  closed_weekdays: number[];

  // ✅ GLOBAL capacity (must be consistent everywhere)
  global_capacity: number;
};

const DEFAULT_TIMEZONE = "Europe/Rome";
const DEFAULT_LANG = "it";

// ✅ default “safe” if settings missing
const DEFAULT_GLOBAL_CAPACITY = 240;
const DEFAULT_SLOT_CAPACITY = 200;
const DEFAULT_SLOT_STEP = 15;

function safeInt(v: any, fallback: number) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

/**
 * Reads restaurants row by slug (public-safe).
 * If you want an admin version without public_enabled check, we can add it later,
 * but for now this is perfect for public availability + public booking.
 */
async function fetchRestaurantBySlug(sb: any, slug: string) {
  const { data, error } = await sb
    .from("restaurants")
    .select(
      [
        "id",
        "slug",
        "public_enabled",
        "timezone",
        "default_language",
        "capacity_per_slot",
        "slot_step_minutes",
        "operating_hours",
        "closed_weekdays",
        // If you ever add global_capacity to restaurants, we can read it too (optional)
        "global_capacity",
      ].join(","),
    )
    .eq("slug", slug)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

/**
 * ✅ SINGLE SOURCE OF TRUTH for global capacity:
 * Prefer restaurant_settings.global_capacity.
 *
 * Change these 2 identifiers if your schema differs:
 *   - TABLE: restaurant_settings
 *   - COLUMN: global_capacity
 */
async function fetchGlobalCapacity(
  sb: any,
  restaurantId: string,
): Promise<number | null> {
  try {
    const { data, error } = await sb
      .from("restaurant_settings") // <-- change here if needed
      .select("global_capacity") // <-- change here if needed
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (error) throw error;
    const cap = safeInt(data?.global_capacity, 0);
    return cap > 0 ? cap : null;
  } catch {
    // non blocchiamo la public API per schema diverso, ma evitiamo crash
    return null;
  }
}

/**
 * Build public restaurant context (slug).
 * This is what availability-core consumes.
 */
export async function getPublicRestaurantContextBySlug(
  sb: any,
  slugRaw: string,
): Promise<PublicRestaurantContext> {
  const slug = String(slugRaw || "")
    .trim()
    .toLowerCase();
  if (!slug) throw new Error("Missing slug");

  const r = await fetchRestaurantBySlug(sb, slug);
  if (!r || !r.public_enabled) {
    throw new Error("Restaurant not found / not public");
  }

  const restaurantId = String(r.id);

  // 1) slot defaults (from restaurants)
  const slotCap = clamp(
    safeInt(r.capacity_per_slot, DEFAULT_SLOT_CAPACITY),
    1,
    10000,
  );
  const step = clamp(safeInt(r.slot_step_minutes, DEFAULT_SLOT_STEP), 5, 120);

  // 2) global capacity (from restaurant_settings first)
  const settingsGlobal = await fetchGlobalCapacity(sb, restaurantId);

  // optional fallback if you still have it in restaurants
  const restaurantGlobal = safeInt((r as any).global_capacity, 0);

  const globalCap =
    settingsGlobal && settingsGlobal > 0
      ? settingsGlobal
      : restaurantGlobal > 0
        ? restaurantGlobal
        : DEFAULT_GLOBAL_CAPACITY;

  // 3) normalize fields
  const ctx: PublicRestaurantContext = {
    id: restaurantId,
    slug: String(r.slug),
    timezone: String(r.timezone || DEFAULT_TIMEZONE),
    default_language: String(r.default_language || DEFAULT_LANG),

    capacity_per_slot: slotCap,
    slot_step_minutes: step,

    operating_hours: (r.operating_hours as any) || null,
    closed_weekdays: Array.isArray(r.closed_weekdays) ? r.closed_weekdays : [],

    global_capacity: clamp(globalCap, 1, 100000),
  };

  return ctx;
}
