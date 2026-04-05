import { createClient } from "@supabase/supabase-js";

import {
  AssistantReply,
  buildReply,
} from "./1_core";

import { compactUiContextForMeta } from "./assistant_ui_context";
import type { AssistantUiContext } from "./assistant_nora_prompt";

export interface TodayAreaStats {
  name: string;
  totalTables: number;
  occupiedTables: number;
  freeTables: number;
  totalGuests: number;
  reservationsCount: number;
  loadPercent: number;
}

export interface TodaySlotStats {
  time: string;
  totalGuests: number;
  reservationsCount: number;
}

export interface TodaySpecialNote {
  time: string | null;
  area: string | null;
  pax: number;
  snippet: string;
}

export interface TodayOperationalStatus {
  dateIso: string;
  timeLabel: string;
  totalGuests: number;
  totalReservations: number;
  totalTables: number;
  occupiedTables: number;
  waitingCount: number;
  waitingGuests: number;
  areas: TodayAreaStats[];
  slots: TodaySlotStats[];
  specialNotes: TodaySpecialNote[];
  issues: string[];
}

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";

const SUPABASE_SERVICE =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE ||
  "";

function sbAdmin() {
  if (!SUPABASE_URL) throw new Error("Missing SUPABASE_URL");
  if (!SUPABASE_SERVICE) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY");
  return createClient(SUPABASE_URL, SUPABASE_SERVICE, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function sbAdminOrNull() {
  try {
    return sbAdmin();
  } catch {
    return null;
  }
}

function getLocalISODate(d: Date = new Date()): string {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

export function getReservationGuests(r: any): number {
  if (typeof r.pax === "number" && !Number.isNaN(r.pax) && r.pax > 0) {
    return r.pax;
  }

  const guestsAdults =
    typeof r.guests_adults === "number" ? r.guests_adults : (r.adults ?? 0);
  const guestsChildren =
    typeof r.guests_children === "number"
      ? r.guests_children
      : (r.children ?? 0);

  const total = guestsAdults + guestsChildren;
  if (total > 0) return total;

  return 1;
}

export async function getTodayOperationalStatus(
  restaurantId?: string | null,
): Promise<TodayOperationalStatus> {
  const fallbackNow = new Date();
  const fallbackDateIso = getLocalISODate(fallbackNow);
  const fallbackTimeLabel = `${String(fallbackNow.getHours()).padStart(2, "0")}:${String(fallbackNow.getMinutes()).padStart(2, "0")}`;

  const fallback = (issues: string[]): TodayOperationalStatus => ({
    dateIso: fallbackDateIso,
    timeLabel: fallbackTimeLabel,
    totalGuests: 0,
    totalReservations: 0,
    totalTables: 0,
    occupiedTables: 0,
    waitingCount: 0,
    waitingGuests: 0,
    areas: [],
    slots: [],
    specialNotes: [],
    issues,
  });

  const sb = sbAdminOrNull();
  if (!sb) {
    return fallback([
      "Dati operativi del giorno non disponibili in questo momento.",
    ]);
  }

  try {
    const now = new Date();
    const dateIso = getLocalISODate(now);
    const timeLabel = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const issues: string[] = [];

    let areasQ = sb.from("restaurant_areas").select("id, name, max_tables");

    if (restaurantId) areasQ = areasQ.eq("restaurant_id", restaurantId);

    const { data: areasRaw, error: areasErr } = await areasQ;

    if (areasErr) {
      console.warn("getTodayOperationalStatus areas error:", areasErr.message);
      issues.push("Errore nel caricamento delle aree.");
    }

    const areaIdMap = new Map<
      string,
      { name: string; maxTables: number | null }
    >();
    const areaNameMap = new Map<
      string,
      { id: string; name: string; maxTables: number | null }
    >();

    (areasRaw || []).forEach((a: any) => {
      const maxTables =
        typeof a.max_tables === "number" && a.max_tables > 0 ? a.max_tables : 0;
      areaIdMap.set(a.id, { name: a.name, maxTables });
      areaNameMap.set(a.name.toLowerCase().trim(), {
        id: a.id,
        name: a.name,
        maxTables,
      });
    });

    const totalTables = (areasRaw || []).reduce(
      (sum: number, a: any) =>
        sum +
        (typeof a.max_tables === "number" && a.max_tables > 0 ? a.max_tables : 0),
      0,
    );

    let resQ = sb
      .from("reservations")
      .select(
        "id, name, date, time, pax, status, area, notes, special_requests, guests_adults, guests_children, adults, children, table_number",
      )
      .eq("date", dateIso);

    if (restaurantId) resQ = resQ.eq("restaurant_id", restaurantId);

    const { data: reservationsRaw, error: resErr } = await resQ;

    if (resErr) {
      console.warn(
        "getTodayOperationalStatus reservations error:",
        resErr.message,
      );
      issues.push("Errore nel caricamento delle prenotazioni.");
    }

    const reservations = (reservationsRaw || []).filter((r: any) => {
      const status = (r.status || "").toLowerCase();
      return (
        status !== "cancelled" && status !== "canceled" && status !== "no_show"
      );
    });

    let occQ = sb
      .from("table_occupancy")
      .select("id, table_number, area_id, status, guests_count");

    if (restaurantId) occQ = occQ.eq("restaurant_id", restaurantId);

    const { data: occupancyRaw, error: occErr } = await occQ;

    if (occErr) {
      console.warn(
        "getTodayOperationalStatus table_occupancy error:",
        occErr.message,
      );
      issues.push("Errore nel caricamento dello stato tavoli.");
    }

    const occupiedRows = (occupancyRaw || []).filter(
      (o: any) => (o.status || "").toLowerCase() === "occupied",
    );

    let waitQ = sb
      .from("waiting_list")
      .select("id, party_size, status")
      .eq("reservation_date", dateIso);

    if (restaurantId) waitQ = waitQ.eq("restaurant_id", restaurantId);

    const { data: waitingRaw, error: waitErr } = await waitQ;

    if (waitErr) {
      console.warn(
        "getTodayOperationalStatus waiting_list error:",
        waitErr.message,
      );
      issues.push("Errore nel caricamento della lista d'attesa.");
    }

    const waitingValid = (waitingRaw || []).filter((w: any) => {
      const status = (w.status || "").toLowerCase();
      return status !== "cancelled" && status !== "canceled";
    });

    const waitingCount = waitingValid.length;
    const waitingGuests = waitingValid.reduce(
      (sum: number, w: any) =>
        sum +
        (typeof w.party_size === "number" && !Number.isNaN(w.party_size)
          ? w.party_size
          : 0),
      0,
    );

    const areaStatsMap = new Map<string, TodayAreaStats>();

    function ensureAreaStats(
      areaNameRaw: string | null | undefined,
    ): TodayAreaStats {
      const name = (areaNameRaw && String(areaNameRaw).trim()) || "N/A";
      const key = name.toLowerCase();
      const existing = areaStatsMap.get(key);
      if (existing) return existing;

      const fromAreas = areaNameMap.get(key);
      const totalTablesForArea = fromAreas?.maxTables || 0;

      const created: TodayAreaStats = {
        name: fromAreas?.name || name,
        totalTables: totalTablesForArea,
        occupiedTables: 0,
        freeTables: totalTablesForArea,
        totalGuests: 0,
        reservationsCount: 0,
        loadPercent: 0,
      };

      areaStatsMap.set(key, created);
      return created;
    }

    const slotMap = new Map<string, TodaySlotStats>();
    const specialNotes: TodaySpecialNote[] = [];

    for (const r of reservations) {
      const guests = getReservationGuests(r);
      const areaStats = ensureAreaStats(r.area);

      areaStats.totalGuests += guests;
      areaStats.reservationsCount += 1;

      const time = (r.time || "").slice(0, 5);
      if (time) {
        const slotExisting = slotMap.get(time) || {
          time,
          totalGuests: 0,
          reservationsCount: 0,
        };
        slotExisting.totalGuests += guests;
        slotExisting.reservationsCount += 1;
        slotMap.set(time, slotExisting);
      }

      const noteText = ((r.notes || "") + " " + (r.special_requests || "")).toLowerCase();

      const keywords = [
        "compleanno",
        "birthday",
        "torta",
        "candeline",
        "anniversario",
        "disabile",
        "carrozzina",
        "passeggino",
        "allergia",
        "allergico",
        "celiaco",
        "vegano",
        "senza glutine",
      ];

      const matched = keywords.find((k) => noteText.includes(k));
      if (matched) {
        specialNotes.push({
          time: time || null,
          area: r.area || null,
          pax: guests,
          snippet:
            (r.notes || r.special_requests || "").slice(0, 120) || matched,
        });
      }
    }

    for (const o of occupiedRows) {
      const areaInfo = areaIdMap.get(o.area_id);
      const areaStats = ensureAreaStats(areaInfo?.name || "N/A");
      areaStats.occupiedTables += 1;
    }

    let occupiedTablesTotal = 0;

    for (const stats of areaStatsMap.values()) {
      if (stats.totalTables > 0) {
        stats.freeTables = Math.max(0, stats.totalTables - stats.occupiedTables);
        stats.loadPercent = Math.round(
          (stats.occupiedTables / stats.totalTables) * 100,
        );
      } else {
        stats.freeTables = 0;
        stats.loadPercent = 0;
      }

      occupiedTablesTotal += stats.occupiedTables;
    }

    const areas: TodayAreaStats[] = Array.from(areaStatsMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );

    const slots: TodaySlotStats[] = Array.from(slotMap.values()).sort((a, b) =>
      a.time.localeCompare(b.time),
    );

    const totalGuests = reservations.reduce(
      (sum: number, r: any) => sum + getReservationGuests(r),
      0,
    );

    const totalReservations = reservations.length;

    const globalLoad =
      totalTables > 0 ? Math.round((occupiedTablesTotal / totalTables) * 100) : 0;

    if (globalLoad >= 90) {
      issues.push(
        `Carico globale molto alto (${globalLoad}%). Valuta di bloccare nuove prenotazioni nelle fasce centrali e spostare su orari esterni.`,
      );
    } else if (globalLoad >= 70) {
      issues.push(
        `Carico globale sostenuto (${globalLoad}%). Meglio proporre orari meno affollati per le nuove richieste.`,
      );
    }

    if (slots.length > 0) {
      const busiest = [...slots].sort((a, b) => b.totalGuests - a.totalGuests)[0];

      if (busiest.totalGuests >= 40) {
        issues.push(
          `La fascia più carica è alle ${busiest.time} con ${busiest.totalGuests} ospiti. Prova a distribuire le nuove prenotazioni sugli orari vicini.`,
        );
      }
    }

    return {
      dateIso,
      timeLabel,
      totalGuests,
      totalReservations,
      totalTables,
      occupiedTables: occupiedTablesTotal,
      waitingCount,
      waitingGuests,
      areas,
      slots,
      specialNotes,
      issues,
    };
  } catch (err) {
    console.warn("getTodayOperationalStatus error (ignored):", err);
    return fallback([
      "Dati operativi del giorno non disponibili in questo momento.",
    ]);
  }
}

export function buildTodayStatusReply(
  status: TodayOperationalStatus,
  uiContext?: AssistantUiContext | null,
): AssistantReply {
  let dateLabel = status.dateIso;
  try {
    const d = new Date(status.dateIso + "T00:00:00");
    dateLabel = d.toLocaleDateString("it-IT", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  } catch {
    //
  }

  const globalLoad =
    status.totalTables > 0
      ? Math.round((status.occupiedTables / status.totalTables) * 100)
      : 0;

  const lines: string[] = [];

  lines.push(
    `Ecco la situazione operativa di **oggi** aggiornata alle **${status.timeLabel}**.\n`,
  );
  lines.push(
    `## 📊 Situazione del locale — ${dateLabel}\n` +
      `*(snapshot alle **${status.timeLabel}**)*\n`,
  );

  lines.push(`### 👥 Riepilogo generale`);
  lines.push(`| Voce | Valore |`);
  lines.push(`|------|--------|`);
  lines.push(`| Ospiti previsti oggi | **${status.totalGuests}** |`);
  lines.push(`| Prenotazioni totali | **${status.totalReservations}** |`);
  lines.push(
    `| Tavoli occupati (totale) | **${status.occupiedTables} / ${status.totalTables}** |`,
  );
  lines.push(`| Carico globale sala | **${globalLoad}%** |`);
  if (status.waitingCount > 0) {
    lines.push(
      `| Lista d'attesa | **${status.waitingCount} richieste / ${status.waitingGuests} ospiti** |`,
    );
  }
  lines.push("");

  lines.push(`### 🧩 Aree del locale`);

  if (!status.areas.length) {
    lines.push("Nessuna area configurata al momento.");
  } else {
    for (const a of status.areas) {
      const loadBadge =
        a.loadPercent >= 90
          ? "🟥"
          : a.loadPercent >= 70
            ? "🟧"
            : a.loadPercent > 0
              ? "🟩"
              : "⬜";

      lines.push(
        `#### ${loadBadge} ${a.name}\n` +
          `- Coperti di oggi: **${a.totalGuests}**\n` +
          `- Prenotazioni: **${a.reservationsCount}**\n` +
          `- Tavoli occupati: **${a.occupiedTables} / ${a.totalTables}** (liberi: **${a.freeTables}**)\n` +
          `- Carico tavoli: **${a.loadPercent}%**\n`,
      );
    }
  }

  lines.push(`### 🕒 Andamento per fascia oraria`);

  if (!status.slots.length) {
    lines.push("Nessuna prenotazione registrata per oggi.");
  } else {
    lines.push(`| Fascia oraria | Ospiti | Prenotazioni |`);
    lines.push(`|--------------|--------|--------------|`);
    for (const s of status.slots) {
      lines.push(
        `| ${s.time} | **${s.totalGuests}** | **${s.reservationsCount}** |`,
      );
    }
  }

  lines.push(`\n### 🎂 Note operative speciali`);
  if (!status.specialNotes.length) {
    lines.push("Nessuna nota speciale rilevata nelle prenotazioni.");
  } else {
    for (const n of status.specialNotes) {
      const timePart = n.time ? `alle **${n.time}**` : "orario N/D";
      const areaPart = n.area ? `in **${n.area}**` : "area N/D";
      lines.push(`- ${timePart}, ${areaPart}, ${n.pax} pax → ${n.snippet}`);
    }
  }

  lines.push(`\n### ⚠️ Criticità e raccomandazioni`);
  if (!status.issues.length) {
    lines.push(
      "Nessuna criticità particolare al momento. Puoi continuare a distribuire le prenotazioni in modo equilibrato tra le fasce orarie.",
    );
  } else {
    for (const issue of status.issues) {
      lines.push(`- ${issue}`);
    }
  }

  const answer = lines.join("\n");

  return buildReply(answer, { type: "none" }, {
    todayStatus: status,
    uiContext: compactUiContextForMeta(uiContext),
  });
}