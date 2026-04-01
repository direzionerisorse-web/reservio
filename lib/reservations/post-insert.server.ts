// lib/reservations/post-insert.server.ts
// Centralizza la logica post-insert:
// - verifica prenotazione anti-cross-tenant
// - genera/verifica QR
// - prepara conferma cliente via WhatsApp manuale
// - invia notifiche provider solo se richiesto esplicitamente

import { ensureReservationQrAssets } from "@/lib/qr/reservation-qr.server";
import {
  sendReservationNotification,
  logNotificationToDb,
  updateReservationNotificationStatus,
  type NotificationMethod,
} from "@/lib/services/notification.service";

type SB = any;

function normPhone(v: any) {
  const raw = String(v || "").trim();
  if (!raw) return "";

  let cleaned = raw.replace(/[^\d+]/g, "");

  if (cleaned.startsWith("00")) {
    cleaned = cleaned.slice(2);
  }

  if (cleaned.startsWith("+")) {
    cleaned = cleaned.slice(1);
  }

  // Caso tipico Italia mobile/fisso inserito senza prefisso internazionale
  // es: 3293827144 -> 393293827144
  if (/^\d{6,15}$/.test(cleaned) && !cleaned.startsWith("39")) {
    if (cleaned.startsWith("0") || cleaned.startsWith("3")) {
      cleaned = `39${cleaned}`;
    }
  }

  // Ripulisce qualsiasi residuo non numerico
  cleaned = cleaned.replace(/\D+/g, "");

  return cleaned;
}

function isMissingColumnError(err: any, col: string) {
  const msg = String(err?.message || "").toLowerCase();
  return msg.includes(col.toLowerCase()) || String(err?.code || "") === "42703";
}

function escapeWhatsAppText(v: string) {
  return encodeURIComponent(String(v || "").trim());
}

function buildCustomerWhatsAppMessage(args: {
  restaurantName?: string | null;
  customerName: string;
  date: string;
  time: string;
  pax: number;
  area?: string | null;
  checkInUrl?: string | null;
}) {
  const restaurantName = String(args.restaurantName || "").trim();
  const name = String(args.customerName || "cliente").trim();
  const date = String(args.date || "").trim();
  const time = String(args.time || "").trim();
  const pax =
    typeof args.pax === "number" && !isNaN(args.pax) && args.pax > 0
      ? args.pax
      : 1;
  const area = String(args.area || "").trim();
  const checkInUrl = String(args.checkInUrl || "").trim();

  const lines: string[] = [];

  if (restaurantName) {
    lines.push(`Ciao ${name}, qui ${restaurantName}.`);
  } else {
    lines.push(`Ciao ${name}, ti confermo la prenotazione.`);
  }

  lines.push("");
  lines.push("Dettagli prenotazione:");
  lines.push(`📅 Data: ${date}`);
  lines.push(`🕒 Ora: ${time}`);
  lines.push(`👥 Persone: ${pax}`);

  if (area) {
    lines.push(`📍 Area: ${area}`);
  }

  if (checkInUrl) {
    lines.push("");
    lines.push("Check-in:");
    lines.push(`🔳 ${checkInUrl}`);
  }

  lines.push("");
  lines.push("A presto.");

  return lines.join("\n");
}

function buildWhatsAppDeepLink(phone: string, text: string) {
  const normalizedPhone = normPhone(phone);
  if (!normalizedPhone) return null;
  return `https://wa.me/${normalizedPhone}?text=${escapeWhatsAppText(text)}`;
}

type ProviderNotificationStage =
  | "not_requested"
  | "requested"
  | "sent"
  | "failed";

export type PostInsertResult = {
  whatsappMessageId: string | null;
  ok: boolean;
  reservationId: string;
  restaurantId: string;
  qrUrl: string | null;
  qrImageUrl: string | null;
  qrReady: boolean;
  customerPhone: string | null;
  whatsappText: string | null;
  whatsappUrl: string | null;
  manualCustomerConfirmationReady: boolean;
  notificationMethod?: NotificationMethod;
  notificationRequested: boolean;
  notificationSent?: boolean;
  notificationStage: ProviderNotificationStage;
  reservationStatus?: string;
  error?: string;
};

export async function runReservationPostInsert(args: {
  sb: SB;
  reservationId: string;
  restaurantId: string;
  sendWhatsApp?: boolean;
  forceResendWhatsApp?: boolean;
  notificationMethod?: NotificationMethod;
}): Promise<PostInsertResult> {
  const { sb, reservationId, restaurantId } = args;

  // IMPORTANTE:
  // - sendWhatsApp=true qui significa "usa davvero il provider/notifier"
  // - anche se è false, prepariamo COMUNQUE il payload WhatsApp manuale
  const sendWhatsApp = args.sendWhatsApp ?? false;
  const notificationMethod = args.notificationMethod;

  try {
    // 1) Carica la prenotazione (anti-cross-tenant)
    //    Nota SaaS: alcune colonne potrebbero non esistere su tenant legacy
    //    (es. qr_image_url / notification_method).
    let resRow: any = null;
    let resErr: any = null;

    {
      const baseSelect =
        "id, restaurant_id, name, phone, email, date, time, pax, adults, children, guests_adults, guests_children, area, status, qr_url, qr_image_url, notification_method";

      const q1 = await sb
        .from("reservations")
        .select(baseSelect)
        .eq("id", reservationId)
        .eq("restaurant_id", restaurantId)
        .maybeSingle();

      resRow = q1.data;
      resErr = q1.error;

      if (
        resErr &&
        (isMissingColumnError(resErr, "qr_image_url") ||
          isMissingColumnError(resErr, "notification_method"))
      ) {
        const safeSelect =
          "id, restaurant_id, name, phone, email, date, time, pax, adults, children, guests_adults, guests_children, area, status, qr_url";
        const q2 = await sb
          .from("reservations")
          .select(safeSelect)
          .eq("id", reservationId)
          .eq("restaurant_id", restaurantId)
          .maybeSingle();
        resRow = q2.data;
        resErr = q2.error;
      }
    }

    if (resErr) {
      return {
        ok: false,
        whatsappMessageId: null,
        reservationId,
        restaurantId,
        qrUrl: null,
        qrImageUrl: null,
        qrReady: false,
        customerPhone: null,
        whatsappText: null,
        whatsappUrl: null,
        manualCustomerConfirmationReady: false,
        notificationRequested: false,
        notificationStage: "not_requested",
        error: resErr.message,
      };
    }

    if (!resRow) {
      return {
        ok: false,
        whatsappMessageId: null,
        reservationId,
        restaurantId,
        qrUrl: null,
        qrImageUrl: null,
        qrReady: false,
        customerPhone: null,
        whatsappText: null,
        whatsappUrl: null,
        manualCustomerConfirmationReady: false,
        notificationRequested: false,
        notificationStage: "not_requested",
        error: "Prenotazione non trovata",
      };
    }

    const phone = normPhone(resRow.phone);
    const name = String(resRow.name || "cliente").trim();
    const date = String(resRow.date || "").trim();
    const time = String(resRow.time || "").trim();
    const pax =
      typeof resRow.pax === "number" && !isNaN(resRow.pax)
        ? resRow.pax
        : (resRow.adults ?? resRow.guests_adults ?? 0) +
            (resRow.children ?? resRow.guests_children ?? 0) || 1;
    const area = String(resRow.area || "").trim();
    const status = String(resRow.status || "").trim();

    // Se esiste un metodo già salvato sulla prenotazione lo rispettiamo,
    // altrimenti usiamo solo quello passato esplicitamente.
    // NIENTE default implicito telegram.
    const methodToUse = (resRow.notification_method ||
      notificationMethod ||
      null) as NotificationMethod | null;

    // 2) Settings ristorante per Telegram user ID + nome locale
    let telegramUserId: string | null = null;
    let restaurantName: string | null = null;

    try {
      const { data: restData } = await sb
        .from("restaurants")
        .select("telegram_user_id, name")
        .eq("id", restaurantId)
        .maybeSingle();

      telegramUserId = restData?.telegram_user_id || null;
      restaurantName = restData?.name || null;
    } catch (e) {
      console.warn("Failed to fetch restaurant settings:", e);
    }

    // 3) QR assets (qr_url + qr_image_url)
    const qr = await ensureReservationQrAssets({
      sb,
      reservationId: String(resRow.id),
      restaurantId,
      currentQrUrl: resRow.qr_url as any,
      currentQrImageUrl: (resRow as any).qr_image_url as any,
      bucket: "qrcodes",
    });

    const qrReady = Boolean(qr.qrUrl || qr.qrImageUrl);

    // 4) Prepara SEMPRE il materiale per WhatsApp manuale cliente
    const checkInUrl = qr.qrUrl || null;
    const whatsappText = phone
      ? buildCustomerWhatsAppMessage({
          restaurantName,
          customerName: name,
          date,
          time,
          pax,
          area: area || undefined,
          checkInUrl,
        })
      : null;

    const whatsappUrl =
      phone && whatsappText ? buildWhatsAppDeepLink(phone, whatsappText) : null;

    const manualCustomerConfirmationReady = Boolean(
      phone && whatsappText && whatsappUrl,
    );

    // 5) INVIO PROVIDER SOLO SE RICHIESTO ESPLICITAMENTE
    let notificationSent = false;
    let notificationError: string | undefined = undefined;
    let whatsappMessageId: string | null = null;
    let notificationStage: ProviderNotificationStage = "not_requested";

    const canSendProviderNotification = Boolean(sendWhatsApp && methodToUse);

    if (!canSendProviderNotification) {
      console.log(
        `[POST-INSERT] Provider notification skipped for reservation ${reservationId}. Manual WhatsApp payload prepared=${manualCustomerConfirmationReady}`,
      );
    } else {
      notificationStage = "requested";

      try {
        let recipientId = "";

        switch (methodToUse) {
          case "telegram":
            recipientId =
              telegramUserId || process.env.TELEGRAM_FALLBACK_USER_ID || "";
            if (!recipientId) {
              throw new Error(
                "Telegram user ID not configured for this restaurant",
              );
            }
            break;

          case "whatsapp":
            recipientId = phone;
            if (!recipientId) {
              throw new Error("Customer phone number not available");
            }
            break;

          case "email":
            recipientId = String(resRow.email || "");
            if (!recipientId) {
              throw new Error("Customer email not available");
            }
            break;

          default:
            throw new Error(`Unknown notification method: ${String(methodToUse)}`);
        }

        const notifResult = await sendReservationNotification({
          restaurantId,
          reservationId,
          method: methodToUse,
          recipientId,
          customerName: name,
          date,
          time,
          pax,
          area: area || undefined,
          qrImageUrl: qr.qrImageUrl,
          checkInUrl: checkInUrl || undefined,
        });

        notificationSent = notifResult.ok;
        notificationError = notifResult.error;

        whatsappMessageId =
          (notifResult as any)?.whatsappMessageId ??
          (notifResult as any)?.messageId ??
          null;

        notificationStage = notificationSent ? "sent" : "failed";

        if (notificationSent) {
          console.log(
            `[POST-INSERT] Notification sent via ${methodToUse} for reservation ${reservationId}`,
          );
        } else {
          console.warn(
            `[POST-INSERT] Notification failed via ${methodToUse} for reservation ${reservationId}:`,
            notificationError,
          );
        }

        try {
          await logNotificationToDb(
            sb,
            {
              restaurantId,
              reservationId,
              method: methodToUse,
              recipientId,
              customerName: name,
              date,
              time,
              pax,
              area: area || undefined,
              qrImageUrl: qr.qrImageUrl,
              checkInUrl: checkInUrl || undefined,
            },
            notifResult,
          );
        } catch (logErr) {
          console.warn("Failed to log notification:", logErr);
        }

        try {
          await updateReservationNotificationStatus(
            sb,
            reservationId,
            restaurantId,
            methodToUse,
            notifResult,
          );
        } catch (updateErr) {
          console.warn(
            "Failed to update reservation notification status:",
            updateErr,
          );
        }
      } catch (err: any) {
        console.error("sendReservationNotification error:", err);
        notificationError = err?.message || "Unknown notification error";
        notificationStage = "failed";
      }
    }

    return {
      ok: true,
      whatsappMessageId,
      reservationId,
      restaurantId,
      qrUrl: qr.qrUrl,
      qrImageUrl: qr.qrImageUrl,
      qrReady,
      customerPhone: phone || null,
      whatsappText,
      whatsappUrl,
      manualCustomerConfirmationReady,
      notificationMethod: methodToUse || undefined,
      notificationRequested: canSendProviderNotification,
      notificationSent,
      notificationStage,
      error: notificationError,
      reservationStatus: status || undefined,
    };
  } catch (err: any) {
    return {
      ok: false,
      whatsappMessageId: null,
      reservationId,
      restaurantId,
      qrUrl: null,
      qrImageUrl: null,
      qrReady: false,
      customerPhone: null,
      whatsappText: null,
      whatsappUrl: null,
      manualCustomerConfirmationReady: false,
      notificationRequested: false,
      notificationStage: "not_requested",
      error: String(err?.message || err),
    };
  }
}