import {
  restaurantMenuSafeText,
  type RestaurantMenuItem,
  type RestaurantMenuSection,
} from "./restaurant-menu-normalize";

export type PublicMenuItemOverride = {
  hidden: boolean;
  price: string;
};

export type PublicMenuItemOverrideMap = Map<string, PublicMenuItemOverride>;

type PublicMenuAvailabilityRow = {
  source_item_id?: unknown;
  price_label?: unknown;
  status?: unknown;
  availability_status?: unknown;
};

export function publicMenuSourceItemId(section: RestaurantMenuSection, item: RestaurantMenuItem) {
  return `${section.id || section.title}:${item.id || item.name}`.slice(0, 220);
}

export function buildPublicMenuItemOverrides(rows: PublicMenuAvailabilityRow[]) {
  const out: PublicMenuItemOverrideMap = new Map();

  for (const row of rows) {
    const sourceItemId = restaurantMenuSafeText(row.source_item_id, 220);
    if (!sourceItemId) continue;

    const status = restaurantMenuSafeText(row.status, 40);
    const availability = restaurantMenuSafeText(row.availability_status, 40);
    const hidden =
      status === "hidden" ||
      status === "archived" ||
      availability === "sold_out" ||
      availability === "unavailable";

    out.set(sourceItemId, {
      hidden,
      price: restaurantMenuSafeText(row.price_label, 80),
    });
  }

  return out;
}

export async function loadPublicMenuItemOverrides(args: {
  db: any;
  restaurantId: string;
  menuId: string;
}) {
  const restaurantId = restaurantMenuSafeText(args.restaurantId, 120);
  const menuId = restaurantMenuSafeText(args.menuId, 120);
  if (!args.db || !restaurantId || !menuId) return new Map<string, PublicMenuItemOverride>();

  const { data, error } = await args.db
    .from("restaurant_menu_items")
    .select("source_item_id,price_label,status,availability_status")
    .eq("restaurant_id", restaurantId)
    .eq("source_menu_id", menuId);

  if (error || !Array.isArray(data)) return new Map<string, PublicMenuItemOverride>();

  return buildPublicMenuItemOverrides(data as PublicMenuAvailabilityRow[]);
}
