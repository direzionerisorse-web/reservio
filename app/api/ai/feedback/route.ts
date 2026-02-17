// app/api/ai/feedback/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type Body = {
  channel?: "director" | "assistant";
  context_key: string;
  message?: string;
  rating: -1 | 0 | 1;
  meta?: Record<string, any>;
};

function getTenantId(req: Request) {
  const t = req.headers.get("x-tenant-id")?.trim();
  return t || null;
}

function makeSupabase() {
  const url = process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE ||
    "";
  if (!url || !key) throw new Error("CONFIG");
  return createClient(url, key, {
    auth: { persistSession: false },
    global: { headers: { "X-Client-Info": "wepax-ai-feedback" } },
  });
}

function ok(data: any) {
  return NextResponse.json(data, { status: 200 });
}

export async function POST(req: Request) {
  const tenantId = getTenantId(req);
  if (!tenantId) return ok({ ok: false, message: "Tenant non disponibile." });

  let body: Body | null;
  try {
    body = (await req.json()) as Body;
  } catch {
    return ok({ ok: false, message: "Payload non valido." });
  }

  const context_key = (body?.context_key || "").trim();
  const rating = body?.rating;

  if (!context_key || (rating !== -1 && rating !== 0 && rating !== 1)) {
    return ok({ ok: false, message: "Dati incompleti." });
  }

  const channel = body?.channel === "assistant" ? "assistant" : "director";
  const message = (body?.message || "").toString().slice(0, 4000);
  const meta = body?.meta && typeof body.meta === "object" ? body.meta : {};

  try {
    const supabase = makeSupabase();

    const { error } = await supabase.from("ops_ai_feedback").insert({
      restaurant_id: tenantId,
      channel,
      context_key,
      message,
      rating,
      meta,
    });

    if (error) return ok({ ok: false, message: "Feedback non salvato." });

    return ok({ ok: true });
  } catch {
    return ok({ ok: false, message: "Feedback non disponibile ora." });
  }
}
