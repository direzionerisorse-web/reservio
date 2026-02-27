"use client";

import type { SupabaseClient, Session, User } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { supabaseBrowser } from "@/lib/supabase/browser";


const g = globalThis as any;

type AuthSnapshot = {
  session: Session | null;
  user: User | null;
  at: number;
};

type AuthCache = {
  snapshot: AuthSnapshot | null;
  inflight: Promise<AuthSnapshot> | null;
  listeners: Set<(s: AuthSnapshot) => void>;
  unsubscribe: null | (() => void);
};

function getAuthCache(): AuthCache {
  if (!g.__wpxAuthCache) {
    g.__wpxAuthCache = {
      snapshot: null,
      inflight: null,
      listeners: new Set(),
      unsubscribe: null,
    } satisfies AuthCache;
  }
  return g.__wpxAuthCache as AuthCache;
}

function publishAuthSnapshot(s: AuthSnapshot) {
  const c = getAuthCache();
  c.snapshot = s;
  for (const cb of c.listeners) {
    try {
      cb(s);
    } catch {
      // ignore listener errors
    }
  }
}

/**
 * Enterprise 2030: 1 sola sorgente auth (client-side)
 * - dedupe in-flight (evita raffiche getSession/getUser)
 * - cache corta (default 5s) per render burst
 * - subscription unica onAuthStateChange per tenere snapshot "warm"
 */
export async function getAuthSnapshotCached(
  maxAgeMs: number = 5_000,
): Promise<AuthSnapshot> {
  const c = getAuthCache();
  const now = Date.now();

  if (c.snapshot && now - c.snapshot.at < maxAgeMs) return c.snapshot;
  if (c.inflight) return c.inflight;

  const p = (async () => {
    const sb = getSupabase();

    // session e user possono venire da due endpoint diversi: li facciamo in parallelo
    const [s1, u1] = await Promise.all([
      sb.auth.getSession(),
      sb.auth.getUser(),
    ]);

    const session = (s1.data?.session ?? null) as Session | null;
    const user = (u1.data?.user ?? session?.user ?? null) as User | null;

    const snap: AuthSnapshot = { session, user, at: Date.now() };
    publishAuthSnapshot(snap);
    return snap;
  })()
    .finally(() => {
      const c2 = getAuthCache();
      if (c2.inflight === p) c2.inflight = null;
    });

  c.inflight = p;
  return p;
}

export async function getSessionCached(maxAgeMs: number = 5_000) {
  const s = await getAuthSnapshotCached(maxAgeMs);
  return s.session;
}

export async function getUserCached(maxAgeMs: number = 5_000) {
  const s = await getAuthSnapshotCached(maxAgeMs);
  return s.user;
}

/**
 * Subscription unica: chiama 1 sola volta (safe anche in StrictMode/HMR).
 * Ritorna un unsubscribe locale per il caller (ma mantiene viva la subscription globale).
 */
export function ensureAuthSubscription() {
  const c = getAuthCache();
  if (c.unsubscribe) return;

  const sb = getSupabase();
  const sub = sb.auth.onAuthStateChange((_event, session) => {
    const snap: AuthSnapshot = {
      session: (session ?? null) as Session | null,
      user: ((session?.user ?? null) as User | null) ?? null,
      at: Date.now(),
    };
    publishAuthSnapshot(snap);
  });

  c.unsubscribe = () => {
    try {
      sub.data.subscription.unsubscribe();
    } catch {
      // ignore
    }
  };
}

/**
 * Subscribe (UI-friendly): ritorna una funzione per rimuovere il listener.
 * Nota: non spegne la subscription globale (serve a tenere cache calda per tutta l'app).
 */
export function subscribeAuthSnapshot(cb: (s: AuthSnapshot) => void) {
  const c = getAuthCache();
  c.listeners.add(cb);
  // push immediata se disponibile
  if (c.snapshot) {
    try {
      cb(c.snapshot);
    } catch {}
  }
  return () => {
    const c2 = getAuthCache();
    c2.listeners.delete(cb);
  };
}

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
