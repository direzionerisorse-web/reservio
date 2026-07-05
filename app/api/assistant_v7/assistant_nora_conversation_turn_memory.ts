import { createHash } from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { sanitizeUiContext } from "./assistant_ui_context";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import type {
  NoraLocalOperationalRecentTurn,
  NoraLocalOperationalSnapshot,
} from "./assistant_local_operational_memory";

type OpsMemoryJobInsert =
  Database["public"]["Tables"]["ops_memory_jobs"]["Insert"];
type OpsMemoryItemInsert =
  Database["public"]["Tables"]["ops_memory_items"]["Insert"];

export type NoraConversationTurnMemoryWriteResult = {
  attempted: boolean;
  saved: boolean;
  skipped: boolean;
  reason: string;
  dedupKey: string | null;
  memoryItemId: string | null;
  warning: string | null;
};

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";

const SUPABASE_SERVICE =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE ||
  "";

function sbAdminOrNull() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE) return null;

  return createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { headers: { "X-Client-Info": "wepax-nora-turn-memory" } },
  });
}

function compactText(value: unknown, max = 500) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown, max = 240) {
  return compactText(value, max)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function stableUuidFromText(value: unknown) {
  const hex = createHash("sha256")
    .update(String(value || "empty"), "utf8")
    .digest("hex");
  const variantByte = (parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80;
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `${variantByte.toString(16).padStart(2, "0")}${hex.slice(18, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

function getLocalISODate(d: Date = new Date()) {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

function emptyWriteResult(
  reason: string,
  extra?: Partial<NoraConversationTurnMemoryWriteResult>,
): NoraConversationTurnMemoryWriteResult {
  return {
    attempted: false,
    saved: false,
    skipped: true,
    reason,
    dedupKey: null,
    memoryItemId: null,
    warning: null,
    ...extra,
  };
}

function inferTurnDomain(args: {
  userMessage?: string | null;
  uiContext?: AssistantUiContext | null;
  recentTurn?: NoraLocalOperationalRecentTurn | null;
  snapshot?: NoraLocalOperationalSnapshot | null;
  turnIntentDomain?: string | null;
}) {
  const turnIntentDomain = compactText(args.turnIntentDomain, 120);
  if (turnIntentDomain) return turnIntentDomain;

  const text = normalizeText(
    [
      args.userMessage,
      args.uiContext?.pathname,
      args.uiContext?.pageKey,
      args.uiContext?.moduleKey,
      args.recentTurn?.currentIntent,
      args.recentTurn?.currentPriority,
      args.snapshot?.taskKind,
      args.snapshot?.taskDomain,
    ]
      .filter(Boolean)
      .join(" "),
    900,
  );

  if (/\b(event|eventi|festa|feste|preventiv|banchett|compleanno)\b/.test(text)) {
    return "events";
  }
  if (/\b(prenot|tavol|sala|check in|arriv|cliente|clienti)\b/.test(text)) {
    return "front_office";
  }
  if (/\b(staff|turn|squadra|repart|ordine di servizio)\b/.test(text)) {
    return "staff";
  }
  if (/\b(menu|carta|piatt|prezz|allergen|food cost)\b/.test(text)) {
    return "menu";
  }
  if (/\b(haccp|temperatur|pulizi|sanific)\b/.test(text)) {
    return "haccp";
  }
  if (/\b(riordin|fornitor|scort|magazz)\b/.test(text)) {
    return "reorders";
  }
  if (/\b(servizio|briefing|debrief|apertura|chiusura|director)\b/.test(text)) {
    return "operations";
  }
  return "conversation";
}

function hasUsefulTurnSignals(args: {
  userMessage?: string | null;
  assistantAnswer?: string | null;
  recentTurn?: NoraLocalOperationalRecentTurn | null;
  snapshot?: NoraLocalOperationalSnapshot | null;
}) {
  const userMessage = compactText(args.userMessage, 240);
  const assistantAnswer = compactText(args.assistantAnswer, 240);
  if (userMessage.length < 3 || assistantAnswer.length < 8) return false;

  const signalCount = [
    args.recentTurn?.currentIntent,
    args.recentTurn?.currentPriority,
    args.recentTurn?.lastMicroGoal,
    args.recentTurn?.lastRecommendedNextStep,
    args.snapshot?.taskKind,
    args.snapshot?.taskDomain,
    args.snapshot?.currentStep,
    args.snapshot?.nextUsefulAction,
    args.snapshot?.primaryPendingQuestion,
  ]
    .map((item) => compactText(item, 160))
    .filter(Boolean).length;

  const operationalText = normalizeText(`${userMessage} ${assistantAnswer}`, 500);
  const operationalSignal =
    /\b(prenot|tavol|sala|servizio|cliente|event|festa|preventiv|menu|staff|turn|haccp|riordin|ordine|briefing|debrief|apri|prepara|salva|conferma)\b/.test(
      operationalText,
    );

  return signalCount >= 2 || operationalSignal;
}

function buildTurnDedupKey(args: {
  restaurantId: string;
  sessionId?: string | null;
  serviceDate: string;
  domain: string;
  userMessage?: string | null;
}) {
  const sessionPart = normalizeText(args.sessionId || "no_session", 120);
  const userPart = normalizeText(args.userMessage, 180);
  const hourBucket = new Date().toISOString().slice(0, 13);
  return [
    "nora_recent_conversation_turn_v1",
    args.restaurantId,
    args.serviceDate,
    sessionPart,
    args.domain,
    hourBucket,
    userPart,
  ].join("|");
}

async function enqueueConversationTurnJob(args: {
  admin: ReturnType<typeof sbAdminOrNull>;
  restaurantId: string;
  dedupKey: string;
}) {
  if (!args.admin) throw new Error("missing_supabase_admin");

  const payload: OpsMemoryJobInsert = {
    restaurant_id: args.restaurantId,
    source_type: "nora.recent_conversation_turn",
    source_ref: stableUuidFromText(args.dedupKey),
    status: "queued",
  };

  const { data, error } = await args.admin
    .from("ops_memory_jobs")
    .insert(payload)
    .select("id")
    .single();

  if (error) throw new Error(`turn_memory_job_enqueue_failed: ${error.message}`);
  const jobId = compactText(data?.id, 120);
  if (!jobId) throw new Error("turn_memory_job_enqueue_failed: missing_job_id");
  return jobId;
}

export async function writeNoraRecentConversationTurnMemorySoft(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
  userMessage?: string | null;
  assistantAnswer?: string | null;
  uiContext?: AssistantUiContext | null;
  recentTurn?: NoraLocalOperationalRecentTurn | null;
  snapshot?: NoraLocalOperationalSnapshot | null;
  turnIntentDomain?: string | null;
}): Promise<NoraConversationTurnMemoryWriteResult> {
  const restaurantId = compactText(args.restaurantId, 120);
  if (!restaurantId) return emptyWriteResult("missing_restaurant_id");

  if (
    !hasUsefulTurnSignals({
      userMessage: args.userMessage,
      assistantAnswer: args.assistantAnswer,
      recentTurn: args.recentTurn,
      snapshot: args.snapshot,
    })
  ) {
    return emptyWriteResult("turn_not_operational_enough");
  }

  const admin = sbAdminOrNull();
  if (!admin) return emptyWriteResult("missing_supabase_config");

  const uiContext = sanitizeUiContext(args.uiContext ?? null);
  const serviceDate = getLocalISODate();
  const domain = inferTurnDomain({
    userMessage: args.userMessage,
    uiContext,
    recentTurn: args.recentTurn ?? null,
    snapshot: args.snapshot ?? null,
    turnIntentDomain: args.turnIntentDomain ?? null,
  });
  const dedupKey = buildTurnDedupKey({
    restaurantId,
    sessionId: args.sessionId,
    serviceDate,
    domain,
    userMessage: args.userMessage,
  });

  try {
    const existing = await admin
      .from("ops_memory_items")
      .select("id")
      .eq("restaurant_id", restaurantId)
      .eq("dedup_key", dedupKey)
      .maybeSingle();

    if (existing.error) {
      throw new Error(`turn_memory_dedupe_lookup_failed: ${existing.error.message}`);
    }

    const existingId = compactText(existing.data?.id, 120);
    if (existingId) {
      return {
        attempted: true,
        saved: false,
        skipped: true,
        reason: "duplicate_dedup_key",
        dedupKey,
        memoryItemId: existingId,
        warning: null,
      };
    }

    const sourceJobId = await enqueueConversationTurnJob({
      admin,
      restaurantId,
      dedupKey,
    });
    const title = `Filo Nora ${domain}`;
    const summaryParts = [
      compactText(args.recentTurn?.currentPriority, 120),
      compactText(args.recentTurn?.lastRecommendedNextStep, 180),
      compactText(args.snapshot?.nextUsefulAction, 180),
      compactText(args.snapshot?.primaryPendingQuestion, 180),
    ].filter(Boolean);
    const summary =
      summaryParts[0] ||
      compactText(args.assistantAnswer, 220) ||
      "Turno recente Nora";
    const details = [
      args.userMessage ? `Utente: ${compactText(args.userMessage, 320)}` : "",
      args.assistantAnswer
        ? `Nora: ${compactText(args.assistantAnswer, 360)}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const evidence: NonNullable<OpsMemoryItemInsert["evidence"]> = {
      source: "nora",
      version: 1,
      status: "active",
      memory_family: "nora_recent_conversation_turn",
      session_id: compactText(args.sessionId, 160) || null,
      domain,
      ui_context: {
        pathname: uiContext?.pathname || null,
        page_key: uiContext?.pageKey || null,
        module_key: uiContext?.moduleKey || null,
        source: uiContext?.source || null,
      },
      recent_turn: args.recentTurn ?? null,
      operational_snapshot: args.snapshot ?? null,
      user_message_stored: true,
      assistant_lead_stored: true,
      scope_note: "short_operational_continuity_no_customer_message_no_external_action",
    };

    const payload: OpsMemoryItemInsert = {
      restaurant_id: restaurantId,
      service_date: serviceDate,
      category: "operations",
      kind: "nora_recent_conversation_turn",
      title,
      summary,
      details,
      source: "nora",
      source_job_id: sourceJobId,
      confidence: 0.56,
      importance: 2,
      visibility: "ops",
      scope: "restaurant",
      dedup_key: dedupKey,
      evidence,
    };

    const { data, error } = await admin
      .from("ops_memory_items")
      .insert(payload)
      .select("id")
      .single();

    if (error) throw new Error(`turn_memory_insert_failed: ${error.message}`);

    return {
      attempted: true,
      saved: true,
      skipped: false,
      reason: "saved",
      dedupKey,
      memoryItemId: compactText(data?.id, 120) || null,
      warning: null,
    };
  } catch (err) {
    const warning =
      err instanceof Error ? err.message : "turn_memory_write_failed";
    console.warn("[nora recent turn memory] write failed", warning);
    return emptyWriteResult("write_failed", {
      attempted: true,
      dedupKey,
      warning,
    });
  }
}
