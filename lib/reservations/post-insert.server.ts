// lib/reservations/post-insert.server.ts
// Centralizza la logica post-insert:
// - verifica prenotazione anti-cross-tenant
// - genera/verifica QR
// - prepara conferma cliente via WhatsApp manuale
// - invia notifiche provider solo se richiesto esplicitamente
// - prepara link pubblici sicuri per gestione prenotazione cliente

import { randomBytes } from "crypto";

import { ensureReservationQrAssets } from "@/lib/qr/reservation-qr.server";
import { resolveProviderNotificationIntent } from "@/lib/reservations/notification-intent";
import {
  sendReservationNotification,
  logNotificationToDb,
  updateReservationNotificationStatus,
  type NotificationMethod,
} from "@/lib/services/notification.service";

type SB = any;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i;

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

function normalizeLooseText(v: any) {
  return String(v || "")
    .trim()
    .toLowerCase()
    .replace(/[._-]+/g, " ")
    .replace(/\s+/g, " ");
}

function isUuidLike(v: any) {
  return UUID_RE.test(String(v || "").trim());
}

function formatAreaForUser(v: any) {
  const raw = String(v || "").trim();
  if (!raw) return "";
  if (isUuidLike(raw)) return "Area assegnata";

  const loose = normalizeLooseText(raw);
  if (!loose) return "";

  return AREA_ALIAS_MAP[loose] || raw.trim().replace(/\s+/g, " ").toUpperCase();
}

function formatDateForUser(v: any) {
  const raw = String(v || "").trim();
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return raw;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function formatTimeForUser(v: any) {
  const raw = String(v || "").trim();
  const hhmm = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (!hhmm) return raw;
  return `${String(hhmm[1]).padStart(2, "0")}:${hhmm[2]}`;
}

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

  cleaned = cleaned.replace(/\D+/g, "");

  if (cleaned.length < 6) return "";
  if (cleaned.length > 15) {
    cleaned = cleaned.slice(0, 15);
  }

  return cleaned;
}

function isMissingColumnError(err: any, col: string) {
  const msg = String(err?.message || "").toLowerCase();
  return msg.includes(col.toLowerCase()) || String(err?.code || "") === "42703";
}

function escapeWhatsAppText(v: string) {
  return encodeURIComponent(String(v || "").trim());
}

function safeOneLine(v: any) {
  return String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeBaseUrl(v: any): string | null {
  const raw = safeOneLine(v).replace(/\/+$/, "");
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) return null;
  return raw;
}

function parseReservationMeta(v: any): Record<string, any> {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    return { ...(v as Record<string, any>) };
  }
  return {};
}

function generateCustomerManageToken() {
  return randomBytes(24).toString("base64url");
}

function buildCustomerManageUrl(args: {
  baseUrl: string;
  restaurantSlug: string;
  token: string;
  mode?: "modify" | "cancel";
}) {
  const baseUrl = normalizeBaseUrl(args.baseUrl);
  const restaurantSlug = safeOneLine(args.restaurantSlug).toLowerCase();
  const token = safeOneLine(args.token);

  if (!baseUrl || !restaurantSlug || !token) return null;

  const basePath = `${baseUrl}/r/${encodeURIComponent(
    restaurantSlug,
  )}/prenotazione/${encodeURIComponent(token)}`;

  if (!args.mode) return basePath;
  return `${basePath}?mode=${encodeURIComponent(args.mode)}`;
}

function resolvePublicBaseUrl(explicitBaseUrl?: string | null): string | null {
  return (
    normalizeBaseUrl(explicitBaseUrl) ||
    normalizeBaseUrl(process.env.NEXT_PUBLIC_APP_URL) ||
    normalizeBaseUrl(process.env.PUBLIC_APP_URL) ||
    normalizeBaseUrl(process.env.APP_BASE_URL) ||
    normalizeBaseUrl(process.env.SITE_URL) ||
    null
  );
}

async function ensureReservationCustomerManageAccess(args: {
  sb: SB;
  reservationId: string;
  restaurantId: string;
  currentMeta: any;
  restaurantSlug?: string | null;
  publicBaseUrl?: string | null;
}) {
  const currentMeta = parseReservationMeta(args.currentMeta);
  const existingToken = safeOneLine(
    currentMeta.customer_manage_token || currentMeta.public_manage_token,
  );

  let token = existingToken || generateCustomerManageToken();

  if (!existingToken) {
    const nextMeta = {
      ...currentMeta,
      customer_manage_token: token,
      customer_manage_version: 1,
      customer_manage_created_at:
        currentMeta.customer_manage_created_at || new Date().toISOString(),
    };

    const { error } = await args.sb
      .from("reservations")
      .update({ meta: nextMeta })
      .eq("id", args.reservationId)
      .eq("restaurant_id", args.restaurantId);

    if (error) {
      console.warn(
        "Failed to persist customer manage token on reservation:",
        error?.message,
      );
      token = "";
    }
  }

  const baseUrl = resolvePublicBaseUrl(args.publicBaseUrl);
  const restaurantSlug = safeOneLine(args.restaurantSlug).toLowerCase();

  const manageUrl =
    token && baseUrl && restaurantSlug
      ? buildCustomerManageUrl({
          baseUrl,
          restaurantSlug,
          token,
        })
      : null;

  const modifyUrl =
    token && baseUrl && restaurantSlug
      ? buildCustomerManageUrl({
          baseUrl,
          restaurantSlug,
          token,
          mode: "modify",
        })
      : null;

  const cancelUrl =
    token && baseUrl && restaurantSlug
      ? buildCustomerManageUrl({
          baseUrl,
          restaurantSlug,
          token,
          mode: "cancel",
        })
      : null;

  return {
    customerManageToken: token || null,
    manageUrl,
    modifyUrl,
    cancelUrl,
  };
}

function buildCustomerWhatsAppMessage(args: {
  restaurantName?: string | null;
  customerName: string;
  date: string;
  time: string;
  pax: number;
  area?: string | null;
  qrImageUrl?: string | null;
  manageUrl?: string | null;
  modifyUrl?: string | null;
}) {
  const restaurantName = String(args.restaurantName || "").trim();
  const name = String(args.customerName || "cliente").trim();
  const date = formatDateForUser(args.date);
  const time = formatTimeForUser(args.time);
  const pax =
    typeof args.pax === "number" && !isNaN(args.pax) && args.pax > 0
      ? args.pax
      : 1;
  const area = formatAreaForUser(args.area);
  const qrImageUrl = safeOneLine(args.qrImageUrl);
  const manageUrl = safeOneLine(args.modifyUrl) || safeOneLine(args.manageUrl);

  const lines: string[] = [];

  if (restaurantName) {
    lines.push(`Ciao ${name}, qui ${restaurantName}.`);
  } else {
    lines.push(`Ciao ${name}, ti confermo la prenotazione.`);
  }

  lines.push("");
  lines.push("Conferma prenotazione");
  lines.push(`• Data: ${date}`);
  lines.push(`• Ora: ${time}`);
  lines.push(`• Persone: ${pax}`);

  if (area) {
    lines.push(`• Area: ${area}`);
  }

  lines.push("");
  lines.push(
    qrImageUrl
      ? `QR check-in: ${qrImageUrl}`
      : "QR check-in: lo trovi nel riepilogo della prenotazione.",
  );

  if (manageUrl) {
    lines.push(`Gestisci prenotazione: ${manageUrl}`);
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
  customerManageToken: string | null;
  manageUrl: string | null;
  modifyUrl: string | null;
  cancelUrl: string | null;
  error?: string;
};

export async function runReservationPostInsert(args: {
  sb: SB;
  reservationId: string;
  restaurantId: string;
  sendWhatsApp?: boolean;
  forceResendWhatsApp?: boolean;
  notificationMethod?: NotificationMethod;
  publicBaseUrl?: string;
}): Promise<PostInsertResult> {
  const { sb, reservationId, restaurantId } = args;

  const sendWhatsApp = args.sendWhatsApp ?? false;
  const forceResendWhatsApp = args.forceResendWhatsApp ?? false;
  const explicitNotificationMethod = args.notificationMethod;

  try {
    // 1) Carica la prenotazione (anti-cross-tenant)
    let resRow: any = null;
    let resErr: any = null;

    {
      const baseSelect =
        "id, restaurant_id, name, phone, email, date, time, pax, adults, children, guests_adults, guests_children, area, status, qr_url, qr_image_url, notification_method, meta";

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
          "id, restaurant_id, name, phone, email, date, time, pax, adults, children, guests_adults, guests_children, area, status, qr_url, meta";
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
        reservationStatus: undefined,
        customerManageToken: null,
        manageUrl: null,
        modifyUrl: null,
        cancelUrl: null,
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
        reservationStatus: undefined,
        customerManageToken: null,
        manageUrl: null,
        modifyUrl: null,
        cancelUrl: null,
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
    const areaRaw = String(resRow.area || "").trim();
    const areaDisplay = formatAreaForUser(areaRaw);
    const status = String(resRow.status || "").trim();
    const reservationMeta = parseReservationMeta(resRow.meta);

    // Il default DB storico (`notification_method = telegram`) descrive il
    // canale preferito, ma non costituisce consenso a un invio. L'intento deve
    // arrivare dal chiamante, altrimenti ogni post-insert invia al locale il
    // template cliente con QR.
    const providerIntent = resolveProviderNotificationIntent({
      notificationMethod: explicitNotificationMethod,
      sendWhatsApp,
      forceResendWhatsApp,
    });
    const methodToUse = providerIntent.method;

    // 2) Settings ristorante per Telegram user ID + nome locale + slug
    let telegramUserId: string | null = null;
    let restaurantName: string | null = null;
    let restaurantSlug: string | null = null;

    try {
      const { data: restData } = await sb
        .from("restaurants")
        .select("telegram_user_id, name, slug")
        .eq("id", restaurantId)
        .maybeSingle();

      telegramUserId = restData?.telegram_user_id || null;
      restaurantName = restData?.name || null;
      restaurantSlug = restData?.slug || null;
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

    // 4) Token/link pubblici gestione prenotazione
    const manageAccess = await ensureReservationCustomerManageAccess({
      sb,
      reservationId: String(resRow.id),
      restaurantId,
      currentMeta: reservationMeta,
      restaurantSlug,
      publicBaseUrl: args.publicBaseUrl,
    });

    // 5) Prepara SEMPRE il materiale per WhatsApp manuale cliente
    const whatsappText = phone
      ? buildCustomerWhatsAppMessage({
          restaurantName,
          customerName: name,
          date,
          time,
          pax,
          area: areaDisplay || undefined,
          qrImageUrl: qr.qrImageUrl,
          manageUrl: manageAccess.manageUrl,
          modifyUrl: manageAccess.modifyUrl,
        })
      : null;

    const whatsappUrl =
      phone && whatsappText ? buildWhatsAppDeepLink(phone, whatsappText) : null;

    const manualCustomerConfirmationReady = Boolean(
      phone && whatsappText && whatsappUrl,
    );

    // 6) INVIO PROVIDER SOLO SE RICHIESTO IN MODO REALE
    let notificationSent = false;
    let notificationError: string | undefined = undefined;
    let whatsappMessageId: string | null = null;
    let notificationStage: ProviderNotificationStage = "not_requested";

    const canSendProviderNotification = Boolean(
      providerIntent.requested && methodToUse,
    );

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
            throw new Error(
              `Unknown notification method: ${String(methodToUse)}`,
            );
        }

        const notifPayload = {
          restaurantId,
          reservationId,
          method: methodToUse,
          recipientId,
          customerName: name,
          date,
          time,
          pax,
          area: areaDisplay || undefined,
          qrImageUrl: qr.qrImageUrl,
          checkInUrl: undefined,
          modifyUrl: manageAccess.modifyUrl || undefined,
          cancelUrl: manageAccess.cancelUrl || undefined,
          restaurantName,
        };

        const notifResult = await sendReservationNotification(notifPayload);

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
          await logNotificationToDb(sb, notifPayload, notifResult);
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
      customerManageToken: manageAccess.customerManageToken,
      manageUrl: manageAccess.manageUrl,
      modifyUrl: manageAccess.modifyUrl,
      cancelUrl: manageAccess.cancelUrl,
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
      reservationStatus: undefined,
      customerManageToken: null,
      manageUrl: null,
      modifyUrl: null,
      cancelUrl: null,
      error: String(err?.message || err),
    };
  }
}
