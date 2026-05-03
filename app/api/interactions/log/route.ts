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

function pickText(
  source: Record<string, unknown>,
  keys: string[],
  max = 12000,
): string | null {
  for (const key of keys) {
    const value = safeText(source[key], max);
    if (value) return value;
  }
  return null;
}

function readRestaurantId(
  body: Record<string, unknown>,
  context: Record<string, unknown> | null,
): string | null {
  const candidates = [
    body.restaurantId,
    body.restaurant_id,
    body.activeRestaurantId,
    body.active_restaurant_id,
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

function readTimestamp(body: Record<string, unknown>): Date {
  const raw =
    safeText(body.timestamp, 200) ||
    safeText(body.createdAt, 200) ||
    safeText(body.created_at, 200) ||
    safeText(body.time, 200);

  if (!raw) return new Date();

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return new Date();

  return parsed;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: "payload_non_valido",
      });
    }

    const payload = body as Record<string, unknown>;
    const context = safeJsonObject(payload.context);

    const userMessage = pickText(payload, [
      "userMessage",
      "user_message",
      "message",
      "input",
      "prompt",
      "text",
      "content",
    ]);

    const aiResponse = pickText(payload, [
      "aiResponse",
      "ai_response",
      "response",
      "output",
      "answer",
      "assistantResponse",
      "assistant_response",
    ]);

    const userFeedback = pickText(
      payload,
      ["userFeedback", "user_feedback", "feedback"],
      2000,
    );

    /*
      Il log non deve mai rompere l’esperienza admin.
      Se arriva un ping/log tecnico senza messaggio reale, lo ignoriamo in modo pulito.
    */
    if (!userMessage && !aiResponse) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: "contenuto_log_assente",
      });
    }

    const sb = supabaseAdmin();
    if (!sb) {
      console.warn("[api/interactions/log] Supabase admin non disponibile.");
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: "supabase_admin_non_disponibile",
      });
    }

    const createdAt = readTimestamp(payload);
    const restaurantId = readRestaurantId(payload, context);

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
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: "insert_log_fallito",
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("[api/interactions/log] error:", err?.message || err);

    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "errore_log_non_bloccante",
    });
  }
}