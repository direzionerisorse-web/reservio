// app/api/ai/operational/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { authorizeRestaurantRequest } from "@/lib/server/restaurant-request-auth";

type LiveNow = {
  dateIso: string;
  timeLabel: string;
  totalGuestsToday: number;
  totalReservationsToday: number;
  totalTables?: number;
  occupiedTables?: number;
  waitingCount?: number;
  waitingGuests?: number;
  specialNotes?: Array<{
    time?: string | null;
    area?: string | null;
    label: string;
    count: number;
  }>;
  hotAreas?: Array<{
    area: string;
    loadPercent: number;
    guests: number;
    reservations: number;
    occupiedTables?: number;
    totalTables?: number;
    signal?: "alta" | "media" | "monitorare";
  }>;
};

type ForecastNextHours = {
  windowHours: number;
  peakSlots?: Array<{
    time: string;
    expectedGuests: number;
    expectedReservations: number;
    loadPercent?: number;
    confidence?: number;
  }>;
  risk?: {
    noShowRisk?: number;
    overloadRisk?: number;
    confidence?: number;
  };
  suggestedActions?: Array<{
    title: string;
    reason?: string;
    action: {
      type: "navigate" | "open" | "none";
      target?: string;
      payload?: any;
    };
    safe: true;
  }>;
};

type LearningSnapshot = {
  feedback7d?: { up: number; down: number; neutral: number };
  patterns?: Array<{
    id: string;
    title: string;
    insight: string;
    confidence: number;
    seenCount: number;
    lastSeenAt?: string | null;
    scope?: {
      area?: string | null;
      daypart?: string | null;
      channel?: string | null;
    };
    suggestedActions?: Array<{
      title: string;
      action: {
        type: "navigate" | "open" | "none";
        target?: string;
        payload?: any;
      };
      safe: true;
    }>;
  }>;
};

type OperationalResponse = {
  live: LiveNow;
  forecast?: ForecastNextHours | null;
  learning?: LearningSnapshot | null;
  insights?: string[];
};

// Timezone “locale” (per ora: Europe/Rome)
const TZ = "Europe/Rome";
const DEFAULT_SLOT_CAPACITY = 240;

function getLocalISODate(tz = TZ): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function getLocalHHMM(tz = TZ): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());

  const hh = parts.find((p) => p.type === "hour")?.value ?? "00";
  const mm = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hh}:${mm}`;
}

function getTenantIdFromHeaders(req: Request): string | null {
  const h = req.headers;
  return (
    h.get("x-tenant-id") ||
    h.get("x-restaurant-id") ||
    h.get("x-restaurant") ||
    null
  );
}

function getReservationGuests(r: any): number {
  if (typeof r.pax === "number" && !Number.isNaN(r.pax) && r.pax > 0)
    return r.pax;
  const a =
    typeof r.adults === "number"
      ? r.adults
      : typeof r.guests_adults === "number"
        ? r.guests_adults
        : 0;
  const c =
    typeof r.children === "number"
      ? r.children
      : typeof r.guests_children === "number"
        ? r.guests_children
        : 0;
  const t = a + c;
  return t > 0 ? t : 1;
}

function isCancelledStatus(status: any): boolean {
  const st = String(status || "").toLowerCase();
  return st === "cancelled" || st === "canceled" || st === "no_show";
}

function safeLower(v: any) {
  return String(v || "").toLowerCase();
}

function isUuidLike(value: unknown): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || ""),
  );
}

async function tryQuery<T>(
  primary: () => Promise<{ data: T[] | null; error: any }>,
): Promise<T[]> {
  const a = await primary();
  if (!a.error) return (a.data || []) as T[];
  throw a.error;
}

async function tryOptionalQuery<T>(
  primary: () => Promise<{ data: T[] | null; error: any }>,
): Promise<T[]> {
  const a = await primary();
  if (!a.error) return (a.data || []) as T[];

  // Learning tables are additive. A tenant that has not enabled that layer
  // must still receive the live operational snapshot.
  console.warn("AI operational optional learning data unavailable", {
    code: a.error?.code || "unknown",
  });
  return [];
}

export async function GET(req: Request) {
  try {
    // Auth gate (coerente col tuo sistema cookie-based)
    const jar = await cookies();
    const token = jar.get("auth-token")?.value || "";
    const role = jar.get("user-role")?.value || "";

    if (!token)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (role && role !== "admin")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const tenantId = getTenantIdFromHeaders(req);
    if (!tenantId) {
      return NextResponse.json(
        {
          error: "Missing tenant",
          details: "x-tenant-id / x-restaurant-id richiesto",
        },
        { status: 400 },
      );
    }

    const authorization = await authorizeRestaurantRequest(
      new Request(req.url, {
        headers: { authorization: `Bearer ${token}` },
      }),
      tenantId,
    );
    if (!authorization.ok) {
      return NextResponse.json(
        { error: authorization.error },
        { status: authorization.status },
      );
    }

    const sb = authorization.database;

    const today = getLocalISODate();
    const nowHHMM = getLocalHHMM();

    // ---------
    // LIVE: reservations today
    // ---------
    const reservations = await tryQuery<any>(
      async () =>
        sb
          .from("reservations")
          .select(
            "id,date,time,pax,adults,children,guests_adults,guests_children,status,area,area_id,notes,special_requests,restaurant_id",
          )
          .eq("date", today)
          .eq("restaurant_id", tenantId),
    );

    const reservationsValid = reservations.filter(
      (r) => !isCancelledStatus(r.status),
    );

    const totalGuestsToday = reservationsValid.reduce(
      (sum, r) => sum + getReservationGuests(r),
      0,
    );
    const totalReservationsToday = reservationsValid.length;

    // ---------
    // LIVE: table_occupancy
    // ---------
    const occupancy = await tryQuery<any>(
      async () =>
        sb
          .from("table_occupancy")
          .select("id,status,area_id,restaurant_id")
          .eq("restaurant_id", tenantId),
    );

    const totalTables = occupancy.length;
    const occupiedTables = occupancy.filter((o) => {
      const st = safeLower(o.status);
      return st === "occupied" || st === "seated" || st === "busy";
    }).length;

    const areaTableCounts = new Map<
      string,
      { total: number; occupied: number }
    >();
    for (const table of occupancy) {
      const area = String(table.area_id || "").trim();
      if (!area) continue;
      const current = areaTableCounts.get(area) || { total: 0, occupied: 0 };
      current.total += 1;
      if (["occupied", "seated", "busy"].includes(safeLower(table.status))) {
        current.occupied += 1;
      }
      areaTableCounts.set(area, current);
    }

    // ---------
    // LIVE: waiting_list (con retry tenant)
    // ---------
    const waiting = await tryQuery<any>(
      async () =>
        sb
          .from("waiting_list")
          .select("id,party_size,status,reservation_date,restaurant_id")
          .eq("reservation_date", today)
          .eq("restaurant_id", tenantId),
    );

    const waitingValid = waiting
      .filter((w) => !["cancelled", "canceled"].includes(safeLower(w.status)));

    const waitingCount = waitingValid.length;
    const waitingGuests = waitingValid.reduce((sum, w) => {
      const n =
        typeof w.party_size === "number" && !Number.isNaN(w.party_size)
          ? w.party_size
          : 0;
      return sum + n;
    }, 0);

    // ---------
    // Special notes (oggi) - aggregazione keyword “operative”
    // ---------
    const specialNoteMap = new Map<string, number>();
    for (const r of reservationsValid) {
      const raw = `${r.notes || ""} ${r.special_requests || ""}`.toLowerCase();
      if (!raw.trim()) continue;
      if (raw.includes("compleann") || raw.includes("birthday"))
        specialNoteMap.set(
          "🎉 Compleanno",
          (specialNoteMap.get("🎉 Compleanno") || 0) + 1,
        );
      if (raw.includes("torta") || raw.includes("cake"))
        specialNoteMap.set(
          "🍰 Torta",
          (specialNoteMap.get("🍰 Torta") || 0) + 1,
        );
      if (raw.includes("passeggin"))
        specialNoteMap.set(
          "👶 Passeggino",
          (specialNoteMap.get("👶 Passeggino") || 0) + 1,
        );
      if (raw.includes("disab") || raw.includes("carrozzina"))
        specialNoteMap.set(
          "♿ Accessibilità",
          (specialNoteMap.get("♿ Accessibilità") || 0) + 1,
        );
      if (
        raw.includes("allerg") ||
        raw.includes("celiac") ||
        raw.includes("glutine") ||
        raw.includes("veg")
      )
        specialNoteMap.set(
          "⚠️ Allergie/Diete",
          (specialNoteMap.get("⚠️ Allergie/Diete") || 0) + 1,
        );
    }

    const specialNotes = Array.from(specialNoteMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);

    // ---------
    // Hot areas (oggi) - solo da reservations (senza storico)
    // ---------
    const areaNameById = new Map<string, string>();
    const areaConfigById = new Map<string, { maxTables: number }>();
    const areaRows = await tryOptionalQuery<any>(
      async () =>
        sb
          .from("restaurant_areas")
          .select("id,name,max_tables,restaurant_id")
          .eq("restaurant_id", tenantId),
    );
    for (const area of areaRows) {
      const id = String(area.id || "").trim();
      if (!id) continue;
      const name = String(area.name || "").trim();
      if (name) areaNameById.set(id, name);
      const maxTables = Number(area.max_tables);
      areaConfigById.set(id, {
        maxTables: Number.isFinite(maxTables) && maxTables > 0 ? maxTables : 0,
      });
    }

    const areaMap = new Map<
      string,
      {
        guests: number;
        reservations: number;
        occupiedTables: number;
        loadPercent: number;
      }
    >();
    for (const r of reservationsValid) {
      const area = String(r.area_id || r.area || "N/A").trim() || "N/A";
      const cur =
        areaMap.get(area) || {
          guests: 0,
          reservations: 0,
          occupiedTables: areaTableCounts.get(area)?.occupied || 0,
          loadPercent: 0,
        };
      cur.guests += getReservationGuests(r);
      cur.reservations += 1;
      const maxTables =
        areaConfigById.get(area)?.maxTables || areaTableCounts.get(area)?.total || 0;
      const guestLoad = (cur.guests / DEFAULT_SLOT_CAPACITY) * 100;
      const tableLoad = maxTables ? (cur.occupiedTables / maxTables) * 100 : 0;
      cur.loadPercent = Math.max(guestLoad, tableLoad);
      areaMap.set(area, cur);
    }

    const hotAreas = Array.from(areaMap.entries())
      .map(([area, v]) => ({
        area: areaNameById.get(area) || (isUuidLike(area) ? "Area non configurata" : area),
        guests: v.guests,
        reservations: v.reservations,
        loadPercent: Math.min(100, Math.round(v.loadPercent)),
        occupiedTables: v.occupiedTables,
        totalTables:
          areaConfigById.get(area)?.maxTables || areaTableCounts.get(area)?.total || undefined,
        signal:
          v.loadPercent >= 80
            ? ("alta" as const)
            : v.loadPercent >= 50
              ? ("media" as const)
              : ("monitorare" as const),
      }))
      .sort((a, b) => b.loadPercent - a.loadPercent)
      .slice(0, 6);

    const live: LiveNow = {
      dateIso: today,
      timeLabel: nowHHMM,
      totalGuestsToday,
      totalReservationsToday,
      totalTables,
      occupiedTables,
      waitingCount,
      waitingGuests,
      specialNotes,
      hotAreas,
    };

    // ---------
    // FORECAST: prossime ore (euristica “safe” su prenotazioni future di oggi)
    // ---------
    const windowHours = 4;
    const nowMinutes = (() => {
      const [h, m] = nowHHMM.split(":").map((x) => parseInt(x, 10));
      return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
    })();

    const slotAgg = new Map<string, { guests: number; reservations: number }>();
    for (const r of reservationsValid) {
      const t = String(r.time || "").slice(0, 5);
      if (!t) continue;
      const [hh, mm] = t.split(":").map((x) => parseInt(x, 10));
      const tMin =
        (Number.isFinite(hh) ? hh : 0) * 60 + (Number.isFinite(mm) ? mm : 0);

      // solo prossime N ore
      if (tMin < nowMinutes) continue;
      if (tMin > nowMinutes + windowHours * 60) continue;

      const cur = slotAgg.get(t) || { guests: 0, reservations: 0 };
      cur.guests += getReservationGuests(r);
      cur.reservations += 1;
      slotAgg.set(t, cur);
    }

    const peakSlots = Array.from(slotAgg.entries())
      .map(([time, v]) => ({
        time,
        expectedGuests: v.guests,
        expectedReservations: v.reservations,
        loadPercent: Math.min(
          100,
          Math.round((v.guests / DEFAULT_SLOT_CAPACITY) * 100),
        ),
        confidence: 0.65,
      }))
      .sort((a, b) => b.expectedGuests - a.expectedGuests)
      .slice(0, 6);

    const overloadRisk =
      peakSlots.length > 0
        ? Math.min(
            1,
            Math.max(...peakSlots.map((s) => (s.loadPercent ?? 0) / 100)),
          )
        : 0;

    const forecast: ForecastNextHours = {
      windowHours,
      peakSlots,
      risk: {
        overloadRisk,
        // no-show risk: per ora neutro (arriverà da patterns/feedback, non da UI storico)
        noShowRisk: 0.2,
        confidence: 0.5,
      },
      suggestedActions: [
        {
          title: "Apri tavoli (controllo saturazione)",
          reason:
            "Verifica rapidamente occupazione e cambi stato tavoli in tempo reale.",
          action: { type: "navigate", target: "tables" },
          safe: true,
        },
        {
          title: "Apri prenotazioni (gestione richieste)",
          reason:
            "Filtra e gestisci prenotazioni della giornata senza azioni irreversibili automatiche.",
          action: { type: "navigate", target: "reservations" },
          safe: true,
        },
      ],
    };

    // ---------
    // LEARNING: feedback7d + patterns attivi
    // ---------
    const msDay = 24 * 60 * 60 * 1000;
    const from7 = new Date(Date.now() - 7 * msDay).toISOString();

    const feedbackRows = await tryOptionalQuery<any>(
      async () =>
        sb
          .from("ops_ai_feedback")
          .select("id,restaurant_id,rating,created_at,channel,context_key")
          .eq("restaurant_id", tenantId)
          .gte("created_at", from7),
    );

    const fbFiltered = feedbackRows;

    let up = 0,
      down = 0,
      neutral = 0;
    for (const r of fbFiltered) {
      const v = typeof r.rating === "number" ? r.rating : 0;
      if (v > 0) up += 1;
      else if (v < 0) down += 1;
      else neutral += 1;
    }

    const patternsRows = await tryOptionalQuery<any>(
      async () =>
        sb
          .from("ops_director_patterns")
          .select(
            "id,restaurant_id,pattern_key,summary,count_seen,last_seen_at,last_recommendations,meta",
          )
          .eq("restaurant_id", tenantId)
          .order("last_seen_at", { ascending: false })
          .limit(8),
    );

    const patterns = patternsRows
      .map((p) => ({
        id: String(p.id),
        title: String(p.pattern_key || "Pattern"),
        insight: String(p.summary || ""),
        confidence:
          typeof (p.meta as any)?.confidence === "number"
            ? (p.meta as any).confidence
            : 0.5,
        seenCount: typeof p.count_seen === "number" ? p.count_seen : 0,
        lastSeenAt: p.last_seen_at ? String(p.last_seen_at) : null,
        scope:
          (p.meta as any)?.scope && typeof (p.meta as any).scope === "object"
            ? {
                area: (p.meta as any).scope.area ?? null,
                daypart: (p.meta as any).scope.daypart ?? null,
                channel: (p.meta as any).scope.channel ?? null,
              }
            : undefined,
        suggestedActions: Array.isArray(p.last_recommendations)
          ? (p.last_recommendations as any[]).slice(0, 4).map((a) => ({
              title: String(a?.title || "Azione"),
              action:
                a?.action && typeof a.action === "object"
                  ? a.action
                  : { type: "none" },
              safe: true as const,
            }))
          : undefined,
      }))
      .slice(0, 6);

    const learning: LearningSnapshot = {
      feedback7d: { up, down, neutral },
      patterns,
    };

    const resp: OperationalResponse = {
      live,
      forecast,
      learning,
    };

    return NextResponse.json(resp);
  } catch (err: any) {
    console.error("AI operational route error:", err);
    return NextResponse.json(
      {
        error: "Errore interno operational",
      },
      { status: 500 },
    );
  }
}
