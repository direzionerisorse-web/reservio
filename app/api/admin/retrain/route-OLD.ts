import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const secret = req.headers.get("x-admin-secret");

    if (!secret || secret !== process.env.ADMIN_SECRET) {
      return NextResponse.json(
        { error: "Unauthorized - ADMIN_SECRET mancante o errato" },
        { status: 401 },
      );
    }

    // 1) Recupera log utili (solo feedback positivi)
    const logsRes = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/interaction_logs?select=user_message,ai_response,context&user_feedback=eq.helpful&limit=30`,
      {
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        },
      },
    );

    if (!logsRes.ok) {
      return NextResponse.json(
        { error: "Errore nel recupero dei log" },
        { status: 500 },
      );
    }

    const logs = await logsRes.json();

    if (!logs || logs.length === 0) {
      return NextResponse.json({
        ok: true,
        message:
          "Nessun log con feedback 'helpful'. Nessun retraining necessario.",
      });
    }

    // Combina i log in un testo unico
    const text = logs
      .map(
        (l: any) =>
          `Utente: ${l.user_message}\nAI: ${l.ai_response}\nContext: ${JSON.stringify(
            l.context,
          )}\n---`,
      )
      .join("\n\n")
      .slice(0, 18000); // Prevenzione overflow

    // 2) Chiamata a Groq per estrarre pattern
    const groqRes = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          temperature: 0.35,
          messages: [
            {
              role: "system",
              content: `
Sei un analizzatore di interazioni AI.

Dati dei log, estrai pattern ricorrenti, domande frequenti,
correzioni di risposte, miglioramenti necessari.

Formato output:
- titolo
- sezione
- contenuto (max 2 paragrafi)
- tags (max 5)
              `,
            },
            {
              role: "user",
              content: `Analizza questi log e genera nuovi elementi per la knowledge base:\n\n${text}`,
            },
          ],
        }),
      },
    );

    if (!groqRes.ok) {
      return NextResponse.json(
        { error: "Errore chiamata Groq" },
        { status: 500 },
      );
    }

    const groqJson = await groqRes.json();
    const output = groqJson.choices?.[0]?.message?.content ?? "";

    // 3) Inserisce il nuovo pattern nella tabella ai_docs
    const insertRes = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/ai_docs`,
      {
        method: "POST",
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify([
          {
            title: "Pattern generati dal retraining automatico",
            section: "AUTO: retraining",
            content: output,
            tags: ["auto", "pattern", "retrain"],
          },
        ]),
      },
    );

    if (!insertRes.ok) {
      return NextResponse.json(
        { error: "Errore salvataggio ai_docs" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      message: "Retraining completato",
      patterns_added: 1,
    });
  } catch (err: any) {
    console.error("RETRAIN ERROR:", err);
    return NextResponse.json(
      { error: "Errore interno retrain", details: String(err) },
      { status: 500 },
    );
  }
}
