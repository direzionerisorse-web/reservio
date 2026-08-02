// app/api/ai/analytics/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { authorizeRestaurantRequest } from "@/lib/server/restaurant-request-auth";

type InteractionLog = {
  id: string;
  user_message: string;
  ai_response: string;
  user_feedback: "helpful" | "unhelpful" | "incorrect" | null;
  created_at: string;
  context: any;
};

type AIDoc = {
  id: number;
  title: string;
  section: string;
  content: string;
  tags: string[] | null;
  created_at: string;
};

function normalizeDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function detectTopic(text: string): string {
  const t = text.toLowerCase();

  if (t.includes("prenotaz")) return "Prenotazioni";
  if (t.includes("tavol")) return "Tavoli";
  if (t.includes("area") || t.includes("veranda") || t.includes("giardino"))
    return "Aree";
  if (
    t.includes("attesa") ||
    t.includes("lista d'attesa") ||
    t.includes("wait")
  )
    return "Lista d'attesa";
  if (t.includes("check-in") || t.includes("checkin")) return "Check-in";
  if (
    t.includes("analytics") ||
    t.includes("statistiche") ||
    t.includes("report")
  )
    return "Analytics";
  if (t.includes("cliente") || t.includes("storico")) return "Clienti";

  return "Altro";
}

// cerca di capire chi è l'utente (admin) dall'oggetto context
function extractUserLabel(ctx: any): string {
  if (!ctx) return "Sconosciuto";
  if (ctx.user_email) return String(ctx.user_email);
  if (ctx.user_name) return String(ctx.user_name);
  if (ctx.operator) return String(ctx.operator);
  if (ctx.admin_id) return `Admin ${ctx.admin_id}`;
  if (ctx.pathname) return `Route ${ctx.pathname}`;
  return "Sconosciuto";
}

// prova a capire se l'interazione è vocale
function isVoiceInteraction(ctx: any): boolean {
  if (!ctx) return false;
  if (ctx.input_type === "voice") return true;
  if (ctx.modality === "voice") return true;
  if (ctx.isVoice === true) return true;
  return false;
}

// prova a capire se la risposta non ha compreso bene
function isUnclear(log: InteractionLog): boolean {
  const resp = (log.ai_response || "").toLowerCase();
  const msg = (log.user_message || "").toLowerCase();

  const feedbackBad =
    log.user_feedback === "unhelpful" || log.user_feedback === "incorrect";

  const patterns = [
    "non ho capito",
    "non riesco a",
    "non ho trovato",
    "non sono sicuro",
    "non sono in grado",
    "errore imprevisto",
  ];

  const respBad = patterns.some((p) => resp.includes(p));

  // frasi troppo corte / vaghe
  const msgWords = msg.split(/\s+/).filter(Boolean).length;
  const msgTooShort = msgWords <= 1;

  return feedbackBad || respBad || msgTooShort;
}

export async function GET(req: Request) {
  try {
    // --- Auth gate: resti coerente col tuo sistema cookie-based ---
    const jar = await cookies(); // 👈 FIX: cookies() è Promise in Next 15
    const token = jar.get("auth-token")?.value || "";
    const role = jar.get("user-role")?.value || "";

    if (!token)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (role && role !== "admin")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const tenantId =
      req.headers.get("x-tenant-id") || req.headers.get("x-restaurant-id");
    if (!tenantId) {
      return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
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

    const supabase = authorization.database;

    const now = new Date();
    const msDay = 24 * 60 * 60 * 1000;

    const from30 = new Date(now.getTime() - 30 * msDay);
    const from7 = new Date(now.getTime() - 7 * msDay);

    // 1) Logs ultimi 30 giorni
    const { data: logs30, error: logsErr } = await supabase
      .from("interaction_logs")
      .select(
        "id,restaurant_id,user_message,ai_response,user_feedback,created_at,context",
      )
      .eq("restaurant_id", tenantId)
      .gte("created_at", from30.toISOString())
      .order("created_at", { ascending: true });

    if (logsErr) {
      console.error("AI analytics: error loading logs:", logsErr);
      return NextResponse.json(
        {
          error: "Errore caricamento interaction_logs",
          details: String((logsErr as any)?.message || logsErr),
        },
        { status: 500 },
      );
    }

    const logs: InteractionLog[] = (logs30 || []) as any;

    // 2) Serie giornaliera (30 giorni)
    const dailyMap = new Map<string, number>();
    for (let i = 0; i < 30; i++) {
      const d = new Date(from30.getTime() + i * msDay);
      dailyMap.set(normalizeDate(d), 0);
    }

    logs.forEach((log) => {
      const d = new Date(log.created_at);
      const key = normalizeDate(d);
      if (dailyMap.has(key)) dailyMap.set(key, (dailyMap.get(key) || 0) + 1);
    });

    const dailySeries30 = Array.from(dailyMap.entries()).map(
      ([date, count]) => ({
        date,
        count,
      }),
    );

    // 3) Heatmap oraria 24h (aggregata)
    const hourlyCounts = new Array(24).fill(0);
    logs.forEach((log) => {
      const d = new Date(log.created_at);
      const h = d.getHours();
      hourlyCounts[h] = (hourlyCounts[h] || 0) + 1;
    });

    // 4) Topic, domande, per-utente, vocale/testo, correlazioni
    const topicMap = new Map<string, number>();
    const questionMap = new Map<string, number>();
    const userMap = new Map<string, number>();
    const topicHourMap = new Map<string, number[]>();

    let totalVoice = 0;
    let totalText = 0;
    let unclearCount = 0;

    logs.forEach((log) => {
      const msg = (log.user_message || "").trim();
      if (!msg) return;

      const topic = detectTopic(msg);
      topicMap.set(topic, (topicMap.get(topic) || 0) + 1);

      const normalized = msg.toLowerCase().replace(/\s+/g, " ").slice(0, 180);
      questionMap.set(normalized, (questionMap.get(normalized) || 0) + 1);

      const userLabel = extractUserLabel(log.context);
      userMap.set(userLabel, (userMap.get(userLabel) || 0) + 1);

      const voice = isVoiceInteraction(log.context);
      if (voice) totalVoice += 1;
      else totalText += 1;

      if (isUnclear(log)) unclearCount += 1;

      const d = new Date(log.created_at);
      const h = d.getHours();
      const arr = topicHourMap.get(topic) || new Array(24).fill(0);
      arr[h] = (arr[h] || 0) + 1;
      topicHourMap.set(topic, arr);
    });

    const topics = Array.from(topicMap.entries())
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count);

    const topQuestions = Array.from(questionMap.entries())
      .map(([question, count]) => ({ question, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const perUser = Array.from(userMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const voiceStats = {
      total: totalVoice + totalText,
      voice: totalVoice,
      text: totalText,
      voiceRate:
        totalVoice + totalText > 0 ? totalVoice / (totalVoice + totalText) : 0,
    };

    const understanding = {
      total: logs.length,
      unclear: unclearCount,
      unclearRate: logs.length > 0 ? unclearCount / logs.length : 0,
    };

    const correlations: { hour: number; topic: string; count: number }[] = [];
    topicHourMap.forEach((arr, topic) => {
      arr.forEach((count, h) => {
        if (count > 0) correlations.push({ hour: h, topic, count });
      });
    });
    correlations.sort((a, b) => b.count - a.count);
    const topCorrelations = correlations.slice(0, 10);

    // 5) Ultimi 7 giorni & helpful rate
    const logs7 = logs.filter(
      (l) => new Date(l.created_at).getTime() >= from7.getTime(),
    );
    const total7 = logs7.length;

    const withFeedback7 = logs7.filter((l) => l.user_feedback !== null);
    const helpful7 = withFeedback7.filter((l) => l.user_feedback === "helpful");
    const helpfulRate7 =
      withFeedback7.length > 0 ? helpful7.length / withFeedback7.length : null;

    const avgPerDay7 = total7 / 7;

    // 6) Errori
    const errorLogs = logs.filter((l) => {
      const resp = (l.ai_response || "").toLowerCase();
      const uf = l.user_feedback;
      return (
        resp.includes("errore") ||
        resp.includes("error") ||
        uf === "unhelpful" ||
        uf === "incorrect"
      );
    });

    const errorPhraseMap = new Map<string, number>();
    errorLogs.forEach((l) => {
      const msg = (l.user_message || "").toLowerCase().slice(0, 200);
      if (!msg) return;
      errorPhraseMap.set(msg, (errorPhraseMap.get(msg) || 0) + 1);
    });

    const commonErrorPatterns = Array.from(errorPhraseMap.entries())
      .map(([question, count]) => ({ question, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // 7) Ultimi ai_docs
    const { data: docs, error: docsErr } = await supabase
      .from("ai_docs")
      .select("id,title,section,content,tags,created_at")
      .order("created_at", { ascending: false })
      .limit(8);

    if (docsErr) console.error("AI analytics: error loading ai_docs:", docsErr);

    const knowledgeDocs: AIDoc[] = (docs || []) as any;

    // 8) Busiest hour & top topic
    let busiestHour = null as null | { hour: number; count: number };
    hourlyCounts.forEach((c, h) => {
      if (!busiestHour || c > busiestHour.count)
        busiestHour = { hour: h, count: c };
    });

    const topTopic = topics[0] || null;

    // 9) Insights
    const insights: string[] = [];

    if (helpfulRate7 !== null && helpfulRate7 < 0.6 && total7 >= 20) {
      insights.push(
        "Molte risposte non sono valutate come utili negli ultimi 7 giorni. Valuta di aggiungere esempi specifici alle knowledge base (ai_docs) per le domande più frequenti.",
      );
    }
    if (understanding.unclearRate > 0.25 && understanding.total >= 30) {
      insights.push(
        "Una grande percentuale di messaggi non viene compresa chiaramente. Potrebbe essere utile aggiungere comandi rapidi più visibili o frasi esempio.",
      );
    }
    if (voiceStats.voiceRate > 0.4) {
      insights.push(
        "Molte interazioni arrivano dal canale vocale: ha senso investire in comandi vocali ancora più ricchi e conferme vocali automatiche.",
      );
    }
    if (busiestHour && busiestHour.count > logs.length * 0.15) {
      insights.push(
        `C'è un picco di richieste intorno alle ${String(
          busiestHour.hour,
        ).padStart(
          2,
          "0",
        )}:00. Potresti mostrare in quella fascia oraria avvisi operativi o KPI più in evidenza.`,
      );
    }
    if (commonErrorPatterns.length > 0) {
      insights.push(
        "Ci sono frasi che generano spesso errori: crea risposte dedicate o flussi guidati per queste casistiche.",
      );
    }

    return NextResponse.json({
      summary: {
        total30: logs.length,
        total7,
        avgPerDay7,
        helpfulRate7,
        busiestHour,
        topTopic,
      },
      dailySeries30,
      hourlyHeatmap: hourlyCounts,
      topics,
      topQuestions,
      errors: {
        totalErrors30: errorLogs.length,
        commonErrorPatterns,
      },
      knowledgeDocs,
      perUser,
      voiceStats,
      understanding,
      correlations: topCorrelations,
      insights,
    });
  } catch (err: any) {
    console.error("AI analytics route error:", err);
    return NextResponse.json(
      {
        error: "Errore interno analytics",
        details: String(err?.message || err),
      },
      { status: 500 },
    );
  }
}
