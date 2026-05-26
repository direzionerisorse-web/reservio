import { NextRequest, NextResponse } from "next/server";

import {
  getSignedPhoneAudioUrl,
  listPhoneCalls,
} from "@/lib/phone/phone-call-db.server";
import {
  getCurrentPhoneAdminContext,
  isPhoneCallAccessError,
} from "@/lib/phone/phone-call-context.server";
import { safePhoneText } from "@/lib/phone/phone-call-utils";
import type {
  PhoneCallIntent,
  PhoneCallReviewStatus,
} from "@/types/phone-call";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const reviewStatuses: PhoneCallReviewStatus[] = [
  "to_review",
  "linked",
  "resolved",
  "ignored",
];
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

function parseLimit(value: string | null) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 50;
  return Math.min(Math.max(Math.round(parsed), 1), 100);
}

function parseOffset(value: string | null) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(Math.round(parsed), 0);
}

export async function GET(request: NextRequest) {
  try {
    const context = await getCurrentPhoneAdminContext();
    const params = request.nextUrl.searchParams;
    const reviewStatus = safePhoneText(params.get("reviewStatus"), 40) as PhoneCallReviewStatus;
    const detectedIntent = safePhoneText(params.get("detectedIntent"), 60) as PhoneCallIntent;
    const withAudio = params.get("withAudio") === "true";

    const { items, count } = await listPhoneCalls(
      {
        restaurant_id: context.restaurantId,
        dateFrom: safePhoneText(params.get("dateFrom"), 40) || undefined,
        dateTo: safePhoneText(params.get("dateTo"), 40) || undefined,
        reviewStatus: reviewStatuses.includes(reviewStatus) ? reviewStatus : undefined,
        detectedIntent: intents.includes(detectedIntent) ? detectedIntent : undefined,
        searchQuery: safePhoneText(params.get("search"), 80) || undefined,
      },
      {
        limit: parseLimit(params.get("limit")),
        offset: parseOffset(params.get("offset")),
      },
    );

    const safeItems = withAudio
      ? await Promise.all(
          items.map(async (item) => ({
            ...item,
            audio_url: await getSignedPhoneAudioUrl(
              context.restaurantId,
              item.recording_storage_path,
            ),
            recording_external_url: undefined,
          })),
        )
      : items.map((item) => ({
          ...item,
          recording_external_url: undefined,
        }));

    return NextResponse.json(
      {
        ok: true,
        items: safeItems,
        count,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[PHONE_ADMIN_LIST]", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Registro telefonate non disponibile.",
      },
      { status: isPhoneCallAccessError(error) ? error.status : 500 },
    );
  }
}

