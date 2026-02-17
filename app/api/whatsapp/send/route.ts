// app/api/whatsapp/send/route.ts
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

function getBearerToken(req: Request) {
  const h = req.headers.get("authorization") || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m?.[1]?.trim() || null;
}

// Permette chiamate server-server senza sessione utente (facoltativo).
// Imposta in ENV: WHATSAPP_INTERNAL_SECRET=...
function isInternalSecretOk(req: Request) {
  const secret = process.env.WHATSAPP_INTERNAL_SECRET;
  if (!secret) return false;
  const got = (req.headers.get("x-internal-secret") || "").trim();
  return got && got === secret;
}

async function requireAuthedUser(sb: any, req: Request) {
  const token = getBearerToken(req);
  if (!token) {
    return {
      user: null,
      res: NextResponse.json(
        {
          ok: false,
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
      res: NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 },
      ),
    };
  }

  return { user: data.user, res: null };
}

async function isRestaurantStaffOrAdmin(
  sb: any,
  restaurantId: string,
  uid: string,
) {
  const { data, error } = await sb
    .from("restaurant_members")
    .select("role")
    .eq("restaurant_id", restaurantId)
    .or(`auth_user_id.eq.${uid},user_id.eq.${uid}`)
    .in("role", ["owner", "admin", "manager"]) // se vuoi includere staff: aggiungi 'staff'
    .maybeSingle();

  if (error) throw error;
  return !!data;
}

function normPhone(v: any) {
  const s = String(v || "").trim();
  return s.replace(/\s+/g, "");
}

function isMissingColumnError(err: any, col: string) {
  const msg = String(err?.message || "").toLowerCase();
  return msg.includes(col.toLowerCase()) || String(err?.code || "") === "42703";
}

export async function POST(req: Request) {
  try {
    const sb = supabaseAdmin();
    if (!sb) {
      return NextResponse.json(
        {
          ok: false,
          error: "Missing SUPABASE service env (supabaseAdmin not configured)",
        },
        { status: 500 },
      );
    }

    const body = await req.json().catch(() => ({}) as any);
    const {
      reservation_id = null,
      restaurant_id: restaurantIdFromBody = null,
      customer_phone,
      message_body,
      template_name = null,
      meta_message_id = null,
      status = null, // opzionale: 'queued' | 'sent' | ...
      media_url = null, // opzionale: URL immagine (QR) o altro
      media_mime = null, // opzionale: 'image/png', ...
    } = body ?? {};

    const phone = normPhone(customer_phone);
    const msg = String(message_body || "").trim();

    if (!phone || !msg) {
      return NextResponse.json(
        { ok: false, error: "customer_phone e message_body sono obbligatori" },
        { status: 400 },
      );
    }

    // 0) Auth: o staff con Bearer, o secret interno
    const internalOk = isInternalSecretOk(req);
    let authedUserId: string | null = null;

    if (!internalOk) {
      const { user, res } = await requireAuthedUser(sb, req);
      if (res) return res;
      authedUserId = user!.id;
    }

    // 1) Determina restaurant_id (obbligatorio in SaaS)
    let restaurant_id: string | null =
      typeof restaurantIdFromBody === "string" && restaurantIdFromBody.trim()
        ? restaurantIdFromBody.trim()
        : null;

    // Se non passato, prova a dedurlo dalla prenotazione
    let reservationRestaurantId: string | null = null;
    if (reservation_id) {
      const { data: resRow, error: resErr } = await sb
        .from("reservations")
        .select("id, restaurant_id")
        .eq("id", reservation_id)
        .maybeSingle();

      if (resErr) {
        console.error("Reservations lookup error:", resErr);
        return NextResponse.json(
          { ok: false, error: resErr.message },
          { status: 500 },
        );
      }

      if (!resRow) {
        return NextResponse.json(
          {
            ok: false,
            error: "reservation_id non valido (prenotazione non trovata)",
          },
          { status: 400 },
        );
      }

      reservationRestaurantId = (resRow.restaurant_id as string | null) ?? null;
      if (!restaurant_id) restaurant_id = reservationRestaurantId;
    }

    if (!restaurant_id) {
      return NextResponse.json(
        {
          ok: false,
          error: "restaurant_id obbligatorio (o passa reservation_id valido)",
        },
        { status: 400 },
      );
    }

    // 1b) Anti cross-tenant: se mi dai sia restaurant_id che reservation_id, devono combaciare
    if (reservationRestaurantId && reservationRestaurantId !== restaurant_id) {
      return NextResponse.json(
        {
          ok: false,
          error: "reservation_id non appartiene a questo restaurant_id",
        },
        { status: 403 },
      );
    }

    // 2) Membership check (solo se non è chiamata interna)
    if (!internalOk && authedUserId) {
      const canSend = await isRestaurantStaffOrAdmin(
        sb,
        restaurant_id,
        authedUserId,
      );
      if (!canSend) {
        return NextResponse.json(
          {
            ok: false,
            error: "Forbidden",
            message:
              "Non hai permessi per inviare/loggare WhatsApp per questo ristorante.",
          },
          { status: 403 },
        );
      }
    }

    // 3) Insert log messaggio
    const finalStatus =
      typeof status === "string" && status.trim() ? status.trim() : "queued";

    const basePayload: any = {
      restaurant_id,
      reservation_id,
      customer_phone: phone,
      direction: "outbound",
      status: finalStatus,
      message_type: template_name ? "template" : media_url ? "image" : "text",
      message_body: msg,
      template_name,
      meta_message_id: meta_message_id ? String(meta_message_id) : null,
      media_url: media_url ? String(media_url) : null,
      media_mime: media_mime ? String(media_mime) : null,
    };

    let ins = await sb
      .from("messages_whatsapp")
      .insert(basePayload)
      .select()
      .single();

    // Fallback se colonne media_* non esistono (migrazione non applicata)
    if (
      ins.error &&
      (isMissingColumnError(ins.error, "media_url") ||
        isMissingColumnError(ins.error, "media_mime"))
    ) {
      const fallbackPayload = { ...basePayload };
      delete fallbackPayload.media_url;
      delete fallbackPayload.media_mime;
      ins = await sb
        .from("messages_whatsapp")
        .insert(fallbackPayload)
        .select()
        .single();
    }

    if (ins.error) {
      console.error("messages_whatsapp insert error:", ins.error);
      return NextResponse.json(
        { ok: false, error: ins.error.message },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true, message: ins.data }, { status: 200 });
  } catch (err: any) {
    console.error("WhatsApp API error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Server error" },
      { status: 500 },
    );
  }
}
