// ============================================================================
//  WePax Ultra Advisor 2026
//  Lettura stato REALE del locale (NO LLM) + consigli intelligenti
//  Versione "anti-invenzione" corretta e blindata
// ============================================================================

import { supabase } from "@/lib/supabaseClient";

// ============================================================================
//  TIPI BASE
// ============================================================================

export type UltraGlobalStats = {
  totalReservations: number;
  totalPax: number;
  avgPaxPerRes: number;
  maxPaxSlot: number;
  busiestSlot: string | null;
};

export type UltraAreaStats = {
  area: string;
  reservations: number;
  pax: number;
  avgPax: number;
};

export type UltraSlotStats = {
  time: string;
  reservations: number;
  pax: number;
};

export type UltraWaitingListItem = {
  id: string;
  name: string | null;
  party_size: number | null;
  reservation_time: string | null;
};

export type UltraTableStatusItem = {
  table_number: number;
  status: string | null;
  capacity: number | null;
};

export type UltraAlert = {
  level: "info" | "warning" | "critical";
  title: string;
  message: string;
};

export type UltraRecommendation = {
  priority: "low" | "medium" | "high";
  title: string;
  message: string;
};

export type UltraMoodTag =
  | "calm"
  | "balanced"
  | "busy"
  | "rush_hour"
  | "overbook_risk";

export type UltraAdvisorState = {
  generatedAt: string;
  generatedAtHuman: string;
  date: string;
  weekdayLabel: string;
  global: UltraGlobalStats;
  areas: UltraAreaStats[];
  slots: UltraSlotStats[];
  waitingList: UltraWaitingListItem[];
  tableStatus: {
    total: number;
    free: number;
    occupied: number;
    blocked: number;
  };
  alerts: UltraAlert[];
  recommendations: UltraRecommendation[];
  moodTag: UltraMoodTag;
  markdown: string;
};

// ============================================================================
//  HELPERS BASE
// ============================================================================

function todayISO(): string {
  return new Date().toISOString().split("T")[0];
}

function formatDateHuman(date: Date): string {
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function weekdayLabel(dateISO: string): string {
  return new Intl.DateTimeFormat("it-IT", { weekday: "long" }).format(
    new Date(dateISO + "T12:00:00"),
  );
}

// ============================================================================
//  FETCH GREZZI DAL DB (NO restaurant_id per ora)
// ============================================================================

async function fetchReservationsForDate(date: string) {
  const { data, error } = await supabase
    .from("reservations")
    .select("id, name, time, pax, area, status")
    .eq("date", date);

  if (error) {
    console.error("advisorUltra.fetchReservationsForDate error:", error);
    return [];
  }

  return (data || []) as {
    id: string;
    name: string | null;
    time: string;
    pax: number;
    area: string | null;
    status: string | null;
  }[];
}

async function fetchAreas() {
  const { data, error } = await supabase
    .from("restaurant_areas")
    .select("id, name, max_tables")
    .order("name", { ascending: true });

  if (error) {
    console.error("advisorUltra.fetchAreas error:", error);
    return [];
  }

  return (data || []) as {
    id: string;
    name: string;
    max_tables: number | null;
  }[];
}

async function fetchTableOccupancy() {
  const { data, error } = await supabase
    .from("table_occupancy")
    .select("table_number, status, capacity");

  if (error) {
    console.error("advisorUltra.fetchTableOccupancy error:", error);
    return [];
  }

  return (data || []) as UltraTableStatusItem[];
}

async function fetchWaitingList() {
  const { data, error } = await supabase
    .from("waiting_list")
    .select("id, name, party_size, reservation_time")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("advisorUltra.fetchWaitingList error:", error);
    return [];
  }

  return (data || []) as UltraWaitingListItem[];
}

// ============================================================================
//  ANALISI STATISTICHE
// ============================================================================

function computeGlobalStats(
  reservations: Awaited<ReturnType<typeof fetchReservationsForDate>>,
): UltraGlobalStats {
  if (!reservations.length) {
    return {
      totalReservations: 0,
      totalPax: 0,
      avgPaxPerRes: 0,
      maxPaxSlot: 0,
      busiestSlot: null,
    };
  }

  const totalReservations = reservations.length;
  const totalPax = reservations.reduce((sum, r) => sum + (r.pax || 0), 0);
  const avgPaxPerRes = totalReservations > 0 ? totalPax / totalReservations : 0;

  // gruppa per orario
  const slotMap = new Map<string, number>();
  for (const r of reservations) {
    const key = r.time || "n/d";
    slotMap.set(key, (slotMap.get(key) || 0) + (r.pax || 0));
  }

  let busiestSlot: string | null = null;
  let maxPaxSlot = 0;
  for (const [slot, pax] of slotMap.entries()) {
    if (pax > maxPaxSlot) {
      maxPaxSlot = pax;
      busiestSlot = slot;
    }
  }

  return {
    totalReservations,
    totalPax,
    avgPaxPerRes,
    maxPaxSlot,
    busiestSlot,
  };
}

function computeAreaStats(
  reservations: Awaited<ReturnType<typeof fetchReservationsForDate>>,
): UltraAreaStats[] {
  const map = new Map<string, { reservations: number; pax: number }>();

  for (const r of reservations) {
    const raw = (r.area || "").trim();
    const area = raw !== "" ? raw : "Area non definita";

    if (!map.has(area)) {
      map.set(area, { reservations: 0, pax: 0 });
    }
    const agg = map.get(area)!;
    agg.reservations += 1;
    agg.pax += r.pax || 0;
  }

  const result: UltraAreaStats[] = [];
  for (const [area, agg] of map.entries()) {
    result.push({
      area,
      reservations: agg.reservations,
      pax: agg.pax,
      avgPax: agg.reservations ? agg.pax / agg.reservations : 0,
    });
  }

  // ordina per pax desc
  result.sort((a, b) => b.pax - a.pax);
  return result;
}

/**
 * Usa la tabella `restaurant_areas` (config) per:
 * - risolvere eventuali areaId -> areaName nelle prenotazioni
 * - includere anche aree configurate ma senza prenotazioni (0 pax)
 * - mantenere output stabile e completo
 */
function mergeAreaStatsWithConfig(
  stats: UltraAreaStats[],
  configAreas: Array<{ id: string; name: string }>,
): UltraAreaStats[] {
  if (!configAreas || configAreas.length === 0) return stats;

  const nameById = new Map<string, string>();
  const configNames = new Set<string>();

  for (const a of configAreas) {
    const id = (a?.id || "").trim();
    const name = (a?.name || "").trim();
    if (id && name) nameById.set(id, name);
    if (name) configNames.add(name);
  }

  // 1) normalizza label (se area nelle prenotazioni è un id)
  const normalized = stats.map((s) => ({
    ...s,
    area: nameById.get((s.area || "").trim()) ?? s.area,
  }));

  // 2) se più id puntano allo stesso nome, aggrega
  const agg = new Map<string, UltraAreaStats>();
  for (const s of normalized) {
    const key = (s.area || "").trim() || "Area non definita";
    const cur = agg.get(key);
    if (!cur) {
      agg.set(key, { ...s, area: key });
    } else {
      const reservations = (cur.reservations || 0) + (s.reservations || 0);
      const pax = (cur.pax || 0) + (s.pax || 0);
      agg.set(key, {
        area: key,
        reservations,
        pax,
        avgPax: reservations ? pax / reservations : 0,
      });
    }
  }

  // 3) aggiungi aree configurate mancanti (0 pax)
  for (const name of configNames) {
    if (!agg.has(name)) {
      agg.set(name, { area: name, reservations: 0, pax: 0, avgPax: 0 });
    }
  }

  const out = Array.from(agg.values());
  out.sort((a, b) => (b.pax || 0) - (a.pax || 0));
  return out;
}

function computeSlotStats(
  reservations: Awaited<ReturnType<typeof fetchReservationsForDate>>,
): UltraSlotStats[] {
  const map = new Map<string, { reservations: number; pax: number }>();

  for (const r of reservations) {
    const t = r.time || "n/d";
    if (!map.has(t)) {
      map.set(t, { reservations: 0, pax: 0 });
    }
    const agg = map.get(t)!;
    agg.reservations += 1;
    agg.pax += r.pax || 0;
  }

  const result: UltraSlotStats[] = [];
  for (const [time, agg] of map.entries()) {
    result.push({
      time,
      reservations: agg.reservations,
      pax: agg.pax,
    });
  }

  // ordina per ora (stringa HH:MM)
  result.sort((a, b) => a.time.localeCompare(b.time));
  return result;
}

function computeTableStatusSummary(tables: UltraTableStatusItem[]) {
  if (!tables.length) {
    return {
      total: 0,
      free: 0,
      occupied: 0,
      blocked: 0,
    };
  }

  let free = 0;
  let occupied = 0;
  let blocked = 0;

  for (const t of tables) {
    const s = (t.status || "").toLowerCase();
    if (s.includes("free")) free += 1;
    else if (s.includes("occ")) occupied += 1;
    else if (s.includes("block")) blocked += 1;
  }

  return {
    total: tables.length,
    free,
    occupied,
    blocked,
  };
}

// ============================================================================
//  ALERTS + RECOMMENDATIONS + MOOD
// ============================================================================

function buildAlerts(
  global: UltraGlobalStats,
  areas: UltraAreaStats[],
  slots: UltraSlotStats[],
  waitingList: UltraWaitingListItem[],
  tableSummary: {
    total: number;
    free: number;
    occupied: number;
    blocked: number;
  },
): UltraAlert[] {
  const alerts: UltraAlert[] = [];

  // Nessuna prenotazione
  if (global.totalReservations === 0) {
    alerts.push({
      level: "info",
      title: "Nessuna prenotazione per oggi",
      message:
        "La giornata risulta vuota. Potresti programmare comunicazioni marketing o controlli operativi.",
    });
    return alerts;
  }

  // Carico importante globale
  if (global.totalPax >= 220) {
    alerts.push({
      level: "critical",
      title: "Carico coperti molto alto",
      message:
        "Sei vicino alla saturazione di capacità. Controlla bene turni, tempi di cucina e coperture di sala.",
    });
  } else if (global.totalPax >= 180) {
    alerts.push({
      level: "warning",
      title: "Serata intensa",
      message:
        "La proiezione di coperti è alta. Prepara bene mise-en-place, staff turni e tavoli strategici.",
    });
  }

  // Slot sovraccarico
  if (slots.length > 0 && global.maxPaxSlot > 0 && global.busiestSlot) {
    const criticalSlot = slots.find((s) => s.time === global.busiestSlot);
    if (criticalSlot && criticalSlot.pax >= global.totalPax * 0.45) {
      alerts.push({
        level: "warning",
        title: `Picco forte alle ${criticalSlot.time}`,
        message:
          "Una fetta importante dei coperti è concentrata in quello slot. Valuta piccole diluizioni su orari vicini.",
      });
    }
  }

  // Aree sbilanciate
  if (areas.length >= 2) {
    const top = areas[0];
    const othersTotal = areas
      .slice(1)
      .reduce((sum, a) => sum + (a.pax || 0), 0);

    if (top.pax > 0 && othersTotal > 0 && top.pax >= othersTotal * 1.8) {
      alerts.push({
        level: "warning",
        title: `Area "${top.area}" molto più carica delle altre`,
        message:
          "La distribuzione tra le aree non è bilanciata. Potresti spostare qualche prenotazione in zone meno cariche.",
      });
    }
  }

  // Tavoli: blocchi eccessivi
  if (tableSummary.total > 0) {
    const blockedRatio = tableSummary.blocked / tableSummary.total;
    if (blockedRatio >= 0.4) {
      alerts.push({
        level: "warning",
        title: "Molti tavoli bloccati",
        message:
          "Hai una quota significativa di tavoli bloccati. Verifica se tutti sono davvero necessari.",
      });
    }
  }

  // Lista d’attesa presente
  if (waitingList.length > 0) {
    alerts.push({
      level: "info",
      title: "Lista d’attesa attiva",
      message: `Ci sono ${waitingList.length} gruppi in lista d’attesa. Pianifica bene i giri tavolo e le priorità.`,
    });
  }

  return alerts;
}

function buildRecommendations(
  global: UltraGlobalStats,
  areas: UltraAreaStats[],
  slots: UltraSlotStats[],
  waitingList: UltraWaitingListItem[],
  tableSummary: {
    total: number;
    free: number;
    occupied: number;
    blocked: number;
  },
): UltraRecommendation[] {
  const recs: UltraRecommendation[] = [];

  if (global.totalReservations === 0) {
    recs.push({
      priority: "medium",
      title: "Sfrutta la giornata calma",
      message:
        "Giornata senza prenotazioni: puoi dedicarti a formazione staff, foto per social, menu engineering o check di magazzino.",
    });
    return recs;
  }

  // 1) Gestione picco principale
  if (global.busiestSlot && global.maxPaxSlot > 0) {
    const ratio = global.totalPax > 0 ? global.maxPaxSlot / global.totalPax : 0;
    if (ratio >= 0.45) {
      recs.push({
        priority: "high",
        title: `Gestisci il picco delle ${global.busiestSlot}`,
        message:
          "Concentra i camerieri più esperti su quello slot, prepara in anticipo mise-en-place e piatti “veloci” per evitare code eccessive.",
      });
    } else if (ratio >= 0.3) {
      recs.push({
        priority: "medium",
        title: `Ottimizza il flusso intorno alle ${global.busiestSlot}`,
        message:
          "Suggerisci leggeri spostamenti di orario ai clienti flessibili e coordina cucina e sala su quella fascia.",
      });
    }
  }

  // 1b) Distribuzione per fascia (usa `slots` per consigli più concreti)
  if (slots && slots.length > 0) {
    const timeToMin = (t: string) => {
      const s = String(t || "").trim();
      const mm = s.match(/^(\d{1,2}):(\d{2})/);
      if (!mm) return 0;
      const h = Number(mm[1]);
      const m = Number(mm[2]);
      return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
    };

    const peak = slots.reduce(
      (best, s) => ((s.pax || 0) > (best.pax || 0) ? s : best),
      slots[0],
    );
    const totalSlotPax = slots.reduce((sum, s) => sum + (s.pax || 0), 0);
    const peakShare = totalSlotPax > 0 ? (peak.pax || 0) / totalSlotPax : 0;

    // Se un singolo slot concentra molto carico, suggerisci azioni operative mirate
    if (peak.time && peakShare >= 0.45 && (peak.pax || 0) >= 40) {
      recs.push({
        priority: "high",
        title: `Fascia critica ${peak.time}`,
        message:
          "Questa fascia concentra gran parte del carico. Prepara mise-en-place, coordina cucina/sala e anticipa le comande dei tavoli in arrivo.",
      });
    }

    // Se ci sono 2 picchi ravvicinati, avvisa sul rischio “doppia ondata”
    if (slots.length >= 3) {
      const sortedByPax = [...slots].sort(
        (a, b) => (b.pax || 0) - (a.pax || 0),
      );
      const p1 = sortedByPax[0];
      const p2 = sortedByPax[1];
      const gapMin = Math.abs(
        timeToMin(p1?.time || "") - timeToMin(p2?.time || ""),
      );

      if (
        p2 &&
        (p2.pax || 0) >= Math.max(20, (p1.pax || 0) * 0.75) &&
        gapMin > 0 &&
        gapMin <= 30
      ) {
        recs.push({
          priority: "medium",
          title: "Doppio picco ravvicinato",
          message:
            "Due fasce molto cariche a distanza ravvicinata possono creare coda in cucina e rallentare il turnover. Se possibile, scagliona arrivi e sincronizza i tempi di uscita.",
        });
      }
    }

    // Se esiste una “valle” tra due slot più carichi, suggerisci di usare quella fascia per richieste flessibili
    if (slots.length >= 4) {
      const byTime = [...slots].sort((a, b) =>
        String(a.time || "").localeCompare(String(b.time || "")),
      );
      for (let i = 1; i < byTime.length - 1; i++) {
        const prev = byTime[i - 1];
        const cur = byTime[i];
        const next = byTime[i + 1];
        if (
          (cur.pax || 0) <= 6 &&
          (prev.pax || 0) >= 18 &&
          (next.pax || 0) >= 18
        ) {
          recs.push({
            priority: "low",
            title: `Sfrutta la fascia ${cur.time}`,
            message:
              "C’è una fascia scarica tra due ondate. Proponila ai clienti flessibili o per spostare richieste last-minute, riducendo pressione sui picchi.",
          });
          break;
        }
      }
    }
  }
  // 2) Bilanciamento aree
  if (areas.length >= 2) {
    const top = areas[0];
    const bottom = areas[areas.length - 1];

    if (top.pax >= bottom.pax * 2 && bottom.pax > 0) {
      recs.push({
        priority: "medium",
        title: `Bilancia "${top.area}" con "${bottom.area}"`,
        message:
          "Quando arrivano nuove richieste o modifiche, proponi l’area meno carica come alternativa “consigliata” per mantenere servizio fluido.",
      });
    }
  }

  // 3) Tavoli: strategia su free / blocked
  if (tableSummary.total > 0) {
    const freeRatio = tableSummary.free / tableSummary.total;
    const blockedRatio = tableSummary.blocked / tableSummary.total;

    if (freeRatio <= 0.25 && tableSummary.free <= 5) {
      recs.push({
        priority: "high",
        title: "Pochi tavoli realmente liberi",
        message:
          "Valuta di sbloccare o accorpare tavoli nelle fasce meno richieste. Tieni pronti 1–2 tavoli “jolly” per emergenze e VIP.",
      });
    }

    if (blockedRatio >= 0.45) {
      recs.push({
        priority: "medium",
        title: "Rivedi tavoli bloccati",
        message:
          "Controlla se tutti i blocchi sono necessari. Alcuni tavoli potrebbero tornare disponibili in fasce non critiche.",
      });
    }
  }

  // 4) Lista d’attesa: strategie
  if (waitingList.length > 0) {
    const totalWaitPax = waitingList.reduce(
      (sum, w) => sum + (w.party_size || 0),
      0,
    );

    recs.push({
      priority: totalWaitPax >= 12 ? "high" : "medium",
      title: "Gestisci in modo proattivo la lista d’attesa",
      message:
        "Comunica ai gruppi un tempo stimato realistico, offri bevande d’attesa e libera più velocemente i tavoli con bassa permanenza.",
    });
  }

  // 5) Serata piena ma senza waiting-list
  if (global.totalPax >= 200 && waitingList.length === 0) {
    recs.push({
      priority: "medium",
      title: "Serata piena ma sotto controllo",
      message:
        "Mantieni comunicazione chiara tra sala e cucina, prevedi un referente unico che controlli dashboard, tavoli e lista arrivi.",
    });
  }

  // 6) Serata medio-tranquilla: focus qualità
  if (global.totalPax > 0 && global.totalPax <= 120) {
    recs.push({
      priority: "low",
      title: "Serata gestibile: punta sulla qualità",
      message:
        "Hai margine per fare upselling intelligente (vini, dessert) e curare ancora di più accoglienza e storytelling del locale.",
    });
  }

  return recs;
}

function inferMoodTag(
  global: UltraGlobalStats,
  waitingList: UltraWaitingListItem[],
  tableSummary: {
    total: number;
    free: number;
    occupied: number;
    blocked: number;
  },
): UltraMoodTag {
  if (global.totalPax === 0) return "calm";

  const wl = waitingList.length;
  const load = global.totalPax;
  const freeRatio =
    tableSummary.total > 0 ? tableSummary.free / tableSummary.total : 1;

  if (load <= 120 && wl === 0) return "balanced";
  if (load > 220 && wl > 0 && freeRatio < 0.25) return "overbook_risk";
  if (load >= 180) return "rush_hour";
  return "busy";
}

// ============================================================================
//  MARKDOWN GENERATION
// ============================================================================

function buildMarkdownFromState(state: UltraAdvisorState): string {
  const { date, weekdayLabel, generatedAtHuman, global, areas, slots } = state;

  const alerts = state.alerts;
  const recs = state.recommendations;
  const wl = state.waitingList;
  const table = state.tableStatus;

  const moodIconMap: Record<UltraMoodTag, string> = {
    calm: "🟢",
    balanced: "🟢",
    busy: "🟡",
    rush_hour: "🟠",
    overbook_risk: "🔴",
  };

  const moodLabelMap: Record<UltraMoodTag, string> = {
    calm: "Giornata tranquilla",
    balanced: "Carico equilibrato",
    busy: "Serata piena",
    rush_hour: "Picchi importanti",
    overbook_risk: "Rischio overbooking",
  };

  const moodIcon = moodIconMap[state.moodTag];
  const moodLabel = moodLabelMap[state.moodTag];

  let md = "";

  md += `## ${moodIcon} Situazione di oggi — ${weekdayLabel} ${date}\n`;
  md += `*Snapshot generato alle ${generatedAtHuman}*\n\n`;

  // GLOBAL
  md += `### 📊 Quadro generale\n`;
  md += `- Prenotazioni totali: **${global.totalReservations}**\n`;
  md += `- Coperti totali: **${global.totalPax}**\n`;
  md += `- Media coperti per prenotazione: **${global.avgPaxPerRes.toFixed(
    1,
  )}**\n`;
  if (global.busiestSlot) {
    md += `- Slot più carico: **${global.busiestSlot}** (${global.maxPaxSlot} pax)\n`;
  }
  md += `- Stato generale: **${moodLabel}**\n\n`;

  // AREE
  md += `### 🗺️ Distribuzione per area\n`;
  if (!areas.length) {
    md += "_Nessuna area con prenotazioni registrate._\n\n";
  } else {
    for (const a of areas) {
      md += `- **${a.area}** → ${a.pax} pax in ${a.reservations} prenotazioni (media ${a.avgPax.toFixed(
        1,
      )})\n`;
    }
    md += "\n";
  }

  // SLOT
  md += `### ⏰ Andamento per fascia oraria\n`;
  if (!slots.length) {
    md += "_Nessuna prenotazione su fasce orarie definite._\n\n";
  } else {
    for (const s of slots) {
      md += `- **${s.time}** → ${s.pax} pax in ${s.reservations} prenotazioni\n`;
    }
    md += "\n";
  }

  // TAVOLI
  md += `### 🪑 Tavoli\n`;
  if (table.total === 0) {
    md += "_Nessun tavolo configurato nella tabella `table_occupancy`._\n\n";
  } else {
    md += `- Totale tavoli: **${table.total}**\n`;
    md += `- Liberi: **${table.free}**\n`;
    md += `- Occupati: **${table.occupied}**\n`;
    md += `- Bloccati: **${table.blocked}**\n\n`;
  }

  // WAITING LIST
  md += `### ⏳ Lista d'attesa\n`;
  if (!wl.length) {
    md += "_Nessuno in lista d'attesa al momento._\n\n";
  } else {
    for (const w of wl) {
      md += `- ${w.name || "Ospite"} — ${w.party_size || "?"} pax (${
        w.reservation_time || "orario n/d"
      })\n`;
    }
    md += "\n";
  }

  // ALERT
  md += `### 🚨 Alert operativi\n`;
  if (!alerts.length) {
    md += "_Nessun alert critico al momento._\n\n";
  } else {
    for (const a of alerts) {
      const icon =
        a.level === "critical" ? "🔴" : a.level === "warning" ? "🟠" : "ℹ️";
      md += `- ${icon} **${a.title}** — ${a.message}\n`;
    }
    md += "\n";
  }

  // RECOMMENDATIONS
  md += `### 🎯 Consigli operativi per il ristoratore\n`;
  if (!recs.length) {
    md += "_Nessun consiglio specifico: situazione sotto controllo._\n";
  } else {
    for (const r of recs) {
      const icon =
        r.priority === "high" ? "🔥" : r.priority === "medium" ? "✨" : "💡";
      md += `- ${icon} **${r.title}**\n  → ${r.message}\n`;
    }
  }

  return md;
}

// ============================================================================
//  COSTRUTTORI PRINCIPALI
// ============================================================================

export async function buildAdvisorUltraState(options?: {
  date?: string;
  restaurantId?: string | null; // ignorato per ora, tenuto per futuro multi-tenant
}): Promise<UltraAdvisorState> {
  const date = options?.date || todayISO();
  const now = new Date();

  const [reservations, areas, tables, waitingList] = await Promise.all([
    fetchReservationsForDate(date),
    fetchAreas(),
    fetchTableOccupancy(),
    fetchWaitingList(),
  ]);

  const global = computeGlobalStats(reservations);
  const areaStats = mergeAreaStatsWithConfig(
    computeAreaStats(reservations),
    areas,
  );
  const slotStats = computeSlotStats(reservations);
  const tableSummary = computeTableStatusSummary(tables);

  const alerts = buildAlerts(
    global,
    areaStats,
    slotStats,
    waitingList,
    tableSummary,
  );
  const recommendations = buildRecommendations(
    global,
    areaStats,
    slotStats,
    waitingList,
    tableSummary,
  );
  const moodTag = inferMoodTag(global, waitingList, tableSummary);

  const generatedAt = now.toISOString();
  const generatedAtHuman = formatDateHuman(now);
  const weekday = weekdayLabel(date);

  const statePartial: Omit<UltraAdvisorState, "markdown"> = {
    generatedAt,
    generatedAtHuman,
    date,
    weekdayLabel: weekday,
    global,
    areas: areaStats,
    slots: slotStats,
    waitingList,
    tableStatus: tableSummary,
    alerts,
    recommendations,
    moodTag,
  };

  const markdown = buildMarkdownFromState({
    ...statePartial,
    markdown: "",
  });

  return {
    ...statePartial,
    markdown,
  };
}

/**
 * Usato dal route v7.
 * Restituisce direttamente la stringa markdown da mostrare in chat.
 */
export async function buildAdvisorUltraSnapshot(options?: {
  date?: string;
  restaurantId?: string | null;
}): Promise<string> {
  const state = await buildAdvisorUltraState(options);
  return state.markdown || buildMarkdownFromState(state);
}
