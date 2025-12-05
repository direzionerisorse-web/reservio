import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const { userMessage, aiResponse, timestamp, userFeedback, context } = body;

    if (!userMessage || !timestamp) {
      return NextResponse.json(
        { error: "userMessage e timestamp sono obbligatori" },
        { status: 400 }
      );
    }

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/interaction_logs`,
      {
        method: "POST",
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          user_message: userMessage,
          ai_response: aiResponse ?? null,
          created_at: new Date(timestamp).toISOString(),
          user_feedback: userFeedback ?? null,
          context: context ?? {},
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: "Errore nel salvataggio dei log" },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("LOG ERROR:", err);
    return NextResponse.json(
      { error: "Errore interno log", details: String(err) },
      { status: 500 }
    );
  }
}
