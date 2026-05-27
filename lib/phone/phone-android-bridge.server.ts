import "server-only";

import { isUuid, safePhoneText } from "@/lib/phone/phone-call-utils";

export type PhoneAndroidBridgeDevice = {
  token: string;
  restaurantId: string;
  deviceId: string;
  label: string | null;
  businessNumber: string | null;
};

function parseDevicesFromJson(raw: string): PhoneAndroidBridgeDevice[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return [];
      const record = item as Record<string, unknown>;
      const token = safePhoneText(record.token, 300);
      const restaurantId = safePhoneText(record.restaurant_id ?? record.restaurantId, 80);
      const deviceId = safePhoneText(record.device_id ?? record.deviceId, 120);

      if (!token || !isUuid(restaurantId) || !deviceId) return [];

      return [
        {
          token,
          restaurantId,
          deviceId,
          label: safePhoneText(record.label, 120) || null,
          businessNumber:
            safePhoneText(record.business_number ?? record.businessNumber, 80) || null,
        },
      ];
    });
  } catch {
    return [];
  }
}

export function getPhoneAndroidBridgeDevices(): PhoneAndroidBridgeDevice[] {
  const jsonDevices = parseDevicesFromJson(
    (process.env.PHONE_ANDROID_BRIDGE_DEVICES || "").trim(),
  );
  if (jsonDevices.length) return jsonDevices;

  const token = (process.env.PHONE_ANDROID_BRIDGE_TOKEN || "").trim();
  const restaurantId = (process.env.PHONE_ANDROID_BRIDGE_RESTAURANT_ID || "").trim();
  const deviceId = (process.env.PHONE_ANDROID_BRIDGE_DEVICE_ID || "android-test").trim();

  if (!token || !isUuid(restaurantId) || !deviceId) return [];

  return [
    {
      token,
      restaurantId,
      deviceId,
      label: (process.env.PHONE_ANDROID_BRIDGE_LABEL || "").trim() || null,
      businessNumber:
        (process.env.PHONE_ANDROID_BRIDGE_BUSINESS_NUMBER || "").trim() || null,
    },
  ];
}

export function getAndroidBridgeTokenFromHeaders(headers: Headers): string {
  const authorization = headers.get("authorization") || "";
  const bearerMatch = authorization.match(/^Bearer\s+(.+)$/i);
  if (bearerMatch?.[1]) return bearerMatch[1].trim();
  return (headers.get("x-android-bridge-token") || "").trim();
}

export function resolvePhoneAndroidBridgeDevice(
  token: string,
  requestedDeviceId?: unknown,
): PhoneAndroidBridgeDevice | null {
  if (!token) return null;
  const deviceId = safePhoneText(requestedDeviceId, 120);
  const match = getPhoneAndroidBridgeDevices().find(
    (device) =>
      device.token === token &&
      (!deviceId || device.deviceId === deviceId),
  );

  return match ?? null;
}
