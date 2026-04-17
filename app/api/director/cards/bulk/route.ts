import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

const ALLOWED_STATUSES = new Set(["dismissed"]);
const ALLOWED_FAMILIES = new Set(["shift_open_briefing", "event_inquiry_confirmed"]);

type BulkBody = {
  family?: unknown;
  status?: unknown;
};

function asString(v: unknown): string {
  return typeof v === "string" ? v : "";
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
  const c1 = ck.get("restaurant_id")?.value || "";
  if (c1) return c1;
  const c2 = ck.get("wepax_restaurant_id")?.value || "";
  if (c2) return c2;

  return "";
}

function createSupabaseServer() {
  const cookieStorePromise = cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: async (name: string) => {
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

function applyFamilyScope(query: any, family: string) {
  if (family === "shift_open_briefing") {
    return query.like("dedup_key", "card:shift:open-briefing:%");
  }
  if (family === "event_inquiry_confirmed") {
    return query.like("dedup_key", "card:inquiry:confirmed:%");
  }
  return null;
}

export async function PATCH(req: Request) {
  try {
    const supabase = createSupabaseServer();

    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();

    if (userErr || !user?.id) {
      return NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 });
    }

    const restaurantId = await pickRestaurantId(req);
    if (!restaurantId) {
      return NextResponse.json({ ok: false, error: "MISSING_RESTAURANT_ID" }, { status: 400 });
    }

    await assertMembershipOrThrow(supabase, restaurantId, user.id);

    let body: BulkBody = {};
    try {
      body = (await req.json()) as BulkBody;
    } catch {
      return NextResponse.json({ ok: false, error: "INVALID_JSON" }, { status: 400 });
    }

    const family = asString(body.family).trim();
    const status = asString(body.status).trim();

    if (!family || !ALLOWED_FAMILIES.has(family)) {
      return NextResponse.json({ ok: false, error: "INVALID_FAMILY" }, { status: 400 });
    }

    if (!status || !ALLOWED_STATUSES.has(status)) {
      return NextResponse.json({ ok: false, error: "INVALID_STATUS" }, { status: 400 });
    }

    const now = new Date().toISOString();

    const scopedQuery = applyFamilyScope(
      supabase
        .from("ops_director_cards")
        .update({ status, updated_at: now })
        .eq("restaurant_id", restaurantId)
        .in("status", ["open", "ack"])
        .select("id"),
      family,
    );

    if (!scopedQuery) {
      return NextResponse.json({ ok: false, error: "UNSUPPORTED_FAMILY" }, { status: 400 });
    }

    const { data, error } = await scopedQuery;

    if (error) {
      return NextResponse.json(
        { ok: false, error: "DB_UPDATE_FAILED", code: String((error as any)?.code || "") },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      restaurant_id: restaurantId,
      family,
      status,
      updated: Number(data?.length || 0),
    });
  } catch (e: any) {
    const msg = String(e?.message || "");
    if (msg === "not_a_member") {
      return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
    }
    return NextResponse.json({ ok: false, error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
