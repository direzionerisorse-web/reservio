// lib/services/notification.service.ts
// Orchestration layer per inviare notifiche (Telegram, WhatsApp, Email)

import { Resend } from "resend";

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

  restaurantName?: string | null;
  restaurantEmail?: string | null;
  restaurantLogoUrl?: string | null;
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

let resendClient: Resend | null = null;

function getResendClient(): Resend | null {
  const apiKey = safeOneLine(process.env.RESEND_API_KEY);
  if (!apiKey) return null;

  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }

  return resendClient;
}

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

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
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
  const restaurantName = safeOneLine(payload.restaurantName) || "il locale";
  const customerName = safeOneLine(payload.customerName) || "Cliente";
  const date = formatDateForUser(payload.date);
  const time = formatTimeForUser(payload.time);
  const pax = Number(payload.pax) > 0 ? Number(payload.pax) : 1;
  const area = formatAreaForUser(payload.area);

  const parts = [
    "Prenotazione confermata",
    "",
    `Ciao ${customerName},`,
    `la tua prenotazione presso ${restaurantName} è confermata.`,
    "",
    `Data: ${date}`,
    `Ora: ${time}`,
    `Persone: ${pax}`,
    area ? `Area: ${area}` : "",
    "",
    payload.checkInUrl
      ? `Check-in / QR: ${payload.checkInUrl}`
      : "Il check-in sarà gestito direttamente dal locale.",
    "",
    "Per modifiche o annullo contatta il locale.",
  ].filter(Boolean);

  return parts.join("\n");
}

function buildReservationEmailHtml(payload: NotificationPayload): string {
  const restaurantName = escapeHtml(
    safeOneLine(payload.restaurantName) || "il locale",
  );
  const customerName = escapeHtml(
    safeOneLine(payload.customerName) || "Cliente",
  );
  const date = escapeHtml(formatDateForUser(payload.date));
  const time = escapeHtml(formatTimeForUser(payload.time));
  const pax = Number(payload.pax) > 0 ? Number(payload.pax) : 1;
  const area = escapeHtml(formatAreaForUser(payload.area));
  const logoUrl = safeOneLine(payload.restaurantLogoUrl);
  const checkInUrl = safeOneLine(payload.checkInUrl);
  const qrImageUrl = safeOneLine(payload.qrImageUrl);
  const restaurantEmail = safeOneLine(payload.restaurantEmail);
const qrButtonUrl = qrImageUrl || checkInUrl;

  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f5f1ea;font-family:Arial,Helvetica,sans-serif;color:#1f1a14;">
    <div style="max-width:640px;margin:0 auto;padding:28px 16px;">
      <div style="background:#ffffff;border-radius:22px;padding:28px;border:1px solid #eadfce;">
        ${
          logoUrl
            ? `<div style="text-align:center;margin-bottom:22px;">
                <img src="${escapeHtml(logoUrl)}" alt="${restaurantName}" style="max-height:76px;max-width:220px;object-fit:contain;" />
              </div>`
            : ""
        }

        <div style="text-align:center;margin-bottom:24px;">
          <div style="font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#9b7b4f;font-weight:700;">
            Prenotazione confermata
          </div>
          <h1 style="margin:10px 0 0;font-size:28px;line-height:1.2;color:#1f1a14;">
            Ti aspettiamo da ${restaurantName}
          </h1>
        </div>

        <p style="font-size:16px;line-height:1.6;margin:0 0 20px;">
          Ciao <strong>${customerName}</strong>,<br />
          la tua prenotazione è stata registrata correttamente.
        </p>

        <div style="background:#fbf7f0;border-radius:18px;padding:18px 20px;margin:22px 0;border:1px solid #efe3d0;">
          <p style="margin:0 0 10px;font-size:15px;"><strong>Data:</strong> ${date}</p>
          <p style="margin:0 0 10px;font-size:15px;"><strong>Ora:</strong> ${time}</p>
          <p style="margin:0 0 10px;font-size:15px;"><strong>Persone:</strong> ${pax}</p>
          ${area ? `<p style="margin:0;font-size:15px;"><strong>Area:</strong> ${area}</p>` : ""}
        </div>

        ${
          qrImageUrl
            ? `<div style="text-align:center;margin:26px 0;">
                <p style="font-size:15px;margin:0 0 12px;"><strong>QR check-in</strong></p>
                <img src="${escapeHtml(qrImageUrl)}" alt="QR check-in" style="width:180px;height:180px;border-radius:16px;border:1px solid #eadfce;padding:10px;background:#ffffff;" />
              </div>`
            : ""
        }

        ${
  qrButtonUrl
    ? `<div style="text-align:center;margin:24px 0;">
        <a href="${escapeHtml(qrButtonUrl)}" style="display:inline-block;background:#1f1a14;color:#ffffff;text-decoration:none;padding:13px 20px;border-radius:999px;font-weight:700;">
          Apri QR check-in
        </a>
      </div>`
    : ""
}

        <p style="font-size:14px;line-height:1.6;color:#6f665b;margin:24px 0 0;">
  ${
    restaurantEmail
      ? `Per modifiche o annullo contatta il locale: <a href="mailto:${escapeHtml(restaurantEmail)}" style="color:#1f1a14;font-weight:700;">${escapeHtml(restaurantEmail)}</a>.`
      : "Per modifiche o annullo contatta direttamente il locale."
  }
</p>
      </div>
    </div>
  </body>
</html>`;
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
 * Invia notifica via Email con Resend.
 */
async function sendReservationViaEmail(
  payload: NotificationPayload,
): Promise<NotificationResult> {
  const to = safeOneLine(payload.recipientId).toLowerCase();
  const from =
    safeOneLine(process.env.EMAIL_FROM) ||
    "WePAX Prenotazioni <prenotazioni@wepax.it>";
  const replyTo = safeOneLine(payload.restaurantEmail);

  if (!to || !isValidEmail(to)) {
    return {
      ok: false,
      method: "email",
      error: "Email destinatario mancante o non valida.",
      sentAt: new Date(),
    };
  }

  const resend = getResendClient();

  if (!resend) {
    return {
      ok: false,
      method: "email",
      error: "RESEND_API_KEY mancante. Email Resend non configurata.",
      sentAt: new Date(),
    };
  }

 const restaurantName = safeOneLine(payload.restaurantName) || "il locale";
const subject = `Prenotazione confermata da ${restaurantName} - ${formatDateForUser(
  payload.date,
)} ${formatTimeForUser(payload.time)}`;

  try {
    const result = await resend.emails.send({
      from,
      to,
      subject,
      text: buildReservationText(payload),
      html: buildReservationEmailHtml(payload),
      replyTo: replyTo && isValidEmail(replyTo) ? replyTo : undefined,
    });

    if (result.error) {
      return {
        ok: false,
        method: "email",
        error: result.error.message || "Invio email Resend fallito.",
        sentAt: new Date(),
      };
    }

    return {
      ok: true,
      method: "email",
      messageId: result.data?.id,
      sentAt: new Date(),
    };
  } catch (err: any) {
    console.error("sendReservationViaEmail error:", err);

    return {
      ok: false,
      method: "email",
      error: err?.message || "Unknown Resend email error",
      sentAt: new Date(),
    };
  }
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