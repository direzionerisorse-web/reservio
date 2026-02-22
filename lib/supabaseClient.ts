"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { supabaseBrowser } from "@/lib/supabase/browser";

/**
 * Getter unico per tutto il codice client-side.
 * Evita creazione a import-time (HMR/StrictMode friendly).
 */
export function getSupabase(): SupabaseClient<Database> {
  return supabaseBrowser();
}

/**
 * Compat legacy: se qualche file importa { supabase } oggi,
 * lo teniamo ma come getter “lazy” (senza creare client a import-time).
 *
 * USO CONSIGLIATO: sostituire gradualmente con getSupabase().
 */
export const supabase: SupabaseClient<Database> = new Proxy(
  {} as SupabaseClient<Database>,
  {
    get(_target, prop) {
      const sb = supabaseBrowser();
      return (sb as any)[prop as any];
    },
    set(_target, prop, value) {
      const sb = supabaseBrowser();
      (sb as any)[prop as any] = value;
      return true;
    },
  },
) as SupabaseClient<Database>;
