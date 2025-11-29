"use client";

// lib/store.ts
import { create } from 'zustand'
import type { AvailableLanguages } from './locales'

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
  /** lingua sempre tipata correttamente */
  language: AvailableLanguages

  user: User | null
  loyalty: Loyalty | null

  /** richiesta dal ReservationForm */
  addReservation: (data: any) => Promise<void>

  setLanguage: (lang: AvailableLanguages) => void
  setUser: (user: User | null) => void
  setLoyalty: (loyalty: Loyalty | null) => void
}

export const useRestaurantStore = create<RestaurantStore>((set, get) => ({
  /** lingua predefinita */
  language: 'it',

  user: null,
  loyalty: null,

  setLanguage: (lang) => set({ language: lang }),

  setUser: (user) => set({ user }),

  setLoyalty: (loyalty) => set({ loyalty }),

  /** mock temporaneo, espandibile */
  addReservation: async (formData) => {
    console.log('Mock addReservation()', formData)

    // In futuro qui puoi integrare una insert Supabase
    await new Promise((r) => setTimeout(r, 300))
  },
}))
