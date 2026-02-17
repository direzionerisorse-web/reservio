// ============================================================
//  API ENDPOINT — BOT CHAT
//  /app/api/chat/route.ts
// ============================================================

export const runtime = "nodejs";

interface ChatRequest {
  message: string;
  conversationState?: {
    activeFlow?: any;
  };
}

export async function POST(req: Request) {
  try {
    const body: ChatRequest = await req
      .json()
      .catch(() => ({ message: "" }) as any);
    const { message, conversationState } = body;

    if (!message || typeof message !== "string") {
      return Response.json(
        { error: "Missing or invalid message" },
        { status: 400 },
      );
    }

    // ✅ Lazy import: evita crash a build-time se complete-system-full ha side-effect/env
    const mod = await import("@/lib/complete-system-full");
    const handleUserMessage: (msg: string, flow?: any) => Promise<any> =
      mod.handleUserMessage;
    const notificationManager: { getAlerts: () => any[] } =
      mod.notificationManager;

    // 🧠 Processa il messaggio con il bot
    const response = await handleUserMessage(
      message,
      conversationState?.activeFlow,
    );

    // 📊 Recupera gli alert
    const alerts = Array.isArray(notificationManager?.getAlerts?.())
      ? notificationManager.getAlerts()
      : [];

    const shouldRefreshTables = alerts.some((a: any) => {
      const t = a?.title;
      const title = Array.isArray(t) ? t.join(" ") : String(t ?? "");
      return (
        title.includes("Tavolo") ||
        title.includes("Prenotazione") ||
        title.includes("spostata")
      );
    });

    // ✅ Ritorna risposta + metadata
    return Response.json({
      success: true,
      message: response,
      alerts,
      shouldRefreshTables,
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
      { status: 500 },
    );
  }
}

// OPTIONS per CORS (se necessario)
export async function OPTIONS() {
  return Response.json({}, { status: 200 });
}
