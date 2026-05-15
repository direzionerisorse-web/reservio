import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

import {
  normalizeRestaurantMenuDbRow,
  normalizeRestaurantMenuKind,
  normalizeRestaurantMenuSections,
  normalizeRestaurantMenuStatus,
  restaurantMenuSafeText,
  type RestaurantMenuDbRow,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";
import { inferReorderCandidatesFromMenu } from "@/lib/reorders/menu-reorder-candidates";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type RouteContext = {
  params: Promise<{
    id?: string;
  }>;
};

type MenuAccessMode = "read" | "write";

type MenuAccess = {
  restaurantId: string;
  userId: string;
  role: string;
};

class MenuAccessError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "MenuAccessError";
    this.status = status;
  }
}

const MENU_SELECT =
  "id,restaurant_id,name,kind,logo_text,logo_image,season,note,sections,source_file_name,source_file_id,status,publication_status,public_slug,public_token,published_at,unpublished_at,last_publication_check_at,publication_warnings,publication_blockers,public_version,source,created_at,updated_at";

function safeText(value: unknown, max = 500) {
  return restaurantMenuSafeText(value, max);
}

function readRestaurantId(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  return safeText(
    searchParams.get("restaurantId") ||
      searchParams.get("restaurant_id") ||
      req.headers.get("x-restaurant-id") ||
      req.headers.get("x-tenant-id") ||
      "",
    120,
  );
}

async function resolveRestaurantId(req: NextRequest) {
  const fromRequest = readRestaurantId(req);
  if (fromRequest) return fromRequest;

  const cookieStore = await cookies();

  return safeText(
    cookieStore.get("restaurant_id")?.value ||
      cookieStore.get("wepax_restaurant_id")?.value ||
      "",
    120,
  );
}

function createSupabaseServer() {
  const cookieStorePromise = cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
    {
      cookies: {
        get: async (name: string) => {
          const cookieStore = await cookieStorePromise;
          return cookieStore.get(name)?.value;
        },
        set: async (name: string, value: string, options: CookieOptions) => {
          const cookieStore = await cookieStorePromise;

          try {
            cookieStore.set({ name, value, ...options });
          } catch {
            // Route handler safe no-op.
          }
        },
        remove: async (name: string, options: CookieOptions) => {
          const cookieStore = await cookieStorePromise;

          try {
            cookieStore.set({ name, value: "", ...options, maxAge: 0 });
          } catch {
            // Route handler safe no-op.
          }
        },
      },
    },
  );
}

function canManageMenus(role: string) {
  return role === "owner" || role === "admin" || role === "manager";
}

async function assertMenuAccess(req: NextRequest, mode: MenuAccessMode): Promise<MenuAccess> {
  const restaurantId = await resolveRestaurantId(req);

  if (!restaurantId) {
    throw new MenuAccessError(400, "Ristorante non selezionato.");
  }

  const supabase = createSupabaseServer();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user?.id) {
    throw new MenuAccessError(401, "Sessione non valida.");
  }

  const { data, error } = await supabase
    .from("restaurant_members")
    .select("id,role,auth_user_id,user_id")
    .eq("restaurant_id", restaurantId)
    .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
    .maybeSingle();

  if (error || !data) {
    throw new MenuAccessError(403, "Non hai accesso a questo ristorante.");
  }

  const role = safeText(data.role, 40);

  if (mode === "write" && !canManageMenus(role)) {
    throw new MenuAccessError(403, "Non puoi modificare le carte del locale.");
  }

  return {
    restaurantId,
    userId: user.id,
    role,
  };
}

function menuErrorResponse(
  error: unknown,
  fallback: string,
  extra: Record<string, unknown> = {},
) {
  const isAccessError = error instanceof MenuAccessError;
  const message = error instanceof Error ? error.message : fallback;

  return NextResponse.json(
    {
      ok: false,
      error: message,
      ...extra,
    },
    { status: isAccessError ? error.status : 500 },
  );
}

async function getRouteParams(context: RouteContext) {
  const params = await context.params;

  return {
    id: safeText(params?.id, 120),
  };
}

async function readMenu(args: { restaurantId: string; id: string }) {
  const supabase = supabaseAdmin();
  if (!supabase) throw new Error("Archivio menu non disponibile.");

  const { data, error } = await supabase
    .from("restaurant_menus")
    .select(MENU_SELECT)
    .eq("id", args.id)
    .eq("restaurant_id", args.restaurantId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || "Carta non leggibile.");
  }

  return data ? (data as RestaurantMenuDbRow) : null;
}

async function assertSourceFileBelongsToRestaurant(args: {
  restaurantId: string;
  sourceFileId: string;
}) {
  const sourceFileId = safeText(args.sourceFileId, 120);
  if (!sourceFileId) return null;

  const supabase = supabaseAdmin();
  if (!supabase) throw new Error("Archivio menu non disponibile.");

  const { data, error } = await supabase
    .from("restaurant_files")
    .select("id,restaurant_id,status")
    .eq("id", sourceFileId)
    .eq("restaurant_id", args.restaurantId)
    .neq("status", "deleted")
    .maybeSingle();

  if (error || !data) {
    throw new Error("File sorgente non valido per questo ristorante.");
  }

  return sourceFileId;
}

async function attachSourceFile(args: {
  restaurantId: string;
  menuId: string;
  sourceFileId: string | null;
}) {
  if (!args.sourceFileId) return null;

  const supabase = supabaseAdmin();
  if (!supabase) throw new Error("Archivio menu non disponibile.");

  const { data, error } = await supabase.rpc("restaurant_file_mark_attached", {
    p_file_id: args.sourceFileId,
    p_restaurant_id: args.restaurantId,
    p_linked_type: "restaurant_menu",
    p_linked_id: args.menuId,
  });

  if (error) {
    throw new Error(error.message || "Carta aggiornata, ma file non collegato.");
  }

  return data;
}

async function syncReorderItemCandidates(args: {
  restaurantId: string;
  menuId: string;
  userId: string;
  kind: unknown;
  sections: unknown;
  sourceFileId: string | null;
  sourceFileName: string;
}) {
  const supabase = supabaseAdmin();
  if (!supabase) return { count: 0 };

  const { error: deleteError } = await supabase
    .from("restaurant_reorder_item_candidates")
    .delete()
    .eq("restaurant_id", args.restaurantId)
    .eq("restaurant_menu_id", args.menuId);

  if (deleteError) return { count: 0 };

  const candidates = inferReorderCandidatesFromMenu({
    kind: args.kind,
    sections: args.sections,
  });

  if (!candidates.length) return { count: 0 };

  const rows = candidates.map((candidate) => ({
    restaurant_id: args.restaurantId,
    restaurant_menu_id: args.menuId,
    source_file_id: args.sourceFileId,
    source_file_name: args.sourceFileName,
    department_key: candidate.departmentKey,
    department_label: candidate.departmentLabel,
    item_label: candidate.itemLabel,
    item_source: candidate.itemSource,
    confidence: candidate.confidence,
    reason: candidate.reason,
    status: "candidate",
    created_by: args.userId,
    meta: {
      source: "restaurant_menu",
      menu_kind: normalizeRestaurantMenuKind(args.kind),
    },
  }));

  const { error: insertError } = await supabase
    .from("restaurant_reorder_item_candidates")
    .insert(rows);

  if (insertError) return { count: 0 };

  return { count: rows.length };
}

async function clearReorderItemCandidates(args: { restaurantId: string; menuId: string }) {
  const supabase = supabaseAdmin();
  if (!supabase) return;

  await supabase
    .from("restaurant_reorder_item_candidates")
    .delete()
    .eq("restaurant_id", args.restaurantId)
    .eq("restaurant_menu_id", args.menuId);
}

function buildPatch(args: {
  body: Record<string, unknown>;
  existing: RestaurantMenuDbRow;
  sourceFileId: string | null | undefined;
}) {
  const patch: Record<string, unknown> = {};

  if ("name" in args.body) {
    const name = safeText(args.body.name, 160);
    if (!name) throw new Error("Inserisci il nome della carta.");
    patch.name = name;
  }

  if ("kind" in args.body) {
    patch.kind = normalizeRestaurantMenuKind(args.body.kind);
  }

  if ("logoText" in args.body || "logo_text" in args.body) {
    patch.logo_text = safeText(args.body.logoText ?? args.body.logo_text, 160);
  }

  if ("logoImage" in args.body || "logo_image" in args.body) {
    patch.logo_image = safeText(args.body.logoImage ?? args.body.logo_image, 500_000);
  }

  if ("season" in args.body) {
    patch.season = safeText(args.body.season, 120);
  }

  if ("note" in args.body || "notes" in args.body) {
    patch.note = safeText(args.body.note ?? args.body.notes, 800);
  }

  if ("sections" in args.body) {
    const sections = normalizeRestaurantMenuSections(args.body.sections);
    if (!sections.length) throw new Error("Aggiungi almeno una sezione.");
    patch.sections = sections;
  }

  if ("sourceFileName" in args.body || "source_file_name" in args.body) {
    patch.source_file_name = safeText(
      args.body.sourceFileName ?? args.body.source_file_name,
      180,
    );
  }

  if (args.sourceFileId !== undefined) {
    patch.source_file_id = args.sourceFileId;
  }

  if ("source" in args.body) {
    patch.source = safeText(args.body.source, 80) || "admin";
  }

  if ("status" in args.body) {
    patch.status = normalizeRestaurantMenuStatus(args.body.status);
    if (patch.status === "archived") {
      patch.publication_status = "archived";
    }
  }

  const nextStatus = String(patch.status ?? args.existing.status ?? "draft");
  if (nextStatus === "published") {
    const nextName = safeText(patch.name ?? args.existing.name, 160);
    const nextSections =
      "sections" in patch
        ? normalizeRestaurantMenuSections(patch.sections)
        : normalizeRestaurantMenuSections(args.existing.sections);

    if (!nextName || !nextSections.length) {
      throw new Error("Completa nome e sezioni prima di pubblicare.");
    }
  }

  return patch;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { restaurantId } = await assertMenuAccess(req, "read");
    const { id } = await getRouteParams(context);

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

    const row = await readMenu({ restaurantId, id });

    if (!row) {
      return NextResponse.json(
        {
          ok: false,
          error: "Carta non trovata.",
          menu: null,
        },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        menu: normalizeRestaurantMenuDbRow(row),
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return menuErrorResponse(error, "Carta non disponibile.", {
      menu: null,
    });
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const { restaurantId, userId } = await assertMenuAccess(req, "write");
    const { id } = await getRouteParams(context);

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

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Dati carta non validi.",
          menu: null,
        },
        { status: 400 },
      );
    }

    const existing = await readMenu({ restaurantId, id });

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

    const sourceFileId =
      "sourceFileId" in body || "source_file_id" in body
        ? await assertSourceFileBelongsToRestaurant({
            restaurantId,
            sourceFileId: safeText(body.sourceFileId ?? body.source_file_id, 120),
          })
        : undefined;
    const patch = buildPatch({ body, existing, sourceFileId });

    if (!Object.keys(patch).length) {
      return NextResponse.json({
        ok: true,
        menu: normalizeRestaurantMenuDbRow(existing),
        reorderCandidates: { count: 0 },
      });
    }

    const supabase = supabaseAdmin();
    if (!supabase) throw new Error("Archivio menu non disponibile.");

    const { data, error } = await supabase
      .from("restaurant_menus")
      .update(patch)
      .eq("id", id)
      .eq("restaurant_id", restaurantId)
      .select(MENU_SELECT)
      .single();

    if (error || !data) {
      return NextResponse.json(
        {
          ok: false,
          error: error?.message || "Carta non aggiornata.",
          menu: null,
        },
        { status: 500 },
      );
    }

    const menu = normalizeRestaurantMenuDbRow(data as RestaurantMenuDbRow);
    if (!menu.id) {
      throw new Error("Carta aggiornata, ma riferimento non leggibile.");
    }

    const attachedFile =
      sourceFileId !== undefined
        ? await attachSourceFile({
            restaurantId,
            menuId: menu.id,
            sourceFileId: menu.sourceFileId,
          })
        : null;
    let reorderCandidates = { count: 0 };

    if (menu.status === "archived") {
      await clearReorderItemCandidates({ restaurantId, menuId: menu.id });
    } else {
      reorderCandidates = await syncReorderItemCandidates({
        restaurantId,
        menuId: menu.id,
        userId,
        kind: menu.kind,
        sections: menu.sections,
        sourceFileId: menu.sourceFileId,
        sourceFileName: menu.sourceFileName,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        menu,
        attachedFile,
        reorderCandidates,
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return menuErrorResponse(error, "Carta non aggiornata.", {
      menu: null,
    });
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const { restaurantId } = await assertMenuAccess(req, "write");
    const { id } = await getRouteParams(context);

    if (!id) {
      return NextResponse.json(
        {
          ok: false,
          error: "Carta non selezionata.",
        },
        { status: 400 },
      );
    }

    const existing = await readMenu({ restaurantId, id });

    if (!existing) {
      return NextResponse.json(
        {
          ok: false,
          error: "Carta non trovata.",
        },
        { status: 404 },
      );
    }

    const supabase = supabaseAdmin();
    if (!supabase) throw new Error("Archivio menu non disponibile.");

    const { data, error } = await supabase
      .from("restaurant_menus")
      .update({ status: "archived", publication_status: "archived" })
      .eq("id", id)
      .eq("restaurant_id", restaurantId)
      .select(MENU_SELECT)
      .single();

    if (error || !data) {
      return NextResponse.json(
        {
          ok: false,
          error: error?.message || "Carta non archiviata.",
        },
        { status: 500 },
      );
    }

    await clearReorderItemCandidates({ restaurantId, menuId: id });

    return NextResponse.json(
      {
        ok: true,
        menu: normalizeRestaurantMenuDbRow(data as RestaurantMenuDbRow),
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return menuErrorResponse(error, "Carta non archiviata.");
  }
}
