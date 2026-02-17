// lib/hooks/useRestaurantId.ts
// Hook custom per ottenere il restaurant_id dell'utente loggato
// Mette in cache il valore per non fare query ripetute

"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface UseRestaurantIdResult {
  restaurantId: string | null;
  loading: boolean;
  error: string | null;
}

export function useRestaurantId(): UseRestaurantIdResult {
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const getRestaurantId = async () => {
      try {
        setLoading(true);
        setError(null);

        // 1️⃣ Leggi l'utente loggato
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) {
          throw new Error(`Auth error: ${sessionError.message}`);
        }

        if (!session?.user?.id) {
          throw new Error("User not authenticated");
        }

        const authUserId = session.user.id;

        // 2️⃣ Query restaurant_members per trovare il restaurant_id
        const { data, error: memberError } = await supabase
          .from("restaurant_members")
          .select("restaurant_id")
          .eq("auth_user_id", authUserId)
          .single(); // Aspetta un solo risultato

        if (memberError) {
          // Se non trova nessun membro (user non associato a nessun ristorante)
          if (memberError.code === "PGRST116") {
            throw new Error("User not associated with any restaurant");
          }
          throw new Error(`Database error: ${memberError.message}`);
        }

        if (!data?.restaurant_id) {
          throw new Error("No restaurant_id found");
        }

        if (isMounted) {
          setRestaurantId(data.restaurant_id);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err?.message || "Unknown error");
          setRestaurantId(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    getRestaurantId();

    return () => {
      isMounted = false;
    };
  }, []);

  return { restaurantId, loading, error };
}
