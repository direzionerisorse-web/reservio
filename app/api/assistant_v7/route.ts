// app/api/assistant_v7/route.ts
import { NextRequest, NextResponse } from "next/server";
import { runAssistantOperatorV7 } from "./4_operations";
import { buildAdvisorUltraSnapshot } from "@/lib/advisorUltra";
import { setConversationContext, safeLogInteraction } from "./1_core";

const ADMIN_DASH_CANONICAL = "/admin/admin-dashboard";
const ADMIN_DASH_LEGACY = "/admin-dashboard";

function canonicalizeAdminDashboardPath(to: string) {
  const t = (to || "").trim();
  if (!t) return t;

  if (t === ADMIN_DASH_LEGACY) return ADMIN_DASH_CANONICAL;
  if (t.startsWith(ADMIN_DASH_LEGACY + "/")) {
    return ADMIN_DASH_CANONICAL + t.slice(ADMIN_DASH_LEGACY.length);
  }

  return t;
}

function mapLogicalTargetToPath(target?: string): string | null {
  if (!target) return null;
  const t = target.toLowerCase().trim();

  switch (t) {
    case "dashboard":
    case "oggi":
    case "home":
      // ✅ Canonical dashboard
      return ADMIN_DASH_CANONICAL;

    case "new_reservation":
    case "new-booking":
    case "prenotazione":
      return "/admin/reservations/manage";

    case "calendar":
    case "calendario":
      // ✅ bugfix: calendario deve andare al calendario, non a /reservations
      return "/admin/calendar";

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

    default: {
      // ✅ se qualcuno manda già un path, lo lasciamo passare (con canonical dashboard)
      if (t.startsWith("/")) return canonicalizeAdminDashboardPath(t);
      return null;
    }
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

function pickSessionId(req: NextRequest, body: any): string {
  const fromBody =
    body?.sessionId ||
    body?.session_id ||
    body?.options?.sessionId ||
    body?.options?.session_id ||
    null;

  const fromHeader =
    req.headers.get("x-session-id") ||
    req.headers.get("x-wepax-session-id") ||
    null;

  const fromCookie =
    req.cookies.get("wepax_session_id")?.value ||
    req.cookies.get("session_id")?.value ||
    null;

  const raw = String(fromBody || fromHeader || fromCookie || "").trim();
  if (raw) return raw.slice(0, 180);

  // Node runtime: crypto.randomUUID disponibile.
  // Fallback ultra-safe: timestamp + random.
  try {
    
    const uuid = (globalThis as any)?.crypto?.randomUUID?.();
    if (uuid) return String(uuid);
  } catch {
    //
  }

  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

// ============================================================================
// HANDLER PRINCIPALE
// ============================================================================

export async function POST(req: NextRequest) {
  const t0 = Date.now();

  // variabili che vogliamo loggare anche in catch
  let restaurantId: string | null = null;
  let sessionId: string | null = null;
  let userMessage = "";
  let mode = "chat";

  try {
    const body: any = await req.json().catch(() => ({}));

    userMessage = String(body?.message || "").trim();
    mode = String(body?.mode || "chat"); // chat | advisor | cockpit_decision_cards
    const options: any = body?.options || {};

    // ✅ ENTERPRISE TENANT GUARD (evita prenotazioni "chat" senza restaurant_id)
    restaurantId =
      body?.restaurantId ||
      body?.tenantId ||
      options?.restaurantId ||
      options?.tenantId ||
      req.headers.get("x-restaurant-id") ||
      req.headers.get("x-tenant-id") ||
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

    // ✅ session_id (enterprise): per tracing + state scope + logging
    sessionId = pickSessionId(req, body);

    // Imposta contesto conversazione (tenant/session) per state scoped (fail-soft)
    setConversationContext({ restaurant_id: restaurantId, session_id: sessionId });

    // Normalizza in tutte le shape possibili (body + options)
    body.restaurantId = restaurantId;
    body.tenantId = restaurantId;
    body.sessionId = sessionId;
    body.options = { ...(options || {}), restaurantId, tenantId: restaurantId, sessionId };

    const autoCreateReservations = body.options.autoCreateReservations ?? true;
    const autoSendWhatsApp = body.options.autoSendWhatsApp ?? false;

    if (!userMessage && mode !== "cockpit_decision_cards") {
      return NextResponse.json({ ok: false, error: "Messaggio mancante" }, { status: 400 });
    }

    // ======================================================================
    // MODE: cockpit_decision_cards — DALLA COCKPIT LIVE (NUOVA FEATURE)
    // ======================================================================

    if (mode === "cockpit_decision_cards") {
      // body contiene: restaurantId, config, snapshot, metrics
      const { config, snapshot, metrics } = body;

      const analysis = await generateCockpitAnalysisWithGroq({
        restaurantId,
        config,
        snapshot,
        metrics,
      });

      // best-effort log: anche qui
      void safeLogInteraction(
        "cockpit_decision_cards",
        analysis,
        {
          mode,
          feature: "cockpit_decision_cards",
          has_metrics: !!metrics,
          has_config: !!config,
        },
        {
          restaurant_id: restaurantId,
          session_id: sessionId,
          latency_ms: Date.now() - t0,
        },
      );

      return NextResponse.json(
        {
          ok: true,
          analysis, // testo markdown con raccomandazioni
          mode: "cockpit_decision_cards",
          navigateTo: null,
          meta: { sessionId },
        },
        { status: 200 },
      );
    }

    // ======================================================================
    // MODE: advisor “oggi”
    // ======================================================================

    if (detectAdvisorIntent(userMessage)) {
      const markdownSnapshot = await buildAdvisorUltraSnapshot({ restaurantId });

      void safeLogInteraction(
        userMessage,
        markdownSnapshot,
        { mode: "advisor", advisor: true },
        {
          restaurant_id: restaurantId,
          session_id: sessionId,
          latency_ms: Date.now() - t0,
        },
      );

      return NextResponse.json(
        {
          ok: true,
          answer: markdownSnapshot,
          action: null,
          navigateTo: null,
          meta: { advisor: true, sessionId },
          brain: { usedLLM: false, parsedIntent: "advisor_today" },
          operations: [],
        },
        { status: 200 },
      );
    }

    // ======================================================================
    // MODE: standard chat + LLM
    // ======================================================================

    const result = await runAssistantOperatorV7(userMessage, {
      autoCreateReservations,
      autoSendWhatsApp,
      restaurantId,
      sessionId, // passthrough (se 4_operations lo ignora, ok)
    } as any);

    const { reply, brain, operations } = result;

    let navigateTo: string | null = null;
    if (reply.action?.type === "navigate") {
      navigateTo = mapLogicalTargetToPath(reply.action.target);
    }
    if (reply.action?.type?.startsWith("open_")) {
      const logical = reply.action.type.replace("open_", "");
      navigateTo = mapLogicalTargetToPath(logical);
    }

    // Canonicalizzazione extra (se arriva legacy)
    if (navigateTo) navigateTo = canonicalizeAdminDashboardPath(navigateTo);

    // ✅ Log best-effort (latency + tenant + session)
    void safeLogInteraction(
      userMessage,
      reply.answer,
      {
        mode: "chat",
        parsed_intent: brain?.parsedIntent || null,
        used_llm: !!brain?.usedLLM,
        used_rag: !!brain?.ragContext,
        has_action: !!reply?.action,
        navigate_to: navigateTo,
      },
      {
        restaurant_id: restaurantId,
        session_id: sessionId,
        latency_ms: Date.now() - t0,
      },
    );

    return NextResponse.json(
      {
        ok: true,
        answer: reply.answer,
        action: reply.action,
        navigateTo,
        meta: { ...(reply.meta || {}), sessionId },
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

    // ✅ log fail-soft anche su crash route
    void safeLogInteraction(
      userMessage || "(no_message)",
      err?.message || "Errore interno assistente",
      { mode: mode || "unknown", route: "assistant_v7", crashed: true },
      {
        restaurant_id: restaurantId,
        session_id: sessionId,
        latency_ms: Date.now() - t0,
        error: err,
      },
    );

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
  const GROQ_API_KEY = process.env.GROQ_API_KEY || process.env.NEXT_PUBLIC_GROQ_API_KEY || "";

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
        temperature: 0.25,
        max_tokens: 1200,
        messages: [
          {
            role: "system",
            content: [
              "Sei un assistant operativo per ristorante.",
              "Analizza i dati COCKPIT forniti e genera decisioni operative sintetiche in markdown.",
              "Regole:",
              "- Priorità: sicurezza servizio > flusso sala > tempi cucina > incassi/conti.",
              "- Ogni punto deve avere: AZIONE + MOTIVO + URGENZA (bassa/media/alta).",
              "- Linguaggio semplice, zero tecnicismi, stile direttore di sala.",
              "Rispondi SOLO in italiano.",
            ].join("\n"),
          },
          { role: "user", content: prompt },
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
  const { config, snapshot, metrics, restaurantId } = opts;

  const lines: string[] = [
    "=== ANALISI COCKPIT LIVE ===",
    "",
    `RISTORANTE: ${restaurantId || "N/D"}`,
    "",
    "DATI ATTUALI:",
    `- Occupancy: ${metrics?.occupancy ?? 0}%`,
    `- In sala: ${metrics?.inHousePax ?? 0} persone`,
    `- Tempo medio: ${metrics?.avgTime ?? 0} min`,
    `- NO-SHOW count: ${metrics?.noShowArrivalsCount ?? 0}`,
    `- Service Queue CRIT: ${metrics?.serviceQueueCritical ?? 0}`,
    `- POS aperti: ${metrics?.pos?.openTickets ?? 0} conti`,
    `- POS non pagati: ${metrics?.pos?.unpaidTickets ?? 0} conti (€${metrics?.pos?.openAmount ?? 0})`,
    "",
    "CONFIGURAZIONE AI:",
    `- Late grace: ${config?.late_grace_min ?? 15} min`,
    `- No-show threshold: ${config?.no_show_min ?? 30} min`,
    `- Long occupancy: ${config?.long_occ_min ?? 110} min`,
    "",
    "TASK:",
    "Genera 5-7 decisioni operative per il direttore/maître.",
    "Ogni decisione deve essere: **AZIONE** + motivo + urgenza.",
  ];

  // snapshot: lasciato per upgrade futuro (2050: includere dettagli tavoli/arrivi)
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
    "# 📊 ANALISI COCKPIT",
    "",
    "## 🎯 SITUAZIONE ATTUALE",
    `- **Occupancy**: ${metrics?.occupancy || 0}%`,
    `- **In sala**: ${metrics?.inHousePax || 0} persone`,
    `- **Tempo medio**: ${metrics?.avgTime || 0} min`,
    "",
  ];

  if ((metrics?.noShowArrivalsCount || 0) > 0) {
    lines.push("## 🚨 NO-SHOW");
    lines.push(`- Conteggio: **${metrics.noShowArrivalsCount}**`);
    lines.push("- AZIONE: chiama subito i clienti e valuta rilascio tavoli (urgenza: alta).");
    lines.push("");
  }

  if ((metrics?.serviceQueueCritical || 0) > 0) {
    lines.push("## ⚠️ SERVICE QUEUE");
    lines.push(`- Richieste critiche: **${metrics.serviceQueueCritical}**`);
    lines.push("- AZIONE: assegna un runner e fai check cucina (urgenza: alta).");
    lines.push("");
  }

  if ((metrics?.pos?.unpaidTickets || 0) > 0) {
    lines.push("## 💳 POS");
    lines.push(`- Non pagati: **${metrics.pos.unpaidTickets}** conti`);
    lines.push(`- Importo: **€${metrics.pos.openAmount || 0}**`);
    lines.push("- AZIONE: chiudi i conti più vecchi e verifica pagamenti (urgenza: media).");
    lines.push("");
  }

  if ((metrics?.occupancy || 0) >= 85) {
    lines.push("## 🔥 OCCUPANCY ALTA");
    lines.push(`- Percentuale: **${metrics.occupancy}%**`);
    lines.push("- AZIONE: prepara lista attesa e velocizza seating (urgenza: alta).");
    lines.push("");
  }

  if ((metrics?.avgTime || 0) > (config?.long_occ_min || 110)) {
    lines.push("## 📏 PERMANENZA LUNGA");
    lines.push(`- Media: **${metrics.avgTime} min** (soglia: ${config?.long_occ_min} min)`);
    lines.push("- AZIONE: check discreto e proposta conto (urgenza: media).");
    lines.push("");
  }

  lines.push("## ✅ 4 MOSSE RAPIDE");
  lines.push("1) Controllo service queue ogni 5 min (urgenza: alta)");
  lines.push("2) Gestione no-show: chiamata immediata (urgenza: alta)");
  lines.push("3) Tavoli lunghi: proposta dolce/caffè + conto (urgenza: media)");
  lines.push("4) Se occupancy >90%: lista attesa e priorità turni (urgenza: alta)");

  return lines.join("\n");
}
