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

const BUCKET = "restaurant-files";
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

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

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "text/csv",
  "text/plain",
  "text/markdown",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function safeText(value: unknown, max = 500) {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .trim()
    .slice(0, Math.max(0, max));
}

function safeFileName(value: unknown) {
  const raw = safeText(value, 180) || "file";

  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 160) || "file";
}

function extensionOf(fileName: string) {
  const dot = fileName.lastIndexOf(".");
  if (dot < 0) return "";
  return fileName.slice(dot + 1).toLowerCase().trim();
}

function normalizePurpose(value: unknown) {
  const purpose = safeText(value, 80);
  return ALLOWED_PURPOSES.has(purpose) ? purpose : "operational_document";
}

function normalizeLinkedType(value: unknown) {
  const linkedType = safeText(value, 80);
  return ALLOWED_LINKED_TYPES.has(linkedType) ? linkedType : "";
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
    throw new RestaurantFileAccessError(403, "Non puoi caricare file per questo ristorante.");
  }

  return {
    restaurantId,
    userId: user.id,
    role,
  };
}

function isUploadFile(value: FormDataEntryValue | null): value is File {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as File).arrayBuffer === "function" &&
    typeof (value as File).name === "string"
  );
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

function uploadErrorResponse(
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

function buildStoragePath(args: {
  restaurantId: string;
  purpose: string;
  fileId: string;
  fileName: string;
}) {
  const cleanName = safeFileName(args.fileName);
  const ext = extensionOf(cleanName);
  const finalName = ext ? cleanName : `${cleanName}.bin`;

  return `${args.restaurantId}/${args.purpose}/${args.fileId}/${finalName}`;
}

export async function POST(req: NextRequest) {
  let storagePathToCleanup = "";

  try {
    const access = await assertRestaurantFileAccess(req);

    const formData = await req.formData().catch(() => null);

    if (!formData) {
      return NextResponse.json(
        {
          ok: false,
          error: "Caricamento non leggibile.",
          file: null,
        },
        { status: 400 },
      );
    }

    const file = formData.get("file");

    if (!isUploadFile(file)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Carica un file valido.",
          file: null,
        },
        { status: 400 },
      );
    }

    if (!file.size) {
      return NextResponse.json(
        {
          ok: false,
          error: "Il file è vuoto.",
          file: null,
        },
        { status: 400 },
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          error: "Il file è troppo grande. Carica un file più leggero.",
          file: null,
          warnings: ["Per gli allegati il limite è 10 MB."],
        },
        { status: 413 },
      );
    }

    const mimeType = safeText(file.type, 160) || "application/octet-stream";

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Formato file non supportato. Puoi caricare PDF, Word, Excel, CSV, TXT o immagini.",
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

    const purpose = normalizePurpose(formData.get("purpose"));
    const linkedType = normalizeLinkedType(formData.get("linkedType"));
    const linkedId = safeText(formData.get("linkedId"), 120);
    const notes = safeText(formData.get("notes"), 1200);
    const source = safeText(formData.get("source"), 80) || "admin_upload";

    const hasLink = Boolean(linkedType && linkedId);
    const status = hasLink ? "attached" : "temporary";
    const fileId = crypto.randomUUID();

    const storagePath = buildStoragePath({
      restaurantId: access.restaurantId,
      purpose,
      fileId,
      fileName: file.name,
    });

    storagePathToCleanup = storagePath;

    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, buffer, {
        contentType: mimeType,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        {
          ok: false,
          error: uploadError.message || "File non caricato.",
          file: null,
        },
        { status: 500 },
      );
    }

    const { data, error: insertError } = await supabase
      .from("restaurant_files")
      .insert({
        id: fileId,
        restaurant_id: access.restaurantId,
        storage_bucket: BUCKET,
        storage_path: storagePath,
        original_file_name: safeText(file.name, 240) || "file",
        mime_type: mimeType,
        size_bytes: file.size,
        purpose,
        status,
        linked_type: hasLink ? linkedType : null,
        linked_id: hasLink ? linkedId : null,
        source,
        notes,
        uploaded_by: access.userId,
        meta: {
          role: access.role,
          uploadedFrom: "admin_restaurant_files_upload_api",
        },
      })
      .select(
        "id,restaurant_id,storage_bucket,storage_path,original_file_name,mime_type,size_bytes,purpose,status,linked_type,linked_id,source,notes,meta,uploaded_by,created_at,updated_at,expires_at,deleted_at",
      )
      .single();

    if (insertError || !data) {
      await supabase.storage.from(BUCKET).remove([storagePath]);

      return NextResponse.json(
        {
          ok: false,
          error: insertError?.message || "File caricato ma non registrato.",
          file: null,
        },
        { status: 500 },
      );
    }

    storagePathToCleanup = "";

    return NextResponse.json(
      {
        ok: true,
        file: normalizeRestaurantFile(data as unknown as RestaurantFileRow),
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    const supabase = supabaseAdmin();

    if (storagePathToCleanup && supabase) {
      await supabase.storage.from(BUCKET).remove([storagePathToCleanup]);
    }

    return uploadErrorResponse(error, "Upload file non disponibile.", {
      file: null,
    });
  }
}