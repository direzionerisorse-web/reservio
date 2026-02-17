// app/api/assistant_v7/route.ts
import { NextRequest, NextResponse } from "next/server";
import { runAssistantOperatorV7 } from "./4_operations";
import { buildAdvisorUltraSnapshot } from "@/lib/advisorUltra";

function mapLogicalTargetToPath(target?: string): string | null {
  if (!target) return null;
  const t = target.toLowerCase().trim();
  switch (t) {
    case "dashboard":
    case "oggi":
    case "home":
      return "/admin";
    case "new_reservation":
    case "new-booking":
    case "prenotazione":
      return "/admin/reservations/manage";
    case "calendar":
    case "calendario":
      return "/admin/reservations";
    case "reservations_general":
    case "prenotazioni_generale":
      return "/admin/reservations";
    case "waiting_list":
      return "/admin/prenotazioni";
    case "checkin":
    case "reception":
      return "/admin/checkin";
    case "tables":
    case "tavoli":
    case "floor":
    case "gestione_tavoli":
      return "/admin/tables/advanced-page";
    case "areas":
    case "aree":
      return "/admin/areas";
    case "analytics":
    case "analisi":
      return "/admin/analytics";
    case "ai_analytics":
    case "ai":
      return "/admin/ai-analytics";
    case "settings":
    case "setup":
    case "impostazioni":
      return "/admin/settings";
    default:
      return null;
  }
}

function detectAdvisorIntent(message: string): boolean {
  const m = message.toLowerCase().trim();
  return (
    m === "oggi" ||
    m === "stato" ||
    m === "stato oggi" ||
    m === "situazione" ||
    m === "situazione oggi" ||
    m === "riepilogo" ||
    m === "riepilogo oggi" ||
    m === "come siamo messi" ||
    m.includes("situazione locale") ||
    m.includes("come va oggi") ||
    m.includes("advisor")
  );
}

// ============================================================================
// HANDLER PRINCIPALE
// ============================================================================

export async function POST(req: NextRequest) {
  try {
    const body: any = await req.json().catch(() => ({}));

    const userMessage: string = String(body?.message || "").trim();
    const mode: string = String(body?.mode || "chat"); // chat | advisor | cockpit_decision_cards
    const options: any = body?.options || {};

    // ✅ ENTERPRISE TENANT GUARD (evita prenotazioni "chat" senza restaurant_id)
    const restaurantId: string | null =
      body?.restaurantId ||
      body?.tenantId ||
      options?.restaurantId ||
      options?.tenantId ||
      req.headers.get("x-restaurant-id") ||
      null;

    if (!restaurantId) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "restaurantId mancante (tenant obbligatorio). Se stai chiamando assistant_v7 dal client, passa options.restaurantId o header x-restaurant-id.",
        },
        { status: 400 },
      );
    }

    // Normalizza in tutte le shape possibili (body + options)
    body.restaurantId = restaurantId;
    body.tenantId = restaurantId;
    body.options = { ...(options || {}), restaurantId, tenantId: restaurantId };

    const autoCreateReservations = body.options.autoCreateReservations ?? true;
    const autoSendWhatsApp = body.options.autoSendWhatsApp ?? false;

    if (!userMessage && mode !== "cockpit_decision_cards") {
      return NextResponse.json(
        { ok: false, error: "Messaggio mancante" },
        { status: 400 },
      );
    }

    // ======================================================================
    // MODE: cockpit_decision_cards — DALLA COCKPIT LIVE (NUOVA FEATURE)
    // ======================================================================

    if (mode === "cockpit_decision_cards") {
      // body contiene: restaurantId, config, snapshot, metrics
      const { config, snapshot, metrics } = body;

      // Genera analisi con Groq diretta (senza conversazione)
      const analysis = await generateCockpitAnalysisWithGroq({
        restaurantId,
        config,
        snapshot,
        metrics,
      });

      return NextResponse.json(
        {
          ok: true,
          analysis, // testo markdown con raccomandazioni
          mode: "cockpit_decision_cards",
          navigateTo: null,
        },
        { status: 200 },
      );
    }

    // ======================================================================
    // MODE: default (chat / advisor)
    // ======================================================================

    if (detectAdvisorIntent(userMessage)) {
      const markdownSnapshot = await buildAdvisorUltraSnapshot({
        restaurantId,
      });

      return NextResponse.json(
        {
          ok: true,
          answer: markdownSnapshot,
          action: null,
          navigateTo: null,
          meta: { advisor: true },
          brain: { usedLLM: false, parsedIntent: "advisor_today" },
          operations: [],
        },
        { status: 200 },
      );
    }

    // Standard chat + LLM
    const result = await runAssistantOperatorV7(userMessage, {
      autoCreateReservations,
      autoSendWhatsApp,
      restaurantId,
    });

    const { reply, brain, operations } = result;

    let navigateTo: string | null = null;
    if (reply.action?.type === "navigate") {
      navigateTo = mapLogicalTargetToPath(reply.action.target);
    }
    if (reply.action?.type?.startsWith("open_")) {
      const logical = reply.action.type.replace("open_", "");
      navigateTo = mapLogicalTargetToPath(logical);
    }

    return NextResponse.json(
      {
        ok: true,
        answer: reply.answer,
        action: reply.action,
        navigateTo,
        meta: reply.meta || {},
        brain: {
          usedLLM: brain.usedLLM,
          parsedIntent: brain.parsedIntent,
          ragChunks: !!brain.ragContext,
        },
        operations,
      },
      { status: 200 },
    );
  } catch (err: any) {
    console.error("Assistant v7 route error:", err);
    return NextResponse.json(
      {
        ok: false,
        error: err?.message || "Errore interno assistente",
      },
      { status: 500 },
    );
  }
}

// ============================================================================
// HELPER: Genera analisi COCKPIT con Groq (senza conversazione multi-turn)
// ============================================================================

async function generateCockpitAnalysisWithGroq(opts: {
  restaurantId?: string;
  config?: any;
  snapshot?: any;
  metrics?: any;
}): Promise<string> {
  const GROQ_API_KEY =
    process.env.GROQ_API_KEY || process.env.NEXT_PUBLIC_GROQ_API_KEY || "";

  if (!GROQ_API_KEY) {
    return fallbackCockpitAnalysis(opts);
  }

  try {
    const prompt = buildCockpitPrompt(opts);

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.GROQ_CHAT_MODEL || "llama-3.3-70b-versatile",
        temperature: 0.3,
        max_tokens: 1200,
        messages: [
          {
            role: "system",
            content: `Sei un assistant operativo per ristorante. 
Analizza i dati COCKPIT forniti e genera decisioni operative sintetiche in markdown.
Sii concreto: ogni punto deve essere actionable dal direttore sala.
Rispondi SOLO in italiano.`,
          },
          {
            role: "user",
            content: prompt,
          },
        ],
      }),
    });

    if (!res.ok) {
      console.warn("Groq API error:", res.status);
      return fallbackCockpitAnalysis(opts);
    }

    const json = await res.json();
    const text = json?.choices?.[0]?.message?.content || "";
    return text.trim() || fallbackCockpitAnalysis(opts);
  } catch (err) {
    console.error("generateCockpitAnalysisWithGroq error:", err);
    return fallbackCockpitAnalysis(opts);
  }
}

function buildCockpitPrompt(opts: {
  restaurantId?: string;
  config?: any;
  snapshot?: any;
  metrics?: any;
}): string {
  const { config, snapshot, metrics } = opts;

  const lines: string[] = [
    "=== ANALISI COCKPIT LIVE 2026 ===\n",
    "DATI ATTUALI:",
    `- Occupancy: ${metrics?.occupancy || 0}%`,
    `- In sala: ${metrics?.inHousePax || 0} persone`,
    `- Tempo medio: ${metrics?.avgTime || 0}min`,
    `- NO-SHOW count: ${metrics?.noShowArrivalsCount || 0}`,
    `- Service Queue CRIT: ${metrics?.serviceQueueCritical || 0}`,
    `- POS aperti: ${metrics?.pos?.openTickets || 0} conti`,
    `- POS non pagati: ${metrics?.pos?.unpaidTickets || 0} conti (€${
      metrics?.pos?.openAmount || 0
    })`,
    "",
    "CONFIGURAZIONE AI:",
    `- Late grace: ${config?.late_grace_min || 15}min`,
    `- No-show threshold: ${config?.no_show_min || 30}min`,
    `- Long occupancy: ${config?.long_occ_min || 110}min`,
    "",
    "TASK: Genera 5-7 punti decisioni con azioni concrete per il direttore/maître.",
  ];

  // snapshot non usato nel prompt “lite”, ma lo teniamo nel tipo per futuri upgrade
  void snapshot;

  return lines.join("\n");
}

function fallbackCockpitAnalysis(opts: {
  restaurantId?: string;
  config?: any;
  snapshot?: any;
  metrics?: any;
}): string {
  const { config, metrics } = opts;

  const lines: string[] = [
    "# 📊 ANALISI COCKPIT 2026",
    "",
    "## 🎯 SITUAZIONE ATTUALE",
    `- **Occupancy**: ${metrics?.occupancy || 0}%`,
    `- **In sala**: ${metrics?.inHousePax || 0} persone`,
    `- **Tempo medio**: ${metrics?.avgTime || 0}min`,
    "",
  ];

  if ((metrics?.noShowArrivalsCount || 0) > 0) {
    lines.push(`## 🚨 NO-SHOW ALERT`);
    lines.push(`- Conteggio: **${metrics.noShowArrivalsCount}** prenotazioni`);
    lines.push(
      `- Azione: Chiama immediatamente i clienti, valuta rilascio tavoli`,
    );
    lines.push("");
  }

  if ((metrics?.serviceQueueCritical || 0) > 0) {
    lines.push(`## ⚠️ SERVICE QUEUE CRITICA`);
    lines.push(
      `- Richieste critiche: **${metrics.serviceQueueCritical}** (>3min)`,
    );
    lines.push(`- Azione: Assegna runner, allerta kitchen, aggiorna clienti`);
    lines.push("");
  }

  if ((metrics?.pos?.unpaidTickets || 0) > 0) {
    lines.push(`## 💳 POS — CONTI APERTI`);
    lines.push(`- Non pagati: **${metrics.pos.unpaidTickets}** conti`);
    lines.push(`- Importo: **€${metrics.pos.openAmount || 0}**`);
    lines.push(`- Azione: Chiudi conti, verifica pagamenti`);
    lines.push("");
  }

  if ((metrics?.occupancy || 0) >= 85) {
    lines.push(`## 🔥 OCCUPANCY ALTA`);
    lines.push(`- Percentuale: **${metrics.occupancy}%**`);
    lines.push(
      `- Azione: Rinforza staff, accelera seating, managed waiting list`,
    );
    lines.push("");
  }

  if ((metrics?.avgTime || 0) > (config?.long_occ_min || 110)) {
    lines.push(`## 📏 PERMANENZA LUNGA`);
    lines.push(
      `- Media: **${metrics.avgTime}min** (soglia: ${config?.long_occ_min}min)`,
    );
    lines.push(`- Azione: Check discreto, proponi caffè/dolce, poi conto`);
    lines.push("");
  }

  lines.push(`## ✅ RACCOMANDAZIONI`);
  lines.push(
    `1. Mantieni flusso ordini regolare per evitare colli di bottiglia`,
  );
  lines.push(`2. Monitora service queue ogni 5min`);
  lines.push(`3. Prepara lista d'attesa se occupancy >90%`);
  lines.push(`4. Allerta staff di supporto per tavoli lunghi`);

  return lines.join("\n");
}
