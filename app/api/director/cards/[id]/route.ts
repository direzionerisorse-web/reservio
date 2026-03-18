// app/api/director/cards/[id]/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

const ALLOWED_STATUSES = new Set([
  "open",
  "ack",
  "done",
  "dismissed",
  // legacy / compat
  "todo",
  "pending",
  "closed",
  "archived",
]);

function asString(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function isUuid(v: string): boolean {
  // UUID v1-v5
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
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

type PatchBody = {
  status?: unknown;
};

type RouteCtx = { params: Promise<{ id?: string }> };

const CARD_SELECT = [
  "id",
  "restaurant_id",
  "title",
  "summary",
  "reason",
  "status",
  "priority",
  "category",
  "area_id",
  "related_date",
  "dedup_key",
  "valid_from",
  "valid_to",
  "created_at",
  "updated_at",
  "evidence_json",
  "cta_json",
  "tags",
  "payload_json",
].join(", ");

export async function GET(req: Request, ctx: RouteCtx) {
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

    const params = await ctx.params;
    const cardId = asString(params?.id).trim();

    if (!cardId) {
      return NextResponse.json({ ok: false, error: "MISSING_CARD_ID" }, { status: 400 });
    }

    if (!isUuid(cardId)) {
      return NextResponse.json({ ok: false, error: "INVALID_CARD_ID" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("ops_director_cards")
      .select(CARD_SELECT)
      .eq("restaurant_id", restaurantId)
      .eq("id", cardId)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { ok: false, error: "DB_READ_FAILED", code: String((error as any)?.code || "") },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, data });
  } catch (e: any) {
    const msg = String(e?.message || "");
    if (msg === "not_a_member") {
      return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
    }
    return NextResponse.json({ ok: false, error: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function PATCH(req: Request, ctx: RouteCtx) {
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

    const params = await ctx.params;
    const cardId = asString(params?.id).trim();

    if (!cardId) {
      return NextResponse.json({ ok: false, error: "MISSING_CARD_ID" }, { status: 400 });
    }

    if (!isUuid(cardId)) {
      return NextResponse.json({ ok: false, error: "INVALID_CARD_ID" }, { status: 400 });
    }

    let body: PatchBody = {};
    try {
      body = (await req.json()) as PatchBody;
    } catch {
      return NextResponse.json({ ok: false, error: "INVALID_JSON" }, { status: 400 });
    }

    const nextStatus = asString(body.status).trim();
    if (!nextStatus || !ALLOWED_STATUSES.has(nextStatus)) {
      return NextResponse.json({ ok: false, error: "INVALID_STATUS" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("ops_director_cards")
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq("restaurant_id", restaurantId)
      .eq("id", cardId)
      .select("id, restaurant_id, status, updated_at")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { ok: false, error: "DB_UPDATE_FAILED", code: String((error as any)?.code || "") },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, card: data });
  } catch (e: any) {
    const msg = String(e?.message || "");
    if (msg === "not_a_member") {
      return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
    }
    return NextResponse.json({ ok: false, error: "INTERNAL_ERROR" }, { status: 500 });
  }
}