import { NextRequest, NextResponse } from "next/server";

import {
  insertPhoneCallAuditEvent,
  upsertPhoneCallFromWebhook,
} from "@/lib/phone/phone-call-db.server";
import {
  getAndroidBridgeTokenFromHeaders,
  resolvePhoneAndroidBridgeDevice,
} from "@/lib/phone/phone-android-bridge.server";
import { normalizePhoneNumber, safePhoneText } from "@/lib/phone/phone-call-utils";
import type { PhoneCallDirection, PhoneCallIntent } from "@/types/phone-call";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type AndroidCallType = "incoming" | "outgoing" | "missed" | "rejected" | "unknown";

function parseIsoDate(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  const text = safePhoneText(value, 80);
  if (!text) return null;
  if (/^\d{10,13}$/.test(text)) {
    const numeric = Number(text);
    const millis = text.length === 10 ? numeric * 1000 : numeric;
    const date = new Date(millis);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  const time = Date.parse(text);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function parseDuration(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed);
}

function parseCallType(value: unknown): AndroidCallType {
  const text = safePhoneText(value, 40).toLowerCase();
  if (
    text === "incoming" ||
    text === "outgoing" ||
    text === "missed" ||
    text === "rejected"
  ) {
    return text;
  }
  return "unknown";
}

function buildProviderCallId(params: {
  deviceId: string;
  callLogId: string;
  startedAt: string | null;
  phoneNumberNormalized: string | null;
  callType: AndroidCallType;
}) {
  const stablePart =
    params.callLogId ||
    [
      params.startedAt ?? "unknown-time",
      params.phoneNumberNormalized ?? "unknown-number",
      params.callType,
    ].join(":");

  return `android:${params.deviceId}:${stablePart}`.slice(0, 200);
}

function buildSummary(callType: AndroidCallType, phoneNumber: string | null) {
  if (callType === "missed" || callType === "rejected") {
    return `Chiamata persa da ${phoneNumber || "numero non disponibile"}.`;
  }
  if (callType === "outgoing") {
    return `Chiamata in uscita verso ${phoneNumber || "numero non disponibile"}.`;
  }
  return `Chiamata ricevuta da ${phoneNumber || "numero non disponibile"}.`;
}

export async function POST(request: NextRequest) {
  try {
    const token = getAndroidBridgeTokenFromHeaders(request.headers);
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;

    if (!body) {
      return NextResponse.json({ ok: false, error: "Dati mancanti." }, { status: 400 });
    }

    const device = resolvePhoneAndroidBridgeDevice(token, body.device_id);
    if (!device) {
      return NextResponse.json({ ok: false, error: "Non autorizzato." }, { status: 401 });
    }

    const callType = parseCallType(body.call_type ?? body.type);
    const rawPhoneNumber =
      safePhoneText(body.phone_number, 80) ||
      safePhoneText(body.from_number, 80) ||
      safePhoneText(body.number, 80);
    const normalizedPhoneNumber = normalizePhoneNumber(rawPhoneNumber);
    const startedAt = parseIsoDate(body.started_at ?? body.startedAt ?? body.date);
    const endedAt = parseIsoDate(body.ended_at ?? body.endedAt) ?? new Date().toISOString();
    const durationSeconds = parseDuration(body.duration_seconds ?? body.durationSeconds);
    const callLogId = safePhoneText(body.call_log_id ?? body.callLogId, 120);
    const providerCallId = buildProviderCallId({
      deviceId: device.deviceId,
      callLogId,
      startedAt,
      phoneNumberNormalized: normalizedPhoneNumber,
      callType,
    });
    const direction: PhoneCallDirection =
      callType === "outgoing" ? "outbound" : "inbound";
    const detectedIntent: PhoneCallIntent =
      callType === "missed" || callType === "rejected" ? "missed_call" : "unknown";
    const visibleNumber = normalizedPhoneNumber || rawPhoneNumber || null;
    const callerName = safePhoneText(body.caller_name ?? body.name, 160) || null;

    if (!visibleNumber && !callLogId) {
      return NextResponse.json(
        { ok: false, error: "Numero o identificativo chiamata mancante." },
        { status: 400 },
      );
    }

    const { id, created } = await upsertPhoneCallFromWebhook({
      restaurant_id: device.restaurantId,
      direction,
      provider: "manual",
      provider_call_id: providerCallId,
      from_number: direction === "inbound" ? visibleNumber : device.businessNumber,
      from_number_normalized: direction === "inbound" ? normalizedPhoneNumber : null,
      to_number: direction === "outbound" ? visibleNumber : device.businessNumber,
      caller_name: callerName,
      started_at: startedAt,
      ended_at: endedAt,
      duration_seconds:
        callType === "missed" || callType === "rejected"
          ? 0
          : durationSeconds,
      recording_storage_path: null,
      recording_external_url: null,
      recording_status: "pending",
      consent_notice_played: false,
      consent_notice_text: null,
      detected_intent: detectedIntent,
      transcript_summary: buildSummary(callType, visibleNumber),
    });

    await insertPhoneCallAuditEvent({
      restaurant_id: device.restaurantId,
      phone_call_audit_id: id,
      event_type: created
        ? "android_bridge_call_inserted"
        : "android_bridge_call_updated",
      payload: {
        device_id: device.deviceId,
        device_label: device.label,
        call_type: callType,
        call_log_id: callLogId || undefined,
        provider_call_id: providerCallId,
        duration_seconds: durationSeconds,
        detected_intent: detectedIntent,
      },
      created_by: null,
    });

    return NextResponse.json(
      {
        ok: true,
        id,
        created,
      },
      { status: created ? 201 : 200 },
    );
  } catch (error) {
    console.error("[PHONE_ANDROID_BRIDGE_CALL_ENDED]", error);
    return NextResponse.json(
      { ok: false, error: "Telefonata non registrata." },
      { status: 500 },
    );
  }
}
