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
  const h =
    req.headers.get("authorization") || req.headers.get("Authorization") || "";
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
  return String(s || "")
    .trim()
    .toLowerCase();
}

function safeBool(v: any, fallback = true) {
  if (v === true || v === false) return v;
  if (v === 1 || v === 0) return Boolean(v);
  const s = String(v ?? "")
    .trim()
    .toLowerCase();
  if (!s) return fallback;
  if (["true", "t", "yes", "y", "on"].includes(s)) return true;
  if (["false", "f", "no", "n", "off"].includes(s)) return false;
  return fallback;
}

function normalizeNullablePositiveInt(v: any): number | null {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  const int = Math.trunc(n);
  return int > 0 ? int : null;
}

async function verifyUserAndTenant(token: string, restaurantId: string) {
  const supaAuth = createClient(SUPABASE_URL, SUPABASE_ANON, {
    auth: { persistSession: false },
  });
  const { data: u, error: ue } = await supaAuth.auth.getUser(token);
  if (ue || !u?.user)
    return { ok: false, status: 401 as const, error: "Unauthorized" as const };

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
    global: !SUPABASE_SERVICE
      ? { headers: { Authorization: `Bearer ${token}` } }
      : undefined,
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
    admin
      .from("profiles")
      .select("restaurant_id")
      .eq("id", user.id)
      .maybeSingle(),
  );
  if (
    p?.data?.restaurant_id &&
    String(p.data.restaurant_id) === String(restaurantId)
  ) {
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
        .maybeSingle(),
    );

  // Check 3-5: varie tabelle membership (se esistono)
  for (const t of [
    "restaurant_staff",
    "user_restaurants",
    "restaurant_members",
  ]) {
    const r = await memberCheck(t);
    if (r?.data?.id) return { ok: true, userId: user.id };
  }

  // Check 6: restaurants owner_email / owner_id
  const s3 = await tryTable(() =>
    admin
      .from("restaurants")
      .select("id,owner_email,owner_id")
      .eq("id", restaurantId)
      .maybeSingle(),
  );
  if (s3?.data?.id) {
    const okByEmail =
      s3.data.owner_email && user.email && s3.data.owner_email === user.email;
    const okById = s3.data.owner_id && s3.data.owner_id === user.id;
    if (okByEmail || okById) return { ok: true, userId: user.id };
  }

  return {
    ok: false,
    status: 403 as const,
    error: "Forbidden: no membership for this restaurant" as const,
  };
}

async function detectFirstWorkingTable(
  db: any,
  candidates: string[],
  restaurantId: string,
) {
  for (const table of candidates) {
    try {
      const { error } = await db
        .from(table)
        .select("id")
        .eq("restaurant_id", restaurantId)
        .limit(1);
      if (!error) return table;
    } catch {
      // ignore
    }
  }
  return null;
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

  const rows =
    (await trySelect("areas")) ?? (await trySelect("restaurant_areas")) ?? [];
  return rows;
}

async function fetchTables(db: any, restaurantId: string) {
  const trySelect = async (table: string) => {
    try {
      const { data, error } = await db
        .from(table)
        .select("*")
        .eq("restaurant_id", restaurantId);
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

function normalizeAreaPublicVisible(a: any): boolean {
  // Compat: public_visible (db), publicVisible (client)
  if (a && (a.public_visible === true || a.public_visible === false))
    return Boolean(a.public_visible);
  if (a && (a.publicVisible === true || a.publicVisible === false))
    return Boolean(a.publicVisible);
  return true;
}

function normalizeAreaEventVisible(a: any): boolean {
  if (a && (a.event_visible === true || a.event_visible === false))
    return Boolean(a.event_visible);
  if (a && (a.eventVisible === true || a.eventVisible === false))
    return Boolean(a.eventVisible);
  return false;
}

async function buildAreasWithTables(db: any, restaurantId: string) {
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
    const list =
      byAreaId.get(String(a?.id)) || byAreaName.get(normKey(a?.name)) || [];
    const tables = (list || []).map(normalizeTableRow);

    const derivedMaxTables = tables.length;
    const derivedCapacity = tables.reduce(
      (s: number, tt: any) => s + safeInt(tt?.capacity, 0),
      0,
    );

    const storedMaxTables = normalizeNullablePositiveInt(a?.max_tables);
    const storedMaxCapacity = normalizeNullablePositiveInt(a?.max_capacity);

    return {
  ...a,
  public_visible: normalizeAreaPublicVisible(a),
  event_visible: normalizeAreaEventVisible(a),
      // max_tables può continuare a usare fallback dai tavoli se manca
      max_tables: storedMaxTables ?? derivedMaxTables,

      // max_capacity operativa: fa fede il valore area salvato
      // fallback ai tavoli solo se non esiste max_capacity reale
      max_capacity: storedMaxCapacity ?? derivedCapacity,

      // utile per debug / confronto futuro, senza rompere nulla
      derived_capacity_from_tables: derivedCapacity,

      tables,
    };
  });

  return areasWithTables;
}

async function getDbClient(token: string) {
  const key = SUPABASE_SERVICE || SUPABASE_ANON;
  return createClient(SUPABASE_URL, key, {
    global: !SUPABASE_SERVICE
      ? { headers: { Authorization: `Bearer ${token}` } }
      : undefined,
    auth: { persistSession: false },
  });
}

async function writeAreaRow(
  db: any,
  restaurantId: string,
  mode: "insert" | "update",
  payload: any,
) {
  // area table candidates
  const table = await detectFirstWorkingTable(
    db,
    ["areas", "restaurant_areas"],
    restaurantId,
  );
  if (!table)
    throw new Error("No areas table found (areas / restaurant_areas).");

  if (mode === "insert") {
    const { data, error } = await db
      .from(table)
      .insert(payload)
      .select("*")
      .maybeSingle();
    if (error) throw error;
    return { table, row: data };
  }

  const { id, ...rest } = payload || {};
  if (!id) throw new Error("Missing area id");
  const { data, error } = await db
    .from(table)
    .update(rest)
    .eq("id", id)
    .eq("restaurant_id", restaurantId)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  return { table, row: data };
}

async function writeTablesForArea(
  db: any,
  restaurantId: string,
  areaId: string,
  tables: any[],
) {
  if (!areaId) return;

  // tables table candidates (prefer table_occupancy)
  const tableName =
    (await detectFirstWorkingTable(
      db,
      ["table_occupancy", "restaurant_tables", "tables"],
      restaurantId,
    )) || null;

  if (!tableName) {
    // Non bloccare: area salva comunque
    return;
  }

  const clean = Array.isArray(tables) ? tables : [];
  const desired = clean.map((t: any) => ({
    id: t?.id || undefined,
    restaurant_id: restaurantId,
    area_id: areaId,
    table_label: String(t?.table_label || "").trim(),
    table_number:
      t?.table_number === null ||
      t?.table_number === undefined ||
      String(t?.table_number).trim() === ""
        ? null
        : Number.isFinite(Number(t.table_number))
          ? Math.trunc(Number(t.table_number))
          : null,
    capacity: safeInt(t?.capacity, 4),
  }));

  // Fetch existing ids
  let existing: any[] = [];
  try {
    const { data, error } = await db
      .from(tableName)
      .select("id")
      .eq("restaurant_id", restaurantId)
      .eq("area_id", areaId);
    if (!error) existing = (data || []) as any[];
  } catch {
    existing = [];
  }

  const existingIds = new Set(existing.map((x) => String(x.id)));
  const desiredIds = new Set(
    desired.filter((x) => x.id).map((x) => String(x.id)),
  );

  // Delete removed
  const toDelete = [...existingIds].filter((id) => !desiredIds.has(id));
  if (toDelete.length) {
    try {
      const { error } = await db
        .from(tableName)
        .delete()
        .eq("restaurant_id", restaurantId)
        .eq("area_id", areaId)
        .in("id", toDelete);
      if (error) throw error;
    } catch {
      // Non bloccare
    }
  }

  // Update existing (only safe fields)
  for (const t of desired) {
    if (!t.id) continue;
    try {
      const { error } = await db
        .from(tableName)
        .update({
          table_label: t.table_label,
          table_number: t.table_number,
          capacity: t.capacity,
          area_id: t.area_id,
        })
        .eq("id", t.id)
        .eq("restaurant_id", restaurantId);
      if (error) throw error;
    } catch {
      // Non bloccare
    }
  }

  // Insert new
  const toInsert = desired.filter(
    (t) => !t.id && (t.table_label || t.table_number !== null),
  );
  if (toInsert.length) {
    try {
      const { error } = await db
        .from(tableName)
        .insert(toInsert.map(({ id: _id, ...rest }) => rest));
      if (error) throw error;
    } catch {
      // Non bloccare
    }
  }
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const restaurantId =
      url.searchParams.get("restaurant_id") ||
      url.searchParams.get("restaurantId") ||
      "";

    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "Missing restaurant_id" },
        { status: 400 },
      );
    }

    const token = getToken(req);
    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const access = await verifyUserAndTenant(token, restaurantId);
    if (!access.ok) {
      return NextResponse.json(
        { ok: false, error: access.error },
        { status: (access as any).status || 403 },
      );
    }

    const db = await getDbClient(token);

    const areasWithTables = await buildAreasWithTables(db, restaurantId);

    return NextResponse.json(
      { ok: true, areas: areasWithTables },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message || "Server error" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}) as any);
    const restaurantId = String(
      body?.restaurant_id || body?.restaurantId || "",
    ).trim();

    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "Missing restaurant_id" },
        { status: 400 },
      );
    }

    const token = getToken(req);
    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const access = await verifyUserAndTenant(token, restaurantId);
    if (!access.ok) {
      return NextResponse.json(
        { ok: false, error: access.error },
        { status: (access as any).status || 403 },
      );
    }

    const name = String(body?.name || "").trim();
    if (!name) {
      return NextResponse.json(
        { ok: false, error: "Missing area name" },
        { status: 400 },
      );
    }

    const db = await getDbClient(token);

    const areaPayload: any = {
  restaurant_id: restaurantId,
  name,
  public_visible: safeBool(
    body?.public_visible ?? body?.publicVisible,
    true,
  ),
  event_visible: safeBool(
    body?.event_visible ?? body?.eventVisible,
    false,
  ),
};

    if (body?.max_tables != null) {
      areaPayload.max_tables = normalizeNullablePositiveInt(body.max_tables);
    }

    if (body?.max_capacity != null) {
      areaPayload.max_capacity = normalizeNullablePositiveInt(body.max_capacity);
    }

    const { row } = await writeAreaRow(db, restaurantId, "insert", areaPayload);

    // tables optional (best-effort)
    const tables = Array.isArray(body?.tables) ? body.tables : [];
    if (row?.id) {
      await writeTablesForArea(db, restaurantId, String(row.id), tables);
    }

    const areasWithTables = await buildAreasWithTables(db, restaurantId);
    return NextResponse.json(
      { ok: true, area: row, areas: areasWithTables },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message || "Server error" },
      { status: 500 },
    );
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json().catch(() => ({}) as any);
    const restaurantId = String(
      body?.restaurant_id || body?.restaurantId || "",
    ).trim();
    const id = String(body?.id || "").trim();

    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "Missing restaurant_id" },
        { status: 400 },
      );
    }
    if (!id) {
      return NextResponse.json(
        { ok: false, error: "Missing area id" },
        { status: 400 },
      );
    }

    const token = getToken(req);
    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const access = await verifyUserAndTenant(token, restaurantId);
    if (!access.ok) {
      return NextResponse.json(
        { ok: false, error: access.error },
        { status: (access as any).status || 403 },
      );
    }

    const name = body?.name != null ? String(body.name).trim() : null;
    if (name !== null && !name) {
      return NextResponse.json(
        { ok: false, error: "Invalid area name" },
        { status: 400 },
      );
    }

    const db = await getDbClient(token);

    const areaPayload: any = {
      id,
      restaurant_id: restaurantId,
    };

    if (name !== null) areaPayload.name = name;

    if (
      body?.public_visible !== undefined ||
      body?.publicVisible !== undefined
    ) {
      areaPayload.public_visible = safeBool(
        body?.public_visible ?? body?.publicVisible,
        true,
      );
    }

    if (
  body?.event_visible !== undefined ||
  body?.eventVisible !== undefined
) {
  areaPayload.event_visible = safeBool(
    body?.event_visible ?? body?.eventVisible,
    false,
  );
}

    if (body?.max_tables != null) {
      areaPayload.max_tables = normalizeNullablePositiveInt(body.max_tables);
    }

    if (body?.max_capacity != null) {
      areaPayload.max_capacity = normalizeNullablePositiveInt(body.max_capacity);
    }

    const { row } = await writeAreaRow(db, restaurantId, "update", areaPayload);

    // tables optional (best-effort)
    const tables = Array.isArray(body?.tables) ? body.tables : null;
    if (tables) {
      await writeTablesForArea(db, restaurantId, id, tables);
    }

    const areasWithTables = await buildAreasWithTables(db, restaurantId);
    return NextResponse.json(
      { ok: true, area: row, areas: areasWithTables },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message || "Server error" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const areaId = String(url.searchParams.get("id") || "").trim();
    const restaurantId = String(
      url.searchParams.get("restaurant_id") ||
        url.searchParams.get("restaurantId") ||
        "",
    ).trim();

    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "Missing restaurant_id" },
        { status: 400 },
      );
    }
    if (!areaId) {
      return NextResponse.json(
        { ok: false, error: "Missing id" },
        { status: 400 },
      );
    }

    const token = getToken(req);
    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const access = await verifyUserAndTenant(token, restaurantId);
    if (!access.ok) {
      return NextResponse.json(
        { ok: false, error: access.error },
        { status: (access as any).status || 403 },
      );
    }

    const db = await getDbClient(token);

    const areasTable = await detectFirstWorkingTable(
      db,
      ["areas", "restaurant_areas"],
      restaurantId,
    );
    if (!areasTable)
      throw new Error("No areas table found (areas / restaurant_areas).");

    // best-effort: delete tables for this area first (avoid FK issues)
    try {
      const tablesTable = await detectFirstWorkingTable(
        db,
        ["table_occupancy", "restaurant_tables", "tables"],
        restaurantId,
      );
      if (tablesTable) {
        await db
          .from(tablesTable)
          .delete()
          .eq("restaurant_id", restaurantId)
          .eq("area_id", areaId);
      }
    } catch {
      // ignore
    }

    const { error } = await db
      .from(areasTable)
      .delete()
      .eq("id", areaId)
      .eq("restaurant_id", restaurantId);
    if (error) throw error;

    const areasWithTables = await buildAreasWithTables(db, restaurantId);
    return NextResponse.json(
      { ok: true, message: "Area eliminata", areas: areasWithTables },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message || "Server error" },
      { status: 500 },
    );
  }
}