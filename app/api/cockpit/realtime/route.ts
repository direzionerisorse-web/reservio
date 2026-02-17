import { NextResponse } from "next/server";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { webcrypto as nodeCrypto } from "crypto";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const SUPABASE_SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const SUPABASE_JWT_SECRET = process.env.SUPABASE_JWT_SECRET || "";

type CacheEntry = { at: number; data: any };
type AuthCacheEntry = { at: number; access: AccessResult };

const TTL_MS = 2000;

// auth TTL: più “umano” in dev, stabile in prod
const IS_DEV = process.env.NODE_ENV !== "production";
const AUTH_TTL_MS = IS_DEV ? 120_000 : 60_000;

// NOTE: ritardo permanenza lunga (tavoli occupati da tanto)
const DELAY_THRESHOLD_MIN = 90;

// ritardo check-in “mancato arrivo” calcolato lato client
const LATE_CHECKIN_GRACE_MIN = 15;

// guardrails anti-OOM
const MAX_TOKEN_CHARS = 8192; // JWT tipico è ~1–3k; oltre è sospetto/corrotto
const MAX_JWT_SEGMENT_CHARS = 8192;
const MAX_LITE_JSON_CHARS = 2_500_000; // ~2.5MB (circa), evita crash in dev/prod

// --------------------------------------------------------
// Cockpit global singleton (stabile su globalThis)
// Retro-compat: se esiste già da patch precedenti, aggiunge i campi mancanti
// --------------------------------------------------------
type HmacKeyMemo = { secret: string; keyPromise: Promise<CryptoKey> };

function getCockpitState() {
  const g = globalThis as any;

  const mkId = () =>
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? (crypto as any).randomUUID()
      : `inst_${Math.random().toString(16).slice(2)}_${Date.now()}`;

  if (!g.__cockpit_state) {
    g.__cockpit_state = {
      bornAt: Date.now(),
      instanceId: mkId(),
      cache: new Map<string, CacheEntry>(),
      authCache: new Map<string, AuthCacheEntry>(),
      memberCache: new Map<string, AuthCacheEntry>(),
      textEncoder: new TextEncoder(),
      hmacKeyMemo: null as HmacKeyMemo | null,
    };
    return g.__cockpit_state;
  }

  const s = g.__cockpit_state as any;

  if (!s.bornAt) s.bornAt = Date.now();
  if (!s.instanceId) s.instanceId = mkId();

  if (!s.cache || typeof s.cache?.get !== "function")
    s.cache = new Map<string, CacheEntry>();
  if (!s.authCache || typeof s.authCache?.get !== "function")
    s.authCache = new Map<string, AuthCacheEntry>();
  if (!s.memberCache || typeof s.memberCache?.get !== "function")
    s.memberCache = new Map<string, AuthCacheEntry>();

  if (!s.textEncoder) s.textEncoder = new TextEncoder();
  if (typeof s.hmacKeyMemo === "undefined")
    s.hmacKeyMemo = null as HmacKeyMemo | null;

  g.__cockpit_state = s;
  return s;
}

const STATE = getCockpitState() as {
  bornAt: number;
  instanceId: string;
  cache: Map<string, CacheEntry>;
  authCache: Map<string, AuthCacheEntry>;
  memberCache: Map<string, AuthCacheEntry>;
  textEncoder: TextEncoder;
  hmacKeyMemo: HmacKeyMemo | null;
};

const CACHE = STATE.cache;
const AUTH_CACHE = STATE.authCache;
const MEMBER_CACHE = STATE.memberCache;

// preferisci WebCrypto sempre disponibile in runtime=nodejs
const WEBCRYPTO: Crypto = (globalThis as any).crypto?.subtle
  ? ((globalThis as any).crypto as Crypto)
  : (nodeCrypto as any);

// tiny helper: evita rotture TS con Promise.all su PostgrestBuilder
function asPromise<T>(q: any): Promise<T> {
  return Promise.resolve(q as any) as Promise<T>;
}

function normRestaurantId(x: string) {
  return String(x || "")
    .trim()
    .toLowerCase();
}

function normToken(x: string) {
  return String(x || "")
    .trim()
    .replace(/^"+|"+$/g, "");
}

function weekdayIT(dateISO: string) {
  const d = new Date(dateISO + "T12:00:00");
  return d.toLocaleDateString("it-IT", { weekday: "long" });
}

function minutesSince(iso: string | null | undefined) {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  if (!t) return 0;
  return Math.max(0, Math.round((Date.now() - t) / 60000));
}

function isCancelledStatus(status: any) {
  const s = String(status || "").toLowerCase();
  return s === "cancelled" || s === "canceled" || s.includes("annull");
}

function deriveState(status: string | null | undefined) {
  const s = (status || "").toLowerCase();
  if (s.includes("offline")) return "OFFLINE";
  if (s.includes("free") || s === "available" || s.includes("liber"))
    return "FREE";
  if (s.includes("occ") || s === "occupied") return "OCCUPIED";
  if (s.includes("block") || s === "blocked" || s.includes("blocc"))
    return "BLOCKED";
  return "OTHER";
}

// --------------------------------------------------------
// stable hash (fast) per cache auth (non salva token in chiaro)
// --------------------------------------------------------
function hashTokenFast(token: string) {
  let h = 2166136261;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function buildAuthTokenCacheKey(token: string, restaurantId: string) {
  const rid = normRestaurantId(restaurantId);
  const tok = normToken(token);
  return `${rid}|${hashTokenFast(tok)}`;
}

function buildAuthMemberCacheKey(userId: string, restaurantId: string) {
  const rid = normRestaurantId(restaurantId);
  return `${rid}|${String(userId)}`;
}

// ========================================================
// JWT LOCAL VERIFY (HS256 legacy) - SaaS ready
// ========================================================
function b64urlToBytes(b64url: string) {
  // guardrail: evita allocazioni giganti su input corrotti
  const raw = String(b64url || "");
  if (!raw) return new Uint8Array(0);
  if (raw.length > MAX_JWT_SEGMENT_CHARS) return new Uint8Array(0);

  const pad = raw.length % 4 === 0 ? "" : "=".repeat(4 - (raw.length % 4));
  const b64 = (raw + pad).replace(/-/g, "+").replace(/_/g, "/");

  try {
    const buf = Buffer.from(b64, "base64");
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  } catch {
    return new Uint8Array(0);
  }
}

function b64urlToString(b64url: string) {
  const bytes = b64urlToBytes(b64url);
  if (!bytes || bytes.length === 0) return "";
  return new TextDecoder().decode(bytes);
}

const ENC: TextEncoder = STATE.textEncoder;

async function getHmacKey(
  secret: string,
): Promise<{ key: CryptoKey; memoHit: boolean }> {
  const memo: HmacKeyMemo | null = STATE.hmacKeyMemo;

  if (memo && memo.secret === secret) {
    const key = await memo.keyPromise;
    return { key, memoHit: true };
  }

  const keyPromise = WEBCRYPTO.subtle.importKey(
    "raw",
    ENC.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );

  STATE.hmacKeyMemo = { secret, keyPromise };
  const key = await keyPromise;
  return { key, memoHit: false };
}

async function hmacSha256Verify(
  secret: string,
  data: string,
  signatureB64Url: string,
) {
  try {
    const { key } = await getHmacKey(secret);
    const sigBytes = b64urlToBytes(signatureB64Url);
    if (!sigBytes || sigBytes.length === 0) return false;
    return await WEBCRYPTO.subtle.verify(
      "HMAC",
      key,
      sigBytes,
      ENC.encode(data),
    );
  } catch {
    return false;
  }
}

type JwtPayloadLike = {
  sub?: string;
  email?: string;
  exp?: number;
  app_metadata?: any;
  user_metadata?: any;
};

async function tryVerifySupabaseJwtLocally(
  token: string,
): Promise<null | {
  userId: string;
  email?: string;
  payload: JwtPayloadLike;
  _debug: any;
}> {
  if (!SUPABASE_JWT_SECRET) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [h, p, s] = parts;

  // guard segmenti
  if (!h || !p || !s) return null;
  if (
    h.length > MAX_JWT_SEGMENT_CHARS ||
    p.length > MAX_JWT_SEGMENT_CHARS ||
    s.length > MAX_JWT_SEGMENT_CHARS
  )
    return null;

  const signingInput = `${h}.${p}`;

  let header: any;
  try {
    header = JSON.parse(b64urlToString(h));
  } catch {
    return null;
  }

  const alg = String(header?.alg || "");
  if (alg !== "HS256") return null;

  const memoHit = Boolean(
    STATE.hmacKeyMemo && STATE.hmacKeyMemo.secret === SUPABASE_JWT_SECRET,
  );

  const ok = await hmacSha256Verify(SUPABASE_JWT_SECRET, signingInput, s);
  if (!ok) return null;

  let payload: JwtPayloadLike | null;
  try {
    payload = JSON.parse(b64urlToString(p));
  } catch {
    return null;
  }
  if (!payload?.sub) return null;

  if (typeof payload.exp === "number") {
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.exp <= nowSec) return null;
  }

  return {
    userId: String(payload.sub),
    email: payload.email ? String(payload.email) : undefined,
    payload,
    _debug: { alg, localJwt: 1, authKeyMemo: memoHit ? 1 : 0 },
  };
}

// ========================================================
// TENANT VERIFY (SaaS ready) - PARALLEL CHECKS + CACHE
// ========================================================
type AccessOk = { ok: true; userId: string; _debug?: any };
type AccessErr = {
  ok: false;
  error: "Unauthorized" | "Forbidden";
  _debug?: any;
};
type AccessResult = AccessOk | AccessErr;

// sliding cache: su hit, aggiorna at=now così resta viva finché arrivano chiamate
function readCache<K, V extends { at: number }>(
  m: Map<K, V>,
  key: K,
  ttlMs: number,
): V | null {
  const now = Date.now();
  const v = m.get(key);
  if (!v) return null;
  if (now - v.at < ttlMs) {
    v.at = now; // touch
    m.set(key, v);
    return v;
  }
  m.delete(key);
  return null;
}

async function verifyUserAndTenant(
  tokenRaw: string,
  restaurantIdRaw: string,
): Promise<{
  access: AccessResult;
  tokenCacheHit: boolean;
  memberCacheHit: boolean;
}> {
  const now = Date.now();
  const restaurantId = normRestaurantId(restaurantIdRaw);
  const token = normToken(tokenRaw);

  const tokenKey = buildAuthTokenCacheKey(token, restaurantId);
  const tokenCached = readCache(AUTH_CACHE, tokenKey, AUTH_TTL_MS);
  if (tokenCached) {
    return {
      access: tokenCached.access,
      tokenCacheHit: true,
      memberCacheHit: false,
    };
  }

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE || SUPABASE_ANON, {
    auth: { persistSession: false },
  });

  const tryTable = async (fn: () => any) => {
    try {
      return await fn();
    } catch {
      return { data: null, error: null };
    }
  };

  const local = await tryVerifySupabaseJwtLocally(token);
  if (local) {
    const memberKey = buildAuthMemberCacheKey(local.userId, restaurantId);
    const memberCached = readCache(MEMBER_CACHE, memberKey, AUTH_TTL_MS);
    if (memberCached) {
      AUTH_CACHE.set(tokenKey, { at: now, access: memberCached.access });
      return {
        access: memberCached.access,
        tokenCacheHit: false,
        memberCacheHit: true,
      };
    }

    const metaRid =
      (local.payload?.user_metadata as any)?.restaurant_id ||
      (local.payload?.app_metadata as any)?.restaurant_id ||
      null;

    if (metaRid && String(metaRid).toLowerCase() === restaurantId) {
      const access: AccessResult = {
        ok: true,
        userId: local.userId,
        _debug: {
          authPath: "local",
          metaRid: 1,
          authKeyMemo: local._debug?.authKeyMemo,
        },
      };
      AUTH_CACHE.set(tokenKey, { at: now, access });
      MEMBER_CACHE.set(memberKey, { at: now, access });
      return { access, tokenCacheHit: false, memberCacheHit: false };
    }

    const [p, s1, s2, s2b, s3] = await Promise.all([
      tryTable(() =>
        admin
          .from("profiles")
          .select("restaurant_id")
          .eq("id", local.userId)
          .maybeSingle(),
      ),
      tryTable(() =>
        admin
          .from("restaurant_staff")
          .select("id")
          .eq("auth_user_id", local.userId)
          .eq("restaurant_id", restaurantId)
          .maybeSingle(),
      ),
      tryTable(() =>
        admin
          .from("user_restaurants")
          .select("id")
          .eq("auth_user_id", local.userId)
          .eq("restaurant_id", restaurantId)
          .maybeSingle(),
      ),
      tryTable(() =>
        admin
          .from("restaurant_members")
          .select("id")
          .eq("auth_user_id", local.userId)
          .eq("restaurant_id", restaurantId)
          .maybeSingle(),
      ),
      tryTable(() =>
        admin
          .from("restaurants")
          .select("id,owner_email,owner_id")
          .eq("id", restaurantId)
          .maybeSingle(),
      ),
    ]);

    if (
      p?.data?.restaurant_id &&
      String(p.data.restaurant_id).toLowerCase() === restaurantId
    ) {
      const access: AccessResult = {
        ok: true,
        userId: local.userId,
        _debug: {
          authPath: "local",
          via: "profiles",
          authKeyMemo: local._debug?.authKeyMemo,
        },
      };
      AUTH_CACHE.set(tokenKey, { at: now, access });
      MEMBER_CACHE.set(memberKey, { at: now, access });
      return { access, tokenCacheHit: false, memberCacheHit: false };
    }
    if (s1?.data?.id) {
      const access: AccessResult = {
        ok: true,
        userId: local.userId,
        _debug: {
          authPath: "local",
          via: "restaurant_staff",
          authKeyMemo: local._debug?.authKeyMemo,
        },
      };
      AUTH_CACHE.set(tokenKey, { at: now, access });
      MEMBER_CACHE.set(memberKey, { at: now, access });
      return { access, tokenCacheHit: false, memberCacheHit: false };
    }
    if (s2?.data?.id) {
      const access: AccessResult = {
        ok: true,
        userId: local.userId,
        _debug: {
          authPath: "local",
          via: "user_restaurants",
          authKeyMemo: local._debug?.authKeyMemo,
        },
      };
      AUTH_CACHE.set(tokenKey, { at: now, access });
      MEMBER_CACHE.set(memberKey, { at: now, access });
      return { access, tokenCacheHit: false, memberCacheHit: false };
    }
    if (s2b?.data?.id) {
      const access: AccessResult = {
        ok: true,
        userId: local.userId,
        _debug: {
          authPath: "local",
          via: "restaurant_members",
          authKeyMemo: local._debug?.authKeyMemo,
        },
      };
      AUTH_CACHE.set(tokenKey, { at: now, access });
      MEMBER_CACHE.set(memberKey, { at: now, access });
      return { access, tokenCacheHit: false, memberCacheHit: false };
    }
    if (s3?.data?.id) {
      const okByEmail =
        s3.data.owner_email &&
        local.email &&
        s3.data.owner_email === local.email;
      const okById = s3.data.owner_id && s3.data.owner_id === local.userId;
      if (okByEmail || okById) {
        const access: AccessResult = {
          ok: true,
          userId: local.userId,
          _debug: {
            authPath: "local",
            via: "restaurants",
            authKeyMemo: local._debug?.authKeyMemo,
          },
        };
        AUTH_CACHE.set(tokenKey, { at: now, access });
        MEMBER_CACHE.set(memberKey, { at: now, access });
        return { access, tokenCacheHit: false, memberCacheHit: false };
      }
    }

    const access: AccessResult = {
      ok: false,
      error: "Forbidden",
      _debug: {
        authPath: "local",
        via: "none",
        authKeyMemo: local._debug?.authKeyMemo,
      },
    };
    AUTH_CACHE.set(tokenKey, { at: now, access });
    MEMBER_CACHE.set(memberKey, { at: now, access });
    return { access, tokenCacheHit: false, memberCacheHit: false };
  }

  const supaAuth = createClient(SUPABASE_URL, SUPABASE_ANON, {
    auth: { persistSession: false },
  });
  const { data: u, error: ue } = await supaAuth.auth.getUser(token);
  if (ue || !u?.user) {
    const access: AccessResult = {
      ok: false,
      error: "Unauthorized",
      _debug: { authPath: "fallback" },
    };
    AUTH_CACHE.set(tokenKey, { at: now, access });
    return { access, tokenCacheHit: false, memberCacheHit: false };
  }

  const user = u.user;

  const memberKey = buildAuthMemberCacheKey(user.id, restaurantId);
  const memberCached = readCache(MEMBER_CACHE, memberKey, AUTH_TTL_MS);
  if (memberCached) {
    AUTH_CACHE.set(tokenKey, { at: now, access: memberCached.access });
    return {
      access: memberCached.access,
      tokenCacheHit: false,
      memberCacheHit: true,
    };
  }

  const metaRid =
    (user.user_metadata as any)?.restaurant_id ||
    (user.app_metadata as any)?.restaurant_id ||
    null;

  if (metaRid && String(metaRid).toLowerCase() === restaurantId) {
    const access: AccessResult = {
      ok: true,
      userId: user.id,
      _debug: { authPath: "fallback", metaRid: 1 },
    };
    AUTH_CACHE.set(tokenKey, { at: now, access });
    MEMBER_CACHE.set(memberKey, { at: now, access });
    return { access, tokenCacheHit: false, memberCacheHit: false };
  }

  const [p, s1, s2, s2b, s3] = await Promise.all([
    tryTable(() =>
      admin
        .from("profiles")
        .select("restaurant_id")
        .eq("id", user.id)
        .maybeSingle(),
    ),
    tryTable(() =>
      admin
        .from("restaurant_staff")
        .select("id")
        .eq("auth_user_id", user.id)
        .eq("restaurant_id", restaurantId)
        .maybeSingle(),
    ),
    tryTable(() =>
      admin
        .from("user_restaurants")
        .select("id")
        .eq("auth_user_id", user.id)
        .eq("restaurant_id", restaurantId)
        .maybeSingle(),
    ),
    tryTable(() =>
      admin
        .from("restaurant_members")
        .select("id")
        .eq("auth_user_id", user.id)
        .eq("restaurant_id", restaurantId)
        .maybeSingle(),
    ),
    tryTable(() =>
      admin
        .from("restaurants")
        .select("id,owner_email,owner_id")
        .eq("id", restaurantId)
        .maybeSingle(),
    ),
  ]);

  if (
    p?.data?.restaurant_id &&
    String(p.data.restaurant_id).toLowerCase() === restaurantId
  ) {
    const access: AccessResult = {
      ok: true,
      userId: user.id,
      _debug: { authPath: "fallback", via: "profiles" },
    };
    AUTH_CACHE.set(tokenKey, { at: now, access });
    MEMBER_CACHE.set(memberKey, { at: now, access });
    return { access, tokenCacheHit: false, memberCacheHit: false };
  }
  if (s1?.data?.id) {
    const access: AccessResult = {
      ok: true,
      userId: user.id,
      _debug: { authPath: "fallback", via: "restaurant_staff" },
    };
    AUTH_CACHE.set(tokenKey, { at: now, access });
    MEMBER_CACHE.set(memberKey, { at: now, access });
    return { access, tokenCacheHit: false, memberCacheHit: false };
  }
  if (s2?.data?.id) {
    const access: AccessResult = {
      ok: true,
      userId: user.id,
      _debug: { authPath: "fallback", via: "user_restaurants" },
    };
    AUTH_CACHE.set(tokenKey, { at: now, access });
    MEMBER_CACHE.set(memberKey, { at: now, access });
    return { access, tokenCacheHit: false, memberCacheHit: false };
  }
  if (s2b?.data?.id) {
    const access: AccessResult = {
      ok: true,
      userId: user.id,
      _debug: { authPath: "fallback", via: "restaurant_members" },
    };
    AUTH_CACHE.set(tokenKey, { at: now, access });
    MEMBER_CACHE.set(memberKey, { at: now, access });
    return { access, tokenCacheHit: false, memberCacheHit: false };
  }
  if (s3?.data?.id) {
    const okByEmail =
      s3.data.owner_email && user.email && s3.data.owner_email === user.email;
    const okById = s3.data.owner_id && s3.data.owner_id === user.id;
    if (okByEmail || okById) {
      const access: AccessResult = {
        ok: true,
        userId: user.id,
        _debug: { authPath: "fallback", via: "restaurants" },
      };
      AUTH_CACHE.set(tokenKey, { at: now, access });
      MEMBER_CACHE.set(memberKey, { at: now, access });
      return { access, tokenCacheHit: false, memberCacheHit: false };
    }
  }

  const access: AccessResult = {
    ok: false,
    error: "Forbidden",
    _debug: { authPath: "fallback", via: "none" },
  };
  AUTH_CACHE.set(tokenKey, { at: now, access });
  MEMBER_CACHE.set(memberKey, { at: now, access });
  return { access, tokenCacheHit: false, memberCacheHit: false };
}

/**
 * POS MAP: legge public.pos_table_state e crea una mappa table_id -> pos info
 * In lite: proviamo prima filtro per tableIds (se è coerente), altrimenti fallback su "tutto ristorante" con limite.
 */
async function fetchPosMap(
  db: SupabaseClient<any, "public", "public">,

  restaurantId: string,
  tableIds: string[] | null,
  lite: boolean,
): Promise<{ map: Record<string, any>; usedFallback: boolean }> {
  const empty = { map: {} as Record<string, any>, usedFallback: false };

  // NOTE: in lite evitiamo campi potenzialmente enormi (es. courses)
  const selectLite =
    "table_id,restaurant_id,has_order,last_order_at,ticket_id,amount,paid,paid_at,source,note,updated_at,courses_updated_at";
  const selectFull =
    "table_id,restaurant_id,has_order,last_order_at,ticket_id,amount,paid,paid_at,source,note,updated_at,created_at,courses,courses_updated_at";

  const buildMap = (rows: any[]) => {
    const map: Record<string, any> = {};
    for (const r of rows || []) {
      if (!r?.table_id) continue;
      map[String(r.table_id)] = r;
    }
    return map;
  };

  try {
    // 1) prima prova: filtro stretto (se table_id combacia con occupancyIds)
    let q = db
      .from("pos_table_state")
      .select(lite ? selectLite : selectFull)
      .eq("restaurant_id", restaurantId);

    if (tableIds && tableIds.length > 0) {
      q = q.in("table_id", tableIds);
    }

    q = q.order("updated_at", { ascending: false });

    const { data, error } = await q;
    if (!error) {
      const rows = (data || []) as any[];
      if (tableIds && tableIds.length > 0 && rows.length === 0) {
        // 2) fallback: tutto il ristorante, ma con limite più prudente in lite
        const q2 = db
          .from("pos_table_state")
          .select(lite ? selectLite : selectFull)
          .eq("restaurant_id", restaurantId)
          .order("updated_at", { ascending: false })
          .limit(lite ? 800 : 5000);

        const { data: data2, error: error2 } = await q2;
        if (error2) return empty;

        const rows2 = (data2 || []) as any[];
        return { map: buildMap(rows2), usedFallback: true };
      }

      return { map: buildMap(rows), usedFallback: false };
    }

    return empty;
  } catch {
    return empty;
  }
}

async function fetchAreasMap(
  db: SupabaseClient<any, "public", "public">,
  restaurantId: string,
) {
  const rid = String(restaurantId || "").trim();
  if (!rid) return {} as Record<string, string>;

  const trySelect = async (table: string) => {
    try {
      const { data, error } = await db
        .from(table)
        .select("id,name,restaurant_id")
        .eq("restaurant_id", rid);
      if (error) return null;
      return (data || []) as any[];
    } catch {
      return null;
    }
  };

  const rows =
    (await trySelect("areas")) ?? (await trySelect("restaurant_areas")) ?? null;

  const map: Record<string, string> = {};
  if (rows) {
    for (const r of rows as any[]) {
      if (r?.id && r?.name) map[String(r.id)] = String(r.name);
    }
  }
  return map;
}

function groupByArea(liveTables: any[]) {
  const m = new Map<string, any>();
  for (const t of liveTables) {
    const key = String(t.area_id || t.area_name || "unknown");
    const name = String(t.area_name || "Senza area");
    if (!m.has(key))
      m.set(key, {
        area_id: t.area_id || null,
        area_name: name,
        tables: [] as any[],
      });
    m.get(key).tables.push(t);
  }

  const areas = Array.from(m.values()).map((a) => {
    let occupied = 0,
      free = 0,
      blocked = 0,
      offline = 0,
      delayed = 0;

    for (const t of a.tables) {
      const st = deriveState(t.status);
      if (st === "OFFLINE") offline++;
      else if (st === "OCCUPIED") {
        occupied++;
        if ((t.minutesOccupied ?? 0) >= DELAY_THRESHOLD_MIN) delayed++;
      } else if (st === "FREE") free++;
      else if (st === "BLOCKED") blocked++;
    }

    return {
      ...a,
      summary: {
        total: a.tables.length,
        occupied,
        free,
        blocked,
        offline,
        delayed,
      },
      tables: a.tables.sort(
        (x: any, y: any) => (x.table_number ?? 0) - (y.table_number ?? 0),
      ),
    };
  });

  areas.sort((a: any, b: any) =>
    String(a.area_name).localeCompare(String(b.area_name)),
  );
  return areas;
}

export async function GET(req: Request) {
  const t0 = performance.now();
  let tAuth: number;
  let tBase: number;
  let tPos: number;
  let tResLink: number;
  let tBuild: number;

  let authTokenHit: number;
  let authMemberHit: number;
  let authKeyMemo: number;

  let cacheWarm: number;
  let authTokenCacheSize: number;
  let authMemberCacheSize: number;
  let cacheInstanceAgeSec: number;
  let tokenSource = "none";

  let posFallback = 0;

  try {
    const url = new URL(req.url);
    const date = url.searchParams.get("date") || "";
    const restaurantIdRaw = url.searchParams.get("restaurantId") || "";
    const restaurantId = normRestaurantId(restaurantIdRaw);
    const lite = url.searchParams.get("lite") === "1";
    const layout = url.searchParams.get("layout") || "flat";

    if (!date || !restaurantId) {
      return NextResponse.json(
        { ok: false, error: "Missing date or restaurantId" },
        { status: 400 },
      );
    }

    const auth =
      req.headers.get("authorization") ||
      req.headers.get("Authorization") ||
      "";
    let token = auth.toLowerCase().startsWith("bearer ")
      ? auth.slice(7).trim()
      : "";
    if (token) tokenSource = "header";

    if (!token) {
      const cookieHeader = req.headers.get("cookie") || "";
      const m = cookieHeader.match(/(?:^|;\s*)auth-token=([^;]+)/i);
      token = m ? decodeURIComponent(m[1]) : "";
      if (token) tokenSource = "cookie";
    }

    token = normToken(token);

    // guardrail anti-OOM su token “corrotto/duplicato”
    if (!token)
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 },
      );
    if (token.length > MAX_TOKEN_CHARS) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    cacheWarm =
      (AUTH_CACHE?.size || 0) > 0 || (MEMBER_CACHE?.size || 0) > 0 ? 1 : 0;
    authTokenCacheSize = AUTH_CACHE?.size || 0;
    authMemberCacheSize = MEMBER_CACHE?.size || 0;
    cacheInstanceAgeSec = Math.max(
      0,
      Math.round((Date.now() - STATE.bornAt) / 1000),
    );

    const t1 = performance.now();
    const { access, tokenCacheHit, memberCacheHit } = await verifyUserAndTenant(
      token,
      restaurantId,
    );
    tAuth = performance.now() - t1;

    authTokenHit = tokenCacheHit ? 1 : 0;
    authMemberHit = memberCacheHit ? 1 : 0;
    authKeyMemo = Number((access as any)._debug?.authKeyMemo || 0);

    if (!access.ok) {
      return NextResponse.json(
        { ok: false, error: access.error },
        { status: access.error === "Forbidden" ? 403 : 401 },
      );
    }

    const cacheKey = `${restaurantId}|${date}|${lite ? "lite" : "full"}|${layout}`;
    const now = Date.now();
    const cached = CACHE.get(cacheKey);

    if (cached && now - cached.at < TTL_MS) {
      console.log(
        `[cockpit/realtime] auth=${tAuth.toFixed(1)}ms baseQueries=0ms pos=0ms resLink=0ms build=0ms total=${(
          performance.now() - t0
        ).toFixed(
          1,
        )}ms occ=${cached.data?.tables?.length || cached.data?.liveTables?.length || 0} res=${
          cached.data?.reservations?.length || 0
        } lite=${lite ? 1 : 0} layout=${layout} cacheHit=1 authPath=${(access as any)._debug?.authPath || "?"} authTokenHit=${authTokenHit} authMemberHit=${authMemberHit} authKeyMemo=${authKeyMemo} cacheWarm=${cacheWarm} tokenSrc=${tokenSource} authTokenCacheSize=${authTokenCacheSize} authMemberCacheSize=${authMemberCacheSize} instAgeSec=${cacheInstanceAgeSec} posFallback=${posFallback}`,
      );

      return NextResponse.json(
        { ok: true, snapshot: { ...cached.data, cacheHit: true } },
        {
          headers: {
            "Cache-Control": "private, max-age=0",
            Vary: "Authorization",
          },
        },
      );
    }

    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE || SUPABASE_ANON, {
      auth: { persistSession: false },
    });

    // base queries
    const t2 = performance.now();

    const occupancyPromise = asPromise<any>(
      db
        .from("table_occupancy")
        .select(
          "id,table_number,area_id,status,current_reservation_id,check_in_time,guests_count,capacity,fully_seated,fully_seated_at,restaurant_id",
        )
        .eq("restaurant_id", restaurantId),
    );

    const areasMapPromise = fetchAreasMap(db, restaurantId);

    const reservationsLiteAllPromise = lite
      ? asPromise<any>(
          db
            .from("reservations")
            .select(
              "id,name,pax,time,area,table_number,status,check_in_at,check_out_at,created_at",
            )
            .eq("restaurant_id", restaurantId)
            .eq("date", date),
        )
      : Promise.resolve(null);

    const reservationsFullPromise = !lite
      ? asPromise<any>(
          db
            .from("reservations")
            .select(
              "id,name,pax,time,area,table_number,status,check_in_at,check_out_at,created_at,restaurant_id,date",
            )
            .eq("restaurant_id", restaurantId)
            .eq("date", date),
        )
      : Promise.resolve(null);

    const [occ, areasMap, liteAll, resFull] = await Promise.all([
      occupancyPromise,
      areasMapPromise,
      reservationsLiteAllPromise as any,
      reservationsFullPromise as any,
    ]);

    tBase = performance.now() - t2;

    if (occ?.error)
      return NextResponse.json(
        { ok: false, error: occ.error.message },
        { status: 500 },
      );
    const occupancy = occ?.data || [];

    // POS
    const t3 = performance.now();
    const occupancyIds = (occupancy as any[])
      .map((t: any) => String(t.id))
      .filter(Boolean);
    const posResult = await fetchPosMap(
      db,
      restaurantId,
      occupancyIds.length ? occupancyIds : null,
      lite,
    );
    const posMap = posResult.map;
    posFallback = posResult.usedFallback ? 1 : 0;
    tPos = performance.now() - t3;

    // reservations
    const t4 = performance.now();
    let reservations: any[] = [];

    if (!lite) {
      if (resFull?.error)
        return NextResponse.json(
          { ok: false, error: resFull.error.message },
          { status: 500 },
        );
      reservations = resFull?.data || [];
    } else {
      if (liteAll?.error)
        return NextResponse.json(
          { ok: false, error: liteAll.error.message },
          { status: 500 },
        );
      reservations = liteAll?.data || [];
    }

    tResLink = performance.now() - t4;

    // index reservations
    const resById: Record<string, any> = {};
    const resByTable: Record<string, any[]> = {};

    for (const r of reservations as any[]) {
      resById[String(r.id)] = r;
      if (r.table_number != null) {
        const k = String(r.table_number);
        if (!resByTable[k]) resByTable[k] = [];
        resByTable[k].push(r);
      }
    }
    for (const k of Object.keys(resByTable)) {
      resByTable[k].sort(
        (a: any, b: any) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    }

    // build liveTables + summaries
    const t5 = performance.now();

    let occCount = 0,
      freeCount = 0,
      blockedCount = 0,
      offlineCount = 0,
      delayedCount = 0;

    const liveTables = (occupancy as any[])
      .map((t) => {
        const st = deriveState(t.status);
        if (st === "OCCUPIED") occCount++;
        else if (st === "FREE") freeCount++;
        else if (st === "BLOCKED") blockedCount++;
        else if (st === "OFFLINE") offlineCount++;

        let linked = null as any;
        if (t.current_reservation_id)
          linked = resById[String(t.current_reservation_id)] || null;
        if (!linked && t.table_number != null) {
          const arr = resByTable[String(t.table_number)] || [];
          linked = arr.length ? arr[0] : null;
        }

        const areaName = (areasMap || {})[String(t.area_id)] || "";

        const effectiveResId =
          t.current_reservation_id || (linked ? String(linked.id) : null);
        const effectiveCheckInAt =
          linked?.check_in_at || t.check_in_time || null;

        const mins = minutesSince(effectiveCheckInAt);

        if (st === "OCCUPIED" && mins >= DELAY_THRESHOLD_MIN) delayedCount++;

        const pos = posMap[String(t.id)] || null;

        const pos_paid = typeof pos?.paid === "boolean" ? pos.paid : null;
        const pos_has_order =
          typeof pos?.has_order === "boolean" ? pos.has_order : null;
        const pos_amount = typeof pos?.amount === "number" ? pos.amount : null;

        const pos_bill_status =
          pos_paid === true
            ? "PAID"
            : pos_has_order === true || pos?.ticket_id
              ? "OPEN"
              : pos
                ? "NO_ORDER"
                : null;

        const base: any = {
          id: String(t.id),
          table_number: t.table_number,
          area_id: t.area_id,
          area_name: areaName,
          status: t.status,

          current_reservation_id: effectiveResId,

          check_in_time: effectiveCheckInAt,
          minutesOccupied: mins,

          guests_count: t.guests_count,
          capacity: t.capacity,
          fully_seated: t.fully_seated,
          fully_seated_at: t.fully_seated_at,

          guest_reservation_id: linked ? String(linked.id) : effectiveResId,
          guest_name: linked?.name || null,
          guest_pax: linked?.pax ?? null,
          guest_time: linked?.time || null,
          guest_area: linked?.area || null,

          guest_check_in_at: linked?.check_in_at ?? null,
          guest_check_out_at: linked?.check_out_at ?? null,

          has_reservation_link: Boolean(linked),

          pos_has_order,
          pos_last_order_at: pos?.last_order_at ?? null,
          pos_ticket_id: pos?.ticket_id ?? null,
          pos_amount,
          pos_paid,
          pos_paid_at: pos?.paid_at ?? null,
          pos_source: pos?.source ?? null,
          pos_note: pos?.note ?? null,
          pos_updated_at: pos?.updated_at ?? null,

          pos_bill_status,
        };

        // in full, manteniamo dettagli extra (potenzialmente pesanti)
        if (!lite) {
          base.pos_created_at = pos?.created_at ?? null;
          base.pos_courses = pos?.courses ?? null;
          base.pos_courses_updated_at = pos?.courses_updated_at ?? null;
        } else {
          base.pos_courses_updated_at = pos?.courses_updated_at ?? null;
        }

        return base;
      })
      .sort((a, b) => (a.table_number ?? 0) - (b.table_number ?? 0));

    const tableSummary = {
      total: liveTables.length,
      occupied: occCount,
      free: freeCount,
      blocked: blockedCount,
      offline: offlineCount,
      delayed: delayedCount,
      delayThresholdMin: DELAY_THRESHOLD_MIN,
    };

    // global KPIs (ESATTI)
    const computeFromRows = (rows: any[]) => {
      const tr = rows.length;
      let tp = 0;
      let ap = 0;
      let ih = 0;

      for (const r of rows) {
        tp += Number(r?.pax || 0);
        if (r?.check_in_at) {
          ap += Number(r?.pax || 0);
          if (!r?.check_out_at) ih += Number(r?.pax || 0);
        }
      }
      return { tr, tp, ap, ih };
    };

    const agg = computeFromRows(reservations as any[]);
    const global = {
      totalReservations: agg.tr,
      totalPax: agg.tp,
      arrivedPax: agg.ap,
      inHousePax: agg.ih,
    };

    // checkin feed + pending arrivals
    let checkinFeed: any[] = [];
    let pendingArrivals: any[] = [];

    if (lite) {
      checkinFeed = (reservations as any[])
        .filter((r) => r?.check_in_at)
        .sort(
          (a, b) =>
            new Date(a.check_in_at).getTime() -
            new Date(b.check_in_at).getTime(),
        )
        .slice(0, 120)
        .map((r) => ({
          reservationId: String(r.id),
          name: r.name || "",
          pax: r.pax ?? 0,
          bookedTime: r.time || "",
          checkInAt: r.check_in_at,
          area: r.area || "",
          tableNumber: r.table_number ?? null,
        }));

      pendingArrivals = (reservations as any[])
        .filter((r) => !isCancelledStatus(r?.status))
        .filter((r) => !r?.check_in_at)
        .sort((a, b) =>
          String(a?.time || "").localeCompare(String(b?.time || "")),
        )
        .slice(0, 300)
        .map((r) => ({
          id: String(r.id),
          name: r.name || "",
          pax: r.pax ?? 0,
          time: r.time || "",
          area: r.area || "",
          table_number: r.table_number ?? null,
          status: r.status || "",
          created_at: r.created_at || null,
        }));
    } else {
      checkinFeed = (reservations as any[])
        .filter((r) => r?.check_in_at)
        .sort(
          (a, b) =>
            new Date(a.check_in_at).getTime() -
            new Date(b.check_in_at).getTime(),
        )
        .slice(0, 500)
        .map((r) => ({
          reservationId: String(r.id),
          name: r.name || "",
          pax: r.pax ?? 0,
          bookedTime: r.time || "",
          checkInAt: r.check_in_at,
          area: r.area || "",
          tableNumber: r.table_number ?? null,
        }));

      pendingArrivals = (reservations as any[])
        .filter((r) => !isCancelledStatus(r?.status))
        .filter((r) => !r?.check_in_at)
        .sort((a, b) =>
          String(a?.time || "").localeCompare(String(b?.time || "")),
        )
        .slice(0, 800)
        .map((r) => ({
          id: String(r.id),
          name: r.name || "",
          pax: r.pax ?? 0,
          time: r.time || "",
          area: r.area || "",
          table_number: r.table_number ?? null,
          status: r.status || "",
          created_at: r.created_at || null,
        }));
    }

    // service queue
    const serviceQueue = liveTables
      .filter(
        (t: any) =>
          t.fully_seated &&
          t.fully_seated_at &&
          deriveState(t.status) === "OCCUPIED",
      )
      .map((t: any) => {
        const minutes = minutesSince(t.fully_seated_at);
        return {
          id: `svc_${String(t.id)}`,
          tableId: String(t.id),
          tableNumber: t.table_number ?? null,
          startedAt: t.fully_seated_at,
          createdAt: t.fully_seated_at,
          minutes,
          title: "Attesa portate",
          area: t.area_name || "",
          name: t.guest_name || "",
          pax: t.guest_pax ?? null,
        };
      })
      .sort((a: any, b: any) => (b.minutes ?? 0) - (a.minutes ?? 0));

    const snapshotBase: any = {
      date,
      weekdayLabel: weekdayIT(date),
      mode: lite ? "lite" : "full",
      layout,
      global,
      tableSummary,
      generatedAt: new Date().toISOString(),
      cacheHit: false,

      checkinFeed,
      pendingArrivals,
      serviceQueue,

      // canonical: una sola lista tavoli (niente duplicati)
      tables: liveTables,

      ...(lite ? {} : { reservations }),

      policy: {
        lateCheckinGraceMin: LATE_CHECKIN_GRACE_MIN,
        longOccupancyMin: DELAY_THRESHOLD_MIN,
      },
    };

    const snapshot =
      layout === "cards"
        ? { ...snapshotBase, areas: groupByArea(liveTables) }
        : snapshotBase;

    if (!lite) snapshot.alerts = [];

    // guardrail payload lite: se troppo grande, rispondi “lite-lite”
    // IMPORTANT: status 200 per non far scattare "Failed to fetch" lato client
    if (lite) {
      try {
        const probe = JSON.stringify(snapshot);
        if (probe.length > MAX_LITE_JSON_CHARS) {
          const minimal = {
            date,
            weekdayLabel: weekdayIT(date),
            mode: "lite",
            layout,
            generatedAt: new Date().toISOString(),
            cacheHit: false,
            global,
            tableSummary,
            policy: {
              lateCheckinGraceMin: LATE_CHECKIN_GRACE_MIN,
              longOccupancyMin: DELAY_THRESHOLD_MIN,
            },
            truncated: true,
            notice:
              "Sto alleggerendo i dati: payload troppo grande. Ti aggiorno a breve.",
          };

          console.log(
            `[cockpit/realtime] litePayloadTooBig=1 chars=${probe.length} auth=${tAuth?.toFixed?.(1) ?? "?"}ms total=${(
              performance.now() - t0
            ).toFixed(
              1,
            )}ms occ=${occupancy?.length || 0} res=${reservations?.length || 0} layout=${layout}`,
          );

          return NextResponse.json(
            { ok: true, snapshot: minimal },
            {
              headers: {
                "Cache-Control": "private, max-age=0",
                Vary: "Authorization",
              },
            },
          );
        }
      } catch {
        // se stringify fallisce, meglio rispondere minimale che far crollare il processo
        const minimal = {
          date,
          weekdayLabel: weekdayIT(date),
          mode: "lite",
          layout,
          generatedAt: new Date().toISOString(),
          cacheHit: false,
          global,
          tableSummary,
          policy: {
            lateCheckinGraceMin: LATE_CHECKIN_GRACE_MIN,
            longOccupancyMin: DELAY_THRESHOLD_MIN,
          },
          truncated: true,
          notice:
            "Sto alleggerendo i dati: serializzazione non riuscita. Ti aggiorno a breve.",
        };

        return NextResponse.json(
          { ok: true, snapshot: minimal },
          {
            headers: {
              "Cache-Control": "private, max-age=0",
              Vary: "Authorization",
            },
          },
        );
      }
    }

    CACHE.set(cacheKey, { at: now, data: snapshot });

    tBuild = performance.now() - t5;

    console.log(
      `[cockpit/realtime] auth=${tAuth.toFixed(1)}ms baseQueries=${tBase.toFixed(1)}ms pos=${tPos.toFixed(
        1,
      )}ms resLink=${tResLink.toFixed(1)}ms build=${tBuild.toFixed(1)}ms total=${(
        performance.now() - t0
      ).toFixed(
        1,
      )}ms occ=${occupancy?.length || 0} res=${reservations?.length || 0} lite=${lite ? 1 : 0} layout=${layout} authPath=${(access as any)._debug?.authPath || "?"} authTokenHit=${authTokenHit} authMemberHit=${authMemberHit} authKeyMemo=${authKeyMemo} cacheWarm=${cacheWarm} tokenSrc=${tokenSource} authTokenCacheSize=${AUTH_CACHE?.size || 0} authMemberCacheSize=${MEMBER_CACHE?.size || 0} instAgeSec=${Math.max(
        0,
        Math.round((Date.now() - STATE.bornAt) / 1000),
      )} posFallback=${posFallback}`,
    );

    return NextResponse.json(
      { ok: true, snapshot },
      {
        headers: {
          "Cache-Control": "private, max-age=0",
          Vary: "Authorization",
        },
      },
    );
  } catch (e: any) {
    console.error("cockpit/realtime error:", e);
    return NextResponse.json(
      { ok: false, error: "Internal error" },
      { status: 500 },
    );
  }
}
