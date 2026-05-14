import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

import { inferReorderCandidatesFromMenu } from "@/lib/reorders/menu-reorder-candidates";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type MenuKind =
  | "food"
  | "tasting"
  | "daily"
  | "wine"
  | "cocktail"
  | "beverage"
  | "dessert"
  | "price_list"
  | "custom";

type RestaurantMenuRow = {
  id: string;
  restaurant_id: string;
  name: string | null;
  kind: string | null;
  logo_text: string | null;
  logo_image: string | null;
  season: string | null;
  note: string | null;
  sections: unknown;
  source_file_name: string | null;
  source_file_id: string | null;
  status: string | null;
  source: string | null;
  created_at: string | null;
  updated_at: string | null;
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

const MENU_KINDS = new Set<MenuKind>([
  "food",
  "tasting",
  "daily",
  "wine",
  "cocktail",
  "beverage",
  "dessert",
  "price_list",
  "custom",
]);

function safeText(value: unknown, max = 500) {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .trim()
    .slice(0, Math.max(0, max));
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

function normalizeKind(value: unknown): MenuKind {
  const raw = safeText(value, 40) as MenuKind;
  return MENU_KINDS.has(raw) ? raw : "food";
}

function normalizeSections(value: unknown) {
  return Array.isArray(value) ? value.slice(0, 80) : [];
}

function normalizeMenu(row: RestaurantMenuRow) {
  return {
    id: safeText(row.id, 120),
    restaurantId: safeText(row.restaurant_id, 120),
    name: safeText(row.name, 160),
    kind: normalizeKind(row.kind),
    logoText: safeText(row.logo_text, 160),
    logoImage: safeText(row.logo_image, 500_000),
    season: safeText(row.season, 120),
    note: safeText(row.note, 800),
    sections: normalizeSections(row.sections),
    sourceFileName: safeText(row.source_file_name, 180),
    sourceFileId: safeText(row.source_file_id, 120) || null,
    status: row.status === "published" || row.status === "archived" ? row.status : "draft",
    source: safeText(row.source, 80) || "admin",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    savedAt: row.updated_at,
  };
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
    throw new Error(error.message || "Carta salvata, ma file non collegato.");
  }

  return data;
}

async function syncReorderItemCandidates(args: {
  restaurantId: string;
  menuId: string;
  userId: string;
  payload: Awaited<ReturnType<typeof buildPayload>>;
}) {
  const supabase = supabaseAdmin();
  if (!supabase) return { count: 0 };

  const candidates = inferReorderCandidatesFromMenu({
    kind: args.payload.kind,
    sections: args.payload.sections,
  });

  const { error: deleteError } = await supabase
    .from("restaurant_reorder_item_candidates")
    .delete()
    .eq("restaurant_id", args.restaurantId)
    .eq("restaurant_menu_id", args.menuId);

  if (deleteError) return { count: 0 };
  if (!candidates.length) return { count: 0 };

  const rows = candidates.map((candidate) => ({
    restaurant_id: args.restaurantId,
    restaurant_menu_id: args.menuId,
    source_file_id: args.payload.source_file_id,
    source_file_name: args.payload.source_file_name,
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
      menu_kind: args.payload.kind,
    },
  }));

  const { error: insertError } = await supabase
    .from("restaurant_reorder_item_candidates")
    .insert(rows);

  if (insertError) return { count: 0 };

  return { count: rows.length };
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

async function buildPayload(args: {
  restaurantId: string;
  userId: string;
  body: Record<string, unknown>;
}) {
  const name = safeText(args.body.name, 160);

  if (!name) {
    throw new Error("Inserisci il nome della carta.");
  }

  const sections = normalizeSections(args.body.sections);

  if (!sections.length) {
    throw new Error("Aggiungi almeno una sezione.");
  }

  const sourceFileId = await assertSourceFileBelongsToRestaurant({
    restaurantId: args.restaurantId,
    sourceFileId: safeText(args.body.sourceFileId ?? args.body.source_file_id, 120),
  });

  const status = safeText(args.body.status, 40);

  return {
    restaurant_id: args.restaurantId,
    name,
    kind: normalizeKind(args.body.kind),
    logo_text: safeText(args.body.logoText ?? args.body.logo_text, 160),
    logo_image: safeText(args.body.logoImage ?? args.body.logo_image, 500_000),
    season: safeText(args.body.season, 120),
    note: safeText(args.body.note, 800),
    sections,
    source_file_name: safeText(args.body.sourceFileName ?? args.body.source_file_name, 180),
    source_file_id: sourceFileId,
    status: status === "published" || status === "archived" ? status : "draft",
    source: safeText(args.body.source, 80) || "admin",
    created_by: args.userId,
  };
}

export async function GET(req: NextRequest) {
  try {
    const { restaurantId } = await assertMenuAccess(req, "read");
    const supabase = supabaseAdmin();

    if (!supabase) {
      return NextResponse.json(
        {
          ok: false,
          error: "Archivio menu non disponibile.",
          menus: [],
        },
        { status: 500 },
      );
    }

    const { data, error } = await supabase
      .from("restaurant_menus")
      .select(
        "id,restaurant_id,name,kind,logo_text,logo_image,season,note,sections,source_file_name,source_file_id,status,source,created_at,updated_at",
      )
      .eq("restaurant_id", restaurantId)
      .neq("status", "archived")
      .order("updated_at", { ascending: false })
      .limit(40);

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message || "Carte non leggibili.",
          menus: [],
        },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        menus: (data || []).map((row) => normalizeMenu(row as RestaurantMenuRow)),
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return menuErrorResponse(error, "Carte non disponibili.", {
      menus: [],
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { restaurantId, userId } = await assertMenuAccess(req, "write");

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

    const payload = await buildPayload({
      restaurantId,
      userId,
      body,
    });

    const supabase = supabaseAdmin();

    if (!supabase) {
      return NextResponse.json(
        {
          ok: false,
          error: "Archivio menu non disponibile.",
          menu: null,
        },
        { status: 500 },
      );
    }

    const menuId = safeText(body.id, 120);
    const updatePayload: Record<string, unknown> = { ...payload };
    delete updatePayload.created_by;

    const query = menuId
      ? supabase
          .from("restaurant_menus")
          .update(updatePayload)
          .eq("id", menuId)
          .eq("restaurant_id", restaurantId)
      : supabase.from("restaurant_menus").insert(payload);

    const { data, error } = await query
      .select(
        "id,restaurant_id,name,kind,logo_text,logo_image,season,note,sections,source_file_name,source_file_id,status,source,created_at,updated_at",
      )
      .single();

    if (error || !data) {
      return NextResponse.json(
        {
          ok: false,
          error: error?.message || "Carta non salvata.",
          menu: null,
        },
        { status: 500 },
      );
    }

    const menu = normalizeMenu(data as RestaurantMenuRow);
    const attachedFile = await attachSourceFile({
      restaurantId,
      menuId: menu.id,
      sourceFileId: menu.sourceFileId,
    });
    const reorderCandidates = await syncReorderItemCandidates({
      restaurantId,
      menuId: menu.id,
      userId,
      payload,
    });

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
    return menuErrorResponse(error, "Carta non salvata.", {
      menu: null,
    });
  }
}
