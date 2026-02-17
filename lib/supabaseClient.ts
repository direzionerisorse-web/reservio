"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase/browser";

/**
 * Getter unico per tutto il codice client-side.
 * Evita creazione a import-time (HMR/StrictMode friendly).
 */
export function getSupabase(): SupabaseClient {
  return supabaseBrowser();
}

/**
 * Compat legacy: se qualche file importa { supabase } oggi,
 * lo teniamo ma come getter “lazy” (senza creare client a import-time).
 *
 * USO CONSIGLIATO: sostituire gradualmente con getSupabase().
 */
export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const sb = supabaseBrowser() as any;
    return sb[prop as any];
  },
  set(_target, prop, value) {
    const sb = supabaseBrowser() as any;
    sb[prop as any] = value;
    return true;
  },
}) as SupabaseClient;
