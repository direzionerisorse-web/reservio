import { randomUUID } from "crypto";

type SB = any;

type SyncPublicCustomerArgs = {
  sb: SB;
  restaurantId: string;
  fullName?: string | null;
  phone?: string | null;
  email?: string | null;
  privacyConsent: boolean;
  marketingConsent: boolean;
  source: string;
  clientIp?: string | null;
};

type CustomerRowLite = {
  id: string;
  restaurant_id?: string | null;
  phone?: string | null;
  email?: string | null;
  name?: string | null;
  surname?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  privacy_accepted?: boolean | null;
  privacy_timestamp?: string | null;
  privacy_ip?: string | null;
  marketing_consent?: boolean | null;
  meta?: Record<string, any> | null;
};

type SyncPublicCustomerResult = {
  customerId: string | null;
  action: "matched_phone" | "matched_email" | "created" | "none";
};

function normalizePhone(value: any): string {
  return String(value || "")
    .trim()
    .replace(/[^\d+]/g, "")
    .replace(/^00/, "+");
}

function normalizePhoneDigits(value: any): string {
  return String(value || "").replace(/\D/g, "");
}

function normalizeEmail(value: any): string {
  return String(value || "").trim().toLowerCase();
}

function isPlaceholderCustomerEmail(value: any): boolean {
  const email = normalizeEmail(value);
  if (!email) return true;

  if (email.endsWith("@example.com")) return true;
  if (email.startsWith("noemail+")) return true;
  if (email === "noemail@example.com") return true;
  if (email.includes("@placeholder.")) return true;

  return false;
}

function isUniqueCustomerEmailError(error: any): boolean {
  const code = String(error?.code || "");
  const message = String(error?.message || "");
  const details = String(error?.details || "");
  const constraint = String(error?.constraint || "");

  const haystack = [message, details, constraint].join(" ").toLowerCase();

  return (
    code === "23505" &&
    (haystack.includes("customers_restaurant_email_uidx") ||
      haystack.includes("customers_restaurant_email_unique") ||
      haystack.includes("customers_email_key") ||
      haystack.includes("idx_customers_email") ||
      haystack.includes("email"))
  );
}

function splitCustomerName(fullName: string) {
  const cleaned = String(fullName || "").trim().replace(/\s+/g, " ") || "Cliente";
  const parts = cleaned.split(" ").filter(Boolean);
  const firstName = parts[0] || "Cliente";
  const lastName = parts.slice(1).join(" ").trim() || "—";

  return {
    name: firstName,
    surname: lastName,
    first_name: firstName,
    last_name: lastName,
    full_name: [firstName, lastName].filter(Boolean).join(" ").trim(),
  };
}

function buildConsentMeta(args: {
  existingMeta?: Record<string, any> | null;
  source: string;
  nowIso: string;
  privacyConsent: boolean;
  marketingConsent: boolean;
}) {
  const { existingMeta, source, nowIso, privacyConsent, marketingConsent } = args;

  return {
    ...(existingMeta && typeof existingMeta === "object" ? existingMeta : {}),
    source: existingMeta?.source || source,
    public_booking: {
      ...((existingMeta?.public_booking &&
      typeof existingMeta.public_booking === "object")
        ? existingMeta.public_booking
        : {}),
      last_source: source,
      last_sync_at: nowIso,
      privacy_consent: privacyConsent,
      marketing_consent: marketingConsent,
    },
    consent_source: source,
    privacy_consent_source: privacyConsent
      ? existingMeta?.privacy_consent_source || source
      : existingMeta?.privacy_consent_source || null,
    marketing_consent_source: marketingConsent
      ? existingMeta?.marketing_consent_source || source
      : existingMeta?.marketing_consent_source || null,
  };
}

function customerSelectColumns() {
  return [
    "id",
    "restaurant_id",
    "phone",
    "email",
    "name",
    "surname",
    "first_name",
    "last_name",
    "full_name",
    "privacy_accepted",
    "privacy_timestamp",
    "privacy_ip",
    "marketing_consent",
    "meta",
  ].join(",");
}

function pickBestCustomerMatch(args: {
  phoneMatch: CustomerRowLite | null;
  emailMatch: CustomerRowLite | null;
}): SyncPublicCustomerResult {
  const { phoneMatch, emailMatch } = args;

  if (phoneMatch?.id && emailMatch?.id) {
    if (String(phoneMatch.id) === String(emailMatch.id)) {
      return { customerId: String(phoneMatch.id), action: "matched_phone" };
    }

    return { customerId: String(emailMatch.id), action: "matched_email" };
  }

  if (phoneMatch?.id) {
    return { customerId: String(phoneMatch.id), action: "matched_phone" };
  }

  if (emailMatch?.id) {
    return { customerId: String(emailMatch.id), action: "matched_email" };
  }

  return { customerId: null, action: "none" };
}

async function findCustomerByPhone(args: {
  sb: SB;
  restaurantId: string;
  phone: string;
}): Promise<CustomerRowLite | null> {
  const { sb, restaurantId, phone } = args;
  if (!restaurantId || !phone) return null;

  const normalized = normalizePhone(phone);
  const digits = normalizePhoneDigits(normalized);

  const exactCandidates = Array.from(
    new Set([normalized, digits, digits ? `+${digits}` : ""].filter(Boolean)),
  );

  for (const candidate of exactCandidates) {
    const { data, error } = await sb
      .from("customers")
      .select(customerSelectColumns())
      .eq("restaurant_id", restaurantId)
      .eq("phone", candidate)
      .limit(1)
      .maybeSingle();

    if (!error && data?.id) return data as CustomerRowLite;
  }

  if (digits.length < 8) return null;

  const suffix = digits.slice(-8);
  const { data, error } = await sb
    .from("customers")
    .select(customerSelectColumns())
    .eq("restaurant_id", restaurantId)
    .ilike("phone", `%${suffix}`)
    .limit(5);

  if (error || !Array.isArray(data)) return null;

  const matched = data.find((row: any) => {
    const rowDigits = normalizePhoneDigits(row?.phone);
    return rowDigits && rowDigits.endsWith(suffix);
  });

  return matched ? (matched as CustomerRowLite) : null;
}

async function findCustomerByEmail(args: {
  sb: SB;
  restaurantId: string;
  email: string;
}): Promise<CustomerRowLite | null> {
  const { sb, restaurantId, email } = args;
  const normalized = normalizeEmail(email);
  if (!restaurantId || !normalized || isPlaceholderCustomerEmail(normalized)) {
    return null;
  }

  const { data, error } = await sb
    .from("customers")
    .select(customerSelectColumns())
    .eq("restaurant_id", restaurantId)
    .ilike("email", normalized)
    .limit(1)
    .maybeSingle();

  if (error || !data?.id) return null;
  return data as CustomerRowLite;
}

function buildPatchForExistingCustomer(args: {
  existing: CustomerRowLite | null;
  fullName?: string | null;
  normalizedPhone: string;
  normalizedEmail: string;
  source: string;
  nowIso: string;
  privacyConsent: boolean;
  marketingConsent: boolean;
  clientIp?: string | null;
}) {
  const {
    existing,
    fullName,
    normalizedPhone,
    normalizedEmail,
    source,
    nowIso,
    privacyConsent,
    marketingConsent,
    clientIp,
  } = args;

  const nameParts = splitCustomerName(fullName || "Cliente");
  const patch: Record<string, any> = {};

  const existingFullName = String(existing?.full_name || "").trim();
  const existingNameLooksWeak =
    !existingFullName ||
    existingFullName === "Cliente" ||
    existingFullName.toLowerCase().includes("restaurant-assets");

  if (fullName && existingNameLooksWeak) {
    patch.full_name = nameParts.full_name;
    patch.name = nameParts.name;
    patch.surname = nameParts.surname;
    patch.first_name = nameParts.first_name;
    patch.last_name = nameParts.last_name;
  }

  const existingEmail = normalizeEmail(existing?.email);
  const shouldPromoteRealEmail =
    !!normalizedEmail &&
    !isPlaceholderCustomerEmail(normalizedEmail) &&
    (!existingEmail || isPlaceholderCustomerEmail(existingEmail));

  if (shouldPromoteRealEmail) {
    patch.email = normalizedEmail;
  }

  if (normalizedPhone && !existing?.phone) {
    patch.phone = normalizedPhone;
  }

  if (privacyConsent && !existing?.privacy_accepted) {
    patch.privacy_accepted = true;
    patch.privacy_timestamp = existing?.privacy_timestamp || nowIso;
    if (!existing?.privacy_ip && clientIp) patch.privacy_ip = clientIp;
  }

  if (marketingConsent && !existing?.marketing_consent) {
    patch.marketing_consent = true;
  }

  patch.meta = buildConsentMeta({
    existingMeta: existing?.meta || null,
    source,
    nowIso,
    privacyConsent: privacyConsent || !!existing?.privacy_accepted,
    marketingConsent: marketingConsent || !!existing?.marketing_consent,
  });

  return patch;
}

async function updateCustomerSafe(args: {
  sb: SB;
  customerId: string;
  restaurantId: string;
  patch: Record<string, any>;
}) {
  const { sb, customerId, restaurantId, patch } = args;
  if (!customerId || !restaurantId || !Object.keys(patch).length) return;

  const { error } = await sb
    .from("customers")
    .update(patch)
    .eq("id", customerId)
    .eq("restaurant_id", restaurantId);

  if (error) throw error;
}

async function insertCustomerSafe(args: {
  sb: SB;
  payload: Record<string, any>;
}) {
  const { sb, payload } = args;

  const { data, error } = await sb
    .from("customers")
    .insert([payload])
    .select("id")
    .single();

  if (error) throw error;
  return data;
}

export async function syncPublicCustomer(
  args: SyncPublicCustomerArgs,
): Promise<SyncPublicCustomerResult> {
  const {
    sb,
    restaurantId,
    fullName,
    phone,
    email,
    privacyConsent,
    marketingConsent,
    source,
    clientIp,
  } = args;

  if (!sb || !restaurantId) {
    throw new Error("syncPublicCustomer requires sb and restaurantId");
  }

  const normalizedPhone = normalizePhone(phone);
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedPhone && !normalizedEmail) {
    return { customerId: null, action: "none" };
  }

  const [phoneMatch, emailMatch] = await Promise.all([
    normalizedPhone
      ? findCustomerByPhone({ sb, restaurantId, phone: normalizedPhone })
      : Promise.resolve(null),
    normalizedEmail
      ? findCustomerByEmail({ sb, restaurantId, email: normalizedEmail })
      : Promise.resolve(null),
  ]);

  const winner = pickBestCustomerMatch({ phoneMatch, emailMatch });
  const nowIso = new Date().toISOString();

  if (winner.customerId) {
    const existing =
      phoneMatch?.id === winner.customerId
        ? phoneMatch
        : emailMatch?.id === winner.customerId
          ? emailMatch
          : null;

    const patch = buildPatchForExistingCustomer({
      existing,
      fullName,
      normalizedPhone,
      normalizedEmail,
      source,
      nowIso,
      privacyConsent,
      marketingConsent,
      clientIp,
    });

    if (Object.keys(patch).length) {
      await updateCustomerSafe({
        sb,
        customerId: winner.customerId,
        restaurantId,
        patch,
      });
    }

    return winner;
  }

  if (!normalizedPhone) {
    return { customerId: null, action: "none" };
  }

  const nameParts = splitCustomerName(fullName || "Cliente");
  const insertPayload: Record<string, any> = {
    id: randomUUID(),
    restaurant_id: restaurantId,
    phone: normalizedPhone,
    email:
      normalizedEmail && !isPlaceholderCustomerEmail(normalizedEmail)
        ? normalizedEmail
        : null,
    name: nameParts.name,
    surname: nameParts.surname,
    first_name: nameParts.first_name,
    last_name: nameParts.last_name,
    full_name: nameParts.full_name,
    status: "active",
    privacy_accepted: privacyConsent,
    privacy_timestamp: privacyConsent ? nowIso : null,
    privacy_ip: privacyConsent && clientIp ? clientIp : null,
    marketing_consent: marketingConsent,
    loyalty_points: 0,
    registered_at: nowIso,
    meta: buildConsentMeta({
      existingMeta: null,
      source,
      nowIso,
      privacyConsent,
      marketingConsent,
    }),
  };

  try {
    const inserted = await insertCustomerSafe({ sb, payload: insertPayload });

    return {
      customerId: inserted?.id ? String(inserted.id) : null,
      action: "created",
    };
  } catch (error: any) {
    if (!isUniqueCustomerEmailError(error) || !normalizedEmail) {
      throw error;
    }

    const existingByEmail = await findCustomerByEmail({
      sb,
      restaurantId,
      email: normalizedEmail,
    });

    if (!existingByEmail?.id) {
      throw error;
    }

    const patch = buildPatchForExistingCustomer({
      existing: existingByEmail,
      fullName,
      normalizedPhone,
      normalizedEmail,
      source,
      nowIso,
      privacyConsent,
      marketingConsent,
      clientIp,
    });

    await updateCustomerSafe({
      sb,
      customerId: String(existingByEmail.id),
      restaurantId,
      patch,
    });

    return {
      customerId: String(existingByEmail.id),
      action: "matched_email",
    };
  }
}