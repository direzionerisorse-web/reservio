// app/api/assistant/route.ts
import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import { supabase } from "@/lib/supabaseClient";
import { generateQRCodePremium } from "@/lib/generateQrCode";




// ---------- TIPI DI SUPPORTO ----------


type ToolResult = {
  ok: boolean;
  message: string;
};


type ReservationDraft = {
  name?: string;
  phone?: string;
  date?: string;
  time?: string;
  pax?: number;
  adults?: number;
  children?: number;
  area?: string;
  notes?: string;
  table_number?: number | null;   // per QR / check-in
};





type AssistantPlan = {
  reply: string;
  action?:
    | "none"
    | "tool_list_areas"
    | "tool_list_tables"
    | "tool_today_reservations"
    | "tool_waiting_list"
    | "tool_create_reservation_from_draft"
    | "tool_move_reservation";
  reservationDraft?: {
    status: "none" | "incomplete" | "ready";
    missingFields?: string[];
    data?: ReservationDraft;
  };
};




// ===========================================
//  ENGINE V4 — Conversational State (STEP C2)
// ===========================================




// Stato attuale dell'operazione in corso
type ActiveFlow =
  | null
  | {
      type: "create_reservation";
      step: number;
      data: {
        name?: string;
        phone?: string;
        date?: string;
        time?: string;
        pax?: number;
        area?: string;
        adults?: number;
        children?: number;
      };
    }
  | {
      type: "create_customer";
      step: number;
      data: {
        name?: string;
        phone?: string;
        email?: string;
        birthday?: string;
      };
    }
  | {
      type: "modify_reservation";
      step: number;
      data: {
        name?: string;
        date?: string;
        newTime?: string;
      };
    };




// cache in memoria (volatile - per sessione server)
let conversationState: {
  activeFlow: ActiveFlow;
  lastUserMessage?: string;
  lastAIMessage?: string;
} = {
  activeFlow: null,
};




// ============================================================
//  INTENT DETECTOR — versione base estendibile
// ============================================================
function detectIntent(message: string): string | null {
  const m = message.toLowerCase();




  // Intenzione: CREARE una prenotazione
  if (
    m.includes("prenot") ||
    (m.includes("aggiungi") && m.includes("prenot")) ||
    m.includes("fammi una prenot") ||
    m.includes("metti una prenot") ||
    (m.includes("per") && m.includes("pax") && (m.includes("alle") || m.includes("a")))
  ) {
    return "create_reservation";
  }




  // Intenzione: MODIFICARE prenotazione
  if (m.includes("sposta") || m.includes("cambia ora") || m.includes("modifica prenot")) {
    return "move_reservation";
  }




  // Intenzione: BLOCCARE tavolo
  if (m.includes("blocca") && m.includes("tavol")) {
    return "block_table";
  }




  // Intenzione: SBLOCCARE tavolo
  if (m.includes("sblocca") && m.includes("tavol")) {
    return "unblock_table";
  }




  // Intenzione: CREARE area
  if (m.includes("crea area") || (m.includes("nuova") && m.includes("area"))) {
    return "create_area";
  }




  // Intenzione: MODIFICARE area
  if (m.includes("modifica area") || m.includes("cambia nome area")) {
    return "update_area";
  }




  // Intenzione: MOSTRARE prenotazioni di oggi
  if (
    m === "oggi" ||
    m.includes("prenotazioni di oggi") ||
    m.includes("cosa c'è oggi") ||
    m.includes("prenotazioni oggi")
  ) {
    return "show_today";
  }




  // Intenzione: MOSTRARE tavoli
  if (m.includes("tavoli") || m.includes("stato tavoli") || m.includes("quanti tavoli")) {
    return "show_tables";
  }




  // Intenzione: MOSTRARE aree
  if (m.includes("aree") || m.includes("mostra aree")) {
    return "show_areas";
  }




  // Intenzione: LISTA D'ATTESA
  if (m.includes("lista d'attesa") || m.includes("attesa")) {
    return "waiting_list";
  }




  return null;
}

// ============================================================
//  PARSER FULL RESERVATION — Estrae TUTTI i dati da una frase
// ============================================================
function parseFullReservationMessage(message: string): ReservationDraft | null {
  const m = message.toLowerCase();
  
  // Pattern: nome (SUPER flexible - trova "a nome QUALSIASI_NOME" OVUNQUE)
  let name = "";
  
  // Caso 1: "a nome [NOME]" o "nome [NOME]" (OVUNQUE nel messaggio)
  let nameMatch = m.match(/(?:a\s+)?nome\s+([a-zàèéìòù]+)/i);
  if (nameMatch) {
    name = nameMatch[1].trim();
  } else {
    // Caso 2: "prenota [NOME] per" 
    nameMatch = m.match(/prenota\s+([a-zàèéìòù]+)\s+(?:per|alle|a)?/i);
    if (nameMatch) {
      name = nameMatch[1].trim();
    }
  }
  if (!name) return null;
  
  // Pattern: telefono
  const phoneMatch = message.match(/(?:telefono|tel|phone|numero|cell|cellulare)[\s:]*([\d\s\-\+]+)/i);
  if (!phoneMatch) return null;
  const phone = phoneMatch[1].replace(/\s+/g, '').trim();
  
  // Pattern: data
  let date = "";
  if (m.includes("oggi")) {
    date = new Date().toISOString().split("T")[0];
  } else {
    const dateMatch = message.match(/(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/);
    if (dateMatch) {
      date = dateMatch[1];
    } else {
      return null;
    }
  }
  
  // Pattern: ora
  const timeMatch = message.match(/(?:alle|ore|a|at)\s+(\d{1,2}):(\d{2})/i);
  if (!timeMatch) return null;
  const time = `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`;
  
  // Pattern: pax (adulti + bambini)
  let adults = 0;
  let children = 0;
  let pax = 0;
  
  // Mappa di numeri scritti in lettere
  const numberWords: { [key: string]: number } = {
    "uno": 1, "una": 1, "due": 2, "tre": 3, "quattro": 4, "cinque": 5,
    "sei": 6, "sette": 7, "otto": 8, "nove": 9, "dieci": 10,
    "undici": 11, "dodici": 12
  };
  
  // Caso ① "X di cui Y bambini" (con numero)
  let mixedMatch = message.match(/(\d+)\s*(?:pax|persone|coperti)?[\s,]*(?:di cui|con|di)\s+(\d+)\s*(?:bambini|ragazzi|bimbi)/i);
  if (mixedMatch) {
    const total = parseInt(mixedMatch[1], 10);
    const childCount = parseInt(mixedMatch[2], 10);
    children = childCount;
    adults = total - children;
    pax = total;
  } else {
    // Caso ② "X di cui due/tre bambini" (con parola)
    mixedMatch = message.match(/(\d+)\s*(?:pax|persone|coperti)?[\s,]*(?:di cui|con|di)\s+([a-zàèéìòù]+)\s+(?:bambini|ragazzi|bimbi)/i);
    if (mixedMatch) {
      const total = parseInt(mixedMatch[1], 10);
      const childWord = mixedMatch[2].toLowerCase();
      const childCount = numberWords[childWord] || parseInt(childWord, 10);
      if (!isNaN(childCount) && childCount > 0) {
        children = childCount;
        adults = total - children;
        pax = total;
      } else {
        return null;
      }
    } else {
      // Caso ③ solo numero
      const paxMatch = message.match(/(\d+)\s*(?:pax|persone|coperti)/i);
      if (paxMatch) {
        pax = parseInt(paxMatch[1], 10);
        adults = pax;
        children = 0;
      } else {
        return null;
      }
    }
  }
  
  // Pattern: area (opzionale)
  const areaMatch = message.match(/(?:area|sala|zona|veranda|giardino)\s+([a-zàèéìòù\s]+?)(?:\s*,|$)/i);
  const area = areaMatch ? areaMatch[1].trim() : undefined;
  
  return {
    name,
    phone,
    date,
    time,
    pax,
    adults,
    children,
    area,
  };
}

// ============================================================
//  ACTIVE FLOW HANDLER — Gestisce i flussi conversazionali
// ============================================================
async function handleActiveFlow(userMsg: string): Promise<string | null> {
  const flow = conversationState.activeFlow;
  if (!flow) return null;

  // --- CREAZIONE PRENOTAZIONE ---
  if (flow.type === "create_reservation") {

    // STEP 1 — Nome cliente
    if (flow.step === 1) {
      flow.data.name = userMsg.trim();
      flow.step = 2;
      return "Perfetto. Qual è il numero di telefono del cliente?";
    }

    // STEP 2 — Telefono
    if (flow.step === 2) {
      flow.data.phone = userMsg.trim();
      flow.step = 3;
      return "Ottimo. Per che giorno desideri la prenotazione? (es: 2025-12-04 oppure 'oggi')";
    }

    // STEP 3 — Data
    if (flow.step === 3) {
      let d = userMsg.toLowerCase().trim();
      if (d === "oggi") d = new Date().toISOString().split("T")[0];
      flow.data.date = d;
      flow.step = 4;
      return "A che ora? (es: 20:30)";
    }

    // STEP 4 — Ora
    if (flow.step === 4) {
      flow.data.time = userMsg.trim();
      flow.step = 5;
      return "Quanti coperti?";
    }

    // STEP 5 — Pax (Adulti + Bambini)
    if (flow.step === 5) {
      const text = userMsg.toLowerCase().trim();
      const regex = /(\d+)\s*a(?:dulti|)?[\s,]*(\d+)\s*b/i;
      const match = text.match(regex);

      // Caso ① adulti + bambini
      if (match) {
        const adults = parseInt(match[1], 10);
        const children = parseInt(match[2], 10);
        flow.data.adults = adults;
        flow.data.children = children;
        flow.data.pax = adults + children;
        flow.step = 6;
        const { data: areas } = await supabase.from("restaurant_areas").select("name");
        const areasList = areas?.map(a => a.name).join(", ") || "nessuna area configurata";
        return `Perfetto. Totale pax: ${adults + children} (Adulti: ${adults}, Bambini: ${children}).\n\nIn quale area? Le aree disponibili sono: ${areasList}`;
      }

      // Caso ② numero singolo: assumiamo tutti adulti
      const pax = parseInt(text, 10);
      if (!isNaN(pax) && pax > 0) {
        flow.data.pax = pax;
        flow.data.adults = pax;
        flow.data.children = 0;
        flow.step = 5.5;
        return `Hai indicato ${pax} pax totali.\nSono tutti adulti? (sì / no)\n\nSe no, indicami così: "2 adulti 3 bambini".`;
      }

      return "Non ho capito i pax. Puoi scrivere ad esempio:\n• 4\n• 2 adulti 2 bambini\n• 3a 1b";
    }

    // STEP 5.5 — Conferma adulti
    if (flow.step === 5.5) {
      const l = userMsg.toLowerCase().trim();

      if (l.startsWith("s")) {
        flow.step = 6;
        const { data: areas } = await supabase.from("restaurant_areas").select("name");
        const areasList = areas?.map(a => a.name).join(", ") || "nessuna area configurata";
        return `Perfetto. In quale area? Le aree disponibili sono: ${areasList}`;
      }

      flow.step = 5;
      return `Ok, indicami la composizione.\nEsempio: "2 adulti 3 bambini"`;
    }

    // STEP 6 — Area
    if (flow.step === 6) {
      const raw = userMsg.trim().toLowerCase();
      const { data: areas } = await supabase.from("restaurant_areas").select("name");
      const validAreas = areas?.map(a => a.name) ?? [];

      if (!validAreas.length) return "⚠️ Nessuna area configurata.";

      let selectedArea =
        validAreas.find(a => a.toLowerCase() === raw) ||
        validAreas.find(a => a.toLowerCase().startsWith(raw)) ||
        validAreas.find(a => a.toLowerCase().includes(raw));

      if (!selectedArea) {
        return `❌ L'area "${userMsg}" non esiste.\nAree disponibili: ${validAreas.join(", ")}`;
      }

      flow.data.area = selectedArea;
      flow.step = 7;
      const r = flow.data;

      return (
        "Ecco il riepilogo della prenotazione:\n\n" +
        `👤 Cliente: ${r.name}\n` +
        `📞 Telefono: ${r.phone}\n` +
        `📅 Data: ${r.date}\n` +
        `⏰ Ora: ${r.time}\n` +
        (r.adults !== undefined
          ? `🍽️ Pax totali: ${r.adults + (r.children ?? 0)} (Adulti: ${r.adults}, Bambini: ${r.children ?? 0})\n`
          : `🍽️ Pax: ${r.pax}\n`) +
        `📍 Area: ${r.area}\n\n` +
        "Confermi? (sì / no)"
      );
    }

    // STEP 7 — Conferma finale
if (flow.step === 7) {
  if (userMsg.toLowerCase().startsWith("s")) {
    const r = flow.data as ReservationDraft;

    // Calcolo pax totale (fix)
    const totalPax =
      (r.pax ?? ((r.adults ?? 0) + (r.children ?? 0))) || 1;

    // 1) Salvataggio prenotazione
    const { data: insertedRows, error: insertErr } = await supabase
      .from("reservations")
      .insert([{
        name: r.name || "",
        phone: r.phone || "",
        date: r.date || "",
        time: r.time || "",
        pax: totalPax,
        adults: r.adults ?? null,
        children: r.children ?? null,
        area: r.area || "",
        notes: r.notes || "",
        status: "confirmed",
        table_number: null,
        qr_url: null
      }])
      .select()
      .single();

    if (insertErr || !insertedRows) {
      console.error("assistant insert reservation error:", insertErr);
      conversationState.activeFlow = null;
      return (
        "❌ Errore nel salvataggio della prenotazione.\n" +
        `Dettaglio: ${insertErr?.message ?? "riga non inserita"}`
      );
    }

    const inserted = insertedRows;

    // 2) Generazione QR Premium — versione corretta
const qrUrl = await generateQRCodePremium({
  id: inserted.id,
  nome: inserted.name,
  data: inserted.date,
  ora: inserted.time,
  pax: inserted.pax,
  table_number: inserted.table_number ?? null
});



    // 3) Aggiorna prenotazione con QR
    if (qrUrl) {
      await supabase
        .from("reservations")
        .update({ qr_url: qrUrl })
        .eq("id", inserted.id);
    }

    // 4) WhatsApp automatico → scrive SOLO sul log Supabase
    if (r.phone) {
      const messageBody =
        [
          "✅ Prenotazione confermata",
          `👤 Cliente: ${inserted.name}`,
          `📅 Data: ${inserted.date}`,
          `⏰ Ora: ${inserted.time}`,
          `🍽️ Coperti: ${inserted.pax}`,
          inserted.area ? `📍 Area: ${inserted.area}` : "",
          qrUrl ? `🎫 QR check-in: ${qrUrl}` : ""
        ]
          .filter(Boolean)
          .join("\n");

      await supabase.from("messages_whatsapp").insert({
        reservation_id: inserted.id,
        customer_phone: inserted.phone,
        direction: "outbound",
        status: "pending",
        message_type: "text",
        message_body: messageBody,
        template_name: null,
        meta_message_id: null
      });
    }

    // Reset flusso
    conversationState.activeFlow = null;

    // RIEPILOGO PAX
    const riepilogoPax =
      r.adults !== undefined && r.children !== undefined
        ? `${(r.adults ?? 0) + (r.children ?? 0)} (Adulti: ${
            r.adults ?? 0
          }, Bambini: ${r.children ?? 0})`
        : `${totalPax}`;

    // RISPOSTA FINALE ASSISTENTE
    return (
      `✅ Prenotazione salvata con successo!\n\n` +
      `👤 Cliente: ${inserted.name}\n` +
      `📞 Telefono: ${inserted.phone ?? "n/d"}\n` +
      `📅 Data: ${inserted.date}\n` +
      `⏰ Ora: ${inserted.time}\n` +
      `🍽️ Pax: ${riepilogoPax}\n` +
      (inserted.area ? `📍 Area: ${inserted.area}\n` : "") +
      (qrUrl ? `🎫 QR check-in: ${qrUrl}` : "")
    );
  }

  // Risposta NO → annulla
  conversationState.activeFlow = null;
  return "Ok, prenotazione annullata.";
}
} // ← CHIUDE if (flow.type === "create_reservation") 
return null; 
} // ← CHIUDE async function handleActiveFlow
// ============================================================
//  HELPER GENERALI — Fuori dalla funzione principale
// ============================================================

function todayISO(): string {
  const d = new Date();
  return d.toISOString().split("T")[0];
}

function parseCreateAreaCommand(raw: string): { name: string; tables: number } | null {
  const withoutPrefix = raw.replace(/^area\s*:/i, "").trim();
  if (!withoutPrefix) return null;

  const parts = withoutPrefix.split(",");
  const name = parts[0].trim();
  if (!name) return null;

  let tables = 0;
  const matchNum =
    withoutPrefix.match(/tavoli\s*=\s*(\d+)/i) ||
    withoutPrefix.match(/(\d+)\s*tavoli?/i);

  if (matchNum) {
    tables = parseInt(matchNum[1], 10);
  }
  if (!tables || Number.isNaN(tables)) tables = 0;

  return { name, tables };
}

function parseUpdateAreaCommand(raw: string): {
  currentName: string;
  newName?: string;
  tables?: number;
} | null {
  const withoutPrefix = raw.replace(/^modarea\s*:/i, "").trim();
  if (!withoutPrefix) return null;

  const parts = withoutPrefix.split(",");
  const currentName = parts[0]?.trim();
  if (!currentName) return null;

  let newName: string | undefined;
  let tables: number | undefined;

  const newNameMatch =
    withoutPrefix.match(/nuovo_nome\s*=\s*([^,]+)/i) ||
    withoutPrefix.match(/nome_nuovo\s*=\s*([^,]+)/i);

  if (newNameMatch) {
    newName = newNameMatch[1].trim();
  }

  const tavoliMatch =
    withoutPrefix.match(/tavoli\s*=\s*(\d+)/i) ||
    withoutPrefix.match(/(\d+)\s*tavoli?/i);

  if (tavoliMatch) {
    const n = parseInt(tavoliMatch[1], 10);
    if (!Number.isNaN(n) && n > 0) tables = n;
  }

  if (!newName && tables === undefined) return null;

  return { currentName, newName, tables };
}

function parseBlockTableCommand(raw: string): { tableNumber: number; areaName?: string } | null {
  const withoutPrefix = raw.replace(/^blocca\s*:/i, "").trim();
  if (!withoutPrefix) return null;

  const numMatch =
    withoutPrefix.match(/tavolo\s*=\s*(\d+)/i) ||
    withoutPrefix.match(/(\d+)\s*tavolo?/i);
  if (!numMatch) return null;

  const tableNumber = parseInt(numMatch[1], 10);
  if (!tableNumber || Number.isNaN(tableNumber)) return null;

  let areaName: string | undefined;
  const areaMatch =
    withoutPrefix.match(/area\s*=\s*([^,]+)/i) ||
    withoutPrefix.match(/area\s+([^\.,]+)/i);

  if (areaMatch) {
    areaName = areaMatch[1].trim();
  }

  return { tableNumber, areaName };
}

function parseUnblockTableCommand(raw: string): { tableNumber: number; areaName?: string } | null {
  const withoutPrefix = raw.replace(/^sblocca\s*:/i, "").trim();
  if (!withoutPrefix) return null;

  const numMatch =
    withoutPrefix.match(/tavolo\s*=\s*(\d+)/i) ||
    withoutPrefix.match(/(\d+)\s*tavolo?/i);
  if (!numMatch) return null;

  const tableNumber = parseInt(numMatch[1], 10);
  if (!tableNumber || Number.isNaN(tableNumber)) return null;

  let areaName: string | undefined;
  const areaMatch =
    withoutPrefix.match(/area\s*=\s*([^,]+)/i) ||
    withoutPrefix.match(/area\s+([^\.,]+)/i);

  if (areaMatch) {
    areaName = areaMatch[1].trim();
  }

  return { tableNumber, areaName };
}

function parseCreateReservationCommand(raw: string): {
  name: string;
  date: string;
  time: string;
  pax: number;
  area?: string;
} | null {
  const withoutPrefix = raw.replace(/^prenota\s*:/i, "").trim();
  if (!withoutPrefix) return null;

  const parts = withoutPrefix.split(",");
  const name = parts[0]?.trim();
  if (!name) return null;

  const dateMatch = withoutPrefix.match(/data\s*=\s*([0-9-]+)/i);
  const timeMatch = withoutPrefix.match(/ora\s*=\s*([0-9:]+)/i);
  const paxMatch =
    withoutPrefix.match(/pax\s*=\s*(\d+)/i) ||
    withoutPrefix.match(/(\d+)\s*persone?/i);

  if (!dateMatch || !timeMatch || !paxMatch) return null;

  const date = dateMatch[1];
  const time = timeMatch[1];
  const pax = parseInt(paxMatch[1], 10);
  if (!pax || Number.isNaN(pax)) return null;

  let area: string | undefined;
  const areaMatch =
    withoutPrefix.match(/area\s*=\s*([^,]+)/i) ||
    withoutPrefix.match(/area\s+([^\.,]+)/i);
  if (areaMatch) area = areaMatch[1].trim();

  return { name, date, time, pax, area };
}

function parseMoveReservationCommand(raw: string): {
  name: string;
  date: string;
  newTime: string;
} | null {
  const withoutPrefix = raw.replace(/^sposta\s*:/i, "").trim();
  if (!withoutPrefix) return null;

  const parts = withoutPrefix.split(",");
  const name = parts[0]?.trim();
  if (!name) return null;

  const dateMatch = withoutPrefix.match(/data\s*=\s*([0-9-]+)/i);
  const newTimeMatch =
    withoutPrefix.match(/nuova_ora\s*=\s*([0-9:]+)/i) ||
    withoutPrefix.match(/ora_nuova\s*=\s*([0-9:]+)/i) ||
    withoutPrefix.match(/ora\s*=\s*([0-9:]+)/i);

  if (!dateMatch || !newTimeMatch) return null;

  const date = dateMatch[1];
  const newTime = newTimeMatch[1];

  return { name, date, newTime };
}

// ---------- TOOLS OPERATIVI (BETA) ----------

// Aree
async function toolListAreas(): Promise<ToolResult> {
  const { data, error } = await supabase
    .from("restaurant_areas")
    .select("name, max_tables")
    .order("name", { ascending: true });

  if (error) {
    console.error("toolListAreas error:", error);
    return {
      ok: false,
      message: "Errore nel leggere le aree dal database.",
    };
  }


  if (!data || data.length === 0) {
    return {
      ok: true,
      message: "Non risultano ancora aree configurate nel ristorante.",
    };
  }

  const lines = data.map(
    (a) => `• ${a.name} — tavoli massimi: ${a.max_tables ?? "n/d"}`
  );
  return {
    ok: true,
    message: `Aree attualmente configurate:\n\n${lines.join("\n")}`,
  };
}


async function toolCreateAreaFromCommand(cmd: string): Promise<ToolResult> {
  const parsed = parseCreateAreaCommand(cmd);
  if (!parsed) {
    return {
      ok: false,
      message:
        'Non sono riuscito a capire i parametri. Usa ad esempio:\n\narea: Giardino, tavoli=12',
    };
  }

  const { name, tables } = parsed;
  const { data: existing, error: exErr } = await supabase
    .from("restaurant_areas")
    .select("id")
    .ilike("name", name)
    .maybeSingle();

  if (exErr) {
    console.error("toolCreateArea existing error:", exErr);
  }

  if (existing) {
    return {
      ok: false,
      message: `Esiste già un'area chiamata "${name}". Puoi cambiarle nome oppure modificarla dalla sezione Impostazioni → Aree.`,
    };
  }

  const { error } = await supabase.from("restaurant_areas").insert([
    {
      name,
      max_tables: tables > 0 ? tables : null,
    },
  ]);

  if (error) {
    console.error("toolCreateArea insert error:", error);
    return {
      ok: false,
      message:
        "Errore nel creare l'area. Controlla i permessi o riprova più tardi.",
    };
  }

  return {
    ok: true,
    message: `✅ Area creata correttamente.\n\nNome: ${name}\nTavoli massimi: ${
      tables > 0 ? tables : "non specificato"
    }\n\nLa trovi in Impostazioni → Aree.`,
  };
}


// modifica area (nome e/o numero tavoli)
async function toolUpdateAreaFromCommand(cmd: string): Promise<ToolResult> {
  const parsed = parseUpdateAreaCommand(cmd);
  if (!parsed) {
    return {
      ok: false,
      message:
        "Non ho capito cosa modificare.\nEsempio:\n\nmodarea: Giardino, tavoli=14\noppure:\nmodarea: Giardino, nuovo_nome=Veranda Coperta, tavoli=14",
    };
  }

  const { currentName, newName, tables } = parsed;
  const { data: area, error: selErr } = await supabase
    .from("restaurant_areas")
    .select("id, name, max_tables")
    .ilike("name", currentName)
    .maybeSingle();

  if (selErr) {
    console.error("toolUpdateArea select error:", selErr);
    return {
      ok: false,
      message: "Errore nel cercare l'area nel database.",
    };
  }

  if (!area) {
    return {
      ok: false,
      message: `Non ho trovato nessuna area chiamata "${currentName}".`,
    };
  }

  const updatePayload: any = {};
  if (newName) updatePayload.name = newName;
  if (tables !== undefined) updatePayload.max_tables = tables;

  const { error: upErr } = await supabase
    .from("restaurant_areas")
    .update(updatePayload)
    .eq("id", area.id);

  if (upErr) {
    console.error("toolUpdateArea update error:", upErr);
    return {
      ok: false,
      message: "Errore nell'aggiornare l'area.",
    };
  }

  return {
    ok: true,
    message: `✅ Area aggiornata.\n\nDa: ${area.name}\nA: ${
      newName ?? area.name
    }\nTavoli massimi: ${
      tables !== undefined ? tables : area.max_tables ?? "invariato"
    }`,
  };
}


// Tavoli / occupazione
async function toolListTablesNow(): Promise<ToolResult> {
  const { data, error } = await supabase
    .from("table_occupancy")
    .select("table_number, status, guests_count, capacity, area_id")
    .order("table_number", { ascending: true });

  if (error) {
    console.error("toolListTablesNow error:", error);
    return {
      ok: false,
      message: "Errore nel leggere lo stato dei tavoli dal database.",
    };
  }

  if (!data || data.length === 0) {
    return {
      ok: true,
      message:
        "Non risultano tavoli configurati. Dovresti prima creare la piantina / tavoli.",
    };
  }

  const free = data.filter((t: any) =>
    (t.status || "").toLowerCase().includes("free")
  );
  const occ = data.filter((t: any) =>
    (t.status || "").toLowerCase().includes("occ")
  );
  const blocked = data.filter((t: any) =>
    (t.status || "").toLowerCase().includes("block")
  );

  const lines: string[] = [];
  lines.push(`Totale tavoli: ${data.length}`);
  lines.push(`• Liberi: ${free.length}`);
  lines.push(`• Occupati: ${occ.length}`);
  lines.push(`• Bloccati: ${blocked.length}`);

  if (free.length > 0) {
    lines.push("\nAlcuni tavoli liberi:");
    lines.push(
      free
        .slice(0, 10)
        .map(
          (t: any) =>
            `  - Tavolo ${t.table_number} (capienza ${t.capacity ?? "n/d"})`
        )
        .join("\n")
    );
  }

  return {
    ok: true,
    message: lines.join("\n"),
  };
}

async function toolBlockTableFromCommand(cmd: string): Promise<ToolResult> {
  const parsed = parseBlockTableCommand(cmd);
  if (!parsed) {
    return {
      ok: false,
      message:
        "Non ho capito quale tavolo bloccare. Esempio:\n\nblocca: tavolo=12, area=Veranda, oggi",
    };
  }

  const { tableNumber } = parsed;
  const { data, error } = await supabase
    .from("table_occupancy")
    .select("id, table_number, status, area_id")
    .eq("table_number", tableNumber)
    .limit(1);

  if (error) {
    console.error("toolBlockTable error:", error);
    return {
      ok: false,
      message: "Errore nel cercare il tavolo nel database.",
    };
  }

  if (!data || data.length === 0) {
    return {
      ok: false,
      message: `Non ho trovato il tavolo ${tableNumber} nella piantina.`,
    };
  }

  const table = data[0];
  const { error: upErr } = await supabase
    .from("table_occupancy")
    .update({ status: "blocked" })
    .eq("id", table.id);

  if (upErr) {
    console.error("toolBlockTable update error:", upErr);
    return {
      ok: false,
      message:
        "Non sono riuscito a bloccare il tavolo (errore aggiornamento DB).",
    };
  }

  return {
    ok: true,
    message: `✅ Tavolo ${tableNumber} segnato come NON DISPONIBILE (status=blocked).\n\nPuoi sbloccarlo con il comando: sblocca: tavolo=${tableNumber}`,
  };
}


// sblocco tavolo
async function toolUnblockTableFromCommand(cmd: string): Promise<ToolResult> {
  const parsed = parseUnblockTableCommand(cmd);
  if (!parsed) {
    return {
      ok: false,
      message:
        "Non ho capito quale tavolo sbloccare. Esempio:\n\nsblocca: tavolo=12, area=Veranda",
    };
  }
  const { tableNumber } = parsed;
  const { data, error } = await supabase
    .from("table_occupancy")
    .select("id, table_number, status, area_id")
    .eq("table_number", tableNumber)
    .limit(1);

  if (error) {
    console.error("toolUnblockTable error:", error);
    return {
      ok: false,
      message: "Errore nel cercare il tavolo nel database.",
    };
  }

  if (!data || data.length === 0) {
    return {
      ok: false,
      message: `Non ho trovato il tavolo ${tableNumber} nella piantina.`,
    };
  }

  const table = data[0];
  const { error: upErr } = await supabase
    .from("table_occupancy")
    .update({ status: "free" })
    .eq("id", table.id);

  if (upErr) {
    console.error("toolUnblockTable update error:", upErr);
    return {
      ok: false,
      message:
        "Non sono riuscito a sbloccare il tavolo (errore aggiornamento DB).",
    };
  }

  return {
    ok: true,
    message: `✅ Tavolo ${tableNumber} riportato a STATO LIBERO (status=free).`,
  };
}


// Prenotazioni
async function toolTodayReservations(): Promise<ToolResult> {
  const today = todayISO();
  const { data, error } = await supabase
    .from("reservations")
    .select("name, time, pax, area, status")
    .eq("date", today)
    .order("time", { ascending: true });

  if (error) {
    console.error("toolTodayReservations error:", error);
    return {
      ok: false,
      message: "Errore nel leggere le prenotazioni di oggi.",
    };
  }

  if (!data || data.length === 0) {
    return {
      ok: true,
      message: `Oggi (${today}) non risultano prenotazioni in archivio.`,
    };
  }

  const lines = data.map(
    (r: any) =>
      `• ${r.time} — ${r.name} (${r.pax} pax)${
        r.area ? ` - ${r.area}` : ""
      } [${r.status ?? "n/d"}]`
  );

  return {
    ok: true,
    message: `Prenotazioni di oggi (${data.length}):\n\n${lines.join("\n")}`,
  };
}

async function toolCreateReservationFromCommand(
  cmd: string
): Promise<ToolResult> {
  const parsed = parseCreateReservationCommand(cmd);
  if (!parsed) {
    return {
      ok: false,
      message:
        "Non sono riuscito a capire i dati della prenotazione.\nEsempio:\n\nprenota: Mario Rossi, data=2025-12-24, ora=21:00, pax=4, area=Sala Principale",
    };
  }

  const { name, date, time, pax, area } = parsed;
  const { error } = await supabase.from("reservations").insert([
    {
      name,
      date,
      time,
      pax,
      area: area ?? null,
      status: "confirmed",
    },
  ]);

  if (error) {
    console.error("toolCreateReservation insert error:", error);
    return {
      ok: false,
      message:
        "Errore nel creare la prenotazione. Controlla i permessi o riprova.",
    };
  }

  return {
    ok: true,
    message: `✅ Prenotazione creata:\n\nOspite: ${name}\nData: ${date}\nOra: ${time}\nPax: ${pax}${
      area ? `\nArea: ${area}` : ""
    }\n\nLa trovi subito nella sezione Prenotazioni.`,
  };
}

// helper per prenotazione da "draft" strutturato
async function toolCreateReservationFromDraft(
  draft: ReservationDraft
): Promise<ToolResult> {
  const date = draft.date ?? todayISO();
  const time = draft.time;
  const pax = draft.pax;
  const name = draft.name;
  const area = draft.area ?? null;

  if (!time || !pax || !name) {
    return {
      ok: false,
      message:
        "Mi mancano ancora alcuni dati obbligatori per salvare la prenotazione (nome, ora, pax).",
    };
  }

  const { error } = await supabase.from("reservations").insert([
    {
      name,
      date,
      time,
      pax,
      area,
      status: "confirmed",
      phone: draft.phone ?? null,
    },
  ]);

  if (error) {
    console.error("toolCreateReservationFromDraft insert error:", error);
    return {
      ok: false,
      message:
        "Non sono riuscito a salvare la prenotazione nel database. Riprova tra poco.",
    };
  }

  return {
    ok: true,
    message: `✅ Prenotazione salvata.\n\nOspite: ${name}\nData: ${date}\nOra: ${time}\nPax: ${pax}${
      area ? `\nArea: ${area}` : ""
    }${draft.phone ? `\nTelefono: ${draft.phone}` : ""}`,
  };
}

// cambio orario prenotazione (semplice: ultimo record per nome+data)
async function toolMoveReservationFromCommand(
  cmd: string
): Promise<ToolResult> {
  const parsed = parseMoveReservationCommand(cmd);
  if (!parsed) {
    return {
      ok: false,
      message:
        "Non ho capito quale prenotazione spostare.\nEsempio:\n\nsposta: Mario Rossi, data=2025-12-24, nuova_ora=22:00",
    };
  }

  const { name, date, newTime } = parsed;
  const { data, error } = await supabase
    .from("reservations")
    .select("id, name, date, time, pax, area, status, created_at")
    .eq("date", date)
    .ilike("name", name)
    .order("created_at", { ascending: false })
    .limit(1);

  if (error) {
    console.error("toolMoveReservation select error:", error);
    return {
      ok: false,
      message: "Errore nel cercare la prenotazione nel database.",
    };
  }

  if (!data || data.length === 0) {
    return {
      ok: false,
      message: `Non ho trovato prenotazioni per "${name}" in data ${date}.`,
    };
  }

  const res = data[0];
  const { error: upErr } = await supabase
    .from("reservations")
    .update({ time: newTime })
    .eq("id", res.id);

  if (upErr) {
    console.error("toolMoveReservation update error:", upErr);
    return {
      ok: false,
      message: "Errore nell'aggiornare l'orario della prenotazione.",
    };
  }

  return {
    ok: true,
    message: `✅ Prenotazione aggiornata per ${res.name}.\n\nData: ${date}\nOrario: ${res.time} → ${newTime}`,
  };
}

// Lista attesa
async function toolWaitingList(): Promise<ToolResult> {
  const { data, error } = await supabase
    .from("waiting_list")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("toolWaitingList error:", error);
    return {
      ok: false,
      message: "Errore nel leggere la lista d'attesa.",
    };
  }

  if (!data || data.length === 0) {
    return {
      ok: true,
      message: "La lista d'attesa è attualmente vuota.",
    };
  }

  const lines = data.map(
    (w: any, idx: number) =>
      `${idx + 1}) ${w.customer_name ?? "Ospite"} — ${
        w.guests ?? "n/d"
      } pax, ${w.desired_time ?? "ora n/d"}`
  );

  return {
    ok: true,
    message: `Lista d'attesa attuale:\n\n${lines.join("\n")}`,
  };
}

// ---------- HANDLER PRINCIPALE ----------

export async function POST(req: Request) {
  try {
    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        { error: "GROQ_API_KEY mancante ⚠️" },
        { status: 500 }
      );
    }


    const body = await req.json();
    const userMessage: string = body?.message?.trim();
    const conversationHistory: { role: string; content: string }[] =
      body?.conversationHistory ?? [];


    if (!userMessage) {
      return NextResponse.json(
        { error: "Campo 'message' mancante" },
        { status: 400 }
      );
    }

    const lower = userMessage.toLowerCase().trim();

    // Prima di tutto: se c'è un flow attivo, gestiscilo
    const flowResponse = await handleActiveFlow(userMessage);
    if (flowResponse) {
      return NextResponse.json({ answer: flowResponse });
    }

    // Non c'è un flow attivo: capiamo cosa vuole l'utente
    const intent = detectIntent(userMessage);


    // CREAZIONE PRENOTAZIONE NATURALE
if (intent === "create_reservation") {
  // Prova a estrarre TUTTI i dati dalla prima frase
  const fullData = parseFullReservationMessage(userMessage);
  
  if (fullData && fullData.name && fullData.phone && fullData.date && fullData.time && fullData.pax) {
    // Tutti i dati ci sono! Salta direttamente a STEP 7 (conferma)
    conversationState.activeFlow = {
      type: "create_reservation",
      step: 7,
      data: fullData,
    };
    
    return NextResponse.json({
      answer:
        "Ecco il riepilogo della prenotazione:\n\n" +
        `👤 Cliente: ${fullData.name}\n` +
        `📞 Telefono: ${fullData.phone}\n` +
        `📅 Data: ${fullData.date}\n` +
        `⏰ Ora: ${fullData.time}\n` +
        (fullData.adults !== undefined
          ? `🍽️ Pax totali: ${fullData.adults + (fullData.children ?? 0)} (Adulti: ${fullData.adults}, Bambini: ${fullData.children ?? 0})\n`
          : `🍽️ Pax: ${fullData.pax}\n`) +
        (fullData.area ? `📍 Area: ${fullData.area}\n` : "") +
        "\nConfermi? (sì / no)",
    });
  }
  
  // Altrimenti, parte da STEP 1 come prima
  conversationState.activeFlow = {
    type: "create_reservation",
    step: 1,
    data: {},
  };
  return NextResponse.json({
    answer: "Perfetto! Iniziamo la prenotazione.\n\nCome si chiama il cliente?",
  });
}

    // ---------- COMANDI DIRETTI (TOOLS) ----------
    if (lower === "help" || lower === "aiuto" || lower === "?") {
      const legend = [
        "📖 Guida rapida assistant",
        "",
        "🔍 Comandi diretti:",
        "• oggi   → riepilogo prenotazioni di oggi",
        "• aree   → elenco aree configurate",
        "• tavoli → stato tavoli",
        "• attesa → lista d'attesa",
        "",
        "🛠 Azioni operative (scrivi così):",
        "• area: Giardino, tavoli=12",
        "• modarea: Giardino, nuovo_nome=Veranda Coperta, tavoli=14",
        "• blocca: tavolo=12, area=Veranda",
        "• sblocca: tavolo=12",
        "• prenota: Mario Rossi, data=2025-12-24, ora=21:00, pax=4, area=Sala Interna",
        "• sposta: Mario Rossi, data=2025-12-24, nuova_ora=22:00",
        "",
        'Oppure usa frasi naturali: "aggiungi una prenotazione per stasera alle 20 in veranda per 4 a nome Luca".',
      ].join("\n");

      return NextResponse.json({ answer: legend });
    }

    const normalized = lower.replace(/^[@#]/, "").trim();

    // --- Comandi moderni senza @ ---
    if (normalized === "oggi") {
      const res = await toolTodayReservations();
      return NextResponse.json({ answer: res.message });
    }

    if (normalized === "aree" || normalized === "area") {
      const res = await toolListAreas();
      return NextResponse.json({ answer: res.message });
    }

    if (normalized === "tavoli" || normalized.includes("tavolo")) {
      const res = await toolListTablesNow();
      return NextResponse.json({ answer: res.message });
    }

    if (normalized === "attesa" || normalized.includes("lista")) {
      const res = await toolWaitingList();
      return NextResponse.json({ answer: res.message });
    }

    // Azioni operative con prefisso (backdoor veloce)
    if (lower.startsWith("area:")) {
      const res = await toolCreateAreaFromCommand(userMessage);
      return NextResponse.json({ answer: res.message });
    }

    if (lower.startsWith("modarea:")) {
      const res = await toolUpdateAreaFromCommand(userMessage);
      return NextResponse.json({ answer: res.message });
    }

    if (lower.startsWith("blocca:")) {
      const res = await toolBlockTableFromCommand(userMessage);
      return NextResponse.json({ answer: res.message });
    }

    if (lower.startsWith("sblocca:")) {
      const res = await toolUnblockTableFromCommand(userMessage);
      return NextResponse.json({ answer: res.message });
    }

    if (lower.startsWith("prenota:")) {
      const res = await toolCreateReservationFromCommand(userMessage);
      return NextResponse.json({ answer: res.message });
    }

    if (lower.startsWith("sposta:")) {
      const res = await toolMoveReservationFromCommand(userMessage);
      return NextResponse.json({ answer: res.message });
    }

    // ---------- DOCUMENTAZIONE INTERNA + LLM ----------

    const { data: docs, error: docsErr } = await supabase
      .from("ai_docs")
      .select("title, section, content")
      .textSearch("content", userMessage, {
        type: "websearch",
        config: "italian",
      })
      .limit(6);
    if (docsErr) {
      console.error("Errore Supabase ai_docs:", docsErr);
    }
    let contextBlocks = "";
    if (docs && docs.length > 0) {
      contextBlocks = docs
        .map(
          (d, idx) =>
            `### Blocco ${idx + 1} — ${
              d.section ?? d.title ?? "senza titolo"
            }\n${d.content}`
        )
        .join("\n\n");
    }

    const systemPrompt = `
Sei l'assistente ufficiale del gestionale ristoranti "Reservio / AI".

STILE RISPOSTA:
- Risposte brevi, chiare, leggere: massimo 5–7 frasi.
- Usa elenco puntato solo se davvero aiuta.
- Niente papiri scolastici, niente passo-passo infinito.
- Parla sempre in italiano, tono moderno e professionale.

COMPITO:
1. Capisci se l'utente vuole:
   - gestire prenotazioni (creare, modificare, spostare, cancellare),
   - vedere stato tavoli / aree,
   - gestire lista d'attesa,
   - capire come usare una funzione del gestionale.




2. Per le prenotazioni:
   - Campi importanti: nome cliente, data, ora, numero pax, area, telefono (se disponibile).
   - Se mancano uno o più campi, NON creare ancora nulla nel database.
   - Invece:
      • riepiloga cosa hai capito (breve),
      • elenca in modo sintetico cosa ti manca (es. "Mi manca: telefono").
      • chiedi in modo diretto quei dati.
   - Se i dati sono completi, prima conferma sempre con un riepilogo sintetico e imposta
     l'azione "tool_create_reservation_from_draft" con status "ready".


3. Quando la richiesta non è operativa (es. "spiegami come funziona X"):
   - Rispondi in modo pratico su cosa cliccare nel gestionale (menu, viste, bottoni),
     MA senza tutorial lunghissimi.
   - Usa sempre un linguaggio concreto: "Vai in Prenotazioni → clicca su Nuova prenotazione".

OUTPUT:
Devi SEMPRE restituire SOLO un JSON valido con questo schema:

{
  "reply": "testo da mostrare all'utente",
  "action": "none" | "tool_list_areas" | "tool_list_tables" | "tool_today_reservations" | "tool_waiting_list" | "tool_create_reservation_from_draft" | "tool_move_reservation",
  "reservationDraft": {
    "status": "none" | "incomplete" | "ready",
    "missingFields": [ "name", "date", "time", "pax", "area", "phone" ],
    "data": {
      "name": string?,
      "date": string?,      // formato ISO YYYY-MM-DD, usa oggi se l'utente dice "oggi" o non specifica
      "time": string?,      // HH:MM
      "pax": number?,
      "area": string?,
      "phone": string?
    }
  }
}




- Se la richiesta non riguarda una prenotazione, imposta "reservationDraft.status" = "none".
- Se ti mancano dati per creare la prenotazione, metti "status" = "incomplete" e compila "missingFields".
- Se è tutto pronto per salvare, metti "status" = "ready" e "action" = "tool_create_reservation_from_draft".
- Se non serve nessuna azione lato server, usa "action" = "none".

NON AGGIUNGERE altro testo fuori dal JSON.`;

    const docPrompt =
      contextBlocks.trim().length > 0
        ? `Questi sono appunti / documentazione interna del gestionale. Usali come fonte principale quando servono:\n\n${contextBlocks}`
        : `Al momento non è disponibile documentazione interna. Se devi spiegare come usare una funzione, basati solo sulla logica tipica di un gestionale per ristoranti e sii prudente.`;

    const groq = new Groq({
      apiKey: process.env.GROQ_API_KEY!,
    });


    // ✅ FIX TypeScript: Casting esplicito per role in tutti i messaggi
    const chat = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      temperature: 0.3,
      messages: [
        { role: "system" as const, content: systemPrompt },
        { role: "system" as const, content: docPrompt },
        // fornisco un po' di contesto conversazionale con casting
        ...conversationHistory.map((m) => ({
          role: (m.role as "user" | "assistant" | "system") || "user",
          content: m.content,
        })),
        { role: "user" as const, content: userMessage },
      ],
    });


    const rawContent =
      chat.choices[0]?.message?.content ??
      '{"reply":"Non riesco a rispondere in questo momento.","action":"none","reservationDraft":{"status":"none"}}';


    let safeReply = rawContent;

    try {
      const parsed = JSON.parse(rawContent) as AssistantPlan;

      let finalText = parsed.reply ?? "Ok.";

      // Se il modello chiede un'azione concreta lato server, la eseguiamo qui
      if (
        parsed.action === "tool_create_reservation_from_draft" &&
        parsed.reservationDraft?.status === "ready" &&
        parsed.reservationDraft.data
      ) {
        const toolRes = await toolCreateReservationFromDraft(
          parsed.reservationDraft.data
        );
        finalText = toolRes.message;
      }

      // In futuro si possono aggiungere altre azioni qui (sposta, ecc.)

      safeReply = finalText;
    } catch (e) {
      console.error("Assistant JSON parse error, uso testo grezzo:", e);
    }

    return NextResponse.json({ answer: safeReply });
  } catch (err: any) {
    console.error("Assistant ERROR:", err);
    return NextResponse.json(
      {
        error: "Errore interno assistant",
        details: String(err?.message ?? err),
      },
      { status: 500 }
    );
  }
}