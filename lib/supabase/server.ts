import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

export type SupabaseServerClient = ReturnType<typeof createServerClient>;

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

  const cookieStore = await cookies();

  return createServerClient(url, anon, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            (cookieStore as any).set(name, value, options);
          });
        } catch {
          // ok: in alcuni contesti cookies è read-only
        }
      },
    },
  });
}
