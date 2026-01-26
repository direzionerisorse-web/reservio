import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

const g = globalThis as any;

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[1]) : null;
}

export function supabaseBrowser(): SupabaseClient {
  if (g.__wpxSupabaseBrowser) return g.__wpxSupabaseBrowser as SupabaseClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

  // IMPORTANT: no credentials to Supabase origin (CORS wildcard)
  const fetchNoCredsWithAuth: typeof fetch = (input, init) => {
    const nextInit: RequestInit = { ...(init || {}) };

    // never send credentials cross-origin
    if ("credentials" in nextInit) delete (nextInit as any).credentials;

    const h = new Headers(nextInit.headers || {});
    // ensure required headers
    if (!h.get("apikey")) h.set("apikey", anon);

    const token = getCookie("auth-token");
    if (token && !h.get("Authorization")) h.set("Authorization", `Bearer ${token}`);

    nextInit.headers = h;
    return fetch(input, nextInit);
  };

  g.__wpxSupabaseBrowser = createBrowserClient(url, anon, {
    global: { fetch: fetchNoCredsWithAuth },
  } as any);

  return g.__wpxSupabaseBrowser as SupabaseClient;
}
