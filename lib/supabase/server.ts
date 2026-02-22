import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export type SupabaseServerClient = SupabaseClient<Database>;

function getSupabaseEnv() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  return { url, anon };
}

/**
 * Supabase server client (SSR)
 * - CI/build-safe: se manca config ritorna null invece di crashare.
 * - SaaS-safe: chi chiama deve gestire null (fail-closed).
 */
export async function supabaseServer(): Promise<SupabaseServerClient | null> {
  const { url, anon } = getSupabaseEnv();
  if (!url || !anon) return null;

  // In alcune versioni di Next, cookies() è async (Promise<ReadonlyRequestCookies>)
  const cookieStore = await cookies();

  return createServerClient<Database>(url, anon, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            // alcuni contesti hanno cookie store read-only
            (cookieStore as any).set?.(name, value, options);
          });
        } catch {
          // ok: in alcuni contesti cookies è read-only
        }
      },
    },
  }) as SupabaseServerClient;
}
