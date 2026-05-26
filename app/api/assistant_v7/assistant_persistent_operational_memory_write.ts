import { createClient } from "@supabase/supabase-js";
import { createHash } from "crypto";
import type { Database } from "@/lib/supabase/database.types";
import type { NoraPersistentOperationalDecision } from "./assistant_persistent_operational_decision";
import type { NoraPersistentOperationalMemoryCandidate } from "./assistant_persistent_operational_memory_candidate";
import type { NoraTemporalOperationalIntelligence } from "./assistant_temporal_operational_intelligence";
import type { NoraCorrectionCapture } from "./assistant_nora_correction_capture";
import type { NoraProviderStyleLearningCandidate } from "./assistant_nora_provider_learning";

type OpsMemoryJobInsert =
  Database["public"]["Tables"]["ops_memory_jobs"]["Insert"];
type OpsMemoryItemInsert =
  Database["public"]["Tables"]["ops_memory_items"]["Insert"];

export type NoraPersistentOperationalMemoryWriteResult = {
  attempted: boolean;
  saved: boolean;
  skipped: boolean;
  reason: string;
  duplicate: boolean;
  verified: boolean;
  verificationReason: string;
  memoryItemId: string | null;
  sourceJobId: string | null;
  dedupKey: string | null;
  verifiedMemoryKind: string | null;
  verifiedServiceDate: string | null;
  verifiedTitle: string | null;
  warning: string | null;
};

export type NoraCorrectionCaptureMemoryWriteResult =
  NoraPersistentOperationalMemoryWriteResult & {
    classification: NoraCorrectionCapture["classification"] | null;
    decision: NoraCorrectionCapture["decision"] | null;
  };

export type NoraProviderStyleLearningMemoryWriteResult =
  NoraPersistentOperationalMemoryWriteResult & {
    provider: string | null;
    model: string | null;
    styleSignature: string | null;
  };

export type NoraPersistentOperationalMemoryUserConfirmationAudit = {
  contract:
    | "confirmed_saved"
    | "duplicate_no_user_confirmation"
    | "skipped_no_user_confirmation"
    | "failed_no_user_confirmation";
  confirmationAllowed: boolean;
  confirmationEmitted: boolean;
  recoverableMemory: boolean;
  reason: string;
};

export function buildNoraPersistentOperationalMemoryConfirmationLine(args: {
  write: NoraPersistentOperationalMemoryWriteResult;
  candidate: NoraPersistentOperationalMemoryCandidate;
}) {
  if (!args.write.saved || !args.write.verified) return null;

  switch (args.candidate.decisionMode) {
    case "handover":
      return "L'ho lasciato in memoria operativa per il passaggio consegne, cosi il prossimo turno lo ritrova agganciato.";
    case "schedule":
      return "L'ho lasciato in memoria operativa del locale, cosi resta vivo al prossimo controllo.";
    case "close_now":
      return "L'ho lasciato in memoria operativa del locale, cosi non si perde mentre chiudiamo questo punto.";
    case "keep_under_watch":
      return "L'ho lasciato in memoria operativa del locale, cosi resta sotto presidio senza diventare rumore.";
    case "background":
    default:
      return "L'ho lasciato in memoria operativa del locale, cosi possiamo riprenderlo quando serve.";
  }
}

export function buildNoraPersistentOperationalMemoryUserConfirmationAudit(args: {
  write: NoraPersistentOperationalMemoryWriteResult;
  confirmationLine: string | null;
}): NoraPersistentOperationalMemoryUserConfirmationAudit {
  const confirmationEmitted = !!args.confirmationLine;

  if (args.write.saved && args.write.verified) {
    return {
      contract: "confirmed_saved",
      confirmationAllowed: true,
      confirmationEmitted,
      recoverableMemory: true,
      reason: confirmationEmitted
        ? "saved_memory_confirmed_to_user"
        : "saved_memory_without_user_confirmation",
    };
  }

  if (args.write.saved && !args.write.verified) {
    return {
      contract: "failed_no_user_confirmation",
      confirmationAllowed: false,
      confirmationEmitted,
      recoverableMemory: false,
      reason: args.write.verificationReason || "saved_memory_not_verified",
    };
  }

  if (args.write.duplicate) {
    return {
      contract: "duplicate_no_user_confirmation",
      confirmationAllowed: false,
      confirmationEmitted,
      recoverableMemory: args.write.verified,
      reason: args.write.verified
        ? "duplicate_existing_memory_not_announced_as_new_save"
        : args.write.verificationReason,
    };
  }

  if (args.write.warning || args.write.reason === "write_failed") {
    return {
      contract: "failed_no_user_confirmation",
      confirmationAllowed: false,
      confirmationEmitted,
      recoverableMemory: false,
      reason: args.write.warning || "memory_write_failed",
    };
  }

  return {
    contract: "skipped_no_user_confirmation",
    confirmationAllowed: false,
    confirmationEmitted,
    recoverableMemory: false,
    reason: args.write.reason || "memory_write_skipped",
  };
}

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";

const SUPABASE_SERVICE =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE ||
  "";

function emptyWriteResult(
  reason: string,
  extra?: Partial<NoraPersistentOperationalMemoryWriteResult>,
): NoraPersistentOperationalMemoryWriteResult {
  return {
    attempted: false,
    saved: false,
    skipped: true,
    reason,
    duplicate: false,
    verified: false,
    verificationReason: "not_attempted",
    memoryItemId: null,
    sourceJobId: null,
    dedupKey: null,
    verifiedMemoryKind: null,
    verifiedServiceDate: null,
    verifiedTitle: null,
    warning: null,
    ...extra,
  };
}

function sbAdminOrNull() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE) return null;

  return createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { headers: { "X-Client-Info": "wepax-nora-memory-write" } },
  });
}

function compactText(value: unknown, max = 500) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeDedupPart(value: unknown, max = 120) {
  return compactText(value, max).toLowerCase();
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

function getLocalISODate(d: Date = new Date()): string {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

function normalizeServiceDate(value?: string | null) {
  const raw = String(value || "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : getLocalISODate();
}

function confidenceScore(
  confidence: NoraPersistentOperationalMemoryCandidate["confidence"],
) {
  if (confidence === "high") return 0.86;
  if (confidence === "medium") return 0.62;
  return null;
}

function importanceScore(
  confidence: NoraPersistentOperationalMemoryCandidate["confidence"],
) {
  if (confidence === "high") return 4;
  if (confidence === "medium") return 3;
  return null;
}

function buildDedupKey(args: {
  restaurantId: string;
  serviceDate: string;
  candidate: NoraPersistentOperationalMemoryCandidate;
}) {
  const candidate = args.candidate;
  return [
    "nora_persistent_memory_v1",
    args.restaurantId,
    args.serviceDate,
    candidate.memoryKind || "unknown",
    candidate.priorityKind || "unknown",
    candidate.decisionMode || "unknown",
    normalizeDedupPart(candidate.title, 160),
    normalizeDedupPart(candidate.summary, 220),
  ].join("|");
}

function buildCorrectionDedupKey(args: {
  restaurantId: string;
  capture: NoraCorrectionCapture;
}) {
  return [
    "nora_correction_capture_v1",
    args.restaurantId,
    args.capture.memoryKind || "none",
    args.capture.classification,
    normalizeDedupPart(args.capture.summary, 220),
  ].join("|");
}

function buildProviderStyleLearningDedupKey(args: {
  restaurantId: string;
  candidate: NoraProviderStyleLearningCandidate;
}) {
  const monthKey = getLocalISODate().slice(0, 7);
  return [
    "nora_provider_style_learning_v1",
    args.restaurantId,
    monthKey,
    normalizeDedupPart(args.candidate.provider, 80),
    normalizeDedupPart(args.candidate.model, 120),
    normalizeDedupPart(args.candidate.styleSignature, 260),
  ].join("|");
}

async function enqueueNoraMemoryJob(args: {
  admin: ReturnType<typeof sbAdminOrNull>;
  restaurantId: string;
  sourceRef: string;
}) {
  if (!args.admin) throw new Error("missing_supabase_admin");

  const payload: OpsMemoryJobInsert = {
    restaurant_id: args.restaurantId,
    source_type: "nora.persistent_operational_decision",
    source_ref: stableUuidFromText(args.sourceRef),
    status: "queued",
  };

  const { data, error } = await args.admin
    .from("ops_memory_jobs")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    throw new Error(`memory_job_enqueue_failed: ${error.message}`);
  }

  const jobId = compactText(data?.id, 120);
  if (!jobId) throw new Error("memory_job_enqueue_failed: missing_job_id");

  return jobId;
}

async function enqueueNoraCorrectionMemoryJob(args: {
  admin: ReturnType<typeof sbAdminOrNull>;
  restaurantId: string;
  sourceRef: string;
}) {
  if (!args.admin) throw new Error("missing_supabase_admin");

  const payload: OpsMemoryJobInsert = {
    restaurant_id: args.restaurantId,
    source_type: "nora.user_correction_preference",
    source_ref: stableUuidFromText(args.sourceRef),
    status: "queued",
  };

  const { data, error } = await args.admin
    .from("ops_memory_jobs")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    throw new Error(`correction_memory_job_enqueue_failed: ${error.message}`);
  }

  const jobId = compactText(data?.id, 120);
  if (!jobId) {
    throw new Error("correction_memory_job_enqueue_failed: missing_job_id");
  }

  return jobId;
}

async function enqueueNoraProviderStyleLearningMemoryJob(args: {
  admin: ReturnType<typeof sbAdminOrNull>;
  restaurantId: string;
  sourceRef: string;
}) {
  if (!args.admin) throw new Error("missing_supabase_admin");

  const payload: OpsMemoryJobInsert = {
    restaurant_id: args.restaurantId,
    source_type: "nora.provider_style_learning",
    source_ref: stableUuidFromText(args.sourceRef),
    status: "queued",
  };

  const { data, error } = await args.admin
    .from("ops_memory_jobs")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    throw new Error(
      `provider_style_learning_memory_job_enqueue_failed: ${error.message}`,
    );
  }

  const jobId = compactText(data?.id, 120);
  if (!jobId) {
    throw new Error("provider_style_learning_memory_job_enqueue_failed: missing_job_id");
  }

  return jobId;
}

async function verifyNoraMemoryByDedupKey(args: {
  admin: ReturnType<typeof sbAdminOrNull>;
  restaurantId: string;
  dedupKey: string;
}) {
  if (!args.admin) {
    return {
      verified: false,
      verificationReason: "missing_supabase_admin",
      memoryItemId: null,
      sourceJobId: null,
      verifiedMemoryKind: null,
      verifiedServiceDate: null,
      verifiedTitle: null,
    };
  }

  const { data, error } = await args.admin
    .from("ops_memory_items")
    .select("id,source_job_id,kind,title,service_date")
    .eq("restaurant_id", args.restaurantId)
    .eq("dedup_key", args.dedupKey)
    .maybeSingle();

  if (error) {
    return {
      verified: false,
      verificationReason: `verification_lookup_failed: ${error.message}`,
      memoryItemId: null,
      sourceJobId: null,
      verifiedMemoryKind: null,
      verifiedServiceDate: null,
      verifiedTitle: null,
    };
  }

  const memoryItemId = compactText(data?.id, 120) || null;
  if (!memoryItemId) {
    return {
      verified: false,
      verificationReason: "verification_missing_memory_row",
      memoryItemId: null,
      sourceJobId: null,
      verifiedMemoryKind: null,
      verifiedServiceDate: null,
      verifiedTitle: null,
    };
  }

  return {
    verified: true,
    verificationReason: "verified_by_dedup_key",
    memoryItemId,
    sourceJobId: compactText(data?.source_job_id, 120) || null,
    verifiedMemoryKind: compactText(data?.kind, 120) || null,
    verifiedServiceDate: compactText(data?.service_date, 20) || null,
    verifiedTitle: compactText(data?.title, 220) || null,
  };
}

export async function writeNoraPersistentOperationalMemoryCandidateSoft(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
  serviceDate?: string | null;
  userMessage?: string | null;
  candidate: NoraPersistentOperationalMemoryCandidate;
  decision: NoraPersistentOperationalDecision;
  temporalIntelligence: NoraTemporalOperationalIntelligence;
}): Promise<NoraPersistentOperationalMemoryWriteResult> {
  const restaurantId = compactText(args.restaurantId, 120);
  if (!restaurantId) return emptyWriteResult("missing_restaurant_id");

  const candidate = args.candidate;
  if (!candidate.shouldRemember) {
    return emptyWriteResult(candidate.reason || "candidate_off");
  }

  if (candidate.confidence !== "high" && candidate.confidence !== "medium") {
    return emptyWriteResult("candidate_confidence_not_writable");
  }

  if (!candidate.memoryKind || !candidate.title || !candidate.summary) {
    return emptyWriteResult("candidate_incomplete");
  }

  const admin = sbAdminOrNull();
  if (!admin) return emptyWriteResult("missing_supabase_config");

  const serviceDate = normalizeServiceDate(args.serviceDate);
  const dedupKey = buildDedupKey({
    restaurantId,
    serviceDate,
    candidate,
  });

  try {
    const existing = await admin
      .from("ops_memory_items")
      .select("id,source_job_id")
      .eq("restaurant_id", restaurantId)
      .eq("dedup_key", dedupKey)
      .maybeSingle();

    if (existing.error) {
      throw new Error(`memory_dedupe_lookup_failed: ${existing.error.message}`);
    }

    const existingId = compactText(existing.data?.id, 120);
    if (existingId) {
      const verification = await verifyNoraMemoryByDedupKey({
        admin,
        restaurantId,
        dedupKey,
      });

      return {
        attempted: true,
        saved: false,
        skipped: true,
        reason: "duplicate_dedup_key",
        duplicate: true,
        verified: verification.verified,
        verificationReason: verification.verificationReason,
        memoryItemId: verification.memoryItemId || existingId,
        sourceJobId:
          verification.sourceJobId ||
          compactText(existing.data?.source_job_id, 120) ||
          null,
        dedupKey,
        verifiedMemoryKind: verification.verifiedMemoryKind,
        verifiedServiceDate: verification.verifiedServiceDate,
        verifiedTitle: verification.verifiedTitle,
        warning: null,
      };
    }

    const sourceJobId = await enqueueNoraMemoryJob({
      admin,
      restaurantId,
      sourceRef: dedupKey,
    });

    const evidence: NonNullable<OpsMemoryItemInsert["evidence"]> = {
      source: "nora",
      version: 1,
      session_id: compactText(args.sessionId, 160) || null,
      user_message: compactText(args.userMessage, 500) || null,
      candidate_reason: candidate.reason,
      candidate_confidence: candidate.confidence,
      priority_kind: candidate.priorityKind,
      decision_mode: candidate.decisionMode,
      decision_line: args.decision.decisionLine,
      owner_line: args.decision.ownerLine,
      checkpoint_line: args.decision.checkpointLine,
      temporal_horizon_focus: args.temporalIntelligence.horizonFocus,
      temporal_immediate_line: args.temporalIntelligence.immediateLine,
      temporal_present_line: args.temporalIntelligence.presentLine,
      temporal_future_line: args.temporalIntelligence.futureLine,
      persistent_priority_line:
        args.temporalIntelligence.persistentPriorityLine,
      persistent_priority_next_line:
        args.temporalIntelligence.persistentPriorityNextLine,
    };

    const payload: OpsMemoryItemInsert = {
      restaurant_id: restaurantId,
      service_date: serviceDate,
      category: "operations",
      kind: candidate.memoryKind,
      title: candidate.title,
      summary: candidate.summary,
      details: candidate.details,
      source: "nora",
      source_job_id: sourceJobId,
      confidence: confidenceScore(candidate.confidence),
      importance: importanceScore(candidate.confidence),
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

    if (error) {
      throw new Error(`memory_item_insert_failed: ${error.message}`);
    }

    const verification = await verifyNoraMemoryByDedupKey({
      admin,
      restaurantId,
      dedupKey,
    });

    return {
      attempted: true,
      saved: true,
      skipped: false,
      reason: "saved",
      duplicate: false,
      verified: verification.verified,
      verificationReason: verification.verificationReason,
      memoryItemId:
        verification.memoryItemId || compactText(data?.id, 120) || null,
      sourceJobId,
      dedupKey,
      verifiedMemoryKind: verification.verifiedMemoryKind,
      verifiedServiceDate: verification.verifiedServiceDate,
      verifiedTitle: verification.verifiedTitle,
      warning: null,
    };
  } catch (err) {
    const warning =
      err instanceof Error ? err.message : "persistent_memory_write_failed";
    console.warn("[nora persistent memory] write failed", warning);
    return emptyWriteResult("write_failed", {
      attempted: true,
      dedupKey,
      warning,
    });
  }
}

function correctionEmptyWriteResult(
  reason: string,
  capture?: NoraCorrectionCapture | null,
  extra?: Partial<NoraPersistentOperationalMemoryWriteResult>,
): NoraCorrectionCaptureMemoryWriteResult {
  return {
    ...emptyWriteResult(reason, extra),
    classification: capture?.classification || null,
    decision: capture?.decision || null,
  };
}

function correctionConfidenceScore(confidence: NoraCorrectionCapture["confidence"]) {
  if (confidence === "high") return 0.9;
  if (confidence === "medium") return 0.68;
  if (confidence === "low") return 0.45;
  return null;
}

function correctionImportanceScore(
  classification: NoraCorrectionCapture["classification"],
) {
  if (classification === "forbidden_phrase") return 5;
  if (
    classification === "procedure_preference" ||
    classification === "event_flow_rule" ||
    classification === "customer_reply_standard"
  ) {
    return 4;
  }
  return 3;
}

export function buildNoraCorrectionCaptureConfirmationLine(args: {
  write: NoraCorrectionCaptureMemoryWriteResult;
  capture: NoraCorrectionCapture;
}) {
  if (!args.write.saved || !args.write.verified) return null;

  switch (args.capture.memoryKind) {
    case "nora_forbidden_phrase":
      return "Ricevuto. L'ho salvato tra le frasi e i modi da evitare per questo locale.";
    case "nora_procedure_preference":
      return "Ricevuto. L'ho salvato come preferenza di procedura del locale.";
    case "nora_local_preference":
      return "Ricevuto. L'ho salvato come preferenza del locale.";
    case "nora_style_preference":
    default:
      return "Ricevuto. L'ho salvato come preferenza di stile per Nora in questo locale.";
  }
}

export async function writeNoraCorrectionCaptureMemorySoft(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
  userMessage?: string | null;
  capture: NoraCorrectionCapture;
}): Promise<NoraCorrectionCaptureMemoryWriteResult> {
  const restaurantId = compactText(args.restaurantId, 120);
  const capture = args.capture;

  if (!restaurantId) return correctionEmptyWriteResult("missing_restaurant_id", capture);

  if (!capture.shouldUse) {
    return correctionEmptyWriteResult(capture.reason || "capture_off", capture);
  }

  if (capture.decision !== "persistent_candidate") {
    return correctionEmptyWriteResult(
      capture.reason || `capture_${capture.decision}`,
      capture,
    );
  }

  if (!capture.memoryKind || !capture.title || !capture.summary) {
    return correctionEmptyWriteResult("capture_incomplete", capture);
  }

  if (capture.blockedRegulated) {
    return correctionEmptyWriteResult("regulated_memory_blocked", capture);
  }

  const admin = sbAdminOrNull();
  if (!admin) return correctionEmptyWriteResult("missing_supabase_config", capture);

  const dedupKey = buildCorrectionDedupKey({ restaurantId, capture });

  try {
    const existing = await admin
      .from("ops_memory_items")
      .select("id,source_job_id")
      .eq("restaurant_id", restaurantId)
      .eq("dedup_key", dedupKey)
      .maybeSingle();

    if (existing.error) {
      throw new Error(
        `correction_memory_dedupe_lookup_failed: ${existing.error.message}`,
      );
    }

    const existingId = compactText(existing.data?.id, 120);
    if (existingId) {
      const verification = await verifyNoraMemoryByDedupKey({
        admin,
        restaurantId,
        dedupKey,
      });

      return {
        attempted: true,
        saved: false,
        skipped: true,
        reason: "duplicate_dedup_key",
        duplicate: true,
        verified: verification.verified,
        verificationReason: verification.verificationReason,
        memoryItemId: verification.memoryItemId || existingId,
        sourceJobId:
          verification.sourceJobId ||
          compactText(existing.data?.source_job_id, 120) ||
          null,
        dedupKey,
        verifiedMemoryKind: verification.verifiedMemoryKind,
        verifiedServiceDate: verification.verifiedServiceDate,
        verifiedTitle: verification.verifiedTitle,
        warning: null,
        classification: capture.classification,
        decision: capture.decision,
      };
    }

    const sourceJobId = await enqueueNoraCorrectionMemoryJob({
      admin,
      restaurantId,
      sourceRef: dedupKey,
    });

    const evidence: NonNullable<OpsMemoryItemInsert["evidence"]> = {
      source: "nora",
      version: 1,
      status: "approved",
      memory_family: "nora_user_correction_style_preference",
      session_id: compactText(args.sessionId, 160) || null,
      user_message: compactText(args.userMessage, 500) || null,
      classification: capture.classification,
      decision: capture.decision,
      reason: capture.reason,
      extracted_preference: capture.extractedPreference,
      blocked_regulated: capture.blockedRegulated,
      needs_owner_confirmation: capture.needsOwnerConfirmation,
    };

    const payload: OpsMemoryItemInsert = {
      restaurant_id: restaurantId,
      category: "operations",
      kind: capture.memoryKind,
      title: capture.title,
      summary: capture.summary,
      details: capture.details,
      source: "nora",
      source_job_id: sourceJobId,
      confidence: correctionConfidenceScore(capture.confidence),
      importance: correctionImportanceScore(capture.classification),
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

    if (error) {
      throw new Error(`correction_memory_item_insert_failed: ${error.message}`);
    }

    const verification = await verifyNoraMemoryByDedupKey({
      admin,
      restaurantId,
      dedupKey,
    });

    return {
      attempted: true,
      saved: true,
      skipped: false,
      reason: "saved",
      duplicate: false,
      verified: verification.verified,
      verificationReason: verification.verificationReason,
      memoryItemId:
        verification.memoryItemId || compactText(data?.id, 120) || null,
      sourceJobId,
      dedupKey,
      verifiedMemoryKind: verification.verifiedMemoryKind,
      verifiedServiceDate: verification.verifiedServiceDate,
      verifiedTitle: verification.verifiedTitle,
      warning: null,
      classification: capture.classification,
      decision: capture.decision,
    };
  } catch (err) {
    const warning =
      err instanceof Error ? err.message : "correction_memory_write_failed";
    console.warn("[nora correction memory] write failed", warning);
    return correctionEmptyWriteResult("write_failed", capture, {
      attempted: true,
      dedupKey,
      warning,
    });
  }
}

function providerStyleLearningEmptyWriteResult(
  reason: string,
  candidate: NoraProviderStyleLearningCandidate,
  extra?: Partial<NoraProviderStyleLearningMemoryWriteResult>,
): NoraProviderStyleLearningMemoryWriteResult {
  return {
    ...emptyWriteResult(reason, extra),
    provider: candidate.provider,
    model: candidate.model,
    styleSignature: candidate.styleSignature,
  };
}

export async function writeNoraProviderStyleLearningMemorySoft(args: {
  restaurantId?: string | null;
  sessionId?: string | null;
  candidate: NoraProviderStyleLearningCandidate;
}): Promise<NoraProviderStyleLearningMemoryWriteResult> {
  const restaurantId = compactText(args.restaurantId, 120);
  const candidate = args.candidate;

  if (!restaurantId) {
    return providerStyleLearningEmptyWriteResult(
      "missing_restaurant_id",
      candidate,
    );
  }

  if (!candidate.shouldUse || !candidate.shouldPersist) {
    return providerStyleLearningEmptyWriteResult(
      candidate.reason || "provider_style_learning_off",
      candidate,
    );
  }

  if (
    !candidate.provider ||
    !candidate.model ||
    !candidate.styleSignature ||
    !candidate.title ||
    !candidate.summary
  ) {
    return providerStyleLearningEmptyWriteResult(
      "provider_style_learning_incomplete",
      candidate,
    );
  }

  if (candidate.blockedRegulated) {
    return providerStyleLearningEmptyWriteResult(
      "provider_style_learning_blocked_regulated",
      candidate,
    );
  }

  const admin = sbAdminOrNull();
  if (!admin) {
    return providerStyleLearningEmptyWriteResult(
      "missing_supabase_config",
      candidate,
    );
  }

  const dedupKey = buildProviderStyleLearningDedupKey({
    restaurantId,
    candidate,
  });

  try {
    const existing = await admin
      .from("ops_memory_items")
      .select("id,source_job_id")
      .eq("restaurant_id", restaurantId)
      .eq("dedup_key", dedupKey)
      .maybeSingle();

    if (existing.error) {
      throw new Error(
        `provider_style_learning_dedupe_lookup_failed: ${existing.error.message}`,
      );
    }

    const existingId = compactText(existing.data?.id, 120);
    if (existingId) {
      const verification = await verifyNoraMemoryByDedupKey({
        admin,
        restaurantId,
        dedupKey,
      });

      return {
        attempted: true,
        saved: false,
        skipped: true,
        reason: "duplicate_dedup_key",
        duplicate: true,
        verified: verification.verified,
        verificationReason: verification.verificationReason,
        memoryItemId: verification.memoryItemId || existingId,
        sourceJobId:
          verification.sourceJobId ||
          compactText(existing.data?.source_job_id, 120) ||
          null,
        dedupKey,
        verifiedMemoryKind: verification.verifiedMemoryKind,
        verifiedServiceDate: verification.verifiedServiceDate,
        verifiedTitle: verification.verifiedTitle,
        warning: null,
        provider: candidate.provider,
        model: candidate.model,
        styleSignature: candidate.styleSignature,
      };
    }

    const sourceJobId = await enqueueNoraProviderStyleLearningMemoryJob({
      admin,
      restaurantId,
      sourceRef: dedupKey,
    });

    const evidence: NonNullable<OpsMemoryItemInsert["evidence"]> = {
      source: "nora",
      version: 1,
      status: "approved",
      memory_family: "nora_provider_style_learning",
      session_id: compactText(args.sessionId, 160) || null,
      provider: candidate.provider,
      model: candidate.model,
      style_signature: candidate.styleSignature,
      traits: candidate.traits,
      blocked_regulated: candidate.blockedRegulated,
      raw_provider_text_stored: false,
      user_message_stored: false,
      scope_note: "style_only_no_customer_data_no_regulated_truth",
    };

    const payload: OpsMemoryItemInsert = {
      restaurant_id: restaurantId,
      category: "operations",
      kind: "nora_style_preference",
      title: candidate.title,
      summary: candidate.summary,
      details: candidate.details,
      source: "nora",
      source_job_id: sourceJobId,
      confidence: 0.58,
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

    if (error) {
      throw new Error(
        `provider_style_learning_memory_insert_failed: ${error.message}`,
      );
    }

    const verification = await verifyNoraMemoryByDedupKey({
      admin,
      restaurantId,
      dedupKey,
    });

    return {
      attempted: true,
      saved: true,
      skipped: false,
      reason: "saved",
      duplicate: false,
      verified: verification.verified,
      verificationReason: verification.verificationReason,
      memoryItemId:
        verification.memoryItemId || compactText(data?.id, 120) || null,
      sourceJobId,
      dedupKey,
      verifiedMemoryKind: verification.verifiedMemoryKind,
      verifiedServiceDate: verification.verifiedServiceDate,
      verifiedTitle: verification.verifiedTitle,
      warning: null,
      provider: candidate.provider,
      model: candidate.model,
      styleSignature: candidate.styleSignature,
    };
  } catch (err) {
    const warning =
      err instanceof Error
        ? err.message
        : "provider_style_learning_memory_write_failed";
    console.warn("[nora provider style learning] write failed", warning);
    return providerStyleLearningEmptyWriteResult("write_failed", candidate, {
      attempted: true,
      dedupKey,
      warning,
    });
  }
}
