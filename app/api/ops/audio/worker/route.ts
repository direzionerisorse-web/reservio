// app/api/ops/audio/worker/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: any, status = 200) {
  const res = NextResponse.json(data, { status });
  res.headers.set("Cache-Control", "no-store, max-age=0");
  return res;
}

function getSupabaseUrl(): string {
  return (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).trim();
}

function getAnonKey(): string {
  return (
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();
}

function getBearerToken(req: Request): string | null {
  const h = req.headers.get("authorization") || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m?.[1]?.trim() || null;
}

/**
 * Best-effort cookie token extraction (Supabase cookie variants).
 * Aiuta se il client non passa Authorization.
 */
function getTokenFromCookies(req: Request): string | null {
  const raw = req.headers.get("cookie") || "";
  if (!raw) return null;

  const parts = raw.split(";").map((p) => p.trim());
  const cookieMap: Record<string, string> = {};
  for (const p of parts) {
    const idx = p.indexOf("=");
    if (idx === -1) continue;
    const k = p.slice(0, idx).trim();
    const v = p.slice(idx + 1).trim();
    cookieMap[k] = v;
  }

  // 1) sb-access-token
  if (cookieMap["sb-access-token"]) {
    try {
      return decodeURIComponent(cookieMap["sb-access-token"]);
    } catch {
      return cookieMap["sb-access-token"];
    }
  }

  // 2) sb-<project-ref>-auth-token = ["access","refresh",...]
  const authTokenKey = Object.keys(cookieMap).find(
    (k) => k.startsWith("sb-") && k.endsWith("-auth-token"),
  );
  if (authTokenKey) {
    try {
      const decoded = decodeURIComponent(cookieMap[authTokenKey]);
      const arr = JSON.parse(decoded);
      if (Array.isArray(arr) && typeof arr[0] === "string") return arr[0];
    } catch {
      // ignore
    }
  }

  return null;
}

function readSecret(req: Request, url: URL, bodyIn: any): string {
  const fromQuery = (url.searchParams.get("secret") || "").trim();
  const fromHeader = (req.headers.get("x-ops-audio-secret") || "").trim();
  const fromBody = String(bodyIn?.secret || bodyIn?.workerSecret || "").trim();
  return fromQuery || fromHeader || fromBody || "";
}

async function readBodyBestEffort(req: Request) {
  // GET di solito non ha body, ma proviamo in safe mode
  try {
    return await req.json();
  } catch {
    return {};
  }
}

async function handle(req: Request) {
  try {
    const supabaseUrl = getSupabaseUrl();
    if (!supabaseUrl)
      return json({ ok: false, error: "Missing SUPABASE_URL" }, 500);

    const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
    if (!serviceRoleKey) {
      return json(
        { ok: false, error: "Missing SUPABASE_SERVICE_ROLE_KEY (server only)" },
        500,
      );
    }

    const url = new URL(req.url);
    const restaurantIdFromQuery = (
      url.searchParams.get("restaurantId") || ""
    ).trim();

    // Body può essere vuoto
    const bodyIn: any = await readBodyBestEffort(req);

    const restaurantId =
      restaurantIdFromQuery ||
      String(bodyIn?.restaurantId || bodyIn?.restaurant_id || "").trim();

    if (!restaurantId) {
      return json({ ok: false, error: "Missing restaurantId" }, 400);
    }

    const expectedSecret = (process.env.OPS_AUDIO_WORKER_SECRET || "").trim();
    const isProd = process.env.NODE_ENV === "production";

    const secret = readSecret(req, url, bodyIn);
    const hasValidSecret = Boolean(
      expectedSecret && secret && secret === expectedSecret,
    );

    // Token: prima Authorization, poi cookie best-effort
    const token = getBearerToken(req) || getTokenFromCookies(req);

    // Client service-role per membership check (se abbiamo user) e per chiamare la function
    const supaService = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: { headers: { "X-Client-Info": "wepax-ops-audio-proxy" } },
    });

    let requestedBy: string | null = null;

    // ✅ REGOLA PATCHATA:
    // - se secret valido => OK (bypass auth)
    // - altrimenti: in prod richiedi Bearer valido + membership
    if (!hasValidSecret) {
      if (isProd && !token) {
        return json(
          {
            ok: false,
            error: "Unauthorized (missing Authorization Bearer token)",
          },
          401,
        );
      }

      if (token) {
        const anonKey = getAnonKey();
        if (!anonKey) {
          if (isProd)
            return json(
              {
                ok: false,
                error: "Missing SUPABASE_ANON_KEY for auth validation",
              },
              500,
            );
        } else {
          const supaAnon = createClient(supabaseUrl, anonKey, {
            auth: {
              persistSession: false,
              autoRefreshToken: false,
              detectSessionInUrl: false,
            },
          });

          const { data: userData, error: userErr } =
            await supaAnon.auth.getUser(token);
          if (userErr || !userData?.user) {
            if (isProd)
              return json(
                { ok: false, error: userErr?.message || "Unauthorized" },
                401,
              );
          } else {
            requestedBy = userData.user.id;

            // Membership check (server-side)
            const { data: member, error: memErr } = await supaService
              .from("restaurant_members")
              .select("id")
              .eq("restaurant_id", restaurantId)
              .eq("auth_user_id", requestedBy)
              .maybeSingle();

            if (memErr) return json({ ok: false, error: memErr.message }, 403);
            if (!member) return json({ ok: false, error: "Forbidden" }, 403);
          }
        }
      } else {
        // dev: senza token e senza secret: permetti test manuali
        if (isProd) return json({ ok: false, error: "Unauthorized" }, 401);
      }
    }

    // 🔥 chiamata diretta alla Edge Function con restaurantId in querystring
    const edgeUrl = `${supabaseUrl.replace(/\/$/, "")}/functions/v1/ops-audio-worker?restaurantId=${encodeURIComponent(
      restaurantId,
    )}`;

    const payload = {
      ...bodyIn,
      restaurantId,
      restaurant_id: restaurantId,
      requested_by: bodyIn?.requested_by || requestedBy || null,
      source: bodyIn?.source || "admin_ops_panel",
    };

    // ✅ timeout
    const controller = new AbortController();
    const timeoutMs = Number(process.env.OPS_AUDIO_WORKER_TIMEOUT_MS || 25_000);
    const t = setTimeout(() => controller.abort(), Math.max(5_000, timeoutMs));

    let r: Response | null = null;
    let text = "";

    try {
      r = await fetch(edgeUrl, {
        method: "POST",
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
        signal: controller.signal,
      });

      text = await r.text().catch(() => "");
    } catch (e: any) {
      const msg =
        e?.name === "AbortError"
          ? "Worker timeout"
          : e?.message || "Worker fetch failed";
      return json({ ok: false, error: msg }, 504);
    } finally {
      clearTimeout(t);
    }

    let dataOut: any = null;
    try {
      dataOut = text ? JSON.parse(text) : null;
    } catch {
      dataOut = { ok: false, error: "Worker returned non-JSON", raw: text };
    }

    const workerStatus = r?.status ?? 200;

    // ✅ SERIOUS NORMALIZATION:
    // - se il worker torna JSON valido ma status 500, NON far fallire la UI.
    // - rispondi 200 e allega i metadati
    const normalized = {
      ...(dataOut && typeof dataOut === "object"
        ? dataOut
        : { ok: false, raw: dataOut }),
      proxy_ok: true,
      worker_http_status: workerStatus,
      edge_url: undefined as any, // non esporre url interno
    };

    if (workerStatus >= 500) {
      normalized.proxy_warning =
        "Worker returned HTTP>=500 but JSON was received. Treat this as business-level error; job status is updated in DB.";
    }

    // sempre 200 (tranne auth/env/timeout già gestiti sopra)
    return json(normalized, 200);
  } catch (e: any) {
    return json({ ok: false, error: e?.message || "worker proxy error" }, 500);
  }
}

export async function POST(req: Request) {
  return handle(req);
}

export async function GET(req: Request) {
  return handle(req);
}
