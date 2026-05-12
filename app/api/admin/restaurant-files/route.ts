import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type RestaurantFileAccess = {
  restaurantId: string;
  userId: string;
  role: string;
};

type RestaurantFileRow = {
  id: string;
  restaurant_id: string;
  storage_bucket: string;
  storage_path: string;
  original_file_name: string;
  mime_type: string | null;
  size_bytes: number | string | null;
  purpose: string;
  status: string;
  linked_type: string | null;
  linked_id: string | null;
  source: string;
  notes: string | null;
  meta: unknown;
  uploaded_by: string | null;
  created_at: string | null;
  updated_at: string | null;
  expires_at: string | null;
  deleted_at: string | null;
};

class RestaurantFileAccessError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "RestaurantFileAccessError";
    this.status = status;
  }
}

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

const ALLOWED_STATUSES = new Set([
  "temporary",
  "attached",
  "archived",
  "deleted",
]);

const ALLOWED_PURPOSES = new Set([
  "event_menu_import",
  "event_menu_source",
  "event_quote_source",
  "event_attachment",
  "customer_attachment",
  "operational_document",
  "price_list",
  "wine_list",
  "beverage_list",
  "other",
]);

const ALLOWED_LINKED_TYPES = new Set([
  "event_menu",
  "event_inquiry",
  "event_quote",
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

function safeLimit(value: unknown) {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_LIMIT;

  return Math.max(1, Math.min(Math.round(parsed), MAX_LIMIT));
}

function normalizeOptionalFilter(value: unknown, allowed: Set<string>) {
  const text = safeText(value, 80);
  return allowed.has(text) ? text : "";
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

async function assertRestaurantFileReadAccess(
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
    throw new RestaurantFileAccessError(
      403,
      "Non hai accesso a questo ristorante.",
    );
  }

  return {
    restaurantId,
    userId: user.id,
    role: safeText(data.role, 40),
  };
}

function normalizeRestaurantFile(row: RestaurantFileRow) {
  return {
    id: safeText(row.id, 120),
    restaurantId: safeText(row.restaurant_id, 120),
    storageBucket: safeText(row.storage_bucket, 80),
    storagePath: safeText(row.storage_path, 600),
    originalFileName: safeText(row.original_file_name, 240),
    mimeType: safeText(row.mime_type, 160) || null,
    sizeBytes: Number(row.size_bytes ?? 0) || 0,
    purpose: safeText(row.purpose, 80),
    status: safeText(row.status, 80),
    linkedType: safeText(row.linked_type, 80) || null,
    linkedId: safeText(row.linked_id, 120) || null,
    source: safeText(row.source, 80),
    notes: safeText(row.notes, 1200),
    meta: row.meta ?? {},
    uploadedBy: safeText(row.uploaded_by, 120) || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    expiresAt: row.expires_at,
    deletedAt: row.deleted_at,
  };
}

function libraryErrorResponse(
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

export async function GET(req: NextRequest) {
  try {
    const access = await assertRestaurantFileReadAccess(req);
    const supabase = supabaseAdmin();

    if (!supabase) {
      return NextResponse.json(
        {
          ok: false,
          error: "Archivio file non disponibile.",
          files: [],
          count: 0,
        },
        { status: 500 },
      );
    }

    const { searchParams } = new URL(req.url);

    const status = normalizeOptionalFilter(
      searchParams.get("status"),
      ALLOWED_STATUSES,
    );
    const purpose = normalizeOptionalFilter(
      searchParams.get("purpose"),
      ALLOWED_PURPOSES,
    );
    const linkedType = normalizeOptionalFilter(
      searchParams.get("linkedType") || searchParams.get("linked_type"),
      ALLOWED_LINKED_TYPES,
    );
    const linkedId = safeText(
      searchParams.get("linkedId") || searchParams.get("linked_id") || "",
      120,
    );
    const search = safeText(searchParams.get("search"), 120);
    const limit = safeLimit(searchParams.get("limit"));

    let query = supabase
      .from("restaurant_files")
      .select(
        "id,restaurant_id,storage_bucket,storage_path,original_file_name,mime_type,size_bytes,purpose,status,linked_type,linked_id,source,notes,meta,uploaded_by,created_at,updated_at,expires_at,deleted_at",
        { count: "exact" },
      )
      .eq("restaurant_id", access.restaurantId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (status) {
      query = query.eq("status", status);
    } else {
      query = query.neq("status", "deleted").is("deleted_at", null);
    }

    if (purpose) {
      query = query.eq("purpose", purpose);
    }

    if (linkedType) {
      query = query.eq("linked_type", linkedType);
    }

    if (linkedId) {
      query = query.eq("linked_id", linkedId);
    }

    if (search) {
      const escaped = search.replace(/[%_]/g, "\\$&");
      query = query.or(
        `original_file_name.ilike.%${escaped}%,notes.ilike.%${escaped}%,purpose.ilike.%${escaped}%`,
      );
    }

    const { data, error, count } = await query;

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message || "Allegati non leggibili.",
          files: [],
          count: 0,
        },
        { status: 500 },
      );
    }

    const files = ((data || []) as unknown as RestaurantFileRow[]).map(
      normalizeRestaurantFile,
    );

    return NextResponse.json(
      {
        ok: true,
        files,
        count: count ?? files.length,
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return libraryErrorResponse(error, "Libreria allegati non disponibile.", {
      files: [],
      count: 0,
    });
  }
}