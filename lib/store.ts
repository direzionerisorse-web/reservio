"use client";

// lib/store.ts
import { create } from "zustand";
import type { AvailableLanguages } from "./locales";

export type User = {
  id: string;
  email: string;
  name: string;
  restaurant_id?: string | null;
  role?: "admin" | "manager" | "staff" | "customer";
};

export type Loyalty = {
  tier: "bronze" | "silver" | "gold" | "platinum";
  points: number;
  referralCode: string;
  referrals: number;
  vouchers: string[];
};

function safeGetCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie
    .split("; ")
    .find((row) => row.startsWith(name + "="))
    ?.split("=")[1];
  return m ? decodeURIComponent(m) : null;
}

function safeReadLS<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteLS(key: string, value: any) {
  if (typeof window === "undefined") return;
  try {
    if (value === null || value === undefined)
      window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

const LS_USER_KEY = "reservio_user_v1";

const initialUser = safeReadLS<User | null>(LS_USER_KEY) ?? null;
const initialRestaurantId =
  (initialUser?.restaurant_id && String(initialUser.restaurant_id)) ||
  safeGetCookie("active-restaurant-id") ||
  null;

export type RestaurantStore = {
  /** lingua sempre tipata correttamente */
  language: AvailableLanguages;

  user: User | null;
  loyalty: Loyalty | null;

  /** 🔥 multi-tenant: ristorante attivo */
  restaurantId: string | null;

  /** richiesta dal ReservationForm */
  addReservation: (data: any) => Promise<void>;

  setLanguage: (lang: AvailableLanguages) => void;
  setUser: (user: User | null) => void;
  setLoyalty: (loyalty: Loyalty | null) => void;

  /** ✅ quello che ti mancava */
  setRestaurantId: (id: string | null) => void;

  /** utile per bootstrap dopo refresh (opzionale) */
  hydrateFromStorage: () => void;
};

export const useRestaurantStore = create<RestaurantStore>((set, get) => ({
  /** lingua predefinita */
  language: "it",

  user: initialUser,
  loyalty: null,

  /** ✅ restaurantId attivo (cookie + user + store) */
  restaurantId: initialRestaurantId,

  setLanguage: (lang) => set({ language: lang }),

  setUser: (user) => {
    // se lo user ha restaurant_id, allineo anche restaurantId
    const rid =
      (user?.restaurant_id ? String(user.restaurant_id) : null) ||
      get().restaurantId ||
      null;
    set({ user, restaurantId: rid });
    safeWriteLS(LS_USER_KEY, user);
  },

  setLoyalty: (loyalty) => set({ loyalty }),

  /** ✅ setter esplicito per restaurantId */
  setRestaurantId: (id) => {
    const rid = id ? String(id) : null;
    set({ restaurantId: rid });

    // ✅ cookie sync (7 giorni)
    if (typeof document !== "undefined") {
      if (rid) {
        document.cookie = `active-restaurant-id=${encodeURIComponent(rid)}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`;
      } else {
        document.cookie =
          "active-restaurant-id=; path=/; max-age=0; SameSite=Lax";
      }
    }

    // se c’è user, allineo anche lì
    const u = get().user;
    if (u) {
      const nextUser: User = { ...u, restaurant_id: rid };
      set({ user: nextUser });
      safeWriteLS(LS_USER_KEY, nextUser);
    }
  },
  /** ✅ re-idrata user + restaurantId dopo refresh */
  hydrateFromStorage: () => {
    const u = safeReadLS<User | null>(LS_USER_KEY);
    const rid =
      safeGetCookie("active-restaurant-id") ||
      (u?.restaurant_id ? String(u.restaurant_id) : null) ||
      null;
    set({
      user: u ?? null,
      restaurantId: rid,
    });
  },

  /** mock temporaneo, espandibile */
  addReservation: async (formData) => {
    console.log("Mock addReservation()", formData);
    await new Promise((r) => setTimeout(r, 300));
  },
}));
