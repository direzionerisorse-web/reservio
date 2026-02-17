// app/api/reservations/create/route.ts
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

function jsonError(message: string, status = 400, extra?: any) {
  return NextResponse.json({ ok: false, error: message, ...extra }, { status });
}

function normPhone(v: any) {
  return String(v || "")
    .trim()
    .replace(/\s+/g, "");
}

function asString(v: any): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s ? s : null;
}

function normalizeTime(v: any): string | null {
  const s = asString(v);
  if (!s) return null;
  // accetta "HH:MM" o "HH:MM:SS"
  const t = s.length >= 5 ? s.slice(0, 5) : s;
  // basic check
  if (!/^\d{2}:\d{2}$/.test(t)) return null;
  return t;
}

function normalizeDate(v: any): string | null {
  const s = asString(v);
  if (!s) return null;

  // ISO: YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // IT: DD/MM/YYYY -> YYYY-MM-DD
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [dd, mm, yyyy] = s.split("/");
    return `${yyyy}-${mm}-${dd}`;
  }

  // fallback: prova a parse (evito disastri, ma almeno non butto tutto)
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  return null;
}

const ALLOWED_STATUS = new Set([
  "pending",
  "confirmed",
  "completed",
  "cancelled",
  "waiting_list",
]);

export async function POST(req: Request) {
  try {
    const sb = supabaseAdmin();
    if (!sb)
      return jsonError(
        "Server misconfigured: supabaseAdmin() returned null",
        500,
      );

    // Bearer token obbligatorio
    const authHeader =
      req.headers.get("authorization") ||
      req.headers.get("Authorization") ||
      "";
    const token = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : "";
    if (!token) return jsonError("Unauthorized: missing bearer token", 401);

    const { data: userData, error: userErr } = await sb.auth.getUser(token);
    if (userErr || !userData?.user?.id) {
      return jsonError("Unauthorized: invalid session", 401);
    }
    const authUserId = userData.user.id;

    const body = await req.json().catch(() => null);
    if (!body) return jsonError("Invalid JSON body", 400);

    const restaurant_id = asString(body.restaurant_id);
    const name = asString(body.name);
    const phone = asString(body.phone);
    const date = normalizeDate(body.date);
    const time = normalizeTime(body.time);

    const email = asString(body.email);
    const area = asString(body.area); // nel tuo schema: spesso è l'ID area salvato in reservations.area
    const statusRaw = asString(body.status) || "confirmed";
    const status = ALLOWED_STATUS.has(statusRaw) ? statusRaw : "confirmed";

    const special_requests = asString(body.special_requests) || "";
    const notes = asString(body.notes) || "";
    const source = asString(body.source) || "admin";
    const meta = typeof body.meta === "object" && body.meta ? body.meta : {};
    const overbooking_status = asString(body.overbooking_status) || null;

    const guests_adults = body.guests_adults ?? null;
    const guests_children = body.guests_children ?? null;

    const paxRaw =
      body.pax ??
      Number(body.guests_adults ?? 0) + Number(body.guests_children ?? 0);
    const paxNum = Number(paxRaw);

    if (!restaurant_id) return jsonError("restaurant_id mancante", 400);
    if (!name) return jsonError("name mancante", 400);
    if (!phone) return jsonError("phone mancante", 400);
    if (!date)
      return jsonError("date non valida (usa YYYY-MM-DD o DD/MM/YYYY)", 400);
    if (!time) return jsonError("time non valida (usa HH:MM)", 400);
    if (!Number.isFinite(paxNum) || paxNum <= 0)
      return jsonError("pax non valido", 400);

    // ✅ tenant safety: membership (se tabella esiste)
    try {
      const mem = await sb
        .from("restaurant_members")
        .select("role")
        .eq("auth_user_id", authUserId)
        .eq("restaurant_id", restaurant_id)
        .maybeSingle();

      if (!mem.error && !mem.data) {
        return jsonError("Forbidden: no membership for this restaurant", 403);
      }
    } catch {
      // se tabella non esiste/non accessibile, non blocco
    }

    // ✅ valida area se presente
    if (area) {
      const { data: a, error: aErr } = await sb
        .from("restaurant_areas")
        .select("id")
        .eq("restaurant_id", restaurant_id)
        .eq("id", area)
        .maybeSingle();

      if (aErr)
        return jsonError(aErr.message || "Errore validazione area", 500, {
          code: aErr.code,
        });
      if (!a) return jsonError("Area non valida per questo ristorante", 400);
    }

    const insertPayload: any = {
      restaurant_id,
      name,
      email: email ?? null,
      phone: normPhone(phone),
      date,
      time,
      pax: paxNum,
      guests_adults,
      guests_children,
      area: area ?? null,
      status,
      special_requests,
      notes,
      source,
      meta,
      overbooking_status,
    };

    const { data: created, error: insErr } = await sb
      .from("reservations")
      .insert(insertPayload)
      .select("*")
      .single();

    if (insErr)
      return jsonError(insErr.message || "Errore insert reservations", 500, {
        code: insErr.code,
      });

    // ✅ ritorno anche debug minimo utile
    return NextResponse.json(
      {
        ok: true,
        reservation: created,
        debug: { restaurant_id, authUserId, date, time, status, pax: paxNum },
      },
      { status: 200 },
    );
  } catch (err: any) {
    console.error("POST /api/reservations/create error:", err);
    return jsonError(err?.message || "Server error", 500);
  }
}
