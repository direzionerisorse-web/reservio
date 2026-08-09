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
        : { ok: false, error: "Forbidden (not member of restaurant)" };
    }

    const b = await supabase.rpc("is_restaurant_member", {
      restaurant_id: restaurantId,
    });
    if (!b.error) {
      const allowed = typeof b.data === "boolean" ? b.data : !!b.data;
      return allowed
        ? { ok: true, role: null }
        : { ok: false, error: "Forbidden (not member of restaurant)" };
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
        error: `Membership check failed: ${second.error.message}`,
      };
    }
    if (!second?.data) {
      return { ok: false, error: "Forbidden (not member of restaurant)" };
    }
    const role = (second.data as { role?: string | null }).role ?? null;
    return { ok: true, role };
  }

  if (!first?.data) {
    const second = await tryMembership("auth_user_id");
    if (second?.error) {
      return {
        ok: false,
        error: `Membership check failed: ${second.error.message}`,
      };
    }
    if (!second?.data) {
      return { ok: false, error: "Forbidden (not member of restaurant)" };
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

function safeTrim(s: string | null | undefined): string {
  return (s ?? "").trim();
}

function normalizeBaseUrl(raw: string | null): string | null {
  const s = safeTrim(raw);
  if (!s) return null;

  // allow only http/https
  if (!/^https?:\/\//i.test(s)) return null;

  // remove trailing slash
  return s.replace(/\/+$/, "");
}

function detectBaseUrl(req: Request): string | null {
  // Vercel / proxies
  const xfProto = normalizeBaseUrl(
    (() => {
      const p = safeTrim(req.headers.get("x-forwarded-proto"));
      const h =
        safeTrim(req.headers.get("x-forwarded-host")) ||
        safeTrim(req.headers.get("host"));
      if (!p || !h) return null;
      return `${p}://${h}`;
    })(),
  );

  if (xfProto) return xfProto;

  // fallback: req.url origin
  try {
    const u = new URL(req.url);
    return normalizeBaseUrl(u.origin);
  } catch {
    return null;
  }
}

function getTelegramChatIdEnv(): string {
  return (
    process.env.TELEGRAM_CHAT_ID ||
    process.env.BOTFATHER_CHAT_ID ||
    ""
  ).trim();
}

async function fetchEdge(params: {
  fnUrl: string;
  anon: string;
  serviceRole: string;
  directorSecret: string;
  baseUrl: string | null;
}): Promise<{ status: number; text: string }> {
  const { fnUrl, anon, serviceRole, directorSecret, baseUrl } = params;

  const res = await fetch(fnUrl, {
    method: "GET",
    headers: {
      // Edge usa createAdminClient() (service role) per DB,
      // ma la route notifier è protetta da x-director-secret:
      "x-director-secret": directorSecret,
      // Base URL per CTA assolute (deep link Telegram)
      ...(baseUrl ? { "x-base-url": baseUrl } : {}),
      ...(getTelegramChatIdEnv()
        ? { "x-telegram-chat-id": getTelegramChatIdEnv() }
        : {}),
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
        { ok: false, error: "Missing restaurantId" },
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
            "Supabase not configured (missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)",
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
          { ok: false, error: "Not authenticated" },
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
              "Supabase not configured (missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)",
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
        { ok: false, error: "Accesso negato" },
        { status: 403 },
      );
    }

    // Service role (per chiamare Edge in modalità trusted)
    const serviceRole = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
    if (!serviceRole) {
      return NextResponse.json(
        {
          ok: false,
          error: "Missing SUPABASE_SERVICE_ROLE_KEY",
          hint:
            "Configura SUPABASE_SERVICE_ROLE_KEY lato server (dev/prod). È necessaria per il Director gateway.",
        },
        { status: 500 },
      );
    }

    const directorSecret = (process.env.DIRECTOR_NOTIFIER_SECRET || "").trim();
    if (!directorSecret) {
      return NextResponse.json(
        {
          ok: false,
          error: "Configurazione server incompleta (secret notifier mancante)",
          hint:
            "Imposta DIRECTOR_NOTIFIER_SECRET su Vercel (Environment Variables) e come secret sulla Edge ops-director-notifier. È l'header x-director-secret richiesto dall'Edge.",
        },
        { status: 500 },
      );
    }

    const baseUrl = detectBaseUrl(req);

    const functionsBaseUrl = `${supabaseUrl.replace(/\/$/, "")}/functions/v1`;
    const fnUrl =
      `${functionsBaseUrl}/ops-director-notifier` +
      `?restaurantId=${encodeURIComponent(restaurantId)}` +
      `&limit=${encodeURIComponent(limit)}` +
      (debug ? "&debug=1" : "") +
      (force ? "&force=1" : "") +
      (baseUrl ? `&baseUrl=${encodeURIComponent(baseUrl)}` : "");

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
                gateway_base_url: baseUrl,
              },
            }
          : {
              payload,
              _meta: {
                edge_auth: "service_role",
                edge_status: edge.status,
                gateway_has_director_secret: true,
                gateway_base_url: baseUrl,
              },
            };

      return NextResponse.json(out, { status: edge.status });
    }

    return NextResponse.json(payload, { status: edge.status });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown error";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
