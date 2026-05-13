// app/api/admin/restaurant-files/download/route.ts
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

type RestaurantFileDownloadRow = {
  id: string;
  restaurant_id: string;
  storage_bucket: string;
  storage_path: string;
  original_file_name: string;
  mime_type: string | null;
  status: string;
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

const DEFAULT_EXPIRES_IN_SECONDS = 300;
const MAX_EXPIRES_IN_SECONDS = 900;
const BUCKET = "restaurant-files";

function safeText(value: unknown, max = 500) {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .trim()
    .slice(0, Math.max(0, max));
}

function safeExpiresIn(value: unknown) {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_EXPIRES_IN_SECONDS;
  }

  return Math.max(
    60,
    Math.min(Math.round(parsed), MAX_EXPIRES_IN_SECONDS),
  );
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

function downloadErrorResponse(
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

function normalizeDownloadFile(row: RestaurantFileDownloadRow) {
  return {
    id: safeText(row.id, 120),
    originalFileName: safeText(row.original_file_name, 240),
    mimeType: safeText(row.mime_type, 160) || null,
    status: safeText(row.status, 80),
  };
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
          url: null,
          expiresIn: 0,
          file: null,
        },
        { status: 500 },
      );
    }

    const { searchParams } = new URL(req.url);
    const fileId = safeText(
      searchParams.get("fileId") || searchParams.get("id"),
      120,
    );
    const expiresIn = safeExpiresIn(searchParams.get("expiresIn"));

    if (!fileId) {
      return NextResponse.json(
        {
          ok: false,
          error: "File mancante.",
          url: null,
          expiresIn: 0,
          file: null,
        },
        { status: 400 },
      );
    }

    const { data, error } = await supabase
      .from("restaurant_files")
      .select(
        "id,restaurant_id,storage_bucket,storage_path,original_file_name,mime_type,status,deleted_at",
      )
      .eq("id", fileId)
      .eq("restaurant_id", access.restaurantId)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message || "File non leggibile.",
          url: null,
          expiresIn: 0,
          file: null,
        },
        { status: 500 },
      );
    }

    if (!data) {
      return NextResponse.json(
        {
          ok: false,
          error: "File non trovato per questo ristorante.",
          url: null,
          expiresIn: 0,
          file: null,
        },
        { status: 404 },
      );
    }

    const file = data as unknown as RestaurantFileDownloadRow;
    const status = safeText(file.status, 80);
    const storageBucket = safeText(file.storage_bucket, 80);
    const storagePath = safeText(file.storage_path, 700);

    if (status === "deleted" || file.deleted_at) {
      return NextResponse.json(
        {
          ok: false,
          error: "Questo file non è più disponibile.",
          url: null,
          expiresIn: 0,
          file: normalizeDownloadFile(file),
        },
        { status: 410 },
      );
    }

    if (storageBucket !== BUCKET) {
      return NextResponse.json(
        {
          ok: false,
          error: "Archivio file non riconosciuto.",
          url: null,
          expiresIn: 0,
          file: normalizeDownloadFile(file),
        },
        { status: 400 },
      );
    }

    if (!storagePath) {
      return NextResponse.json(
        {
          ok: false,
          error: "Percorso file mancante.",
          url: null,
          expiresIn: 0,
          file: normalizeDownloadFile(file),
        },
        { status: 400 },
      );
    }

    const { data: signedData, error: signedError } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(storagePath, expiresIn, {
        download: safeText(file.original_file_name, 240) || true,
      });

    if (signedError || !signedData?.signedUrl) {
      return NextResponse.json(
        {
          ok: false,
          error: signedError?.message || "Apertura file non riuscita.",
          url: null,
          expiresIn: 0,
          file: normalizeDownloadFile(file),
        },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        url: signedData.signedUrl,
        expiresIn,
        file: normalizeDownloadFile(file),
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return downloadErrorResponse(error, "Apertura file non disponibile.", {
      url: null,
      expiresIn: 0,
      file: null,
    });
  }
}