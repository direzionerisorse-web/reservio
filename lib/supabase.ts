import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Auth Functions
export const signUpWithEmail = async (email: string, password: string) => {
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    })
    if (error) throw error
    return { user: data.user, error: null }
  } catch (error) {
    return { user: null, error }
  }
}

export const signInWithEmail = async (email: string, password: string) => {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    if (error) throw error
    return { user: data.user, session: data.session, error: null }
  } catch (error) {
    return { user: null, session: null, error }
  }
}

export const signOut = async () => {
  try {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    return { error: null }
  } catch (error) {
    return { error }
  }
}

export const getCurrentUser = async () => {
  try {
    const { data, error } = await supabase.auth.getUser()
    if (error) throw error
    return { user: data.user, error: null }
  } catch (error) {
    return { user: null, error }
  }
}

// Reservation Functions
export const createReservation = async (reservation: {
  userId: string
  restaurantId: string
  date: string
  time: string
  guests: number
  specialRequests?: string
}) => {
  try {
    const { data, error } = await supabase
      .from('reservations')
      .insert([
        {
          ...reservation,
          status: 'pending',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ])
      .select()
    if (error) throw error
    return { reservation: data?.[0], error: null }
  } catch (error) {
    return { reservation: null, error }
  }
}

export const getReservations = async (userId: string) => {
  try {
    const { data, error } = await supabase
      .from('reservations')
      .select('*')
      .eq('userId', userId)
      .order('date', { ascending: false })
    if (error) throw error
    return { reservations: data || [], error: null }
  } catch (error) {
    return { reservations: [], error }
  }
}

export const updateReservation = async (
  id: string,
  updates: Record<string, any>
) => {
  try {
    const { data, error } = await supabase
      .from('reservations')
      .update({
        ...updates,
        updatedAt: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
    if (error) throw error
    return { reservation: data?.[0], error: null }
  } catch (error) {
    return { reservation: null, error }
  }
}

export const cancelReservation = async (id: string) => {
  return updateReservation(id, { status: 'cancelled' })
}

// Loyalty Functions
export const getLoyalty = async (userId: string) => {
  try {
    const { data, error } = await supabase
      .from('loyalty')
      .select('*')
      .eq('userId', userId)
      .single()
    if (error && error.code !== 'PGRST116') throw error
    return { loyalty: data, error: null }
  } catch (error) {
    return { loyalty: null, error }
  }
}

export const createLoyalty = async (userId: string) => {
  try {
    const { data, error } = await supabase
      .from('loyalty')
      .insert([
        {
          userId,
          points: 0,
          tier: 'bronze',
          vouchers: [],
          referralCode: `REF-${userId.slice(0, 8).toUpperCase()}`,
          referrals: 0,
        },
      ])
      .select()
    if (error) throw error
    return { loyalty: data?.[0], error: null }
  } catch (error) {
    return { loyalty: null, error }
  }
}

export const addPoints = async (userId: string, points: number) => {
  try {
    const { loyalty } = await getLoyalty(userId)
    if (!loyalty) {
      return createLoyalty(userId)
    }

    const newPoints = loyalty.points + points
    let newTier = loyalty.tier

    // Calcola tier in base ai punti
    if (newPoints >= 1000) newTier = 'platinum'
    else if (newPoints >= 500) newTier = 'gold'
    else if (newPoints >= 250) newTier = 'silver'

    const { data, error } = await supabase
      .from('loyalty')
      .update({
        points: newPoints,
        tier: newTier,
      })
      .eq('userId', userId)
      .select()

    if (error) throw error
    return { loyalty: data?.[0], error: null }
  } catch (error) {
    return { loyalty: null, error }
  }
}

// Menu Functions
export const getMenuItems = async (restaurantId?: string) => {
  try {
    let query = supabase.from('menu_items').select('*')
    if (restaurantId) {
      query = query.eq('restaurantId', restaurantId)
    }
    const { data, error } = await query
    if (error) throw error
    return { items: data || [], error: null }
  } catch (error) {
    return { items: [], error }
  }
}

// Events Functions
export const getEvents = async (restaurantId?: string) => {
  try {
    let query = supabase
      .from('events')
      .select('*')
      .order('date', { ascending: true })
    if (restaurantId) {
      query = query.eq('restaurantId', restaurantId)
    }
    const { data, error } = await query
    if (error) throw error
    return { events: data || [], error: null }
  } catch (error) {
    return { events: [], error }
  }
}

export const bookEvent = async (eventId: string, userId: string) => {
  try {
    const { data, error } = await supabase
      .from('event_bookings')
      .insert([
        {
          eventId,
          userId,
          bookedAt: new Date().toISOString(),
        },
      ])
      .select()
    if (error) throw error
    return { booking: data?.[0], error: null }
  } catch (error) {
    return { booking: null, error }
  }
}

// QR Code Functions
export const generateQRCode = async (reservationId: string) => {
  try {
    const { data, error } = await supabase
      .from('reservations')
      .select('qrCode')
      .eq('id', reservationId)
      .single()
    if (error) throw error
    return { qrCode: data?.qrCode, error: null }
  } catch (error) {
    return { qrCode: null, error }
  }
}

export const checkInReservation = async (reservationId: string) => {
  return updateReservation(reservationId, { status: 'checkedin' })
}
