import { create } from "zustand";

// Tipi utente + variabili opzionali
export interface User {
  id: string;
  email: string;
  name: string;
  role?: "customer" | "admin"; // opzionale → serve per DEMO mode
  restaurant_id?: string | null; // compatibile con Supabase e demo
}

interface RestaurantStore {
  user: User | null;
  language: "it" | "en";
  setUser: (user: User | null) => void;
  setLanguage: (language: "it" | "en") => void;
}

export const useRestaurantStore = create<RestaurantStore>((set) => ({
  user: null,
  language: "it",
  setUser: (user) => set({ user }),
  setLanguage: (language) => set({ language }),
}));
