// app/api/director/cards/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

const ALLOWED_STATUSES = new Set(["open", "todo", "pending", "done", "closed", "archived"]);
const DEFAULT_STATUSES = ["open", "todo", "pending"] as const;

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

async function countCardsByStatus(supabase: any, restaurantId: string, statuses: string[]) {
  const { count, error } = await supabase
    .from("ops_director_cards")
    .select("id", { count: "exact", head: true })
    .eq("restaurant_id", restaurantId)
    .in("status", statuses);

  if (error) throw error;
  return Number(count || 0);
}

async function tryCountUrgent(supabase: any, restaurantId: string, statuses: string[]) {
  // Fail-closed: se la colonna non esiste (42703) o non è filtrabile, ritorniamo 0 senza rompere la sidebar.
  // Tentativi: severity = "urgent" oppure priority = "urgent"
  const attempts: Array<["severity" | "priority", string]> = [
    ["severity", "urgent"],
    ["priority", "urgent"],
  ];

  for (const [col, value] of attempts) {
    try {
      const { count, error } = await supabase
        .from("ops_director_cards")
        .select("id", { count: "exact", head: true })
        .eq("restaurant_id", restaurantId)
        .in("status", statuses)
        .eq(col, value);

      if (error) throw error;
      return Number(count || 0);
    } catch (e: any) {
      const code = String(e?.code || e?.details?.code || "");
      const msg = String(e?.message || "");
      // 42703 = undefined_column (Postgres)
      if (code === "42703" || msg.includes("42703") || msg.toLowerCase().includes("undefined_column")) {
        continue;
      }
      // altri errori: non blocchiamo la UI
      continue;
    }
  }

  return 0;
}

export async function GET(req: Request) {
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

    const url = new URL(req.url);

    const statusesRaw = asString(url.searchParams.get("statuses"));
    const statuses = (statusesRaw ? statusesRaw.split(",") : [...DEFAULT_STATUSES])
      .map((s) => s.trim())
      .filter(Boolean)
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
      // “Nuovo” = open (fisso)
      const newCount = await countCardsByStatus(supabase, restaurantId, ["open"]);

      // “Urgente” = tentiamo severity/priority=urgent; se schema non ce l’ha, 0 e via
      const urgentCount = await tryCountUrgent(supabase, restaurantId, statuses);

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

    // ✅ SELECT MINIMALE: evita 42703 se la tabella non ha title/summary/payload ecc.
    const { data, error } = await supabase
      .from("ops_director_cards")
      .select("id, restaurant_id, status, created_at, updated_at")
      .eq("restaurant_id", restaurantId)
      .in("status", statuses)
      .order("updated_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      return NextResponse.json(
        { ok: false, error: "DB_READ_FAILED", code: String((error as any)?.code || "") },
        { status: 500 }
      );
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