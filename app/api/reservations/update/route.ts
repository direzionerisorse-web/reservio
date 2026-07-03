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
  const t = s.length >= 5 ? s.slice(0, 5) : s;
  if (!/^\d{2}:\d{2}$/.test(t)) return null;
  return t;
}

function normalizeDate(v: any): string | null {
  const s = asString(v);
  if (!s) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [dd, mm, yyyy] = s.split("/");
    return `${yyyy}-${mm}-${dd}`;
  }

  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  return null;
}

function normalizeLookupText(input: unknown): string {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactLookupText(input: unknown): string {
  return normalizeLookupText(input).replace(/\s+/g, "");
}

function toNonNegativeInt(v: any): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n);
  return rounded >= 0 ? rounded : null;
}

type RestaurantAreaRow = {
  id: string;
  name: string | null;
};

type AreaResolutionResult =
  | {
      ok: true;
      areaId: string;
      areaName: string;
      matchedBy: "id" | "exact_name" | "alias";
    }
  | {
      ok: false;
      code:
        | "area_not_found"
        | "area_ambiguous"
        | "area_invalid"
        | "areas_unavailable";
      message: string;
      candidates?: Array<{ id: string; name: string }>;
      availableAreas?: Array<{ id: string; name: string }>;
    };

function buildAreaAliasMap(rows: RestaurantAreaRow[]) {
  const byAlias = new Map<
    string,
    Array<{ id: string; name: string; strength: "high" | "medium" }>
  >();

  const addAlias = (
    alias: string,
    row: RestaurantAreaRow,
    strength: "high" | "medium",
  ) => {
    const key = compactLookupText(alias);
    if (!key) return;
    const bucket = byAlias.get(key) || [];
    bucket.push({
      id: String(row.id),
      name: String(row.name || "").trim(),
      strength,
    });
    byAlias.set(key, bucket);
  };

  for (const row of rows) {
    const name = String(row.name || "").trim();
    if (!name) continue;

    const normalized = normalizeLookupText(name);
    const compact = compactLookupText(name);
    const tokens = normalized.split(" ").filter(Boolean);

    addAlias(name, row, "high");
    addAlias(normalized, row, "high");
    addAlias(compact, row, "high");

    for (const token of tokens) {
      if (token.length >= 5 && !["area", "zona", "sala"].includes(token)) {
        addAlias(token, row, "medium");
      }
    }

    const fullCompact = compactLookupText(name);

    if (fullCompact.includes("frontebar")) {
      addAlias("fronte bar", row, "high");
      addAlias("frontebar", row, "high");
      addAlias("bar", row, "medium");
    }

    if (fullCompact.includes("areabimbi")) {
      addAlias("area bimbi", row, "high");
      addAlias("bimbi", row, "medium");
      addAlias("bambini", row, "medium");
      addAlias("zona bimbi", row, "medium");
    }

    if (fullCompact.includes("piazzetta")) {
      addAlias("piazzetta", row, "high");
      addAlias("piazza", row, "medium");
    }

    if (fullCompact.includes("ristorante")) {
      addAlias("ristorante", row, "high");
      addAlias("sala", row, "medium");
      addAlias("interno", row, "medium");
    }

    if (fullCompact.includes("chiosco")) {
      addAlias("chiosco", row, "high");
    }

    if (fullCompact.includes("bouvette")) {
      addAlias("bouvette", row, "high");
    }
  }

  return byAlias;
}

async function resolveAreaForRestaurant(args: {
  sb: NonNullable<ReturnType<typeof supabaseAdmin>>;
  restaurantId: string;
  areaInput: string;
}): Promise<AreaResolutionResult> {
  const areaInput = String(args.areaInput || "").trim();
  if (!areaInput) {
    return {
      ok: false,
      code: "area_invalid",
      message: "Area vuota o non valida",
    };
  }

  const { data, error } = await args.sb
    .from("restaurant_areas")
    .select("id, name")
    .eq("restaurant_id", args.restaurantId)
    .order("name");

  if (error) {
    return {
      ok: false,
      code: "areas_unavailable",
      message: error.message || "Errore caricamento aree del ristorante",
    };
  }

  const rows = ((data || []) as RestaurantAreaRow[]).map((row) => ({
    id: String(row.id),
    name: row.name ?? null,
  }));

  const availableAreas = rows.map((row) => ({
    id: row.id,
    name: String(row.name || "").trim(),
  }));

  if (!rows.length) {
    return {
      ok: false,
      code: "areas_unavailable",
      message: "Nessuna area configurata per questo ristorante",
      availableAreas,
    };
  }

  const byId = rows.find((row) => String(row.id) === areaInput);
  if (byId) {
    return {
      ok: true,
      areaId: byId.id,
      areaName: String(byId.name || "").trim(),
      matchedBy: "id",
    };
  }

  const compactRaw = compactLookupText(areaInput);
  const aliasMap = buildAreaAliasMap(rows);
  const exact = aliasMap.get(compactRaw) || [];
  const exactUnique = Array.from(new Map(exact.map((x) => [x.id, x])).values());

  if (exactUnique.length === 1) {
    const winner = exactUnique[0];
    const isHigh = exactUnique.some((x) => x.strength === "high");

    if (!isHigh) {
      return {
        ok: false,
        code: "area_ambiguous",
        message:
          "Area riconosciuta in modo debole. Serve conferma esplicita prima del salvataggio.",
        candidates: exactUnique.map((x) => ({ id: x.id, name: x.name })),
        availableAreas,
      };
    }

    return {
      ok: true,
      areaId: winner.id,
      areaName: winner.name,
      matchedBy: "exact_name",
    };
  }

  if (exactUnique.length > 1) {
    return {
      ok: false,
      code: "area_ambiguous",
      message: "Area ambigua: più corrispondenze possibili per questo ristorante",
      candidates: exactUnique.map((x) => ({ id: x.id, name: x.name })),
      availableAreas,
    };
  }

  const containsMatches = rows.filter((row) => {
    const rowCompact = compactLookupText(row.name || "");
    return (
      compactRaw.length >= 4 &&
      (rowCompact.includes(compactRaw) || compactRaw.includes(rowCompact))
    );
  });

  const containsUnique = Array.from(
    new Map(
      containsMatches.map((row) => [
        row.id,
        { id: row.id, name: String(row.name || "").trim() },
      ]),
    ).values(),
  );

  if (containsUnique.length === 1) {
    return {
      ok: false,
      code: "area_ambiguous",
      message:
        "Area individuata solo per somiglianza. Serve conferma esplicita prima del salvataggio.",
      candidates: containsUnique,
      availableAreas,
    };
  }

  if (containsUnique.length > 1) {
    return {
      ok: false,
      code: "area_ambiguous",
      message: "Area ambigua: più aree simili trovate per questo ristorante",
      candidates: containsUnique,
      availableAreas,
    };
  }

  return {
    ok: false,
    code: "area_not_found",
    message: "Area non valida per questo ristorante",
    availableAreas,
  };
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
    if (!sb) {
      return jsonError(
        "Server misconfigured: supabaseAdmin() returned null",
        500,
      );
    }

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

    const id = asString(body.id);
    const restaurant_id = asString(body.restaurant_id);
    const name = asString(body.name);
    const phoneRaw = asString(body.phone);
    const phone = phoneRaw ? normPhone(phoneRaw) : null;
    const date = normalizeDate(body.date);
    const time = normalizeTime(body.time);

    const email = asString(body.email);
    const areaInput = asString(body.area);
    const statusRaw = asString(body.status) || "confirmed";
    const status = ALLOWED_STATUS.has(statusRaw) ? statusRaw : "confirmed";

    const special_requests = asString(body.special_requests) || "";
    const notes = asString(body.notes) || "";
    const source = asString(body.source) || "admin_manage_update";
    const meta = typeof body.meta === "object" && body.meta ? body.meta : {};
    const overbooking_status = asString(body.overbooking_status) || null;

    const guests_adults = toNonNegativeInt(body.guests_adults);
    const guests_children = toNonNegativeInt(body.guests_children);

    const paxRaw =
      body.pax ?? ((guests_adults ?? 0) + (guests_children ?? 0));

    const paxNum = Number(paxRaw);
    const pax = Number.isFinite(paxNum) && paxNum > 0 ? Math.round(paxNum) : null;

    if (!id) return jsonError("id prenotazione mancante", 400);
    if (!restaurant_id) return jsonError("restaurant_id mancante", 400);
    if (!name) return jsonError("name mancante", 400);
    if (!phone) return jsonError("phone mancante", 400);
    if (phone.length < 6 || phone.length > 16) {
      return jsonError("phone non valido", 400);
    }
    if (!date) {
      return jsonError("date non valida (usa YYYY-MM-DD o DD/MM/YYYY)", 400);
    }
    if (!time) return jsonError("time non valida (usa HH:MM)", 400);
    if (!pax) return jsonError("pax non valido", 400);

    if (guests_adults !== null && guests_children !== null) {
      const recomputed = guests_adults + guests_children;
      if (recomputed > 0 && recomputed !== pax) {
        return jsonError(
          "Incoerenza tra pax e somma adulti+bambini",
          400,
          {
            debug: {
              pax,
              guests_adults,
              guests_children,
              recomputed,
            },
          },
        );
      }
    }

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
      //
    }

    const { data: existing, error: existingErr } = await sb
      .from("reservations")
      .select("id, restaurant_id, meta")
      .eq("id", id)
      .eq("restaurant_id", restaurant_id)
      .maybeSingle();

    if (existingErr) {
      return jsonError(
        existingErr.message || "Errore verifica prenotazione esistente",
        500,
        { code: existingErr.code },
      );
    }

    if (!existing) {
      return jsonError("Prenotazione non trovata per questo ristorante", 404);
    }

    let resolvedAreaId: string | null = null;
    let resolvedAreaName: string | null = null;
    let areaMatchedBy: "id" | "exact_name" | "alias" | null = null;

    if (areaInput) {
      const areaResolved = await resolveAreaForRestaurant({
        sb,
        restaurantId: restaurant_id,
        areaInput,
      });

      if (!areaResolved.ok) {
        return jsonError(areaResolved.message, 400, {
          code: areaResolved.code,
          availableAreas: areaResolved.availableAreas ?? [],
          candidates: areaResolved.candidates ?? [],
        });
      }

      resolvedAreaId = areaResolved.areaId;
      resolvedAreaName = areaResolved.areaName;
      areaMatchedBy = areaResolved.matchedBy;
    }

    const existingMeta =
      existing.meta && typeof existing.meta === "object" ? existing.meta : {};

    const updatePayload: any = {
      restaurant_id,
      name,
      email: email ?? null,
      phone,
      date,
      time,
      pax,
      guests_adults,
      guests_children,
      area: resolvedAreaId ?? null,
      area_id: resolvedAreaId ?? null,
      status,
      special_requests,
      notes,
      source,
      meta: {
        ...(existingMeta || {}),
        ...(meta || {}),
        area_resolution: areaInput
          ? {
              input: areaInput,
              resolved_area_id: resolvedAreaId,
              resolved_area_name: resolvedAreaName,
              matched_by: areaMatchedBy,
            }
          : null,
        updated_from: "api_reservations_update",
      },
      overbooking_status,
    };

    const { data: updated, error: updErr } = await sb
      .from("reservations")
      .update(updatePayload)
      .eq("id", id)
      .eq("restaurant_id", restaurant_id)
      .select("*")
      .single();

    if (updErr) {
      return jsonError(updErr.message || "Errore update reservations", 500, {
        code: updErr.code,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        reservation: updated,
        debug: {
          id,
          restaurant_id,
          authUserId,
          date,
          time,
          status,
          pax,
          area_input: areaInput,
          area_resolved_id: resolvedAreaId,
          area_resolved_name: resolvedAreaName,
          area_matched_by: areaMatchedBy,
        },
      },
      { status: 200 },
    );
  } catch (err: any) {
    console.error("POST /api/reservations/update error:", err);
    return jsonError(err?.message || "Server error", 500);
  }
}
