import { NextRequest, NextResponse } from "next/server";

import {
  assertRestaurantMenuAdminAccess,
  restaurantMenuAdminErrorResponse,
  restaurantMenuAdminSafeText,
} from "@/lib/restaurant-menu/restaurant-menu-admin-access";
import {
  normalizeRestaurantMenuDbRow,
  type RestaurantMenuItem,
  type RestaurantMenuSection,
  type RestaurantMenuDbRow,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";
import {
  RESTAURANT_MENU_ITEM_AVAILABILITY_STATUSES,
  RESTAURANT_MENU_ITEM_KINDS,
  RESTAURANT_MENU_ITEM_STATUSES,
  normalizeRestaurantMenuAllergens,
  normalizeRestaurantMenuArchiveItem,
  type RestaurantMenuArchiveItemDbRow,
} from "@/lib/restaurant-menu/restaurant-menu-items-normalize";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const ITEM_SELECT =
  "id,restaurant_id,name,category,kind,description_customer,description_internal,ingredients,allergens_suggested,allergens_confirmed,allergens_reviewed_at,price_label,price_amount,currency,food_cost_amount,margin_amount,margin_percent,photo_mode,status,availability_status,source_file_id,source_menu_id,source_section_title,created_at,updated_at";
const MENU_SELECT =
  "id,restaurant_id,name,kind,logo_text,logo_image,season,note,sections,source_file_name,source_file_id,status,publication_status,public_slug,public_token,published_at,unpublished_at,last_publication_check_at,publication_warnings,publication_blockers,public_version,source,created_at,updated_at";

const STATUS_SET = new Set<string>(RESTAURANT_MENU_ITEM_STATUSES);
const AVAILABILITY_SET = new Set<string>(RESTAURANT_MENU_ITEM_AVAILABILITY_STATUSES);
const KIND_SET = new Set<string>(RESTAURANT_MENU_ITEM_KINDS);
const PHOTO_MODE_SET = new Set(["none", "real", "enhanced", "illustrative"]);
const ARCHIVE_SYNC_SOURCE = "restaurant_menus.sections";

function readLimit(value: unknown) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 60;
  return Math.min(120, Math.max(1, Math.round(parsed)));
}

function normalizeFilter(value: unknown, allowed: Set<string>) {
  const text = restaurantMenuAdminSafeText(value, 40);
  return allowed.has(text) ? text : "";
}

function normalizeKind(value: unknown) {
  const text = restaurantMenuAdminSafeText(value, 40);
  return KIND_SET.has(text) ? text : "dish";
}

function normalizePhotoMode(value: unknown) {
  const text = restaurantMenuAdminSafeText(value, 40);
  return PHOTO_MODE_SET.has(text) ? text : "none";
}

function normalizeSearchQuery(value: unknown) {
  return restaurantMenuAdminSafeText(value, 120)
    .replace(/[%,()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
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

function normalizeForAllergen(value: unknown) {
  return restaurantMenuAdminSafeText(value, 100)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function allergenMapFromMenuItem(item: RestaurantMenuItem) {
  const out: Record<string, true> = {};
  const source = [...item.allergens, item.note, item.name].map(normalizeForAllergen).join(" ");
  const rules: Array<[string, string[]]> = [
    ["gluten", ["glutine", "farina", "pasta", "pane", "pizza", "sfoglia"]],
    ["crustaceans", ["crostacei", "gamber", "scampi", "aragosta", "astice"]],
    ["eggs", ["uova", "uovo", "maionese"]],
    ["fish", ["pesce", "acciug", "salmone", "tonno", "baccala"]],
    ["peanuts", ["arachidi"]],
    ["soybeans", ["soia"]],
    ["milk", ["latte", "mozzarella", "bufala", "formaggio", "pecorino", "parmigiano", "gorgonzola"]],
    ["nuts", ["frutta a guscio", "noci", "mandorle", "nocciole", "pistacchi"]],
    ["celery", ["sedano"]],
    ["mustard", ["senape"]],
    ["sesame", ["sesamo"]],
    ["sulphites", ["solfiti", "sulphites", "vino"]],
    ["lupin", ["lupini"]],
    ["molluscs", ["molluschi", "cozze", "vongole", "ostriche", "calamari", "polpo"]],
  ];

  for (const [code, hints] of rules) {
    if (hints.some((hint) => source.includes(hint))) {
      out[code] = true;
    }
  }

  return out;
}

function priceAmountFromLabel(value: unknown) {
  const text = restaurantMenuAdminSafeText(value, 80).replace(/\./g, "").replace(",", ".");
  const match = text.match(/\d+(?:\.\d{1,2})?/);
  if (!match) return null;

  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

function archiveSourceItemId(section: RestaurantMenuSection, item: RestaurantMenuItem) {
  return `${section.id || section.title}:${item.id || item.name}`.slice(0, 220);
}

function archiveKindFromMenuItem(
  menu: { kind?: unknown },
  section: RestaurantMenuSection,
) {
  const source = `${menu.kind || ""} ${section.title || ""}`.toLowerCase();
  if (
    source.includes("wine") ||
    source.includes("vini") ||
    source.includes("bollicine") ||
    source.includes("bianchi") ||
    source.includes("rossi") ||
    source.includes("rosati") ||
    source.includes("cantina")
  ) {
    return "wine";
  }
  if (source.includes("cocktail")) return "cocktail";
  if (source.includes("beverage") || source.includes("bevande")) return "drink";
  if (source.includes("dessert") || source.includes("dolci")) return "dessert";
  if (source.includes("servizio") || source.includes("coperto")) return "service";
  if (source.includes("impasti") || source.includes("aggiunte")) return "supplement";
  if (source.includes("informazioni") || source.includes("condizioni")) return "info";
  return "dish";
}

function shouldSkipArchiveSection(section: RestaurantMenuSection) {
  const title = restaurantMenuAdminSafeText(section.title, 140)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  return (
    title.includes("informazioni allergeni") ||
    title.includes("legenda allergeni") ||
    title === "condizioni"
  );
}

function cleanWineArchiveText(value: unknown, max = 260) {
  return restaurantMenuAdminSafeText(value, max)
    .replace(/[€]+/g, "")
    .replace(/^abbinamento:\s*/iu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanWineArchiveDescription(value: unknown, name: string) {
  const nameKey = cleanWineArchiveText(name, 180).toLowerCase();
  return cleanWineArchiveText(value, 800)
    .replace(/\bAbbinamento:\s*/giu, "")
    .split(" · ")
    .map((part) => cleanWineArchiveText(part, 220))
    .filter((part) => part && part.toLowerCase() !== nameKey)
    .join(" · ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function wineArchiveNameBeforeLabels(value: unknown) {
  const raw = restaurantMenuAdminSafeText(value, 320);
  const marker = raw.search(
    /\s[-–—]\s*(?:Cantina|Uvaggio\/zona|Dettagli|Abbinamento):|\b(?:Cantina|Uvaggio\/zona|Dettagli|Abbinamento):|\bAbbinamento\s+Cantina\b/iu,
  );
  if (marker < 0) return "";
  return cleanWineArchiveText(raw.slice(0, marker), 180)
    .replace(/\b(?:ottimo|ottima|perfetto|perfetta|indicato|indicata|ideale)\b.*$/iu, "")
    .replace(/\b(?:docg?\s*(?:superiore|riserva)?|igt|dop)\b\s*$/iu, "")
    .trim();
}

function normalizeWineMenuItemForArchive(item: RestaurantMenuItem) {
  const raw = cleanWineArchiveText(
    [item.name, item.note, item.producer, item.vintage, item.region, ...item.tags]
      .filter(Boolean)
      .join(" "),
    700,
  );
  const explicitProducer = raw.match(/\bCantina:\s*([^;]+)/iu)?.[1] || "";
  const explicitDetails =
    raw.match(/\b(?:Uvaggio\/zona|Dettagli):\s*([^;]+)/iu)?.[1] || "";
  const pairingMatch = raw.match(
    /\b(?:abbinamento:|dall['’]?\s*aperitivo|per\s+i\s+palati|ottimo|ottima|perfetto|perfetta|indicato|indicata|ideale|si\s+abbina|si\s+sposa|da\s+abbinare|in\s+abbinamento|in\s+accompagnamento)\b[\s\S]*$/iu,
  );
  const nameSource = cleanWineArchiveText(
    item.name
      .replace(/\s*[-–—]?\s*\bCantina:\s*[^;]+;?/giu, " ")
      .replace(/\s*;?\s*\b(?:Uvaggio\/zona|Dettagli):\s*[^;]+/giu, " ")
      .replace(/\b(?:abbinamento:|dall['’]?\s*aperitivo|per\s+i\s+palati|ottimo|ottima|perfetto|perfetta|indicato|indicata|ideale|si\s+abbina|si\s+sposa)\b[\s\S]*$/iu, ""),
    260,
  );
  const beforePairing = cleanWineArchiveText(
    pairingMatch?.index != null ? raw.slice(0, pairingMatch.index) : nameSource,
    260,
  )
    .replace(/\s*[-–—]?\s*\bCantina:\s*[^;]+;?/giu, " ")
    .replace(/\s*;?\s*\b(?:Uvaggio\/zona|Dettagli):\s*[^;]+/giu, " ");
  const producerMatch = beforePairing.match(
    /\b(Astoria|Villa Rinaldi|Sella\s*&\s*Mosca|Alois Lageder|Santadi|Argiolas|Cherchi|Mogoro|Pala|Mesa|Planeta|Antinori|Maculan|Jermann|Frescobaldi)\b/iu,
  );
  const explicitName = wineArchiveNameBeforeLabels(item.name);
  const name = cleanWineArchiveText(
    explicitName ||
      (producerMatch?.index != null && producerMatch.index > 0
        ? beforePairing.slice(0, producerMatch.index)
        : nameSource || beforePairing),
    180,
  )
    .replace(/\b(?:ottimo|ottima|perfetto|perfetta|indicato|indicata|ideale)\b.*$/iu, "")
    .replace(/\b(?:docg?\s*(?:superiore|riserva)?|igt|dop)\b\s*$/iu, "")
    .trim();

  return {
    name: name || cleanWineArchiveText(item.name, 180),
    producer: cleanWineArchiveText(item.producer || explicitProducer || producerMatch?.[0] || "", 120),
    vintage: cleanWineArchiveText(item.vintage, 40),
    region: cleanWineArchiveText(item.region, 120),
    description: cleanWineArchiveDescription(explicitDetails || item.note, name),
    pairing: cleanWineArchiveText(pairingMatch?.[0] || item.tags.join(", "), 260),
  };
}

function shouldSkipWineArchiveItem(item: RestaurantMenuItem, normalizedName: string) {
  const name = cleanWineArchiveText(normalizedName || item.name, 180).toLowerCase();
  if (!name) return true;
  if (/^(con|per|dall['’]?|all['’]?|ai|alle|agli)\b/u.test(name)) return true;
  if (name.length < 3) return true;
  return false;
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

export async function POST(req: NextRequest) {
  try {
    const { restaurantId, userId } = await assertRestaurantMenuAdminAccess(req, "write");
    const supabase = supabaseAdmin();

    if (!supabase) {
      return NextResponse.json(
        {
          ok: false,
          error: "Archivio piatti non disponibile.",
          createdItems: 0,
          createdUsages: 0,
          skippedItems: 0,
        },
        { status: 500 },
      );
    }

    const { searchParams } = new URL(req.url);
    const action = restaurantMenuAdminSafeText(searchParams.get("action"), 80);

    if (action === "create") {
      const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return NextResponse.json(
          {
            ok: false,
            error: "Dati voce non validi.",
            item: null,
          },
          { status: 400 },
        );
      }

      const name = restaurantMenuAdminSafeText(body.name, 180);
      if (!name) {
        return NextResponse.json(
          {
            ok: false,
            error: "Inserisci il nome della voce.",
            item: null,
          },
          { status: 400 },
        );
      }

      const priceLabel = restaurantMenuAdminSafeText(body.priceLabel ?? body.price_label, 80);
      const row = {
        restaurant_id: restaurantId,
        name,
        category: restaurantMenuAdminSafeText(body.category, 140),
        kind: normalizeKind(body.kind),
        description_customer: restaurantMenuAdminSafeText(
          body.descriptionCustomer ?? body.description_customer,
          800,
        ),
        description_internal: restaurantMenuAdminSafeText(
          body.descriptionInternal ?? body.description_internal,
          800,
        ),
        ingredients: normalizeStringList(body.ingredients, 80, 120),
        allergens_suggested: normalizeRestaurantMenuAllergens(
          body.allergensSuggested ?? body.allergens_suggested,
        ),
        allergens_confirmed: normalizeRestaurantMenuAllergens(
          body.allergensConfirmed ?? body.allergens_confirmed,
        ),
        price_label: priceLabel,
        price_amount: priceAmountFromLabel(priceLabel),
        currency: "EUR",
        photo_mode: normalizePhotoMode(body.photoMode ?? body.photo_mode),
        status: "to_review",
        availability_status: "available",
        created_by: userId,
        updated_by: userId,
        meta: {
          source: "manual_archive_entry",
        },
      };

      const { data, error } = await supabase
        .from("restaurant_menu_items")
        .insert(row)
        .select(ITEM_SELECT)
        .single();

      if (error || !data) {
        return NextResponse.json(
          {
            ok: false,
            error: "Voce archivio non creata.",
            item: null,
          },
          { status: 500 },
        );
      }

      return NextResponse.json({
        ok: true,
        message: "Voce creata in Archivio piatti.",
        item: normalizeRestaurantMenuArchiveItem(data as RestaurantMenuArchiveItemDbRow),
      });
    }

    if (action !== "sync-from-menus" && action !== "rebuild-from-menus") {
      return NextResponse.json(
        {
          ok: false,
          error: "Azione archivio non riconosciuta.",
          createdItems: 0,
          createdUsages: 0,
          skippedItems: 0,
        },
        { status: 400 },
      );
    }

    const { data: menuRows, error: menusError } = await supabase
      .from("restaurant_menus")
      .select(MENU_SELECT)
      .eq("restaurant_id", restaurantId)
      .neq("status", "archived")
      .order("updated_at", { ascending: false })
      .limit(80);

    if (menusError) {
      return NextResponse.json(
        {
          ok: false,
          error: "Carte non leggibili per aggiornare l'archivio.",
          createdItems: 0,
          createdUsages: 0,
          skippedItems: 0,
        },
        { status: 500 },
      );
    }

    const menus = (menuRows || [])
      .map((row) => normalizeRestaurantMenuDbRow(row as RestaurantMenuDbRow))
      .filter((menu) => menu.sections.length);
    const menuIds = menus.map((menu) => menu.id).filter(Boolean) as string[];
    const rebuild = action === "rebuild-from-menus";
    let existingKeys = new Set<string>();

    if (rebuild) {
      const existingArchiveQuery = supabase
        .from("restaurant_menu_items")
        .select("id")
        .eq("restaurant_id", restaurantId);
      const { data: existingArchiveRows, error: existingArchiveError } = menuIds.length
        ? await existingArchiveQuery.in("source_menu_id", menuIds)
        : { data: [], error: null };

      if (existingArchiveError) {
        console.error("menu-items rebuild existing archive failed", {
          restaurantId,
          code: existingArchiveError.code,
          message: existingArchiveError.message,
        });
        return NextResponse.json(
          {
            ok: false,
            error: "Archivio non ricostruibile in modo sicuro.",
            errorCode: existingArchiveError.code,
            createdItems: 0,
            createdUsages: 0,
            skippedItems: 0,
            archivedItems: 0,
          },
          { status: 500 },
        );
      }

      const existingArchiveIds = (existingArchiveRows || [])
        .map((row: { id?: string }) => row.id)
        .filter(Boolean) as string[];

      if (existingArchiveIds.length) {
        const { error: usageArchiveError } = await supabase
          .from("restaurant_menu_item_usages")
          .update({
            visibility: "archived",
            updated_by: userId,
          })
          .eq("restaurant_id", restaurantId)
          .in("item_id", existingArchiveIds);

        if (usageArchiveError) {
          console.error("menu-items rebuild usage archive failed", {
            restaurantId,
            code: usageArchiveError.code,
            message: usageArchiveError.message,
          });
          return NextResponse.json(
            {
              ok: false,
              error: "Usi archivio non ricostruibili in modo sicuro.",
              errorCode: usageArchiveError.code,
              createdItems: 0,
              createdUsages: 0,
              skippedItems: 0,
              archivedItems: 0,
            },
            { status: 500 },
          );
        }

        const { error: itemArchiveError } = await supabase
          .from("restaurant_menu_items")
          .update({
            status: "archived",
            updated_by: userId,
          })
          .eq("restaurant_id", restaurantId)
          .in("id", existingArchiveIds);

        if (itemArchiveError) {
          console.error("menu-items rebuild item archive failed", {
            restaurantId,
            code: itemArchiveError.code,
            message: itemArchiveError.message,
          });
          return NextResponse.json(
            {
              ok: false,
              error: "Archivio non ricostruibile in modo sicuro.",
              errorCode: itemArchiveError.code,
              createdItems: 0,
              createdUsages: 0,
              skippedItems: 0,
              archivedItems: 0,
            },
            { status: 500 },
          );
        }
      }
    } else if (menuIds.length) {
      const { data: existingRows } = await supabase
        .from("restaurant_menu_items")
        .select("source_menu_id,source_item_id")
        .eq("restaurant_id", restaurantId)
        .neq("status", "archived")
        .in("source_menu_id", menuIds);

      existingKeys = new Set(
        (existingRows || []).map((row: { source_menu_id?: string; source_item_id?: string }) =>
          `${row.source_menu_id || ""}:${row.source_item_id || ""}`,
        ),
      );
    }

    const itemRows: Array<Record<string, unknown>> = [];
    const itemSourceMeta: Array<{
      sourceKey: string;
      menuId: string;
      sectionId: string;
      sectionTitle: string;
      position: number;
      snapshot: Record<string, unknown>;
    }> = [];
    let skippedItems = 0;

    for (const menu of menus) {
      if (!menu.id) continue;

      for (const section of menu.sections) {
        if (shouldSkipArchiveSection(section)) continue;

        for (const [position, item] of section.items.entries()) {
          const name = restaurantMenuAdminSafeText(item.name, 180);
          if (!name) continue;

          const sourceItemId = archiveSourceItemId(section, item);
          const sourceKey = `${menu.id}:${sourceItemId}`;
          if (existingKeys.has(sourceKey)) {
            skippedItems += 1;
            continue;
          }

          const priceLabel = restaurantMenuAdminSafeText(item.price, 80);
          const allergensSuggested = allergenMapFromMenuItem(item);
          const archiveKind = archiveKindFromMenuItem(menu, section);
          const wineArchive =
            archiveKind === "wine" ? normalizeWineMenuItemForArchive(item) : null;
          const archiveName = wineArchive?.name || name;
          const archiveDescription =
            wineArchive?.description || restaurantMenuAdminSafeText(item.note, 800);
          const archiveInternal = wineArchive
            ? [wineArchive.producer, wineArchive.vintage, wineArchive.region, wineArchive.pairing]
                .filter(Boolean)
                .join(" · ")
            : "";

          if (wineArchive && shouldSkipWineArchiveItem(item, archiveName)) {
            skippedItems += 1;
            continue;
          }

          itemRows.push({
            restaurant_id: restaurantId,
            name: archiveName,
            category: restaurantMenuAdminSafeText(section.title, 140),
            kind: archiveKind,
            description_customer: archiveDescription,
            description_internal: restaurantMenuAdminSafeText(
              archiveInternal || [item.producer, item.vintage, item.region].filter(Boolean).join(" · "),
              800,
            ),
            ingredients: archiveDescription
              ? archiveDescription
                  .split(",")
                  .map((part) => restaurantMenuAdminSafeText(part, 120))
                  .filter(Boolean)
                  .slice(0, 40)
              : [],
            allergens_suggested: allergensSuggested,
            allergens_confirmed: {},
            price_label: priceLabel,
            price_amount: priceAmountFromLabel(priceLabel),
            currency: "EUR",
            photo_mode: item.image ? "real" : "none",
            status: "to_review",
            availability_status: "available",
            source_file_id: menu.sourceFileId,
            source_menu_id: menu.id,
            source_section_title: restaurantMenuAdminSafeText(section.title, 140),
            source_item_id: sourceItemId,
            created_by: userId,
            updated_by: userId,
            meta: {
              source: ARCHIVE_SYNC_SOURCE,
              source_menu_name: menu.name,
            },
          });
          itemSourceMeta.push({
            sourceKey,
            menuId: menu.id,
            sectionId: section.id,
            sectionTitle: section.title,
            position,
            snapshot: {
              name: archiveName,
              price: priceLabel,
              note: archiveDescription,
              producer: item.producer,
              vintage: item.vintage,
              region: item.region,
              tags: item.tags,
              allergens_suggested: allergensSuggested,
            },
          });
        }
      }
    }

    if (!itemRows.length) {
      return NextResponse.json({
        ok: true,
        message: rebuild
          ? "Archivio ricostruito: nessuna voce trovata nelle carte salvate."
          : "Archivio già aggiornato dalle carte salvate.",
        createdItems: 0,
        createdUsages: 0,
        skippedItems,
      });
    }

    const { data: insertedItems, error: insertError } = await supabase
      .from("restaurant_menu_items")
      .insert(itemRows)
      .select("id,source_menu_id,source_item_id");

    if (insertError || !insertedItems) {
      return NextResponse.json(
        {
          ok: false,
          error: "Non sono riuscito ad aggiornare l'archivio piatti.",
          createdItems: 0,
          createdUsages: 0,
          skippedItems,
        },
        { status: 500 },
      );
    }

    const insertedBySource = new Map(
      insertedItems.map((item: { id: string; source_menu_id?: string; source_item_id?: string }) => [
        `${item.source_menu_id || ""}:${item.source_item_id || ""}`,
        item.id,
      ]),
    );
    const usageRows = itemSourceMeta
      .map((meta) => {
        const itemId = insertedBySource.get(meta.sourceKey);
        if (!itemId) return null;

        return {
          restaurant_id: restaurantId,
          item_id: itemId,
          target_type: "restaurant_menu",
          target_id: meta.menuId,
          restaurant_menu_id: meta.menuId,
          section_id: meta.sectionId,
          section_title: meta.sectionTitle,
          position: meta.position,
          visibility: "draft",
          snapshot: meta.snapshot,
          created_by: userId,
          updated_by: userId,
          meta: {
            source: "sync-from-menus",
          },
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    let createdUsages = 0;
    if (usageRows.length) {
      const { data: insertedUsages } = await supabase
        .from("restaurant_menu_item_usages")
        .insert(usageRows)
        .select("id");
      createdUsages = insertedUsages?.length || 0;
    }

    return NextResponse.json({
      ok: true,
      message: rebuild
        ? "Archivio ricostruito dalle carte salvate."
        : "Archivio aggiornato dalle carte salvate.",
      createdItems: insertedItems.length,
      createdUsages,
      skippedItems,
    });
  } catch (error) {
    return restaurantMenuAdminErrorResponse(error, "Archivio piatti non aggiornato.", {
      createdItems: 0,
      createdUsages: 0,
      skippedItems: 0,
    });
  }
}
