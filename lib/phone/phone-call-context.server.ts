import "server-only";

import { createHash, timingSafeEqual } from "crypto";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { supabaseServer } from "@/lib/supabase/server";
import type { PhoneCallAdminContext } from "@/types/phone-call";

type RestaurantMemberRow = {
  restaurant_id: string;
  role: string | null;
};

class PhoneCallAccessError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "PhoneCallAccessError";
    this.status = status;
  }
}

function hashSecret(value: string) {
  return createHash("sha256").update(value).digest();
}

function safeRole(value: unknown) {
  return String(value ?? "").trim().toLowerCase();
}

function canReadPhoneCalls(role: unknown) {
  return ["owner", "admin", "manager", "staff"].includes(safeRole(role));
}

function canWritePhoneCalls(role: unknown) {
  return ["owner", "admin", "manager"].includes(safeRole(role));
}

export function isPhoneCallAccessError(
  error: unknown,
): error is PhoneCallAccessError {
  return error instanceof PhoneCallAccessError;
}

export function verifyPhoneWebhookSecret(provided: string | null): boolean {
  const expected = (process.env.PHONE_WEBHOOK_SECRET || "").trim();
  const incoming = String(provided ?? "").trim();
  if (!expected || !incoming) return false;

  const expectedHash = hashSecret(expected);
  const incomingHash = hashSecret(incoming);
  return timingSafeEqual(expectedHash, incomingHash);
}

export async function getCurrentPhoneAdminContext(
  options: { write?: boolean } = {},
): Promise<PhoneCallAdminContext> {
  const supabase = await supabaseServer();
  if (!supabase) {
    throw new PhoneCallAccessError(500, "Accesso al ristorante non disponibile.");
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user?.id) {
    throw new PhoneCallAccessError(401, "Sessione non valida.");
  }

  const admin = supabaseAdmin();
  if (!admin) {
    throw new PhoneCallAccessError(500, "Archivio telefonate non disponibile.");
  }

  const { data: settings } = await admin
    .from("user_settings")
    .select("active_restaurant_id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  const activeRestaurantId =
    typeof settings?.active_restaurant_id === "string"
      ? settings.active_restaurant_id
      : null;

  const membershipQuery = admin
    .from("restaurant_members")
    .select("restaurant_id,role")
    .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
    .order("created_at", { ascending: true })
    .limit(10);

  const { data: memberships, error: membershipError } = await membershipQuery;

  if (membershipError) {
    throw new PhoneCallAccessError(403, "Accesso al ristorante non verificato.");
  }

  const rows = ((memberships ?? []) as RestaurantMemberRow[]).filter((row) =>
    canReadPhoneCalls(row.role),
  );

  if (!rows.length) {
    throw new PhoneCallAccessError(403, "Non hai accesso a questo ristorante.");
  }

  const selected = activeRestaurantId
    ? rows.find((row) => row.restaurant_id === activeRestaurantId)
    : rows.length === 1
      ? rows[0]
      : null;

  if (!selected) {
    throw new PhoneCallAccessError(
      409,
      "Seleziona un ristorante prima di aprire il registro telefonate.",
    );
  }

  if (options.write && !canWritePhoneCalls(selected.role)) {
    throw new PhoneCallAccessError(
      403,
      "Non puoi modificare questo registro telefonate.",
    );
  }

  return {
    restaurantId: selected.restaurant_id,
    userId: user.id,
    role: safeRole(selected.role),
  };
}

