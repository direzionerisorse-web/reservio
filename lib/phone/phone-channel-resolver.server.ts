import "server-only";

import { createHash } from "crypto";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isUuid, safePhoneText } from "@/lib/phone/phone-call-utils";
import type {
  PhoneCallProvider,
  RestaurantPhoneChannel,
} from "@/types/phone-call";

export type ResolvedPhoneChannel = {
  id: string | null;
  restaurantId: string;
  provider: PhoneCallProvider;
  label: string | null;
  externalNumber: string | null;
  externalChannelId: string | null;
  deviceId: string | null;
  fallbackPhoneNumber: string | null;
  status: "test" | "active";
  source: "db" | "env";
};

function sha256Hex(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function bearerToken(headers: Headers) {
  const authorization = headers.get("authorization") || "";
  const bearerMatch = authorization.match(/^Bearer\s+(.+)$/i);
  if (bearerMatch?.[1]) return bearerMatch[1].trim();
  return "";
}

export function getPhoneChannelTokenFromHeaders(headers: Headers): string {
  return (
    bearerToken(headers) ||
    (headers.get("x-phone-channel-secret") || "").trim() ||
    (headers.get("x-android-bridge-token") || "").trim()
  );
}

function resolveEnvAndroidChannel(
  token: string,
  requestedDeviceId: unknown,
): ResolvedPhoneChannel | null {
  const expectedToken = (process.env.PHONE_ANDROID_BRIDGE_TOKEN || "").trim();
  const restaurantId = (process.env.PHONE_ANDROID_BRIDGE_RESTAURANT_ID || "").trim();
  const deviceId = (process.env.PHONE_ANDROID_BRIDGE_DEVICE_ID || "android-test").trim();
  const requested = safePhoneText(requestedDeviceId, 120);

  if (!token || token !== expectedToken || !isUuid(restaurantId) || !deviceId) {
    return null;
  }
  if (requested && requested !== deviceId) return null;

  return {
    id: null,
    restaurantId,
    provider: "android_test",
    label: (process.env.PHONE_ANDROID_BRIDGE_LABEL || "").trim() || null,
    externalNumber:
      (process.env.PHONE_ANDROID_BRIDGE_BUSINESS_NUMBER || "").trim() || null,
    externalChannelId: null,
    deviceId,
    fallbackPhoneNumber: null,
    status: "test",
    source: "env",
  };
}

export async function resolvePhoneChannelBySecret(params: {
  token: string;
  provider?: PhoneCallProvider;
  deviceId?: unknown;
  externalChannelId?: unknown;
  allowEnvFallback?: boolean;
}): Promise<ResolvedPhoneChannel | null> {
  const token = safePhoneText(params.token, 500);
  if (!token) return null;

  const secretHash = sha256Hex(token);
  const admin = supabaseAdmin();

  if (admin) {
    const { data, error } = await admin
      .from("restaurant_phone_channels")
      .select(
        "id,restaurant_id,provider,label,external_number,external_channel_id,device_id,status,fallback_phone_number",
      )
      .eq("webhook_secret_sha256", secretHash)
      .in("status", ["test", "active"])
      .maybeSingle();

    if (!error && data) {
      const row = data as Pick<
        RestaurantPhoneChannel,
        | "id"
        | "restaurant_id"
        | "provider"
        | "label"
        | "external_number"
        | "external_channel_id"
        | "device_id"
        | "status"
        | "fallback_phone_number"
      >;
      const requestedDeviceId = safePhoneText(params.deviceId, 120);
      const requestedExternalChannelId = safePhoneText(params.externalChannelId, 160);

      if (params.provider && row.provider !== params.provider) return null;
      if (row.status !== "test" && row.status !== "active") return null;
      if (row.device_id && requestedDeviceId && row.device_id !== requestedDeviceId) {
        return null;
      }
      if (
        row.external_channel_id &&
        requestedExternalChannelId &&
        row.external_channel_id !== requestedExternalChannelId
      ) {
        return null;
      }

      return {
        id: row.id,
        restaurantId: row.restaurant_id,
        provider: row.provider,
        label: row.label,
        externalNumber: row.external_number,
        externalChannelId: row.external_channel_id,
        deviceId: row.device_id,
        fallbackPhoneNumber: row.fallback_phone_number,
        status: row.status,
        source: "db",
      };
    }
  }

  return params.allowEnvFallback
    ? resolveEnvAndroidChannel(token, params.deviceId)
    : null;
}
