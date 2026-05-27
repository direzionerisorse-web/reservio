export type EventMenuOperationalMemoryKind =
  | "event_menu_imported"
  | "event_menu_saved"
  | "event_menu_used_for_quote"
  | "event_menu_missing_fields"
  | "event_menu_rewrite_preference"
  | "event_menu_excel_imported"
  | "event_file_attached"
  | "event_file_cleanup_done"
  | "restaurant_menu_imported"
  | "restaurant_menu_saved";

export type EventMenuOperationalMemoryResult = {
  attempted: boolean;
  saved: boolean;
  duplicate: boolean;
  reason: string;
  memoryItemId: string | null;
  dedupKey: string | null;
};

type RecordEventMenuOperationalMemoryInput = {
  db: any | null;
  restaurantId?: string | null;
  kind: EventMenuOperationalMemoryKind;
  title: string;
  summary?: string | null;
  details?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  entityLabel?: string | null;
  source?: string | null;
  dedupParts?: unknown[];
  evidence?: Record<string, unknown> | null;
  importance?: number | null;
  confidence?: number | null;
};

function compactText(value: unknown, max = 500) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeDedup(value: unknown, max = 180) {
  return compactText(value, max)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s:_-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function emptyResult(
  reason: string,
  extra?: Partial<EventMenuOperationalMemoryResult>,
): EventMenuOperationalMemoryResult {
  return {
    attempted: false,
    saved: false,
    duplicate: false,
    reason,
    memoryItemId: null,
    dedupKey: null,
    ...extra,
  };
}

function buildDedupKey(args: RecordEventMenuOperationalMemoryInput & {
  restaurantId: string;
}) {
  const parts = Array.isArray(args.dedupParts) ? args.dedupParts : [];
  return [
    "event_menu_operational_memory_v1",
    args.restaurantId,
    args.kind,
    normalizeDedup(args.entityType || "entity", 80),
    normalizeDedup(args.entityId || args.entityLabel || args.title, 180),
    ...parts.map((part) => normalizeDedup(part, 180)).filter(Boolean),
  ].join("|");
}

function safeConfidence(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0.72;
  return Math.max(0.1, Math.min(0.95, value));
}

function safeImportance(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 3;
  return Math.max(1, Math.min(5, Math.round(value)));
}

export async function recordEventMenuOperationalMemory(
  input: RecordEventMenuOperationalMemoryInput,
): Promise<EventMenuOperationalMemoryResult> {
  const restaurantId = compactText(input.restaurantId, 120);
  const title = compactText(input.title, 220);

  if (!input.db) return emptyResult("missing_db");
  if (!restaurantId) return emptyResult("missing_restaurant_id");
  if (!title) return emptyResult("missing_title");

  const dedupKey = buildDedupKey({
    ...input,
    restaurantId,
  });

  try {
    const { data: existing, error: existingError } = await input.db
      .from("ops_memory_items")
      .select("id")
      .eq("restaurant_id", restaurantId)
      .eq("dedup_key", dedupKey)
      .maybeSingle();

    if (existingError) {
      return emptyResult("dedup_read_failed", {
        attempted: true,
        dedupKey,
      });
    }

    const existingId = compactText(existing?.id, 120);
    if (existingId) {
      return {
        attempted: true,
        saved: false,
        duplicate: true,
        reason: "duplicate",
        memoryItemId: existingId,
        dedupKey,
      };
    }

    const payload = {
      restaurant_id: restaurantId,
      kind: input.kind,
      category: "events",
      source: compactText(input.source, 80) || "nora",
      scope: "restaurant",
      visibility: "ops",
      redaction_level: 1,
      confidence: safeConfidence(input.confidence),
      importance: safeImportance(input.importance),
      dedup_key: dedupKey,
      title,
      summary: compactText(input.summary, 420) || null,
      details: compactText(input.details, 1500) || null,
      entity_type: compactText(input.entityType, 80) || null,
      entity_id: compactText(input.entityId, 120) || null,
      entity_label: compactText(input.entityLabel, 180) || null,
      evidence: {
        status: "approved",
        source: compactText(input.source, 80) || "nora",
        ...(input.evidence || {}),
      },
    };

    const { data, error } = await input.db
      .from("ops_memory_items")
      .insert(payload)
      .select("id")
      .single();

    if (error) {
      return emptyResult("insert_failed", {
        attempted: true,
        dedupKey,
      });
    }

    return {
      attempted: true,
      saved: true,
      duplicate: false,
      reason: "saved",
      memoryItemId: compactText(data?.id, 120) || null,
      dedupKey,
    };
  } catch {
    return emptyResult("write_failed", {
      attempted: true,
      dedupKey,
    });
  }
}
