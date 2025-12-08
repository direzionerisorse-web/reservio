import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const secret = req.headers.get("x-admin-secret");
    if (secret !== process.env.ADMIN_SECRET) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // 1) Recupera ultimo log processato
    let lastLogId = 0;

    const stateRes = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/ai_retrain_state?select=last_log_id&limit=1`,
      {
        headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! }
      }
    );
    const state = await stateRes.json();
    if (state?.length) lastLogId = state[0].last_log_id || 0;

    // 2) Recupera solo log successivi
    const logsRes = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/interaction_logs` +
        `?select=id,user_message,ai_response,context,user_feedback` +
        `&id=gt.${lastLogId}&user_feedback=eq.helpful&order=id.asc`,
      {
        headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! }
      }
    );

    if (!logsRes.ok) {
      return NextResponse.json({ error: "Errore fetch logs" }, { status: 500 });
    }

    const logs = await logsRes.json();
    if (logs.length === 0) {
      return NextResponse.json({
        ok: true,
        message: "Nessun nuovo log da processare."
      });
    }

    const maxId = logs[logs.length - 1].id;

    // 3) Prepara il testo da analizzare
    const text = logs
      .map((l: any) => {
        return `
Utente: ${l.user_message}
AI: ${l.ai_response}
Feedback: ${l.user_feedback}
Context: ${JSON.stringify(l.context)}
---`;
      })
      .join("\n");

    // 4) Chiamata GROQ per generare nuovo contenuto KB
    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "llama-3.1-70b-versatile",
        temperature: 0.25,
        messages: [
          {
            role: "system",
            content: `
Sei un motore di analisi avanzato.  
Devi estrarre pattern ricorrenti e trasformarli in:

1) Nuove regole operative
2) Suggerimenti intelligenti
3) Domande frequenti reali
4) Procedura step-by-step
5) Ottimizzazioni per il ristorante

Formato output obbligatorio:

### titolo
### sezione
### contenuto
### bullets
### tags
`
          },
          {
            role: "user",
            content: `Analizza questi log e genera nuova knowledge: ${text}`
          }
        ]
      })
    });

    const groqJson = await groqRes.json();
    const content = groqJson.choices?.[0]?.message?.content || "";

    // 5) Inserisci in ai_docs
    const insertDoc = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/ai_docs`,
      {
        method: "POST",
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
          "Content-Type": "application/json"
        },
        body: JSON.stringify([
          {
            title: "Pattern AI automatici",
            section: "Retraining",
            content,
            tags: ["auto", "training", "ai"],
          }
        ]),
      }
    );

    const docInsert = await insertDoc.json();
    const newDocId = docInsert?.[0]?.id;

    // 6) CREA L’EMBEDDING
    if (newDocId) {
      await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/ai_embeddings`, {
        method: "POST",
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
          "Content-Type": "application/json"
        },
        body: JSON.stringify([
          {
            doc_id: newDocId,
            embedding: content
          }
        ])
      });
    }

    // 7) Aggiornamento puntatore ai log processati
    await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/ai_retrain_state`,
      {
        method: "PATCH",
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ last_log_id: maxId })
      }
    );

    return NextResponse.json({
      ok: true,
      message: "Retraining completato",
      new_docs: 1,
      processed_logs: logs.length
    });

  } catch (err: any) {
    console.error("RETRAIN ERROR:", err);
    return NextResponse.json(
      { error: "Errore interno retrain", details: String(err) },
      { status: 500 }
    );
  }
}
