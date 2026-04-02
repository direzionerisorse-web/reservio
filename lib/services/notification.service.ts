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

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const AREA_ALIAS_MAP: Record<string, string> = {
  "area bimbi": "AREA BIMBI",
  bimbi: "AREA BIMBI",
  "area bambini": "AREA BIMBI",
  bambini: "AREA BIMBI",
  ristorante: "RISTORANTE",
  sala: "RISTORANTE",
  "sala interna": "RISTORANTE",
  interna: "RISTORANTE",
  "fronte bar": "FRONTE BAR",
  frontebar: "FRONTE BAR",
  bar: "FRONTE BAR",
  piazzetta: "PIAZZETTA",
  chiosco: "CHIOSCO",
  bouvette: "BOUVETTE",
};

function safeOneLine(v: any): string {
  return String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeHtml(v: any): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDateForUser(v: any): string {
  const raw = safeOneLine(v);
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return raw || "-";
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function formatTimeForUser(v: any): string {
  const raw = safeOneLine(v);
  const m = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return raw || "-";
  return `${String(m[1]).padStart(2, "0")}:${m[2]}`;
}

function formatAreaForUser(v: any): string {
  const raw = safeOneLine(v);
  if (!raw) return "";
  if (UUID_RE.test(raw)) return "Area assegnata";

  const key = raw
    .toLowerCase()
    .replace(/[._-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return AREA_ALIAS_MAP[key] || raw.toUpperCase();
}

function buildReservationText(payload: NotificationPayload): string {
  const customerName = safeOneLine(payload.customerName) || "Cliente";
  const date = formatDateForUser(payload.date);
  const time = formatTimeForUser(payload.time);
  const pax = Number(payload.pax) > 0 ? Number(payload.pax) : 1;
  const area = formatAreaForUser(payload.area);

  const parts = [
    "Prenotazione confermata",
    `Cliente: ${customerName}`,
    `Data: ${date}`,
    `Ora: ${time}`,
    `Persone: ${pax}`,
    area ? `Area: ${area}` : "",
    payload.qrImageUrl
      ? "QR check-in pronto e gestito dal locale."
      : "Per eventuali modifiche o annullo contatta il locale.",
  ].filter(Boolean);

  return parts.join("\n");
}

function buildTelegramCaption(payload: NotificationPayload): string {
  const customerName = escapeHtml(safeOneLine(payload.customerName) || "Cliente");
  const date = escapeHtml(formatDateForUser(payload.date));
  const time = escapeHtml(formatTimeForUser(payload.time));
  const pax = Number(payload.pax) > 0 ? Number(payload.pax) : 1;
  const area = escapeHtml(formatAreaForUser(payload.area));

  const lines = [
    `<b>✅ Prenotazione confermata</b>`,
    ``,
    `Ciao <b>${customerName}</b>,`,
    ``,
    `📅 <b>Data:</b> ${date}`,
    `🕒 <b>Ora:</b> ${time}`,
    `👥 <b>Persone:</b> ${pax}`,
    area ? `📍 <b>Area:</b> ${area}` : "",
    ``,
    payload.qrImageUrl
      ? `🎟️ <b>QR check-in pronto</b>`
      : `ℹ️ <b>Check-in</b> gestito dal locale`,
    ``,
    `<i>Per modifiche o annullo contatta il locale.</i>`,
  ].filter(Boolean);

  return lines.join("\n");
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
  const recipientId = safeOneLine(payload.recipientId);
  if (!recipientId) {
    return {
      ok: false,
      method: "telegram",
      error: "Telegram recipientId mancante o non valido.",
      sentAt: new Date(),
    };
  }

  try {
    const caption = buildTelegramCaption(payload);

    if (payload.qrImageUrl) {
      const photoResult = await sendTelegramPhotoWithCaption(
        recipientId,
        payload.qrImageUrl,
        caption,
        { parse_mode: "HTML" },
      );

      if (!photoResult.ok) {
        console.warn(
          "Telegram photo send failed, trying text only:",
          photoResult.error,
        );

        const textResult = await sendTelegramMessage(recipientId, caption, {
          parse_mode: "HTML",
        });

        return {
          ok: textResult.ok,
          method: "telegram",
          messageId: textResult.messageId,
          error:
            textResult.error ||
            photoResult.error ||
            "Invio Telegram fallito sia in foto che in testo.",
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

    const result = await sendTelegramMessage(recipientId, caption, {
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
 * Se non configurato, ritorna errore ma usa davvero payload creando testo + traccia debug.
 */
async function sendReservationViaWhatsApp(
  payload: NotificationPayload,
): Promise<NotificationResult> {
  const msg = buildReservationText(payload);
  const to = safeOneLine(payload.recipientId).replace(/[^0-9+]/g, "");
  const waLink = to
    ? `https://wa.me/${encodeURIComponent(
        to.replace(/^\+/, ""),
      )}?text=${encodeURIComponent(msg)}`
    : "";

  console.log(
    `[notify][whatsapp] not configured | to=${maskRecipient("whatsapp", payload.recipientId)} | reservation=${payload.reservationId} | link=${waLink ? "ready" : "n/a"}`,
  );

  return {
    ok: false,
    method: "whatsapp",
    error: waLink
      ? "WhatsApp non configurato lato provider. Testo manuale pronto."
      : "WhatsApp non configurato (recipientId mancante/non valido).",
    sentAt: new Date(),
  };
}

/**
 * Invia notifica via Email (SendGrid/Resend)
 * Se non configurato, ritorna errore ma usa davvero payload creando subject/body.
 */
async function sendReservationViaEmail(
  payload: NotificationPayload,
): Promise<NotificationResult> {
  const to = safeOneLine(payload.recipientId);
  const subject = `Prenotazione confermata - ${formatDateForUser(
    payload.date,
  )} ${formatTimeForUser(payload.time)}`;
  const body = buildReservationText(payload);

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