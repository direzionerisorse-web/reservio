// lib/context/RestaurantContext.tsx
"use client";

import React, {
  ReactNode,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { supabase } from "@/lib/supabaseClient";

interface RestaurantContextType {
  restaurantId: string | null;
  loading: boolean;
  error: string | null;
}

const RestaurantContext = createContext<RestaurantContextType | undefined>(
  undefined,
);

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[2]) : null;
}

export function RestaurantProvider({ children }: { children: ReactNode }) {
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const fetchRestaurantId = async () => {
      try {
        setLoading(true);
        setError(null);

        // 0) Se esiste un tenant già selezionato in cookie, usalo subito
        const cookieRid =
          getCookie("active-restaurant-id") ||
          getCookie("restaurant_id") ||
          null;

        if (cookieRid) {
          if (isMounted) setRestaurantId(cookieRid);
          return;
        }

        // 1) Leggi utente loggato
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;
        if (!session?.user?.id) {
          // Non autenticato: nessun ristorante
          if (isMounted) setRestaurantId(null);
          return;
        }

        // 2) Query restaurant_members (fallback)
        const { data, error: memberError } = await supabase
          .from("restaurant_members")
          .select("restaurant_id")
          .eq("auth_user_id", session.user.id)
          .single();

        if (memberError) {
          // se non trovato → lascia null senza far esplodere tutto
          if (isMounted) {
            setRestaurantId(null);
            setError(memberError.message || "No restaurant associated");
          }
          return;
        }

        if (isMounted) {
          setRestaurantId(data?.restaurant_id || null);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err?.message || "Error fetching restaurant");
          setRestaurantId(null);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchRestaurantId();

    return () => {
      isMounted = false;
    };
  }, []);

  const value = useMemo(
    () => ({ restaurantId, loading, error }),
    [restaurantId, loading, error],
  );

  return (
    <RestaurantContext.Provider value={value}>
      {children}
    </RestaurantContext.Provider>
  );
}

/**
 * ✅ Optional: non lancia mai
 */
export function useRestaurantOptional(): RestaurantContextType | null {
  return useContext(RestaurantContext) ?? null;
}

/**
 * ✅ Safe: NON lancia più errori se manca il provider.
 * Così eviti crash runtime/build in qualunque pagina.
 */
export function useRestaurant(): RestaurantContextType {
  const context = useContext(RestaurantContext);
  if (!context) {
    // fallback safe (no throw)
    return {
      restaurantId: null,
      loading: false,
      error: "RestaurantProvider missing",
    };
  }
  return context;
}
