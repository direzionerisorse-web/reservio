// app/api/public/event-inquiries/route.ts
// ✅ Enterprise 2030: Rate Limiting + Validation + Honeypot + Tenant safety + Dedupe (schema-compatible)

import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { syncPublicCustomer } from "@/lib/customers/public-customer-sync.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// ==================== UTILITIES ====================

type PublicEventInquiryBody = {
  slug?: unknown;

  // contact
  full_name?: unknown;
  name?: unknown;
  phone?: unknown;
  email?: unknown;

  // pax
  adults?: unknown;
  children?: unknown;

  // timing
  preferred_date?: unknown;
  date?: unknown;
  preferred_time?: unknown;
  time?: unknown;

  // event + message
  event_id?: unknown;
  message?: unknown;
  notes?: unknown;
  area_id?: unknown;
  area?: unknown;
  privacy_consent?: unknown;
  marketing_consent?: unknown;

  // honeypot
  hp?: unknown;
  honeypot?: unknown;
  website?: unknown;
};

const LIMITS = {
  nameMax: 80,
  phoneMax: 40,
  emailMax: 120,
  messageMax: 1200,
  guestsMax: 500,
} as const;

function safeInt(v: any, def: number, min: number, max: number) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

function isValidDateISO(v: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test((v || "").trim());
}

function isValidHHMM(v: string) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test((v || "").trim());
}

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());
}

function isValidPhoneDigits(v: string): boolean {
  const cleaned = String(v || "")
    .trim()
    .replace(/\D/g, "");
  // più permissivo di reservations
  return cleaned.length >= 8 && cleaned.length <= 15;
}

function normPhoneRaw(v: any) {
  return String(v || "")
    .trim()
    .slice(0, LIMITS.phoneMax)
    .replace(/\s+/g, "");
}

function normDigits(v: any) {
  return String(v || "")
    .trim()
    .replace(/\D+/g, "")
    .slice(0, 20);
}

function pickStr(v: any, maxLen = 500) {
  const s = String(v ?? "").trim();
  if (!s) return null;
  return s.slice(0, maxLen);
}

function normalizeEmail(v: any) {
  const s = String(v || "").trim().toLowerCase().slice(0, LIMITS.emailMax);
  return s || null;
}

function sha256Hex(s: string) {
  return createHash("sha256").update(s, "utf8").digest("hex");
}

function getDbClientOrThrow(): any {
  const sb = supabaseAdmin();
  if (!sb) throw new Error("Missing SUPABASE env");
  return sb;
}

function getClientIp(req: Request) {
  const xff = req.headers.get("x-forwarded-for") || "";
  const xrip = req.headers.get("x-real-ip") || "";
  const raw = (xff || xrip || "").trim();
  if (!raw) return "";
  // take first IP in list
  return String(raw).split(",")[0]?.trim() || "";
}

function jsonNoStore(body: any, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "no-store");
  headers.set("Content-Type", "application/json; charset=utf-8");
  return new NextResponse(JSON.stringify(body), {
    ...(init || {}),
    headers,
  });
}

type PublicCustomerSyncResult = {
  customerId: string | null;
  action: string | null;
};

async function safeSyncPublicCustomer(args: {
  sb: any;
  restaurantId: string;
  fullName: string | null;
  phone: string | null;
  email: string | null;
  privacyConsent: boolean;
  marketingConsent: boolean;
  source: string;
  clientIp: string | null;
}): Promise<PublicCustomerSyncResult> {
  try {
    const result = await syncPublicCustomer({
      sb: args.sb,
      restaurantId: args.restaurantId,
      fullName: args.fullName,
      phone: args.phone,
      email: args.email,
      privacyConsent: args.privacyConsent,
      marketingConsent: args.marketingConsent,
      source: args.source,
      clientIp: args.clientIp,
    });

    return {
      customerId: result?.customerId ? String(result.customerId) : null,
      action: result?.action ? String(result.action) : null,
    };
  } catch (error: any) {
    console.error("[POST /api/public/event-inquiries] customer sync warning", {
      error: error?.message || String(error),
      restaurant_id: args.restaurantId,
    });

    return {
      customerId: null,
      action: "failed",
    };
  }
}

/**
 * Public endpoints should avoid leaking which part failed (anti-enumeration).
 * This response is intentionally "neutral".
 */
function neutralAccepted(extra?: Record<string, any>) {
  return jsonNoStore(
    {
      ok: true,
      accepted: true,
      inquiry: { id: null },
      ...(extra || {}),
    },
    { status: 200 },
  );
}

// ==================== RATE LIMITING ====================

const RATE_LIMIT_STORE = new Map<string, { count: number; resetTime: number }>();

function getRateLimitKey(req: Request, slug: string) {
  const ip = getClientIp(req) || "unknown";
  return `rl:event_inq:${slug || "na"}:${ip}`;
}

function pruneRateLimitStore(now: number) {
  for (const [key, entry] of RATE_LIMIT_STORE.entries()) {
    if (now > entry.resetTime) RATE_LIMIT_STORE.delete(key);
  }
}

function checkRateLimit(
  key: string,
  maxRequests: number = 12,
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

  try {
    const sb = getDbClientOrThrow();

    // Be tolerant: malformed JSON should not crash.
    const body = (await req.json().catch(() => ({}))) as PublicEventInquiryBody;

    // Honeypot anti-bot (campo invisibile nel form)
    const honeypot = String(
      (body as any)?.hp ?? (body as any)?.honeypot ?? (body as any)?.website ?? "",
    ).trim();
    if (honeypot) {
      // Neutral success to bots
      return neutralAccepted({ spam: true });
    }

    const slug = String((body as any)?.slug || "")
      .trim()
      .toLowerCase()
      .slice(0, 80);

    const rateLimitKey = getRateLimitKey(req, slug);
    if (!checkRateLimit(rateLimitKey, 12, 60000)) {
      // Rate-limit can be explicit (client UX), keep 429 + Retry-After.
      return jsonNoStore(
        { ok: false, error: "Troppi tentativi. Riprova tra 1 minuto." },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    }

    // ==================== REQUEST VALIDATION ====================

    const full_name = pickStr((body as any)?.full_name ?? (body as any)?.name, LIMITS.nameMax);

    const phoneRaw = pickStr((body as any)?.phone, LIMITS.phoneMax);
    const phoneDigits = normDigits(phoneRaw);

    const emailNorm = normalizeEmail((body as any)?.email);

    const adults = safeInt((body as any)?.adults, 1, 0, LIMITS.guestsMax);
    const children = safeInt((body as any)?.children, 0, 0, LIMITS.guestsMax);
    const guests_total = Math.max(0, adults + children);

    const preferred_date = pickStr((body as any)?.preferred_date ?? (body as any)?.date, 20);
    const preferred_time = pickStr((body as any)?.preferred_time ?? (body as any)?.time, 10);

    const event_id = pickStr((body as any)?.event_id, 80);
    const message = pickStr((body as any)?.message ?? (body as any)?.notes, LIMITS.messageMax);
    const area_id = pickStr((body as any)?.area_id, 80);
    const area = pickStr((body as any)?.area, 120);
    const privacy_consent = (body as any)?.privacy_consent === true;
    const marketing_consent = (body as any)?.marketing_consent === true;

    const hasPhone = !!phoneDigits && isValidPhoneDigits(phoneDigits);
    const hasEmail = !!emailNorm && isValidEmail(emailNorm);

    // NOTE: For public endpoint we validate strictly, but respond neutrally to avoid probing.
    const invalid =
      !slug ||
      (!hasPhone && !hasEmail) ||
      (emailNorm ? !isValidEmail(emailNorm) : false) ||
      (phoneDigits ? !isValidPhoneDigits(phoneDigits) : false) ||
      !privacy_consent ||
      guests_total <= 0 ||
      (preferred_date ? !isValidDateISO(preferred_date) : false) ||
      (preferred_time ? !isValidHHMM(preferred_time) : false);

    if (invalid) {
      return neutralAccepted();
    }

    // ==================== RESTAURANT LOOKUP ====================

    const { data: r, error: rErr } = await sb
      .from("restaurants")
      .select("id, slug, public_enabled")
      .eq("slug", slug)
      .maybeSingle();

    if (rErr) throw rErr;
    if (!r) {
      // Neutral: do not reveal whether slug exists
      return neutralAccepted();
    }

    if ((r as any).public_enabled === false) {
      // Neutral: do not reveal public status
      return neutralAccepted();
    }

    const restaurantId = String((r as any).id);

    const customerSync = await safeSyncPublicCustomer({
      sb,
      restaurantId,
      fullName: full_name,
      phone: phoneRaw || phoneDigits || null,
      email: emailNorm,
      privacyConsent: privacy_consent,
      marketingConsent: marketing_consent,
      source: "public_booking_page",
      clientIp: getClientIp(req) || null,
    });

    // ==================== OPTIONAL EVENT VALIDATION ====================

    if (event_id) {
      const { data: ev, error: evErr } = await sb
        .from("events")
        .select("id, restaurant_id, is_active")
        .eq("id", event_id)
        .maybeSingle();

      if (evErr) throw evErr;

      if (!ev || String((ev as any).restaurant_id) !== restaurantId) {
        // Neutral: do not reveal event validity
        return neutralAccepted();
      }

      if ((ev as any).is_active === false) {
        // Neutral: do not reveal event state
        return neutralAccepted();
      }
    }

    // ==================== DEDUPE ====================
    // Unique per restaurant_id + dedupe_key (indice già presente nella tua migration patch)
    const dedupeMaterial = [
      restaurantId,
      (emailNorm || "").toLowerCase(),
      phoneDigits || "",
      preferred_date || "",
      preferred_time || "",
      String(guests_total),
      event_id || "",
      // anche message “soft”: solo i primi 80 char per evitare hash instabili
      (message || "").slice(0, 80),
    ].join("|");
    const dedupe_key = sha256Hex(dedupeMaterial);

    // ==================== META / HASHES ====================

    const ip = getClientIp(req);
    const ua = req.headers.get("user-agent") || "";

    const ip_hash = ip ? sha256Hex(ip) : null;
    const ua_hash = ua ? sha256Hex(String(ua).slice(0, 300)) : null;

    const meta = {
      source: "public",
      slug,
      privacy_consent,
      marketing_consent,
      consent_source: "public_booking_page",
      area_id: area_id || null,
      area: area || null,
      customer_id: customerSync.customerId,
      customer_sync: customerSync.action,
      duration_ms: Date.now() - startTime,
      received_at: new Date().toISOString(),
      // non mettiamo ip / ua raw per privacy: hai già ip_hash / ua_hash
    };

    // ==================== INSERT (UPSERT DEDUPE) ====================

    const insertPayload: any = {
      restaurant_id: restaurantId,
      event_id: event_id || null,

      full_name: full_name,
      phone: phoneRaw ? normPhoneRaw(phoneRaw) : phoneDigits ? phoneDigits : null,
      email: emailNorm || null,

      adults,
      children,

      preferred_date: preferred_date || null,
      preferred_time: preferred_time || null,

      message: message || null,
      status: "new",

      source: "public",
      honeypot: null,
      ip_hash,
      ua_hash,
      dedupe_key,
      meta,
    };

    // Upsert: se è duplicato, ignore e poi leggiamo quello esistente.
    const { data: up, error: upErr } = await sb
      .from("event_inquiries")
      .upsert([insertPayload], {
        onConflict: "restaurant_id,dedupe_key",
        ignoreDuplicates: true,
      })
      .select("id, restaurant_id, event_id, status, created_at, meta")
      .maybeSingle();

    if (upErr) throw upErr;

    let created = up;
    let deduped = false;

    if (!created) {
      deduped = true;
      const { data: existing, error: exErr } = await sb
        .from("event_inquiries")
        .select("id, restaurant_id, event_id, status, created_at, meta")
        .eq("restaurant_id", restaurantId)
        .eq("dedupe_key", dedupe_key)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (exErr) throw exErr;
      created = existing || { id: null, restaurant_id: restaurantId };
    }

    if ((created as any)?.id) {
      const existingMeta =
        created && typeof (created as any).meta === "object" && (created as any).meta
          ? { ...((created as any).meta as Record<string, any>) }
          : {};

      const mergedMeta = {
        ...existingMeta,
        privacy_consent,
        marketing_consent,
        consent_source: "public_booking_page",
        area_id: area_id || null,
        area: area || null,
        customer_id: customerSync.customerId,
        customer_sync: customerSync.action,
      };

      const { error: metaErr } = await sb
        .from("event_inquiries")
        .update({ meta: mergedMeta })
        .eq("id", String((created as any).id))
        .eq("restaurant_id", restaurantId);

      if (metaErr) {
        console.error("[POST /api/public/event-inquiries] meta update warning", {
          error: metaErr.message || String(metaErr),
          inquiry_id: String((created as any).id),
          restaurant_id: restaurantId,
        });
      } else {
        (created as any).meta = mergedMeta;
      }
    }

    // Keep logs low-PII
    console.log("[POST /api/public/event-inquiries] OK", {
      inquiry_id: (created as any)?.id,
      restaurant_id: restaurantId,
      deduped,
      customer_sync: customerSync.action,
      duration_ms: Date.now() - startTime,
    });

    return jsonNoStore({ ok: true, inquiry: created, deduped }, { status: 200 });
  } catch (err: any) {
    // Avoid logging full stacks with sensitive info unless you explicitly want it
    console.error("[POST /api/public/event-inquiries] ERROR", {
      error: err?.message || String(err),
      duration_ms: Date.now() - startTime,
    });

    return jsonNoStore({ ok: false, error: "Server error" }, { status: 500 });
  }
}
