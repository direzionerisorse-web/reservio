import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

const g = globalThis as any;

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(
    new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"),
  );
  return m ? decodeURIComponent(m[1]) : null;
}


function getSupabaseAccessTokenFromCookies(): string | null {
  if (typeof document === "undefined") return null;

  // Supabase cookie tipica: sb-<project-ref>-auth-token
  // Il valore è spesso JSON urlencoded. Best-effort: parse e prendi access_token.
  try {
    const all = document.cookie.split(";").map((s) => s.trim());
    const tokenPair = all.find((c) => {
      const eq = c.indexOf("=");
      const name = eq >= 0 ? c.slice(0, eq) : c;
      return /^sb-[A-Za-z0-9_-]+-auth-token$/.test(name);
    });
    if (!tokenPair) return null;

    const eq = tokenPair.indexOf("=");
    if (eq < 0) return null;
    const raw = decodeURIComponent(tokenPair.slice(eq + 1));

    // Alcune versioni salvano direttamente JSON; altre salvano stringa che contiene JSON.
    const obj = JSON.parse(raw);
    const at = (obj?.access_token || obj?.currentSession?.access_token) as
      | string
      | undefined;
    return at ? String(at) : null;
  } catch {
    return null;
  }
}

type BufferedResponse = {
  status: number;
  statusText: string;
  headers: [string, string][];
  body: Uint8Array;
};

function headersToPairs(h: Headers): [string, string][] {
  const out: [string, string][] = [];
  h.forEach((v, k) => out.push([k, v]));
  return out;
}

function pairsToHeaders(pairs: [string, string][]): Headers {
  const h = new Headers();
  for (const [k, v] of pairs) h.set(k, v);
  return h;
}

function makeResponse(buf: BufferedResponse): Response {
  // BodyInit accetta ArrayBufferView, ma TS a volte non lo inferisce bene.
  return new Response(buf.body as unknown as BodyInit, {
    status: buf.status,
    statusText: buf.statusText,
    headers: pairsToHeaders(buf.headers),
  });
}

function isAuthUserGet(url: string, method: string) {
  if (method !== "GET") return false;
  // match robusto sia con URL assoluto che relativo
  return url.includes("/auth/v1/user");
}

function isAuthSessionGet(url: string, method: string) {
  if (method !== "GET") return false;
  return url.includes("/auth/v1/session");
}

function isAuthEndpoint(url: string) {
  return url.includes("/auth/v1/");
}

function missingEnvClient(message: string): SupabaseClient<Database> {
  // Enterprise: fail-closed ma con errore leggibile.
  // In dev esplode subito; in prod esplode solo quando lo usi.
  const err = new Error(message);
  if (process.env.NODE_ENV !== "production") {
    throw err;
  }
  return new Proxy({} as SupabaseClient<Database>, {
    get() {
      throw err;
    },
    set() {
      throw err;
    },
  }) as SupabaseClient<Database>;
}

export function supabaseBrowser(): SupabaseClient<Database> {
  if (g.__wpxSupabaseBrowser)
    return g.__wpxSupabaseBrowser as SupabaseClient<Database>;

  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

  // Fail-closed: non creare client rotto in silenzio
  if (!url || !anon) {
    return missingEnvClient(
      "Supabase client: manca NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY",
    );
  }

  // Small in-memory cache to dedupe stormy auth endpoints (dev/HMR + multi-mount safe)
  if (!g.__wpxFetchAuthCache || g.__wpxFetchAuthCache.version !== 2) {
    g.__wpxFetchAuthCache = {
      version: 2,
      inflight: new Map<string, Promise<BufferedResponse>>(),
      cache: new Map<string, { at: number; buf: BufferedResponse }>(),
      lastAuthorization: null as string | null,
    };
  }

  if (!g.__wpxAuthFetchStats) {
    g.__wpxAuthFetchStats = {
      authUserGet: 0,
      authSessionGet: 0,
      authOther: 0,
      lastAt: 0,
    };
  }
  const AUTH_CACHE: {
    version: number;
    inflight: Map<string, Promise<BufferedResponse>>;
    cache: Map<string, { at: number; buf: BufferedResponse }>;
    lastAuthorization: string | null;
  } = g.__wpxFetchAuthCache;

  const AUTH_TTL_MS = 15_000; // abbastanza lungo da spegnere raffiche, abbastanza corto da restare "fresh"
  const MAX_CACHE_ENTRIES = 25;

  // IMPORTANT: no credentials to Supabase origin (CORS wildcard)
  const fetchNoCredsWithAuth = ((input: RequestInfo | URL, init?: RequestInit) => {
    const nextInit: RequestInit = { ...(init || {}) };

    // never send credentials cross-origin
    if ("credentials" in nextInit) delete (nextInit as any).credentials;

    // Normalize url string for keys
    const reqUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : (input as Request).url;

    const method = (nextInit.method || "GET").toUpperCase();

    const h = new Headers(nextInit.headers || {});
    // ensure required headers
    if (!h.get("apikey")) h.set("apikey", anon);

    // token from cookie (best-effort)
    const token = getCookie("auth-token") || getSupabaseAccessTokenFromCookies();

    // ⚠️ Enterprise perf: Authorization header forza spesso preflight CORS.
    // Lo applichiamo SOLO sugli endpoint auth (quelli rumorosi), non su ogni chiamata rest/v1.
    if (token && !h.get("Authorization") && isAuthEndpoint(reqUrl)) {
      h.set("Authorization", `Bearer ${token}`);
    }

    nextInit.headers = h;

    // La cache deve distinguere l'Authorization realmente inviata. Usare il
    // solo cookie può riutilizzare un 401 anonimo per una richiesta Bearer.
    const effectiveAuthorization = h.get("Authorization") || "";
    const authIdentity = effectiveAuthorization || null;

    // Se l'identità effettiva cambia, invalida cache/inflight.
    if (AUTH_CACHE.lastAuthorization !== authIdentity) {
      AUTH_CACHE.lastAuthorization = authIdentity;
      AUTH_CACHE.inflight.clear();
      AUTH_CACHE.cache.clear();
    }

    // Dedupe only the noisy ones:
    const shouldDedupe =
      isAuthUserGet(reqUrl, method) || isAuthSessionGet(reqUrl, method);

    // Dev/diagnostic: contatore chiamate (utile per verificare che la “mitragliatrice” si spegne)
    try {
      const st = g.__wpxAuthFetchStats as any;
      st.lastAt = Date.now();
      if (isAuthUserGet(reqUrl, method)) st.authUserGet++;
      else if (isAuthSessionGet(reqUrl, method)) st.authSessionGet++;
      else if (isAuthEndpoint(reqUrl)) st.authOther++;
    } catch {
      // ignore
    }

    if (!shouldDedupe) {
      return fetch(input as any, nextInit);
    }

    // Key includes method + url + auth token (token change must break cache)
    const key = `${method}|${reqUrl}|authorization=${effectiveAuthorization}`;

    // 1) fresh cache hit
    const cached = AUTH_CACHE.cache.get(key);
    if (cached && Date.now() - cached.at < AUTH_TTL_MS) {
      return Promise.resolve(makeResponse(cached.buf));
    }

    // 2) inflight dedupe
    const inflight = AUTH_CACHE.inflight.get(key);
    if (inflight) {
      return inflight.then((buf) => makeResponse(buf));
    }

    // 3) do real fetch once, buffer it, serve clones
    const p: Promise<BufferedResponse> = fetch(input as any, nextInit).then(
      async (res) => {
        // Buffer body as bytes to allow multiple Response clones
        let bodyBytes: Uint8Array;
        try {
          const ab = await res.clone().arrayBuffer();
          bodyBytes = new Uint8Array(ab);
        } catch {
          bodyBytes = new Uint8Array();
        }

        const buf: BufferedResponse = {
          status: res.status,
          statusText: res.statusText,
          headers: headersToPairs(res.headers),
          body: bodyBytes,
        };

        // Gli errori auth non vanno mai memorizzati: una sessione appena
        // sincronizzata deve poter ritentare immediatamente.
        if (res.ok) {
          AUTH_CACHE.cache.set(key, { at: Date.now(), buf });
        }

        // cap size (simple eviction FIFO)
        if (AUTH_CACHE.cache.size > MAX_CACHE_ENTRIES) {
          const firstKey = AUTH_CACHE.cache.keys().next().value as
            | string
            | undefined;
          if (firstKey) AUTH_CACHE.cache.delete(firstKey);
        }

        return buf;
      },
    );

    AUTH_CACHE.inflight.set(key, p);

    // ✅ FIX: ritorna SEMPRE Promise<Response>
    const out = p.then((buf) => makeResponse(buf));

    out.finally(() => {
      const cur = AUTH_CACHE.inflight.get(key);
      if (cur === p) AUTH_CACHE.inflight.delete(key);
    });

    return out;
  }) as typeof fetch;

  g.__wpxSupabaseBrowser = createBrowserClient<Database>(url, anon, {
    global: { fetch: fetchNoCredsWithAuth },
  } as any);

  return g.__wpxSupabaseBrowser as SupabaseClient<Database>;
}
