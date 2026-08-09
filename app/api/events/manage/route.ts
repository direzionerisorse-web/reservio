// app/api/events/manage/route.ts
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { Json } from "@/lib/supabase/database.types";
import {
  normalizeIdempotencyKey,
  normalizeUuid,
  normalizeUuidList,
} from "@/lib/events/manage-input";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type EventInquiryRow = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  guests_total: number | null;
  preferred_date: string | null;
  preferred_time: string | null;
  status: string | null;
  message: string | null;
  event_id: string | null;
  created_at: string | null;
  updated_at: string | null;
  meta: Record<string, unknown> | null;
};

type RestaurantMemberRow = {
  restaurant_id: string;
  role: string | null;
};

type EventsAccessMode = "read" | "write";

class EventsAccessError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "EventsAccessError";
    this.status = status;
  }
}

function safeText(input: unknown, max = 180) {
  return String(input ?? "")
    .trim()
    .slice(0, Math.max(0, max));
}

function safeNumber(input: unknown, fallback = 0) {
  if (typeof input === "number" && Number.isFinite(input)) {
    return Math.max(0, Math.floor(input));
  }

  if (typeof input === "string" && input.trim()) {
    const parsed = Number(input.replace(",", "."));
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.floor(parsed));
    }
  }

  return fallback;
}

function safeMoney(input: unknown) {
  const raw = safeText(input, 40)
    .replace(/\./g, "")
    .replace(",", ".");
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, parsed);
}

function normalizeMenuItems(input: unknown) {
  if (Array.isArray(input)) {
    return input
      .map((item) => safeText(item, 220))
      .filter(Boolean)
      .slice(0, 80);
  }

  if (typeof input === "string") {
    return input
      .split(/\r?\n/)
      .map((item) => safeText(item, 220))
      .filter(Boolean)
      .slice(0, 80);
  }

  return [];
}

function normalizeDate(input: unknown) {
  const raw = safeText(input, 20);
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  return "";
}

function normalizeTime(input: unknown) {
  const raw = safeText(input, 20);
  if (!raw) return "";

  const match = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return "";

  const hh = Number(match[1]);
  const mm = Number(match[2]);

  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return "";
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return "";

  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function makeSupabaseAdmin() {
  const url =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "";

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE ||
    "";

  if (!url || !key) {
    throw new Error("missing_supabase_admin_config");
  }

  return createClient(url, key, {
    auth: { persistSession: false },
    global: {
      headers: {
        "X-Client-Info": "wepax-events-manage",
      },
    },
  });
}

async function getCurrentEventsAdminContext(mode: EventsAccessMode) {
  const supabase = await supabaseServer();
  if (!supabase) {
    throw new EventsAccessError(500, "Accesso al ristorante non disponibile.");
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user?.id) {
    throw new EventsAccessError(401, "Sessione non valida.");
  }

  const admin = makeSupabaseAdmin();

  const { data: settings } = await admin
    .from("user_settings")
    .select("active_restaurant_id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  const activeRestaurantId =
    typeof settings?.active_restaurant_id === "string"
      ? settings.active_restaurant_id
      : null;

  const { data: memberships, error: membershipError } = await admin
    .from("restaurant_members")
    .select("restaurant_id,role")
    .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
    .order("created_at", { ascending: true })
    .limit(10);

  if (membershipError) {
    throw new EventsAccessError(403, "Accesso al ristorante non verificato.");
  }

  const rows = ((memberships ?? []) as RestaurantMemberRow[]).filter((row) =>
    mode === "write" ? canWriteEvents(row.role) : canReadEvents(row.role),
  );

  if (!rows.length) {
    throw new EventsAccessError(
      403,
      "Non hai accesso agli eventi di questo ristorante.",
    );
  }

  const selected = activeRestaurantId
    ? rows.find((row) => row.restaurant_id === activeRestaurantId)
    : rows.length === 1
      ? rows[0]
      : null;

  if (!selected) {
    throw new EventsAccessError(
      409,
      "Seleziona un ristorante prima di lavorare sugli eventi.",
    );
  }

  return {
    restaurantId: selected.restaurant_id,
    userId: user.id,
    role: safeRole(selected.role),
  };
}

function isEventsAccessError(error: unknown): error is EventsAccessError {
  return error instanceof EventsAccessError;
}

function normalizeInquiryRow(row: unknown): EventInquiryRow | null {
  if (!row || typeof row !== "object" || Array.isArray(row)) return null;

  const source = row as Record<string, unknown>;
  const id = safeText(source.id);
  if (!id) return null;

  const guestsTotalRaw = source.guests_total;
  const guestsTotal =
    typeof guestsTotalRaw === "number" && Number.isFinite(guestsTotalRaw)
      ? guestsTotalRaw
      : typeof guestsTotalRaw === "string" && guestsTotalRaw.trim()
        ? Number(guestsTotalRaw)
        : null;

  const metaRaw = source.meta;
  const meta =
    metaRaw && typeof metaRaw === "object" && !Array.isArray(metaRaw)
      ? (metaRaw as Record<string, unknown>)
      : null;

  return {
    id,
    full_name: safeText(source.full_name) || null,
    phone: safeText(source.phone) || null,
    email: safeText(source.email) || null,
    guests_total: Number.isFinite(guestsTotal) ? guestsTotal : null,
    preferred_date: safeText(source.preferred_date) || null,
    preferred_time: safeText(source.preferred_time) || null,
    status: safeText(source.status) || null,
    message: safeText(source.message, 5000) || null,
    event_id: safeText(source.event_id) || null,
    created_at: safeText(source.created_at) || null,
    updated_at: safeText(source.updated_at) || null,
    meta,
  };
}

export async function GET() {
  try {
    const context = await getCurrentEventsAdminContext("read");
    const restaurantId = context.restaurantId;
    const supabase = makeSupabaseAdmin();

    const { data, error } = await supabase
      .from("event_inquiries")
      .select(
        "id,full_name,phone,email,guests_total,preferred_date,preferred_time,status,message,event_id,created_at,updated_at,meta",
      )
      .eq("restaurant_id", restaurantId)
      .order("preferred_date", { ascending: true, nullsFirst: false })
      .order("preferred_time", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          reason: error.message || "event_inquiries_load_failed",
          rows: [],
        },
        { status: 500 },
      );
    }

    const rows = Array.isArray(data)
      ? data
          .map((item) => normalizeInquiryRow(item))
          .filter((item): item is EventInquiryRow => item !== null)
      : [];

    return NextResponse.json({
      ok: true,
      rows,
    });
  } catch (error) {
    if (isEventsAccessError(error)) {
      return NextResponse.json(
        {
          ok: false,
          reason: error.message,
          rows: [],
        },
        { status: error.status },
      );
    }

    const message =
      error instanceof Error ? error.message : "unexpected_events_manage_error";

    return NextResponse.json(
      {
        ok: false,
        reason: message,
        rows: [],
      },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const context = await getCurrentEventsAdminContext("write");
    const restaurantId = context.restaurantId;
    const body = (await req.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        {
          ok: false,
          reason: "Dati richiesta non validi.",
        },
        { status: 400 },
      );
    }

    const fullName = safeText(body.full_name || body.fullName || body.name, 160);
    const phone = safeText(body.phone, 80);
    const email = safeText(body.email, 180);
    const preferredDate = normalizeDate(
      body.preferred_date || body.preferredDate || body.date,
    );
    const preferredTime = normalizeTime(
      body.preferred_time || body.preferredTime || body.time,
    );
    const guestsTotal = safeNumber(
      body.guests_total || body.guestsTotal || body.pax,
      0,
    );
    const adults = safeNumber(body.adults, 0);
    const children = safeNumber(body.children, 0);
    const eventType = safeText(
      body.event_type || body.eventType || body.event_type_label,
      120,
    );
    const preferredArea = safeText(
      body.area || body.preferred_area || body.preferredArea,
      120,
    );
    const preferredAreaIdRaw = safeText(
      body.preferred_area_id || body.preferredAreaId,
      120,
    );
    const preferredAreaId = normalizeUuid(preferredAreaIdRaw);
    const preferredAreaIdsInput =
      body.preferred_area_ids || body.preferredAreaIds;
    const preferredAreaIds = normalizeUuidList(
      preferredAreaIdsInput,
      preferredAreaId,
    );
    const rawAreaIds = Array.isArray(preferredAreaIdsInput)
      ? preferredAreaIdsInput
      : preferredAreaIdsInput == null || preferredAreaIdsInput === ""
        ? preferredAreaIdRaw
          ? [preferredAreaIdRaw]
          : []
        : [preferredAreaIdsInput];
    const customerIdRaw = safeText(body.customer_id || body.customerId, 120);
    const customerId = normalizeUuid(customerIdRaw);
    const message = safeText(body.message || body.notes, 5000);
    const customerNotes = safeText(body.customer_notes || body.customerNotes, 3000);
    const menuTemplateIdRaw = safeText(
      body.menu_template_id || body.menuTemplateId || body.selected_menu_id,
      120,
    );
    const menuTemplateId = normalizeUuid(menuTemplateIdRaw);
    const menuName = safeText(body.menu_name || body.menuName, 180);
    const menuTarget = safeText(body.menu_target || body.menuTarget, 220);
    const menuAdultPrice = safeMoney(
      body.menu_adult_price || body.menuAdultPrice,
    );
    const menuChildPrice = safeMoney(
      body.menu_child_price || body.menuChildPrice,
    );
    const menuNotes = safeText(body.menu_notes || body.menuNotes, 1600);
    const menuItems = normalizeMenuItems(body.menu_items || body.menuItems);
    const quoteTotal = safeMoney(body.quote_total || body.quoteTotal);
    const quoteAdults = safeNumber(body.quote_adults || body.quoteAdults, 0);
    const quoteChildren = safeNumber(
      body.quote_children || body.quoteChildren,
      0,
    );
    const privacyConsent = body.privacy_consent === true;
    const marketingConsent = body.marketing_consent === true;
    const rawIdempotencyKey =
      body.request_id ||
      body.requestId ||
      req.headers.get("idempotency-key") ||
      "";
    const idempotencyKey =
      normalizeIdempotencyKey(rawIdempotencyKey) || randomUUID();

    if (!fullName) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Nome cliente obbligatorio.",
        },
        { status: 400 },
      );
    }

    if (!phone && !email) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Inserisci almeno telefono o email.",
        },
        { status: 400 },
      );
    }

    if (!preferredDate) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Data evento obbligatoria.",
        },
        { status: 400 },
      );
    }

    if (!preferredTime) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Ora evento obbligatoria.",
        },
        { status: 400 },
      );
    }

    if (guestsTotal <= 0 && adults + children <= 0) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Inserisci il numero di persone.",
        },
        { status: 400 },
      );
    }

    if (customerIdRaw && !customerId) {
      return NextResponse.json(
        { ok: false, reason: "Riferimento cliente non valido." },
        { status: 400 },
      );
    }

    if (menuTemplateIdRaw && !menuTemplateId) {
      return NextResponse.json(
        { ok: false, reason: "Riferimento menu non valido." },
        { status: 400 },
      );
    }

    if (
      rawAreaIds.some(
        (areaId) => safeText(areaId, 120) && !normalizeUuid(areaId),
      )
    ) {
      return NextResponse.json(
        { ok: false, reason: "Riferimento area non valido." },
        { status: 400 },
      );
    }

    if (rawIdempotencyKey && !normalizeIdempotencyKey(rawIdempotencyKey)) {
      return NextResponse.json(
        { ok: false, reason: "Identificativo richiesta non valido." },
        { status: 400 },
      );
    }

    const finalAdults =
      adults + children > 0 ? adults : guestsTotal > 0 ? guestsTotal : 0;
    const finalChildren = adults + children > 0 ? children : 0;

    const supabase = makeSupabaseAdmin();
    const [customerReference, menuReference, areaReferences] =
      await Promise.all([
        customerId
          ? supabase
              .from("customers")
              .select("id")
              .eq("id", customerId)
              .eq("restaurant_id", restaurantId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        menuTemplateId
          ? supabase
              .from("restaurant_event_menus")
              .select("id")
              .eq("id", menuTemplateId)
              .eq("restaurant_id", restaurantId)
              .eq("status", "active")
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        preferredAreaIds.length
          ? supabase
              .from("restaurant_areas")
              .select("id")
              .eq("restaurant_id", restaurantId)
              .eq("event_visible", true)
              .in("id", preferredAreaIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

    if (
      customerReference.error ||
      menuReference.error ||
      areaReferences.error
    ) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Verifica dei collegamenti evento non riuscita.",
        },
        { status: 500 },
      );
    }

    if (customerId && !customerReference.data) {
      return NextResponse.json(
        { ok: false, reason: "Cliente non disponibile per questo ristorante." },
        { status: 400 },
      );
    }

    if (menuTemplateId && !menuReference.data) {
      return NextResponse.json(
        { ok: false, reason: "Menu non disponibile per questo ristorante." },
        { status: 400 },
      );
    }

    const verifiedAreaIds = Array.isArray(areaReferences.data)
      ? areaReferences.data
          .map((row) => normalizeUuid(row?.id))
          .filter((areaId): areaId is string => Boolean(areaId))
      : [];
    if (verifiedAreaIds.length !== preferredAreaIds.length) {
      return NextResponse.json(
        { ok: false, reason: "Una o più aree non sono disponibili." },
        { status: 400 },
      );
    }

    const meta: Json = {
      source: "admin_event_new",
      event_type: eventType || null,
      event_type_label: eventType || null,
      preferred_area: preferredArea || null,
      area_label: preferredArea || null,
      preferred_area_id: preferredAreaIds[0] || null,
      preferred_area_ids: preferredAreaIds,
      customer_id: customerId || null,
      customer_notes: customerNotes || null,
      adults: finalAdults,
      children: finalChildren,
      privacy_consent: privacyConsent,
      marketing_consent: marketingConsent,
      event_menu: menuName
        ? {
            source: menuTemplateId ? "restaurant_event_menus" : "manual",
            template_id: menuTemplateId || null,
            name: menuName,
            target: menuTarget || null,
            adult_price: menuAdultPrice,
            child_price: menuChildPrice,
            notes: menuNotes || null,
            items: menuItems,
          }
        : null,
      menu_template_id: menuTemplateId || null,
      menu_name: menuName || null,
      menu_adult_price: menuAdultPrice || null,
      menu_child_price: menuChildPrice || null,
      menu_notes: menuNotes || null,
      menu_items: menuItems,
      quote: {
        adults: quoteAdults || finalAdults,
        children: quoteChildren || finalChildren,
        total: quoteTotal,
      },
      quote_total: quoteTotal || null,
    };

    const { data: creationResult, error: creationError } = await supabase.rpc(
      "create_admin_event_inquiry_v1",
      {
        p_restaurant_id: restaurantId,
        p_dedupe_key: `admin:${idempotencyKey}`,
        p_full_name: fullName,
        p_preferred_date: preferredDate,
        p_preferred_time: preferredTime,
        p_adults: finalAdults,
        p_children: finalChildren,
        p_phone: phone || null,
        p_email: email || null,
        p_message: message || null,
        p_meta: meta,
        p_customer_id: customerId,
        p_menu_template_id: menuTemplateId,
        p_preferred_area_ids: preferredAreaIds,
        p_menu_name: menuName || null,
        p_menu_notes: menuNotes || null,
        p_menu_items: menuItems,
      },
    );

    if (creationError) {
      const invalidReference = [
        "invalid_customer_reference",
        "invalid_menu_template_reference",
        "invalid_area_reference",
      ].some((reason) => creationError.message?.includes(reason));

      return NextResponse.json(
        {
          ok: false,
          reason: invalidReference
            ? "I collegamenti selezionati non sono più disponibili."
            : "Creazione richiesta evento non riuscita.",
        },
        { status: invalidReference ? 400 : 500 },
      );
    }

    const creationRow = Array.isArray(creationResult)
      ? creationResult[0]
      : creationResult;
    const inquiryId = normalizeUuid(creationRow?.inquiry_id);
    const created = creationRow?.created === true;

    if (!inquiryId) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Richiesta creata ma identificativo non disponibile.",
        },
        { status: 500 },
      );
    }

    const { data, error } = await supabase
      .from("event_inquiries")
      .select(
        "id,full_name,phone,email,guests_total,preferred_date,preferred_time,status,message,event_id,created_at,updated_at,meta",
      )
      .eq("id", inquiryId)
      .eq("restaurant_id", restaurantId)
      .single();

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          reason: error.message || "Richiesta creata ma non rileggibile.",
        },
        { status: 500 },
      );
    }

    const inquiry = normalizeInquiryRow(data);

    if (!inquiry) {
      return NextResponse.json(
        {
          ok: false,
          reason: "Richiesta creata ma risposta non leggibile.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      inquiry,
      created,
    });
  } catch (error) {
    if (isEventsAccessError(error)) {
      return NextResponse.json(
        {
          ok: false,
          reason: error.message,
        },
        { status: error.status },
      );
    }

    const message =
      error instanceof Error ? error.message : "Errore creazione richiesta evento.";

    return NextResponse.json(
      {
        ok: false,
        reason: message,
      },
      { status: 500 },
    );
  }
}

function safeRole(value: unknown) {
  return String(value ?? "").trim().toLowerCase();
}

function canReadEvents(role: unknown) {
  return ["owner", "admin", "manager", "staff"].includes(safeRole(role));
}

function canWriteEvents(role: unknown) {
  return ["owner", "admin", "manager"].includes(safeRole(role));
}
