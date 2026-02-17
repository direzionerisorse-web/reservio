// app/api/interactions/log/route.ts
import { NextResponse } from "next/server";

export const runtime = "nodejs"; // IMPORTANTISSIMO

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const { userMessage, aiResponse, timestamp, userFeedback, context } = body;

    if (!userMessage || !timestamp) {
      return NextResponse.json(
        { error: "userMessage e timestamp sono obbligatori" },
        { status: 400 },
      );
    }

    const supabaseUrl =
      process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      console.error("Variabili Supabase mancanti");
      return NextResponse.json(
        { error: "Variabili Supabase mancanti" },
        { status: 500 },
      );
    }

    const res = await fetch(`${supabaseUrl}/rest/v1/interaction_logs`, {
      method: "POST",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        user_message: userMessage,
        ai_response: aiResponse ?? null,
        created_at: new Date(timestamp).toISOString(),
        user_feedback: userFeedback ?? null,
        context: context ?? null,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      console.error("SUPABASE ERROR:", text);
      return NextResponse.json(
        { error: "Errore nel salvataggio dei log", details: text },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("LOG ERROR:", err);
    return NextResponse.json(
      { error: "Errore interno log", details: String(err) },
      { status: 500 },
    );
  }
}
