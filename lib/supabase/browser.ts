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

const PREVIEW_RESTAURANT_ID = "solstitium-preview";
const PREVIEW_DB_KEY = "wepax-solstitium-preview-db-v1";

function isPreviewRoute() {
  return (
    typeof window !== "undefined" &&
    (window.location.pathname === "/preview" ||
      window.location.pathname.startsWith("/preview/"))
  );
}

function previewDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

function previewSeed() {
  return {
    restaurants: [
      {
        id: PREVIEW_RESTAURANT_ID,
        name: "Solstitium",
        slug: "solstitium",
        global_capacity: 120,
        lunch_start_time: "12:00",
        lunch_end_time: "15:00",
        evening_start_time: "19:00",
        evening_end_time: "23:30",
      },
    ],
    restaurant_areas: [
      { id: "area-sala", restaurant_id: PREVIEW_RESTAURANT_ID, name: "Sala principale", max_tables: 18, max_capacity: 72 },
      { id: "area-terrazza", restaurant_id: PREVIEW_RESTAURANT_ID, name: "Terrazza", max_tables: 10, max_capacity: 40 },
      { id: "area-prive", restaurant_id: PREVIEW_RESTAURANT_ID, name: "Privé", max_tables: 3, max_capacity: 12 },
    ],
    reservations: [
      { id: "res-1", restaurant_id: PREVIEW_RESTAURANT_ID, name: "Giulia Bianchi", phone: "+39 333 120 4401", email: "giulia@example.com", date: previewDate(), time: "20:00", pax: 4, guests_adults: 4, guests_children: 0, area: "area-sala", status: "confirmed", notes: "Tavolo tranquillo" },
      { id: "res-2", restaurant_id: PREVIEW_RESTAURANT_ID, name: "Marco Rossi", phone: "+39 347 220 1030", email: "marco@example.com", date: previewDate(), time: "20:30", pax: 2, guests_adults: 2, guests_children: 0, area: "area-terrazza", status: "pending" },
      { id: "res-3", restaurant_id: PREVIEW_RESTAURANT_ID, name: "Luca Verdi", phone: "+39 328 449 8870", email: "luca@example.com", date: previewDate(), time: "21:00", pax: 6, guests_adults: 6, guests_children: 0, area: "area-sala", status: "confirmed" },
      { id: "res-4", restaurant_id: PREVIEW_RESTAURANT_ID, name: "Elena Neri", phone: "+39 329 901 1122", email: "elena@example.com", date: previewDate(1), time: "19:30", pax: 3, guests_adults: 3, guests_children: 0, area: "area-prive", status: "confirmed" },
      { id: "res-5", restaurant_id: PREVIEW_RESTAURANT_ID, name: "Andrea Conti", phone: "+39 340 772 6633", email: "andrea@example.com", date: previewDate(2), time: "20:00", pax: 8, guests_adults: 8, guests_children: 0, area: "area-sala", status: "pending" },
    ],
    time_slots: [
      { id: "slot-1", restaurant_id: PREVIEW_RESTAURANT_ID, day_of_week: "monday", start_time: "19:00", end_time: "20:00", max_capacity: 36 },
      { id: "slot-2", restaurant_id: PREVIEW_RESTAURANT_ID, day_of_week: "monday", start_time: "20:00", end_time: "21:00", max_capacity: 48 },
      { id: "slot-3", restaurant_id: PREVIEW_RESTAURANT_ID, day_of_week: "monday", start_time: "21:00", end_time: "22:00", max_capacity: 48 },
      { id: "slot-4", restaurant_id: PREVIEW_RESTAURANT_ID, day_of_week: "friday", start_time: "19:00", end_time: "20:00", max_capacity: 48 },
      { id: "slot-5", restaurant_id: PREVIEW_RESTAURANT_ID, day_of_week: "friday", start_time: "20:00", end_time: "21:00", max_capacity: 60 },
      { id: "slot-6", restaurant_id: PREVIEW_RESTAURANT_ID, day_of_week: "friday", start_time: "21:00", end_time: "22:30", max_capacity: 60 },
    ],
    customers: [
      { id: "cus-1", restaurant_id: PREVIEW_RESTAURANT_ID, name: "Giulia Bianchi", phone: "+39 333 120 4401", email: "giulia@example.com", marketing_consent: true, created_at: new Date().toISOString() },
      { id: "cus-2", restaurant_id: PREVIEW_RESTAURANT_ID, name: "Marco Rossi", phone: "+39 347 220 1030", email: "marco@example.com", marketing_consent: true, created_at: new Date().toISOString() },
      { id: "cus-3", restaurant_id: PREVIEW_RESTAURANT_ID, name: "Luca Verdi", phone: "+39 328 449 8870", email: "luca@example.com", marketing_consent: false, created_at: new Date().toISOString() },
    ],
    waiting_list: [],
    events: [
      { id: "event-1", restaurant_id: PREVIEW_RESTAURANT_ID, title: "Cena degustazione Solstitium", date: previewDate(4), time: "20:00", status: "published", capacity: 42 },
      { id: "event-2", restaurant_id: PREVIEW_RESTAURANT_ID, title: "Aperitivo al tramonto", date: previewDate(8), time: "18:30", status: "draft", capacity: 30 },
    ],
    restaurant_settings: [
      { id: "settings-1", restaurant_id: PREVIEW_RESTAURANT_ID, global_capacity: 120, lunch_start_time: "12:00", lunch_end_time: "15:00", evening_start_time: "19:00", evening_end_time: "23:30" },
    ],
  } as Record<string, any[]>;
}

function previewDatabase() {
  if (typeof window === "undefined") return previewSeed();
  try {
    const raw = window.localStorage.getItem(PREVIEW_DB_KEY);
    if (raw) return JSON.parse(raw) as Record<string, any[]>;
  } catch {}
  const fresh = previewSeed();
  try { window.localStorage.setItem(PREVIEW_DB_KEY, JSON.stringify(fresh)); } catch {}
  return fresh;
}

function persistPreviewDatabase(db: Record<string, any[]>) {
  try { window.localStorage.setItem(PREVIEW_DB_KEY, JSON.stringify(db)); } catch {}
}

function previewQuery(db: Record<string, any[]>, table: string) {
  let operation: "select" | "insert" | "update" | "delete" = "select";
  let payload: any = null;
  const filters: Array<(row: any) => boolean> = [];
  const orders: Array<{ column: string; ascending: boolean }> = [];
  let limit: number | null = null;
  let range: [number, number] | null = null;
  let one = false;
  let maybeOne = false;
  let returning = false;

  const query: any = {
    select() { returning = true; return query; },
    insert(value: any) { operation = "insert"; payload = value; return query; },
    update(value: any) { operation = "update"; payload = value; return query; },
    delete() { operation = "delete"; return query; },
    eq(column: string, value: any) { filters.push((row) => row?.[column] === value); return query; },
    neq(column: string, value: any) { filters.push((row) => row?.[column] !== value); return query; },
    gt(column: string, value: any) { filters.push((row) => row?.[column] > value); return query; },
    gte(column: string, value: any) { filters.push((row) => row?.[column] >= value); return query; },
    lt(column: string, value: any) { filters.push((row) => row?.[column] < value); return query; },
    lte(column: string, value: any) { filters.push((row) => row?.[column] <= value); return query; },
    in(column: string, values: any[]) { filters.push((row) => values.includes(row?.[column])); return query; },
    is(column: string, value: any) { filters.push((row) => value === null ? row?.[column] == null : row?.[column] === value); return query; },
    ilike(column: string, value: string) { const needle = String(value).replace(/%/g, "").toLowerCase(); filters.push((row) => String(row?.[column] ?? "").toLowerCase().includes(needle)); return query; },
    or() { return query; },
    order(column: string, options?: { ascending?: boolean }) { orders.push({ column, ascending: options?.ascending !== false }); return query; },
    limit(value: number) { limit = value; return query; },
    range(from: number, to: number) { range = [from, to]; return query; },
    single() { one = true; return query; },
    maybeSingle() { maybeOne = true; return query; },
    then(resolve: any, reject?: any) { return Promise.resolve(execute()).then(resolve, reject); },
    catch(reject: any) { return Promise.resolve(execute()).catch(reject); },
    finally(handler: any) { return Promise.resolve(execute()).finally(handler); },
  };

  function execute() {
    const rows = db[table] || (db[table] = []);
    const matches = () => rows.filter((row) => filters.every((filter) => filter(row)));
    if (operation === "insert") {
      const values = Array.isArray(payload) ? payload : [payload];
      const inserted = values.map((value) => ({ id: value?.id || `${table}-${Date.now()}-${Math.random().toString(16).slice(2)}`, restaurant_id: value?.restaurant_id || PREVIEW_RESTAURANT_ID, ...value }));
      rows.push(...inserted);
      persistPreviewDatabase(db);
      return { data: returning ? inserted : null, error: null };
    }
    if (operation === "update") {
      const updated = matches().map((row) => Object.assign(row, payload || {}));
      persistPreviewDatabase(db);
      return { data: returning ? updated : null, error: null };
    }
    if (operation === "delete") {
      const selected = new Set(matches());
      db[table] = rows.filter((row) => !selected.has(row));
      persistPreviewDatabase(db);
      return { data: returning ? matches() : null, error: null };
    }
    let result = matches().map((row) => ({ ...row }));
    for (const sort of orders) result.sort((a, b) => { const av = a?.[sort.column] ?? ""; const bv = b?.[sort.column] ?? ""; return (av < bv ? -1 : av > bv ? 1 : 0) * (sort.ascending ? 1 : -1); });
    if (range) result = result.slice(range[0], range[1] + 1);
    if (limit !== null) result = result.slice(0, limit);
    if (one) return { data: result[0] || null, error: result[0] ? null : { message: "No rows found" } };
    if (maybeOne) return { data: result[0] || null, error: null };
    return { data: result, error: null };
  }

  return query;
}

function createPreviewClient(): SupabaseClient<Database> {
  const db = previewDatabase();
  const authListeners = new Set<(event: string, session: any) => void>();
  const channel = () => ({
    on() { return channel(); },
    subscribe(callback?: (status: string) => void) { callback?.("SUBSCRIBED"); return channel(); },
    unsubscribe() { return Promise.resolve("ok"); },
  });
  const client: any = {
    from: (table: string) => previewQuery(db, table),
    rpc: async () => ({ data: null, error: null }),
    auth: {
      getUser: async () => ({ data: { user: { id: "solstitium-preview-user", email: "preview@solstitium.local" } }, error: null }),
      getSession: async () => ({ data: { session: { access_token: "preview-token", user: { id: "solstitium-preview-user", email: "preview@solstitium.local" } } }, error: null }),
      onAuthStateChange: (callback: (event: string, session: any) => void) => { authListeners.add(callback); return { data: { subscription: { unsubscribe: () => authListeners.delete(callback) } } }; },
      signOut: async () => ({ error: null }),
    },
    channel,
    removeChannel: () => true,
    removeAllChannels: () => true,
  };
  return client as SupabaseClient<Database>;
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

  if ((!url || !anon) && isPreviewRoute()) {
    g.__wpxSupabaseBrowser = createPreviewClient();
    return g.__wpxSupabaseBrowser as SupabaseClient<Database>;
  }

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
