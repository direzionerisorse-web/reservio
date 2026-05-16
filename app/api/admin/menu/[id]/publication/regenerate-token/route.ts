import { NextRequest, NextResponse } from "next/server";

import {
  normalizeRestaurantMenuDbRow,
  type RestaurantMenuDraft,
  type RestaurantMenuDbRow,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";
import {
  buildRegenerateTokenPatch,
  generateRestaurantMenuPublicToken,
} from "@/lib/restaurant-menu/restaurant-menu-publication";
import {
  assertRestaurantMenuAdminAccess,
  getRestaurantMenuRouteId,
  readRestaurantMenuForAdmin,
  RestaurantMenuAdminDbError,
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

function isDuplicatePublicReferenceError(error: unknown) {
  return (
    error instanceof RestaurantMenuAdminDbError &&
    error.code === "duplicate_public_reference"
  );
}

async function regenerateTokenWithRetry(args: {
  restaurantId: string;
  id: string;
  currentVersion: number;
}) {
  const firstToken = generateRestaurantMenuPublicToken();

  try {
    const updated = await updateRestaurantMenuForAdmin({
      restaurantId: args.restaurantId,
      id: args.id,
      patch: buildRegenerateTokenPatch({
        currentVersion: args.currentVersion,
        publicToken: firstToken,
      }),
    });

    return {
      row: updated,
      publicToken: firstToken,
    };
  } catch (error) {
    if (!isDuplicatePublicReferenceError(error)) {
      throw error;
    }
  }

  const retryToken = generateRestaurantMenuPublicToken();

  try {
    const updated = await updateRestaurantMenuForAdmin({
      restaurantId: args.restaurantId,
      id: args.id,
      patch: buildRegenerateTokenPatch({
        currentVersion: args.currentVersion,
        publicToken: retryToken,
      }),
    });

    return {
      row: updated,
      publicToken: retryToken,
    };
  } catch (error) {
    if (isDuplicatePublicReferenceError(error)) {
      throw new RestaurantMenuAdminDbError("Link pubblico non rigenerato.");
    }

    throw error;
  }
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
          error: "Questa carta è archiviata e non può ricevere un nuovo link.",
          menu,
        },
        { status: 400 },
      );
    }

    const result = await regenerateTokenWithRetry({
      restaurantId,
      id,
      currentVersion: menu.publicVersion,
    });
    const updatedMenu = normalizeRestaurantMenuDbRow(
      result.row as RestaurantMenuDbRow,
    );

    return NextResponse.json(
      {
        ok: true,
        message: "Link pubblico rigenerato.",
        menu: updatedMenu,
        publicPath: `/m/${result.publicToken}`,
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return restaurantMenuAdminErrorResponse(error, "Link pubblico non rigenerato.", {
      menu: null,
    });
  }
}
