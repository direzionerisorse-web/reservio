import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export function supabaseAdmin(): SupabaseClient<Database> | null {
  // Preferire sempre SUPABASE_URL (server-only). Fallback su NEXT_PUBLIC_* solo come paracadute.
  const url = (
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    ""
  ).trim();

  // Server-only (mai NEXT_PUBLIC)
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "").trim();

  // Fail-closed: chi chiama deve gestire null
  if (!url || !key) return null;

  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
