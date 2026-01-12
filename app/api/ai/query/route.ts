import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseClient";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const message: string = body.message || "";
    const context = body.context || {};
    const isVoice = context.input_type === "voice";

    if (!message.trim()) {
      return NextResponse.json(
        { error: "Messaggio vuoto" },
        { status: 400 }
      );
    }

    // 1) EMBEDDING UTENTE
    const embedRes = await fetch("https://api.groq.com/openai/v1/embeddings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "text-embedding-3-large",
        input: message,
      }),
    });

    const embedJson = await embedRes.json();
    const userEmbedding = embedJson.data?.[0]?.embedding;

    if (!userEmbedding) {
      return NextResponse.json(
        { error: "Embedding non generato" },
        { status: 500 }
      );
    }

    // 2) CERCA I DOCUMENTI PIÙ VICINI (RAG)
    const { data: matches, error: matchErr } = await supabase.rpc(
      "match_ai_docs",
      {
        query_embedding: userEmbedding,
        match_threshold: 0.55,
        match_count: 6,
      }
    );

    if (matchErr) {
      console.error("ERRORE match_ai_docs:", matchErr);
    }

    const kbContext =
      matches?.map((m: any) => `### ${m.title}\n${m.content}`).join("\n\n") ||
      "Nessuna conoscenza trovata.";

    // 3) GENERAZIONE RISPOSTA (RAG + COMANDI VOCALI)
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
          temperature: 0.2,
          messages: [
            {
              role: "system",
              content: `
Sei "WePax AI", assistente operativo del ristorante.
Usa questi documenti come conoscenza:

${kbContext}

Regole:
- Rispondi sempre concreto e operativo
- Se riconosci un comando vocale, rispondi anche con "azione"
- Mantieni stile chiaro e professionale
- NON inventare prenotazioni o dati
- Se serve, proponi pulsanti o azioni

Se l'input è vocale (isVoice=true) rispondi anche con una variante breve da leggere a voce.
          `,
            },
            {
              role: "user",
              content: message,
            },
          ],
        }),
      }
    );

    const aiJson = await groqRes.json();
    const aiResponse = aiJson.choices?.[0]?.message?.content || "";

    // 4) LOG DELLA INTERAZIONE
    await supabase.from("interaction_logs").insert([
      {
        user_message: message,
        ai_response: aiResponse,
        context: {
          ...context,
          isVoice,
          matched_docs: matches || [],
        },
      },
    ]);

    return NextResponse.json({
      ok: true,
      answer: aiResponse,
      matched: matches || [],
    });
  } catch (err: any) {
    console.error("AI QUERY ERROR:", err);
    return NextResponse.json(
      { error: "Errore interno", details: String(err) },
      { status: 500 }
    );
  }
}
