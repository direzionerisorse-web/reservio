// app/api/assistant/route.ts
import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import { supabase } from "@/lib/supabaseClient";

// ⚠️ IMPORTANTE:
// Non inizializzare qui il client Groq.
// Next.js esegue questo file durante il build → la variabile non è ancora caricata.
// Causerà: "GROQ_API_KEY missing".
//
// Lo inizializzeremo dentro la funzione POST quando viene effettivamente richiesta.

// ---------- TIPI DI SUPPORTO ----------
type ToolResult = {
  ok: boolean;
  message: string;
};

// ---------- HELPER GENERALI ----------

function todayISO(): string {
  const d = new Date();
  return d.toISOString().split("T")[0];
}

// parsing semplicissimo tipo:
// "area: Giardino, tavoli=12"
function parseCreateAreaCommand(
  raw: string
): { name: string; tables: number } | null {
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

// es: "modarea: Giardino, tavoli=14"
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


// es: "blocca: tavolo=12, area=Veranda, oggi"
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

// es: "sblocca: tavolo=12, area=Veranda"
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

// es: "prenota: Mario Rossi, data=2025-12-24, ora=21:00, pax=4, area=Sala Interna"
function parseCreateReservationCommand(raw: string): {
  customer_name: string;
  date: string;
  time: string;
  guests: number;
  area?: string;
} | null {
  const withoutPrefix = raw.replace(/^prenota\s*:/i, "").trim();
  if (!withoutPrefix) return null;

  const parts = withoutPrefix.split(",");
  const customer_name = parts[0]?.trim();
  if (!customer_name) return null;

  const dateMatch = withoutPrefix.match(/data\s*=\s*([0-9-]+)/i);
  const timeMatch = withoutPrefix.match(/ora\s*=\s*([0-9:]+)/i);
  const paxMatch =
    withoutPrefix.match(/pax\s*=\s*(\d+)/i) ||
    withoutPrefix.match(/(\d+)\s*persone?/i);

  if (!dateMatch || !timeMatch || !paxMatch) return null;

  const date = dateMatch[1];
  const time = timeMatch[1];
  const guests = parseInt(paxMatch[1], 10);
  if (!guests || Number.isNaN(guests)) return null;

  let area: string | undefined;
  const areaMatch =
    withoutPrefix.match(/area\s*=\s*([^,]+)/i) ||
    withoutPrefix.match(/area\s+([^\.,]+)/i);
  if (areaMatch) area = areaMatch[1].trim();

  return { customer_name, date, time, guests, area };
}

// es: "sposta: Mario Rossi, data=2025-12-24, nuova_ora=22:00"
function parseMoveReservationCommand(raw: string): {
  customer_name: string;
  date: string;
  newTime: string;
} | null {
  const withoutPrefix = raw.replace(/^sposta\s*:/i, "").trim();
  if (!withoutPrefix) return null;

  const parts = withoutPrefix.split(",");
  const customer_name = parts[0]?.trim();
  if (!customer_name) return null;

  const dateMatch = withoutPrefix.match(/data\s*=\s*([0-9-]+)/i);
  const newTimeMatch =
    withoutPrefix.match(/nuova_ora\s*=\s*([0-9:]+)/i) ||
    withoutPrefix.match(/ora_nuova\s*=\s*([0-9:]+)/i) ||
    withoutPrefix.match(/ora\s*=\s*([0-9:]+)/i);

  if (!dateMatch || !newTimeMatch) return null;

  const date = dateMatch[1];
  const newTime = newTimeMatch[1];

  return { customer_name, date, newTime };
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
        "Non sono riuscito a capire i parametri. Usa ad esempio:\n\narea: Giardino, tavoli=12",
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
    .select("customer_name, time, guests, area, status")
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
      `• ${r.time} — ${r.customer_name} (${r.guests} pax)${
        r.area ? ` - ${r.area}` : ""
      } [${r.status ?? "n/d"}]`
  );

  return {
    ok: true,
    message: `Prenotazioni di oggi (${today}):\n\n${lines.join("\n")}`,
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

  const { customer_name, date, time, guests, area } = parsed;

  const { error } = await supabase.from("reservations").insert([
    {
      customer_name,
      date,
      time,
      guests,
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
    message: `✅ Prenotazione creata:\n\nOspite: ${customer_name}\nData: ${date}\nOra: ${time}\nPax: ${guests}${
      area ? `\nArea: ${area}` : ""
    }\n\nLa trovi subito nella sezione Prenotazioni.`,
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

  const { customer_name, date, newTime } = parsed;

  const { data, error } = await supabase
    .from("reservations")
    .select("id, customer_name, date, time, guests, area, status, created_at")
    .eq("date", date)
    .ilike("customer_name", customer_name)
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
      message: `Non ho trovato prenotazioni per "${customer_name}" in data ${date}.`,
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
    message: `✅ Prenotazione aggiornata per ${res.customer_name}.\n\nData: ${date}\nOrario: ${res.time} → ${newTime}`,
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

    if (!userMessage) {
      return NextResponse.json(
        { error: "Campo 'message' mancante" },
        { status: 400 }
      );
    }

    const lower = userMessage.toLowerCase().trim();

    // ---------- COMANDI DIRETTI (TOOLS) ----------
    if (lower === "help" || lower === "aiuto" || lower === "?") {
      const legend = [
        "📖 Guida rapida assistant",
        "",
        "🔍 Comandi diretti:",
        "• oggi   → riepilogo prenotazioni di oggi",
        "• aree   → elenco aree configurate",
        "• tavoli → stato tavoli",
        "• attesa → lista d’attesa",
        "",
        "🛠 Azioni operative (scrivi così):",
        "• area: Giardino, tavoli=12",
        "• modarea: Giardino, nuovo_nome=Veranda Coperta, tavoli=14",
        "• blocca: tavolo=12, area=Veranda",
        "• sblocca: tavolo=12",
        "• prenota: Mario Rossi, data=2025-12-24, ora=21:00, pax=4, area=Sala Interna",
        "• sposta: Mario Rossi, data=2025-12-24, nuova_ora=22:00",
        "",
        "Oppure fai domande naturali: “come creo una nuova area?”, “mostrami i tavoli disponibili”.",
      ].join("\n");

      return NextResponse.json({ answer: legend });
    }

    // Normalizziamo togliendo eventuali @ o #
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

    // Azioni operative con prefisso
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

    // 1) Cerco documentazione interna correlata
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
Sei l'assistente ufficiale del gestionale ristoranti "Reservio / Solstitium".

Compito:
- Spiega SEMPRE in modo pratico cosa cliccare e dove andare nelle schermate (menu, bottoni, viste).
- Usa PRIMA la documentazione interna (se presente).
- Se manca qualcosa, rispondi comunque ma specifica quando stai deducendo.
- Non inventare funzioni o schermate che non esistono.
- Rispondi SEMPRE in italiano, tono professionale ma semplice.
- Se la domanda riguarda operazioni che hai nei tools (aree, tavoli, prenotazioni, lista attesa),
  suggerisci anche i comandi rapidi (es. "scrivi oggi", "usa prenota: ..."). 
`;

    const docPrompt =
      contextBlocks.trim().length > 0
        ? `Questi sono appunti / documentazione interna del gestionale. Usali come fonte principale:\n\n${contextBlocks}`
        : `Al momento non è disponibile documentazione interna. Rispondi solo usando la logica di un gestionale ristorativo, ma sii prudente e generico.`;

   // 1) Inizializzazione del client Groq AL MOMENTO DELLA RICHIESTA
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY!,
});

// 2) Chiamata al modello Groq (LLaMA 3.1)
const chat = await groq.chat.completions.create({
  model: "llama-3.1-8b-instant",
  temperature: 0.3,
  messages: [
    { role: "system", content: systemPrompt },
    { role: "system", content: docPrompt },
    { role: "user", content: userMessage },
  ],
});


    const answer =
      chat.choices[0]?.message?.content ??
      "Non riesco a rispondere in questo momento.";

    return NextResponse.json({ answer });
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
