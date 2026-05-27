import { NextRequest, NextResponse } from "next/server";

import {
  getPhoneCallById,
  getSignedPhoneAudioUrl,
  insertPhoneCallAuditEvent,
  listPhoneCallAuditEvents,
  updatePhoneCallReview,
} from "@/lib/phone/phone-call-db.server";
import {
  getCurrentPhoneAdminContext,
  isPhoneCallAccessError,
} from "@/lib/phone/phone-call-context.server";
import { isUuid, safePhoneText } from "@/lib/phone/phone-call-utils";
import type { PhoneCallReviewStatus } from "@/types/phone-call";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const reviewStatuses: PhoneCallReviewStatus[] = [
  "to_review",
  "linked",
  "resolved",
  "ignored",
];

function hasAnyLink(params: {
  customerId?: string | null;
  reservationId?: string | null;
  eventInquiryId?: string | null;
  existing: {
    customer_id: string | null;
    reservation_id: string | null;
    event_inquiry_id: string | null;
  };
}) {
  const customerId =
    params.customerId === undefined ? params.existing.customer_id : params.customerId;
  const reservationId =
    params.reservationId === undefined
      ? params.existing.reservation_id
      : params.reservationId;
  const eventInquiryId =
    params.eventInquiryId === undefined
      ? params.existing.event_inquiry_id
      : params.eventInquiryId;

  return Boolean(customerId || reservationId || eventInquiryId);
}

function nullableUuid(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const text = safePhoneText(value, 80);
  return isUuid(text) ? text : undefined;
}

function errorResponse(error: unknown, fallback: string) {
  return NextResponse.json(
    {
      ok: false,
      error: error instanceof Error ? error.message : fallback,
    },
    { status: isPhoneCallAccessError(error) ? error.status : 500 },
  );
}

export async function GET(
  _request: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) {
      return NextResponse.json(
        { ok: false, error: "Telefonata non valida." },
        { status: 400 },
      );
    }

    const context = await getCurrentPhoneAdminContext();
    const item = await getPhoneCallById(id, context.restaurantId);
    if (!item) {
      return NextResponse.json(
        { ok: false, error: "Telefonata non trovata." },
        { status: 404 },
      );
    }

    const audioUrl = await getSignedPhoneAudioUrl(
      context.restaurantId,
      item.recording_storage_path,
    );
    const events = await listPhoneCallAuditEvents(id, context.restaurantId);

    return NextResponse.json(
      {
        ok: true,
        item: {
          ...item,
          recording_external_url: undefined,
          audio_url: audioUrl,
        },
        events,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[PHONE_ADMIN_DETAIL]", error);
    return errorResponse(error, "Telefonata non disponibile.");
  }
}

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) {
      return NextResponse.json(
        { ok: false, error: "Telefonata non valida." },
        { status: 400 },
      );
    }

    const context = await getCurrentPhoneAdminContext({ write: true });
    const existing = await getPhoneCallById(id, context.restaurantId);
    if (!existing) {
      return NextResponse.json(
        { ok: false, error: "Telefonata non trovata." },
        { status: 404 },
      );
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) {
      return NextResponse.json({ ok: false, error: "Dati mancanti." }, { status: 400 });
    }

    const reviewStatus = safePhoneText(
      body.review_status,
      40,
    ) as PhoneCallReviewStatus;
    const customerId = nullableUuid(body.customer_id);
    const reservationId = nullableUuid(body.reservation_id);
    const eventInquiryId = nullableUuid(body.event_inquiry_id);
    const transcriptSummary =
      body.transcript_summary === undefined
        ? undefined
        : safePhoneText(body.transcript_summary, 2000) || null;
    const reviewNote = safePhoneText(body.review_note, 700);
    const ignoreReason = safePhoneText(body.ignore_reason, 700);

    if (
      body.customer_id !== undefined &&
      customerId === undefined
    ) {
      return NextResponse.json(
        { ok: false, error: "Cliente non valido." },
        { status: 400 },
      );
    }
    if (
      body.reservation_id !== undefined &&
      reservationId === undefined
    ) {
      return NextResponse.json(
        { ok: false, error: "Prenotazione non valida." },
        { status: 400 },
      );
    }
    if (
      body.event_inquiry_id !== undefined &&
      eventInquiryId === undefined
    ) {
      return NextResponse.json(
        { ok: false, error: "Evento non valido." },
        { status: 400 },
      );
    }
    if (
      body.review_status !== undefined &&
      !reviewStatuses.includes(reviewStatus)
    ) {
      return NextResponse.json(
        { ok: false, error: "Stato telefonata non valido." },
        { status: 400 },
      );
    }

    const hasChanges =
      reviewStatuses.includes(reviewStatus) ||
      customerId !== undefined ||
      reservationId !== undefined ||
      eventInquiryId !== undefined ||
      transcriptSummary !== undefined;

    if (!hasChanges) {
      return NextResponse.json({ ok: true, id, changed: false });
    }

    if (reviewStatus === "ignored" && !ignoreReason) {
      return NextResponse.json(
        { ok: false, error: "Per ignorare una telefonata serve un motivo." },
        { status: 400 },
      );
    }

    if (
      reviewStatus === "linked" &&
      !hasAnyLink({ customerId, reservationId, eventInquiryId, existing })
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: "Collega prima un cliente, una prenotazione o una richiesta evento.",
        },
        { status: 400 },
      );
    }

    if (
      reviewStatus === "resolved" &&
      !hasAnyLink({ customerId, reservationId, eventInquiryId, existing }) &&
      !reviewNote
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: "Per segnare risolta una telefonata senza collegamenti serve una nota.",
        },
        { status: 400 },
      );
    }

    await updatePhoneCallReview({
      id,
      restaurantId: context.restaurantId,
      reviewStatus: reviewStatuses.includes(reviewStatus) ? reviewStatus : undefined,
      customerId,
      reservationId,
      eventInquiryId,
      transcriptSummary,
      reviewedBy: context.userId,
    });

    await insertPhoneCallAuditEvent({
      restaurant_id: context.restaurantId,
      phone_call_audit_id: id,
      event_type: "admin_review_updated",
      payload: {
        previous_review_status: existing.review_status,
        review_status: reviewStatuses.includes(reviewStatus) ? reviewStatus : undefined,
        customer_id: customerId,
        reservation_id: reservationId,
        event_inquiry_id: eventInquiryId,
        transcript_summary_changed: transcriptSummary !== undefined,
        review_note: reviewNote || undefined,
        ignore_reason: ignoreReason || undefined,
      },
      created_by: context.userId,
    });

    return NextResponse.json({ ok: true, id, changed: true });
  } catch (error) {
    console.error("[PHONE_ADMIN_PATCH]", error);
    return errorResponse(error, "Telefonata non aggiornata.");
  }
}
