import { NextRequest, NextResponse } from "next/server";

import {
  normalizeRestaurantMenuDbRow,
  type RestaurantMenuDbRow,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";
import {
  buildPublicationCheckPatch,
  buildRestaurantMenuPublicationCheck,
} from "@/lib/restaurant-menu/restaurant-menu-publication";
import {
  assertRestaurantMenuAdminAccess,
  getRestaurantMenuRouteId,
  readRestaurantMenuForAdmin,
  restaurantMenuAdminErrorResponse,
  type RestaurantMenuRouteContext,
  updateRestaurantMenuForAdmin,
} from "@/lib/restaurant-menu/restaurant-menu-admin-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(req: NextRequest, context: RestaurantMenuRouteContext) {
  try {
    const { restaurantId } = await assertRestaurantMenuAdminAccess(req, "write");
    const id = await getRestaurantMenuRouteId(context);

    if (!id) {
      return NextResponse.json(
        {
          ok: false,
          error: "Carta non selezionata.",
          menu: null,
          canPublish: false,
          blockers: ["Carta non selezionata."],
          warnings: [],
        },
        { status: 400 },
      );
    }

    const existing = await readRestaurantMenuForAdmin({ restaurantId, id });

    if (!existing) {
      return NextResponse.json(
        {
          ok: false,
          error: "Carta non trovata.",
          menu: null,
          canPublish: false,
          blockers: ["Carta non trovata."],
          warnings: [],
        },
        { status: 404 },
      );
    }

    const menu = normalizeRestaurantMenuDbRow(existing);
    const check = buildRestaurantMenuPublicationCheck(menu);
    const updated = await updateRestaurantMenuForAdmin({
      restaurantId,
      id,
      patch: buildPublicationCheckPatch(check),
    });
    const updatedMenu = normalizeRestaurantMenuDbRow(
      updated as RestaurantMenuDbRow,
    );

    return NextResponse.json(
      {
        ok: true,
        menu: updatedMenu,
        canPublish: check.canPublish,
        blockers: check.blockers,
        warnings: check.warnings,
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return restaurantMenuAdminErrorResponse(error, "Controllo carta non riuscito.", {
      menu: null,
      canPublish: false,
      blockers: ["Controllo carta non riuscito."],
      warnings: [],
    });
  }
}
