// app/api/director/cards/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

const ALLOWED_STATUSES = new Set(["open", "ack", "done", "dismissed"]);
const DEFAULT_STATUSES = ["open", "ack"] as const;

function asString(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

async function getCookieStore() {
  return await cookies();
}

async function pickRestaurantId(req: Request): Promise<string> {
  const url = new URL(req.url);

  const qp = asString(url.searchParams.get("restaurant_id"));
  if (qp) return qp;

  const hdr = asString(req.headers.get("x-restaurant-id"));
  if (hdr) return hdr;

  const ck = await getCookieStore();
  const active = ck.get("active-restaurant-id")?.value || "";
  if (active) return active;
  const c1 = ck.get("restaurant_id")?.value || "";
  if (c1) return c1;
  const c2 = ck.get("wepax_restaurant_id")?.value || "";
  if (c2) return c2;

  return "";
}

function extractBearerToken(req: Request): string {
  const value = req.headers.get("authorization") || "";
  const match = value.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || "";
}

function createSupabaseServer(req: Request) {
  const cookieStorePromise = cookies();
  const bearerToken = extractBearerToken(req);

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: bearerToken
        ? { headers: { Authorization: `Bearer ${bearerToken}` } }
        : undefined,
      cookies: {
        get: async (name: string) => {
          if (bearerToken) return undefined;
          const ck = await cookieStorePromise;
          return ck.get(name)?.value;
        },
        set: async (name: string, value: string, options: any) => {
          const ck = await cookieStorePromise;
          ck.set({ name, value, ...options });
        },
        remove: async (name: string, options: any) => {
          const ck = await cookieStorePromise;
          ck.set({ name, value: "", ...options, maxAge: 0 });
        },
      },
    }
  );
}

async function assertMembershipOrThrow(supabase: any, restaurantId: string, authUserId: string) {
  const { data, error } = await supabase
    .from("restaurant_members")
    .select("id, auth_user_id, user_id")
    .eq("restaurant_id", restaurantId)
    .or(`auth_user_id.eq.${authUserId},user_id.eq.${authUserId}`)
    .limit(1);

  if (error) throw new Error(`membership_query_failed:${String((error as any)?.code || "")}`);
  if (!data || data.length === 0) throw new Error("not_a_member");
}

async function countCardsByStatus(supabase: any, restaurantId: string, statuses: string[]) {
  const { count, error } = await supabase
    .from("ops_director_cards")
    .select("id", { count: "exact", head: true })
    .eq("restaurant_id", restaurantId)
    .in("status", statuses);

  if (error) throw error;
  return Number(count || 0);
}

async function tryCountUrgentByPriority(supabase: any, restaurantId: string, statuses: string[]) {
  // Schema STEP A: priority int 0..100 (nessuna severity)
  // “Urgente” = priority >= 80
  try {
    const { count, error } = await supabase
      .from("ops_director_cards")
      .select("id", { count: "exact", head: true })
      .eq("restaurant_id", restaurantId)
      .in("status", statuses)
      .gte("priority", 80);

    if (error) throw error;
    return Number(count || 0);
  } catch {
    // fail-closed: se per qualche motivo non esiste priority, non blocchiamo la UI
    return 0;
  }
}

function isUndefinedColumnError(e: any): boolean {
  const code = String(e?.code || "");
  const msg = String(e?.message || "");
  return code === "42703" || msg.includes("42703") || msg.toLowerCase().includes("undefined_column");
}

export async function GET(req: Request) {
  try {
    const bearerToken = extractBearerToken(req);
    const supabase = createSupabaseServer(req);

    const {
      data: { user },
      error: userErr,
    } = bearerToken
      ? await supabase.auth.getUser(bearerToken)
      : await supabase.auth.getUser();

    if (userErr || !user?.id) {
      return NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 });
    }

    const restaurantId = await pickRestaurantId(req);
    if (!restaurantId) {
      return NextResponse.json({ ok: false, error: "MISSING_RESTAURANT_ID" }, { status: 400 });
    }

    await assertMembershipOrThrow(supabase, restaurantId, user.id);

    const url = new URL(req.url);

    const statusesRaw = asString(url.searchParams.get("statuses"));
    const statuses = (statusesRaw ? statusesRaw.split(",") : [...DEFAULT_STATUSES])
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => s.toLowerCase())
      .filter((s) => ALLOWED_STATUSES.has(s));

    if (statuses.length === 0) {
      return NextResponse.json({ ok: false, error: "INVALID_STATUSES" }, { status: 400 });
    }

    // ✅ Modalità leggera per badge Sidebar
    const wantsSummary =
      asString(url.searchParams.get("summary")) === "1" ||
      asString(url.searchParams.get("summary")) === "true" ||
      asString(url.searchParams.get("mode")) === "summary" ||
      asString(url.searchParams.get("mode")) === "badge";

    if (wantsSummary) {
      // “Nuovo” = open
      const newCount = await countCardsByStatus(supabase, restaurantId, ["open"]);

      // “Urgente” = priority >= 80 (su status selezionati)
      const urgentCount = await tryCountUrgentByPriority(supabase, restaurantId, statuses);

      const daVedere = clampInt(newCount + urgentCount, 0, 1_000_000);

      return NextResponse.json({
        ok: true,
        restaurant_id: restaurantId,
        labels: {
          new: "Nuovo",
          urgent: "Urgente",
          total: "Da vedere",
        },
        counts: {
          new: newCount,
          urgent: urgentCount,
          total: daVedere,
        },
      });
    }

    const limit = clampInt(Number(url.searchParams.get("limit") || 50), 1, 200);
    const offset = clampInt(Number(url.searchParams.get("offset") || 0), 0, 50_000);

    // ✅ Prima proviamo SELECT ricco (UI più utile)
    // Se l'ambiente è più vecchio e manca una colonna -> fallback al select minimale (fail-closed).
    const richSelect =
      "id, restaurant_id, status, priority, category, area_id, related_date, title, summary, reason, dedup_key, valid_from, valid_to, created_at, updated_at, evidence_json, cta_json, tags, payload_json";

    let data: any[] | null = null;

    try {
      const r = await supabase
        .from("ops_director_cards")
        .select(richSelect)
        .eq("restaurant_id", restaurantId)
        .in("status", statuses)
        .order("updated_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (r.error) throw r.error;
      data = r.data || [];
    } catch (e: any) {
      if (!isUndefinedColumnError(e)) {
        return NextResponse.json(
          { ok: false, error: "DB_READ_FAILED", code: String(e?.code || "") },
          { status: 500 }
        );
      }

      // fallback minimale (robusto)
      const r2 = await supabase
        .from("ops_director_cards")
        .select("id, restaurant_id, status, created_at, updated_at")
        .eq("restaurant_id", restaurantId)
        .in("status", statuses)
        .order("updated_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (r2.error) {
        return NextResponse.json(
          { ok: false, error: "DB_READ_FAILED", code: String((r2.error as any)?.code || "") },
          { status: 500 }
        );
      }
      data = r2.data || [];
    }

    return NextResponse.json({
      ok: true,
      restaurant_id: restaurantId,
      statuses,
      limit,
      offset,
      items: data || [],
    });
  } catch (e: any) {
    const msg = String(e?.message || "");
    if (msg === "not_a_member") {
      return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
    }
    return NextResponse.json({ ok: false, error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
