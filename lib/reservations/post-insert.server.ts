// lib/reservations/post-insert.server.ts (UPDATED CON NOTIFICHE)
// Centralizza la logica post-insert: QR + Notifiche (Telegram/WhatsApp)

import { ensureReservationQrAssets } from "@/lib/qr/reservation-qr.server";
import {
  sendReservationNotification,
  logNotificationToDb,
  updateReservationNotificationStatus,
  type NotificationMethod,
} from "@/lib/services/notification.service";

type SB = any;

function normPhone(v: any) {
  return String(v || "")
    .trim()
    .replace(/\s+/g, "");
}

function isMissingColumnError(err: any, col: string) {
  const msg = String(err?.message || "").toLowerCase();
  return msg.includes(col.toLowerCase()) || String(err?.code || "") === "42703";
}

export type PostInsertResult = {
  whatsappMessageId: string | null;
  ok: boolean;
  reservationId: string;
  restaurantId: string;
  qrUrl: string | null;
  qrImageUrl: string | null;
  notificationMethod?: NotificationMethod;
  notificationSent?: boolean;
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
  const sendWhatsApp = args.sendWhatsApp ?? true;
  const notificationMethod = args.notificationMethod || "telegram";

  try {
    // 1) Carica la prenotazione (anti-cross-tenant)
    //    Nota SaaS: alcune colonne potrebbero non esistere su tenant legacy (es. qr_image_url / notification_method).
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

      // Fallback: rimuove colonne non presenti (42703) senza rompere il flusso post-insert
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

    if (resErr)
      return {
        ok: false,
        whatsappMessageId: null, // ✅ FIX
        reservationId,
        restaurantId,
        qrUrl: null,
        qrImageUrl: null,
        error: resErr.message,
      };

    if (!resRow)
      return {
        ok: false,
        whatsappMessageId: null, // ✅ FIX
        reservationId,
        restaurantId,
        qrUrl: null,
        qrImageUrl: null,
        error: "Prenotazione non trovata",
      };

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

    // Usa notification_method salvato oppure quello passato
    const methodToUse = (resRow.notification_method ||
      notificationMethod) as NotificationMethod;

    // 2) QR assets (qr_url + qr_image_url)
    const qr = await ensureReservationQrAssets({
      sb,
      reservationId: String(resRow.id),
      restaurantId,
      currentQrUrl: resRow.qr_url as any,
      currentQrImageUrl: (resRow as any).qr_image_url as any,
      bucket: "qrcodes",
    });

    // 3) Carica settings ristorante per Telegram user ID
    let telegramUserId: string | null = null;
    try {
      const { data: restData } = await sb
        .from("restaurants")
        .select("telegram_user_id")
        .eq("id", restaurantId)
        .maybeSingle();

      telegramUserId = restData?.telegram_user_id || null;
    } catch (e) {
      console.warn("Failed to fetch restaurant telegram settings:", e);
    }

    // 4) INVIA NOTIFICA (se abilitato)
    let notificationSent = false;
    let notificationError: string | undefined = undefined;
    let whatsappMessageId: string | null = null; // ✅ FIX: sempre presente nel return finale

    if (!sendWhatsApp) {
      console.log(
        `[POST-INSERT] Skipping notification for reservation ${reservationId} (sendWhatsApp=false)`,
      );
    } else {
      try {
        // Determina recipient ID in base al metodo
        let recipientId = "";

        switch (methodToUse) {
          case "telegram":
            // Per Telegram, usa il telegram_user_id del ristorante oppure fallback
            recipientId =
              telegramUserId || process.env.TELEGRAM_FALLBACK_USER_ID || "";
            if (!recipientId) {
              throw new Error(
                "Telegram user ID not configured for this restaurant",
              );
            }
            break;

          case "whatsapp":
            // Per WhatsApp, usa il numero cliente
            recipientId = phone;
            if (!recipientId) {
              throw new Error("Customer phone number not available");
            }
            break;

          case "email":
            // Per Email, usa l'email cliente
            recipientId = String(resRow.email || "");
            if (!recipientId) {
              throw new Error("Customer email not available");
            }
            break;

          default:
            throw new Error(`Unknown notification method: ${methodToUse}`);
        }

        // Costruisci URL check-in se disponibile
        const checkInUrl = qr.qrUrl || null;

        // Invia notifica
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

        // ✅ Se il service ritorna un id WhatsApp, lo catturiamo (best-effort, senza rompere i tipi)
        whatsappMessageId =
          (notifResult as any)?.whatsappMessageId ??
          (notifResult as any)?.messageId ??
          null;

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

        // Log nel DB (best effort)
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

        // Aggiorna reservation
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
      }
    }

    return {
      ok: true,
      whatsappMessageId, // ✅ FIX
      reservationId,
      restaurantId,
      qrUrl: qr.qrUrl,
      qrImageUrl: qr.qrImageUrl,
      notificationMethod: methodToUse,
      notificationSent,
      error: notificationError,
      reservationStatus: status || undefined,
    };
  } catch (err: any) {
    return {
      ok: false,
      whatsappMessageId: null, // ✅ FIX
      reservationId,
      restaurantId,
      qrUrl: null,
      qrImageUrl: null,
      error: String(err?.message || err),
    };
  }
}
