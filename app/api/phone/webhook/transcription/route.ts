import { NextRequest, NextResponse } from "next/server";

import {
  insertPhoneCallAuditEvent,
  updatePhoneCallTranscription,
} from "@/lib/phone/phone-call-db.server";
import { verifyPhoneWebhookSecret } from "@/lib/phone/phone-call-context.server";
import {
  buildPhoneCallSummary,
  detectPhoneCallIntent,
  extractReservationLikeData,
} from "@/lib/phone/phone-call-intelligence.server";
import { isUuid, safePhoneText } from "@/lib/phone/phone-call-utils";
import type { PhoneCallIntent } from "@/types/phone-call";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const intents: PhoneCallIntent[] = [
  "unknown",
  "reservation_create",
  "reservation_update",
  "reservation_cancel",
  "event_quote",
  "customer_info",
  "complaint",
  "missed_call",
  "other",
];

function parseConfidence(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(0, Math.min(parsed, 1));
}

export async function POST(request: NextRequest) {
  try {
    if (!verifyPhoneWebhookSecret(request.headers.get("x-webhook-secret"))) {
      return NextResponse.json({ ok: false, error: "Non autorizzato." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) {
      return NextResponse.json({ ok: false, error: "Dati mancanti." }, { status: 400 });
    }

    const restaurantId = safePhoneText(body.restaurant_id, 80);
    const providerCallId = safePhoneText(body.provider_call_id, 200);
    const transcriptText = safePhoneText(body.transcript_text, 50000);
    const requestedIntent = safePhoneText(body.detected_intent, 60) as PhoneCallIntent;

    if (!isUuid(restaurantId) || !providerCallId || !transcriptText) {
      return NextResponse.json(
        { ok: false, error: "Trascrizione non valida." },
        { status: 400 },
      );
    }

    const detectedIntent = intents.includes(requestedIntent)
      ? requestedIntent
      : detectPhoneCallIntent(transcriptText);
    const extractedData =
      body.extracted_data &&
      typeof body.extracted_data === "object" &&
      !Array.isArray(body.extracted_data)
        ? (body.extracted_data as Record<string, unknown>)
        : extractReservationLikeData(transcriptText);
    const transcriptSummary =
      safePhoneText(body.transcript_summary, 2000) ||
      buildPhoneCallSummary(transcriptText);

    const updated = await updatePhoneCallTranscription({
      restaurantId,
      providerCallId,
      transcriptText,
      transcriptLanguage: safePhoneText(body.transcript_language, 10) || null,
      transcriptSummary,
      detectedIntent,
      extractedData,
      confidenceScore: parseConfidence(body.confidence_score),
    });

    if (!updated) {
      return NextResponse.json(
        {
          ok: false,
          error: "Telefonata non trovata: registra prima la chiamata.",
        },
        { status: 404 },
      );
    }

    await insertPhoneCallAuditEvent({
      restaurant_id: restaurantId,
      phone_call_audit_id: updated.id,
      event_type: "webhook_transcription_received",
      payload: {
        provider_call_id: providerCallId,
        detected_intent: detectedIntent,
        confidence_score: parseConfidence(body.confidence_score),
      },
      created_by: null,
    });

    return NextResponse.json({
      ok: true,
      id: updated.id,
      detected_intent: detectedIntent,
    });
  } catch (error) {
    console.error("[PHONE_WEBHOOK_TRANSCRIPTION]", error);
    return NextResponse.json(
      { ok: false, error: "Trascrizione non registrata." },
      { status: 500 },
    );
  }
}

