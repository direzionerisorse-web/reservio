import { NextRequest, NextResponse } from "next/server";

import {
  normalizeRestaurantMenuDbRow,
  restaurantMenuSafeText,
  type RestaurantMenuDraft,
  type RestaurantMenuDbRow,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";
import {
  buildPublicationCheckPatch,
  buildPublishPublicationPatch,
  buildRestaurantMenuPublicationCheck,
  buildRestaurantMenuPublicSlug,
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

function buildFallbackSlug(menu: RestaurantMenuDraft, token: string) {
  const base = buildRestaurantMenuPublicSlug(menu);
  const tokenSuffix = restaurantMenuSafeText(token, 40)
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 6)
    .toLowerCase();

  return tokenSuffix ? `${base}-${tokenSuffix}` : base;
}

async function publishWithRetry(args: {
  restaurantId: string;
  id: string;
  menu: RestaurantMenuDraft;
  check: ReturnType<typeof buildRestaurantMenuPublicationCheck>;
}) {
  const firstToken =
    restaurantMenuSafeText(args.menu.publicToken, 220) ||
    generateRestaurantMenuPublicToken();
  const firstSlug =
    restaurantMenuSafeText(args.menu.publicSlug, 160) ||
    buildRestaurantMenuPublicSlug(args.menu);

  try {
    const updated = await updateRestaurantMenuForAdmin({
      restaurantId: args.restaurantId,
      id: args.id,
      patch: buildPublishPublicationPatch({
        check: args.check,
        publicSlug: firstSlug,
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
  const retrySlug = buildFallbackSlug(args.menu, retryToken);

  try {
    const updated = await updateRestaurantMenuForAdmin({
      restaurantId: args.restaurantId,
      id: args.id,
      patch: buildPublishPublicationPatch({
        check: args.check,
        publicSlug: retrySlug,
        publicToken: retryToken,
      }),
    });

    return {
      row: updated,
      publicToken: retryToken,
    };
  } catch (error) {
    if (isDuplicatePublicReferenceError(error)) {
      throw new RestaurantMenuAdminDbError("Link pubblico non pronto.");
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
          error: "Questa carta è archiviata e non può essere pubblicata.",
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

    const result = await publishWithRetry({
      restaurantId,
      id,
      menu,
      check,
    });
    const updatedMenu = normalizeRestaurantMenuDbRow(
      result.row as RestaurantMenuDbRow,
    );

    return NextResponse.json(
      {
        ok: true,
        message: "Carta pubblicata.",
        menu: updatedMenu,
        publicPath: `/m/${result.publicToken}`,
        warnings: check.warnings,
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return restaurantMenuAdminErrorResponse(error, "Carta non pubblicata.", {
      menu: null,
    });
  }
}
