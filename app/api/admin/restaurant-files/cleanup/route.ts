import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

import {
  runRestaurantFilesCleanup,
  safeRestaurantFileCleanupLimit,
} from "@/lib/restaurant-files/cleanup-restaurant-files.server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type RestaurantFileAccess = {
  restaurantId: string;
  userId: string;
  role: string;
};

class RestaurantFileAccessError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "RestaurantFileAccessError";
    this.status = status;
  }
}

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

function canCleanupRestaurantFiles(role: string) {
  return role === "owner" || role === "admin" || role === "manager";
}

async function assertRestaurantFileAccess(
  req: NextRequest,
): Promise<RestaurantFileAccess> {
  const restaurantId = await resolveRestaurantId(req);

  if (!restaurantId) {
    throw new RestaurantFileAccessError(400, "Ristorante non selezionato.");
  }

  const supabase = createSupabaseServer();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user?.id) {
    throw new RestaurantFileAccessError(401, "Sessione non valida.");
  }

  const { data, error } = await supabase
    .from("restaurant_members")
    .select("id,role,auth_user_id,user_id")
    .eq("restaurant_id", restaurantId)
    .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
    .maybeSingle();

  if (error || !data) {
    throw new RestaurantFileAccessError(403, "Non hai accesso a questo ristorante.");
  }

  const role = safeText(data.role, 40);

  if (!canCleanupRestaurantFiles(role)) {
    throw new RestaurantFileAccessError(
      403,
      "Non puoi pulire i file di questo ristorante.",
    );
  }

  return {
    restaurantId,
    userId: user.id,
    role,
  };
}

function cleanupErrorResponse(
  error: unknown,
  fallback: string,
  extra: Record<string, unknown> = {},
) {
  const isAccessError = error instanceof RestaurantFileAccessError;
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

export async function POST(req: NextRequest) {
  try {
    const access = await assertRestaurantFileAccess(req);

    const body = (await req.json().catch(() => null)) as
      | Record<string, unknown>
      | null;

    const result = await runRestaurantFilesCleanup({
      db: supabaseAdmin(),
      restaurantId: access.restaurantId,
      limit: safeRestaurantFileCleanupLimit(body?.limit),
      dryRun: Boolean(body?.dryRun),
    });

    return NextResponse.json(
      {
        ...result,
        restaurantId: access.restaurantId,
      },
      {
        status: result.ok ? 200 : 207,
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return cleanupErrorResponse(error, "Pulizia file non disponibile.", {
      dryRun: false,
      found: 0,
      deleted: 0,
      failed: 0,
      items: [],
      operationalMemory: [],
    });
  }
}
