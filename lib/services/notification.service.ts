// lib/services/notification.service.ts
// Orchestration layer per inviare notifiche (Telegram, WhatsApp, Email)

import {
  sendTelegramMessage,
  sendTelegramPhotoWithCaption,
} from "@/lib/utils/telegram";

export type NotificationMethod = "telegram" | "whatsapp" | "email";

export type NotificationPayload = {
  restaurantId: string;
  reservationId: string;
  method: NotificationMethod;
  recipientId: string; // user_id Telegram, numero WhatsApp, email
  customerName: string;
  date: string;
  time: string;
  pax: number;
  area?: string;
  qrImageUrl?: string | null;
  checkInUrl?: string;
};

export type NotificationResult = {
  ok: boolean;
  method: NotificationMethod;
  messageId?: string | number;
  error?: string;
  sentAt?: Date;
};

function safeOneLine(v: any): string {
  return String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildReservationText(payload: NotificationPayload): string {
  const areaLine = payload.area ? `Area: ${safeOneLine(payload.area)}` : "";
  const checkInLine = payload.checkInUrl
    ? `Check-in: ${payload.checkInUrl}`
    : "";
  const parts = [
    "Prenotazione confermata ✅",
    `Cliente: ${safeOneLine(payload.customerName)}`,
    `Data: ${safeOneLine(payload.date)}  Ora: ${safeOneLine(payload.time)}`,
    `Persone: ${Number(payload.pax) || 0}`,
    areaLine,
    checkInLine,
  ].filter(Boolean);

  return parts.join("\n");
}

function maskRecipient(
  method: NotificationMethod,
  recipientId: string,
): string {
  const s = safeOneLine(recipientId);
  if (!s) return "";
  if (method === "email") {
    const at = s.indexOf("@");
    if (at <= 1) return s;
    return `${s.slice(0, 2)}…${s.slice(at)}`;
  }
  // phone / telegram id: maschera centro
  if (s.length <= 5) return s;
  return `${s.slice(0, 2)}…${s.slice(-2)}`;
}

/**
 * Invia notifica di prenotazione al cliente
 * Sceglie il canale (Telegram, WhatsApp, Email)
 */
export async function sendReservationNotification(
  payload: NotificationPayload,
): Promise<NotificationResult> {
  switch (payload.method) {
    case "telegram":
      return sendReservationViaTelegram(payload);
    case "whatsapp":
      return sendReservationViaWhatsApp(payload);
    case "email":
      return sendReservationViaEmail(payload);
    default:
      return {
        ok: false,
        method: payload.method,
        error: `Unknown notification method: ${payload.method}`,
      };
  }
}

/**
 * Invia notifica via Telegram (testo + QR image)
 */
async function sendReservationViaTelegram(
  payload: NotificationPayload,
): Promise<NotificationResult> {
  const {
    recipientId,
    customerName,
    date,
    time,
    pax,
    area,
    qrImageUrl,
    checkInUrl,
  } = payload;

  try {
    // Costruisci il messaggio
    const lines = [
      `<b>✅ Prenotazione confermata</b>`,
      ``,
      `Ciao <b>${customerName}</b>,`,
      ``,
      `📅 <b>Data:</b> ${date}`,
      `⏰ <b>Ora:</b> ${time}`,
      `👥 <b>Persone:</b> ${pax}`,
      area ? `📍 <b>Area:</b> ${area}` : "",
      ``,
      `<b>🎟️ Check-in:</b>`,
      checkInUrl ? `<a href="${checkInUrl}">Accedi tramite link</a>` : "",
      ``,
      `<i>Se devi modificare o annullare, scrivi qui.</i>`,
    ]
      .filter((line) => line !== "")
      .join("\n");

    // Se abbiamo l'immagine QR, inviacela
    if (qrImageUrl) {
      const photoResult = await sendTelegramPhotoWithCaption(
        recipientId,
        qrImageUrl,
        lines,
        { parse_mode: "HTML" },
      );

      if (!photoResult.ok) {
        console.warn(
          "Telegram photo send failed, trying text only:",
          photoResult.error,
        );
        // Fallback: invia solo testo
        const textResult = await sendTelegramMessage(recipientId, lines, {
          parse_mode: "HTML",
        });
        return {
          ok: textResult.ok,
          method: "telegram",
          messageId: textResult.messageId,
          error: textResult.error,
          sentAt: new Date(),
        };
      }

      return {
        ok: photoResult.ok,
        method: "telegram",
        messageId: photoResult.messageId,
        error: photoResult.error,
        sentAt: new Date(),
      };
    }

    // Altrimenti solo messaggio testo
    const result = await sendTelegramMessage(recipientId, lines, {
      parse_mode: "HTML",
    });

    return {
      ok: result.ok,
      method: "telegram",
      messageId: result.messageId,
      error: result.error,
      sentAt: new Date(),
    };
  } catch (err: any) {
    console.error("sendReservationViaTelegram error:", err);
    return {
      ok: false,
      method: "telegram",
      error: err?.message || "Unknown Telegram error",
      sentAt: new Date(),
    };
  }
}

/**
 * Invia notifica via WhatsApp (Twilio / Meta Cloud API / link wa.me)
 * Se non configurato, ritorna errore ma "usa" davvero payload creando testo + traccia debug.
 */
async function sendReservationViaWhatsApp(
  payload: NotificationPayload,
): Promise<NotificationResult> {
  const msg = buildReservationText(payload);

  // ✅ usa davvero payload (non solo per evitare warning):
  // - costruisce messaggio pronto
  // - maschera destinatario nei log
  // - prepara deep-link wa.me (utile anche se non inviamo da server)
  const to = safeOneLine(payload.recipientId).replace(/[^0-9+]/g, "");
  const waLink = to
    ? `https://wa.me/${encodeURIComponent(to.replace(/^\+/, ""))}?text=${encodeURIComponent(msg)}`
    : "";

  console.log(
    `[notify][whatsapp] not configured | to=${maskRecipient("whatsapp", payload.recipientId)} | reservation=${payload.reservationId} | link=${waLink ? "ready" : "n/a"}`,
  );

  return {
    ok: false,
    method: "whatsapp",
    error: waLink
      ? `WhatsApp non configurato. Link pronto per invio manuale: ${waLink}`
      : "WhatsApp non configurato (recipientId mancante/non valido).",
    sentAt: new Date(),
  };
}

/**
 * Invia notifica via Email (SendGrid/Resend)
 * Se non configurato, ritorna errore ma "usa" davvero payload creando subject/body.
 */
async function sendReservationViaEmail(
  payload: NotificationPayload,
): Promise<NotificationResult> {
  const to = safeOneLine(payload.recipientId);
  const subject = `Prenotazione confermata - ${safeOneLine(payload.date)} ${safeOneLine(payload.time)}`;
  const body = buildReservationText(payload);

  // ✅ usa davvero `body` (oltre a subject): utile per debug e per invio manuale
  const bodyPreview = safeOneLine(body).slice(0, 140);
  console.log(
    `[notify][email] not configured | to=${maskRecipient("email", to)} | reservation=${payload.reservationId} | subject=${safeOneLine(
      subject,
    )} | bodyPreview=${bodyPreview}`,
  );

  return {
    ok: false,
    method: "email",
    error: `Email non configurata. Subject: "${subject}". Body: "${bodyPreview}${body.length > 140 ? "…" : ""}"`,
    sentAt: new Date(),
  };
}

/**
 * Log notifica nel DB (opzionale, per audit)
 */
export async function logNotificationToDb(
  sb: any,
  payload: NotificationPayload,
  result: NotificationResult,
): Promise<void> {
  try {
    const logPayload = {
      restaurant_id: payload.restaurantId,
      reservation_id: payload.reservationId,
      notification_method: payload.method,
      recipient_id: payload.recipientId,
      status: result.ok ? "sent" : "failed",
      message_type: payload.qrImageUrl ? "image" : "text",
      media_url: payload.qrImageUrl,
      error_message: result.error || null,
      sent_at: result.sentAt || new Date(),
    };

    await sb.from("notification_logs").insert(logPayload);
  } catch (err: any) {
    console.warn("Failed to log notification to DB:", err?.message);
    // Non blocchiamo se il log fallisce
  }
}

/**
 * Aggiorna reservation con info notifica
 */
export async function updateReservationNotificationStatus(
  sb: any,
  reservationId: string,
  restaurantId: string,
  method: NotificationMethod,
  result: NotificationResult,
): Promise<void> {
  try {
    const updatePayload: any = {
      notification_method: method,
      notification_sent_at: result.ok ? new Date().toISOString() : null,
    };

    if (!result.ok) {
      updatePayload.notification_error = result.error;
    }

    await sb
      .from("reservations")
      .update(updatePayload)
      .eq("id", reservationId)
      .eq("restaurant_id", restaurantId);
  } catch (err: any) {
    console.warn(
      "Failed to update reservation notification status:",
      err?.message,
    );
  }
}
