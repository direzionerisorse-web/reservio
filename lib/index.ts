// ============================================================
// COMPLETE RESERVATION MANAGEMENT SYSTEM (PATCHED v1.1)
// Prenotazioni + Tavoli + Notifiche + Groq AI
// ✅ FIXES: UUID Validation + RLS Policy Ready
// ============================================================

import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

// ============================================================
// TYPES & INTERFACES
// ============================================================

type CommandType =
  | "create_reservation"
  | "view_reservations"
  | "stats_area"
  | "stats_slot"
  | "search_client"
  | "cancel_reservation"
  | "modify_reservation"
  | "table_status"
  | "client_history"
  | "create_table"
  | "delete_table"
  | "merge_tables"
  | "split_tables"
  | "move_reservation"
  | "horseshoe_layout"
  | "block_table"
  | "unblock_table"
  | "get_alerts"
  | "generate_report"
  | "unknown";

interface Command {
  type: CommandType;
  params: Record<string, any>;
  confidence: number;
}

interface GroqMessage {
  role: "user" | "system";
  content: string;
}

interface AlertNotification {
  id: string;
  type: "warning" | "critical" | "info";
  title: string;
  message: string;
  timestamp: Date;
}

interface TableOccupancy {
  id: string;
  table_number: number;
  area_id: string;
  status: string; // 'available' | 'occupied' | 'blocked' | 'reserved'
  current_reservation_id?: string;
  check_in_time?: string;
  estimated_check_out?: string;
  actual_check_out?: string;
  guests_count?: number;
  capacity: number;
  created_at?: string;
  updated_at?: string;
}

// ============================================================
// UTILITY: UUID VALIDATION (NEW - FIX #3)
// ============================================================

/**
 * ✅ VALIDATE UUID FORMAT
 * Prevents: "invalid input syntax for type uuid"
 */
function isValidUUID(id: string): boolean {
  if (!id || typeof id !== "string") return false;
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id.trim());
}

/**
 * ✅ GENERATE VALID UUID IF NEEDED
 */
function generateUUID(): string {
  const c = (globalThis as any)?.crypto;
  return c?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
}

// ============================================================
// NOTIFICATION SYSTEM
// ============================================================

class NotificationManager {
  private alerts: AlertNotification[] = [];

  addAlert(
    type: "warning" | "critical" | "info",
    title: string,
    message: string,
  ): AlertNotification {
    const alert: AlertNotification = {
      id: `alert_${generateUUID()}`,
      type,
      title,
      message,
      timestamp: new Date(),
    };
    this.alerts.push(alert);
    console.log(`[${type.toUpperCase()}] ${title}: ${message}`);
    return alert;
  }

  getAlerts(filter?: "warning" | "critical" | "info"): AlertNotification[] {
    if (filter) return this.alerts.filter((a) => a.type === filter);
    return this.alerts;
  }

  clearAlerts() {
    this.alerts = [];
  }

  formatAlertMessage(): string {
    if (!this.alerts.length) return "✅ Nessun alert critico";
    let msg = `🚨 Avvisi e Notifiche (${this.alerts.length})\n\n`;
    const critical = this.alerts.filter((a) => a.type === "critical");
    const warnings = this.alerts.filter((a) => a.type === "warning");
    const info = this.alerts.filter((a) => a.type === "info");

    if (critical.length) {
      msg += `🔴 CRITICI (${critical.length}):\n`;
      critical.forEach((a) => (msg += `• ${a.title}: ${a.message}\n`));
      msg += "\n";
    }

    if (warnings.length) {
      msg += `🟡 AVVISI (${warnings.length}):\n`;
      warnings.forEach((a) => (msg += `• ${a.title}: ${a.message}\n`));
      msg += "\n";
    }

    if (info.length) {
      msg += `ℹ️ INFO (${info.length}):\n`;
      info.slice(0, 3).forEach((a) => (msg += `• ${a.title}\n`));
    }

    return msg;
  }
}

export const notificationManager = new NotificationManager();

// ============================================================
// TABLE FUNCTIONS (table_occupancy)
// ============================================================

export async function createTable(
  tableNumber: number,
  capacity: number,
  areaId: string,
): Promise<string> {
  const { data: existing } = await supabase
    .from("table_occupancy")
    .select("id")
    .eq("table_number", tableNumber);

  if (existing?.length) {
    notificationManager.addAlert(
      "warning",
      "Tavolo duplicato",
      `Tavolo ${tableNumber} esiste già`,
    );
    return `❌ Tavolo ${tableNumber} esiste già`;
  }

  const { error } = await supabase.from("table_occupancy").insert([
    {
      table_number: tableNumber,
      capacity,
      area_id: areaId,
      status: "available",
      guests_count: 0,
    },
  ]);

  if (error) {
    notificationManager.addAlert(
      "critical",
      "Errore creazione tavolo",
      error.message,
    );
    return `❌ Errore: ${error.message}`;
  }

  notificationManager.addAlert(
    "info",
    "Tavolo creato",
    `Tavolo ${tableNumber} (${capacity} posti)`,
  );
  return `✅ Tavolo ${tableNumber} creato!\n• Capacità: ${capacity} posti`;
}

export async function deleteTable(tableNumber: number): Promise<string> {
  const { data: occupied } = await supabase
    .from("table_occupancy")
    .select("id")
    .eq("table_number", tableNumber)
    .eq("status", "occupied");

  if (occupied?.length) {
    notificationManager.addAlert(
      "warning",
      "Impossibile eliminare tavolo",
      `Tavolo ${tableNumber} è occupato`,
    );
    return `⚠️ Tavolo ${tableNumber} è occupato. Libera prima.`;
  }

  const { error } = await supabase
    .from("table_occupancy")
    .delete()
    .eq("table_number", tableNumber);

  if (error) {
    notificationManager.addAlert(
      "critical",
      "Errore eliminazione tavolo",
      error.message,
    );
    return `❌ Errore: ${error.message}`;
  }

  notificationManager.addAlert(
    "info",
    "Tavolo eliminato",
    `Tavolo ${tableNumber}`,
  );
  return `✅ Tavolo ${tableNumber} eliminato!`;
}

export async function mergeTables(
  table1: number,
  table2: number,
): Promise<string> {
  const { data: tables, error } = await supabase
    .from("table_occupancy")
    .select("*")
    .in("table_number", [table1, table2]);

  if (error || !tables || tables.length !== 2) {
    return "❌ Uno o entrambi i tavoli non trovati";
  }

  const newCapacity = tables[0].capacity + tables[1].capacity;
  const mergedNumber = Math.min(table1, table2);

  const { error: updateError } = await supabase
    .from("table_occupancy")
    .update({ capacity: newCapacity, status: "available" })
    .eq("table_number", mergedNumber);

  if (updateError) {
    notificationManager.addAlert(
      "critical",
      "Errore fusione tavoli",
      updateError.message,
    );
    return `❌ Errore: ${updateError.message}`;
  }

  await supabase
    .from("table_occupancy")
    .delete()
    .eq("table_number", Math.max(table1, table2));

  notificationManager.addAlert(
    "info",
    "Tavoli fusi",
    `Tavoli ${table1} + ${table2} = Tavolo ${mergedNumber} (${newCapacity} posti)`,
  );

  return (
    `✅ Tavoli fusi!\n\n` +
    `• Tavolo ${table1} + Tavolo ${table2} = Tavolo ${mergedNumber}\n` +
    `• Nuova capacità: ${newCapacity} posti`
  );
}

export async function splitTable(
  tableNumber: number,
  newCapacity1: number,
  newCapacity2: number,
): Promise<string> {
  const { data: table, error } = await supabase
    .from("table_occupancy")
    .select("*")
    .eq("table_number", tableNumber)
    .single();

  if (error || !table) return `❌ Tavolo ${tableNumber} non trovato`;

  if (newCapacity1 + newCapacity2 > table.capacity) {
    notificationManager.addAlert(
      "warning",
      "Split tavolo non valido",
      "Capacità totale supera quella originale",
    );
    return `❌ La somma delle nuove capacità (${newCapacity1 + newCapacity2}) supera l'originale (${table.capacity})`;
  }

  const maxTableNum =
    (
      await supabase
        .from("table_occupancy")
        .select("table_number")
        .order("table_number", { ascending: false })
        .limit(1)
    ).data?.[0]?.table_number || 0;

  const newTableNumber = maxTableNum + 1;

  await supabase
    .from("table_occupancy")
    .update({ capacity: newCapacity1, status: "available" })
    .eq("table_number", tableNumber);

  await supabase.from("table_occupancy").insert([
    {
      table_number: newTableNumber,
      capacity: newCapacity2,
      area_id: table.area_id,
      status: "available",
      guests_count: 0,
    },
  ]);

  notificationManager.addAlert(
    "info",
    "Tavolo diviso",
    `Tavolo ${tableNumber} → Tavoli ${tableNumber} (${newCapacity1}) + ${newTableNumber} (${newCapacity2})`,
  );

  return (
    `✅ Tavolo diviso!\n\n` +
    `• Tavolo ${tableNumber}: ${newCapacity1} posti\n` +
    `• Tavolo ${newTableNumber}: ${newCapacity2} posti`
  );
}

export async function setTableAvailable(tableNumber: number): Promise<string> {
  const { error } = await supabase
    .from("table_occupancy")
    .update({
      status: "available",
      current_reservation_id: null,
      actual_check_out: new Date().toISOString(),
      guests_count: 0,
    })
    .eq("table_number", tableNumber);

  if (error) {
    notificationManager.addAlert(
      "critical",
      "Errore sblocca tavolo",
      error.message,
    );
    return `❌ Errore: ${error.message}`;
  }

  notificationManager.addAlert(
    "info",
    "Tavolo disponibile",
    `Tavolo ${tableNumber}`,
  );
  return `✅ Tavolo ${tableNumber} è ora disponibile!`;
}

export async function setTableUnavailable(
  tableNumber: number,
  reason: string,
): Promise<string> {
  const { error } = await supabase
    .from("table_occupancy")
    .update({ status: "blocked" })
    .eq("table_number", tableNumber);

  if (error) {
    notificationManager.addAlert(
      "critical",
      "Errore blocca tavolo",
      error.message,
    );
    return `❌ Errore: ${error.message}`;
  }

  notificationManager.addAlert(
    "warning",
    "Tavolo indisponibile",
    `Tavolo ${tableNumber}: ${reason}`,
  );
  return `✅ Tavolo ${tableNumber} bloccato (${reason})`;
}

export async function moveReservationToTable(
  reservationId: string,
  newTableNumber: number,
): Promise<string> {
  const { data: reservation, error: resError } = await supabase
    .from("reservations")
    .select("*")
    .eq("id", reservationId)
    .single();

  if (resError || !reservation) return "❌ Prenotazione non trovata";

  const { data: table, error: tableError } = await supabase
    .from("table_occupancy")
    .select("*")
    .eq("table_number", newTableNumber)
    .single();

  if (tableError || !table) return `❌ Tavolo ${newTableNumber} non trovato`;

  if (table.capacity < reservation.pax) {
    notificationManager.addAlert(
      "warning",
      "Tavolo insufficiente",
      `Tavolo ${newTableNumber} ha ${table.capacity} posti, richiesti ${reservation.pax}`,
    );
    return `❌ Tavolo ${newTableNumber} non ha abbastanza posti (${table.capacity} < ${reservation.pax})`;
  }

  if (reservation.table_number) {
    await supabase
      .from("table_occupancy")
      .update({ status: "available", current_reservation_id: null })
      .eq("table_number", reservation.table_number);
  }

  const { error: updateError } = await supabase
    .from("reservations")
    .update({ table_number: newTableNumber })
    .eq("id", reservationId);

  if (updateError) {
    notificationManager.addAlert(
      "critical",
      "Errore spostamento prenotazione",
      updateError.message,
    );
    return `❌ Errore: ${updateError.message}`;
  }

  await supabase
    .from("table_occupancy")
    .update({
      status: "occupied",
      current_reservation_id: reservationId,
      check_in_time: new Date().toISOString(),
      guests_count: reservation.pax,
    })
    .eq("table_number", newTableNumber);

  notificationManager.addAlert(
    "info",
    "Prenotazione spostata",
    `${reservation.name}: Tavolo ${reservation.table_number || "?"} → Tavolo ${newTableNumber}`,
  );

  return (
    `✅ Prenotazione spostata!\n\n` +
    `👤 Cliente: ${reservation.name}\n` +
    `🪑 Tavolo: ${newTableNumber} (${table.capacity} posti)\n` +
    `👥 Ospiti: ${reservation.pax}`
  );
}

export async function handleTableStatus(params: any): Promise<string> {
  let query = supabase.from("table_occupancy").select("*");

  if (params.area) {
    const { data: areaData } = await supabase
      .from("restaurant_areas")
      .select("id")
      .ilike("name", `%${params.area}%`)
      .limit(1);

    if (areaData?.length) {
      query = query.eq("area_id", areaData[0].id);
    }
  }

  const { data, error } = await query;

  if (error || !data?.length)
    return `🪑 Nessun tavolo${params.area ? ` in ${params.area}` : ""}`;

  const available = data.filter(
    (t: TableOccupancy) => t.status === "available",
  ).length;
  const occupied = data.filter(
    (t: TableOccupancy) => t.status === "occupied",
  ).length;
  const blocked = data.filter(
    (t: TableOccupancy) => t.status === "blocked",
  ).length;

  let msg = `🪑 Stato Tavoli${params.area ? ` - ${params.area}` : ""}\n\n`;
  msg += `✅ Disponibili: ${available}\n`;
  msg += `🟢 Occupati: ${occupied}\n`;
  msg += `🔴 Bloccati: ${blocked}\n`;
  msg += `📊 Totale: ${data.length}\n\n`;
  msg += `📋 Dettagli:\n`;

  data.forEach((table: TableOccupancy) => {
    const statusIcon =
      table.status === "available"
        ? "✅"
        : table.status === "occupied"
          ? "🟢"
          : "🔴";
    const occupancyTime = table.check_in_time
      ? ` (da ${new Date(table.check_in_time).toLocaleTimeString("it-IT")})`
      : "";

    msg += `${statusIcon} Tavolo ${table.table_number} (${table.capacity} posti, ${table.guests_count || 0} ospiti)${occupancyTime}\n`;
  });

  return msg;
}

// ============================================================
// VIEW / CLIENT HANDLERS (reservations)
// ============================================================

async function handleViewReservations(params: any): Promise<string> {
  const date = params.date || new Date().toISOString().split("T")[0];
  const { data, error } = await supabase
    .from("reservations")
    .select("*")
    .eq("date", date)
    .order("time");

  if (error || !data?.length) return `📅 Nessuna prenotazione per il ${date}`;

  const summary = data.reduce(
    (acc: { total: number; count: number }, r: any) => {
      acc.total += r.pax;
      acc.count += 1;
      return acc;
    },
    { total: 0, count: 0 },
  );

  let msg = `📋 Prenotazioni del ${date}\n\n`;
  msg += `Totale: ${summary.count} prenotazioni | ${summary.total} pax\n\n`;

  data.forEach((r: any) => {
    const tableInfo = r.table_number ? ` | 🪑 Tavolo ${r.table_number}` : "";
    msg += `• ${r.time} - ${r.name} (${r.pax} pax, ${r.area})${tableInfo}\n`;
  });

  return msg;
}

async function handleStatsArea(params: any): Promise<string> {
  const area = params.area || "all";
  const date = params.date || new Date().toISOString().split("T")[0];

  let query = supabase.from("reservations").select("*").eq("date", date);

  if (area !== "all") query = query.ilike("area", `%${area}%`);

  const { data, error } = await query;

  if (error || !data?.length)
    return `📍 Nessun dato per l'area ${area} il ${date}`;

  const totalPax = data.reduce((sum: number, r: any) => sum + r.pax, 0);
  const count = data.length;

  return (
    `📊 Statistiche Area: ${area}\n\n` +
    `📅 Data: ${date}\n` +
    `👥 Prenotazioni: ${count}\n` +
    `🍽️ Coperti totali: ${totalPax}\n` +
    `📈 Media per prenotazione: ${(totalPax / count).toFixed(1)}`
  );
}

async function handleStatsSlot(params: any): Promise<string> {
  const date = params.date || new Date().toISOString().split("T")[0];
  const time = params.time;

  if (!time) return "⏰ Specifica l'orario (es: 20:30)";

  const { data, error } = await supabase
    .from("reservations")
    .select("*")
    .eq("date", date)
    .eq("time", time);

  if (error || !data?.length)
    return `⏰ Nessuna prenotazione per le ${time} del ${date}`;

  const totalPax = data.reduce((sum: number, r: any) => sum + r.pax, 0);

  return (
    `⏰ Occupazione Slot ${time}\n\n` +
    `📅 Data: ${date}\n` +
    `📊 Prenotazioni: ${data.length}\n` +
    `👥 Coperti totali: ${totalPax}\n` +
    `🏪 Aree: ${[...new Set(data.map((r: any) => r.area))].join(", ")}`
  );
}

async function handleSearchClient(params: any): Promise<string> {
  if (!params.name && !params.phone)
    return "👤 Specifica il nome o il numero di telefono del cliente";

  let query = supabase.from("reservations").select("*");

  if (params.name) query = query.ilike("name", `%${params.name}%`);
  else if (params.phone) query = query.eq("phone", params.phone);

  const { data, error } = await query;

  if (error || !data?.length) return "❌ Cliente non trovato";

  const latest = data[0];

  return (
    `👤 Cliente trovato\n\n` +
    `Nome: ${latest.name}\n` +
    `📞 Telefono: ${latest.phone}\n` +
    `📅 Ultima prenotazione: ${latest.date} alle ${latest.time}\n` +
    `🍽️ Pax: ${latest.pax}\n` +
    `📍 Area: ${latest.area}\n` +
    (latest.table_number ? `🪑 Tavolo: ${latest.table_number}` : "")
  );
}

async function handleClientHistory(params: any): Promise<string> {
  if (!params.name) return "👤 Specifica il nome del cliente";

  const { data, error } = await supabase
    .from("reservations")
    .select("*")
    .ilike("name", `%${params.name}%`)
    .order("date", { ascending: false })
    .limit(10);

  if (error || !data?.length) return `📜 Nessuna cronologia per ${params.name}`;

  let msg = `📜 Storico Cliente: ${params.name}\n\n`;
  data.forEach((r: any) => {
    msg += `• ${r.date} ${r.time} - ${r.pax} pax (${r.area})${
      r.table_number ? ` 🪑 ${r.table_number}` : ""
    }\n`;
  });

  return msg;
}

// ============================================================
// GROQ GENERATIVE AI (NO EMBEDDINGS - CHAT ONLY)
// ============================================================

export async function callGroqAPI(
  prompt: string,
  context: string = "",
): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return "⚠️ Groq API key non configurato";

  const systemPrompt = `Tu sei Reservio, l'assistente intelligente di un ristorante.

${context}

Rispondi in modo amichevole, conciso e pratico. Usa emoji quando appropriato.

Se non sai rispondere, suggerisci un'azione alternativa.`;

  const messages: GroqMessage[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: prompt },
  ];

  try {
    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "mixtral-8x7b-32768",
          messages,
          temperature: 0.7,
          max_tokens: 500,
        }),
      },
    );

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || "API Error");
    }

    const data = await response.json();
    return data.choices[0].message.content;
  } catch (error: any) {
    console.error("Groq API error:", error);
    return `❌ Errore Groq: ${error?.message ?? "Unknown"}`;
  }
}

// ============================================================
// COMMAND PARSER & EXECUTOR
// ============================================================

async function detectReservioActivation(userMsg: string): Promise<boolean> {
  const activationPhrases = [
    /^reservio/i,
    /^ehi reservio/i,
    /^ok reservio/i,
    /^ciao reservio/i,
    /^reservio,/i,
  ];

  return activationPhrases.some((pattern) => pattern.test(userMsg));
}

async function handleReservioGenAI(userMsg: string): Promise<string> {
  const commandText = userMsg
    .replace(/^reservio[,\s]*/i, "")
    .replace(/^(ehi|ok|ciao)\s+reservio[,\s]*/i, "")
    .trim();

  if (!commandText) {
    return (
      "👋 Ciao! Sono Reservio, l'assistente del ristorante.\n\n" +
      "Puoi chiedermi:\n" +
      "• 'Reservio, quanti prenotati oggi?'\n" +
      "• 'Reservio, qual è l'occupazione alle 20:30?'\n" +
      "• 'Reservio, come gestire un cliente difficile?'"
    );
  }

  const today = new Date().toISOString().split("T")[0];
  const { data: reservations } = await supabase
    .from("reservations")
    .select("*")
    .eq("date", today);

  const context = `
Dati attuali del ristorante:
- Data odierna: ${today}
- Prenotazioni totali oggi: ${reservations?.length || 0}
- Coperti totali: ${
    reservations?.reduce((sum: number, r: any) => sum + r.pax, 0) || 0
  }
`;

  return await callGroqAPI(commandText, context);
}

async function parseUserCommand(userMsg: string): Promise<Command> {
  const m = userMsg.toLowerCase().trim();
  const confidence = 0.85;

  if (/crea.*tavolo|nuovo tavolo|aggiungi tavolo/.test(m)) {
    const numMatch = m.match(/tavolo\s+(\d+)/i);
    const capMatch = m.match(/(\d+)\s*posti?/i);
    const areaMatch = m.match(/area\s+([a-zàèéìòù\s]+?)(?:\s+|$)/i);

    return {
      type: "create_table",
      params: {
        number: numMatch ? parseInt(numMatch[1]) : null,
        capacity: capMatch ? parseInt(capMatch[1]) : 4,
        areaName: areaMatch?.[1] || "main",
      },
      confidence,
    };
  }

  if (/elimina.*tavolo|cancella tavolo|rimuovi tavolo/.test(m)) {
    const numMatch = m.match(/tavolo\s+(\d+)/i);
    return {
      type: "delete_table",
      params: { tableNumber: numMatch ? parseInt(numMatch[1]) : null },
      confidence,
    };
  }

  if (/fondi.*tavoli|unisci.*tavoli|merge/.test(m)) {
    const nums = m.match(/(\\d+)\s+e\s+(\\d+)/i);
    return {
      type: "merge_tables",
      params: {
        table1: nums ? parseInt(nums[1]) : null,
        table2: nums ? parseInt(nums[2]) : null,
      },
      confidence,
    };
  }

  if (/dividi.*tavolo|split.*tavolo/.test(m)) {
    const numMatch = m.match(/tavolo\s+(\d+)/i);
    const capsMatch = m.match(/(\d+)\s+e\s+(\d+)/);
    return {
      type: "split_tables",
      params: {
        tableNumber: numMatch ? parseInt(numMatch[1]) : null,
        newCapacity1: capsMatch ? parseInt(capsMatch[1]) : null,
        newCapacity2: capsMatch ? parseInt(capsMatch[2]) : null,
      },
      confidence,
    };
  }

  if (/sposta.*prenotazione.*tavolo|sposta.*a tavolo|assegna.*tavolo/.test(m)) {
    const nameMatch = m.match(/sposta\s+(.+?)\s+a\s+tavolo/i);
    const tableMatch = m.match(/tavolo\s+(\d+)/i);
    return {
      type: "move_reservation",
      params: {
        reservationName: nameMatch?.[1]?.trim(),
        newTableNumber: tableMatch ? parseInt(tableMatch[1]) : null,
      },
      confidence,
    };
  }

  if (/tavoli|stato tavoli|tavoli liberi|tavoli occupati/.test(m)) {
    const areaMatch = m.match(/area\s+([a-zàèéìòù\s]+?)(?:\s+|$)/i);
    return {
      type: "table_status",
      params: { area: areaMatch?.[1] },
      confidence,
    };
  }

  if (/blocca tavolo|rendi.*indisponibile/.test(m)) {
    const numMatch = m.match(/tavolo\s+(\d+)/i);
    return {
      type: "block_table",
      params: { tableNumber: numMatch ? parseInt(numMatch[1]) : null },
      confidence,
    };
  }

  if (/sblocca tavolo|rendi.*disponibile/.test(m)) {
    const numMatch = m.match(/tavolo\s+(\d+)/i);
    return {
      type: "unblock_table",
      params: { tableNumber: numMatch ? parseInt(numMatch[1]) : null },
      confidence,
    };
  }

  if (/^prenota|^nuovo|^aggiungi.*prenotazione|^voglio prenotare/.test(m)) {
    return { type: "create_reservation", params: {}, confidence };
  }

  if (
    /quante prenotazioni|vedi prenotazioni|mostra prenotazioni|lista prenotazioni/.test(
      m,
    )
  ) {
    const dateMatch = m.match(/(oggi|domani|dopodomani|\d{4}-\d{2}-\d{2})/i);
    return {
      type: "view_reservations",
      params: { date: dateMatch?.[1] },
      confidence,
    };
  }

  if (/quanti.*area|occupazione.*area|pax.*area|prenotazioni.*area/.test(m)) {
    const areaMatch = m.match(/area\s+([a-zàèéìòù\s]+?)(?:\s+|$)/i);
    const dateMatch = m.match(/(oggi|domani|dopodomani|\d{4}-\d{2}-\d{2})/i);
    return {
      type: "stats_area",
      params: { area: areaMatch?.[1], date: dateMatch?.[1] },
      confidence,
    };
  }

  if (/occupazione.*ora|prenotazioni.*alle|slot/i.test(m)) {
    const timeMatch = m.match(/(\\d{1,2}):(\\d{2})/);
    const dateMatch = m.match(/(oggi|domani|dopodomani|\d{4}-\d{2}-\d{2})/i);
    return {
      type: "stats_slot",
      params: {
        time: timeMatch ? `${timeMatch[1]}:${timeMatch[2]}` : null,
        date: dateMatch?.[1],
      },
      confidence,
    };
  }

  if (/cercami|trova.*cliente|chi è|info.*cliente/.test(m)) {
    const nameMatch = m.match(/cliente\s+([a-zàèéìòù\s]+?)(?:\s|$)/i);
    return {
      type: "search_client",
      params: { name: nameMatch?.[1], phone: m.match(/(\\d{10,})/)?.[1] },
      confidence,
    };
  }

  if (/storico|storia|cronologia|precedenti/.test(m)) {
    const nameMatch = m.match(/([a-zàèéìòù\\s]+?)(?:\\s|$)/i);
    return {
      type: "client_history",
      params: { name: nameMatch?.[1] },
      confidence,
    };
  }

  if (/cancell|annulla.*prenotazione|delete|rimuovi/.test(m)) {
    const nameMatch = m.match(/([a-zàèéìòù\\s]+?)(?:\\s|$)/i);
    return {
      type: "cancel_reservation",
      params: { name: nameMatch?.[1] },
      confidence,
    };
  }

  if (/report|statistiche|analisi|dashboard/.test(m)) {
    const typeMatch = m.match(/(giorno|settimana|mese|anno)/i);
    return {
      type: "generate_report",
      params: { period: typeMatch?.[1] || "giorno" },
      confidence,
    };
  }

  return { type: "unknown", params: {}, confidence: 0 };
}

async function executeCommand(command: Command): Promise<string> {
  console.log(
    `Comando: ${command.type} | Confidenza: ${(command.confidence * 100).toFixed(0)}%`,
  );

  switch (command.type) {
    case "view_reservations":
      return await handleViewReservations(command.params);
    case "stats_area":
      return await handleStatsArea(command.params);
    case "stats_slot":
      return await handleStatsSlot(command.params);
    case "search_client":
      return await handleSearchClient(command.params);
    case "client_history":
      return await handleClientHistory(command.params);
    case "table_status":
      return await handleTableStatus(command.params);
    case "create_table": {
      if (!command.params.number) return "❌ Numero tavolo mancante";
      const { data: areaData } = await supabase
        .from("restaurant_areas")
        .select("id")
        .ilike("name", `%${command.params.areaName}%`)
        .limit(1);
      const areaId = areaData?.[0]?.id ?? null;
      if (!areaId) return "❌ Area non trovata";
      return await createTable(
        command.params.number,
        command.params.capacity,
        areaId,
      );
    }
    case "delete_table":
      return await deleteTable(command.params.tableNumber);
    case "merge_tables":
      return await mergeTables(command.params.table1, command.params.table2);
    case "split_tables":
      return await splitTable(
        command.params.tableNumber,
        command.params.newCapacity1,
        command.params.newCapacity2,
      );
    case "move_reservation": {
      const { data: res } = await supabase
        .from("reservations")
        .select("id")
        .ilike("name", `%${command.params.reservationName}%`)
        .limit(1);
      if (!res?.length) return "❌ Prenotazione non trovata";
      return await moveReservationToTable(
        res[0].id,
        command.params.newTableNumber,
      );
    }
    case "block_table":
      return await setTableUnavailable(
        command.params.tableNumber,
        "Manual block",
      );
    case "unblock_table":
      return await setTableAvailable(command.params.tableNumber);
    case "get_alerts":
      return notificationManager.formatAlertMessage();
    case "generate_report":
      return `📊 Report ${command.params.period} in generazione...`;
    case "create_reservation":
      return "✏️ Iniziamo una nuova prenotazione. Come si chiama il cliente?";
    default:
      return (
        "❓ Non ho capito il comando.\n\n" +
        "Esempi:\n" +
        "• 'prenota Mario per oggi alle 20:30'\n" +
        "• 'tavoli liberi in veranda'\n" +
        "• 'crea tavolo 5, 4 posti in sala interna'\n" +
        "• 'sposta Mario a tavolo 12'\n" +
        "• 'storico cliente Marco'\n"
      );
  }
}

// ============================================================
// MAIN MESSAGE HANDLER + CREATE RESERVATION FROM DRAFT (PATCHED)
// ============================================================

/**
 * ✅ CREATE RESERVATION FROM DRAFT (FIX #3)
 * Validates UUID before Supabase query
 */
export async function createReservationFromDraft(
  draftId: string,
  restaurantId?: string,
): Promise<string> {
  // ✅ VALIDATE draftId BEFORE QUERY
  if (!isValidUUID(draftId)) {
    notificationManager.addAlert(
      "critical",
      "Invalid Draft ID",
      `Draft ID "${draftId}" is not a valid UUID`,
    );
    console.error(`[UUID VALIDATION] Invalid draftId: ${draftId}`);
    return `❌ ID prenotazione non valido: ${draftId}`;
  }

  // ✅ VALIDATE restaurantId IF PROVIDED
  if (restaurantId && !isValidUUID(restaurantId)) {
    notificationManager.addAlert(
      "critical",
      "Invalid Restaurant ID",
      `Restaurant ID must be UUID, got: ${restaurantId}`,
    );
    console.error(`[UUID VALIDATION] Invalid restaurantId: ${restaurantId}`);
    return `❌ ID ristorante non valido`;
  }

  try {
    const { data, error } = await supabase
      .from("reservations")
      .insert([
        {
          draft_id: draftId,
          restaurant_id: restaurantId || null,
          status: "confirmed",
          created_at: new Date().toISOString(),
        },
      ])
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("createReservationFromDraft error:", error);
      notificationManager.addAlert(
        "critical",
        "Errore creazione prenotazione",
        error.message,
      );
      return `❌ Errore: ${error.message}`;
    }

    notificationManager.addAlert(
      "info",
      "Prenotazione confermata",
      `Draft ${draftId} convertito in prenotazione${data?.id ? ` (id: ${data.id})` : ""}`,
    );

    return data?.id
      ? `✅ Prenotazione creata! (id: ${data.id})`
      : `✅ Prenotazione creata con successo!`;
  } catch (err) {
    console.error("Exception in createReservationFromDraft:", err);
    notificationManager.addAlert(
      "critical",
      "Eccezione creazione prenotazione",
      String(err),
    );
    throw err;
  }
}

export async function handleUserMessage(
  userMsg: string,
  existingFlow?: any,
): Promise<string> {
  if (existingFlow?.type === "create_reservation") {
    return "✏️ (Flow prenotazione attivo: da collegare a handleActiveFlow)";
  }

  const isReservioMode = await detectReservioActivation(userMsg);
  if (isReservioMode) return await handleReservioGenAI(userMsg);

  const command = await parseUserCommand(userMsg);
  if (command.confidence > 0.7) return await executeCommand(command);

  return await callGroqAPI(
    userMsg,
    "L'utente ha chiesto qualcosa non standard.",
  );
}
