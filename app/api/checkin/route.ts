// app/api/checkin/route.ts
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

// ==================== UTILITIES ====================

function isUuid(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    v,
  );
}

function getBearerToken(req: Request) {
  const h = req.headers.get("authorization") || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m?.[1]?.trim() || null;
}

function parseReservationIdFromQR(qrData: string): string {
  const raw = (qrData || "").trim();
  if (!raw) throw new Error("QR vuoto");

  // 1) JSON: {"reservationId":"..."}, {"rid":"..."}, {"reservation_id":"..."}
  if (raw.startsWith("{") && raw.endsWith("}")) {
    try {
      const obj = JSON.parse(raw);
      const rid = String(
        obj?.reservationId || obj?.rid || obj?.reservation_id || obj?.id || "",
      ).trim();
      if (isUuid(rid)) return rid;
    } catch {
      // ignore
    }
  }

  // 2) URL con query ?reservationId=... / ?rid=... / ?reservation_id=... / ?id=...
  try {
    const u = new URL(raw);
    const rid = String(
      u.searchParams.get("reservationId") ||
        u.searchParams.get("rid") ||
        u.searchParams.get("reservation_id") ||
        u.searchParams.get("id") ||
        "",
    ).trim();
    if (isUuid(rid)) return rid;
  } catch {
    // non è URL
  }

  // 3) Legacy patterns
  // reservation_id=UUID / reservation-id=UUID
  const legacyQ = raw.match(/reservation[_-]id=([0-9a-f-]{36})/i);
  if (legacyQ?.[1] && isUuid(legacyQ[1])) return legacyQ[1];

  // RESERVATION:UUID / RESERVATION#UUID
  const legacyTag = raw.match(/RESERVATION[:#]\s*([0-9a-f-]{36})/i);
  if (legacyTag?.[1] && isUuid(legacyTag[1])) return legacyTag[1];

  // 4) UUID "nudo" nel testo
  const m = raw.match(
    /([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/i,
  );
  if (m?.[1] && isUuid(m[1])) return m[1];

  throw new Error("QR non valido: reservationId non trovato");
}

async function requireAuthedUser(sb: any, req: Request) {
  const token = getBearerToken(req);
  if (!token) {
    return {
      user: null,
      token: null,
      res: NextResponse.json(
        {
          success: false,
          error: "Unauthorized",
          message: "Missing Authorization: Bearer <token>",
        },
        { status: 401 },
      ),
    };
  }

  const { data, error } = await sb.auth.getUser(token);
  if (error || !data?.user) {
    return {
      user: null,
      token: null,
      res: NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      ),
    };
  }

  return { user: data.user, token, res: null };
}

async function isRestaurantMember(sb: any, restaurantId: string, uid: string) {
  const { data, error } = await sb
    .from("restaurant_members")
    .select("role")
    .eq("restaurant_id", restaurantId)
    .or(`auth_user_id.eq.${uid},user_id.eq.${uid}`)
    .maybeSingle();

  if (error) throw error;
  return !!data;
}

async function isRestaurantAdmin(sb: any, restaurantId: string, uid: string) {
  const { data, error } = await sb
    .from("restaurant_members")
    .select("role")
    .eq("restaurant_id", restaurantId)
    .or(`auth_user_id.eq.${uid},user_id.eq.${uid}`)
    .in("role", ["owner", "admin"])
    .maybeSingle();

  if (error) throw error;
  return !!data;
}

// ==================== ROUTE ====================

/**
 * POST /api/checkin
 * BODY: { qrData: string }
 *
 * - richiede Bearer token (staff loggato)
 * - parse reservationId dal QR (anche legacy)
 * - verifica membership (SaaS vera)
 * - opzionale: solo admin/owner
 * - se già check-in -> success=true, alreadyChecked=true
 * - altrimenti set checked_in_at e stato operativo 'arriving'
 */
export async function POST(req: Request) {
  try {
    const sb = supabaseAdmin();
    if (!sb)
      return NextResponse.json(
        { success: false, error: "Missing SUPABASE env" },
        { status: 500 },
      );

    const { user, res: authRes } = await requireAuthedUser(sb, req);
    if (authRes) return authRes;

    const body = await req.json().catch(() => ({}) as any);
    const explicitReservationId = String(body?.reservationId || "").trim();
    const qrData = String(body?.qrData || "").trim();
    if (explicitReservationId && !isUuid(explicitReservationId)) {
      return NextResponse.json(
        { success: false, message: "reservationId non valido" },
        { status: 400 },
      );
    }
    if (!qrData && !explicitReservationId)
      return NextResponse.json(
        { success: false, message: "QR mancante o non valido" },
        { status: 400 },
      );

    let reservationId: string;
    try {
      reservationId = explicitReservationId || parseReservationIdFromQR(qrData);
    } catch (e: any) {
      return NextResponse.json(
        { success: false, message: e?.message || "QR non valido" },
        { status: 400 },
      );
    }

    if (!isUuid(reservationId)) {
      return NextResponse.json(
        { success: false, message: "reservationId non valido" },
        { status: 400 },
      );
    }

    const { data: resv, error: fetchErr } = await sb
      .from("reservations")
      .select(
        "id, name, date, time, pax, area, table_number, status, checked_in_at, restaurant_id",
      )
      .eq("id", reservationId)
      .maybeSingle();

    if (fetchErr) throw fetchErr;
    if (!resv)
      return NextResponse.json(
        { success: false, message: "Prenotazione non trovata" },
        { status: 404 },
      );

    if (!resv.restaurant_id) {
      return NextResponse.json(
        {
          success: false,
          message: "Prenotazione non SaaS-safe: manca restaurant_id",
        },
        { status: 500 },
      );
    }

    // SaaS security: membership obbligatoria
    const memberOk = await isRestaurantMember(sb, resv.restaurant_id, user!.id);
    if (!memberOk) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Forbidden: non sei membro di questo ristorante (QR solo uso interno).",
        },
        { status: 403 },
      );
    }

    // opzionale: blocca ai non admin/owner
    const adminOk = await isRestaurantAdmin(sb, resv.restaurant_id, user!.id);
    if (!adminOk) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Forbidden: solo admin/owner possono effettuare il check-in da questo device.",
        },
        { status: 403 },
      );
    }

    if (["cancelled", "completed", "no_show"].includes(resv.status)) {
      return NextResponse.json(
        { success: false, message: "Prenotazione non modificabile" },
        { status: 409 },
      );
    }

    // ==================== GIÀ CHECK-IN ====================

    if (resv.checked_in_at) {
      return NextResponse.json({
        success: true,
        alreadyChecked: true,
        message: "Check-in già effettuato",
        reservation: resv,
      });
    }

    // ==================== REGISTRA CHECK-IN ====================

    const nowIso = new Date().toISOString();

    const { data: updated, error: updateErr } = await sb
      .from("reservations")
      .update({
        checked_in_at: nowIso,
        status: "arriving",
        updated_at: nowIso,
      })
      .eq("id", reservationId)
      .eq("restaurant_id", resv.restaurant_id)
      .select(
        "id, name, date, time, pax, area, table_number, status, checked_in_at, restaurant_id",
      )
      .single();

    if (updateErr) throw updateErr;

    console.info("[POST /api/checkin] SUCCESS", {
      reservation_id: reservationId,
      restaurant_id: resv.restaurant_id,
      user_id: user!.id,
      checked_in_at: nowIso,
    });

    return NextResponse.json({
      success: true,
      alreadyChecked: false,
      message: "Check-in registrato correttamente",
      reservation: updated,
    });
  } catch (err: any) {
    console.error("[POST /api/checkin] ERROR", {
      code: err?.code || "unknown",
    });
    return NextResponse.json(
      {
        success: false,
        message: "Errore server",
      },
      { status: 500 },
    );
  }
}
