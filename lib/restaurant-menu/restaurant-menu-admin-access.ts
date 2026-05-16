import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

import {
  restaurantMenuSafeText,
  type RestaurantMenuDbRow,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";
import type { RestaurantMenuPublicationPatch } from "@/lib/restaurant-menu/restaurant-menu-publication";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const RESTAURANT_MENU_ADMIN_SELECT =
  "id,restaurant_id,name,kind,logo_text,logo_image,season,note,sections,source_file_name,source_file_id,status,publication_status,public_slug,public_token,published_at,unpublished_at,last_publication_check_at,publication_warnings,publication_blockers,public_version,source,created_at,updated_at";

export type RestaurantMenuRouteContext = {
  params: Promise<{
    id?: string;
  }>;
};

type MenuAccessMode = "read" | "write";

export type RestaurantMenuAdminAccess = {
  restaurantId: string;
  userId: string;
  role: string;
};

export class RestaurantMenuAdminAccessError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "RestaurantMenuAdminAccessError";
    this.status = status;
  }
}

export class RestaurantMenuAdminDbError extends Error {
  readonly code: string;

  constructor(message: string, code = "menu_db_error") {
    super(message);
    this.name = "RestaurantMenuAdminDbError";
    this.code = code;
  }
}

export function restaurantMenuAdminSafeText(value: unknown, max = 500) {
  return restaurantMenuSafeText(value, max);
}

function isDuplicateMenuReferenceError(error: { message?: string; code?: string }) {
  const message = restaurantMenuAdminSafeText(error.message, 500).toLowerCase();
  const code = restaurantMenuAdminSafeText(error.code, 80);

  return (
    code === "23505" ||
    message.includes("restaurant_menus_public_token_uniq") ||
    message.includes("restaurant_menus_restaurant_public_slug_uniq") ||
    message.includes("duplicate key")
  );
}

function readRestaurantId(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  return restaurantMenuAdminSafeText(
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

  return restaurantMenuAdminSafeText(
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

export async function assertRestaurantMenuAdminAccess(
  req: NextRequest,
  mode: MenuAccessMode,
): Promise<RestaurantMenuAdminAccess> {
  const restaurantId = await resolveRestaurantId(req);

  if (!restaurantId) {
    throw new RestaurantMenuAdminAccessError(400, "Ristorante non selezionato.");
  }

  const supabase = createSupabaseServer();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user?.id) {
    throw new RestaurantMenuAdminAccessError(401, "Sessione non valida.");
  }

  const { data, error } = await supabase
    .from("restaurant_members")
    .select("id,role,auth_user_id,user_id")
    .eq("restaurant_id", restaurantId)
    .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
    .maybeSingle();

  if (error || !data) {
    throw new RestaurantMenuAdminAccessError(
      403,
      "Non hai accesso a questo ristorante.",
    );
  }

  const role = restaurantMenuAdminSafeText(data.role, 40);

  if (mode === "write" && !canManageMenus(role)) {
    throw new RestaurantMenuAdminAccessError(
      403,
      "Non puoi modificare le carte del locale.",
    );
  }

  return {
    restaurantId,
    userId: user.id,
    role,
  };
}

export function restaurantMenuAdminErrorResponse(
  error: unknown,
  fallback: string,
  extra: Record<string, unknown> = {},
) {
  const isAccessError = error instanceof RestaurantMenuAdminAccessError;
  const message =
    error instanceof RestaurantMenuAdminAccessError ||
    error instanceof RestaurantMenuAdminDbError
      ? error.message
      : fallback;

  return NextResponse.json(
    {
      ok: false,
      error: message,
      ...extra,
    },
    { status: isAccessError ? error.status : 500 },
  );
}

export async function getRestaurantMenuRouteId(context: RestaurantMenuRouteContext) {
  const params = await context.params;

  return restaurantMenuAdminSafeText(params?.id, 120);
}

export async function readRestaurantMenuForAdmin(args: {
  restaurantId: string;
  id: string;
}) {
  const supabase = supabaseAdmin();
  if (!supabase) throw new RestaurantMenuAdminDbError("Archivio menu non disponibile.");

  const { data, error } = await supabase
    .from("restaurant_menus")
    .select(RESTAURANT_MENU_ADMIN_SELECT)
    .eq("id", args.id)
    .eq("restaurant_id", args.restaurantId)
    .maybeSingle();

  if (error) {
    throw new RestaurantMenuAdminDbError("Carta non leggibile.");
  }

  return data ? (data as RestaurantMenuDbRow) : null;
}

export async function updateRestaurantMenuForAdmin(args: {
  restaurantId: string;
  id: string;
  patch: RestaurantMenuPublicationPatch;
}) {
  const supabase = supabaseAdmin();
  if (!supabase) throw new RestaurantMenuAdminDbError("Archivio menu non disponibile.");

  const { data, error } = await supabase
    .from("restaurant_menus")
    .update(args.patch)
    .eq("id", args.id)
    .eq("restaurant_id", args.restaurantId)
    .select(RESTAURANT_MENU_ADMIN_SELECT)
    .single();

  if (error || !data) {
    const code = error && isDuplicateMenuReferenceError(error) ? "duplicate_public_reference" : "menu_db_error";
    throw new RestaurantMenuAdminDbError("Carta non aggiornata.", code);
  }

  return data as RestaurantMenuDbRow;
}
