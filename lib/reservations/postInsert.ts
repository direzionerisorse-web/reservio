// lib/reservations/postInsert.ts
import QRCode from "qrcode";
import { randomUUID } from "crypto";

export type EnsureReservationPostInsertArgs = {
  sb: any;
  reservationId: string;
  origin: string;
  restaurantId?: string | null;
  slug?: string | null;
  sendWhatsApp?: boolean;
};

export type EnsureReservationPostInsertResult = {
  token: string;
  ticket_url: string;
  qr_url: string | null;
  qr_path: string | null;
};

function isMissingColumn(err: any, col: string) {
  return (
    err?.code === "42703" ||
    String(err?.message || "")
      .toLowerCase()
      .includes(col.toLowerCase())
  );
}

function cleanString(v: any): string | null {
  const s = String(v ?? "").trim();
  return s ? s : null;
}

function normPhone(v: any) {
  return String(v || "")
    .trim()
    .replace(/\s+/g, "");
}

function buildTicketUrl(origin: string, slug: string, token: string) {
  return `${origin}/r/${encodeURIComponent(slug)}/ticket/${encodeURIComponent(token)}`;
}

async function uploadQrToStorage(
  sb: any,
  png: Buffer,
  restaurantId: string,
  reservationId: string,
  token: string,
) {
  const bucket = "qrcodes"; // consigliato: bucket public
  const path = `restaurants/${restaurantId}/reservations/${reservationId}-${token}.png`;

  const up = await sb.storage.from(bucket).upload(path, png, {
    contentType: "image/png",
    upsert: true,
  });
  if (up.error) throw up.error;

  const pub = sb.storage.from(bucket).getPublicUrl(path);
  const publicUrl = pub?.data?.publicUrl || null;

  return { bucket, path, publicUrl };
}

async function fetchReservation(sb: any, reservationId: string) {
  // Prova con meta, fallback senza meta (se schema diverso)
  const q1 = await sb
    .from("reservations")
    .select(
      "id, restaurant_id, name, phone, email, date, time, pax, area, status, meta",
    )
    .eq("id", reservationId)
    .maybeSingle();

  if (!q1.error) return q1.data;

  if (isMissingColumn(q1.error, "meta")) {
    const q2 = await sb
      .from("reservations")
      .select(
        "id, restaurant_id, name, phone, email, date, time, pax, area, status",
      )
      .eq("id", reservationId)
      .maybeSingle();
    if (q2.error) throw q2.error;
    return { ...q2.data, meta: null };
  }

  throw q1.error;
}

async function fetchRestaurantSlug(sb: any, restaurantId: string) {
  const { data, error } = await sb
    .from("restaurants")
    .select("slug")
    .eq("id", restaurantId)
    .maybeSingle();
  if (error) throw error;
  return cleanString(data?.slug);
}

async function upsertReservationMeta(
  sb: any,
  reservationId: string,
  nextMeta: any,
  maybeRestaurantId?: string | null,
) {
  // Se meta non esiste nello schema, non vogliamo rompere nulla
  const payload: any = { meta: nextMeta };
  if (maybeRestaurantId) payload.restaurant_id = maybeRestaurantId;

  const u1 = await sb
    .from("reservations")
    .update(payload)
    .eq("id", reservationId);
  if (!u1.error) return;

  if (isMissingColumn(u1.error, "meta")) {
    // Se non hai meta, almeno prova a settare restaurant_id
    if (maybeRestaurantId) {
      const u2 = await sb
        .from("reservations")
        .update({ restaurant_id: maybeRestaurantId })
        .eq("id", reservationId);
      if (u2.error) throw u2.error;
    }
    return;
  }

  throw u1.error;
}

async function insertWhatsAppConfirmIfMissing(
  sb: any,
  args: {
    reservation_id: string;
    restaurant_id: string;
    customer_phone: string;
    message_body: string;
    meta?: any;
  },
) {
  const template_name = "auto_confirm_v1";

  // evita duplicazioni
  const exists = await sb
    .from("messages_whatsapp")
    .select("id")
    .eq("reservation_id", args.reservation_id)
    .eq("template_name", template_name)
    .limit(1)
    .maybeSingle();

  if (!exists.error && exists.data?.id) return;

  const base: any = {
    restaurant_id: args.restaurant_id,
    reservation_id: args.reservation_id,
    customer_phone: normPhone(args.customer_phone),
    direction: "outbound",
    status: "queued",
    message_type: "text",
    message_body: args.message_body,
    template_name,
    meta_message_id: `auto_confirm_v1:${args.reservation_id}`,
  };

  const withMeta = { ...base, meta: args.meta ?? null };

  const r1 = await sb
    .from("messages_whatsapp")
    .insert(withMeta)
    .select()
    .single();
  if (!r1.error) return;

  if (isMissingColumn(r1.error, "meta")) {
    const r2 = await sb
      .from("messages_whatsapp")
      .insert(base)
      .select()
      .single();
    if (r2.error) throw r2.error;
    return;
  }

  throw r1.error;
}

/**
 * Pipeline unica post-insert:
 * - assicura restaurant_id
 * - token + ticket_url in meta
 * - QR png upload in storage (best effort)
 * - log WhatsApp conferma (best effort, no duplicati)
 */
export async function ensureReservationPostInsert(
  input: EnsureReservationPostInsertArgs,
): Promise<EnsureReservationPostInsertResult> {
  const { sb, reservationId, origin } = input;
  const sendWhatsApp = input.sendWhatsApp ?? true;

  const row = await fetchReservation(sb, reservationId);
  if (!row) throw new Error("Reservation not found");

  const restaurantId =
    cleanString(row.restaurant_id) || cleanString(input.restaurantId);
  if (!restaurantId)
    throw new Error("restaurant_id missing (cannot post-insert)");

  const meta =
    (row as any)?.meta && typeof (row as any).meta === "object"
      ? (row as any).meta
      : {};

  const existingToken = cleanString(meta?.checkin_token || meta?.checkinToken);
  const token = existingToken || randomUUID().replace(/-/g, "");

  let slug = cleanString(input.slug);
  if (!slug) slug = await fetchRestaurantSlug(sb, restaurantId);
  if (!slug)
    throw new Error("Restaurant slug missing (cannot build ticket url)");

  const existingTicketUrl = cleanString(meta?.ticket_url || meta?.ticketUrl);
  const ticket_url = existingTicketUrl || buildTicketUrl(origin, slug, token);

  // QR: best effort
  let qr_url: string | null = cleanString(meta?.qr_url || meta?.qrUrl);
  let qr_path: string | null = cleanString(meta?.qr_path || meta?.qrPath);

  if (!qr_url) {
    try {
      const png = await QRCode.toBuffer(ticket_url, {
        type: "png",
        width: 720,
        margin: 2,
        errorCorrectionLevel: "M",
      });

      const up = await uploadQrToStorage(
        sb,
        png,
        restaurantId,
        String(row.id),
        token,
      );
      qr_url = up.publicUrl;
      qr_path = `${up.bucket}/${up.path}`;
    } catch (e: any) {
      // non blocca
      console.warn("QR generation/upload failed:", e?.message || e);
    }
  }

  // aggiorna meta (best effort)
  try {
    const nextMeta = {
      ...meta,
      checkin_token: token,
      ticket_url,
      qr_url: qr_url ?? null,
      qr_path: qr_path ?? null,
    };
    await upsertReservationMeta(
      sb,
      reservationId,
      nextMeta,
      cleanString(row.restaurant_id) ? null : restaurantId,
    );
  } catch (e: any) {
    console.warn("Reservation meta update failed:", e?.message || e);
  }

  // WhatsApp conferma (best effort, no dup)
  if (sendWhatsApp) {
    try {
      const name = cleanString(row.name) || "Cliente";
      const phone = cleanString(row.phone) || "";
      const date = cleanString(row.date) || "";
      const time = cleanString(row.time) || "";
      const pax = Number(row.pax || 0) || 1;
      const area = cleanString(row.area);

      const when = `${date} ${time}`.trim();
      const lines = [
        `Ciao ${name}, la tua prenotazione è confermata ✅`,
        `• Quando: ${when}`,
        `• Persone: ${pax}`,
        area ? `• Area: ${area}` : "",
        "",
        `🎟️ Check-in (QR): ${ticket_url}`,
        qr_url ? `🖼️ QR immagine: ${qr_url}` : "",
        "",
        `Se devi modificare o annullare, rispondi qui.`,
      ].filter(Boolean);

      await insertWhatsAppConfirmIfMissing(sb, {
        reservation_id: reservationId,
        restaurant_id: restaurantId,
        customer_phone: phone,
        message_body: lines.join("\n"),
        meta: { ticket_url, qr_url, checkin_token: token },
      });
    } catch (e: any) {
      console.warn("WhatsApp confirm insert failed:", e?.message || e);
    }
  }

  return {
    token,
    ticket_url,
    qr_url: qr_url ?? null,
    qr_path: qr_path ?? null,
  };
}
