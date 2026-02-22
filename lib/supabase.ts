// lib/supabase.ts
// ------------------------------------------------------
// SUPABASE CLIENT (usa singleton da lib/supabaseClient)
// ------------------------------------------------------
import { supabase } from "./supabaseClient";

// ------------------------------------------------------
// AUTH
// ------------------------------------------------------
export const signUpWithEmail = async (email: string, password: string) => {
  try {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    return { user: data.user, error: null as any };
  } catch (error) {
    return { user: null, error };
  }
};

export const signInWithEmail = async (email: string, password: string) => {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    return { user: data.user, session: data.session, error: null as any };
  } catch (error) {
    return { user: null, session: null, error };
  }
};

export const signOut = async () => {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    return { error: null as any };
  } catch (error) {
    return { error };
  }
};

export const getCurrentUser = async () => {
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    return { user: data.user, error: null as any };
  } catch (error) {
    return { user: null, error };
  }
};

// ------------------------------------------------------
// RESERVATIONS
// ------------------------------------------------------
export const createReservation = async (reservation: Record<string, any>) => {
  try {
    const now = new Date().toISOString();

    const { data, error } = await supabase
      .from("reservations")
      .insert([
        {
          ...reservation,
          status: "pending",
          // 2030: snake_case coerente con DB
          created_at: now,
          updated_at: now,
        } as any,
      ])
      .select();

    if (error) throw error;
    return { reservation: data?.[0] ?? null, error: null as any };
  } catch (error) {
    return { reservation: null, error };
  }
};

export const getReservations = async (userId: string) => {
  try {
    const { data, error } = await supabase
      .from("reservations")
      .select("*")
      // 2030: naming coerente in DB (snake_case)
      .eq("user_id", userId)
      .order("date", { ascending: false });

    if (error) throw error;
    return { reservations: data || [], error: null as any };
  } catch (error) {
    return { reservations: [], error };
  }
};

// ------------------------------------------------------
// BASE: UPDATE RESERVATION (USATO INTERNAMENTE)
// ------------------------------------------------------
export const updateReservation = async (
  id: string,
  updates: Record<string, any>,
) => {
  try {
    const { data, error } = await supabase
      .from("reservations")
      .update({
        ...updates,
        // 2030: snake_case coerente con DB
        updated_at: new Date().toISOString(),
      } as any)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    return { reservation: data, error: null as any };
  } catch (error) {
    return { reservation: null, error };
  }
};

export const cancelReservation = async (id: string) => {
  return updateReservation(id, { status: "cancelled" });
};

// ------------------------------------------------------
// QR CODE
// ------------------------------------------------------
export const generateQRCode = async (reservationId: string) => {
  try {
    const { data, error } = await supabase
      .from("reservations")
      // 2030: naming coerente in DB (snake_case)
      .select("qr_code")
      .eq("id", reservationId)
      .single();

    if (error) throw error;
    return { qrCode: (data as any)?.qr_code ?? null, error: null as any };
  } catch (error) {
    return { qrCode: null, error };
  }
};

// ------------------------------------------------------
// CHECK-IN (USATA DAL QR SCANNER)
// ------------------------------------------------------
export const updateReservationStatus = async (
  id: string,
  updates: {
    status: string;
    check_in_at?: string | null;
    check_out_at?: string | null;
  },
) => {
  try {
    const payload: any = {
      status: updates.status,
      // 2030: snake_case coerente in DB
      updated_at: new Date().toISOString(),
    };

    if (updates.check_in_at !== undefined)
      payload.check_in_at = updates.check_in_at;
    if (updates.check_out_at !== undefined)
      payload.check_out_at = updates.check_out_at;

    const { data, error } = await supabase
      .from("reservations")
      .update(payload)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    return { reservation: data, error: null as any };
  } catch (error) {
    return { reservation: null, error };
  }
};

// ------------------------------------------------------
// MENU / EVENTI / LOYALTY (2030 hardening)
// ------------------------------------------------------
export const getMenuItems = async (restaurantId?: string) => {
  try {
    let query = supabase.from("menu_items").select("*");
    // 2030: naming coerente in DB (snake_case)
    if (restaurantId) query = query.eq("restaurant_id", restaurantId);

    const { data, error } = await query;
    if (error) throw error;

    return { items: data || [], error: null as any };
  } catch (error) {
    return { items: [], error };
  }
};

export const getEvents = async (restaurantId?: string) => {
  try {
    // ✅ Ora la tabella esiste nel Database type: niente sbAny
    let query = supabase.from("events").select("*").order("date");

    // 2030: naming coerente in DB (snake_case)
    if (restaurantId) query = query.eq("restaurant_id", restaurantId);

    const { data, error } = await query;
    if (error) throw error;

    return { events: data || [], error: null as any };
  } catch (error) {
    return { events: [], error };
  }
};

export const bookEvent = async (eventId: string, userId: string) => {
  try {
    const payload = [
      {
        // 2030: naming coerente in DB (snake_case)
        event_id: eventId,
        user_id: userId,
        booked_at: new Date().toISOString(),
      },
    ];

    // ✅ Ora la tabella esiste nel Database type: niente sbAny
    const { data, error } = await supabase
      .from("event_bookings")
      .insert(payload as any)
      .select();

    if (error) throw error;
    return { booking: data?.[0] ?? null, error: null as any };
  } catch (error) {
    return { booking: null, error };
  }
};

// ------------------------------------------------------
// EVENT INQUIRIES (public slug: richiesta preventivo / info)
// 2050-ready: canale “preventivo” senza rompere il resto
// ------------------------------------------------------

export type EventInquiryStatus =
  | "new"
  | "contacted"
  | "confirmed"
  | "cancelled"
  | "closed";

export type EventInquiryUI = {
  id: string;
  restaurant_id: string;
  event_id: string | null;

  full_name: string | null;
  phone: string | null;
  email: string | null;

  adults: number;
  children: number;

  guests_total?: number | null;

  preferred_date: string | null; // YYYY-MM-DD (date)
  preferred_time: string | null; // HH:MM:SS (time)

  message: string | null;
  status: EventInquiryStatus;

  source: string | null;

  created_at: string | null;
  updated_at: string | null;

  meta?: any;
};

function asStringOrNull(v: any, maxLen = 2000): string | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  return s.slice(0, maxLen);
}

function asNumberOr(v: any, def: number) {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}

function normalizeEventInquiryStatus(v: any): EventInquiryStatus {
  const s = String(v || "").trim().toLowerCase();
  if (s === "contacted") return "contacted";
  if (s === "confirmed") return "confirmed";
  if (s === "cancelled") return "cancelled";
  if (s === "closed") return "closed";
  return "new";
}

export function normalizeEventInquiry(row: any): EventInquiryUI | null {
  if (!row) return null;

  const id = asStringOrNull((row as any).id, 120);
  const restaurant_id = asStringOrNull((row as any).restaurant_id, 120);
  if (!id || !restaurant_id) return null;

  const adults = Math.max(0, Math.trunc(asNumberOr((row as any).adults, 0)));
  const children = Math.max(0, Math.trunc(asNumberOr((row as any).children, 0)));

  const guests_total_raw = (row as any).guests_total;
  const guests_total =
    guests_total_raw === null || guests_total_raw === undefined
      ? null
      : Math.max(0, Math.trunc(asNumberOr(guests_total_raw, adults + children)));

  return {
    id,
    restaurant_id,
    event_id: asStringOrNull((row as any).event_id, 120),

    full_name: asStringOrNull((row as any).full_name, 200),
    phone: asStringOrNull((row as any).phone, 80),
    email: asStringOrNull((row as any).email, 200),

    adults,
    children,
    guests_total,

    preferred_date: asStringOrNull((row as any).preferred_date, 30),
    preferred_time: asStringOrNull((row as any).preferred_time, 16),

    message: asStringOrNull((row as any).message, 2000),
    status: normalizeEventInquiryStatus((row as any).status),

    source: asStringOrNull((row as any).source, 60),

    created_at: asStringOrNull((row as any).created_at, 60),
    updated_at: asStringOrNull((row as any).updated_at, 60),

    meta: (row as any).meta ?? null,
  };
}

export type ListEventInquiriesParams = {
  restaurantId?: string; // se sei in admin: REQUIRED, ma lasciamo optional per compat
  status?: EventInquiryStatus | "all";
  search?: string; // name/email/phone
  page?: number; // 1-based
  pageSize?: number; // default 25
};

export const listEventInquiries = async (params: ListEventInquiriesParams) => {
  try {
    const restaurantId = (params?.restaurantId || "").trim();
    const status = params?.status ?? "all";
    const search = String(params?.search || "").trim();
    const page = Math.max(1, Math.trunc(Number(params?.page ?? 1) || 1));
    const pageSize = Math.max(
      1,
      Math.min(100, Math.trunc(Number(params?.pageSize ?? 25) || 25)),
    );
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    // Fail-closed soft: se manca restaurantId non facciamo query “wide”.
    if (!restaurantId) {
      return { inquiries: [] as EventInquiryUI[], count: 0, error: null as any };
    }

    let q = supabase
      .from("event_inquiries")
      .select(
        "id,restaurant_id,event_id,full_name,phone,email,adults,children,guests_total,preferred_date,preferred_time,message,status,source,created_at,updated_at,meta",
        { count: "exact" },
      )
      .eq("restaurant_id", restaurantId);

    if (status && status !== "all") {
      q = q.eq("status", status);
    }

    if (search) {
      const s = search.replace(/[%_]/g, "\\$&");
      q = q.or(
        `full_name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%`,
      );
    }

    const { data, error, count } = await q
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) throw error;

    const inquiries = (data || [])
      .map((row: any) => normalizeEventInquiry(row))
      .filter(Boolean) as EventInquiryUI[];

    return { inquiries, count: count ?? inquiries.length, error: null as any };
  } catch (error) {
    return { inquiries: [] as EventInquiryUI[], count: 0, error };
  }
};

/**
 * Public inquiry creation:
 * - In Enterprise 2030, la scrittura PUBLIC deve passare dalla route server
 *   (rate-limit, honeypot, dedupe, tenant safety).
 *
 * Compat:
 * - Continuiamo ad esporre createEventInquiry(inquiry) ma internamente
 *   usiamo /api/public/event-inquiries quando siamo in browser.
 */
export const createEventInquiry = async (inquiry: Record<string, any>) => {
  try {
    if (typeof window !== "undefined") {
      const res = await fetch("/api/public/event-inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(inquiry || {}),
      });

      const json = (await res.json().catch(() => null)) as any;

      if (!res.ok) {
        return { inquiry: null, error: json?.error || `HTTP ${res.status}` };
      }

      return { inquiry: json?.inquiry ?? null, error: null as any };
    }

    return { inquiry: null, error: new Error("createEventInquiry: browser-only") };
  } catch (error) {
    return { inquiry: null, error };
  }
};

// ------------------------------------------------------
// ADMIN HELPERS: status update (membership-gated route) + fallback
// ------------------------------------------------------

export const updateEventInquiryStatus = async (args: {
  id: string;
  status: EventInquiryStatus;
  restaurantId?: string; // ✅ per fail-closed nel fallback
}) => {
  try {
    const id = String(args?.id || "").trim();
    const status = args?.status;
    const restaurantId = String(args?.restaurantId || "").trim();

    if (!id) throw new Error("Missing inquiry id");
    if (!status) throw new Error("Missing status");

    // Endpoint (quando c’è): membership-gated.
    const res = await fetch(
      `/api/admin/event-inquiries/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      },
    );

    const json = (await res.json().catch(() => null)) as any;
    if (res.ok) {
      const normalized = normalizeEventInquiry(json?.inquiry);
      return { inquiry: normalized, error: null as any };
    }

    // Fallback (oggi): se non esiste endpoint o ritorna errore,
    // proviamo update diretto via Supabase client + RLS (fail-closed su restaurant_id).
    if (!restaurantId) throw new Error(json?.error || `HTTP ${res.status}`);

    const { data, error: upErr } = await supabase
      .from("event_inquiries")
      .update({ status, updated_at: new Date().toISOString() } as any)
      .eq("id", id)
      .eq("restaurant_id", restaurantId)
      .select(
        "id,restaurant_id,event_id,full_name,phone,email,adults,children,guests_total,preferred_date,preferred_time,message,status,source,created_at,updated_at,meta",
      )
      .maybeSingle();

    if (upErr) throw upErr;

    const normalized = normalizeEventInquiry(data);
    return { inquiry: normalized, error: null as any };
  } catch (error) {
    return { inquiry: null, error };
  }
};