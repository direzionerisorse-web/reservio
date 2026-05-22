import "server-only";

type AnyDb = any;

type ScheduledActionInsert = {
  restaurantId: string;
  actionType: string;
  runAt: string;
  payload: Record<string, unknown>;
  sourceModule?: string;
  sourceEntityType?: string;
  sourceEntityId?: string | null;
  idempotencyKey?: string;
  createdBy?: string | null;
  maxAttempts?: number;
};

type RunDueScheduledActionsArgs = {
  db: AnyDb;
  limit?: number;
  dryRun?: boolean;
  workerId?: string;
};

const MENU_ITEM_SELECT =
  "id,restaurant_id,name,price_label,price_amount,status,availability_status,updated_at";

function safeStr(value: unknown, max = 500) {
  const s = String(value ?? "").trim();
  return s.length > max ? s.slice(0, max) : s;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function jsonCopy(value: unknown) {
  if (value == null) return null;
  return JSON.parse(JSON.stringify(value));
}

function clampLimit(value: unknown) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 20;
  return Math.max(1, Math.min(100, Math.floor(n)));
}

function normalizeRestoreFields(value: unknown) {
  if (!isPlainObject(value)) return null;
  const allowed = new Set(["price_label", "price_amount", "status", "availability_status"]);
  const out: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(value)) {
    if (allowed.has(key)) out[key] = val;
  }

  return Object.keys(out).length ? out : null;
}

function auditActionForField(field: string) {
  if (field === "price_label" || field === "price_amount") return "price_change";
  if (field === "status" || field === "availability_status") return "visibility_change";
  return "restore";
}

function isoDateOnly(value: string) {
  return safeStr(value, 40).slice(0, 10);
}

function buildReminderDedupKey(args: {
  restaurantId: string;
  runAt: string;
  title: string;
  body: string;
}) {
  return [
    "ops_reminder_v1",
    args.restaurantId,
    isoDateOnly(args.runAt),
    safeStr(args.title, 140).toLowerCase(),
    safeStr(args.body, 220).toLowerCase(),
  ].join("|");
}

export async function enqueueScheduledAction(args: {
  db: AnyDb | null;
  action: ScheduledActionInsert;
}) {
  if (!args.db) throw new Error("missing_db");

  const restaurantId = safeStr(args.action.restaurantId, 120);
  const actionType = safeStr(args.action.actionType, 120);
  const runAt = safeStr(args.action.runAt, 80);
  const payload = isPlainObject(args.action.payload) ? args.action.payload : {};

  if (!restaurantId || !actionType || !runAt) {
    throw new Error("invalid_scheduled_action");
  }

  const row = {
    restaurant_id: restaurantId,
    action_type: actionType,
    status: "queued",
    run_at: runAt,
    payload,
    source_module: safeStr(args.action.sourceModule, 80) || "nora",
    source_entity_type: safeStr(args.action.sourceEntityType, 80) || null,
    source_entity_id: safeStr(args.action.sourceEntityId, 120) || null,
    idempotency_key: safeStr(args.action.idempotencyKey, 220) || null,
    created_by: safeStr(args.action.createdBy, 120) || null,
    max_attempts: Math.max(1, Math.min(10, Number(args.action.maxAttempts || 3))),
  };

  const { data, error } = await args.db
    .from("ops_scheduled_actions")
    .insert(row)
    .select("id,run_at,status")
    .single();

  if (!error) return data as Record<string, unknown>;

  if (String(error.code || "") === "23505" && row.idempotency_key) {
    const existing = await args.db
      .from("ops_scheduled_actions")
      .select("id,run_at,status")
      .eq("restaurant_id", restaurantId)
      .eq("idempotency_key", row.idempotency_key)
      .maybeSingle();

    if (!existing.error && existing.data) return existing.data as Record<string, unknown>;
  }

  throw error;
}

async function runMenuRestoreItemFields(args: {
  db: AnyDb;
  job: Record<string, unknown>;
  dryRun: boolean;
}) {
  const restaurantId = safeStr(args.job.restaurant_id, 120);
  const payload = isPlainObject(args.job.payload) ? args.job.payload : {};
  const itemId = safeStr(payload.itemId, 120);
  const restore = normalizeRestoreFields(payload.restore);

  if (!restaurantId || !itemId || !restore) {
    throw new Error("invalid_menu_restore_payload");
  }

  const { data: before, error: beforeError } = await args.db
    .from("restaurant_menu_items")
    .select(MENU_ITEM_SELECT)
    .eq("restaurant_id", restaurantId)
    .eq("id", itemId)
    .maybeSingle();

  if (beforeError || !before) {
    throw new Error(beforeError?.message || "menu_item_not_found");
  }

  if (args.dryRun) {
    return {
      dryRun: true,
      itemId,
      restore,
      before,
    };
  }

  const { data: updated, error: updateError } = await args.db
    .from("restaurant_menu_items")
    .update(restore)
    .eq("restaurant_id", restaurantId)
    .eq("id", itemId)
    .select(MENU_ITEM_SELECT)
    .maybeSingle();

  if (updateError || !updated) {
    throw new Error(updateError?.message || "menu_item_restore_failed");
  }

  const auditRows = Object.entries(restore).map(([field, after]) => ({
    restaurant_id: restaurantId,
    item_id: itemId,
    action: auditActionForField(field),
    field_name: field,
    before_value: jsonCopy((before as Record<string, unknown>)[field]),
    after_value: jsonCopy(after),
    reason: safeStr(payload.reason, 240) || "Ripristino programmato da Nora",
    source: "system",
    created_by: null,
    meta: {
      scheduled_action_id: safeStr(args.job.id, 120),
      action_type: "menu.restore_item_fields.v1",
      source: "ops_scheduled_actions",
    },
  }));

  if (auditRows.length) {
    await args.db.from("restaurant_menu_item_audit_logs").insert(auditRows);
  }

  return {
    itemId,
    restoredFields: Object.keys(restore),
    updated,
  };
}

async function runReminderCreate(args: {
  db: AnyDb;
  job: Record<string, unknown>;
  dryRun: boolean;
}) {
  const restaurantId = safeStr(args.job.restaurant_id, 120);
  const payload = isPlainObject(args.job.payload) ? args.job.payload : {};
  const title = safeStr(payload.title, 180) || "Promemoria Nora";
  const body = safeStr(payload.body, 1200) || safeStr(payload.text, 1200);
  const sourceEntityType = safeStr(args.job.source_entity_type || payload.sourceEntityType, 80);
  const sourceEntityId = safeStr(args.job.source_entity_id || payload.sourceEntityId, 120);
  const runAt = safeStr(args.job.run_at, 80) || new Date().toISOString();
  const dedupKey = safeStr(payload.dedupKey, 260) || buildReminderDedupKey({
    restaurantId,
    runAt,
    title,
    body,
  });

  if (!restaurantId || !body) {
    throw new Error("invalid_reminder_payload");
  }

  if (args.dryRun) {
    return {
      dryRun: true,
      title,
      body,
      dedupKey,
      channel: "in_app",
    };
  }

  const memoryJob = await args.db
    .from("ops_memory_jobs")
    .insert({
      restaurant_id: restaurantId,
      source_type: "ops.scheduled_reminder",
      source_ref: safeStr(args.job.id, 120) || dedupKey,
      status: "queued",
    })
    .select("id")
    .single();

  if (memoryJob.error || !memoryJob.data?.id) {
    throw new Error(memoryJob.error?.message || "memory_job_enqueue_failed");
  }

  const memoryInsert = await args.db
    .from("ops_memory_items")
    .insert({
      restaurant_id: restaurantId,
      source_job_id: memoryJob.data.id,
      kind: "nora_operational_reminder",
      category: "operations",
      source: "nora",
      visibility: "internal",
      scope: "restaurant",
      service_date: isoDateOnly(runAt),
      event_time: runAt,
      title,
      summary: body,
      details: body,
      entity_type: sourceEntityType || null,
      entity_id: sourceEntityId || null,
      entity_label: safeStr(payload.entityLabel, 160) || null,
      confidence: 0.9,
      importance: Number(payload.importance || 3),
      redaction_level: 0,
      dedup_key: dedupKey,
      evidence: {
        source: "ops_scheduled_actions",
        scheduled_action_id: safeStr(args.job.id, 120),
        action_type: "reminder.create.v1",
        channel: "in_app",
      },
    })
    .select("id")
    .single();

  if (memoryInsert.error || !memoryInsert.data?.id) {
    throw new Error(memoryInsert.error?.message || "memory_item_insert_failed");
  }

  const notificationInsert = await args.db
    .from("ops_director_notifications")
    .insert({
      restaurant_id: restaurantId,
      channel: "in_app",
      status: "queued",
      priority: Number(payload.priority || 3),
      title,
      body,
      message: body,
      dedup_key: dedupKey,
      payload: {
        source: "ops_scheduled_actions",
        scheduled_action_id: safeStr(args.job.id, 120),
        memory_item_id: memoryInsert.data.id,
        action_type: "reminder.create.v1",
      },
    })
    .select("id")
    .single();

  if (notificationInsert.error) {
    throw new Error(notificationInsert.error.message || "director_notification_insert_failed");
  }

  return {
    reminderMemoryItemId: memoryInsert.data.id,
    notificationId: safeStr(notificationInsert.data?.id, 120) || null,
    channel: "in_app",
  };
}

async function runOneScheduledAction(args: {
  db: AnyDb;
  job: Record<string, unknown>;
  dryRun: boolean;
}) {
  const actionType = safeStr(args.job.action_type, 120);
  if (actionType === "menu.restore_item_fields.v1") {
    return runMenuRestoreItemFields(args);
  }

  if (actionType === "reminder.create.v1") {
    return runReminderCreate(args);
  }

  throw new Error(`unsupported_action_type:${actionType || "unknown"}`);
}

export async function runDueScheduledActions(args: RunDueScheduledActionsArgs) {
  const limit = clampLimit(args.limit);
  const workerId = safeStr(args.workerId, 80) || "scheduled-actions-runner";
  const now = new Date().toISOString();

  const { data, error } = await args.db
    .from("ops_scheduled_actions")
    .select("*")
    .in("status", ["queued", "failed"])
    .lte("run_at", now)
    .lt("attempts", 10)
    .order("run_at", { ascending: true })
    .limit(limit);

  if (error) throw error;

  const jobs = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  const results: Array<Record<string, unknown>> = [];

  for (const job of jobs) {
    const id = safeStr(job.id, 120);
    if (!id) continue;

    if (args.dryRun) {
      try {
        const result = await runOneScheduledAction({
          db: args.db,
          job,
          dryRun: true,
        });
        results.push({ id, ok: true, dryRun: true, result });
      } catch (error) {
        results.push({
          id,
          ok: false,
          dryRun: true,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      continue;
    }

    const attempts = Number(job.attempts || 0);
    const maxAttempts = Math.max(1, Number(job.max_attempts || 3));

    const locked = await args.db
      .from("ops_scheduled_actions")
      .update({
        status: "running",
        locked_at: new Date().toISOString(),
        locked_by: workerId,
        attempts: attempts + 1,
        error_message: null,
      })
      .eq("id", id)
      .in("status", ["queued", "failed"])
      .select("*")
      .maybeSingle();

    if (locked.error || !locked.data) {
      results.push({ id, ok: false, skipped: true, reason: "lock_failed" });
      continue;
    }

    try {
      const result = await runOneScheduledAction({
        db: args.db,
        job: locked.data as Record<string, unknown>,
        dryRun: false,
      });

      await args.db
        .from("ops_scheduled_actions")
        .update({
          status: "done",
          locked_at: null,
          locked_by: null,
          result: isPlainObject(result) ? result : { result },
          error_message: null,
        })
        .eq("id", id);

      results.push({ id, ok: true, dryRun: !!args.dryRun, result });
    } catch (error) {
      const nextStatus = attempts + 1 >= maxAttempts ? "failed" : "queued";
      const message = error instanceof Error ? error.message : String(error);

      await args.db
        .from("ops_scheduled_actions")
        .update({
          status: nextStatus,
          locked_at: null,
          locked_by: null,
          error_message: message,
          result: { failed_at: new Date().toISOString(), error: message },
        })
        .eq("id", id);

      results.push({ id, ok: false, error: message, nextStatus });
    }
  }

  return {
    ok: true,
    due: jobs.length,
    processed: results.length,
    results,
  };
}
