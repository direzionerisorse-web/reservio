// app/api/public/reservations/manage/[token]/cancel/route.ts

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

function normalizeSlug(v: any): string {
  return safeOneLine(v).toLowerCase();
}

function isValidToken(v: string): boolean {
  return /^[A-Za-z0-9_-]{16,128}$/.test(v);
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

function normalizeStatus(v: any): string {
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

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const params = await context.params;
    const token = safeOneLine(params?.token);

    if (!token || !isValidToken(token)) {
      return jsonError("Token non valido", 400);
    }

    const body = await request.json().catch(() => ({}));
    const slug = normalizeSlug(
      body?.slug ||
        request.nextUrl.searchParams.get("slug") ||
        request.nextUrl.searchParams.get("restaurant") ||
        "",
    );

    if (!slug) {
      return jsonError("slug mancante", 400);
    }

    const sb = supabaseAdmin();
    if (!sb) {
      return jsonError("supabaseAdmin non disponibile", 500);
    }

    const { data: restaurant, error: restErr } = await sb
      .from("restaurants")
      .select("id, slug, name, public_enabled")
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
        "id, restaurant_id, name, email, phone, date, time, pax, status, meta",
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

    const currentStatus = normalizeStatus(match.status);
    if (currentStatus === "cancelled") {
      return NextResponse.json(
        {
          ok: true,
          already_cancelled: true,
          reservation: {
            id: safeOneLine(match.id),
            status: "cancelled",
          },
        },
        { status: 200 },
      );
    }

    const existingMeta = parseMeta(match.meta);
    const nextMeta = {
      ...existingMeta,
      customer_manage_last_action: "cancel",
      customer_manage_last_action_at: new Date().toISOString(),
      customer_cancelled_at: new Date().toISOString(),
      customer_cancelled_via: "public_manage_link",
    };

    const { data: updated, error: updErr } = await sb
      .from("reservations")
      .update({
        status: "cancelled",
        meta: nextMeta,
      })
      .eq("id", match.id)
      .eq("restaurant_id", restaurantId)
      .select("id, restaurant_id, status, name, date, time, phone, email, meta")
      .single();

    if (updErr) {
      return jsonError(updErr.message || "Errore annullo prenotazione", 500, {
        code: updErr.code,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        reservation: {
          id: safeOneLine(updated.id),
          restaurant_id: safeOneLine(updated.restaurant_id),
          status: normalizeStatus(updated.status),
          name: safeOneLine(updated.name),
          date: safeOneLine(updated.date),
          time: safeOneLine(updated.time).slice(0, 5),
          phone: safeOneLine(updated.phone),
          email: safeOneLine(updated.email),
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
    console.error(
      "POST /api/public/reservations/manage/[token]/cancel error:",
      err,
    );
    return jsonError(err?.message || "Server error", 500);
  }
}