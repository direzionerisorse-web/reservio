"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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

  /** (2030) nome leggibile del ristorante da mostrare in UI (fallback: "Ristorante") */
  restaurantName?: string;

  /** se vuoi ricevere le azioni di navigazione e gestirle da fuori */
  onAction?: (action: AssistantAction, meta?: any) => void;
}

function safeStr(x: any, fallback = "") {
  const s = String(x ?? "").trim();
  return s || fallback;
}

function normalizeTarget(t: string) {
  const x = safeStr(t).toLowerCase();

  // accettiamo sinonimi “umani”
  if (["tavoli", "tables", "sala", "floor", "piantina"].includes(x)) return "tables";
  if (["prenotazioni", "reservations", "booking"].includes(x)) return "reservations";
  if (["calendario", "calendar"].includes(x)) return "calendar";
  if (["analisi", "analytics", "statistiche"].includes(x)) return "analytics";
  if (["realtime", "tempo reale", "live"].includes(x)) return "realtime";

  return x;
}

// Route ADMIN canoniche (enterprise)
const ROUTES = {
  dashboard: "/admin/admin-dashboard",
  reservations: "/admin/prenotazioni",
  newReservation: "/admin/reservations/manage",
  calendar: "/admin/calendar",
  tables: "/admin/tables/advanced-page",
  analytics: "/admin/analytics",
  realtime: "/admin/cockpit-live",
} as const;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  } catch {
    return false;
  }
}

export default function AssistantChat({ restaurantId, restaurantName, onAction }: AssistantChatProps) {
  const router = useRouter();

  const rid = useMemo(() => safeStr(restaurantId, ""), [restaurantId]);
  const rName = useMemo(() => safeStr(restaurantName, "Ristorante"), [restaurantName]);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content: [
        `Ciao 👋 Sono l’assistente WePAX.`,
        "",
        `Posso aiutarti con: prenotazioni, tavoli, calendario e situazione sala.`,
        "",
        `Esempi veloci:`,
        `• "oggi"`,
        `• "stasera come siamo messi?"`,
        `• "tavoli liberi"`,
        `• "nuova prenotazione: domani 20:30 ristorante 4 persone a nome Luca (telefono…)"`,
      ].join("\n"),
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  // Autoscroll 2030: smart-follow (solo se sei in fondo) + badge nuovi messaggi
  const listRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const [isAtBottom, setIsAtBottom] = useState(true);
  const [unseenCount, setUnseenCount] = useState(0);

  const lastLenRef = useRef<number>(messages.length);
  const justSentRef = useRef<boolean>(false);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;

    const threshold = 90;

    const handleScroll = () => {
      const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
      const atBottomNow = dist < threshold;

      setIsAtBottom(atBottomNow);
      if (atBottomNow) setUnseenCount(0);
    };

    // init
    handleScroll();
    el.addEventListener("scroll", handleScroll, { passive: true } as any);

    return () => {
      el.removeEventListener("scroll", handleScroll as any);
    };
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;

    const reduce = prefersReducedMotion();
    const behavior: ScrollBehavior = reduce ? "auto" : "smooth";

    const prevLen = lastLenRef.current;
    const nextLen = messages.length;

    if (nextLen <= prevLen) {
      lastLenRef.current = nextLen;
      return;
    }

    // Nuovo messaggio arrivato
    const lastMsg = messages[nextLen - 1];
    const isAssistantish = lastMsg?.role === "assistant" || lastMsg?.role === "system";

    // Se l'utente ha appena inviato, vogliamo seguirlo comunque.
    const forceFollow = justSentRef.current;
    if (forceFollow) justSentRef.current = false;

    if (isAtBottom || forceFollow) {
      requestAnimationFrame(() => {
        // scrollIntoView è robusto, ma SOLO quando è sensato farlo
        endRef.current?.scrollIntoView({ behavior, block: "end" });
      });
      setUnseenCount(0);
    } else {
      // se l'utente sta leggendo su, non forziamo. Mostriamo badge.
      if (isAssistantish) {
        setUnseenCount((c) => Math.min(99, c + 1));
      }
    }

    lastLenRef.current = nextLen;
  }, [messages, isAtBottom]);

  useEffect(() => {
    // quando appare "loading" (la bolla "Sto preparando..."), segui solo se sei già in fondo
    if (!loading) return;
    if (!isAtBottom) return;

    const reduce = prefersReducedMotion();
    const behavior: ScrollBehavior = reduce ? "auto" : "smooth";

    requestAnimationFrame(() => {
      endRef.current?.scrollIntoView({ behavior, block: "end" });
    });
  }, [loading, isAtBottom]);

  function scrollToBottom() {
    const reduce = prefersReducedMotion();
    const behavior: ScrollBehavior = reduce ? "auto" : "smooth";

    requestAnimationFrame(() => {
      endRef.current?.scrollIntoView({ behavior, block: "end" });
    });
    setUnseenCount(0);
    setIsAtBottom(true);
  }

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    justSentRef.current = true;

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setLoading(true);

    try {
      // Tenant obbligatorio per modalità “Manuale interno” (ristorante)
      const tenant = rid || null;

      const res = await fetch("/api/assistant_v7", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(tenant ? { "x-restaurant-id": tenant, "x-tenant-id": tenant } : {}),
        },
        body: JSON.stringify({
          message: trimmed,
          restaurantId: tenant,
          tenantId: tenant,
          options: {
            autoCreateReservations: true,
            autoSendWhatsApp: false,
            restaurantId: tenant,
            tenantId: tenant,
          },
        }),
      });

      const data = (await res.json().catch(() => ({}))) as AssistantApiResponse;

      if (!data?.ok) {
        const errorMsg =
          data?.error ||
          "Non riesco a rispondere adesso. Riprova tra poco (o prova a semplificare la domanda).";

        setMessages((prev) => [...prev, { role: "assistant", content: errorMsg }]);
        setLoading(false);
        return;
      }

      const assistantText =
        safeStr(data.answer, "") ||
        "Ho elaborato la richiesta, ma non ho ricevuto una risposta testuale. Riprova tra pochi secondi.";

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: assistantText,
          meta: {
            action: data.action,
            meta: data.meta,
            parsedIntent: data.parsedIntent,
            usedLLM: data.usedLLM,
            operations: data.operations,
          },
        },
      ]);

      if (data.action) {
        handleAction(data.action, data.meta);
      }
    } catch (err: any) {
      console.error("AssistantChat error:", err);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "⚠️ Problema di rete o server. Controlla la connessione e riprova.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleAction(action: AssistantAction, meta?: any) {
    // se il genitore vuole gestire l'azione, gliela passo
    if (onAction) onAction(action, meta);

    // comportamento di default lato client
    switch (action.type) {
      case "navigate": {
        const targetRaw = safeStr(action.target, "dashboard");
        const target = normalizeTarget(targetRaw);

        if (target === "tables") router.push(ROUTES.tables);
        else if (target === "reservations") router.push(ROUTES.reservations);
        else if (target === "calendar") router.push(ROUTES.calendar);
        else if (target === "analytics") router.push(ROUTES.analytics);
        else if (target === "realtime") router.push(ROUTES.realtime);
        else router.push(ROUTES.dashboard);

        break;
      }

      case "open_new_reservation":
        router.push(ROUTES.newReservation);
        break;

      case "open_tables":
        router.push(ROUTES.tables);
        break;

      case "open_calendar":
        router.push(ROUTES.calendar);
        break;

      case "open_analytics":
        router.push(ROUTES.analytics);
        break;

      case "custom":
        console.log("Custom action from assistant:", action, meta);
        break;

      case "none":
      default:
        break;
    }
  }

  function handleQuickCommand(cmd: string) {
    void sendMessage(cmd);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendMessage(input);
  }

  const quick = [
    { label: "Oggi", cmd: "oggi: riepilogo prenotazioni + cosa controllare" },
    { label: "Stasera", cmd: "stasera: riepilogo operativo e criticità" },
    { label: "Tavoli liberi", cmd: "tavoli liberi adesso" },
    { label: "Nuova prenotazione", cmd: "nuova prenotazione: domani 20:30 ristorante 4 persone a nome Luca (telefono…)" },
    { label: "Vai ai tavoli", cmd: "vai a tavoli" },
    { label: "Vai al calendario", cmd: "vai al calendario" },
  ];

  const headerSubtitle = rid ? `Manuale interno: ${rName}` : "Seleziona un ristorante per usare il Manuale interno";

  const canUse = !!rid;

  return (
    <div className="relative flex flex-col h-full max-h-[80vh] rounded-2xl border border-zinc-800 bg-zinc-950/80 backdrop-blur-md shadow-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-zinc-900/60">
        <div className="flex flex-col min-w-0">
          <span className="text-sm font-semibold text-zinc-100 truncate">Assistente WePAX</span>
          <span className="text-xs text-zinc-400 truncate">{headerSubtitle}</span>
        </div>

        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <span className={`h-2 w-2 rounded-full ${canUse ? "bg-emerald-400 animate-pulse" : "bg-zinc-500"}`} />
          <span>{canUse ? "pronto" : "in attesa"}</span>
        </div>
      </div>

      {/* Quick commands */}
      <div className="px-3 pt-2 pb-2 border-b border-zinc-800 bg-zinc-900/40 flex gap-2 flex-wrap">
        {quick.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={!canUse || loading}
            onClick={() => handleQuickCommand(q.cmd)}
            className={[
              "px-3 py-1.5 rounded-full border text-xs transition",
              !canUse || loading
                ? "border-zinc-800 text-zinc-500 bg-transparent cursor-not-allowed"
                : "border-zinc-700 text-zinc-200 hover:bg-zinc-800",
            ].join(" ")}
            title={q.cmd}
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* Chat area */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-sm"
        style={{ overscrollBehavior: "contain" }}
      >
        {!canUse && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-950/25 px-3 py-2 text-amber-200 text-xs">
            Per usare il <b>Manuale interno</b> devi selezionare un ristorante.
          </div>
        )}

        {messages.map((m, i) => {
          const isUser = m.role === "user";
          const isSystem = m.role === "system";

          return (
            <div key={i} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
              <div
                className={[
                  "max-w-[86%] rounded-2xl px-3 py-2 whitespace-pre-wrap leading-relaxed",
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
              Sto preparando la risposta…
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* New message badge (solo se non sei in fondo) */}
      {canUse && unseenCount > 0 && !isAtBottom && (
        <button
          type="button"
          onClick={scrollToBottom}
          className="absolute right-4 bottom-[92px] z-20 rounded-full border border-zinc-700 bg-zinc-900/90 backdrop-blur px-3 py-2 text-xs text-zinc-100 shadow-lg hover:bg-zinc-800 transition"
          title="Vai all’ultima risposta"
        >
          ↓ Nuova risposta {unseenCount > 1 ? `(${unseenCount})` : ""}
        </button>
      )}

      {/* Input */}
      <form onSubmit={handleSubmit} className="border-t border-zinc-800 bg-zinc-900/80 px-3 py-2">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            placeholder={canUse ? "Scrivi qui… (invio per mandare, shift+invio a capo)" : "Seleziona un ristorante per iniziare"}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (!canUse || loading) return;

              // Enter invia, Shift+Enter va a capo
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (input.trim()) void sendMessage(input);
              }
            }}
            disabled={!canUse || loading}
            rows={2}
            className={[
              "flex-1 bg-zinc-950/90 border rounded-xl px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-1 resize-none",
              !canUse || loading
                ? "border-zinc-800 opacity-70 cursor-not-allowed"
                : "border-zinc-700 focus:ring-emerald-500 focus:border-emerald-500",
            ].join(" ")}
          />
          <button
            type="submit"
            disabled={!canUse || loading || !input.trim()}
            className="px-3 py-2 rounded-xl bg-emerald-600 text-sm text-white font-medium hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            Invia
          </button>
        </div>

        <div className="mt-1 text-[11px] text-zinc-400">
          Suggerimento: prova <span className="text-zinc-200 font-medium">“Oggi”</span> oppure{" "}
          <span className="text-zinc-200 font-medium">“Tavoli liberi”</span>.
        </div>
      </form>
    </div>
  );
}
