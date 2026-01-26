import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const SUPABASE_SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

type CacheEntry = { at: number; data: any };

const g = globalThis as any;
if (!g.__cockpit_cache) g.__cockpit_cache = new Map<string, CacheEntry>();
const CACHE: Map<string, CacheEntry> = g.__cockpit_cache;

const TTL_MS = 2000;

// NOTE: questo è il tuo “ritardo permanenza lunga” (tavoli occupati da tanto)
const DELAY_THRESHOLD_MIN = 90;

// NEW: ritardo check-in “mancato arrivo” lo calcoli lato client (timezone safe)
// ma passiamo policy e lista pending dal server
const LATE_CHECKIN_GRACE_MIN = 15;

// tiny helper: evita rotture TS con Promise.all su PostgrestBuilder
function asPromise<T>(q: any): Promise<T> {
  return Promise.resolve(q as any) as Promise<T>;
}

function weekdayIT(dateISO: string) {
  const d = new Date(dateISO + "T12:00:00");
  return d.toLocaleDateString("it-IT", { weekday: "long" });
}

function minutesSince(iso: string | null | undefined) {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  if (!t) return 0;
  return Math.max(0, Math.round((Date.now() - t) / 60000));
}

function isCancelledStatus(status: any) {
  const s = String(status || "").toLowerCase();
  return s === "cancelled" || s === "canceled" || s.includes("annull");
}

function deriveState(status: string | null | undefined) {
  const s = (status || "").toLowerCase();

  // ✅ OFFLINE: prima degli altri
  if (s.includes("offline")) return "OFFLINE";

  if (s.includes("free") || s === "available" || s.includes("liber")) return "FREE";
  if (s.includes("occ") || s === "occupied") return "OCCUPIED";
  if (s.includes("block") || s === "blocked" || s.includes("blocc")) return "BLOCKED";
  return "OTHER";
}

async function verifyUserAndTenant(token: string, restaurantId: string) {
  const supaAuth = createClient(SUPABASE_URL, SUPABASE_ANON, {
    auth: { persistSession: false },
  });

  const { data: u, error: ue } = await supaAuth.auth.getUser(token);
  if (ue || !u?.user) return { ok: false, error: "Unauthorized" as const };

  const user = u.user;

  // Check 1: metadata nel JWT
  const metaRid =
    (user.user_metadata as any)?.restaurant_id ||
    (user.app_metadata as any)?.restaurant_id ||
    null;

  if (metaRid && String(metaRid) === String(restaurantId)) {
    return { ok: true, userId: user.id };
  }

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE || SUPABASE_ANON, {
    auth: { persistSession: false },
  });

  const tryTable = async (fn: () => any) => {
    try {
      return await fn();
    } catch {
      return { data: null, error: null };
    }
  };

  // Check 2: profiles.owner
  const p = await tryTable(() =>
    admin.from("profiles").select("restaurant_id").eq("id", user.id).maybeSingle(),
  );
  if (p?.data?.restaurant_id && String(p.data.restaurant_id) === String(restaurantId)) {
    return { ok: true, userId: user.id };
  }

  // Check 3: restaurant_staff
  const s1 = await tryTable(() =>
    admin
      .from("restaurant_staff")
      .select("id")
      .eq("auth_user_id", user.id)
      .eq("restaurant_id", restaurantId)
      .maybeSingle(),
  );
  if (s1?.data?.id) return { ok: true, userId: user.id };

  // Check 4: user_restaurants
  const s2 = await tryTable(() =>
    admin
      .from("user_restaurants")
      .select("id")
      .eq("auth_user_id", user.id)
      .eq("restaurant_id", restaurantId)
      .maybeSingle(),
  );
  if (s2?.data?.id) return { ok: true, userId: user.id };

  // Check 5: restaurant_members
  const s2b = await tryTable(() =>
    admin
      .from("restaurant_members")
      .select("id")
      .eq("auth_user_id", user.id)
      .eq("restaurant_id", restaurantId)
      .maybeSingle(),
  );
  if (s2b?.data?.id) return { ok: true, userId: user.id };

  // Check 6: restaurants owner (email OR owner_id se esiste)
  const s3 = await tryTable(() =>
    admin
      .from("restaurants")
      .select("id,owner_email,owner_id")
      .eq("id", restaurantId)
      .maybeSingle(),
  );
  if (s3?.data?.id) {
    const okByEmail = s3.data.owner_email && user.email && s3.data.owner_email === user.email;
    const okById = s3.data.owner_id && s3.data.owner_id === user.id;
    if (okByEmail || okById) return { ok: true, userId: user.id };
  }

  return { ok: false, error: "Forbidden" as const };
}

async function fetchAreasMap(db: any, restaurantId: string) {
  const trySelect = async (table: string) => {
    try {
      const { data, error } = await db
        .from(table)
        .select("id,name,restaurant_id")
        .eq("restaurant_id", restaurantId);
      if (error) return null;
      return data || [];
    } catch {
      return null;
    }
  };

  const rows = (await trySelect("areas")) ?? (await trySelect("restaurant_areas")) ?? null;

  const map: Record<string, string> = {};
  if (rows) {
    for (const r of rows as any[]) {
      if (r?.id && r?.name) map[String(r.id)] = String(r.name);
    }
  }
  return map;
}

/**
 * POS MAP: legge public.pos_table_state e crea una mappa table_id -> pos info
 * In lite: passiamo la lista tableIds (solo quelli in occupancy) per ridurre payload.
 */
async function fetchPosMap(db: any, restaurantId: string, tableIds: string[] | null) {
  const empty: Record<string, any> = {};
  try {
    let q = db
      .from("pos_table_state")
      .select(
        "table_id,restaurant_id,has_order,last_order_at,ticket_id,amount,paid,paid_at,source,note,updated_at,created_at,courses,courses_updated_at",
      )
      .eq("restaurant_id", restaurantId);

    if (tableIds && tableIds.length > 0) {
      q = q.in("table_id", tableIds);
    }

    const { data, error } = await q;
    if (error) return empty;

    const map: Record<string, any> = {};
    for (const r of (data || []) as any[]) {
      if (!r?.table_id) continue;
      map[String(r.table_id)] = r;
    }
    return map;
  } catch {
    return empty;
  }
}

function groupByArea(liveTables: any[]) {
  const m = new Map<string, any>();
  for (const t of liveTables) {
    const key = String(t.area_id || t.area_name || "unknown");
    const name = String(t.area_name || "Senza area");
    if (!m.has(key)) m.set(key, { area_id: t.area_id || null, area_name: name, tables: [] as any[] });
    m.get(key).tables.push(t);
  }

  const areas = Array.from(m.values()).map((a) => {
    let occupied = 0,
      free = 0,
      blocked = 0,
      offline = 0,
      delayed = 0;

    for (const t of a.tables) {
      const st = deriveState(t.status);
      if (st === "OFFLINE") offline++;
      else if (st === "OCCUPIED") {
        occupied++;
        if ((t.minutesOccupied ?? 0) >= DELAY_THRESHOLD_MIN) delayed++;
      } else if (st === "FREE") free++;
      else if (st === "BLOCKED") blocked++;
    }

    return {
      ...a,
      summary: { total: a.tables.length, occupied, free, blocked, offline, delayed },
      tables: a.tables.sort((x: any, y: any) => (x.table_number ?? 0) - (y.table_number ?? 0)),
    };
  });

  areas.sort((a: any, b: any) => String(a.area_name).localeCompare(String(b.area_name)));
  return areas;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const date = url.searchParams.get("date") || "";
    const restaurantId = url.searchParams.get("restaurantId") || "";
    const lite = url.searchParams.get("lite") === "1";
    const layout = url.searchParams.get("layout") || "flat";

    if (!date || !restaurantId) {
      return NextResponse.json({ ok: false, error: "Missing date or restaurantId" }, { status: 400 });
    }    const auth = req.headers.get("authorization") || req.headers.get("Authorization") || "";
    let token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";

    // Fallback cookie: auth-token=<ACCESS_TOKEN_JWT>
    if (!token) {
      const cookieHeader = req.headers.get("cookie") || "";
      const m = cookieHeader.match(/(?:^|;\s*)auth-token=([^;]+)/i);
      token = m ? decodeURIComponent(m[1]) : "";
    }

    if (!token) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });const access = await verifyUserAndTenant(token, restaurantId);
    if (!access.ok) {
      return NextResponse.json(
        { ok: false, error: access.error },
        { status: access.error === "Forbidden" ? 403 : 401 },
      );
    }

    const cacheKey = `${restaurantId}|${date}|${lite ? "lite" : "full"}|${layout}`;
    const now = Date.now();
    const cached = CACHE.get(cacheKey);
    if (cached && now - cached.at < TTL_MS) {
      return NextResponse.json(
        { ok: true, snapshot: { ...cached.data, cacheHit: true } },
        { headers: { "Cache-Control": "private, max-age=0", Vary: "Authorization" } },
      );
    }

    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE || SUPABASE_ANON, {
      auth: { persistSession: false },
    });

    // 1) start parallel “base” queries
    const occupancyPromise = asPromise<any>(
      db
        .from("table_occupancy")
        .select(
          "id,table_number,area_id,status,current_reservation_id,check_in_time,guests_count,capacity,fully_seated,fully_seated_at,restaurant_id",
        )
        .eq("restaurant_id", restaurantId),
    );

    const areasMapPromise = fetchAreasMap(db, restaurantId);

    // KPI + checkins anche in lite (leggeri)
    const totalsPromise = lite
      ? asPromise<any>(
          db
            .from("reservations")
            .select("pax,check_in_at,check_out_at", { count: "exact" })
            .eq("restaurant_id", restaurantId)
            .eq("date", date),
        )
      : Promise.resolve(null);

    const checkinsPromise = asPromise<any>(
      db
        .from("reservations")
        .select("id,name,pax,time,area,table_number,check_in_at,check_out_at,created_at", { count: "exact" })
        .eq("restaurant_id", restaurantId)
        .eq("date", date)
        .not("check_in_at", "is", null)
        .order("check_in_at", { ascending: true })
        .limit(lite ? 120 : 500),
    );

    // NEW: pending arrivals (no check-in yet) per “ritardi check-in” lato client
    const pendingArrivalsPromise = asPromise<any>(
      db
        .from("reservations")
        .select("id,name,pax,time,area,table_number,status,created_at,check_in_at,check_out_at")
        .eq("restaurant_id", restaurantId)
        .eq("date", date)
        .is("check_in_at", null)
        .order("time", { ascending: true })
        .limit(lite ? 300 : 800),
    );

    // FULL: carica tutto (se ti serve)
    const reservationsFullPromise = !lite
      ? asPromise<any>(
          db
            .from("reservations")
            .select("id,name,pax,time,area,table_number,status,check_in_at,check_out_at,created_at,restaurant_id,date")
            .eq("restaurant_id", restaurantId)
            .eq("date", date),
        )
      : Promise.resolve(null);

    const [occ, areasMap, totalsLite, checkinsRes, pendingRes, resFull] = await Promise.all([
      occupancyPromise,
      areasMapPromise,
      totalsPromise as any,
      checkinsPromise,
      pendingArrivalsPromise,
      reservationsFullPromise as any,
    ]);

    if (occ?.error) return NextResponse.json({ ok: false, error: occ.error.message }, { status: 500 });
    const occupancy = occ?.data || [];

    // POS: in lite carichiamo solo i tableId presenti, in full possiamo caricare tutto (ma anche qui ottimizziamo)
    const occupancyIds = (occupancy as any[]).map((t: any) => String(t.id)).filter(Boolean);
    const posMap = await fetchPosMap(db, restaurantId, occupancyIds.length ? occupancyIds : null);

    // 2) reservations set per link tavoli (lite: solo i tavoli occupati)
    let reservations: any[] = [];

    if (!lite) {
      if (resFull?.error) return NextResponse.json({ ok: false, error: resFull.error.message }, { status: 500 });
      reservations = resFull?.data || [];
    } else {
      const needIds = new Set<string>();
      const needTables = new Set<number>();

      for (const t of occupancy as any[]) {
        if (deriveState(t.status) !== "OCCUPIED") continue;
        if (t.current_reservation_id) needIds.add(String(t.current_reservation_id));
        else if (t.table_number != null) needTables.add(Number(t.table_number));
      }

      const ids = Array.from(needIds);
      const tnums = Array.from(needTables);

      const byIdsQ =
        ids.length > 0
          ? asPromise<any>(
              db
                .from("reservations")
                .select("id,name,pax,time,area,table_number,status,check_in_at,check_out_at,created_at,restaurant_id,date")
                .eq("restaurant_id", restaurantId)
                .eq("date", date)
                .in("id", ids),
            )
          : Promise.resolve({ data: [], error: null });

      const byTablesQ =
        tnums.length > 0
          ? asPromise<any>(
              db
                .from("reservations")
                .select("id,name,pax,time,area,table_number,status,check_in_at,check_out_at,created_at,restaurant_id,date")
                .eq("restaurant_id", restaurantId)
                .eq("date", date)
                .in("table_number", tnums),
            )
          : Promise.resolve({ data: [], error: null });

      const [r1, r2] = await Promise.all([byIdsQ, byTablesQ]);

      if (r1?.error) return NextResponse.json({ ok: false, error: r1.error.message }, { status: 500 });
      if (r2?.error) return NextResponse.json({ ok: false, error: r2.error.message }, { status: 500 });

      const merged = [...(r1.data || []), ...(r2.data || [])];
      const seen = new Set<string>();
      reservations = merged.filter((x: any) => {
        const id = String(x.id);
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    }

    // 3) index reservations
    const resById: Record<string, any> = {};
    const resByTable: Record<string, any[]> = {};

    for (const r of reservations as any[]) {
      resById[String(r.id)] = r;
      if (r.table_number != null) {
        const k = String(r.table_number);
        if (!resByTable[k]) resByTable[k] = [];
        resByTable[k].push(r);
      }
    }
    for (const k of Object.keys(resByTable)) {
      resByTable[k].sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }

    // 4) build liveTables + summaries
    let occCount = 0,
      freeCount = 0,
      blockedCount = 0,
      offlineCount = 0,
      delayedCount = 0;

    const liveTables = (occupancy as any[])
      .map((t) => {
        const st = deriveState(t.status);
        if (st === "OCCUPIED") occCount++;
        else if (st === "FREE") freeCount++;
        else if (st === "BLOCKED") blockedCount++;
        else if (st === "OFFLINE") offlineCount++;

        let linked = null as any;
        if (t.current_reservation_id) linked = resById[String(t.current_reservation_id)] || null;
        if (!linked && t.table_number != null) {
          const arr = resByTable[String(t.table_number)] || [];
          linked = arr.length ? arr[0] : null;
        }

        const areaName = (areasMap || {})[String(t.area_id)] || "";

        // IMPORTANT: se troviamo link, valorizziamo current_reservation_id
        const effectiveResId = t.current_reservation_id || (linked ? String(linked.id) : null);

        // ✅ CHECK-IN “vero”: usa reservations.check_in_at se c’è, altrimenti fallback su occupancy.check_in_time
        const effectiveCheckInAt = linked?.check_in_at || t.check_in_time || null;
        const mins = minutesSince(effectiveCheckInAt);

        // Ritardo permanenza lunga (solo se OCCUPIED e check-in effettivo)
        if (st === "OCCUPIED" && mins >= DELAY_THRESHOLD_MIN) delayedCount++;

        // POS merge
        const pos = posMap[String(t.id)] || null;

        const pos_paid = typeof pos?.paid === "boolean" ? pos.paid : null;
        const pos_has_order = typeof pos?.has_order === "boolean" ? pos.has_order : null;
        const pos_amount = typeof pos?.amount === "number" ? pos.amount : null;

        const pos_bill_status =
          pos_paid === true ? "PAID" : pos_has_order === true || pos?.ticket_id ? "OPEN" : pos ? "NO_ORDER" : null;

        return {
          id: String(t.id),
          table_number: t.table_number,
          area_id: t.area_id,
          area_name: areaName,
          status: t.status,

          current_reservation_id: effectiveResId,

          // ✅ per UI: check_in_time = check-in effettivo (reservation.check_in_at se presente)
          check_in_time: effectiveCheckInAt,
          minutesOccupied: mins,

          guests_count: t.guests_count,
          capacity: t.capacity,
          fully_seated: t.fully_seated,
          fully_seated_at: t.fully_seated_at,

          // “guest_*” (UI turbo)
          guest_reservation_id: linked ? String(linked.id) : effectiveResId,
          guest_name: linked?.name || null,
          guest_pax: linked?.pax ?? null,
          guest_time: linked?.time || null,
          guest_area: linked?.area || null,

          // NEW: checkin/checkout della reservation linkata (utile al frontend)
          guest_check_in_at: linked?.check_in_at ?? null,
          guest_check_out_at: linked?.check_out_at ?? null,

          has_reservation_link: Boolean(linked),

          // POS signals
          pos_has_order,
          pos_last_order_at: pos?.last_order_at ?? null,
          pos_ticket_id: pos?.ticket_id ?? null,
          pos_amount,
          pos_paid,
          pos_paid_at: pos?.paid_at ?? null,
          pos_source: pos?.source ?? null,
          pos_note: pos?.note ?? null,
          pos_updated_at: pos?.updated_at ?? null,
          pos_created_at: pos?.created_at ?? null,

          // Courses / portate (jsonb)
          pos_courses: pos?.courses ?? null,
          pos_courses_updated_at: pos?.courses_updated_at ?? null,

          // Back-compat
          pos_bill_status,
        };
      })
      .sort((a, b) => (a.table_number ?? 0) - (b.table_number ?? 0));

    const tableSummary = {
      total: liveTables.length,
      occupied: occCount,
      free: freeCount,
      blocked: blockedCount,
      offline: offlineCount,
      delayed: delayedCount,
      delayThresholdMin: DELAY_THRESHOLD_MIN,
    };

    // 5) global KPIs
    let totalReservations = 0;
    let totalPax = 0;
    let arrivedPax = 0;
    let inHousePax = 0;

    const computeFromRows = (rows: any[]) => {
      let tr = rows.length;
      let tp = 0;
      let ap = 0;
      let ih = 0;

      for (const r of rows) {
        tp += Number(r?.pax || 0);

        if (r?.check_in_at) {
          ap += Number(r?.pax || 0);
          // ✅ in sala = check_in_at presente e check_out_at nullo
          if (!r?.check_out_at) ih += Number(r?.pax || 0);
        }
      }
      return { tr, tp, ap, ih };
    };

    if (lite) {
      const rows = totalsLite?.data || [];
      totalReservations = typeof totalsLite?.count === "number" ? totalsLite.count : rows.length;

      const agg = computeFromRows(rows as any[]);
      totalPax = agg.tp;
      arrivedPax = agg.ap;
      inHousePax = agg.ih;
    } else {
      totalReservations = reservations.length;

      const agg = computeFromRows(reservations as any[]);
      totalPax = agg.tp;
      arrivedPax = agg.ap;
      inHousePax = agg.ih;
    }

    const global = {
      totalReservations,
      totalPax,
      arrivedPax,
      inHousePax,
    };

    // 6) checkin feed (sempre)
    const checkinFeed = (checkinsRes?.data || []).map((r: any) => ({
      reservationId: String(r.id),
      name: r.name || "",
      pax: r.pax ?? 0,
      bookedTime: r.time || "",
      checkInAt: r.check_in_at,
      area: r.area || "",
      tableNumber: r.table_number ?? null,
    }));

    // 7) pending arrivals (no check-in) per ritardi check-in lato client
    const pendingArrivals = ((pendingRes?.data || []) as any[])
      .filter((r) => !isCancelledStatus(r?.status))
      .filter((r) => !r?.check_in_at)
      .map((r) => ({
        id: String(r.id),
        name: r.name || "",
        pax: r.pax ?? 0,
        time: r.time || "",
        area: r.area || "",
        table_number: r.table_number ?? null,
        status: r.status || "",
        created_at: r.created_at || null,
      }));

    // 8) service queue (sempre)
    const serviceQueue = liveTables
      .filter((t: any) => t.fully_seated && t.fully_seated_at && deriveState(t.status) === "OCCUPIED")
      .map((t: any) => {
        const minutes = minutesSince(t.fully_seated_at);
        return {
          id: `svc_${String(t.id)}`,
          tableId: String(t.id),
          tableNumber: t.table_number ?? null,
          startedAt: t.fully_seated_at,
          createdAt: t.fully_seated_at,
          minutes,
          title: "Attesa portate",
          area: t.area_name || "",
          name: t.guest_name || "",
          pax: t.guest_pax ?? null,
        };
      })
      .sort((a: any, b: any) => (b.minutes ?? 0) - (a.minutes ?? 0));

    const snapshotBase: any = {
  date,
  weekdayLabel: weekdayIT(date),
  mode: lite ? "lite" : "full",
  layout,
  global,
  tableSummary,
  generatedAt: new Date().toISOString(),
  cacheHit: false,

  // always
  checkinFeed,
  pendingArrivals,
  serviceQueue,

  // ✅ BACK-COMPAT: il client cockpit si aspetta "tables"
  // (alias dei tavoli live)
  tables: liveTables,

  // ✅ BACK-COMPAT: in full mode il client spesso si aspetta "reservations"
  // (non toccare se in lite: eviti payload inutili)
  ...(lite ? {} : { reservations }),

  // policy (frontend)
  policy: {
    lateCheckinGraceMin: LATE_CHECKIN_GRACE_MIN,
    longOccupancyMin: DELAY_THRESHOLD_MIN,
  },
};

const snapshot =
  layout === "cards"
    ? { ...snapshotBase, areas: groupByArea(liveTables) }
    : { ...snapshotBase, liveTables };

if (!lite) {
  snapshot.alerts = [];
}

CACHE.set(cacheKey, { at: now, data: snapshot });

return NextResponse.json(
  { ok: true, snapshot },
  { headers: { "Cache-Control": "private, max-age=0", Vary: "Authorization" } },
);

  } catch (e: any) {
    console.error("cockpit/realtime error:", e);
    return NextResponse.json({ ok: false, error: "Internal error" }, { status: 500 });
  }
}
