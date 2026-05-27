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

type CleanupCandidateRow = {
  id: string;
  restaurant_id: string;
  storage_bucket: string;
  storage_path: string;
  original_file_name: string;
  expires_at: string | null;
};

type CleanupItemResult = {
  id: string;
  storagePath: string;
  originalFileName: string;
  action: "would_delete" | "deleted" | "failed";
  error: string | null;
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
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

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

function normalizeCandidate(row: CleanupCandidateRow): CleanupItemResult {
  return {
    id: safeText(row.id, 120),
    storagePath: safeText(row.storage_path, 600),
    originalFileName: safeText(row.original_file_name, 240),
    action: "would_delete",
    error: null,
  };
}

async function loadCleanupCandidates(args: {
  restaurantId: string;
  limit: number;
}) {
  const supabase = supabaseAdmin();

  if (!supabase) {
    throw new Error("Archivio file non disponibile.");
  }

  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from("restaurant_files")
    .select(
      "id,restaurant_id,storage_bucket,storage_path,original_file_name,expires_at",
    )
    .eq("restaurant_id", args.restaurantId)
    .eq("storage_bucket", BUCKET)
    .eq("status", "temporary")
    .is("deleted_at", null)
    .not("expires_at", "is", null)
    .lt("expires_at", now)
    .order("expires_at", { ascending: true })
    .limit(args.limit);

  if (error) {
    throw new Error(error.message || "File temporanei non leggibili.");
  }

  return (data || []) as unknown as CleanupCandidateRow[];
}

async function markFileDeleted(args: {
  fileId: string;
  restaurantId: string;
}) {
  const supabase = supabaseAdmin();

  if (!supabase) {
    throw new Error("Archivio file non disponibile.");
  }

  const { error } = await supabase.rpc("restaurant_file_mark_deleted", {
    p_file_id: args.fileId,
    p_restaurant_id: args.restaurantId,
  });

  if (error) {
    throw new Error(error.message || "Record file non aggiornato.");
  }
}

async function cleanupCandidate(args: {
  candidate: CleanupCandidateRow;
  restaurantId: string;
}): Promise<CleanupItemResult> {
  const id = safeText(args.candidate.id, 120);
  const storagePath = safeText(args.candidate.storage_path, 600);
  const originalFileName = safeText(args.candidate.original_file_name, 240);

  const base: CleanupItemResult = {
    id,
    storagePath,
    originalFileName,
    action: "failed",
    error: null,
  };

  const supabase = supabaseAdmin();

  if (!supabase) {
    return {
      ...base,
      error: "Archivio file non disponibile.",
    };
  }

  try {
    const { error: removeError } = await supabase.storage
      .from(BUCKET)
      .remove([storagePath]);

    if (removeError) {
      return {
        ...base,
        error: removeError.message || "File Storage non eliminato.",
      };
    }

    await markFileDeleted({
      fileId: id,
      restaurantId: args.restaurantId,
    });

    return {
      ...base,
      action: "deleted",
      error: null,
    };
  } catch (error) {
    return {
      ...base,
      error:
        error instanceof Error
          ? error.message
          : "Pulizia file non riuscita.",
    };
  }
}

export async function POST(req: NextRequest) {
  try {
    const access = await assertRestaurantFileAccess(req);

    const body = (await req.json().catch(() => null)) as
      | Record<string, unknown>
      | null;

    const limit = safeLimit(body?.limit);
    const dryRun = Boolean(body?.dryRun);

    const candidates = await loadCleanupCandidates({
      restaurantId: access.restaurantId,
      limit,
    });

    if (dryRun) {
      const items = candidates.map(normalizeCandidate);

      return NextResponse.json(
        {
          ok: true,
          dryRun: true,
          restaurantId: access.restaurantId,
          found: candidates.length,
          deleted: 0,
          failed: 0,
          items,
        },
        {
          headers: {
            "cache-control": "no-store",
          },
        },
      );
    }

    const items: CleanupItemResult[] = [];

    for (const candidate of candidates) {
      const item = await cleanupCandidate({
        candidate,
        restaurantId: access.restaurantId,
      });

      items.push(item);
    }

    const deleted = items.filter((item) => item.action === "deleted").length;
    const failed = items.filter((item) => item.action === "failed").length;
    const cleanupMemory =
      deleted > 0
        ? await recordEventMenuOperationalMemory({
            db: supabaseAdmin(),
            restaurantId: access.restaurantId,
            kind: "event_file_cleanup_done",
            title: "Pulizia file temporanei eventi completata",
            summary: `${deleted} file temporanei eliminati, ${failed} non riusciti.`,
            details: items
              .filter((item) => item.action === "deleted")
              .slice(0, 12)
              .map((item) => item.originalFileName || item.id)
              .join(", "),
            entityType: "restaurant_files",
            entityLabel: "File temporanei eventi",
            source: "restaurant_files_cleanup",
            dedupParts: [
              new Date().toISOString().slice(0, 10),
              deleted,
              failed,
              items.map((item) => item.id).join("|"),
            ],
            evidence: {
              deleted,
              failed,
              dryRun: false,
              itemCount: items.length,
            },
            importance: failed > 0 ? 3 : 2,
            confidence: 0.76,
          })
        : null;

    return NextResponse.json(
      {
        ok: failed === 0,
        dryRun: false,
        restaurantId: access.restaurantId,
        found: candidates.length,
        deleted,
        failed,
        items,
        operationalMemory: cleanupMemory,
      },
      {
        status: failed === 0 ? 200 : 207,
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
    });
  }
}
