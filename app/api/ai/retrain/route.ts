// /app/api/ai/retrain/route.ts
// Retraining AI incrementale + salvataggio embedding vettoriali (solo Groq)

import { NextResponse } from "next/server";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const GROQ_API_KEY = process.env.GROQ_API_KEY!;

// --------- HELPERS ---------

async function getJson(url: string) {
  const res = await fetch(url, {
    headers: { apikey: SUPABASE_KEY },
  });
  if (!res.ok) {
    throw new Error(`Supabase GET error: ${res.status} ${url}`);
  }
  return res.json();
}

async function postJson(url: string, body: any) {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Supabase POST error: ${res.status} ${txt}`);
  }
  return res.json();
}

async function patchJson(url: string, body: any) {
  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      apikey: SUPABASE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Supabase PATCH error: ${res.status} ${txt}`);
  }
  return res.json();
}

// --------- GROQ EMBEDDINGS ---------

async function createGroqEmbedding(text: string): Promise<number[]> {
  if (!GROQ_API_KEY) throw new Error("GROQ_API_KEY mancante");

  const res = await fetch("https://api.groq.com/openai/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "nomic-embed-text-v1.5", // embedding consigliato su Groq
      input: text,
    }),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Groq embeddings error: ${res.status} ${txt}`);
  }

  const json = await res.json();
  const embedding: number[] = json.data[0].embedding;
  return embedding;
}

// --------- HANDLER PRINCIPALE ---------

export async function POST(req: Request) {
  try {
    const secret = req.headers.get("x-admin-secret");
    if (secret !== process.env.ADMIN_SECRET) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 1) Stato retrain (ultimo log elaborato)
    let lastLogId = 0;
    const state = await getJson(
      `${SUPABASE_URL}/rest/v1/ai_retrain_state?select=last_log_id&limit=1`
    );
    if (state?.length) lastLogId = state[0].last_log_id || 0;

    // 2) Prendi SOLO i log successivi con feedback "helpful"
    const logsRes = await fetch(
      `${SUPABASE_URL}/rest/v1/interaction_logs` +
        `?select=id,user_message,ai_response,context,user_feedback` +
        `&id=gt.${lastLogId}&user_feedback=eq.helpful&order=id.asc`,
      { headers: { apikey: SUPABASE_KEY } }
    );

    if (!logsRes.ok) {
      return NextResponse.json(
        { error: "Errore fetch logs" },
        { status: 500 }
      );
    }

    const logs = await logsRes.json();
    if (!logs.length) {
      return NextResponse.json({
        ok: true,
        message: "Nessun nuovo log da processare.",
      });
    }

    const maxId = logs[logs.length - 1].id;

    // 3) Prepara testo per l’analisi Groq
    const text = logs
      .map(
        (l: any) => `
Utente: ${l.user_message}
AI: ${l.ai_response}
Feedback: ${l.user_feedback}
Context: ${JSON.stringify(l.context)}
---`
      )
      .join("\n");

    // 4) Chiamata GROQ → nuova knowledge
    const groqRes = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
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
4) Procedure step-by-step
5) Ottimizzazioni per il ristorante

Formato output:

### titolo
### sezione
### contenuto
### bullets
### tags
`,
            },
            {
              role: "user",
              content: `Analizza questi log e genera nuova knowledge:\n${text}`,
            },
          ],
        }),
      }
    );

    if (!groqRes.ok) {
      const txt = await groqRes.text();
      throw new Error(`Groq error: ${groqRes.status} ${txt}`);
    }

    const groqJson = await groqRes.json();
    const content =
      groqJson.choices?.[0]?.message?.content ||
      "Nessun contenuto generato.";

    // 5) Salva in ai_docs
    const docInsert = await postJson(`${SUPABASE_URL}/rest/v1/ai_docs`, [
      {
        title: "Pattern AI automatici",
        section: "Retraining",
        content,
        tags: ["auto", "training", "ai"],
      },
    ]);

    const newDocId = docInsert?.[0]?.id;

    // 6) CREA embedding Groq e salvalo in ai_embeddings
    if (newDocId) {
      const embedding = await createGroqEmbedding(content);

      await postJson(`${SUPABASE_URL}/rest/v1/ai_embeddings`, [
        {
          doc_id: newDocId,
          content,
          embedding,
        },
      ]);
    }

    // 7) Aggiorna puntatore last_log_id
    await patchJson(`${SUPABASE_URL}/rest/v1/ai_retrain_state`, {
      last_log_id: maxId,
    });

    return NextResponse.json({
      ok: true,
      message: "Retraining completato",
      new_docs: 1,
      processed_logs: logs.length,
    });

  } catch (err: any) {
    console.error("RETRAIN ERROR:", err);
    return NextResponse.json(
      { error: "Errore interno retrain", details: String(err) },
      { status: 500 }
    );
  }
}
