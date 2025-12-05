import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const secret = req.headers.get("x-admin-secret");

    if (!secret || secret !== process.env.ADMIN_SECRET) {
      return NextResponse.json(
        { error: "Unauthorized - ADMIN_SECRET mancante o errato" },
        { status: 401 }
      );
    }

    // 1) Recupera interazioni con feedback positivo
    const logsRes = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/interaction_logs?select=user_message,ai_response,context&user_feedback=eq.helpful`,
      {
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        },
      }
    );

    if (!logsRes.ok) {
      return NextResponse.json(
        { error: "Errore nel recupero dei log" },
        { status: 500 }
      );
    }

    const logs = await logsRes.json();
    if (!logs || logs.length === 0) {
      return NextResponse.json({
        ok: true,
        message: "Nessun log con feedback 'helpful'. Nessun retraining necessario.",
      });
    }

    // Genera un testo che unisce tutti i messaggi utili
    const text = logs
      .map((l: any) => `Utente: ${l.user_message}\nAI: ${l.ai_response}\n---`)
      .join("\n\n");

    // 2) Chiede al modello di estrarre pattern
    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "mixtral-8x7b-32768",
        temperature: 0.3,
        messages: [
          {
            role: "system",
            content: `
Sei un analizzatore di interazioni AI. 
Devi trovare pattern ricorrenti nelle richieste degli utenti e generare
contenuti aggiuntivi per la knowledge base.

Formato output:
- titolo
- sezione
- contenuto sintetico (1-2 paragrafi)
- tags (max 5)
`
          },
          {
            role: "user",
            content: `Analizza questi log e genera nuovi elementi di knowledge base:\n\n${text}`
          }
        ]
      })
    });

    if (!groqRes.ok) {
      return NextResponse.json(
        { error: "Errore in chiamata Groq" },
        { status: 500 }
      );
    }

    const groqJson = await groqRes.json();
    const output = groqJson.choices?.[0]?.message?.content ?? "";

    // 3) Inserisci in ai_docs
    const insertRes = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/ai_docs`,
      {
        method: "POST",
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          {
            title: "Pattern generati dal retraining",
            section: "AUTO: retraining",
            content: output,
            tags: ["auto", "pattern", "retrain"],
          },
        ]),
      }
    );

    if (!insertRes.ok) {
      return NextResponse.json(
        { error: "Errore nel salvataggio AI docs" },
        { status: 500 }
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
      { status: 500 }
    );
  }
}
