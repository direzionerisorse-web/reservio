import type { SupabaseClient } from "@supabase/supabase-js";

export type NoraContactLookupStatus =
  | "found"
  | "multiple"
  | "not_found"
  | "missing_input"
  | "unavailable"
  | "error";

export type NoraContactLookupMatch = {
  id: string;
  displayName: string;
  phone: string;
};

export type NoraContactLookupResult = {
  status: NoraContactLookupStatus;
  match: NoraContactLookupMatch | null;
  candidates: NoraContactLookupMatch[];
  reason: string;
};

function normalizeLookupText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s+]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanPhone(value: unknown) {
  const phone = String(value || "")
    .replace(/[^\d+]/g, "")
    .replace(/(?!^)\+/g, "");
  return phone.replace(/\D/g, "").length >= 7 ? phone : "";
}

function pickDisplayName(row: Record<string, unknown>) {
  return [
    row.full_name,
    [row.first_name, row.last_name].filter(Boolean).join(" "),
    [row.name, row.surname].filter(Boolean).join(" "),
    row.name,
  ]
    .map((value) => String(value || "").replace(/\s+/g, " ").trim())
    .find(Boolean) || "";
}

function rowToMatch(row: Record<string, unknown>): NoraContactLookupMatch | null {
  const id = String(row.id || "").trim();
  const phone = cleanPhone(row.phone);
  const displayName = pickDisplayName(row);
  if (!id || !phone || !displayName) return null;
  return { id, displayName, phone };
}

function scoreMatch(name: string, needle: string) {
  const normalizedName = normalizeLookupText(name);
  const normalizedNeedle = normalizeLookupText(needle);
  if (!normalizedName || !normalizedNeedle) return 0;
  if (normalizedName === normalizedNeedle) return 100;
  if (normalizedName.startsWith(`${normalizedNeedle} `)) return 80;
  if (normalizedName.split(/\s+/).includes(normalizedNeedle)) return 70;
  if (normalizedName.includes(normalizedNeedle)) return 50;
  return 0;
}

export async function findNoraContactPhoneForWhatsApp(args: {
  admin?: SupabaseClient | null;
  restaurantId?: string | null;
  recipientName?: string | null;
}): Promise<NoraContactLookupResult> {
  const admin = args.admin ?? null;
  const restaurantId = String(args.restaurantId || "").trim();
  const recipientName = String(args.recipientName || "").trim();

  if (!admin) {
    return {
      status: "unavailable",
      match: null,
      candidates: [],
      reason: "admin_client_unavailable",
    };
  }

  if (!restaurantId || !recipientName) {
    return {
      status: "missing_input",
      match: null,
      candidates: [],
      reason: "missing_restaurant_or_name",
    };
  }

  try {
    const { data, error } = await admin
      .from("customers")
      .select("id,name,surname,first_name,last_name,full_name,phone")
      .eq("restaurant_id", restaurantId)
      .limit(5000);

    if (error) {
      return {
        status: "error",
        match: null,
        candidates: [],
        reason: error.message || "customer_lookup_error",
      };
    }

    const rows = Array.isArray(data) ? data : [];
    const scored = rows
      .map((row) => rowToMatch(row))
      .filter((match): match is NoraContactLookupMatch => !!match)
      .map((match) => ({
        match,
        score: scoreMatch(match.displayName, recipientName),
      }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score);

    const bestScore = scored[0]?.score || 0;
    const best = scored
      .filter((entry) => entry.score === bestScore)
      .map((entry) => entry.match)
      .slice(0, 5);

    if (!best.length) {
      return {
        status: "not_found",
        match: null,
        candidates: [],
        reason: "no_matching_customer_phone",
      };
    }

    if (best.length > 1) {
      return {
        status: "multiple",
        match: null,
        candidates: best,
        reason: "multiple_matching_customers",
      };
    }

    return {
      status: "found",
      match: best[0],
      candidates: best,
      reason: "customer_phone_found",
    };
  } catch {
    return {
      status: "error",
      match: null,
      candidates: [],
      reason: "customer_lookup_exception",
    };
  }
}
