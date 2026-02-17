// app/api/reservations/create/route.ts
// (Se nel tuo progetto è sotto app/api/public/reservations/create/route.ts, incollalo lì)
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { runReservationPostInsert } from "@/lib/reservations/post-insert.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function getBearerToken(req: Request) {
  const h = req.headers.get("authorization") || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m?.[1]?.trim() || null;
}

function isInternalSecretOk(req: Request) {
  const secret = process.env.RESERVATIONS_INTERNAL_SECRET;
  if (!secret) return false;
  const got = (req.headers.get("x-internal-secret") || "").trim();
  return got && got === secret;
}

async function requireAuthedUser(sb: any, req: Request) {
  const token = getBearerToken(req);
  if (!token) {
    return {
      user: null,
      res: NextResponse.json(
        {
          ok: false,
          error: "Unauthorized",
          message: "Missing Authorization: Bearer <token>",
        },
        { status: 401 },
      ),
    };
  }

  const { data, error } = await sb.auth.getUser(token);
  if (error || !data?.user) {
    return {
      user: null,
      res: NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 },
      ),
    };
  }

  return { user: data.user, res: null };
}

async function isRestaurantStaffOrAdmin(
  sb: any,
  restaurantId: string,
  uid: string,
) {
  const { data, error } = await sb
    .from("restaurant_members")
    .select("role")
    .eq("restaurant_id", restaurantId)
    .or(`auth_user_id.eq.${uid},user_id.eq.${uid}`)
    .in("role", ["owner", "admin", "manager"])
    .maybeSingle();

  if (error) throw error;
  return !!data;
}

function normPhone(v: any) {
  return String(v || "")
    .trim()
    .replace(/\s+/g, "");
}

function safeInt(v: any, def: number, min: number, max: number) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

function isValidDateISO(v: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test((v || "").trim());
}
function isValidHHMM(v: string) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test((v || "").trim());
}

type OperatingWindow = { start: string; end: string; cap?: number | null };
type OperatingHours = Partial<
  Record<
    "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun",
    OperatingWindow[]
  >
>;

function parseTimeToMinutes(hhmm: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec((hhmm || "").trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

function weekdayKey(
  dateISO: string,
  timeZone: string,
): { key: keyof OperatingHours; idx: number } | null {
  const d = new Date(`${dateISO}T12:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return null;

  const w = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone,
  }).format(d);
  const map: Record<string, { key: keyof OperatingHours; idx: number }> = {
    Sun: { key: "sun", idx: 0 },
    Mon: { key: "mon", idx: 1 },
    Tue: { key: "tue", idx: 2 },
    Wed: { key: "wed", idx: 3 },
    Thu: { key: "thu", idx: 4 },
    Fri: { key: "fri", idx: 5 },
    Sat: { key: "sat", idx: 6 },
  };
  return map[w] || null;
}

function findWindowForTime(
  windows: OperatingWindow[],
  timeHHMM: string,
): OperatingWindow | null {
  const t = parseTimeToMinutes(timeHHMM);
  if (t === null) return null;

  for (const w of windows || []) {
    const s = parseTimeToMinutes(w.start);
    const e = parseTimeToMinutes(w.end);
    if (s === null || e === null) continue;
    if (e < s) continue;
    if (t >= s && t <= e) return w;
  }
  return null;
}

function computeRowPax(x: any): number {
  const paxValue = x?.pax;
  if (Number.isFinite(Number(paxValue)))
    return Math.max(0, Math.trunc(Number(paxValue)));

  const a = x?.adults ?? x?.guests_adults ?? 0;
  const c = x?.children ?? x?.guests_children ?? 0;
  const sum = Number(a || 0) + Number(c || 0);
  return Number.isFinite(sum) ? Math.max(0, Math.trunc(sum)) : 0;
}

async function getGlobalCapacity(
  sb: any,
  restaurantId: string,
  fallback: number,
) {
  // 1) restaurant_settings.global_capacity (se presente)
  try {
    const { data, error } = await sb
      .from("restaurant_settings")
      .select("global_capacity")
      .eq("restaurant_id", restaurantId)
      .maybeSingle();
    if (
      !error &&
      data &&
      Number.isFinite(Number((data as any).global_capacity))
    ) {
      return safeInt((data as any).global_capacity, fallback, 1, 5000);
    }
  } catch {
    // ignora se tabella non esiste / schema diverso
  }
  // 2) fallback
  return fallback;
}

export async function POST(req: Request) {
  try {
    const sb = supabaseAdmin();
    if (!sb) {
      return NextResponse.json(
        {
          ok: false,
          error: "Missing SUPABASE service env (supabaseAdmin not configured)",
        },
        { status: 500 },
      );
    }

    const body = await req.json().catch(() => ({}) as any);

    const {
      restaurant_id,
      name,
      phone,
      email = null,
      date,
      time,
      guests_adults = null,
      guests_children = null,
      pax = null,
      area = "",
      status = "confirmed",
      special_requests = "",
      notes = "",
      table_number = null,
      source = "admin",
      meta = {},
      send_whatsapp = true,
    } = body ?? {};

    const restaurantId = String(restaurant_id || "").trim();
    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "restaurant_id obbligatorio" },
        { status: 400 },
      );
    }

    const n = String(name || "").trim();
    const p = normPhone(phone);
    const d = String(date || "").trim();
    const t = String(time || "").trim();

    if (!n || !p || !d || !t) {
      return NextResponse.json(
        { ok: false, error: "name, phone, date, time sono obbligatori" },
        { status: 400 },
      );
    }
    if (!isValidDateISO(d)) {
      return NextResponse.json(
        { ok: false, error: "date non valida (YYYY-MM-DD)" },
        { status: 400 },
      );
    }
    if (!isValidHHMM(t)) {
      return NextResponse.json(
        { ok: false, error: "time non valida (HH:MM)" },
        { status: 400 },
      );
    }

    const paxCalc =
      Number.isFinite(Number(pax)) && Number(pax) > 0
        ? safeInt(pax, 1, 1, 60)
        : Math.max(
            1,
            Math.trunc(
              Number(guests_adults || 0) + Number(guests_children || 0),
            ) || 1,
          );

    // 0) Auth: o staff con Bearer, o secret interno (server-server)
    const internalOk = isInternalSecretOk(req);

    if (!internalOk) {
      const { user, res } = await requireAuthedUser(sb, req);
      if (res) return res;

      const uid = user!.id;
      const can = await isRestaurantStaffOrAdmin(sb, restaurantId, uid);
      if (!can) {
        return NextResponse.json(
          {
            ok: false,
            error: "Forbidden",
            message:
              "Non hai permessi per creare prenotazioni per questo ristorante.",
          },
          { status: 403 },
        );
      }
    }

    // 0.5) Carico settings ristorante per capacity+operating_hours
    const { data: r, error: rErr } = await sb
      .from("restaurants")
      .select(
        "id, slug, timezone, capacity_per_slot, operating_hours, closed_weekdays",
      )
      .eq("id", restaurantId)
      .maybeSingle();

    if (rErr) {
      return NextResponse.json(
        { ok: false, error: rErr.message },
        { status: 500 },
      );
    }
    if (!r) {
      return NextResponse.json(
        { ok: false, error: "Ristorante non trovato" },
        { status: 404 },
      );
    }

    const timezone = String((r as any).timezone || "Europe/Rome");
    const wk = weekdayKey(d, timezone);
    if (!wk)
      return NextResponse.json(
        { ok: false, error: "Data non valida" },
        { status: 400 },
      );

    const restaurantsFallbackCap = safeInt(
      (r as any).capacity_per_slot,
      200,
      1,
      5000,
    );
    const globalCap = await getGlobalCapacity(
      sb,
      restaurantId,
      restaurantsFallbackCap,
    );

    // chiusura speciale (best-effort)
    let isSpecialClosed = false;
    try {
      const { data: closure, error: cErr } = await sb
        .from("restaurant_closures")
        .select("date")
        .eq("restaurant_id", restaurantId)
        .eq("date", d)
        .maybeSingle();
      if (cErr) throw cErr;
      isSpecialClosed = !!closure;
    } catch {
      isSpecialClosed = false;
    }

    const closedWeekdays: number[] = Array.isArray((r as any).closed_weekdays)
      ? ((r as any).closed_weekdays as number[])
      : [];
    const isWeeklyClosed = closedWeekdays.includes(wk.idx);

    const op: OperatingHours = ((r as any).operating_hours as any) || {};
    const windows = Array.isArray(op[wk.key])
      ? (op[wk.key] as OperatingWindow[])
      : [];

    if (isWeeklyClosed || isSpecialClosed || windows.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "Giorno non disponibile",
          details: {
            closed_weekly: isWeeklyClosed,
            closed_special: isSpecialClosed,
            date: d,
            time: t,
            timezone,
          },
        },
        { status: 409 },
      );
    }

    const w = findWindowForTime(windows, t);
    if (!w) {
      return NextResponse.json(
        {
          ok: false,
          error: "Orario non disponibile per questo giorno",
          details: { date: d, time: t, timezone },
        },
        { status: 400 },
      );
    }

    const windowCapRaw = w?.cap;
    const windowCap =
      windowCapRaw == null
        ? globalCap
        : safeInt(windowCapRaw, globalCap, 1, 5000);
    const effectiveCap = Math.min(globalCap, windowCap);

    // 0.6) Controllo capienza su date+time
    const { data: rows, error: occErr } = await sb
      .from("reservations")
      .select("time,pax,adults,children,guests_adults,guests_children,status")
      .eq("restaurant_id", restaurantId)
      .eq("date", d)
      .eq("time", t)
      .neq("status", "cancelled")
      .neq("status", "canceled");

    if (occErr) {
      return NextResponse.json(
        { ok: false, error: occErr.message },
        { status: 500 },
      );
    }

    let used = 0;
    for (const x of rows || []) used += computeRowPax(x);
    const remaining = Math.max(0, effectiveCap - used);

    if (remaining < paxCalc) {
      return NextResponse.json(
        {
          ok: false,
          error: "Slot pieno",
          details: {
            date: d,
            time: t,
            pax_requested: paxCalc,
            used,
            remaining,
            capacity_effective: effectiveCap,
            capacity_global: globalCap,
            capacity_window: windowCap,
          },
        },
        { status: 409 },
      );
    }

    // 1) Insert reservation
    const insertPayload: any = {
      restaurant_id: restaurantId,
      name: n,
      phone: p,
      email,
      date: d,
      time: t,
      pax: paxCalc,
      guests_adults: guests_adults ?? null,
      guests_children: guests_children ?? null,
      area: String(area || ""),
      status: String(status || "confirmed"),
      special_requests: String(special_requests || ""),
      notes: String(notes || ""),
      table_number,
      source,
      meta: {
        ...(meta || {}),
        capacity_global: globalCap,
        capacity_window: windowCap,
        capacity_effective: effectiveCap,
      },
    };

    const { data: inserted, error: insErr } = await sb
      .from("reservations")
      .insert([insertPayload])
      .select("*")
      .single();

    if (insErr) {
      console.error("reservations insert error:", insErr);
      return NextResponse.json(
        { ok: false, error: insErr.message },
        { status: 500 },
      );
    }

    const reservationId = String(inserted.id);

    // 2) post-insert (QR + WhatsApp log)
    const post = await runReservationPostInsert({
      sb,
      reservationId,
      restaurantId,
      sendWhatsApp: !!send_whatsapp && String(status) !== "waiting_list",
    });

    return NextResponse.json(
      {
        ok: true,
        reservation: inserted,
        post,
        capacity: {
          global: globalCap,
          window: windowCap,
          effective: effectiveCap,
          used_before_insert: used,
          remaining_after_insert: Math.max(0, effectiveCap - (used + paxCalc)),
        },
      },
      { status: 200 },
    );
  } catch (err: any) {
    console.error("Reservations create API error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Server error" },
      { status: 500 },
    );
  }
}
