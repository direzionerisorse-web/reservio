// ------------------------------------------------------
// SUPABASE CLIENT
// ------------------------------------------------------
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// ------------------------------------------------------
// AUTH
// ------------------------------------------------------
export const signUpWithEmail = async (email: string, password: string) => {
  try {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    return { user: data.user, error: null };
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
    return { user: data.user, session: data.session, error: null };
  } catch (error) {
    return { user: null, session: null, error };
  }
};

export const signOut = async () => {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    return { error: null };
  } catch (error) {
    return { error };
  }
};

export const getCurrentUser = async () => {
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    return { user: data.user, error: null };
  } catch (error) {
    return { user: null, error };
  }
};

// ------------------------------------------------------
// RESERVATIONS
// ------------------------------------------------------
export const createReservation = async (reservation: any) => {
  try {
    const { data, error } = await supabase
      .from("reservations")
      .insert([
        {
          ...reservation,
          status: "pending",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ])
      .select();

    if (error) throw error;
    return { reservation: data?.[0], error: null };
  } catch (error) {
    return { reservation: null, error };
  }
};

export const getReservations = async (userId: string) => {
  try {
    const { data, error } = await supabase
      .from("reservations")
      .select("*")
      .eq("userId", userId)
      .order("date", { ascending: false });

    if (error) throw error;
    return { reservations: data || [], error: null };
  } catch (error) {
    return { reservations: [], error };
  }
};

// ------------------------------------------------------
// BASE: UPDATE RESERVATION (USATO INTERNAMENTE)
// ------------------------------------------------------
export const updateReservation = async (
  id: string,
  updates: Record<string, any>
) => {
  try {
    const { data, error } = await supabase
      .from("reservations")
      .update({
        ...updates,
        updatedAt: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    return { reservation: data, error: null };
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
      .select("qrCode")
      .eq("id", reservationId)
      .single();

    if (error) throw error;
    return { qrCode: data?.qrCode, error: null };
  } catch (error) {
    return { qrCode: null, error };
  }
};

// ------------------------------------------------------
// CHECK-IN (USATA DAL QR SCANNER)
// ------------------------------------------------------
// SEZIONE CORRETTA: CHECK-IN (USATA DAL QR SCANNER)

// SEZIONE CORRETTA:
export const updateReservationStatus = async (
  id: string,
  updates: {
    status: string,
    check_in_at?: string | null,
    check_out_at?: string | null
  }
) => {
  try {
    const payload: any = {
      status: updates.status,
      updatedAt: new Date().toISOString(),
    };

    if (updates.check_in_at !== undefined) {
      payload.check_in_at = updates.check_in_at;
    }

    if (updates.check_out_at !== undefined) {
      payload.check_out_at = updates.check_out_at;
    }

    const { data, error } = await supabase
      .from("reservations")
      .update(payload)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    
    return { reservation: data, error: null };
  } catch (error) {
    return { reservation: null, error };
  }
};

// ------------------------------------------------------
// MENU / EVENTI / LOYALTY (INVARIATI)
// ------------------------------------------------------

export const getMenuItems = async (restaurantId?: string) => {
  try {
    let query = supabase.from("menu_items").select("*");
    if (restaurantId) query = query.eq("restaurantId", restaurantId);

    const { data, error } = await query;
    if (error) throw error;

    return { items: data || [], error: null };
  } catch (error) {
    return { items: [], error };
  }
};

export const getEvents = async (restaurantId?: string) => {
  try {
    let query = supabase.from("events").select("*").order("date");
    if (restaurantId) query = query.eq("restaurantId", restaurantId);

    const { data, error } = await query;
    if (error) throw error;

    return { events: data || [], error: null };
  } catch (error) {
    return { events: [], error };
  }
};

export const bookEvent = async (eventId: string, userId: string) => {
  try {
    const { data, error } = await supabase
      .from("event_bookings")
      .insert([{ eventId, userId, bookedAt: new Date().toISOString() }])
      .select();

    if (error) throw error;
    return { booking: data?.[0], error: null };
  } catch (error) {
    return { booking: null, error };
  }
};
