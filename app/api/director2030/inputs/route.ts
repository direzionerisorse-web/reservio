// app/api/director2030/inputs/ops-audio/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type Kind = "briefing" | "debrief";

function json(data: any, status = 200) {
  const res = NextResponse.json(data, { status });
  res.headers.set("Cache-Control", "no-store, max-age=0");
  return res;
}

function mustEnv(name: string) {
  const v = (process.env as any)[name] as string | undefined;
  if (!v || !String(v).trim()) throw new Error(`Missing env: ${name}`);
  return String(v).trim();
}

function safeStr(v: unknown) {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function getLatestDone(
  sb: any,
  restaurantId: string,
  shiftId: string,
  kind: Kind,
) {
  const { data, error } = await sb
    .from("ops_audio_jobs")
    .select(
      "id,kind,status,lang,created_at,transcript,json_result,error_message,audio_object_path,target_id",
    )
    .eq("restaurant_id", restaurantId)
    .eq("shift_id", shiftId)
    .eq("kind", kind)
    .eq("status", "done")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ?? null;
}

export async function GET(req: Request) {
  try {
    const supabaseUrl = mustEnv("SUPABASE_URL");
    const serviceKey = mustEnv("SUPABASE_SERVICE_ROLE_KEY");
    const sb = createClient(supabaseUrl, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: { headers: { "X-Client-Info": "wepax-director-ops-audio" } },
    });

    const url = new URL(req.url);
    const qShiftId = safeStr(
      url.searchParams.get("shiftId") || url.searchParams.get("shift_id"),
    ).trim();

    const tenantId = safeStr(
      req.headers.get("x-tenant-id") ||
        req.headers.get("x-restaurant-id") ||
        "",
    ).trim();

    if (!tenantId) return json({ ok: false, error: "missing tenant" }, 400);
    if (!UUID_RE.test(tenantId))
      return json({ ok: false, error: "invalid tenant uuid" }, 400);

    // In questo MVP leggiamo per shiftId (che è il legame già usato da OpsAudioEnterprisePanel)
    if (!qShiftId) {
      return json(
        {
          ok: false,
          error: "missing shiftId",
          hint: "Passa shiftId (uuid) per leggere briefing/debrief del servizio.",
        },
        400,
      );
    }
    if (!UUID_RE.test(qShiftId))
      return json({ ok: false, error: "invalid shiftId uuid" }, 400);

    const [briefing, debrief] = await Promise.all([
      getLatestDone(sb, tenantId, qShiftId, "briefing"),
      getLatestDone(sb, tenantId, qShiftId, "debrief"),
    ]);

    const out = {
      ok: true,
      restaurant_id: tenantId,
      shift_id: qShiftId,
      briefing: briefing
        ? {
            id: briefing.id,
            created_at: briefing.created_at,
            lang: briefing.lang,
            json_result: briefing.json_result,
          }
        : null,
      debrief: debrief
        ? {
            id: debrief.id,
            created_at: debrief.created_at,
            lang: debrief.lang,
            json_result: debrief.json_result,
          }
        : null,
      freshness: {
        has_briefing: !!briefing,
        has_debrief: !!debrief,
        latest_at:
          safeStr((briefing?.created_at || debrief?.created_at) ?? null) ||
          null,
      },
      version: "director_ops_audio_v1",
    };

    return json(out, 200);
  } catch (e: any) {
    return json({ ok: false, error: e?.message || "error" }, 500);
  }
}
