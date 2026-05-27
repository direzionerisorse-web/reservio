import { NextRequest, NextResponse } from "next/server";

import {
  insertPhoneCallAuditEvent,
  upsertPhoneCallFromWebhook,
} from "@/lib/phone/phone-call-db.server";
import { verifyPhoneWebhookSecret } from "@/lib/phone/phone-call-context.server";
import {
  isUuid,
  normalizePhoneNumber,
  normalizeTenantPhoneRecordingPath,
  safePhoneText,
} from "@/lib/phone/phone-call-utils";
import type {
  PhoneCallDirection,
  PhoneCallProvider,
  PhoneCallRecordingStatus,
} from "@/types/phone-call";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const providers: PhoneCallProvider[] = [
  "asterisk",
  "twilio",
  "sip",
  "manual",
  "unknown",
];
const recordingStatuses: PhoneCallRecordingStatus[] = [
  "pending",
  "recording",
  "completed",
  "failed",
  "deleted",
];

function parseIsoDate(value: unknown): string | null {
  const text = safePhoneText(value, 80);
  if (!text) return null;
  const time = Date.parse(text);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function parseDuration(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed);
}

function parsePayload(body: Record<string, unknown>) {
  const restaurantId = safePhoneText(body.restaurant_id, 80);
  const provider = safePhoneText(body.provider, 40) as PhoneCallProvider;
  const providerCallId = safePhoneText(body.provider_call_id, 200);
  const recordingStatus = safePhoneText(
    body.recording_status,
    40,
  ) as PhoneCallRecordingStatus;
  const direction = safePhoneText(body.direction, 40) as PhoneCallDirection;

  if (!isUuid(restaurantId) || !providerCallId || !providers.includes(provider)) {
    return null;
  }

  const rawRecordingPath = safePhoneText(body.recording_storage_path, 700);
  const recordingStoragePath = rawRecordingPath
    ? normalizeTenantPhoneRecordingPath(restaurantId, rawRecordingPath)
    : null;

  if (rawRecordingPath && !recordingStoragePath) {
    return null;
  }

  return {
    restaurant_id: restaurantId,
    direction: (direction === "outbound" ? "outbound" : "inbound") as PhoneCallDirection,
    provider,
    provider_call_id: providerCallId,
    from_number: safePhoneText(body.from_number, 50) || null,
    to_number: safePhoneText(body.to_number, 50) || null,
    caller_name: safePhoneText(body.caller_name, 200) || null,
    started_at: parseIsoDate(body.started_at),
    ended_at: parseIsoDate(body.ended_at),
    duration_seconds: parseDuration(body.duration_seconds),
    recording_storage_path: recordingStoragePath,
    recording_external_url: safePhoneText(body.recording_external_url, 1200) || null,
    recording_status: recordingStatuses.includes(recordingStatus)
      ? recordingStatus
      : "pending",
    consent_notice_played: body.consent_notice_played === true,
    consent_notice_text: safePhoneText(body.consent_notice_text, 1000) || null,
  };
}

export async function POST(request: NextRequest) {
  try {
    if (!verifyPhoneWebhookSecret(request.headers.get("x-webhook-secret"))) {
      return NextResponse.json({ ok: false, error: "Non autorizzato." }, { status: 401 });
    }

    const rawBody = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!rawBody) {
      return NextResponse.json({ ok: false, error: "Dati mancanti." }, { status: 400 });
    }

    const payload = parsePayload(rawBody);
    if (!payload) {
      return NextResponse.json({ ok: false, error: "Dati chiamata non validi." }, { status: 400 });
    }

    const fromNumberNormalized = normalizePhoneNumber(payload.from_number);
    const { id, created } = await upsertPhoneCallFromWebhook({
      ...payload,
      from_number_normalized: fromNumberNormalized,
    });

    await insertPhoneCallAuditEvent({
      restaurant_id: payload.restaurant_id,
      phone_call_audit_id: id,
      event_type: created ? "webhook_call_inserted" : "webhook_call_updated",
      payload: {
        provider: payload.provider,
        provider_call_id: payload.provider_call_id,
        from_number_normalized: fromNumberNormalized,
        recording_status: payload.recording_status,
        consent_notice_played: payload.consent_notice_played,
      },
      created_by: null,
    });

    return NextResponse.json({ ok: true, id, created }, { status: created ? 201 : 200 });
  } catch (error) {
    console.error("[PHONE_WEBHOOK_CALL_ENDED]", error);
    return NextResponse.json(
      { ok: false, error: "Telefonata non registrata." },
      { status: 500 },
    );
  }
}
