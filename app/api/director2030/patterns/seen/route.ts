// app/api/director2030/patterns/seen/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type Body = {
  pattern_key: string;          // es: "high_pax_low_checkin"
  summary?: string;             // frase breve
  recommendations?: string[];   // max 3
  meta?: Record<string, any>;
};

function getTenantId(req: Request) {
  const t = req.headers.get("x-tenant-id")?.trim();
  return t || null;
}

function makeSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE || "";
  if (!url || !key) throw new Error("CONFIG");
  return createClient(url, key, {
    auth: { persistSession: false },
    global: { headers: { "X-Client-Info": "wepax-director2030-patterns" } },
  });
}

function ok(data: any) {
  return NextResponse.json(data, { status: 200 });
}

function clamp3(xs: unknown) {
  const arr = Array.isArray(xs) ? xs : [];
  return arr
    .map((x) => (typeof x === "string" ? x.trim() : ""))
    .filter(Boolean)
    .slice(0, 3);
}

export async function POST(req: Request) {
  const tenantId = getTenantId(req);
  if (!tenantId) return ok({ ok: false, message: "Tenant non disponibile." });

  let body: Body | null = null;
  try {
    body = (await req.json()) as Body;
  } catch {
    return ok({ ok: false, message: "Payload non valido." });
  }

  const pattern_key = (body?.pattern_key || "").trim().slice(0, 120);
  if (!pattern_key) return ok({ ok: false, message: "Pattern non valido." });

  const summary = (body?.summary || "").toString().trim().slice(0, 280);
  const recommendations = clamp3(body?.recommendations);
  const meta = body?.meta && typeof body.meta === "object" ? body.meta : {};

  try {
    const supabase = makeSupabase();

    // Upsert by (restaurant_id, pattern_key)
    const { data, error } = await supabase
      .from("ops_director_patterns")
      .upsert(
        {
          restaurant_id: tenantId,
          pattern_key,
          summary: summary || undefined,
          last_seen_at: new Date().toISOString(),
          last_recommendations: recommendations,
          meta,
        },
        { onConflict: "restaurant_id,pattern_key" }
      )
      .select("id,count_seen")
      .maybeSingle();

    if (error) return ok({ ok: false, message: "Pattern non aggiornato." });

    // Increment count_seen in modo robusto
    // (non usiamo RPC qui per restare patch-minimal)
    const cur = Number((data as any)?.count_seen ?? 0) || 0;
    const next = Math.max(1, cur + 1);

    await supabase
      .from("ops_director_patterns")
      .update({ count_seen: next, last_seen_at: new Date().toISOString() })
      .eq("restaurant_id", tenantId)
      .eq("pattern_key", pattern_key);

    return ok({ ok: true, count_seen: next });
  } catch {
    return ok({ ok: false, message: "Pattern non disponibile ora." });
  }
}
