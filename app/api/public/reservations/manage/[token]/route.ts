import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message: string, status = 400, extra?: any) {
  return NextResponse.json({ ok: false, error: message, ...extra }, { status });
}

function safeOneLine(v: any): string {
  return String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function asString(v: any): string | null {
  const s = safeOneLine(v);
  return s || null;
}

function normalizeSlug(v: any): string {
  return safeOneLine(v).toLowerCase();
}

function isValidToken(v: string): boolean {
  return /^[A-Za-z0-9_-]{16,128}$/.test(v);
}

function isValidDateISO(v: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function normalizeReservationStatus(v: any): string {
  const s = safeOneLine(v).toLowerCase();
  if (
    s === "confirmed" ||
    s === "pending" ||
    s === "completed" ||
    s === "cancelled" ||
    s === "waiting_list"
  ) {
    return s;
  }
  return "confirmed";
}

function computePax(row: any): number {
  const pax = Number(row?.pax);
  if (Number.isFinite(pax) && pax > 0) return Math.round(pax);

  const adults = Number(row?.guests_adults ?? row?.adults ?? 0);
  const children = Number(row?.guests_children ?? row?.children ?? 0);
  const sum =
    (Number.isFinite(adults) ? adults : 0) +
    (Number.isFinite(children) ? children : 0);

  return sum > 0 ? Math.round(sum) : 1;
}

function parseMeta(v: any): Record<string, any> {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    return { ...(v as Record<string, any>) };
  }
  return {};
}

function getManageTokenFromMeta(meta: any): string {
  const parsed = parseMeta(meta);
  return safeOneLine(
    parsed.customer_manage_token || parsed.public_manage_token || "",
  );
}

async function resolveAreaDisplayName(args: {
  sb: NonNullable<ReturnType<typeof supabaseAdmin>>;
  restaurantId: string;
  areaRaw: any;
  meta: any;
}): Promise<string | null> {
  const meta = parseMeta(args.meta);

  const fromMeta = safeOneLine(
    meta?.area_resolution?.resolved_area_name || "",
  );
  if (fromMeta) return fromMeta;

  const raw = safeOneLine(args.areaRaw);
  if (!raw) return null;

  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      raw,
    );

  if (!isUuid) return raw;

  const { data } = await args.sb
    .from("restaurant_areas")
    .select("name")
    .eq("restaurant_id", args.restaurantId)
    .eq("id", raw)
    .maybeSingle();

  return safeOneLine((data as any)?.name || "") || "Area assegnata";
}

async function buildReservationPublicResponse(args: {
  sb: NonNullable<ReturnType<typeof supabaseAdmin>>;
  reservation: any;
  restaurant: any;
  token: string;
}) {
  const reservation = args.reservation;
  const restaurant = args.restaurant;
  const meta = parseMeta(reservation?.meta);

  return {
    id: safeOneLine(reservation?.id),
    restaurant_id: safeOneLine(reservation?.restaurant_id),
    restaurant_slug: normalizeSlug(restaurant?.slug),
    restaurant_name:
      safeOneLine(restaurant?.public_display_name) ||
      safeOneLine(restaurant?.name) ||
      normalizeSlug(restaurant?.slug),
    customer_name: safeOneLine(reservation?.name),
    email: asString(reservation?.email),
    phone: safeOneLine(reservation?.phone),
    date: safeOneLine(reservation?.date),
    time: safeOneLine(reservation?.time).slice(0, 5),
    pax: computePax(reservation),
    guests_adults:
      Number(reservation?.guests_adults ?? reservation?.adults ?? 0) || 0,
    guests_children:
      Number(reservation?.guests_children ?? reservation?.children ?? 0) || 0,
    area: asString(reservation?.area),
    area_display: await resolveAreaDisplayName({
      sb: args.sb,
      restaurantId: safeOneLine(reservation?.restaurant_id),
      areaRaw: reservation?.area,
      meta: reservation?.meta,
    }),
    status: normalizeReservationStatus(reservation?.status),
    special_requests: asString(reservation?.special_requests),
    notes: asString(reservation?.notes),
    qr_url: asString(reservation?.qr_url),
    qr_image_url: asString(reservation?.qr_image_url),
    customer_manage_token: args.token,
    can_modify: normalizeReservationStatus(reservation?.status) !== "cancelled",
    can_cancel: normalizeReservationStatus(reservation?.status) !== "cancelled",
    meta: {
      customer_manage_created_at: asString(meta.customer_manage_created_at),
      customer_manage_version: Number(meta.customer_manage_version) || 1,
    },
  };
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const params = await context.params;
    const token = safeOneLine(params?.token);
    const slug = normalizeSlug(
      request.nextUrl.searchParams.get("slug") ||
        request.nextUrl.searchParams.get("restaurant") ||
        "",
    );

    if (!token || !isValidToken(token)) {
      return jsonError("Token non valido", 400);
    }

    if (!slug) {
      return jsonError("slug mancante", 400);
    }

    const sb = supabaseAdmin();
    if (!sb) {
      return jsonError("supabaseAdmin non disponibile", 500);
    }

    const { data: restaurant, error: restErr } = await sb
      .from("restaurants")
      .select(
        "id, slug, name, public_display_name, public_enabled, phone, email, owner_email, logo_url",
      )
      .eq("slug", slug)
      .maybeSingle();

    if (restErr) {
      return jsonError(restErr.message || "Errore lookup ristorante", 500, {
        code: restErr.code,
      });
    }

    if (!restaurant) {
      return jsonError("Ristorante non trovato", 404);
    }

    if (restaurant.public_enabled === false) {
      return jsonError("Prenotazioni pubbliche disabilitate", 403);
    }

    const restaurantId = safeOneLine(restaurant.id);

    const { data: rows, error: resErr } = await sb
      .from("reservations")
      .select(
        "id, restaurant_id, name, email, phone, date, time, pax, guests_adults, guests_children, adults, children, area, status, special_requests, notes, qr_url, qr_image_url, meta, created_at, updated_at",
      )
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false });

    if (resErr) {
      return jsonError(resErr.message || "Errore lookup prenotazione", 500, {
        code: resErr.code,
      });
    }

    const match = (rows || []).find((row: any) => {
      const rowToken = getManageTokenFromMeta(row?.meta);
      return rowToken && rowToken === token;
    });

    if (!match) {
      return jsonError("Prenotazione non trovata o link non valido", 404);
    }

    const date = safeOneLine(match.date);
    if (!date || !isValidDateISO(date)) {
      return jsonError("Prenotazione non valida", 500);
    }

    return NextResponse.json(
      {
        ok: true,
        reservation: await buildReservationPublicResponse({
          sb,
          reservation: match,
          restaurant,
          token,
        }),
        restaurant: {
          id: restaurantId,
          slug: normalizeSlug(restaurant.slug),
          name:
            safeOneLine(restaurant.public_display_name) ||
            safeOneLine(restaurant.name) ||
            normalizeSlug(restaurant.slug),
          phone: asString(restaurant.phone),
          email: asString(restaurant.email) || asString(restaurant.owner_email),
          logo_url: asString(restaurant.logo_url),
        },
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch (err: any) {
    console.error("GET /api/public/reservations/manage/[token] error:", err);
    return jsonError(err?.message || "Server error", 500);
  }
}