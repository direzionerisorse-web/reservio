import { create } from 'zustand'

interface User {
  id: string
  email: string
  name: string
  role: 'admin' | 'staff' | 'customer'
}

interface Reservation {
  id: string
  userId: string
  restaurantId: string
  date: string
  time: string
  guests: number
  tableId?: string
  status: 'pending' | 'confirmed' | 'checkedin' | 'completed' | 'cancelled'
  specialRequests?: string | null  // ← AGGIUNGI QUESTA RIGA
  notes?: string
  createdAt: string
  updatedAt: string  // ← AGGIUNGI ANCHE QUESTO
}


interface Loyalty {
  userId: string
  points: number
  tier: 'bronze' | 'silver' | 'gold' | 'platinum'
  vouchers: string[]
  referralCode: string
  referrals: number  
}


interface RestaurantStore {
  user: User | null
  setUser: (user: User | null) => void
  
  reservations: Reservation[]
  setReservations: (reservations: Reservation[]) => void
  addReservation: (reservation: Reservation) => void
  updateReservation: (id: string, reservation: Partial<Reservation>) => void
  
  loyalty: Loyalty | null
  setLoyalty: (loyalty: Loyalty) => void
  addPoints: (points: number) => void
  
  language: 'it' | 'en' | 'fr' | 'de' | 'es'
  setLanguage: (lang: 'it' | 'en' | 'fr' | 'de' | 'es') => void
}

export const useRestaurantStore = create<RestaurantStore>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  
  reservations: [],
  setReservations: (reservations) => set({ reservations }),
  addReservation: (reservation) => set((state) => ({
    reservations: [...state.reservations, reservation]
  })),
  updateReservation: (id, updates) => set((state) => ({
    reservations: state.reservations.map(r => 
      r.id === id ? { ...r, ...updates } : r
    )
  })),
  
  loyalty: null,
  setLoyalty: (loyalty) => set({ loyalty }),
  addPoints: (points) => set((state) => ({
    loyalty: state.loyalty ? {
      ...state.loyalty,
      points: state.loyalty.points + points
    } : null
  })),
  
  language: 'it',
  setLanguage: (lang) => set({ language: lang })
}))
