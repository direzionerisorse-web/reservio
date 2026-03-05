import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

async function isRestaurantMember(params: {
  supabase: SupabaseClient;
  restaurantId: string;
  userId: string;
}): Promise<{ ok: true; role?: string | null } | { ok: false; error: string }> {
  const { supabase, restaurantId, userId } = params;

  try {
    const a = await supabase.rpc("is_restaurant_member", {
      p_restaurant_id: restaurantId,
    });
    if (!a.error) {
      const allowed = typeof a.data === "boolean" ? a.data : !!a.data;
      return allowed
        ? { ok: true, role: null }
        : { ok: false, error: "Accesso negato (utente non associato al ristorante)" };
    }

    const b = await supabase.rpc("is_restaurant_member", {
      restaurant_id: restaurantId,
    });
    if (!b.error) {
      const allowed = typeof b.data === "boolean" ? b.data : !!b.data;
      return allowed
        ? { ok: true, role: null }
        : { ok: false, error: "Accesso negato (utente non associato al ristorante)" };
    }
  } catch {
    // ignore
  }

  const tryMembership = async (userCol: "user_id" | "auth_user_id") => {
    try {
      const { data, error } = await supabase
        .from("restaurant_members")
        .select("id, role")
        .eq("restaurant_id", restaurantId)
        .eq(userCol, userId)
        .maybeSingle();

      return { data, error };
    } catch (e: any) {
      return {
        data: null,
        error: { message: e?.message || "Membership check failed" },
      } as any;
    }
  };

  const first = await tryMembership("user_id");
  if (first?.error) {
    const second = await tryMembership("auth_user_id");
    if (second?.error) {
      return {
        ok: false,
        error: `Impossibile verificare l’accesso: ${second.error.message}`,
      };
    }
    if (!second?.data) {
      return { ok: false, error: "Accesso negato (utente non associato al ristorante)" };
    }
    const role = (second.data as { role?: string | null }).role ?? null;
    return { ok: true, role };
  }

  if (!first?.data) {
    const second = await tryMembership("auth_user_id");
    if (second?.error) {
      return {
        ok: false,
        error: `Impossibile verificare l’accesso: ${second.error.message}`,
      };
    }
    if (!second?.data) {
      return { ok: false, error: "Accesso negato (utente non associato al ristorante)" };
    }
    const role = (second.data as { role?: string | null }).role ?? null;
    return { ok: true, role };
  }

  const role = (first.data as { role?: string | null }).role ?? null;
  return { ok: true, role };
}

function extractBearerToken(req: Request): string {
  const h =
    req.headers.get("authorization") || req.headers.get("Authorization") || "";
  if (!h) return "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : "";
}

function isObject(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x);
}

/**
 * Calcola base URL assoluto (protocol + host) senza dipendere dal dominio finale.
 * Priorità:
 * - x-forwarded-proto + x-forwarded-host (Vercel / proxy)
 * - host + (proto best-effort)
 * - fallback opzionale: NEXT_PUBLIC_SITE_URL
 */
function getRequestBaseUrl(req: Request): string {
  const h = req.headers;

  const xfProto = (h.get("x-forwarded-proto") || "").split(",")[0]?.trim();
  const xfHost = (h.get("x-forwarded-host") || "").split(",")[0]?.trim();
  const host = (h.get("host") || "").split(",")[0]?.trim();

  const fallbackSite = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();

  const proto = xfProto || "https";
  const finalHost = xfHost || host;

  if (finalHost) return `${proto}://${finalHost}`;

  if (fallbackSite) {
    try {
      const u = new URL(fallbackSite);
      return `${u.protocol}//${u.host}`;
    } catch {
      // ignore
    }
  }

  return "";
}

async function fetchEdge(params: {
  fnUrl: string;
  anon: string;
  serviceRole: string;
  directorSecret: string;
  baseUrl: string;
}): Promise<{ status: number; text: string }> {
  const { fnUrl, anon, serviceRole, directorSecret, baseUrl } = params;

  const res = await fetch(fnUrl, {
    method: "GET",
    headers: {
      // Edge usa createAdminClient() (service role) per DB,
      // ma la route notifier è protetta da x-director-secret:
      "x-director-secret": directorSecret,

      // Passiamo base URL al notifier per costruire CTA assolute (Telegram richiede URL assoluti).
      ...(baseUrl ? { "x-base-url": baseUrl } : {}),

      // Lasciamo comunque Authorization con service role (non fa male, utile in debug/telemetry)
      Authorization: `Bearer ${serviceRole}`,
      apikey: anon,
    },
    cache: "no-store",
  });

  const text = await res.text();
  return { status: res.status, text };
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const restaurantId = (url.searchParams.get("restaurantId") || "").trim();
    const limit = (url.searchParams.get("limit") || "10").trim();
    const debug = url.searchParams.get("debug");
    const force = url.searchParams.get("force");

    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "Manca il ristorante (restaurantId)" },
        { status: 400 },
      );
    }

    const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
    const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

    if (!supabaseUrl || !anon) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Configurazione mancante: collegamento al database non disponibile",
        },
        { status: 503 },
      );
    }

    // Auth utente: Bearer (preferito) oppure cookie SSR
    const bearer = extractBearerToken(req);

    let supabase: SupabaseClient;
    let userId = "";

    if (bearer) {
      supabase = createClient(supabaseUrl, anon, {
        global: { headers: { Authorization: `Bearer ${bearer}`, apikey: anon } },
      });

      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser(bearer);

      if (userErr || !user?.id) {
        return NextResponse.json(
          { ok: false, error: "Accesso richiesto" },
          { status: 401 },
        );
      }
      userId = user.id;
    } else {
      const sb = await supabaseServer();
      if (!sb) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Configurazione mancante: collegamento al database non disponibile",
          },
          { status: 503 },
        );
      }
      supabase = sb as unknown as SupabaseClient;

      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();

      if (userErr || !user?.id) {
        return NextResponse.json(
          { ok: false, error: "Accesso richiesto" },
          { status: 401 },
        );
      }
      userId = user.id;
    }

    // Membership-first guard
    const guard = await isRestaurantMember({
      supabase,
      restaurantId,
      userId,
    });

    if (!guard.ok) {
      return NextResponse.json(
        { ok: false, error: guard.error },
        { status: 403 },
      );
    }

    // Service role (per chiamare Edge in modalità trusted)
    const serviceRole = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
    if (!serviceRole) {
      return NextResponse.json(
        {
          ok: false,
          error: "Configurazione server incompleta (chiave servizio mancante)",
          hint:
            "Configura SUPABASE_SERVICE_ROLE_KEY lato server (dev/prod). È necessaria per il Director gateway.",
        },
        { status: 500 },
      );
    }

    // Secret per proteggere la Edge Function
    const directorSecret = (process.env.DIRECTOR_NOTIFIER_SECRET || "").trim();
    if (!directorSecret) {
      return NextResponse.json(
        {
          ok: false,
          error: "Configurazione server incompleta (secret notifier mancante)",
          hint:
            "Imposta DIRECTOR_NOTIFIER_SECRET in .env.local (server) e come secret sulla Edge ops-director-notifier. È l'header x-director-secret richiesto dall'Edge.",
        },
        { status: 500 },
      );
    }

    // ✅ Base URL assoluto (per CTA Telegram)
    const baseUrl = getRequestBaseUrl(req);

    const fnUrlBase =
      `https://xvnfqrknlrwnrelgbuju.functions.supabase.co/ops-director-notifier` +
      `?restaurantId=${encodeURIComponent(restaurantId)}` +
      `&limit=${encodeURIComponent(limit)}` +
      (debug ? "&debug=1" : "") +
      (force ? "&force=1" : "");

    // Per robustezza: passiamo baseUrl anche in querystring (oltre che header)
    const fnUrl =
      baseUrl ? `${fnUrlBase}&baseUrl=${encodeURIComponent(baseUrl)}` : fnUrlBase;

    const edge = await fetchEdge({
      fnUrl,
      anon,
      serviceRole,
      directorSecret,
      baseUrl,
    });

    let payload: Json | { raw: string };
    try {
      payload = edge.text ? (JSON.parse(edge.text) as Json) : null;
    } catch {
      payload = { raw: edge.text };
    }

    if (debug) {
      const out =
        isObject(payload)
          ? {
              ...payload,
              _meta: {
                edge_auth: "service_role",
                edge_status: edge.status,
                gateway_has_director_secret: true,
                gateway_base_url: baseUrl || null,
              },
            }
          : {
              payload,
              _meta: {
                edge_auth: "service_role",
                edge_status: edge.status,
                gateway_has_director_secret: true,
                gateway_base_url: baseUrl || null,
              },
            };

      return NextResponse.json(out, { status: edge.status });
    }

    return NextResponse.json(payload, { status: edge.status });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown error";
    return NextResponse.json(
      { ok: false, error: "Errore interno: riprova tra poco", detail: msg },
      { status: 500 },
    );
  }
}