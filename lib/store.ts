import { create } from 'zustand'

// ================================
//  TYPES
// ================================

export interface User {
  id: string
  email: string
  name: string
  role?: 'customer' | 'admin'   // <--- RESO FACOLTATIVO
  restaurant_id?: string
}


export interface LoyaltyData {
  tier: 'bronze' | 'silver' | 'gold' | 'platinum'
  points: number
  referrals: number
  referralCode: string
  vouchers: string[]
}

// ================================
//  STORE
// ================================

interface RestaurantStore {
  user: User | null
  language: 'it' | 'en'

  // 👇 AGGIUNTA LA PROPRIETÀ MANCANTE
  loyalty: LoyaltyData | null

  setUser: (user: User | null) => void
  setLanguage: (language: 'it' | 'en') => void

  // 👇 AGGIUNTA LA FUNZIONE MANCANTE
  setLoyalty: (loyalty: LoyaltyData | null) => void
}

export const useRestaurantStore = create<RestaurantStore>((set) => ({
  user: null,
  language: 'it',

  // 👇 DEFAULT
  loyalty: null,

  setUser: (user) => set({ user }),
  setLanguage: (language) => set({ language }),

  // 👇 NUOVA FUNZIONE
  setLoyalty: (loyalty) => set({ loyalty }),
}))
