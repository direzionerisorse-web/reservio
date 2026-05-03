// app/api/ops/audio/enqueue/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type Kind = "briefing" | "debrief";
type Lang = "auto" | "it" | "en" | "fr" | "es";

type EnqueueBody = {
  restaurantId?: string;
  restaurant_id?: string;
  shiftId?: string;
  shift_id?: string;
  kind?: Kind;
  lang?: Lang | string | null;
  audioObjectPath?: string;
  audio_object_path?: string;
  inputText?: string | null;
  input_text?: string | null;
  secret?: string;
};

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

function getServiceRoleKey(): string {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
}

function getBearerToken(req: Request): string | null {
  const h = req.headers.get("authorization") || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m?.[1]?.trim() || null;
}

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

  if (cookieMap["sb-access-token"]) {
    try {
      return decodeURIComponent(cookieMap["sb-access-token"]);
    } catch {
      return cookieMap["sb-access-token"];
    }
  }

  const authTokenKey = Object.keys(cookieMap).find(
    (k) => k.startsWith("sb-") && k.endsWith("-auth-token"),
  );

  if (authTokenKey) {
    try {
      const decoded = decodeURIComponent(cookieMap[authTokenKey]);
      const arr = JSON.parse(decoded);

      if (Array.isArray(arr) && typeof arr[0] === "string") {
        return arr[0];
      }
    } catch {
      // ignore
    }
  }

  return null;
}

async function readBodyJson(req: Request): Promise<any | null> {
  try {
    const raw = await req.text();
    if (!raw || !raw.trim()) return null;

    const cleaned = raw.replace(/^\uFEFF/, "").trim();
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

function normalizeKind(v: any): Kind | null {
  const s = String(v ?? "")
    .trim()
    .toLowerCase();

  if (s === "briefing" || s === "debrief") return s as Kind;
  return null;
}

function normalizeLang(v: any): Lang | null {
  const s = String(v ?? "")
    .trim()
    .toLowerCase();

  if (!s) return null;

  if (s === "auto" || s === "it" || s === "en" || s === "fr" || s === "es") {
    return s as Lang;
  }

  return null;
}

function getFunctionsBaseFromSupabaseUrl(supabaseUrl: string): string {
  const m = supabaseUrl.match(/^https:\/\/([a-z0-9-]+)\.supabase\.co\/?$/i);
  if (m?.[1]) return `https://${m[1]}.functions.supabase.co`;

  return supabaseUrl.replace(/\/$/, "") + "/functions/v1";
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i;

function isUuid(v: unknown): boolean {
  return UUID_RE.test(String(v ?? "").trim());
}

export async function POST(req: Request) {
  try {
    const supabaseUrl = getSupabaseUrl();
    if (!supabaseUrl) {
      return json({ ok: false, error: "Missing SUPABASE_URL" }, 500);
    }

    const serviceRoleKey = getServiceRoleKey();
    if (!serviceRoleKey) {
      return json(
        { ok: false, error: "Missing SUPABASE_SERVICE_ROLE_KEY (server only)" },
        500,
      );
    }

    const isProd = process.env.NODE_ENV === "production";
    const expectedSecret = (
      process.env.OPS_AUDIO_ENQUEUE_SECRET ||
      process.env.OPS_AUDIO_WORKER_SECRET ||
      ""
    ).trim();

    const url = new URL(req.url);
    const qRestaurantId = (
      url.searchParams.get("restaurantId") ||
      url.searchParams.get("restaurant_id") ||
      ""
    ).trim();
    const qShiftId = (
      url.searchParams.get("shiftId") ||
      url.searchParams.get("shift_id") ||
      ""
    ).trim();
    const qKind = (url.searchParams.get("kind") || "").trim();
    const qLang = (url.searchParams.get("lang") || "").trim();
    const qAudioPath = (
      url.searchParams.get("audioObjectPath") ||
      url.searchParams.get("audio_object_path") ||
      ""
    ).trim();
    const qSecret = (url.searchParams.get("secret") || "").trim();

    const body = ((await readBodyJson(req)) || {}) as EnqueueBody;

    const providedSecret = String(body.secret || qSecret || "").trim();

    const hasValidSecret =
      Boolean(expectedSecret) &&
      Boolean(providedSecret) &&
      providedSecret === expectedSecret;

    if (isProd && expectedSecret && providedSecret && !hasValidSecret) {
      return json({ ok: false, error: "Unauthorized (bad secret)" }, 401);
    }

    const restaurantId = (
      qRestaurantId ||
      body.restaurantId ||
      body.restaurant_id ||
      ""
    ).trim();
    const shiftId = (qShiftId || body.shiftId || body.shift_id || "").trim();
    const kind = normalizeKind(qKind || body.kind);
    const lang = normalizeLang(qLang || body.lang);
    const audioObjectPath = (
      qAudioPath ||
      body.audioObjectPath ||
      body.audio_object_path ||
      ""
    ).trim();
    const inputText = (body.inputText ?? body.input_text ?? null) as
      | string
      | null;

    if (!body || Object.keys(body).length === 0) {
      if (!restaurantId && !shiftId && !kind && !audioObjectPath) {
        return json({ ok: false, error: "Invalid JSON" }, 400);
      }
    }

    const token = getBearerToken(req) || getTokenFromCookies(req);
    const anonKey = getAnonKey();

    const supaService = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: { headers: { "X-Client-Info": "wepax-ops-audio-enqueue" } },
    });

    let requestedBy: string | null = null;
    let resolvedRestaurantId = restaurantId;

    if (!hasValidSecret) {
      if (!token) {
        if (isProd) {
          return json(
            {
              ok: false,
              error: "Unauthorized (missing Authorization Bearer token)",
            },
            401,
          );
        }
      } else {
        if (!anonKey) {
          return json(
            {
              ok: false,
              error: "Missing SUPABASE_ANON_KEY for auth validation",
            },
            500,
          );
        }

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
          return json(
            { ok: false, error: userErr?.message || "Unauthorized" },
            401,
          );
        }

        requestedBy = userData.user.id;

        if (!isUuid(resolvedRestaurantId)) {
          const { data: firstMember, error: firstMemberErr } = await supaService
            .from("restaurant_members")
            .select("restaurant_id")
            .eq("auth_user_id", requestedBy)
            .limit(1)
            .maybeSingle();

          if (firstMemberErr) {
            return json({ ok: false, error: firstMemberErr.message }, 403);
          }

          const fallbackRestaurantId = String(
            firstMember?.restaurant_id || "",
          ).trim();

          if (isUuid(fallbackRestaurantId)) {
            resolvedRestaurantId = fallbackRestaurantId;
          }
        }

        if (!isUuid(resolvedRestaurantId)) {
          return json(
            { ok: false, error: "Invalid restaurantId (uuid required)" },
            400,
          );
        }

        const { data: member, error: memErr } = await supaService
          .from("restaurant_members")
          .select("id")
          .eq("restaurant_id", resolvedRestaurantId)
          .eq("auth_user_id", requestedBy)
          .maybeSingle();

        if (memErr) return json({ ok: false, error: memErr.message }, 403);
        if (!member) return json({ ok: false, error: "Forbidden" }, 403);
      }
    }

    if (!resolvedRestaurantId) {
      return json({ ok: false, error: "Missing restaurantId" }, 400);
    }

    if (!isUuid(resolvedRestaurantId)) {
      return json(
        { ok: false, error: "Invalid restaurantId (uuid required)" },
        400,
      );
    }

    if (!shiftId) {
      return json({ ok: false, error: "Missing shiftId" }, 400);
    }

    if (!isUuid(shiftId)) {
      return json({ ok: false, error: "Invalid shiftId (uuid required)" }, 400);
    }

    if (!kind) {
      return json(
        { ok: false, error: "Missing/invalid kind (briefing|debrief)" },
        400,
      );
    }

    if (!audioObjectPath) {
      return json({ ok: false, error: "Missing audioObjectPath" }, 400);
    }

    const insertPayload: Record<string, any> = {
      restaurant_id: resolvedRestaurantId,
      shift_id: shiftId,
      kind,
      lang: lang === "auto" ? null : lang,
      audio_object_path: audioObjectPath,
      status: "pending",
      target_id: null,
      error_message: null,
      json_result: null,
    };

    if (inputText && inputText.trim()) {
      insertPayload.input_text = inputText.trim();
    }

    if (requestedBy) {
      insertPayload.created_by_auth_user_id = requestedBy;
    }

    const { data: job, error: insErr } = await supaService
      .from("ops_audio_jobs")
      .insert(insertPayload)
      .select("id,status,kind,created_at")
      .single();

    if (insErr) return json({ ok: false, error: insErr.message }, 500);

    const functionsBase = getFunctionsBaseFromSupabaseUrl(supabaseUrl);
    const workerUrl = `${functionsBase.replace(/\/$/, "")}/ops-audio-worker?restaurantId=${encodeURIComponent(
      resolvedRestaurantId,
    )}`;

    let kickOk = false;
    let kickStatus: number | null = null;

    try {
      const r = await fetch(workerUrl, {
        method: "POST",
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          restaurantId: resolvedRestaurantId,
          restaurant_id: resolvedRestaurantId,
          shiftId,
          shift_id: shiftId,
          kind,
        }),
        cache: "no-store",
      });

      kickStatus = r.status;
      kickOk = r.ok;
    } catch {
      kickOk = false;
      kickStatus = null;
    }

    return json({
      ok: true,
      job,
      kicked: kickOk,
      kickStatus,
    });
  } catch (e: any) {
    return json({ ok: false, error: e?.message || "enqueue error" }, 500);
  }
}