// app/api/ai/analytics/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseClient";

type InteractionLog = {
  id: string;
  user_message: string;
  ai_response: string;
  user_feedback: "helpful" | "unhelpful" | "incorrect" | null;
  created_at: string;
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
  if (t.includes("attesa") || t.includes("lista d'attesa") || t.includes("wait"))
    return "Lista d'attesa";
  if (t.includes("check-in") || t.includes("checkin"))
    return "Check-in";
  if (t.includes("analytics") || t.includes("statistiche") || t.includes("report"))
    return "Analytics";
  if (t.includes("cliente") || t.includes("storico"))
    return "Clienti";

  return "Altro";
}

export async function GET() {
  try {
    const now = new Date();
    const msDay = 24 * 60 * 60 * 1000;

    const from30 = new Date(now.getTime() - 30 * msDay);
    const from7 = new Date(now.getTime() - 7 * msDay);

    // 1) Logs ultimi 30 giorni
    const { data: logs30, error: logsErr } = await supabase
      .from("interaction_logs")
      .select("id,user_message,ai_response,user_feedback,created_at")
      .gte("created_at", from30.toISOString())
      .order("created_at", { ascending: true });

    if (logsErr) {
      console.error("AI analytics: error loading logs:", logsErr);
      return NextResponse.json(
        { error: "Errore caricamento interaction_logs" },
        { status: 500 }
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
      if (dailyMap.has(key)) {
        dailyMap.set(key, (dailyMap.get(key) || 0) + 1);
      }
    });

    const dailySeries30 = Array.from(dailyMap.entries()).map(
      ([date, count]) => ({ date, count })
    );

    // 3) Heatmap oraria 24h
    const hourlyCounts = new Array(24).fill(0);
    logs.forEach((log) => {
      const d = new Date(log.created_at);
      const h = d.getHours();
      hourlyCounts[h] = (hourlyCounts[h] || 0) + 1;
    });

    // 4) Topic & top domande
    const topicMap = new Map<string, number>();
    const questionMap = new Map<string, number>();

    logs.forEach((log) => {
      const msg = (log.user_message || "").trim();
      if (!msg) return;

      const topic = detectTopic(msg);
      topicMap.set(topic, (topicMap.get(topic) || 0) + 1);

      const normalized = msg.toLowerCase().replace(/\s+/g, " ").slice(0, 180);
      questionMap.set(normalized, (questionMap.get(normalized) || 0) + 1);
    });

    const topics = Array.from(topicMap.entries())
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count);

    const topQuestions = Array.from(questionMap.entries())
      .map(([question, count]) => ({ question, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // 5) Ultimi 7 giorni & helpful rate
    const logs7 = logs.filter(
      (l) => new Date(l.created_at).getTime() >= from7.getTime()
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

    // 7) Ultimi ai_docs (pattern retrain)
    const { data: docs, error: docsErr } = await supabase
      .from("ai_docs")
      .select("id,title,section,content,tags,created_at")
      .order("created_at", { ascending: false })
      .limit(8);

    if (docsErr) {
      console.error("AI analytics: error loading ai_docs:", docsErr);
    }

    const knowledgeDocs: AIDoc[] = (docs || []) as any;

    // 8) Busiest hour & top topic
    let busiestHour = null as null | { hour: number; count: number };
    hourlyCounts.forEach((c, h) => {
      if (!busiestHour || c > busiestHour.count) {
        busiestHour = { hour: h, count: c };
      }
    });

    const topTopic = topics[0] || null;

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
    });
  } catch (err: any) {
    console.error("AI analytics route error:", err);
    return NextResponse.json(
      { error: "Errore interno analytics", details: String(err?.message || err) },
      { status: 500 }
    );
  }
}
