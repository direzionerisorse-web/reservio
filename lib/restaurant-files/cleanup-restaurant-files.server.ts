import { recordEventMenuOperationalMemory } from "./event-menu-operational-memory.server";

export type RestaurantFileCleanupItemResult = {
  id: string;
  restaurantId: string;
  storagePath: string;
  originalFileName: string;
  action: "would_delete" | "deleted" | "failed";
  error: string | null;
};

export type RestaurantFileCleanupMemoryResult = {
  restaurantId: string;
  result: Awaited<ReturnType<typeof recordEventMenuOperationalMemory>>;
};

export type RestaurantFileCleanupRunResult = {
  ok: boolean;
  dryRun: boolean;
  restaurantId: string | null;
  found: number;
  deleted: number;
  failed: number;
  items: RestaurantFileCleanupItemResult[];
  operationalMemory: RestaurantFileCleanupMemoryResult[];
};

type CleanupCandidateRow = {
  id: string;
  restaurant_id: string;
  storage_bucket: string;
  storage_path: string;
  original_file_name: string;
  expires_at: string | null;
};

const BUCKET = "restaurant-files";
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

export function safeRestaurantFileCleanupLimit(value: unknown) {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_LIMIT;

  return Math.max(1, Math.min(Math.round(parsed), MAX_LIMIT));
}

function safeText(value: unknown, max = 500) {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeCandidate(row: CleanupCandidateRow): RestaurantFileCleanupItemResult {
  return {
    id: safeText(row.id, 120),
    restaurantId: safeText(row.restaurant_id, 120),
    storagePath: safeText(row.storage_path, 600),
    originalFileName: safeText(row.original_file_name, 240),
    action: "would_delete",
    error: null,
  };
}

async function loadCleanupCandidates(args: {
  db: any;
  restaurantId?: string | null;
  limit: number;
}) {
  const restaurantId = safeText(args.restaurantId, 120);
  const now = new Date().toISOString();

  let query = args.db
    .from("restaurant_files")
    .select(
      "id,restaurant_id,storage_bucket,storage_path,original_file_name,expires_at",
    )
    .eq("storage_bucket", BUCKET)
    .eq("status", "temporary")
    .is("deleted_at", null)
    .not("expires_at", "is", null)
    .lt("expires_at", now)
    .order("expires_at", { ascending: true })
    .limit(args.limit);

  if (restaurantId) {
    query = query.eq("restaurant_id", restaurantId);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message || "File temporanei non leggibili.");
  }

  return (data || []) as unknown as CleanupCandidateRow[];
}

async function markFileDeleted(args: {
  db: any;
  fileId: string;
  restaurantId: string;
}) {
  const { error } = await args.db.rpc("restaurant_file_mark_deleted", {
    p_file_id: args.fileId,
    p_restaurant_id: args.restaurantId,
  });

  if (error) {
    throw new Error(error.message || "Record file non aggiornato.");
  }
}

async function cleanupCandidate(args: {
  db: any;
  candidate: CleanupCandidateRow;
}): Promise<RestaurantFileCleanupItemResult> {
  const id = safeText(args.candidate.id, 120);
  const restaurantId = safeText(args.candidate.restaurant_id, 120);
  const storageBucket = safeText(args.candidate.storage_bucket, 80);
  const storagePath = safeText(args.candidate.storage_path, 600);
  const originalFileName = safeText(args.candidate.original_file_name, 240);

  const base: RestaurantFileCleanupItemResult = {
    id,
    restaurantId,
    storagePath,
    originalFileName,
    action: "failed",
    error: null,
  };

  if (!id || !restaurantId || !storagePath || storageBucket !== BUCKET) {
    return {
      ...base,
      error: "File temporaneo non valido per la pulizia.",
    };
  }

  try {
    const { error: removeError } = await args.db.storage
      .from(BUCKET)
      .remove([storagePath]);

    if (removeError) {
      return {
        ...base,
        error: removeError.message || "File Storage non eliminato.",
      };
    }

    await markFileDeleted({
      db: args.db,
      fileId: id,
      restaurantId,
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

async function recordCleanupMemory(args: {
  db: any;
  items: RestaurantFileCleanupItemResult[];
}) {
  const byRestaurant = new Map<string, RestaurantFileCleanupItemResult[]>();

  for (const item of args.items) {
    if (!item.restaurantId) continue;
    const group = byRestaurant.get(item.restaurantId) || [];
    group.push(item);
    byRestaurant.set(item.restaurantId, group);
  }

  const results: RestaurantFileCleanupMemoryResult[] = [];

  for (const [restaurantId, items] of byRestaurant.entries()) {
    const deleted = items.filter((item) => item.action === "deleted").length;
    if (!deleted) continue;

    const failed = items.filter((item) => item.action === "failed").length;
    const result = await recordEventMenuOperationalMemory({
      db: args.db,
      restaurantId,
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
    });

    results.push({
      restaurantId,
      result,
    });
  }

  return results;
}

export async function runRestaurantFilesCleanup(args: {
  db: any | null;
  restaurantId?: string | null;
  limit?: unknown;
  dryRun?: boolean;
}): Promise<RestaurantFileCleanupRunResult> {
  const restaurantId = safeText(args.restaurantId, 120) || null;
  const limit = safeRestaurantFileCleanupLimit(args.limit);
  const dryRun = Boolean(args.dryRun);

  if (!args.db) {
    throw new Error("Archivio file non disponibile.");
  }

  const candidates = await loadCleanupCandidates({
    db: args.db,
    restaurantId,
    limit,
  });

  if (dryRun) {
    const items = candidates.map(normalizeCandidate);

    return {
      ok: true,
      dryRun: true,
      restaurantId,
      found: candidates.length,
      deleted: 0,
      failed: 0,
      items,
      operationalMemory: [],
    };
  }

  const items: RestaurantFileCleanupItemResult[] = [];

  for (const candidate of candidates) {
    const item = await cleanupCandidate({
      db: args.db,
      candidate,
    });

    items.push(item);
  }

  const deleted = items.filter((item) => item.action === "deleted").length;
  const failed = items.filter((item) => item.action === "failed").length;

  return {
    ok: failed === 0,
    dryRun: false,
    restaurantId,
    found: candidates.length,
    deleted,
    failed,
    items,
    operationalMemory: await recordCleanupMemory({
      db: args.db,
      items,
    }),
  };
}
