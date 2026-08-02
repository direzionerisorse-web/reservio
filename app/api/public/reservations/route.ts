// app/api/public/reservations/route.ts

// ✅ VERSIONE ENHANCED 2026: Rate Limiting + Validation + Observability

import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { runReservationPostInsert } from "@/lib/reservations/post-insert.server";
import { syncPublicCustomer } from "@/lib/customers/public-customer-sync.server";
import {
  logNotificationToDb,
  sendReservationNotification,
  updateReservationNotificationStatus,
} from "@/lib/services/notification.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// ==================== UTILITIES ====================

function safeInt(v: any, def: number, min: number, max: number) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

function safeOneLine(v: any): string {
  return String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function isValidDateISO(v: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test((v || "").trim());
}

function isValidHHMM(v: string) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test((v || "").trim());
}

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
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

function isValidPhone(v: string): boolean {
  const cleaned = String(v || "")
    .trim()
    .replace(/\D/g, "");
  return cleaned.length >= 10 && cleaned.length <= 15;
}

function normPhone(v: any) {
  return String(v || "")
    .trim()
    .replace(/\s+/g, "");
}

function normalizePhoneForWhatsApp(v: any): string {
  let cleaned = String(v || "")
    .trim()
    .replace(/[^\d+]/g, "");

  if (cleaned.startsWith("00")) {
    cleaned = cleaned.slice(2);
  }

  if (cleaned.startsWith("+")) {
    cleaned = cleaned.slice(1);
  }

  cleaned = cleaned.replace(/\D+/g, "");

  if (/^\d{6,15}$/.test(cleaned) && !cleaned.startsWith("39")) {
    if (cleaned.startsWith("0") || cleaned.startsWith("3")) {
      cleaned = `39${cleaned}`;
    }
  }

  if (cleaned.length < 6) return "";
  if (cleaned.length > 15) return cleaned.slice(0, 15);

  return cleaned;
}

type OperatingWindow = { start: string; end: string; cap?: number | null };
type OperatingHours = Partial<
  Record<
    "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat",
    OperatingWindow[]
  >
>;

function parseTimeToMinutes(hhmm: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec((hhmm || "").trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

function weekdayKey(
  dateISO: string,
  timeZone: string,
): { key: keyof OperatingHours; idx: number } | null {
  const d = new Date(`${dateISO}T12:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return null;

  const w = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone,
  }).format(d);

  const map: Record<string, { key: keyof OperatingHours; idx: number }> = {
    Sun: { key: "sun", idx: 0 },
    Mon: { key: "mon", idx: 1 },
    Tue: { key: "tue", idx: 2 },
    Wed: { key: "wed", idx: 3 },
    Thu: { key: "thu", idx: 4 },
    Fri: { key: "fri", idx: 5 },
    Sat: { key: "sat", idx: 6 },
  };

  return map[w] || null;
}

function findWindowForTime(
  windows: OperatingWindow[],
  timeHHMM: string,
): OperatingWindow | null {
  const t = parseTimeToMinutes(timeHHMM);
  if (t === null) return null;

  for (const w of windows || []) {
    const s = parseTimeToMinutes(w.start);
    const e = parseTimeToMinutes(w.end);
    if (s === null || e === null) continue;
    if (e < s) continue;
    if (t >= s && t <= e) return w;
  }

  return null;
}

async function areaBelongsToRestaurantOrExists(
  sb: any,
  areaId: string,
  restaurantId: string,
): Promise<boolean> {
  try {
    const q1 = await sb
      .from("restaurant_areas")
      .select("id, restaurant_id")
      .eq("id", areaId)
      .maybeSingle();

    if (!q1.error && q1.data) {
      const rid = (q1.data as any).restaurant_id;
      if (!rid) return true;
      return String(rid) === String(restaurantId);
    }

    const q2 = await sb
      .from("restaurant_areas")
      .select("id")
      .eq("id", areaId)
      .maybeSingle();

    return !!q2.data;
  } catch (e) {
    console.error("Error validating area:", e);
    return false;
  }
}

function getDbClientOrThrow(): any {
  const sb = supabaseAdmin();
  if (!sb) throw new Error("Missing SUPABASE env");
  return sb;
}

function computeRowPax(x: any): number {
  const paxValue = x?.pax;
  if (Number.isFinite(Number(paxValue))) {
    return Math.max(0, Math.trunc(Number(paxValue)));
  }

  const a = x?.adults ?? x?.guests_adults ?? 0;
  const c = x?.children ?? x?.guests_children ?? 0;
  const sum = Number(a || 0) + Number(c || 0);

  return Number.isFinite(sum) ? Math.max(0, Math.trunc(sum)) : 0;
}

function buildCustomerReservationShareText(args: {
  restaurantName: string;
  name: string;
  date: string;
  time: string;
  pax: number;
  areaName?: string | null;
  qrImageUrl?: string | null;
  modifyUrl?: string | null;
}) {
  const qrImageUrl = safeOneLine(args.qrImageUrl);

  const lines = [
    `Prenotazione confermata da ${safeOneLine(args.restaurantName) || "il locale"}`,
    "",
    `Nome: ${safeOneLine(args.name) || "Cliente"}`,
    `Data: ${args.date}`,
    `Ora: ${args.time}`,
    `Persone: ${args.pax}`,
    args.areaName ? `Area: ${safeOneLine(args.areaName)}` : "",
    "",
    qrImageUrl
      ? `QR check-in:\n${qrImageUrl}`
      : "QR check-in: lo trovi nel riepilogo della prenotazione.",
    "",
    args.modifyUrl ? `Gestisci prenotazione:\n${args.modifyUrl}` : "",
  ].filter(Boolean);

  return lines.join("\n");
}

function buildCustomerWhatsAppShareUrl(message: string, phone?: string | null) {
  const text = String(message || "").trim();
  if (!text) return null;

  const normalizedPhone = normalizePhoneForWhatsApp(phone);
  if (!normalizedPhone) {
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(text)}`;
}

function buildTelegramReservationStartUrl(
  reservationToken: string | null | undefined,
) {
  const botUsername = safeOneLine(
    process.env.TELEGRAM_BOT_USERNAME ||
      process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME,
  ).replace(/^@+/, "");

  const token = safeOneLine(reservationToken);

  if (!botUsername || !token) return null;

  return `https://t.me/${encodeURIComponent(botUsername)}?start=${encodeURIComponent(
    `reservation_${token}`,
  )}`;
}

function extractPostInsertUrl(
  post: any,
  key: "qrImageUrl" | "checkInUrl" | "modifyUrl" | "cancelUrl" | "manageToken",
) {
  const candidates =
    key === "qrImageUrl"
      ? [
          post?.qrImageUrl,
          post?.qr_image_url,
          post?.reservation?.qrImageUrl,
          post?.reservation?.qr_image_url,
          post?.data?.qrImageUrl,
          post?.data?.qr_image_url,
        ]
      : key === "checkInUrl"
        ? [
            post?.checkInUrl,
            post?.check_in_url,
            post?.qrUrl,
            post?.qr_url,
            post?.reservation?.checkInUrl,
            post?.reservation?.check_in_url,
            post?.reservation?.qrUrl,
            post?.reservation?.qr_url,
            post?.data?.checkInUrl,
            post?.data?.check_in_url,
            post?.data?.qrUrl,
            post?.data?.qr_url,
          ]
        : key === "modifyUrl"
          ? [
              post?.modifyUrl,
              post?.modify_url,
              post?.reservation?.modifyUrl,
              post?.reservation?.modify_url,
              post?.data?.modifyUrl,
              post?.data?.modify_url,
            ]
          : key === "cancelUrl"
            ? [
                post?.cancelUrl,
                post?.cancel_url,
                post?.reservation?.cancelUrl,
                post?.reservation?.cancel_url,
                post?.data?.cancelUrl,
                post?.data?.cancel_url,
              ]
            : [
                post?.manageToken,
                post?.manage_token,
                post?.publicManageToken,
                post?.public_manage_token,
                post?.customerManageToken,
                post?.customer_manage_token,
                post?.reservation?.manageToken,
                post?.reservation?.manage_token,
                post?.reservation?.publicManageToken,
                post?.reservation?.public_manage_token,
                post?.reservation?.customerManageToken,
                post?.reservation?.customer_manage_token,
                post?.data?.manageToken,
                post?.data?.manage_token,
                post?.data?.publicManageToken,
                post?.data?.public_manage_token,
                post?.data?.customerManageToken,
                post?.data?.customer_manage_token,
              ];

  return candidates.map(safeOneLine).find(Boolean) || null;
}

async function sendPublicReservationEmailIfPossible(args: {
  sb: any;
  created: any;
  post: any;
  restaurantId: string;
  restaurantName: string;
  restaurantEmail: string;
  restaurantLogoUrl: string;
  restaurantPhone: string;
  name: string;
  email: string | null;
  date: string;
  time: string;
  pax: number;
  areaName: string | null;
}) {
  const email = safeOneLine(args.email).toLowerCase();
  if (!email || !isValidEmail(email)) return null;

  const qrImageUrl =
    safeOneLine(args.created?.qr_image_url) ||
    extractPostInsertUrl(args.post, "qrImageUrl");

  const checkInUrl =
    safeOneLine(args.created?.qr_url) ||
    extractPostInsertUrl(args.post, "checkInUrl");

  const modifyUrl = extractPostInsertUrl(args.post, "modifyUrl");
  const cancelUrl = extractPostInsertUrl(args.post, "cancelUrl");
  const manageToken =
    extractPostInsertUrl(args.post, "manageToken") ||
    safeOneLine(args.created?.public_manage_token) ||
    safeOneLine(args.created?.customer_manage_token) ||
    safeOneLine(args.created?.meta?.public_manage_token) ||
    safeOneLine(args.created?.meta?.customer_manage_token);

  const telegramStartUrl = buildTelegramReservationStartUrl(manageToken);
  const shareText = buildCustomerReservationShareText({
    restaurantName: args.restaurantName,
    name: args.name,
    date: formatDateForUser(args.date),
    time: formatTimeForUser(args.time),
    pax: args.pax,
    areaName: args.areaName,
    qrImageUrl,
    modifyUrl,
  });
  const whatsappShareUrl = buildCustomerWhatsAppShareUrl(
    shareText,
    args.created?.phone,
  );

  const payload = {
    restaurantId: args.restaurantId,
    reservationId: String(args.created?.id),
    method: "email" as const,
    recipientId: email,
    audience: "customer" as const,
    reservationKind: "service" as const,
    customerName: args.name,
    customerPhone: args.created?.phone,
    customerEmail: email,
    date: args.date,
    time: args.time,
    pax: args.pax,
    area: args.areaName || args.created?.area || args.created?.area_id || "",
    qrImageUrl,
    checkInUrl: undefined,
    restaurantName: args.restaurantName,
    restaurantEmail: args.restaurantEmail,
    restaurantLogoUrl: args.restaurantLogoUrl,
    restaurantPhone: args.restaurantPhone,
    modifyUrl: modifyUrl || undefined,
    cancelUrl: cancelUrl || undefined,
    whatsappShareUrl,
    telegramStartUrl,
  };

  const result = await sendReservationNotification(payload);

  await logNotificationToDb(args.sb, payload, result);
  await updateReservationNotificationStatus(
    args.sb,
    payload.reservationId,
    args.restaurantId,
    "email",
    result,
  );

  return {
    ok: result.ok,
    method: result.method,
    messageId: result.messageId,
    error: result.error,
    qrImageUrl: qrImageUrl || null,
    checkInUrl: checkInUrl || null,
    modifyUrl: modifyUrl || null,
    cancelUrl: cancelUrl || null,
    whatsappShareUrl,
    telegramStartUrl,
  };
}

async function sendStaffTelegramReservationNotificationIfPossible(args: {
  sb: any;
  created: any;
  restaurantId: string;
  restaurantName: string;
  telegramRecipientId: string | null;
  name: string;
  phone: string | null;
  date: string;
  time: string;
  pax: number;
  areaName: string | null;
  notes: string;
  specialRequests: string;
  reservationKind: "service" | "event";
}) {
  const recipientId = safeOneLine(args.telegramRecipientId);

  if (!recipientId) {
    console.warn("[notify][telegram][staff] skipped: chat id mancante");
    return {
      ok: false,
      method: "telegram" as const,
      error:
        "Chat ID Telegram staff mancante per questo ristorante.",
    };
  }

  // Idempotenza best-effort: un retry sullo stesso record non deve ripetere
  // l'avviso. Il doppio filtro mantiene la verifica confinata al tenant.
  const { data: existingNotification, error: existingNotificationError } =
    await args.sb
      .from("notification_logs")
      .select("id")
      .eq("restaurant_id", args.restaurantId)
      .eq("reservation_id", String(args.created?.id))
      .eq("notification_method", "telegram")
      .eq("status", "sent")
      .eq("message_type", "text")
      .limit(1)
      .maybeSingle();

  if (existingNotificationError) {
    console.warn(
      "[notify][telegram][staff] dedupe check failed:",
      existingNotificationError.message,
    );
  } else if (existingNotification) {
    console.info("[notify][telegram][staff] duplicate skipped", {
      restaurantId: args.restaurantId,
      reservationId: String(args.created?.id),
    });
    return {
      ok: true,
      method: "telegram" as const,
      skipped: "duplicate" as const,
    };
  }

  const payload = {
    restaurantId: args.restaurantId,
    reservationId: String(args.created?.id),
    method: "telegram" as const,
    recipientId,
    audience: "staff" as const,
    reservationKind: args.reservationKind,
    customerName: args.name,
    customerPhone: args.phone,
    date: args.date,
    time: args.time,
    pax: args.pax,
    area: args.areaName || args.created?.area || args.created?.area_id || "",
    notes: args.notes,
    specialRequests: args.specialRequests,
    restaurantName: args.restaurantName,
    qrImageUrl: null,
  };

  const result = await sendReservationNotification(payload);

  await logNotificationToDb(args.sb, payload, result);

  return {
    ok: result.ok,
    method: result.method,
    messageId: result.messageId,
    error: result.error,
  };
}

// ==================== RATE LIMITING ====================

const RATE_LIMIT_STORE = new Map<string, { count: number; resetTime: number }>();

function getRateLimitKey(req: Request): string {
  const ip =
    req.headers.get("x-forwarded-for") ||
    req.headers.get("x-real-ip") ||
    "unknown";

  return `rl:${ip}`;
}

function getClientIp(req: Request): string | null {
  const xff = req.headers.get("x-forwarded-for") || "";
  const xrip = req.headers.get("x-real-ip") || "";
  const raw = (xff || xrip || "").trim();

  if (!raw) return null;
  return String(raw).split(",")[0]?.trim() || null;
}

function pruneRateLimitStore(now: number) {
  for (const [key, entry] of RATE_LIMIT_STORE.entries()) {
    if (now > entry.resetTime) RATE_LIMIT_STORE.delete(key);
  }
}

function checkRateLimit(
  key: string,
  maxRequests: number = 10,
  windowMs: number = 60000,
): boolean {
  const now = Date.now();
  pruneRateLimitStore(now);

  const entry = RATE_LIMIT_STORE.get(key);

  if (!entry || now > entry.resetTime) {
    RATE_LIMIT_STORE.set(key, { count: 1, resetTime: now + windowMs });
    return true;
  }

  entry.count++;
  return entry.count <= maxRequests;
}

// ==================== MAIN HANDLER ====================

export async function POST(req: Request) {
  const startTime = Date.now();
  const rateLimitKey = getRateLimitKey(req);

  try {
    if (!checkRateLimit(rateLimitKey, 10, 60000)) {
      return NextResponse.json(
        { ok: false, error: "Troppi tentativi. Riprova tra 1 minuto." },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    }

    const sb = getDbClientOrThrow();
    const body = await req.json().catch(() => ({}) as any);

    const slug = String(body?.slug || "")
      .trim()
      .toLowerCase();
    const name = String(body?.name || "").trim();
    const phone = normPhone(body?.phone);
    const email = body?.email ? String(body.email).trim() : null;
    const date = String(body?.date || "").trim();
    const time = String(body?.time || "").trim();

    const paxFromBody = Number.isFinite(Number(body?.pax))
      ? safeInt(body?.pax, 2, 1, 60)
      : 0;

    const ga = safeInt(
      body?.guests_adults ?? body?.adults,
      paxFromBody || 2,
      0,
      60,
    );
    const gc = safeInt(body?.guests_children ?? body?.children, 0, 0, 60);
    const pax = paxFromBody > 0 ? paxFromBody : safeInt(ga + gc, 2, 1, 60);

    const guests_adults = ga;
    const guests_children = gc;

    const area_id = body?.area_id ? String(body.area_id).trim() : null;
    const area_name = body?.area ? String(body.area).trim() : null;

    const notes = body?.notes ? String(body.notes).trim() : "";
    const special_requests = body?.special_requests
      ? String(body.special_requests).trim()
      : "";

    const privacy_consent = body?.privacy_consent === true;
    const marketing_consent = body?.marketing_consent === true;

    const reservation_kind_raw = String(
      body?.reservation_kind ?? body?.kind ?? "service",
    )
      .trim()
      .toLowerCase();

    const reservation_kind: "service" | "event" =
      reservation_kind_raw === "event" ? "event" : "service";

    const service_period_raw = String(body?.service_period ?? "")
      .trim()
      .toLowerCase();

    const service_period: "lunch" | "dinner" | null =
      reservation_kind === "service"
        ? service_period_raw === "lunch" || service_period_raw === "dinner"
          ? (service_period_raw as "lunch" | "dinner")
          : "dinner"
        : null;

    const errors: string[] = [];

    if (!slug) errors.push("slug_required");
    if (!name || name.length < 2) errors.push("name_invalid");
    if (!phone || !isValidPhone(phone)) errors.push("phone_invalid");
    if (reservation_kind === "service" && !email) {
      errors.push("email_required_for_table_reservation");
    }
    if (email && !isValidEmail(email)) errors.push("email_invalid");
    if (!date || !isValidDateISO(date)) errors.push("date_invalid");
    if (!time || !isValidHHMM(time)) errors.push("time_invalid");
    if (pax < 1 || pax > 60) errors.push("pax_invalid");
    if (!privacy_consent) errors.push("privacy_consent_required");
    if (reservation_kind !== "service" && reservation_kind !== "event") {
      errors.push("reservation_kind_invalid");
    }
    if (reservation_kind === "service" && !service_period) {
      errors.push("service_period_invalid");
    }

    const dateObj = new Date(`${date}T${time}:00`);
    if (dateObj < new Date()) errors.push("date_past");

    if (errors.length > 0) {
      return NextResponse.json(
        { ok: false, error: "Validation error", details: errors },
        { status: 400 },
      );
    }

    // ==================== RESTAURANT LOOKUP ====================

    const { data: r, error: rErr } = await sb
      .from("restaurants")
      .select(
        "id, name, slug, owner_email, email, phone, logo_url, telegram_user_id, public_enabled, timezone, capacity_per_slot, operating_hours, closed_weekdays",
      )
      .eq("slug", slug)
      .maybeSingle();

    if (rErr) throw rErr;

    if (!r) {
      return NextResponse.json(
        { ok: false, error: "Restaurant not found" },
        { status: 404 },
      );
    }

    if ((r as any).public_enabled === false) {
      return NextResponse.json(
        { ok: false, error: "Public reservations disabled" },
        { status: 403 },
      );
    }

    const restaurantId = String((r as any).id);
    const restaurantSlug = safeOneLine((r as any).slug) || slug;
    const restaurantName =
      safeOneLine((r as any).name) || restaurantSlug || "il locale";
    const restaurantEmail =
      safeOneLine((r as any).email) || safeOneLine((r as any).owner_email);
    const restaurantLogoUrl = safeOneLine((r as any).logo_url);
    const restaurantPhone = safeOneLine((r as any).phone);
    const telegramRecipientId = safeOneLine((r as any).telegram_user_id) || null;

    const timezone = String((r as any).timezone || "Europe/Rome");
    const globalCap = safeInt((r as any).capacity_per_slot, 200, 1, 5000);

    // ==================== AREA VALIDATION ====================

    if (area_id) {
      const isValidArea = await areaBelongsToRestaurantOrExists(
        sb,
        area_id,
        restaurantId,
      );

      if (!isValidArea) {
        return NextResponse.json(
          { ok: false, error: "Invalid area for this restaurant" },
          { status: 400 },
        );
      }
    }

    // ==================== OPERATING HOURS VALIDATION ====================

    const wk = weekdayKey(date, timezone);

    if (!wk) {
      return NextResponse.json(
        { ok: false, error: "Invalid date" },
        { status: 400 },
      );
    }

    let isSpecialClosed = false;

    try {
      const { data: closure } = await sb
        .from("restaurant_closures")
        .select("date")
        .eq("restaurant_id", restaurantId)
        .eq("date", date)
        .maybeSingle();

      isSpecialClosed = !!closure;
    } catch {
      isSpecialClosed = false;
    }

    const closedWeekdays: number[] = Array.isArray((r as any).closed_weekdays)
      ? ((r as any).closed_weekdays as number[])
      : [];

    const isWeeklyClosed = closedWeekdays.includes(wk.idx);
    const op: OperatingHours = ((r as any).operating_hours as any) || {};
    const windows = Array.isArray(op[wk.key])
      ? (op[wk.key] as OperatingWindow[])
      : [];

    if (isWeeklyClosed || isSpecialClosed || windows.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "Closed on this day",
          details: {
            closed_weekly: isWeeklyClosed,
            closed_special: isSpecialClosed,
          },
        },
        { status: 409 },
      );
    }

    const w = findWindowForTime(windows, time);

    if (!w) {
      return NextResponse.json(
        {
          ok: false,
          error: "Time not available for this day",
          details: { date, time },
        },
        { status: 400 },
      );
    }

    const windowCapRaw = w?.cap;
    const windowCap =
      windowCapRaw == null
        ? globalCap
        : safeInt(windowCapRaw, globalCap, 1, 5000);
    const effectiveCap = Math.min(globalCap, windowCap);

    // ==================== CAPACITY CHECK ====================

    const { data: rows, error: occErr } = await sb
      .from("reservations")
      .select("time,pax,adults,children,guests_adults,guests_children,status")
      .eq("restaurant_id", restaurantId)
      .eq("date", date)
      .eq("time", time)
      .neq("status", "cancelled")
      .neq("status", "canceled");

    if (occErr) throw occErr;

    let used = 0;
    for (const x of rows || []) used += computeRowPax(x);

    const remaining = Math.max(0, effectiveCap - used);

    if (remaining < pax) {
      let suggestedTime: string | null = null;

      try {
        const origin = new URL(req.url).origin;
        const avUrl = `${origin}/api/public/availability?slug=${encodeURIComponent(slug)}&date=${encodeURIComponent(date)}`;
        const avRes = await fetch(avUrl, {
          method: "GET",
          headers: { "cache-control": "no-store" },
        });

        const avJson = await avRes.json().catch(() => null as any);

        if (avRes.ok && avJson && Array.isArray((avJson as any).slots)) {
          const slots = (avJson as any).slots as Array<{
            time: string;
            remaining: number;
          }>;

          const sorted = slots
            .filter((s) => isValidHHMM(s.time))
            .sort(
              (a, b) =>
                parseTimeToMinutes(a.time)! - parseTimeToMinutes(b.time)!,
            );

          const tReq = parseTimeToMinutes(time) ?? 0;
          const after = sorted.find(
            (s) =>
              parseTimeToMinutes(s.time)! >= tReq && Number(s.remaining) >= pax,
          );
          const any = sorted.find((s) => Number(s.remaining) >= pax);

          suggestedTime = (after || any)?.time ?? null;
        }
      } catch (e) {
        console.warn("Could not fetch availability for suggestion:", e);
      }

      return NextResponse.json(
        {
          ok: false,
          error: "Slot full",
          details: {
            used,
            remaining,
            capacity_effective: effectiveCap,
            suggested_time: suggestedTime,
          },
        },
        { status: 409 },
      );
    }

    const customerSync = await syncPublicCustomer({
      sb,
      restaurantId,
      fullName: name,
      phone,
      email,
      privacyConsent: privacy_consent,
      marketingConsent: marketing_consent,
      source: "public_booking_page",
      clientIp: getClientIp(req),
    });

    // ==================== INSERT RESERVATION ====================

    const insertPayload: any = {
      restaurant_id: restaurantId,
      customer_id: customerSync.customerId,
      name,
      phone,
      email,
      date,
      time,
      pax,
      guests_adults,
      guests_children,
      area_id,
      area: area_name,
      notes,
      special_requests,
      status: "confirmed",
      reservation_kind,
      service_period,
      source: "public",
      meta: {
        capacity_global: globalCap,
        capacity_window: windowCap,
        capacity_effective: effectiveCap,
        request_duration_ms: Date.now() - startTime,
        privacy_consent,
        marketing_consent,
        consent_source: "public_booking_page",
        customer_sync: customerSync.action,
      },
    };

    const { data: created, error: insErr } = await sb
      .from("reservations")
      .insert([insertPayload])
      .select("*")
      .single();

    if (insErr) throw insErr;

    // ==================== POST-INSERT HOOK ====================

    const publicBaseUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.PUBLIC_APP_URL ||
      process.env.APP_BASE_URL ||
      new URL(req.url).origin;

    const post = await runReservationPostInsert({
      sb,
      reservationId: String((created as any).id),
      restaurantId,
      publicBaseUrl,
    });

    const emailNotification = await sendPublicReservationEmailIfPossible({
      sb,
      created,
      post,
      restaurantId,
      restaurantName,
      restaurantEmail,
      restaurantLogoUrl,
      restaurantPhone,
      name,
      email,
      date,
      time,
      pax,
      areaName: area_name,
    });

    const staffTelegramNotification =
      await sendStaffTelegramReservationNotificationIfPossible({
        sb,
        created,
        restaurantId,
        restaurantName,
        telegramRecipientId,
        name,
        phone,
        date,
        time,
        pax,
        areaName: area_name,
        notes,
        specialRequests: special_requests,
        reservationKind: reservation_kind,
      });

    console.log("[POST /api/public/reservations] SUCCESS", {
      reservation_id: (created as any).id,
      restaurant_id: restaurantId,
      pax,
      date,
      time,
      email_notification: emailNotification?.ok ?? null,
      staff_telegram_notification: staffTelegramNotification?.ok ?? null,
      modify_url_ready: Boolean(emailNotification?.modifyUrl),
      cancel_url_ready: Boolean(emailNotification?.cancelUrl),
      duration_ms: Date.now() - startTime,
    });

    return NextResponse.json(
      {
        ok: true,
        reservation: created,
        post,
        customerActions: {
          qrImageUrl: emailNotification?.qrImageUrl || null,
          checkInUrl: null,
          modifyUrl: emailNotification?.modifyUrl || null,
          cancelUrl: emailNotification?.cancelUrl || null,
          whatsappShareUrl: emailNotification?.whatsappShareUrl || null,
          telegramStartUrl: emailNotification?.telegramStartUrl || null,
        },
        notifications: {
          email: emailNotification,
          staffTelegram: staffTelegramNotification,
        },
        capacity: {
          global: globalCap,
          window: windowCap,
          effective: effectiveCap,
          used_before_insert: used,
          remaining_after_insert: Math.max(0, effectiveCap - (used + pax)),
        },
      },
      { status: 200 },
    );
  } catch (err: any) {
    console.error("[POST /api/public/reservations] ERROR", {
      error: err?.message,
      duration_ms: Date.now() - startTime,
      stack: err?.stack,
    });

    return NextResponse.json(
      { ok: false, error: err?.message || "Server error" },
      { status: 500 },
    );
  }
}
