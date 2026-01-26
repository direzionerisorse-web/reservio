import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const SUPABASE_SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

function parseCookieHeader(cookieHeader: string | null) {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  const parts = cookieHeader.split(";");
  for (const p of parts) {
    const idx = p.indexOf("=");
    if (idx === -1) continue;
    const k = p.slice(0, idx).trim();
    const v = p.slice(idx + 1).trim();
    if (!k) continue;
    out[k] = v;
  }
  return out;
}

function getToken(req: Request) {
  const h = req.headers.get("authorization") || req.headers.get("Authorization") || "";
  let token = h.toLowerCase().startsWith("bearer ") ? h.slice(7).trim() : "";

  // fallback cookie: auth-token=<JWT>
  if (!token) {
    const cookies = parseCookieHeader(req.headers.get("cookie"));
    const raw = cookies["auth-token"];
    if (raw) token = decodeURIComponent(raw);
  }

  return token;
}

function safeInt(v: any, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function normKey(s: any) {
  return String(s || "").trim().toLowerCase();
}

async function verifyUserAndTenant(token: string, restaurantId: string) {
  const supaAuth = createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: false } });
  const { data: u, error: ue } = await supaAuth.auth.getUser(token);
  if (ue || !u?.user) return { ok: false, status: 401 as const, error: "Unauthorized" as const };

  const user = u.user;

  // Check 1: metadata nel JWT
  const metaRid =
    (user.user_metadata as any)?.restaurant_id ||
    (user.app_metadata as any)?.restaurant_id ||
    null;

  if (metaRid && String(metaRid) === String(restaurantId)) {
    return { ok: true, userId: user.id };
  }

  const adminKey = SUPABASE_SERVICE || SUPABASE_ANON;

  // Se manca la SERVICE_ROLE_KEY: usiamo JWT utente per passare RLS
  const admin = createClient(SUPABASE_URL, adminKey, {
    global: !SUPABASE_SERVICE ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
    auth: { persistSession: false },
  });

  const tryTable = async (fn: () => any) => {
    try {
      return await fn();
    } catch {
      return { data: null, error: null };
    }
  };

  // Check 2: profiles.restaurant_id
  const p = await tryTable(() =>
    admin.from("profiles").select("restaurant_id").eq("id", user.id).maybeSingle()
  );
  if (p?.data?.restaurant_id && String(p.data.restaurant_id) === String(restaurantId)) {
    return { ok: true, userId: user.id };
  }

  // helper membership: auth_user_id OR user_id
  const memberCheck = async (table: string) =>
    tryTable(() =>
      admin
        .from(table)
        .select("id")
        .eq("restaurant_id", restaurantId)
        .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
        .maybeSingle()
    );

  // Check 3-5: varie tabelle membership (se esistono)
  for (const t of ["restaurant_staff", "user_restaurants", "restaurant_members"]) {
    const r = await memberCheck(t);
    if (r?.data?.id) return { ok: true, userId: user.id };
  }

  // Check 6: restaurants owner_email / owner_id
  const s3 = await tryTable(() =>
    admin.from("restaurants").select("id,owner_email,owner_id").eq("id", restaurantId).maybeSingle()
  );
  if (s3?.data?.id) {
    const okByEmail = s3.data.owner_email && user.email && s3.data.owner_email === user.email;
    const okById = s3.data.owner_id && s3.data.owner_id === user.id;
    if (okByEmail || okById) return { ok: true, userId: user.id };
  }

  return {
    ok: false,
    status: 403 as const,
    error: "Forbidden: no membership for this restaurant" as const,
  };
}

async function fetchAreas(db: any, restaurantId: string) {
  const trySelect = async (table: string) => {
    try {
      const q = db.from(table).select("*").eq("restaurant_id", restaurantId);
      const { data, error } = await q;
      if (error) return null;
      return data || [];
    } catch {
      return null;
    }
  };

  const rows = (await trySelect("areas")) ?? (await trySelect("restaurant_areas")) ?? [];
  return rows;
}

async function fetchTables(db: any, restaurantId: string) {
  const trySelect = async (table: string) => {
    try {
      const { data, error } = await db.from(table).select("*").eq("restaurant_id", restaurantId);
      if (error) return null;
      return data || [];
    } catch {
      return null;
    }
  };

  // Cockpit quasi certamente usa table_occupancy, ma proviamo fallback
  return (
    (await trySelect("table_occupancy")) ??
    (await trySelect("restaurant_tables")) ??
    (await trySelect("tables")) ??
    []
  );
}

function normalizeTableRow(t: any) {
  return {
    id: t?.id,
    table_number: t?.table_number ?? t?.tableNo ?? t?.number ?? null,
    table_label: String(t?.table_label ?? t?.label ?? t?.name ?? "").trim(),
    capacity: safeInt(t?.capacity ?? t?.seats ?? t?.pax_max, 4),
    area_id: t?.area_id ?? t?.restaurant_area_id ?? t?.areaId ?? null,

    // extra: non danno fastidio se presenti
    status: t?.status ?? null,
    x: t?.x ?? null,
    y: t?.y ?? null,
    w: t?.w ?? null,
    h: t?.h ?? null,
    rotation: t?.rotation ?? null,
    shape: t?.shape ?? null,
  };
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const restaurantId = url.searchParams.get("restaurant_id") || url.searchParams.get("restaurantId") || "";

    if (!restaurantId) {
      return NextResponse.json({ ok: false, error: "Missing restaurant_id" }, { status: 400 });
    }

    const token = getToken(req);
    if (!token) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const access = await verifyUserAndTenant(token, restaurantId);
    if (!access.ok) {
      return NextResponse.json({ ok: false, error: access.error }, { status: (access as any).status || 403 });
    }

    const key = SUPABASE_SERVICE || SUPABASE_ANON;
    const db = createClient(SUPABASE_URL, key, {
      global: !SUPABASE_SERVICE ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
      auth: { persistSession: false },
    });

    const areas = await fetchAreas(db, restaurantId);
    const rawTables = await fetchTables(db, restaurantId);

    // indicizza tavoli per area_id e per nome area (fallback)
    const byAreaId = new Map<string, any[]>();
    const byAreaName = new Map<string, any[]>();

    for (const t of rawTables || []) {
      const aid = t?.area_id ?? t?.restaurant_area_id ?? t?.areaId ?? null;
      if (aid) {
        const k = String(aid);
        const list = byAreaId.get(k) || [];
        list.push(t);
        byAreaId.set(k, list);
        continue;
      }

      const an = t?.area ?? t?.area_name ?? t?.areaName ?? null;
      if (an) {
        const k = normKey(an);
        const list = byAreaName.get(k) || [];
        list.push(t);
        byAreaName.set(k, list);
      }
    }

    const areasWithTables = (areas || []).map((a: any) => {
      const list = byAreaId.get(String(a?.id)) || byAreaName.get(normKey(a?.name)) || [];
      const tables = (list || []).map(normalizeTableRow);

      const max_tables = Number.isFinite(Number(a?.max_tables)) ? a.max_tables : tables.length;
      const max_capacity = tables.reduce((s: number, tt: any) => s + safeInt(tt?.capacity, 0), 0);

      return {
        ...a,
        max_tables,
        max_capacity,
        tables,
      };
    });

    return NextResponse.json({ ok: true, areas: areasWithTables }, { headers: { "cache-control": "no-store" } });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message || "Server error" }, { status: 500 });
  }
}
