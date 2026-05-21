import { NextRequest, NextResponse } from "next/server";

import {
  normalizeRestaurantMenuDbRow,
  restaurantMenuSafeText,
  type RestaurantMenuDbRow,
  type RestaurantMenuDraft,
  type RestaurantMenuItem,
  type RestaurantMenuSection,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";
import {
  loadPublicMenuItemOverrides,
  publicMenuSourceItemId,
  type PublicMenuItemOverrideMap,
} from "@/lib/restaurant-menu/restaurant-menu-public-availability";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const MENU_SELECT =
  "id,restaurant_id,name,kind,logo_text,logo_image,season,note,sections,status,publication_status,published_at,public_version,updated_at";

const RESTAURANT_SELECT =
  "id,slug,name,public_display_name,public_enabled,phone,email,owner_email,logo_url,cover_url";

const PRIVATE_IMAGE_MARKERS = [
  "restaurant-files",
  "storage/v1/object",
  "signed",
  "source_file",
  "source-file",
  "private",
];

type RestaurantPublicRow = {
  id?: unknown;
  slug?: unknown;
  name?: unknown;
  public_display_name?: unknown;
  public_enabled?: unknown;
  phone?: unknown;
  email?: unknown;
  owner_email?: unknown;
  logo_url?: unknown;
  cover_url?: unknown;
};

function jsonUnavailable(status = 404) {
  return NextResponse.json(
    {
      ok: false,
      error: "Carta non disponibile.",
    },
    {
      status,
      headers: {
        "cache-control": "no-store",
      },
    },
  );
}

function isValidPublicSlug(value: string) {
  return /^[a-z0-9][a-z0-9-]{1,138}[a-z0-9]$/.test(value);
}

function safeText(value: unknown, max = 500) {
  return restaurantMenuSafeText(value, max);
}

function safeNullableText(value: unknown, max = 500) {
  const text = safeText(value, max);
  return text || null;
}

function hasPrivateImageReference(value: unknown) {
  const image = safeText(value, 500_000).toLowerCase();
  if (!image) return false;

  return PRIVATE_IMAGE_MARKERS.some((marker) => image.includes(marker));
}

function buildPublicItem(
  section: RestaurantMenuSection,
  item: RestaurantMenuItem,
  overrides: PublicMenuItemOverrideMap,
) {
  const override = overrides.get(publicMenuSourceItemId(section, item));
  if (override?.hidden) return null;

  return {
    id: safeText(item.id, 120),
    name: safeText(item.name, 180),
    price: override?.price || safeText(item.price, 80),
    allergens: item.allergens.map((entry) => safeText(entry, 80)).filter(Boolean),
    note: safeText(item.note, 500),
    producer: safeText(item.producer, 120),
    vintage: safeText(item.vintage, 60),
    region: safeText(item.region, 120),
    tags: item.tags.map((entry) => safeText(entry, 80)).filter(Boolean),
    image: hasPrivateImageReference(item.image) ? "" : safeText(item.image, 500_000),
  };
}

function buildPublicSection(section: RestaurantMenuSection, overrides: PublicMenuItemOverrideMap) {
  return {
    id: safeText(section.id, 120),
    title: safeText(section.title, 140),
    items: section.items
      .map((item) => buildPublicItem(section, item, overrides))
      .filter((item): item is NonNullable<typeof item> => Boolean(item?.name)),
  };
}

function buildPublicMenu(menu: RestaurantMenuDraft, overrides: PublicMenuItemOverrideMap) {
  return {
    name: safeText(menu.name, 160),
    kind: menu.kind,
    logoText: safeText(menu.logoText, 160),
    logoImage: hasPrivateImageReference(menu.logoImage)
      ? ""
      : safeText(menu.logoImage, 500_000),
    season: safeText(menu.season, 120),
    note: safeText(menu.note, 800),
    sections: menu.sections
      .map((section) => buildPublicSection(section, overrides))
      .filter((section) => section.title && section.items.length),
    publishedAt: menu.publishedAt,
    publicVersion: menu.publicVersion,
  };
}

function buildPublicRestaurant(row: RestaurantPublicRow) {
  const slug = safeText(row.slug, 140).toLowerCase();
  const displayName = safeText(row.public_display_name, 180);
  const name = safeText(row.name, 180);

  return {
    id: safeText(row.id, 120),
    slug,
    name: displayName || name || slug,
    phone: safeNullableText(row.phone, 80),
    email: safeNullableText(row.email, 160) || safeNullableText(row.owner_email, 160),
    logoUrl: safeNullableText(row.logo_url, 500_000),
    coverUrl: safeNullableText(row.cover_url, 500_000),
  };
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const params = await context.params;
    const slug = safeText(params?.slug, 140).toLowerCase();

    if (!slug || !isValidPublicSlug(slug)) {
      return jsonUnavailable(404);
    }

    const supabase = supabaseAdmin();
    if (!supabase) {
      return jsonUnavailable(503);
    }

    const { data: restaurantRow, error: restaurantError } = await supabase
      .from("restaurants")
      .select(RESTAURANT_SELECT)
      .eq("slug", slug)
      .maybeSingle();

    if (restaurantError) {
      console.error(
        "[GET /api/public/restaurants/[slug]/menu] restaurant lookup",
        restaurantError,
      );
      return jsonUnavailable(500);
    }

    if (!restaurantRow || restaurantRow.public_enabled === false) {
      return jsonUnavailable(404);
    }

    const restaurantId = safeText((restaurantRow as RestaurantPublicRow).id, 120);
    if (!restaurantId) {
      return jsonUnavailable(404);
    }

    const { data: menuRows, error: menuError } = await supabase
      .from("restaurant_menus")
      .select(MENU_SELECT)
      .eq("restaurant_id", restaurantId)
      .eq("publication_status", "published")
      .neq("status", "archived")
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("updated_at", { ascending: false, nullsFirst: false })
      .limit(1);

    if (menuError) {
      console.error(
        "[GET /api/public/restaurants/[slug]/menu] menu lookup",
        menuError,
      );
      return jsonUnavailable(500);
    }

    const menuRow = Array.isArray(menuRows) ? menuRows[0] : null;
    if (!menuRow) {
      return jsonUnavailable(404);
    }

    const menu = normalizeRestaurantMenuDbRow(menuRow as RestaurantMenuDbRow);

    if (menu.publicationStatus !== "published" || menu.status === "archived") {
      return jsonUnavailable(404);
    }

    const overrides = await loadPublicMenuItemOverrides({
      db: supabase,
      restaurantId: menu.restaurantId || "",
      menuId: menu.id || "",
    });
    const publicMenu = buildPublicMenu(menu, overrides);

    if (!publicMenu.name || !publicMenu.sections.length) {
      return jsonUnavailable(404);
    }

    return NextResponse.json(
      {
        ok: true,
        menu: publicMenu,
        restaurant: buildPublicRestaurant(restaurantRow as RestaurantPublicRow),
      },
      {
        status: 200,
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    console.error("[GET /api/public/restaurants/[slug]/menu]", error);
    return jsonUnavailable(500);
  }
}
