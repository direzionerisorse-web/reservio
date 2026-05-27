import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { recordEventMenuOperationalMemory } from "@/lib/restaurant-files/event-menu-operational-memory.server";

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

const ALLOWED_LINKED_TYPES = new Set([
  "event_menu",
  "event_inquiry",
  "event_quote",
  "restaurant_menu",
  "reservation",
  "customer",
  "operational_doc",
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

function canManageRestaurantFiles(role: string) {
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

  if (!canManageRestaurantFiles(role)) {
    throw new RestaurantFileAccessError(403, "Non puoi collegare file per questo ristorante.");
  }

  return {
    restaurantId,
    userId: user.id,
    role,
  };
}

function attachErrorResponse(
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

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Dati file non validi.",
          file: null,
        },
        { status: 400 },
      );
    }

    const fileId = safeText(body.fileId, 120);
    const linkedType = safeText(body.linkedType, 80);
    const linkedId = safeText(body.linkedId, 120);

    if (!fileId) {
      return NextResponse.json(
        {
          ok: false,
          error: "File mancante.",
          file: null,
        },
        { status: 400 },
      );
    }

    if (!ALLOWED_LINKED_TYPES.has(linkedType)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Tipo collegamento non valido.",
          file: null,
        },
        { status: 400 },
      );
    }

    if (!linkedId) {
      return NextResponse.json(
        {
          ok: false,
          error: "Elemento da collegare mancante.",
          file: null,
        },
        { status: 400 },
      );
    }

    const supabase = supabaseAdmin();

    if (!supabase) {
      return NextResponse.json(
        {
          ok: false,
          error: "Archivio file non disponibile.",
          file: null,
        },
        { status: 500 },
      );
    }

    const { data, error } = await supabase.rpc("restaurant_file_mark_attached", {
      p_file_id: fileId,
      p_restaurant_id: access.restaurantId,
      p_linked_type: linkedType,
      p_linked_id: linkedId,
    });

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message || "File non collegato.",
          file: null,
        },
        { status: 500 },
      );
    }

    const attachMemory =
      linkedType === "event_menu" || linkedType === "restaurant_menu"
        ? await recordEventMenuOperationalMemory({
            db: supabase,
            restaurantId: access.restaurantId,
            kind: "event_file_attached",
            title:
              linkedType === "restaurant_menu"
                ? "File collegato al Menu del Locale"
                : "File collegato a un menu evento",
            summary: `File ${fileId} collegato a ${linkedType}.`,
            entityType: linkedType,
            entityId: linkedId,
            entityLabel: linkedType,
            source: "restaurant_file_attach",
            dedupParts: [fileId, linkedType, linkedId],
            evidence: {
              fileId,
              linkedType,
              linkedId,
              role: access.role,
            },
            importance: 2,
            confidence: 0.74,
          })
        : null;

    return NextResponse.json(
      {
        ok: true,
        file: data,
        operationalMemory: attachMemory,
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return attachErrorResponse(error, "Collegamento file non disponibile.", {
      file: null,
    });
  }
}
