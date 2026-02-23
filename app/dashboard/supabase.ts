// app/dashboard/supabase.ts
// ------------------------------------------------------
// SUPABASE CLIENT (2030-ready)
// - usa singleton tipizzato (Database) già hardenato in lib/supabaseClient
// - naming DB coerente snake_case
// - nessun createClient qui (evita drift / doppio client / env mismatch)
// ------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";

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
      // 2030: snake_case coerente con DB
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
      // 2030: snake_case coerente con DB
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
      // 2030: snake_case coerente con DB
      updated_at: new Date().toISOString(),
    };

    if (updates.check_in_at !== undefined) payload.check_in_at = updates.check_in_at;
    if (updates.check_out_at !== undefined) payload.check_out_at = updates.check_out_at;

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
// MENU / EVENTI / LOYALTY (2030 hardening naming)
// ------------------------------------------------------
export const getMenuItems = async (restaurantId?: string) => {
  try {
    let query = supabase.from("menu_items").select("*");
    // 2030: snake_case coerente con DB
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
    let query = supabase.from("events").select("*").order("date");
    // 2030: snake_case coerente con DB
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
        // 2030: snake_case coerente con DB
        event_id: eventId,
        user_id: userId,
        booked_at: new Date().toISOString(),
      },
    ];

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
// ------------------------------------------------------
export const createEventInquiry = async (inquiry: Record<string, any>) => {
  try {
    const now = new Date().toISOString();

    const payload = {
      ...inquiry,
      created_at: inquiry.created_at ?? now,
      updated_at: inquiry.updated_at ?? now,
    };

    const { data, error } = await supabase
      .from("event_inquiries")
      .insert([payload as any])
      .select();

    if (error) throw error;
    return { inquiry: data?.[0] ?? null, error: null as any };
  } catch (error) {
    return { inquiry: null, error };
  }
};