import { randomBytes, createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";

import {
  getCurrentPhoneAdminContext,
  isPhoneCallAccessError,
} from "@/lib/phone/phone-call-context.server";
import { safePhoneText } from "@/lib/phone/phone-call-utils";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type {
  PhoneCallProvider,
  RestaurantPhoneChannelStatus,
} from "@/types/phone-call";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const providers: PhoneCallProvider[] = [
  "android_test",
  "asterisk",
  "twilio",
  "sip",
  "manual",
  "unknown",
];
const statuses: RestaurantPhoneChannelStatus[] = [
  "test",
  "active",
  "paused",
  "disabled",
];

function adminClient() {
  const admin = supabaseAdmin();
  if (!admin) throw new Error("Canali telefonici non disponibili.");
  return admin;
}

function sha256Hex(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function createChannelSecret() {
  return randomBytes(32).toString("base64url");
}

function safeChannel(row: Record<string, unknown>) {
  return {
    id: row.id,
    provider: row.provider,
    label: row.label,
    external_number: row.external_number,
    external_channel_id: row.external_channel_id,
    device_id: row.device_id,
    status: row.status,
    consent_required: row.consent_required,
    recording_enabled: row.recording_enabled,
    transcription_enabled: row.transcription_enabled,
    fallback_phone_number: row.fallback_phone_number,
    notes: row.notes,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function errorResponse(error: unknown, fallback: string) {
  return NextResponse.json(
    { ok: false, error: error instanceof Error ? error.message : fallback },
    { status: isPhoneCallAccessError(error) ? error.status : 500 },
  );
}

export async function GET() {
  try {
    const context = await getCurrentPhoneAdminContext();
    const { data, error } = await adminClient()
      .from("restaurant_phone_channels")
      .select(
        "id,provider,label,external_number,external_channel_id,device_id,status,consent_required,recording_enabled,transcription_enabled,fallback_phone_number,notes,created_at,updated_at",
      )
      .eq("restaurant_id", context.restaurantId)
      .order("created_at", { ascending: false });

    if (error) throw new Error("Canali telefonici non leggibili.");

    return NextResponse.json(
      {
        ok: true,
        items: (data ?? []).map((row) => safeChannel(row as Record<string, unknown>)),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[PHONE_CHANNELS_GET]", error);
    return errorResponse(error, "Canali telefonici non disponibili.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const context = await getCurrentPhoneAdminContext({ write: true });
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;

    if (!body) {
      return NextResponse.json({ ok: false, error: "Dati mancanti." }, { status: 400 });
    }

    const provider = safePhoneText(body.provider, 40) as PhoneCallProvider;
    const status = safePhoneText(body.status, 40) as RestaurantPhoneChannelStatus;
    const label = safePhoneText(body.label, 120) || "Telefono";
    const secret = createChannelSecret();

    if (!providers.includes(provider)) {
      return NextResponse.json(
        { ok: false, error: "Provider telefonico non valido." },
        { status: 400 },
      );
    }

    if (body.status !== undefined && !statuses.includes(status)) {
      return NextResponse.json(
        { ok: false, error: "Stato canale non valido." },
        { status: 400 },
      );
    }

    const { data, error } = await adminClient()
      .from("restaurant_phone_channels")
      .insert({
        restaurant_id: context.restaurantId,
        provider,
        label,
        external_number: safePhoneText(body.external_number, 80) || null,
        external_channel_id: safePhoneText(body.external_channel_id, 160) || null,
        device_id: safePhoneText(body.device_id, 120) || null,
        webhook_secret_sha256: sha256Hex(secret),
        status: statuses.includes(status) ? status : "test",
        consent_required: body.consent_required !== false,
        recording_enabled: body.recording_enabled === true,
        transcription_enabled: body.transcription_enabled === true,
        fallback_phone_number: safePhoneText(body.fallback_phone_number, 80) || null,
        notes: safePhoneText(body.notes, 500) || null,
      })
      .select(
        "id,provider,label,external_number,external_channel_id,device_id,status,consent_required,recording_enabled,transcription_enabled,fallback_phone_number,notes,created_at,updated_at",
      )
      .single();

    if (error || !data) {
      throw new Error("Canale telefonico non creato.");
    }

    return NextResponse.json(
      {
        ok: true,
        item: safeChannel(data as Record<string, unknown>),
        secret,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("[PHONE_CHANNELS_POST]", error);
    return errorResponse(error, "Canale telefonico non creato.");
  }
}
