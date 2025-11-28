// lib/store.ts
import { create } from 'zustand'

export type User = {
  id: string
  email: string
  name: string
  restaurant_id?: string | null
  role?: 'admin' | 'manager' | 'staff' | 'customer'
}

export type Loyalty = {
  tier: 'bronze' | 'silver' | 'gold' | 'platinum'
  points: number
  referralCode: string
  referrals: number
  vouchers: string[]
}

export type RestaurantStore = {
  language: string
  user: User | null
  loyalty: Loyalty | null

  // 🔥 FIX: aggiungiamo addReservation richiesto da ReservationForm
  addReservation?: (data: any) => Promise<void>

  setLanguage: (lang: string) => void
  setUser: (user: User | null) => void
  setLoyalty: (loyalty: Loyalty | null) => void
}

export const useRestaurantStore = create<RestaurantStore>((set, get) => ({
  language: 'it',
  user: null,
  loyalty: null,

  setLanguage: (language) => set({ language }),
  setUser: (user) => set({ user }),
  setLoyalty: (loyalty) => set({ loyalty }),

  // 🔥 FIX: implementazione addReservation compatibile
  addReservation: async (formData) => {
    console.log("Mock addReservation()", formData)
    // Se vuoi salvare su Supabase in futuro, qui si aggiunge
    await new Promise((r) => setTimeout(r, 300))
  },
}))
