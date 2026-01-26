"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type AssistantAction =
  | { type: "none" }
  | { type: "navigate"; target: string }
  | { type: "open_new_reservation" }
  | { type: "open_tables" }
  | { type: "open_calendar" }
  | { type: "open_analytics" }
  | { type: "custom"; target: string; payload?: any };

type ChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
  meta?: any;
};

type AssistantApiResponse = {
  ok: boolean;
  answer?: string;
  action?: AssistantAction;
  meta?: any;
  parsedIntent?: any;
  usedLLM?: boolean;
  ragContextUsed?: string;
  operations?: any;
  rawModelResponse?: any;
  error?: string;
};

export interface AssistantChatProps {
  /** se vuoi forzare un restaurantId specifico da passare alla route */
  restaurantId?: string;
  /** se vuoi ricevere le azioni di navigazione e gestirle da fuori */
  onAction?: (action: AssistantAction, meta?: any) => void;
}

export default function AssistantChat({
  restaurantId,
  onAction,
}: AssistantChatProps) {
  const router = useRouter();

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Ciao, sono l’assistente WePax v7.\nPosso aiutarti con prenotazioni, tavoli, calendario, stato del locale e WhatsApp.\nScrivi ad esempio:\n• \"oggi\"\n• \"domani 20:30 ristorante 4 persone a nome Luca 333...\"\n• \"/tavoli\" per aprire la piantina.",
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    // append messaggio utente
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setLoading(true);

    try {
      // ✅ ENTERPRISE: tenant obbligatorio lato route (invia anche header come fallback)
      const rid = (restaurantId || "").trim() || null;

      const res = await fetch("/api/assistant_v7", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(rid ? { "x-restaurant-id": rid } : {}),
        },
        body: JSON.stringify({
          message: trimmed,
          restaurantId: rid, // ✅ top-level (route.ts lo legge)
          tenantId: rid, // ✅ compat
          options: {
            autoCreateReservations: true,
            autoSendWhatsApp: false,
            restaurantId: rid, // ✅ compat vecchie shape
            tenantId: rid,
          },
        }),
      });

      const data = (await res.json()) as AssistantApiResponse;

      if (!data.ok) {
        const errorMsg =
          data.error ||
          "C'è stato un problema nel rispondere alla richiesta. Riprova tra poco.";
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: errorMsg,
          },
        ]);
        setLoading(false);
        return;
      }

      // append risposta assistant
      const assistant_text =
        data.answer ||
        "Ho elaborato la richiesta, ma non ho ricevuto un testo di risposta strutturato.";

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: assistant_text,
          meta: {
            action: data.action,
            meta: data.meta,
            parsedIntent: data.parsedIntent,
            usedLLM: data.usedLLM,
            operations: data.operations,
          },
        },
      ]);

      // gestisci azione (navigate, open_tables, ecc.)
      if (data.action) {
        handleAction(data.action, data.meta);
      }
    } catch (err: any) {
      console.error("AssistantChat error:", err);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "⚠️ Errore di rete o server. Controlla la connessione o riprova più tardi.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleAction(action: AssistantAction, meta?: any) {
    // se il genitore vuole gestire l'azione, gliela passo e basta
    if (onAction) {
      onAction(action, meta);
    }

    // comportamento di default lato client
    switch (action.type) {
      case "navigate": {
        const target = action.target || "dashboard";

        // Mappa target → route interne
        if (target === "tables") router.push("/tables");
        else if (target === "reservations") router.push("/reservations");
        else if (target === "calendar") router.push("/calendar");
        else if (target === "analytics") router.push("/admin/analytics");
        else router.push("/");

        break;
      }

      case "open_new_reservation": {
        router.push("/reservations/new");
        break;
      }

      case "open_tables": {
        router.push("/tables");
        break;
      }

      case "open_calendar": {
        router.push("/calendar");
        break;
      }

      case "open_analytics": {
        router.push("/admin/analytics");
        break;
      }

      case "custom": {
        console.log("Custom action from assistant:", action, meta);
        break;
      }

      case "none":
      default:
        // niente da fare
        break;
    }
  }

  function handleQuickCommand(cmd: string) {
    sendMessage(cmd);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendMessage(input);
  }

  return (
    <div className="flex flex-col h-full max-h-[80vh] rounded-2xl border border-zinc-800 bg-zinc-950/80 backdrop-blur-md shadow-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-zinc-900/60">
        <div className="flex flex-col">
          <span className="text-sm font-semibold text-zinc-100">
            WePax AI ULTRA OPERATOR v7
          </span>
          <span className="text-xs text-zinc-400">
            Prenotazioni · Tavoli · Calendario · Stato · WhatsApp
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>online</span>
        </div>
      </div>

      {/* Quick commands */}
      <div className="px-3 pt-2 pb-1 border-b border-zinc-800 bg-zinc-900/40 flex gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => handleQuickCommand("oggi")}
          className="px-2.5 py-1 rounded-full border border-zinc-700 text-xs text-zinc-200 hover:bg-zinc-800 transition"
        >
          Oggi
        </button>
        <button
          type="button"
          onClick={() =>
            handleQuickCommand(
              "domani 20:30 ristorante 4 persone di cui 2 bambini a nome Luca 3331234567"
            )
          }
          className="px-2.5 py-1 rounded-full border border-zinc-700 text-xs text-zinc-200 hover:bg-zinc-800 transition"
        >
          Nuova prenotazione
        </button>
        <button
          type="button"
          onClick={() => handleQuickCommand("/tavoli")}
          className="px-2.5 py-1 rounded-full border border-zinc-700 text-xs text-zinc-200 hover:bg-zinc-800 transition"
        >
          Tavoli
        </button>
        <button
          type="button"
          onClick={() => handleQuickCommand("/analytics")}
          className="px-2.5 py-1 rounded-full border border-zinc-700 text-xs text-zinc-200 hover:bg-zinc-800 transition"
        >
          Analytics
        </button>
      </div>

      {/* Chat area */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-sm">
        {messages.map((m, i) => {
          const isUser = m.role === "user";
          const isSystem = m.role === "system";

          return (
            <div
              key={i}
              className={`flex ${isUser ? "justify-end" : "justify-start"}`}
            >
              <div
                className={[
                  "max-w-[80%] rounded-2xl px-3 py-2 whitespace-pre-wrap",
                  isSystem
                    ? "bg-zinc-800/80 text-xs text-zinc-300 border border-zinc-700"
                    : isUser
                    ? "bg-emerald-600 text-white"
                    : "bg-zinc-800 text-zinc-100 border border-zinc-700",
                ].join(" ")}
              >
                {m.content}
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex justify-start">
            <div className="px-3 py-2 rounded-2xl bg-zinc-800 text-xs text-zinc-300 border border-zinc-700">
              Sto pensando…
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-zinc-800 bg-zinc-900/80 px-3 py-2"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            placeholder="Scrivi un messaggio…"
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 bg-zinc-950/90 border border-zinc-700 rounded-xl px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-3 py-2 rounded-xl bg-emerald-600 text-sm text-white font-medium hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            Invia
          </button>
        </div>
      </form>
    </div>
  );
}
