// app/api/interactions/log/route.ts
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeText(v: unknown, max = 12000): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s) return null;
  return s.slice(0, max);
}

function safeJsonObject(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  return v as Record<string, unknown>;
}

function isUuid(v: unknown): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i.test(
    String(v ?? "").trim(),
  );
}

function readRestaurantId(context: Record<string, unknown> | null): string | null {
  const candidates = [
    context?.restaurantId,
    context?.restaurant_id,
    context?.activeRestaurantId,
    context?.active_restaurant_id,
  ];

  for (const candidate of candidates) {
    const value = String(candidate ?? "").trim();
    if (isUuid(value)) return value;
  }

  return null;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { ok: false, error: "Payload log non valido." },
        { status: 400 },
      );
    }

    const userMessage = safeText((body as any).userMessage);
    const aiResponse = safeText((body as any).aiResponse);
    const userFeedback = safeText((body as any).userFeedback, 2000);
    const context = safeJsonObject((body as any).context);
    const timestampRaw = safeText((body as any).timestamp, 200);

    if (!userMessage || !timestampRaw) {
      return NextResponse.json(
        { ok: false, error: "userMessage e timestamp sono obbligatori." },
        { status: 400 },
      );
    }

    const createdAt = new Date(timestampRaw);
    if (Number.isNaN(createdAt.getTime())) {
      return NextResponse.json(
        { ok: false, error: "timestamp non valido." },
        { status: 400 },
      );
    }

    const sb = supabaseAdmin();
    if (!sb) {
      return NextResponse.json(
        { ok: false, error: "Supabase admin non disponibile." },
        { status: 500 },
      );
    }

    const restaurantId = readRestaurantId(context);

    const { error } = await sb.from("interaction_logs").insert({
      user_message: userMessage,
      ai_response: aiResponse,
      created_at: createdAt.toISOString(),
      user_feedback: userFeedback,
      context,
      restaurant_id: restaurantId,
    });

    if (error) {
      console.error("[api/interactions/log] insert error:", error.message);
      return NextResponse.json(
        { ok: false, error: "Errore nel salvataggio dei log." },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("[api/interactions/log] error:", err);
    return NextResponse.json(
      { ok: false, error: "Errore interno log." },
      { status: 500 },
    );
  }
}