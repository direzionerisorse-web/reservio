// lib/qr/reservation-qr.server.ts
// Genera QR PNG + salva su Storage bucket "qrcodes" + aggiorna reservations.qr_url / qr_image_url
// Node runtime required (QRCode + crypto).

import QRCode from "qrcode";
import { randomUUID } from "crypto";

type SB = any;

function normalizeBaseUrl(v: string) {
  const s = String(v || "").trim();
  if (!s) return "";
  if (s.startsWith("http://") || s.startsWith("https://"))
    return s.replace(/\/+$/, "");
  return `https://${s}`.replace(/\/+$/, "");
}

function getPublicBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    process.env.NEXT_PUBLIC_VERCEL_URL ||
    process.env.VERCEL_URL ||
    "";

  return normalizeBaseUrl(raw);
}

export function buildReservationQrUrl(reservationId: string) {
  const base = getPublicBaseUrl();
  if (!base) return null;
  return `${base}/checkin?rid=${encodeURIComponent(reservationId)}`;
}

export type ReservationQrAssets = {
  qrUrl: string | null;
  qrImageUrl: string | null;
  qrImagePath: string | null;
};

function isMissingColumnError(err: any, col: string) {
  const msg = String(err?.message || "").toLowerCase();
  return msg.includes(col.toLowerCase()) || String(err?.code || "") === "42703";
}

export async function ensureReservationQrAssets(args: {
  sb: SB;
  reservationId: string;
  restaurantId: string;
  currentQrUrl?: string | null;
  currentQrImageUrl?: string | null;
  bucket?: string;
}): Promise<ReservationQrAssets> {
  const { sb, reservationId, restaurantId } = args;
  const bucket = args.bucket || "qrcodes";

  // ✅ Usa randomUUID in modo utile:
  // - traceId per log coerenti (debug in produzione)
  // - cacheBuster per evitare che CDN/browser mostrino un vecchio QR dopo upsert
  const traceId = randomUUID();
  const cacheBuster = traceId.slice(0, 8);

  const currentQrUrl =
    typeof args.currentQrUrl === "string" && args.currentQrUrl.trim()
      ? args.currentQrUrl.trim()
      : null;
  const currentQrImageUrl =
    typeof args.currentQrImageUrl === "string" && args.currentQrImageUrl.trim()
      ? args.currentQrImageUrl.trim()
      : null;

  const desiredQrUrl = buildReservationQrUrl(reservationId);
  if (!desiredQrUrl) {
    return {
      qrUrl: currentQrUrl,
      qrImageUrl: currentQrImageUrl,
      qrImagePath: null,
    };
  }

  // Se abbiamo già tutto, non rifacciamo upload.
  if (currentQrUrl && currentQrImageUrl) {
    return {
      qrUrl: currentQrUrl,
      qrImageUrl: currentQrImageUrl,
      qrImagePath: null,
    };
  }

  // 1) Genera PNG QR
  const png = await QRCode.toBuffer(desiredQrUrl, {
    type: "png",
    errorCorrectionLevel: "M",
    margin: 1,
    width: 512,
  });

  // 2) Upload su storage (path stabile: 1 file per prenotazione)
  const qrImagePath = `restaurants/${restaurantId}/reservations/${reservationId}.png`;
  const { error: uploadErr } = await sb.storage
    .from(bucket)
    .upload(qrImagePath, png, { contentType: "image/png", upsert: true });

  if (uploadErr) {
    // non blocchiamo tutto se lo storage fallisce
    console.warn(
      `[qr][${traceId}] ensureReservationQrAssets upload error:`,
      uploadErr.message || uploadErr,
    );
  }

  // 3) Pubblica l'URL solo quando il file è stato effettivamente caricato.
  // In caso di errore conserva l'immagine precedente, se disponibile.
  const { data: pub } = uploadErr
    ? { data: null }
    : sb.storage.from(bucket).getPublicUrl(qrImagePath);
  const basePublicUrl = (pub?.publicUrl as string | undefined) || null;

  // cache-buster solo per il consumo client (non cambia il path su storage)
  const qrImageUrl = basePublicUrl
    ? `${basePublicUrl}${basePublicUrl.includes("?") ? "&" : "?"}v=${cacheBuster}`
    : currentQrImageUrl;

  // 4) Update reservation (solo se appartiene al ristorante)
  //    - scrivi qr_url sempre
  //    - scrivi qr_image_url se la colonna esiste
  const updateBase: any = { qr_url: desiredQrUrl };

  // tentativo con qr_image_url
  let { error: upErr } = await sb
    .from("reservations")
    .update({ ...updateBase, qr_image_url: qrImageUrl })
    .eq("id", reservationId)
    .eq("restaurant_id", restaurantId);

  if (upErr && isMissingColumnError(upErr, "qr_image_url")) {
    // fallback: aggiorna solo qr_url
    const r2 = await sb
      .from("reservations")
      .update(updateBase)
      .eq("id", reservationId)
      .eq("restaurant_id", restaurantId);
    upErr = r2.error;
  }

  if (upErr) {
    console.warn(
      `[qr][${traceId}] ensureReservationQrAssets update error:`,
      upErr.message || upErr,
    );
  }

  return {
    qrUrl: desiredQrUrl,
    qrImageUrl,
    qrImagePath: uploadErr ? null : qrImagePath,
  };
}
