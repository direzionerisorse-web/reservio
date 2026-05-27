import "server-only";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type {
  PhoneCallAudit,
  PhoneCallAuditEvent,
  PhoneCallIntent,
  PhoneCallListFilters,
  PhoneCallReviewStatus,
} from "@/types/phone-call";
import {
  normalizeTenantPhoneRecordingPath,
  sanitizePhoneSearchQuery,
} from "@/lib/phone/phone-call-utils";

export class PhoneCallDbError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PhoneCallDbError";
  }
}

function adminClient() {
  const supabase = supabaseAdmin();
  if (!supabase) throw new PhoneCallDbError("Archivio telefonate non disponibile.");
  return supabase;
}

function assertRestaurantId(restaurantId: string | undefined | null) {
  if (!restaurantId) {
    throw new PhoneCallDbError("Ristorante mancante.");
  }
}

function stripPhoneSensitiveFields(row: PhoneCallAudit): PhoneCallAudit {
  const safe = { ...row };
  delete safe.recording_external_url;
  return safe as PhoneCallAudit;
}

export async function upsertPhoneCallFromWebhook(data: {
  restaurant_id: string;
  direction: "inbound" | "outbound";
  provider: string;
  provider_call_id: string;
  from_number: string | null;
  from_number_normalized: string | null;
  to_number: string | null;
  caller_name: string | null;
  started_at: string | null;
  ended_at: string | null;
  duration_seconds: number | null;
  recording_storage_path: string | null;
  recording_external_url: string | null;
  recording_status: string;
  consent_notice_played: boolean;
  consent_notice_text: string | null;
  detected_intent?: PhoneCallIntent;
  transcript_summary?: string | null;
}): Promise<{ id: string; created: boolean }> {
  assertRestaurantId(data.restaurant_id);
  if (!data.provider_call_id) {
    throw new PhoneCallDbError("Identificativo chiamata mancante.");
  }

  const supabase = adminClient();
  const { data: existing, error: findError } = await supabase
    .from("phone_call_audits")
    .select("id")
    .eq("restaurant_id", data.restaurant_id)
    .eq("provider", data.provider)
    .eq("provider_call_id", data.provider_call_id)
    .maybeSingle();

  if (findError) {
    throw new PhoneCallDbError("Controllo duplicato non riuscito.");
  }

  if (existing?.id) {
    const { error } = await supabase
      .from("phone_call_audits")
      .update({
        from_number: data.from_number,
        from_number_normalized: data.from_number_normalized,
        to_number: data.to_number,
        caller_name: data.caller_name,
        started_at: data.started_at,
        ended_at: data.ended_at,
        duration_seconds: data.duration_seconds,
        recording_storage_path: data.recording_storage_path,
        recording_external_url: data.recording_external_url,
        recording_status: data.recording_status,
        consent_notice_played: data.consent_notice_played,
        consent_notice_text: data.consent_notice_text,
        ...(data.detected_intent ? { detected_intent: data.detected_intent } : {}),
        ...(data.transcript_summary !== undefined
          ? { transcript_summary: data.transcript_summary }
          : {}),
      })
      .eq("id", existing.id)
      .eq("restaurant_id", data.restaurant_id);

    if (error) throw new PhoneCallDbError("Aggiornamento chiamata non riuscito.");
    return { id: existing.id, created: false };
  }

  const { data: inserted, error } = await supabase
    .from("phone_call_audits")
    .insert({
      ...data,
      transcription_status: "pending",
      detected_intent: data.detected_intent ?? "unknown",
      extracted_data: {},
      transcript_summary: data.transcript_summary ?? null,
      review_status: "to_review",
    })
    .select("id")
    .single();

  if (error || !inserted?.id) {
    throw new PhoneCallDbError("Salvataggio chiamata non riuscito.");
  }

  return { id: inserted.id, created: true };
}

export async function updatePhoneCallTranscription(params: {
  restaurantId: string;
  providerCallId: string;
  transcriptText: string;
  transcriptLanguage: string | null;
  transcriptSummary: string | null;
  detectedIntent: PhoneCallIntent;
  extractedData: Record<string, unknown>;
  confidenceScore: number | null;
}): Promise<{ id: string } | null> {
  assertRestaurantId(params.restaurantId);
  const supabase = adminClient();

  const { data: existing, error: findError } = await supabase
    .from("phone_call_audits")
    .select("id")
    .eq("restaurant_id", params.restaurantId)
    .eq("provider_call_id", params.providerCallId)
    .maybeSingle();

  if (findError) throw new PhoneCallDbError("Ricerca chiamata non riuscita.");
  if (!existing?.id) return null;

  const { error } = await supabase
    .from("phone_call_audits")
    .update({
      transcript_text: params.transcriptText,
      transcript_language: params.transcriptLanguage,
      transcript_summary: params.transcriptSummary,
      detected_intent: params.detectedIntent,
      extracted_data: params.extractedData,
      confidence_score: params.confidenceScore,
      transcription_status: "completed",
    })
    .eq("id", existing.id)
    .eq("restaurant_id", params.restaurantId);

  if (error) throw new PhoneCallDbError("Aggiornamento trascrizione non riuscito.");

  return { id: existing.id };
}

export async function listPhoneCalls(
  filters: PhoneCallListFilters,
  options: { limit?: number; offset?: number } = {},
): Promise<{ items: PhoneCallAudit[]; count: number }> {
  assertRestaurantId(filters.restaurant_id);
  const supabase = adminClient();
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 100);
  const offset = Math.max(options.offset ?? 0, 0);

  let query = supabase
    .from("phone_call_audits")
    .select("*", { count: "exact" })
    .eq("restaurant_id", filters.restaurant_id);

  if (filters.dateFrom) query = query.gte("created_at", filters.dateFrom);
  if (filters.dateTo) query = query.lte("created_at", filters.dateTo);
  if (filters.reviewStatus) query = query.eq("review_status", filters.reviewStatus);
  if (filters.detectedIntent) query = query.eq("detected_intent", filters.detectedIntent);

  const search = sanitizePhoneSearchQuery(filters.searchQuery);
  if (search) {
    query = query.or(
      `from_number.ilike.%${search}%,caller_name.ilike.%${search}%,transcript_text.ilike.%${search}%,transcript_summary.ilike.%${search}%`,
    );
  }

  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw new PhoneCallDbError("Lettura telefonate non riuscita.");

  return {
    items: ((data ?? []) as PhoneCallAudit[]).map(stripPhoneSensitiveFields),
    count: count ?? 0,
  };
}

export async function getPhoneCallById(
  id: string,
  restaurantId: string,
): Promise<PhoneCallAudit | null> {
  assertRestaurantId(restaurantId);
  const { data, error } = await adminClient()
    .from("phone_call_audits")
    .select("*")
    .eq("id", id)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();

  if (error) throw new PhoneCallDbError("Telefonata non leggibile.");
  return data ? stripPhoneSensitiveFields(data as PhoneCallAudit) : null;
}

export async function listPhoneCallAuditEvents(
  phoneCallAuditId: string,
  restaurantId: string,
): Promise<PhoneCallAuditEvent[]> {
  assertRestaurantId(restaurantId);
  const { data, error } = await adminClient()
    .from("phone_call_audit_events")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .eq("phone_call_audit_id", phoneCallAuditId)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) throw new PhoneCallDbError("Timeline telefonata non leggibile.");
  return (data ?? []) as PhoneCallAuditEvent[];
}

async function assertLinkedRowBelongsToRestaurant(
  table: "customers" | "reservations" | "event_inquiries",
  id: string | null | undefined,
  restaurantId: string,
) {
  if (id === undefined || id === null) return;

  const { data, error } = await adminClient()
    .from(table)
    .select("id")
    .eq("id", id)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();

  if (error || !data?.id) {
    throw new PhoneCallDbError("Collegamento non valido per questo ristorante.");
  }
}

export async function updatePhoneCallReview(params: {
  id: string;
  restaurantId: string;
  reviewStatus?: PhoneCallReviewStatus;
  customerId?: string | null;
  reservationId?: string | null;
  eventInquiryId?: string | null;
  transcriptSummary?: string | null;
  reviewedBy: string;
}) {
  assertRestaurantId(params.restaurantId);

  await assertLinkedRowBelongsToRestaurant(
    "customers",
    params.customerId,
    params.restaurantId,
  );
  await assertLinkedRowBelongsToRestaurant(
    "reservations",
    params.reservationId,
    params.restaurantId,
  );
  await assertLinkedRowBelongsToRestaurant(
    "event_inquiries",
    params.eventInquiryId,
    params.restaurantId,
  );

  const updateData: Record<string, unknown> = {
    reviewed_by: params.reviewedBy,
    reviewed_at: new Date().toISOString(),
  };

  if (params.reviewStatus !== undefined) updateData.review_status = params.reviewStatus;
  if (params.customerId !== undefined) updateData.customer_id = params.customerId;
  if (params.reservationId !== undefined) updateData.reservation_id = params.reservationId;
  if (params.eventInquiryId !== undefined) {
    updateData.event_inquiry_id = params.eventInquiryId;
  }
  if (params.transcriptSummary !== undefined) {
    updateData.transcript_summary = params.transcriptSummary;
  }

  const { error } = await adminClient()
    .from("phone_call_audits")
    .update(updateData)
    .eq("id", params.id)
    .eq("restaurant_id", params.restaurantId);

  if (error) throw new PhoneCallDbError("Aggiornamento telefonata non riuscito.");
}

export async function insertPhoneCallAuditEvent(
  data: Omit<PhoneCallAuditEvent, "id" | "created_at">,
) {
  assertRestaurantId(data.restaurant_id);
  const { error } = await adminClient().from("phone_call_audit_events").insert({
    restaurant_id: data.restaurant_id,
    phone_call_audit_id: data.phone_call_audit_id,
    event_type: data.event_type,
    payload: data.payload ?? {},
    created_by: data.created_by,
  });

  if (error) throw new PhoneCallDbError("Audit telefonata non salvato.");
}

export async function getSignedPhoneAudioUrl(
  restaurantId: string,
  recordingStoragePath: string | null,
  expiresInSeconds = 600,
): Promise<string | null> {
  assertRestaurantId(restaurantId);
  const safeRecordingStoragePath = normalizeTenantPhoneRecordingPath(
    restaurantId,
    recordingStoragePath,
  );
  if (!safeRecordingStoragePath) return null;

  const safeExpiresIn = Math.max(60, Math.min(expiresInSeconds, 900));
  const bucketName = process.env.PHONE_RECORDINGS_BUCKET || "phone-recordings";
  const { data, error } = await adminClient()
    .storage.from(bucketName)
    .createSignedUrl(safeRecordingStoragePath, safeExpiresIn);

  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}
