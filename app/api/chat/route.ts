// ============================================================
//  API ENDPOINT — BOT CHAT
//  /app/api/chat/route.ts
// ============================================================

import { handleUserMessage, notificationManager } from "@/lib/complete-system-full";

export const runtime = "nodejs";

interface ChatRequest {
  message: string;
  conversationState?: {
    activeFlow?: any;
  };
}

export async function POST(req: Request) {
  try {
    const body: ChatRequest = await req.json();
    const { message, conversationState } = body;

    if (!message || typeof message !== "string") {
      return Response.json(
        { error: "Missing or invalid message" },
        { status: 400 }
      );
    }

    // 🧠 Processa il messaggio con il bot
    const response = await handleUserMessage(
      message,
      conversationState?.activeFlow
    );

    // 📊 Recupera gli alert
    const alerts = notificationManager.getAlerts();

    // ✅ Ritorna risposta + metadata
    return Response.json({
      success: true,
      message: response,
      alerts: alerts,
      shouldRefreshTables: alerts.some(
        (a: { title: string | string[]; }) =>
          a.title.includes("Tavolo") ||
          a.title.includes("Prenotazione") ||
          a.title.includes("spostata")
      ),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Chat API error:", error);

    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";

    return Response.json(
      {
        success: false,
        error: errorMessage,
        message: `❌ Errore nel sistema: ${errorMessage}`,
      },
      { status: 500 }
    );
  }
}

// OPTIONS per CORS (se necessario)
export async function OPTIONS() {
  return Response.json({}, { status: 200 });
}