// app/api/assistant/route.ts

import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseClient";
import { generateQRCodePremium } from "@/lib/generateQrCode";

// ============================================================
//  RAG SEARCH — semantic knowledge base via ai_docs + ai_embeddings
// ============================================================

async function embedQueryGroq(text: string): Promise<number[]> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY mancante");

  const res = await fetch("https://api.groq.com/openai/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      // Modello embedding CORRETTO per Groq
      model: "nomic-embed-text",
      input: text,
    }),
  });

  if (!res.ok) {
    const txt = await res.text();
    console.error("Groq embeddings error:", txt);
    return [];
  }

  const json = await res.json();
  return json.data[0].embedding;
}

async function semanticSearch(question: string) {
  const embedding = await embedQueryGroq(question);
  if (!embedding || embedding.length === 0) return [];

  const { data, error } = await supabase.rpc("match_ai_docs", {
    query_embedding: embedding,
    match_threshold: 0.24,
    match_count: 6,
  });

  if (error) {
    console.error("match_ai_docs error:", error);
    return [];
  }

  return data || [];
}

// ============================================================
//  TIPI DI SUPPORTO BASE
// ============================================================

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
  table_number?: number | null;
};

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
    };

let conversationState: {
  activeFlow: ActiveFlow;
  lastUserMessage?: string;
  lastAIMessage?: string;
} = {
  activeFlow: null,
};

// ============================================================
//  HELPER DATE / NORMALIZZAZIONE
// ============================================================

function todayISO(): string {
  const d = new Date();
  return d.toISOString().split("T")[0];
}

function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

/**
 * Converte input tipo:
 *  - "oggi", "domani", "dopodomani"
 *  - "9" (solo giorno → mese/anno correnti)
 *  - "9/12/2025", "09-12-25"
 *  - "2025-12-09"
 * in `YYYY-MM-DD` oppure null se non valida.
 */
function normalizeDateInput(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let d = raw.toString().trim().toLowerCase();
  if (!d) return null;

  if (d === "oggi") return todayISO();
  if (d === "domani") return addDaysISO(1);
  if (d === "dopodomani") return addDaysISO(2);

  // Solo giorno → usa mese/anno correnti
  if (/^\d{1,2}$/.test(d)) {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = d.padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  // 9/12/2025 o 9-12-25
  if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}$/.test(d)) {
    const parts = d.split(/[-\/]/);
    let day = parts[0].padStart(2, "0");
    let month = parts[1].padStart(2, "0");
    let year = parts[2];
    if (year.length === 2) year = "20" + year;
    return `${year}-${month}-${day}`;
  }

  // Già ISO
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;

  return null;
}

function normalizeTime(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = raw.match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = m[1].padStart(2, "0");
  const min = m[2].padStart(2, "0");
  return `${h}:${min}`;
}

// ============================================================
//  PARSER FULL RESERVATION — Estrae TUTTI i dati da una frase
// ============================================================
function parseFullReservationMessage(message: string): ReservationDraft | null {
  const m = message.toLowerCase();

  // Nome
  let name = "";
  let nameMatch = m.match(/(?:a\s+)?nome\s+([a-zàèéìòù]+)/i);
  if (nameMatch) {
    name = nameMatch[1].trim();
  } else {
    nameMatch = m.match(/prenota\s+([a-zàèéìòù]+)\s+(?:per|alle|a)?/i);
    if (nameMatch) name = nameMatch[1].trim();
  }
  if (!name) return null;

  // Telefono
  const phoneMatch = message.match(
    /(?:telefono|tel|phone|numero|cell|cellulare)[\s:]*([\d\s\-\+]+)/i
  );
  if (!phoneMatch) return null;
  const phone = phoneMatch[1].replace(/\s+/g, "").trim();

  // Data
  let date = "";
  if (m.includes("oggi")) {
    date = todayISO();
  } else if (m.includes("domani")) {
    date = addDaysISO(1);
  } else if (m.includes("dopodomani")) {
    date = addDaysISO(2);
  } else {
    const dateMatch = message.match(
      /(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/
    );
    if (dateMatch) {
      const norm = normalizeDateInput(dateMatch[1]);
      if (!norm) return null;
      date = norm;
    } else {
      return null;
    }
  }

  // Ora
  const timeMatch = message.match(/(?:alle|ore|a|at)\s+(\d{1,2}):(\d{2})/i);
  if (!timeMatch) return null;
  const time = `${timeMatch[1].padStart(2, "0")}:${timeMatch[2]}`;

  // Pax / adulti / bambini
  let adults = 0;
  let children = 0;
  let pax = 0;

  const numberWords: { [key: string]: number } = {
    uno: 1,
    una: 1,
    due: 2,
    tre: 3,
    quattro: 4,
    cinque: 5,
    sei: 6,
    sette: 7,
    otto: 8,
    nove: 9,
    dieci: 10,
    undici: 11,
    dodici: 12,
  };

  let mixedMatch = message.match(
    /(\d+)\s*(?:pax|persone|coperti)?[\s,]*(?:di cui|con|di)\s+(\d+)\s*(?:bambini|ragazzi|bimbi)/i
  );
  if (mixedMatch) {
    const total = parseInt(mixedMatch[1], 10);
    const childCount = parseInt(mixedMatch[2], 10);
    children = childCount;
    adults = total - children;
    pax = total;
  } else {
    mixedMatch = message.match(
      /(\d+)\s*(?:pax|persone|coperti)?[\s,]*(?:di cui|con|di)\s+([a-zàèéìòù]+)\s+(?:bambini|ragazzi|bimbi)/i
    );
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

  // Area
  const areaMatch = message.match(
    /(?:area|sala|zona|veranda|giardino)\s+([a-zàèéìòù\s]+?)(?:\s*,|$)/i
  );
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
//  PARSER COMANDI DI SUPPORTO (area:, modarea:, blocca:, ecc.)
// ============================================================
function parseCreateAreaCommand(raw: string): {
  name: string;
  tables: number;
} | null {
  const withoutPrefix = raw.replace(/^area\s*:/i, "").trim();
  if (!withoutPrefix) return null;

  const parts = withoutPrefix.split(",");
  const name = parts[0].trim();
  if (!name) return null;

  let tables = 0;
  const matchNum =
    withoutPrefix.match(/tavoli\s*=\s*(\d+)/i) ||
    withoutPrefix.match(/(\d+)\s*tavoli?/i);

  if (matchNum) tables = parseInt(matchNum[1], 10);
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

  if (newNameMatch) newName = newNameMatch[1].trim();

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

function parseBlockTableCommand(raw: string): {
  tableNumber: number;
  areaName?: string;
} | null {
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

  if (areaMatch) areaName = areaMatch[1].trim();

  return { tableNumber, areaName };
}

function parseUnblockTableCommand(raw: string): {
  tableNumber: number;
  areaName?: string;
} | null {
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

  if (areaMatch) areaName = areaMatch[1].trim();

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

  const dateMatch = withoutPrefix.match(/data\s*=\s*([0-9\-\/]+)/i);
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

  const dateMatch = withoutPrefix.match(/data\s*=\s*([0-9\-\/]+)/i);
  const newTimeMatch =
    withoutPrefix.match(/nuova_ora\s*=\s*([0-9:]+)/i) ||
    withoutPrefix.match(/ora_nuova\s*=\s*([0-9:]+)/i) ||
    withoutPrefix.match(/ora\s*=\s*([0-9:]+)/i);

  if (!dateMatch || !newTimeMatch) return null;

  const date = dateMatch[1];
  const newTime = newTimeMatch[1];
  return { name, date, newTime };
}

// ============================================================
//  ACTIVE FLOW HANDLER — CREA PRENOTAZIONE GUIDATA
// ============================================================
async function handleActiveFlow(userMsg: string): Promise<string | null> {
  const flow = conversationState.activeFlow;
  if (!flow) return null;

  if (flow.type === "create_reservation") {
    // STEP 1 — Nome
    if (flow.step === 1) {
      flow.data.name = userMsg.trim();
      flow.step = 2;
      return "Perfetto. Qual è il numero di telefono del cliente?";
    }

    // STEP 2 — Telefono
    if (flow.step === 2) {
      flow.data.phone = userMsg.trim();
      flow.step = 3;
      return "Ottimo. Per che giorno desideri la prenotazione? (es: 2025-12-04 oppure 'oggi', 'domani')";
    }

    // STEP 3 — Data
    if (flow.step === 3) {
      const normalized = normalizeDateInput(userMsg);
      if (!normalized) {
        return "❌ La data non è valida. Usa 'oggi', 'domani' oppure formato AAAA-MM-GG.";
      }
      flow.data.date = normalized;
      flow.step = 4;
      return "A che ora? (es: 20:30)";
    }

    // STEP 4 — Ora
    if (flow.step === 4) {
      const time = normalizeTime(userMsg.trim());
      if (!time) {
        return "❌ Non ho capito l'orario. Scrivi ad esempio 20:30.";
      }
      flow.data.time = time;
      flow.step = 5;
      return "Quanti coperti?";
    }

    // STEP 5 — Pax
    if (flow.step === 5) {
      const text = userMsg.toLowerCase().trim();
      const regex = /(\d+)\s*a(?:dulti|)?[\s,]*(\d+)\s*b/i;
      const match = text.match(regex);

      if (match) {
        const adults = parseInt(match[1], 10);
        const children = parseInt(match[2], 10);
        flow.data.adults = adults;
        flow.data.children = children;
        flow.data.pax = adults + children;
        flow.step = 6;

        const { data: areas } = await supabase
          .from("restaurant_areas")
          .select("name");
        const areasList =
          areas?.map((a) => a.name).join(", ") || "nessuna area configurata";

        return `Perfetto. Totale pax: ${
          adults + children
        } (Adulti: ${adults}, Bambini: ${children}).\n\nIn quale area? Le aree disponibili sono: ${areasList}`;
      }

      const pax = parseInt(text, 10);
      if (!isNaN(pax) && pax > 0) {
        flow.data.pax = pax;
        flow.data.adults = pax;
        flow.data.children = 0;
        flow.step = 5.5;
        return `Hai indicato ${pax} pax totali.\nSono tutti adulti? (sì / no)\n\nSe no, indicami così: "2 adulti 3 bambini".`;
      }

      return 'Non ho capito i pax. Puoi scrivere ad esempio:\n• 4\n• 2 adulti 2 bambini\n• 3a 1b';
    }

    // STEP 5.5 — Conferma adulti
    if (flow.step === 5.5) {
      const l = userMsg.toLowerCase().trim();

      if (l.startsWith("s")) {
        flow.step = 6;
        const { data: areas } = await supabase
          .from("restaurant_areas")
          .select("name");
        const areasList =
          areas?.map((a) => a.name).join(", ") || "nessuna area configurata";
        return `Perfetto. In quale area? Le aree disponibili sono: ${areasList}`;
      }

      flow.step = 5;
      return `Ok, indicami la composizione.\nEsempio: "2 adulti 3 bambini"`;
    }

    // STEP 6 — Area
    if (flow.step === 6) {
      const raw = userMsg.trim().toLowerCase();
      const { data: areas } = await supabase
        .from("restaurant_areas")
        .select("name");
      const validAreas = areas?.map((a) => a.name) ?? [];

      if (!validAreas.length) return "⚠️ Nessuna area configurata.";

      let selectedArea =
        validAreas.find((a) => a.toLowerCase() === raw) ||
        validAreas.find((a) => a.toLowerCase().startsWith(raw)) ||
        validAreas.find((a) => a.toLowerCase().includes(raw));

      if (!selectedArea) {
        return `❌ L'area "${userMsg}" non esiste.\nAree disponibili: ${validAreas.join(
          ", "
        )}`;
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
          ? `🍽️ Pax totali: ${
              r.adults + (r.children ?? 0)
            } (Adulti: ${r.adults}, Bambini: ${r.children ?? 0})\n`
          : `🍽️ Pax: ${r.pax}\n`) +
        `📍 Area: ${r.area}\n\n` +
        "Confermi? (sì / no)"
      );
    }

    // STEP 7 — Conferma e salvataggio
    if (flow.step === 7) {
      if (!userMsg.toLowerCase().startsWith("s")) {
        conversationState.activeFlow = null;
        return "Ok, prenotazione annullata.";
      }

      const r = flow.data as ReservationDraft;

      // Normalizzazione data finale
      const finalDate = normalizeDateInput(r.date ?? "") ?? todayISO();
      r.date = finalDate;

      const totalPax =
        (r.pax ?? ((r.adults ?? 0) + (r.children ?? 0))) || 1;

      const { data: insertedRows, error: insertErr } = await supabase
        .from("reservations")
        .insert([
          {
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
            qr_url: null,
          },
        ])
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

      // Generazione QR — fault tolerant
      let qrUrl: string | null = null;
      try {
        qrUrl = await generateQRCodePremium({
          id: inserted.id,
          nome: inserted.name,
          data: inserted.date,
          ora: inserted.time,
          pax: inserted.pax,
          table_number: inserted.table_number ?? null,
        });
      } catch (err) {
        console.error("QR generation error:", err);
      }

      if (qrUrl) {
        await supabase
          .from("reservations")
          .update({ qr_url: qrUrl })
          .eq("id", inserted.id);
      }

      // WhatsApp pending (se c'è telefono)
      if (r.phone) {
        const messageBody = [
          "✅ Prenotazione confermata",
          `👤 Cliente: ${inserted.name}`,
          `📅 Data: ${inserted.date}`,
          `⏰ Ora: ${inserted.time}`,
          `🍽️ Coperti: ${inserted.pax}`,
          inserted.area ? `📍 Area: ${inserted.area}` : "",
          qrUrl ? `🎫 QR check-in: ${qrUrl}` : "",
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
          meta_message_id: null,
        });
      }

      conversationState.activeFlow = null;

      const riepilogoPax =
        r.adults !== undefined && r.children !== undefined
          ? `${(r.adults ?? 0) + (r.children ?? 0)} (Adulti: ${
              r.adults ?? 0
            }, Bambini: ${r.children ?? 0})`
          : `${totalPax}`;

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
  }

  return null;
}

// ============================================================
//  TOOLS OPERATIVI BASE (aree / tavoli / prenotazioni)
// ============================================================

// Aree
async function toolListAreas(): Promise<ToolResult> {
  const { data, error } = await supabase
    .from("restaurant_areas")
    .select("name, max_tables")
    .order("name", { ascending: true });

  if (error) {
    console.error("toolListAreas error:", error);
    return { ok: false, message: "Errore nel leggere le aree dal database." };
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
        "Non sono riuscito a capire i parametri. Usa ad esempio:\n\narea: Giardino, tavoli=12",
    };
  }

  const { name, tables } = parsed;
  const { data: existing, error: exErr } = await supabase
    .from("restaurant_areas")
    .select("id")
    .ilike("name", name)
    .maybeSingle();

  if (exErr) console.error("toolCreateArea existing error:", exErr);

  if (existing) {
    return {
      ok: false,
      message: `Esiste già un'area chiamata "${name}".`,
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
    }`,
  };
}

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
    return { ok: false, message: "Errore nel cercare l'area nel database." };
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
    return { ok: false, message: "Errore nell'aggiornare l'area." };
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
    .select(
      `
      table_number,
      status,
      guests_count,
      capacity,
      area_id,
      restaurant_areas ( name )
    `
    )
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
        .map((t: any) => {
          const ra: any = t.restaurant_areas;
          const actualAreaName = Array.isArray(ra)
            ? ra[0]?.name ?? "area non assegnata"
            : ra?.name ?? "area non assegnata";

          return `  - Tavolo ${t.table_number} (${actualAreaName}) – capienza ${
            t.capacity ?? "n/d"
          }`;
        })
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

  const { tableNumber, areaName } = parsed;

  const { data, error } = await supabase
    .from("table_occupancy")
    .select(
      `
      id,
      table_number,
      status,
      capacity,
      area_id,
      restaurant_areas ( name )
    `
    )
    .eq("table_number", tableNumber)
    .limit(1);

  if (error) {
    console.error("toolBlockTable error:", error);
    return { ok: false, message: "Errore nel cercare il tavolo nel database." };
  }

  if (!data || data.length === 0) {
    return {
      ok: false,
      message: `Non ho trovato il tavolo ${tableNumber} nella piantina.`,
    };
  }

  const table = data[0];
  const ra: any = table.restaurant_areas;
  const actualAreaName = Array.isArray(ra)
    ? ra[0]?.name ?? "area non assegnata"
    : ra?.name ?? "area non assegnata";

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

  let extra = "";
  if (areaName) {
    const reqNorm = areaName.toLowerCase().trim();
    const actNorm = String(actualAreaName).toLowerCase().trim();
    if (reqNorm && actNorm && reqNorm !== actNorm) {
      extra =
        `\nℹ️ Nota: il tavolo ${tableNumber} risulta in "${actualAreaName}", ` +
        `non in "${areaName}".`;
    }
  }

  return {
    ok: true,
    message:
      `✅ Tavolo ${tableNumber} (${actualAreaName}) segnato come NON DISPONIBILE (status=blocked).` +
      extra,
  };
}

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
    return { ok: false, message: "Errore nel cercare il tavolo nel database." };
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

// Prenotazioni di oggi (usa direttamente reservations.area)
async function toolTodayReservations(): Promise<ToolResult> {
  const today = todayISO();

  const { data, error } = await supabase
    .from("reservations")
    .select("name,time,pax,status,area")
    .eq("date", today)
    .order("time", { ascending: true });

  if (error) {
    console.error("toolTodayReservations error:", error);
    return { ok: false, message: "Errore nel leggere le prenotazioni di oggi." };
  }

  if (!data || data.length === 0) {
    return { ok: true, message: `Oggi (${today}) non risultano prenotazioni.` };
  }

  const lines = data.map((r: any) => {
    const areaName = r.area || "area non assegnata";
    return `• ${r.time} — ${r.name} (${r.pax} pax) — ${areaName} [${r.status}]`;
  });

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

  const dateNorm = normalizeDateInput(parsed.date);
  if (!dateNorm) {
    return {
      ok: false,
      message: "La data non è valida. Usa formato AAAA-MM-GG o 'oggi'.",
    };
  }

  const { name, time, pax, area } = parsed;
  const { error } = await supabase.from("reservations").insert([
    {
      name,
      date: dateNorm,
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
    message: `✅ Prenotazione creata:\n\nOspite: ${name}\nData: ${dateNorm}\nOra: ${time}\nPax: ${pax}${
      area ? `\nArea: ${area}` : ""
    }`,
  };
}

async function toolCreateReservationFromDraft(
  draft: ReservationDraft
): Promise<ToolResult> {
  const date = normalizeDateInput(draft.date ?? "") ?? todayISO();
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
    message: `✅ Prenotazione salvata.\n\nOspite: ${
      name
    }\nData: ${date}\nOra: ${time}\nPax: ${pax}${
      area ? `\nArea: ${area}` : ""
    }${draft.phone ? `\nTelefono: ${draft.phone}` : ""}`,
  };
}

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
  const dateNorm = normalizeDateInput(date);
  if (!dateNorm) {
    return { ok: false, message: "Data non valida." };
  }

  const { data, error } = await supabase
    .from("reservations")
    .select("id, name, date, time, pax, area, status, created_at")
    .eq("date", dateNorm)
    .ilike("name", name)
    .order("created_at", { ascending: false })
    .limit(1);

  if (error) {
    console.error("toolMoveReservation select error:", error);
    return { ok: false, message: "Errore nel cercare la prenotazione nel database." };
  }

  if (!data || data.length === 0) {
    return {
      ok: false,
      message: `Non ho trovato prenotazioni per "${name}" in data ${dateNorm}.`,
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
    message: `✅ Prenotazione aggiornata per ${res.name}.\n\nData: ${dateNorm}\nOrario: ${res.time} → ${newTime}`,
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
    return { ok: false, message: "Errore nel leggere la lista d'attesa." };
  }

  if (!data || data.length === 0) {
    return { ok: true, message: "La lista d'attesa è attualmente vuota." };
  }

  const lines = data.map(
    (w: any, idx: number) =>
      `${idx + 1}) ${w.name ?? "Ospite"} — ${
        w.party_size ?? "n/d"
      } pax, ${w.reservation_time ?? "ora n/d"}`
  );

  return {
    ok: true,
    message: `Lista d'attesa attuale:\n\n${lines.join("\n")}`,
  };
}

// ============================================================
//  NOTIFICATION SYSTEM (alert interni)
// ============================================================
type AlertNotification = {
  id: string;
  type: "warning" | "critical" | "info";
  title: string;
  message: string;
  timestamp: Date;
  restaurant_id?: string;
};

class NotificationManager {
  private alerts: AlertNotification[] = [];

  addAlert(
    type: "warning" | "critical" | "info",
    title: string,
    message: string
  ): AlertNotification {
    const alert: AlertNotification = {
      id: `alert_${Date.now()}`,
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

  clearAlerts(): void {
    this.alerts = [];
  }

  formatAlertMessage(): string {
    if (this.alerts.length === 0) return "✅ Nessun alert critico";

    let msg = `🚨 **Avvisi e Notifiche** (${this.alerts.length})\n\n`;
    const critical = this.alerts.filter((a) => a.type === "critical");
    const warnings = this.alerts.filter((a) => a.type === "warning");
    const info = this.alerts.filter((a) => a.type === "info");

    if (critical.length > 0) {
      msg += `🔴 **CRITICI** (${critical.length}):\n`;
      critical.forEach((a) => {
        msg += `  • ${a.title}: ${a.message}\n`;
      });
      msg += "\n";
    }

    if (warnings.length > 0) {
      msg += `🟡 **AVVISI** (${warnings.length}):\n`;
      warnings.forEach((a) => {
        msg += `  • ${a.title}: ${a.message}\n`;
      });
      msg += "\n";
    }

    if (info.length > 0) {
      msg += `ℹ️ **INFO** (${info.length}):\n`;
      info.slice(0, 3).forEach((a) => {
        msg += `  • ${a.title}\n`;
      });
    }

    return msg;
  }
}

const notificationManager = new NotificationManager();

// ============================================================
//  VIEW / STATS / CLIENTI (versione compatta)
// ============================================================
async function handleViewReservations(params: any): Promise<string> {
  const rawDate = params.date || "oggi";
  const norm = normalizeDateInput(rawDate) ?? todayISO();

  const { data, error } = await supabase
    .from("reservations")
    .select("*")
    .eq("date", norm)
    .order("time");

  if (error || !data?.length) {
    return `📅 Nessuna prenotazione per il ${norm}`;
  }

  const summary = data.reduce(
    (acc, r: any) => {
      acc.total += r.pax;
      acc.count += 1;
      return acc;
    },
    { total: 0, count: 0 }
  );

  let msg = `📋 **Prenotazioni del ${norm}**\n\n`;
  msg += `Totale: ${summary.count} prenotazioni | ${summary.total} pax\n\n`;

  data.forEach((r: any) => {
    const tableInfo = r.table_number ? ` | 🪑 Tavolo ${r.table_number}` : "";
    msg += `• ${r.time} - ${r.name} (${r.pax} pax, ${r.area})${tableInfo}\n`;
  });

  return msg;
}

async function handleStatsArea(params: any): Promise<string> {
  const area = params.area || "all";
  const rawDate = params.date || "oggi";
  const norm = normalizeDateInput(rawDate) ?? todayISO();

  let query = supabase.from("reservations").select("*").eq("date", norm);
  if (area !== "all") query = query.ilike("area", `%${area}%`);

  const { data, error } = await query;

  if (error || !data?.length) {
    return `📍 Nessun dato per l'area ${area} il ${norm}`;
  }

  const totalPax = (data as any[]).reduce((sum, r) => sum + r.pax, 0);
  const count = data.length;

  return (
    `📊 **Statistiche Area: ${area}**\n\n` +
    `📅 Data: ${norm}\n` +
    `👥 Prenotazioni: ${count}\n` +
    `🍽️ Coperti totali: ${totalPax}\n` +
    `📈 Media per prenotazione: ${(totalPax / count).toFixed(1)}`
  );
}

async function handleStatsSlot(params: any): Promise<string> {
  const rawDate = params.date || "oggi";
  const norm = normalizeDateInput(rawDate) ?? todayISO();

  const time = params.time;
  if (!time) return "⏰ Specifica l'orario (es: '20:30')";

  const { data, error } = await supabase
    .from("reservations")
    .select("*")
    .eq("date", norm)
    .eq("time", time);

  if (error || !data?.length) {
    return `⏰ Nessuna prenotazione per le ${time} del ${norm}`;
  }

  const totalPax = (data as any[]).reduce((sum, r) => sum + r.pax, 0);

  return (
    `⏰ **Occupazione Slot ${time}**\n\n` +
    `📅 Data: ${norm}\n` +
    `📊 Prenotazioni: ${data.length}\n` +
    `👥 Coperti totali: ${totalPax}\n` +
    `🏪 Aree: ${[...new Set(data.map((r: any) => r.area))].join(", ")}`
  );
}

async function handleSearchClient(params: any): Promise<string> {
  if (!params.name && !params.phone) {
    return "👤 Specifica il nome o il numero di telefono del cliente";
  }

  let query = supabase.from("reservations").select("*");

  if (params.name) {
    query = query.ilike("name", `%${params.name}%`);
  } else if (params.phone) {
    query = query.eq("phone", params.phone);
  }

  const { data, error } = await query;

  if (error || !data?.length) return "❌ Cliente non trovato";

  const latest: any = data[0];
  return (
    `👤 **Cliente trovato**\n\n` +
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

  if (error || !data?.length) {
    return `📜 Nessuna cronologia per ${params.name}`;
  }

  let msg = `📜 **Storico Cliente: ${params.name}**\n\n`;
  (data as any[]).forEach((r) => {
    msg += `• ${r.date} ${r.time} - ${r.pax} pax (${r.area})${
      r.table_number ? ` 🪑 ${r.table_number}` : ""
    }\n`;
  });
  return msg;
}

async function handleCancelReservation(params: any): Promise<string> {
  if (!params.name) return "❌ Specifica il nome del cliente da cancellare";

  const { data, error: findError } = await supabase
    .from("reservations")
    .select("*")
    .ilike("name", `%${params.name}%`)
    .order("date", { ascending: false })
    .limit(1);

  if (findError || !data?.length) {
    return `❌ Nessuna prenotazione trovata per ${params.name}`;
  }

  const reservation: any = data[0];

  if (reservation.table_number) {
    await supabase
      .from("table_occupancy")
      .update({ status: "free", current_reservation_id: null })
      .eq("table_number", reservation.table_number);
  }

  const { error: deleteError } = await supabase
    .from("reservations")
    .delete()
    .eq("id", reservation.id);

  if (deleteError) {
    notificationManager.addAlert(
      "critical",
      "Errore cancellazione",
      deleteError.message
    );
    return `❌ Errore nella cancellazione: ${deleteError.message}`;
  }

  notificationManager.addAlert(
    "info",
    "Prenotazione cancellata",
    `${reservation.name} - ${reservation.date} ${reservation.time}`
  );

  return (
    `✅ Prenotazione cancellata!\n\n` +
    `👤 Cliente: ${reservation.name}\n` +
    `📅 Data: ${reservation.date}\n` +
    `⏰ Ora: ${reservation.time}\n` +
    `🍽️ Pax: ${reservation.pax}`
  );
}

async function handleModifyReservation(params: any): Promise<string> {
  if (!params.name) return "❌ Specifica il nome del cliente";

  const { data, error: findError } = await supabase
    .from("reservations")
    .select("*")
    .ilike("name", `%${params.name}%`)
    .order("date", { ascending: false })
    .limit(1);

  if (findError || !data?.length) {
    return `❌ Nessuna prenotazione trovata per ${params.name}`;
  }

  const reservation: any = data[0];

  if (params.newTime) {
    const { error: updateError } = await supabase
      .from("reservations")
      .update({ time: params.newTime })
      .eq("id", reservation.id);

    if (updateError) {
      notificationManager.addAlert(
        "critical",
        "Errore modifica",
        updateError.message
      );
      return `❌ Errore nell'aggiornamento: ${updateError.message}`;
    }

    notificationManager.addAlert(
      "info",
      "Prenotazione modificata",
      `${reservation.name}: ${reservation.time} → ${params.newTime}`
    );

    return (
      `✅ Prenotazione modificata!\n\n` +
      `👤 Cliente: ${reservation.name}\n` +
      `📅 Data: ${reservation.date}\n` +
      `⏰ Nuova ora: ${params.newTime}\n` +
      `🍽️ Pax: ${reservation.pax}`
    );
  }

  return (
    `ℹ️ Prenotazione trovata:\n\n` +
    `👤 Cliente: ${reservation.name}\n` +
    `📅 Data: ${reservation.date}\n` +
    `⏰ Ora attuale: ${reservation.time}\n` +
    `🍽️ Pax: ${reservation.pax}\n\n` +
    `Specifica la nuova ora (es: "modifica ${params.name} alle 21:30")`
  );
}

async function handleTableStatus(params: any): Promise<string> {
  let query = supabase.from("table_occupancy").select("*");

  if (params.area) {
    // opzionale: filtro area in futuro
  }

  const { data, error } = await query;

  if (error || !data?.length) {
    return `🪑 Nessun tavolo${
      params.area ? ` in ${params.area}` : ""
    } configurato`;
  }

  const available = (data as any[]).filter((t) => t.status === "free").length;
  const occupied = (data as any[]).filter((t) => t.status === "occupied")
    .length;
  const blocked = (data as any[]).filter((t) =>
    String(t.status).toLowerCase().includes("block")
  ).length;

  let msg = `🪑 **Stato Tavoli**${
    params.area ? ` - ${params.area}` : ""
  }\n\n`;
  msg += `✅ Liberi: ${available}\n`;
  msg += `🟢 Occupati: ${occupied}\n`;
  msg += `🔴 Bloccati: ${blocked}\n`;
  msg += `📊 Totale: ${data.length}\n\n`;

  msg += `📋 **Dettagli**:\n`;
  (data as any[]).forEach((table) => {
    const statusIcon =
      table.status === "free"
        ? "✅"
        : table.status === "occupied"
        ? "🟢"
        : "🔴";
    msg += `${statusIcon} Tavolo ${table.table_number} (${
      table.capacity ?? "n/d"
    } posti)\n`;
  });

  return msg;
}

// ============================================================
//  GROQ — chiamata generica + modalità "WePax"
// ============================================================
async function callGroqAPI(
  prompt: string,
  context: string = ""
): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return "⚠️ Groq API key non configurato";

  const systemPrompt = `Tu sei WePax, l'assistente intelligente di un ristorante.
${context}
Rispondi in modo amichevole, conciso e pratico. Usa emoji quando appropriato.
Se non sai rispondere, suggerisci un'azione operativa nel gestionale.`;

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
          model: "llama-3.3-70b-versatile",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: prompt },
          ],
          temperature: 0.4,
          max_tokens: 600,
        }),
      }
    );

    if (!response.ok) {
      const err = await response.json().catch(() => null);
      throw new Error(err?.error?.message || "API Error");
    }

    const data = await response.json();
    return data.choices[0]?.message?.content?.trim() ?? "Risposta vuota.";
  } catch (error) {
    console.error("Groq API error:", error);
    return `❌ Errore Groq: ${
      error instanceof Error ? error.message : "Unknown"
    }`;
  }
}

async function detectWePaxActivation(userMsg: string): Promise<boolean> {
  const activationPhrases = [
    /^reservio/i,
    /^ehi reservio/i,
    /^ok reservio/i,
    /^ciao reservio/i,
    /^reservio,/i,
  ];
  const lower = userMsg.trim().toLowerCase();
  return activationPhrases.some((pattern) => pattern.test(lower));
}

async function handleWePaxGenAI(userMsg: string): Promise<string> {
  const commandText = userMsg
    .replace(/^reservio[,\s]*/i, "")
    .replace(/^(ehi|ok|ciao)\s+reservio[,\s]*/i, "")
    .trim();

  if (!commandText) {
    return (
      "👋 Ciao! Sono WePax, l'assistente del ristorante.\n\n" +
      "Puoi chiedermi ad esempio:\n" +
      "• 'WePax, quanti prenotati oggi?'\n" +
      "• 'WePax, qual è l'occupazione alle 20:30?'\n" +
      "• 'WePax, come gestire un cliente difficile?'"
    );
  }

  const today = todayISO();
  const { data: reservations } = await supabase
    .from("reservations")
    .select("*")
    .eq("date", today);

  const context = `
Dati attuali del ristorante:
- Data odierna: ${today}
- Prenotazioni totali oggi: ${reservations?.length || 0}
- Coperti totali: ${
    reservations?.reduce((sum, r: any) => sum + r.pax, 0) || 0
  }
`;

  return await callGroqAPI(commandText, context);
}

// ============================================================
//  PARSER COMANDI "NATURALI" (regex) + EXECUTOR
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
  | "get_alerts"
  | "generate_report"
  | "unknown";

interface Command {
  type: CommandType;
  params: Record<string, any>;
  confidence: number;
}

async function parseUserCommand(userMsg: string): Promise<Command> {
  const m = userMsg.toLowerCase().trim();
  const confidence = 0.85;

  if (/^prenota|^nuova prenotazione|^nuovo|voglio prenotare/.test(m)) {
    return { type: "create_reservation", params: {}, confidence };
  }

  if (
    /quante prenotazioni|vedi prenotazioni|mostra prenotazioni|lista prenotazioni/.test(
      m
    )
  ) {
    const dateMatch = m.match(
      /(oggi|domani|dopodomani|(\d{4}-\d{2}-\d{2}))/i
    );
    return {
      type: "view_reservations",
      params: { date: dateMatch?.[1] || "oggi" },
      confidence,
    };
  }

  if (
    /quanti.*area|occupazione.*area|pax.*area|prenotazioni.*area/.test(m)
  ) {
    const areaMatch = m.match(
      /area\s+([a-zàèéìòù\s]+?)(?:\s+(?:oggi|domani|dopodomani)?|$)/i
    );
    const dateMatch = m.match(
      /(oggi|domani|dopodomani|(\d{4}-\d{2}-\d{2}))/i
    );
    return {
      type: "stats_area",
      params: {
        area: areaMatch?.[1] || "all",
        date: dateMatch?.[1] || "oggi",
      },
      confidence,
    };
  }

  if (
    /quanti.*slot|occupazione.*ora|prenotazioni.*ore|fascia oraria/.test(m)
  ) {
    const timeMatch = m.match(/(\d{1,2}):(\d{2})/);
    const dateMatch = m.match(
      /(oggi|domani|dopodomani|(\d{4}-\d{2}-\d{2}))/i
    );
    return {
      type: "stats_slot",
      params: {
        time: timeMatch ? `${timeMatch[1]}:${timeMatch[2]}` : null,
        date: dateMatch?.[1] || "oggi",
      },
      confidence,
    };
  }

  if (/cercami|trova.*cliente|chi è|info.*cliente/.test(m)) {
    const nameMatch = m.match(
      /cliente\s+([a-zàèéìòù\s]+?)(?:\s+(?:telefono|numero)?|$)/i
    );
    return {
      type: "search_client",
      params: { name: nameMatch?.[1], phone: m.match(/(\d{10,})/)?.[1] },
      confidence,
    };
  }

  if (
    /storico|storia|cronologia|precedenti|prenotazioni.*passate/.test(m)
  ) {
    const nameMatch = m.match(/di\s+([a-zàèéìòù\s]+)$/i);
    return {
      type: "client_history",
      params: { name: nameMatch?.[1] },
      confidence,
    };
  }

  if (/cancell|annulla.*prenotazione|delete|rimuovi/.test(m)) {
    const nameMatch = m.match(/(?:per|di)\s+([a-zàèéìòù\s]+)$/i);
    return {
      type: "cancel_reservation",
      params: { name: nameMatch?.[1] },
      confidence,
    };
  }

  if (/modifica|cambia|sposta|aggiorna.*prenotazione/.test(m)) {
    const nameMatch = m.match(/modifica\s+([a-zàèéìòù\s]+?)(?:\s+a|alle|$)/i);
    const newTimeMatch = m.match(/(?:a|alle)\s+(\d{1,2}):(\d{2})/);
    return {
      type: "modify_reservation",
      params: {
        name: nameMatch?.[1],
        newTime: newTimeMatch
          ? `${newTimeMatch[1]}:${newTimeMatch[2]}`
          : null,
      },
      confidence,
    };
  }

  if (/tavoli|liberi|occupati|disponibili|stato tavoli/.test(m)) {
    const areaMatch = m.match(/area\s+([a-zàèéìòù\s]+?)(?:\s+|$)/i);
    return {
      type: "table_status",
      params: { area: areaMatch?.[1] },
      confidence,
    };
  }

  if (/alert|avvisi|notifiche|problemi|errori/.test(m)) {
    return { type: "get_alerts", params: {}, confidence };
  }

  if (/report|statistiche|analisi|dashboard|export|esporta/.test(m)) {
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
    `🎯 Comando: ${command.type} | Confidenza: ${(
      command.confidence * 100
    ).toFixed(0)}%`
  );

  try {
    switch (command.type) {
      case "create_reservation":
        conversationState.activeFlow = {
          type: "create_reservation",
          step: 1,
          data: {},
        };
        return "✏️ Iniziamo una nuova prenotazione. Come si chiama il cliente?";

      case "view_reservations":
        return await handleViewReservations(command.params);

      case "stats_area":
        return await handleStatsArea(command.params);

      case "stats_slot":
        return await handleStatsSlot(command.params);

      case "search_client":
        return await handleSearchClient(command.params);

      case "cancel_reservation":
        return await handleCancelReservation(command.params);

      case "modify_reservation":
        return await handleModifyReservation(command.params);

      case "table_status":
        return await handleTableStatus(command.params);

      case "client_history":
        return await handleClientHistory(command.params);

      case "get_alerts":
        return notificationManager.formatAlertMessage();

      case "generate_report":
        return `📊 Report ${command.params.period} in generazione...`;

      default:
        return (
          "❓ Non ho capito il comando.\n\n" +
          "Esempi:\n" +
          "• Prenotazioni: 'prenota Mario'\n" +
          "• Stato tavoli: 'stato tavoli ristorante'\n" +
          "• Statistiche: 'quanti pax area ristorante oggi'\n" +
          "• Cliente: 'cercami il cliente William'\n" +
          "• Alert: 'mostra alert'\n"
        );
    }
  } catch (error) {
    notificationManager.addAlert(
      "critical",
      "Errore comando",
      error instanceof Error ? error.message : "Unknown"
    );
    return `❌ Errore: ${
      error instanceof Error ? error.message : "Unknown error"
    }`;
  }
}

// ============================================================
//  LOG INTERAZIONI (interaction_logs) — best effort
// ============================================================
async function safeLogInteraction(
  user_message: string,
  ai_response: string,
  context: Record<string, any>
) {
  try {
    await supabase.from("interaction_logs").insert({
      user_message,
      ai_response,
      context,
    });
  } catch (err) {
    console.error("interaction_logs insert error (ignored):", err);
  }
}

// ============================================================
//  HANDLER PRINCIPALE ROUTE
// ============================================================
export async function POST(req: Request) {
  const body = await req.json();
  const userMessage: string = body?.message?.trim();
  if (!userMessage) {
    return NextResponse.json(
      { error: "Campo 'message' mancante" },
      { status: 400 }
    );
  }

  const lower = userMessage.toLowerCase().trim();

  // 1️⃣ Flow guidato già attivo?
  const flowResponse = await handleActiveFlow(userMessage);
  if (flowResponse) {
    await safeLogInteraction(userMessage, flowResponse, {
      flow: conversationState.activeFlow?.type ?? "ended",
    });
    return NextResponse.json({ answer: flowResponse });
  }

  // 2️⃣ Comandi di NAVIGAZIONE viste (frontend: interpreta action)
  if (/(apri|mostra|vai a).*(calendario|calendar)/i.test(userMessage)) {
    const answer = "Apro il calendario prenotazioni.";
    await safeLogInteraction(userMessage, answer, { action: "calendar" });
    return NextResponse.json({
      answer,
      action: { type: "navigate", target: "/admin/calendar" },
    });
  }

  if (
    /(apri|mostra|vai a).*(gestione tavoli|tavoli|piantina|plantina)/i.test(
      userMessage
    )
  ) {
    const answer = "Apro la gestione tavoli.";
    await safeLogInteraction(userMessage, answer, { action: "tables" });
    return NextResponse.json({
      answer,
      action: { type: "navigate", target: "/admin/tables/advanced-page" },
    });
  }

  if (/(apri|mostra|vai a).*(dashboard|statistiche|analytics)/i.test(lower)) {
    const answer = "Apro la dashboard statistiche.";
    await safeLogInteraction(userMessage, answer, { action: "analytics" });
    return NextResponse.json({
      answer,
      action: { type: "navigate", target: "/admin/analytics" },
    });
  }

  if (/nuova prenotazione|nuovo cliente|nuovo booking/i.test(lower)) {
    const answer = "Apro il modulo Nuova Prenotazione.";
    await safeLogInteraction(userMessage, answer, {
      action: "open_new_reservation",
    });
    return NextResponse.json({
      answer,
      action: { type: "navigate", target: "/admin/reservations/new" },
    });
  }

  // 3️⃣ Comandi diretti "testuali" (oggi / aree / tavoli / attesa)
  const normalized = lower.replace(/^[@#]/, "").trim();

  if (normalized === "oggi") {
    const res = await toolTodayReservations();
    await safeLogInteraction(userMessage, res.message, { tool: "today" });
    return NextResponse.json({ answer: res.message });
  }

  if (normalized === "aree" || normalized === "area") {
    const res = await toolListAreas();
    await safeLogInteraction(userMessage, res.message, { tool: "areas" });
    return NextResponse.json({ answer: res.message });
  }

  if (normalized === "tavoli" || normalized.includes("tavolo")) {
    const res = await toolListTablesNow();
    await safeLogInteraction(userMessage, res.message, { tool: "tables_now" });
    return NextResponse.json({ answer: res.message });
  }

  if (normalized === "attesa" || normalized.includes("lista")) {
    const res = await toolWaitingList();
    await safeLogInteraction(userMessage, res.message, { tool: "waiting" });
    return NextResponse.json({ answer: res.message });
  }

  // 4️⃣ Comandi con prefisso (area:, modarea:, blocca:, sblocca:, prenota:, sposta:)
  if (lower.startsWith("area:")) {
    const res = await toolCreateAreaFromCommand(userMessage);
    await safeLogInteraction(userMessage, res.message, {
      tool: "area_create",
    });
    return NextResponse.json({ answer: res.message });
  }

  if (lower.startsWith("modarea:")) {
    const res = await toolUpdateAreaFromCommand(userMessage);
    await safeLogInteraction(userMessage, res.message, {
      tool: "area_update",
    });
    return NextResponse.json({ answer: res.message });
  }

  if (lower.startsWith("blocca:")) {
    const res = await toolBlockTableFromCommand(userMessage);
    await safeLogInteraction(userMessage, res.message, {
      tool: "table_block",
    });
    return NextResponse.json({ answer: res.message });
  }

  if (lower.startsWith("sblocca:")) {
    const res = await toolUnblockTableFromCommand(userMessage);
    await safeLogInteraction(userMessage, res.message, {
      tool: "table_unblock",
    });
    return NextResponse.json({ answer: res.message });
  }

  if (lower.startsWith("prenota:")) {
    const res = await toolCreateReservationFromCommand(userMessage);
    await safeLogInteraction(userMessage, res.message, {
      tool: "reservation_direct",
    });
    return NextResponse.json({ answer: res.message });
  }

  if (lower.startsWith("sposta:")) {
    const res = await toolMoveReservationFromCommand(userMessage);
    await safeLogInteraction(userMessage, res.message, {
      tool: "reservation_move",
    });
    return NextResponse.json({ answer: res.message });
  }

  // 5️⃣ Modalità "WePax, ..." (AI generativa guidata)
  if (await detectWePaxActivation(userMessage)) {
    const answer = await handleWePaxGenAI(userMessage);
    await safeLogInteraction(userMessage, answer, { mode: "reservio" });
    return NextResponse.json({ answer });
  }

  // 6️⃣ Motore comandi avanzato (regex multi-intent)
  const command = await parseUserCommand(userMessage);
  if (command.type !== "unknown" && command.confidence > 0.7) {
    const cmdAnswer = await executeCommand(command);
    await safeLogInteraction(userMessage, cmdAnswer, {
      command: command.type,
    });
    return NextResponse.json({ answer: cmdAnswer });
  }

  // 6.5️⃣ Tentativo RAG (knowledge base)
  try {
    const matches = await semanticSearch(userMessage);

    if (matches && matches.length > 0) {
      const kbText = matches
        .map((m: any, idx: number) => {
          return `### Documento ${idx + 1}
Titolo: ${m.title}
Sezione: ${m.section}
(similarity ${m.similarity?.toFixed(3)})
---
${m.content}
`;
        })
        .join("\n\n");

      const ragAnswer = await callGroqAPI(
        `Usa esclusivamente queste informazioni per rispondere alla domanda dell'utente:\n\n${kbText}\n\nDomanda: ${userMessage}`,
        "Knowledge base del ristorante"
      );

      await safeLogInteraction(userMessage, ragAnswer, {
        mode: "rag",
        docs_used: matches.map((m: any) => m.id),
      });

      return NextResponse.json({ answer: ragAnswer });
    }
  } catch (err) {
    console.error("RAG error:", err);
  }

  // 7️⃣ Fallback totale a Groq (chat libera)
  const fallbackAnswer = await callGroqAPI(
    userMessage,
    "L'utente usa il gestionale WePax per un ristorante."
  );
  await safeLogInteraction(userMessage, fallbackAnswer, { mode: "fallback" });
  return NextResponse.json({ answer: fallbackAnswer });
}

// GET di test (facoltativo)
export async function GET() {
  return NextResponse.json({
    ok: true,
    message:
      "WePax Assistant route attiva. Usa POST con { message: '...' }.",
  });
}
