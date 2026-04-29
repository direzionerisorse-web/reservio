// app/api/admin/settings/save/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SaveSettingsBody = {
  restaurant_id?: string;
  restaurant?: Record<string, unknown>;
  legal_settings?: Record<string, unknown>;
  restaurant_settings?: Record<string, unknown>;
};

function json(status: number, payload: Record<string, unknown>) {
  return NextResponse.json(payload, { status });
}

function readBearerToken(req: Request) {
  const auth = req.headers.get("authorization") || "";
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || "";
}

function asText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function asBool(value: unknown) {
  return value === true;
}

function asNumberOrNull(value: unknown) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.trunc(n);
}

function cleanRestaurantPatch(input: Record<string, unknown>) {
  const patch: Record<string, unknown> = {
    name: asText(input.name) || null,
    slug: asText(input.slug).toLowerCase() || null,
    phone: asText(input.phone) || null,
    email: asText(input.email) || null,
    address: asText(input.address) || null,
    city: asText(input.city) || null,
    country: asText(input.country) || null,
    timezone: asText(input.timezone) || "Europe/Rome",
    capacity_per_slot: asNumberOrNull(input.capacity_per_slot),
    slot_step_minutes: asNumberOrNull(input.slot_step_minutes),
    public_enabled: asBool(input.public_enabled),
    operating_hours:
      input.operating_hours && typeof input.operating_hours === "object"
        ? input.operating_hours
        : {},
    closed_weekdays: Array.isArray(input.closed_weekdays)
      ? input.closed_weekdays
      : [],
    logo_url: asText(input.logo_url) || null,
    cover_url: asText(input.cover_url) || null,
    telegram_user_id: asText(input.telegram_user_id) || null,
    public_place_type: asText(input.public_place_type) || null,
    public_tagline: asText(input.public_tagline) || null,
    public_display_name: asText(input.public_display_name) || null,
  };

  return patch;
}

function cleanLegalPatch(
  restaurantId: string,
  input: Record<string, unknown>,
) {
  return {
    restaurant_id: restaurantId,
    legal_business_name: asText(input.legal_business_name) || null,
    legal_address: asText(input.legal_address) || null,
    legal_city: asText(input.legal_city) || null,
    legal_postal_code: asText(input.legal_postal_code) || null,
    legal_country: asText(input.legal_country) || null,
    legal_email: asText(input.legal_email) || null,
    legal_phone: asText(input.legal_phone) || null,
    privacy_contact_email: asText(input.privacy_contact_email) || null,
    privacy_retention_reservations:
      asText(input.privacy_retention_reservations) || null,
    privacy_retention_inquiries:
      asText(input.privacy_retention_inquiries) || null,
    privacy_extra_text: asText(input.privacy_extra_text) || null,
    terms_cancellation_policy:
      asText(input.terms_cancellation_policy) || null,
    terms_no_show_policy: asText(input.terms_no_show_policy) || null,
    terms_event_policy: asText(input.terms_event_policy) || null,
    terms_support_text: asText(input.terms_support_text) || null,
    marketing_consent_enabled: asBool(input.marketing_consent_enabled),
    marketing_consent_text: asText(input.marketing_consent_text) || null,
  };
}

function cleanRestaurantSettingsPatch(
  restaurantId: string,
  input: Record<string, unknown>,
) {
  return {
    restaurant_id: restaurantId,
    global_capacity: asNumberOrNull(input.global_capacity),
  };
}

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return json(500, {
        ok: false,
        error: "Configurazione Supabase mancante.",
      });
    }

    const token = readBearerToken(req);
    if (!token) {
      return json(401, {
        ok: false,
        error: "Sessione non trovata. Effettua di nuovo l’accesso.",
      });
    }

    const body = (await req.json().catch(() => null)) as SaveSettingsBody | null;
    const restaurantId = asText(body?.restaurant_id);

    if (!restaurantId) {
      return json(400, {
        ok: false,
        error: "Ristorante mancante.",
      });
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser(token);

    if (userError || !user?.id) {
      return json(401, {
        ok: false,
        error: "Sessione non valida. Effettua di nuovo l’accesso.",
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data: member, error: memberError } = await admin
      .from("restaurant_members")
      .select("id, role")
      .eq("restaurant_id", restaurantId)
      .or(`user_id.eq.${user.id},auth_user_id.eq.${user.id}`)
      .maybeSingle();

    if (memberError) {
      return json(500, {
        ok: false,
        error: memberError.message || "Controllo permessi non riuscito.",
      });
    }

    const role = String(member?.role || "").toLowerCase();
    const allowed = ["owner", "admin", "director", "manager"].includes(role);

    if (!member || !allowed) {
      return json(403, {
        ok: false,
        error: "Non hai i permessi per salvare le impostazioni del locale.",
      });
    }

    const restaurantPatch = cleanRestaurantPatch(body?.restaurant || {});

    let restaurantData: unknown = null;

    const { data: updatedRestaurant, error: restaurantError } = await admin
      .from("restaurants")
      .update(restaurantPatch)
      .eq("id", restaurantId)
      .select("*")
      .maybeSingle();

    if (restaurantError) {
      return json(500, {
        ok: false,
        error: restaurantError.message || "Salvataggio locale non riuscito.",
      });
    }

    restaurantData = updatedRestaurant;

    const settingsPatch = cleanRestaurantSettingsPatch(
      restaurantId,
      body?.restaurant_settings || {},
    );

    const { error: settingsError } = await admin
      .from("restaurant_settings")
      .upsert(settingsPatch, { onConflict: "restaurant_id" });

    if (settingsError) {
      const code = String(settingsError.code || "");
      if (code !== "42P01" && code !== "42703") {
        return json(500, {
          ok: false,
          error:
            settingsError.message ||
            "Salvataggio capienza globale non riuscito.",
        });
      }
    }

    const legalPatch = cleanLegalPatch(
      restaurantId,
      body?.legal_settings || {},
    );

    const { error: legalError } = await admin
      .from("restaurant_legal_settings")
      .upsert(legalPatch, { onConflict: "restaurant_id" });

    if (legalError) {
      return json(500, {
        ok: false,
        error:
          legalError.message ||
          "Salvataggio dati legali non riuscito.",
      });
    }

    return json(200, {
      ok: true,
      restaurant: restaurantData,
    });
  } catch (err) {
    return json(500, {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Salvataggio impostazioni non riuscito.",
    });
  }
}