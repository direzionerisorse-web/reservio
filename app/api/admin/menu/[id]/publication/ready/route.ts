import { NextRequest, NextResponse } from "next/server";

import {
  normalizeRestaurantMenuDbRow,
  type RestaurantMenuDraft,
  type RestaurantMenuDbRow,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";
import {
  buildPublicationCheckPatch,
  buildReadyPublicationPatch,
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

function isArchivedMenu(menu: RestaurantMenuDraft) {
  return menu.status === "archived" || menu.publicationStatus === "archived";
}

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
        },
        { status: 404 },
      );
    }

    const menu = normalizeRestaurantMenuDbRow(existing);

    if (isArchivedMenu(menu)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Questa carta è archiviata e non può essere preparata alla pubblicazione.",
          menu,
        },
        { status: 400 },
      );
    }

    const check = buildRestaurantMenuPublicationCheck(menu);

    if (!check.canPublish) {
      const updated = await updateRestaurantMenuForAdmin({
        restaurantId,
        id,
        patch: buildPublicationCheckPatch(check),
      });

      return NextResponse.json(
        {
          ok: false,
          error: "Completa almeno una sezione e una voce prima di pubblicare.",
          menu: normalizeRestaurantMenuDbRow(updated as RestaurantMenuDbRow),
          canPublish: false,
          blockers: check.blockers,
          warnings: check.warnings,
        },
        { status: 400 },
      );
    }

    const updated = await updateRestaurantMenuForAdmin({
      restaurantId,
      id,
      patch: buildReadyPublicationPatch(check),
    });
    const updatedMenu = normalizeRestaurantMenuDbRow(
      updated as RestaurantMenuDbRow,
    );

    return NextResponse.json(
      {
        ok: true,
        message: "Carta pronta da pubblicare.",
        menu: updatedMenu,
        canPublish: true,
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
    return restaurantMenuAdminErrorResponse(error, "Carta non preparata.", {
      menu: null,
    });
  }
}
