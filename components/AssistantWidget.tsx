"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { usePathname } from "next/navigation";

// @ts-ignore
type SpeechRecognitionEvent = any;
// @ts-ignore
type SpeechRecognition = any;


// ===== TYPES =====
type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  kind?: "welcome" | "help" | "normal";
  content: string;
  timestamp: number;
};

type InteractionLog = {
  userMessage: string;
  aiResponse: string;
  timestamp: number;
  userFeedback?: "helpful" | "unhelpful" | "incorrect" | null;
  context: {
    pathname: string;
    adminArea?: string;
    messageCount?: number;
  };
};

// ===== CONSTANTS =====
const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  kind: "welcome",
  content: [
    "Ciao, sono l'assistente AI di Reservio.",
    "",
    "Posso aiutarti con prenotazioni, aree, tavoli, check-in e lista d'attesa.",
    "",
    "Suggerimento veloce:",
    "• scrivi \"oggi\" per vedere le prenotazioni del giorno",
    "• usa i pulsanti in alto per i comandi rapidi."
  ].join("\n"),
  timestamp: Date.now(),
};


const HELP_MESSAGE: ChatMessage = {
  id: "help",
  role: "assistant",
  kind: "help",
  content: [
    "Ecco alcuni esempi di cosa puoi chiedermi:",
    "",
    "📅  \"oggi\"",
    "Mostra tutte le prenotazioni della giornata corrente.",
    "",
    "📍  \"aree\"",
    "Mostra le aree configurate del ristorante.",
    "",
    "🪑  \"tavoli\"",
    "Mostra lo stato dei tavoli (liberi / occupati / bloccati).",
    "",
    "⏳  \"attesa\"",
    "Mostra l'eventuale lista d'attesa.",
    "",
    "Puoi anche usare frasi naturali, per esempio:",
    "• \"crea una nuova area giardino con 12 tavoli\"",
    "• \"blocca il tavolo 7 in veranda per oggi\"",
    "• \"prenota Mario Rossi alle 21 per 4 in sala interna\"",
  ].join("\n"),
  timestamp: Date.now(),
};


const generateId = () => `msg_${Date.now()}_${Math.random().toString(36).slice(2)}`;

// ===== MAIN COMPONENT =====
export default function AssistantWidget() {
  const pathname = usePathname();

  // Mostra solo nelle sezioni admin
  const isAdminRoute =
    pathname?.startsWith("/admin") || pathname === "/admin-dashboard";
  if (!isAdminRoute) return null;

  // ===== STATE =====
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [listening, setListening] = useState(false);
  const [hasSpeechInput, setHasSpeechInput] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // ===== EFFECTS =====

  // Inizializza Speech Recognition una sola volta
  useEffect(() => {
    if (typeof window === "undefined") return;
    const SR =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SR) return;

    setHasSpeechInput(true);

    const recognition = new SR();
    recognition.lang = "it-IT";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    // Setup handlers (riusati in toggleListen)
    recognition.onstart = () => setListening(true);
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;

    return () => {
      recognition.onstart = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.onresult = null;
      recognition.stop?.();
    };
  }, []);

  // Auto scroll in fondo quando vengono aggiunti messaggi
  useEffect(() => {
    if (!scrollRef.current) return;
    const scrollContainer = scrollRef.current;
    requestAnimationFrame(() => {
      scrollContainer.scrollTop = scrollContainer.scrollHeight;
    });
  }, [messages, open]);

  // ===== TEXT-TO-SPEECH =====
  const speakIfEnabled = (text: string) => {
    if (!voiceEnabled || typeof window === "undefined") return;

    const synth = window.speechSynthesis;
    if (!synth) return;

    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "it-IT";
    utterance.rate = 1;
    utterance.pitch = 1;

    synth.speak(utterance);
  };

  const stopVoice = () => {
    if (typeof window === "undefined") return;
    const synth = window.speechSynthesis;
    if (synth) synth.cancel();
  };

  const toggleVoice = () => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (!next) stopVoice();
      return next;
    });
  };

  // ===== LOGGING & INTERACTION TRACKING =====
  const logInteraction = async (
    userMsg: string,
    aiResponse: string,
    feedback?: "helpful" | "unhelpful" | "incorrect"
  ) => {
    try {
      const log: InteractionLog = {
        userMessage: userMsg,
        aiResponse: aiResponse,
        timestamp: Date.now(),
        userFeedback: feedback || null,
        context: {
          pathname: pathname || "",
          messageCount: messages.length,
        },
      };

      await fetch("/api/interactions/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(log),
      });
    } catch (err) {
      console.error("Failed to log interaction", err);
    }
  };

  // ===== MESSAGE SENDING & STREAMING =====
const handleSend = async () => {
  const trimmed = input.trim();
  if (!trimmed || loading) return;

  // === NAVIGATION INTENT LOCAL HANDLING ===
  const lower = trimmed.toLowerCase();

  const navigationMap: Record<string, string> = {
    "vai a prenotazioni": "/admin/reservations",
    "prenotazioni": "/admin/reservations",
    "vai al calendario": "/admin/calendar",
    "calendario": "/admin/calendar",
    "vai a tavoli": "/admin/tables/advanced-page",
    "gestione tavoli": "/admin/tables/advanced-page",
    "vai a clienti": "/admin/customers",
    "clienti": "/admin/customers",
    "vai a dashboard": "/admin-dashboard",
    "dashboard": "/admin-dashboard"
  };

  for (const key in navigationMap) {
    if (lower.includes(key)) {
      window.postMessage(
        { type: "RESERVIO_NAVIGATE", to: navigationMap[key] },
        "*"
      );

      const aiMsg: ChatMessage = {
  id: generateId(),
  role: "assistant",
  kind: "normal",
  content: `👌 Navigo verso **${navigationMap[key]}**...`,
  timestamp: Date.now()
};


      setMessages((prev) => [...prev, aiMsg]);
      setInput("");
      return; // STOP: niente chiamata all'API
    }
  }


    const userMsg: ChatMessage = {
      id: generateId(),
      role: "user",
      kind: "normal",
      content: trimmed,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    // Placeholder per il messaggio AI
    const aiMsgId = generateId();
    const aiMsgPlaceholder: ChatMessage = {
      id: aiMsgId,
      role: "assistant",
      kind: "normal",
      content: "",
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, aiMsgPlaceholder]);

    // Prepara history recente per contesto
    const recentMessages = messages
      .slice(-6) // ultimi 6 messaggi per contesto
      .filter((m) => m.kind === "normal")
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));

    let aiContent = "";
    abortControllerRef.current = new AbortController();

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          conversationHistory: recentMessages,
          context: {
            pathname,
            messageCount: messages.length,
          },
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      if (!res.body) {
        throw new Error("No response body");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  const chunk = decoder.decode(value, { stream: true });

  let cleanChunk = chunk;

  // Se il chunk è un JSON (capita quando non è streaming puro), estrai la risposta
  try {
    const parsed = JSON.parse(chunk);
    cleanChunk = parsed.response || parsed.answer || "";
  } catch {
    // Non era JSON → testo normale
  }

  aiContent += cleanChunk;

  setMessages((prev) => {
    const idx = prev.findIndex((m) => m.id === aiMsgId);
    if (idx === -1) return prev;

    const updated = [...prev];
    updated[idx] = {
      ...updated[idx],
      content: aiContent,
    };
    return updated;
  });
}


      // Leggi la risposta completa se TTS attivo
      speakIfEnabled(aiContent);

      // Log l'interazione
      await logInteraction(trimmed, aiContent);
    } catch (err: any) {
      if (err.name === "AbortError") {
        console.log("Stream aborted");
        return;
      }

      const errorMsg =
        "Si è verificato un errore nel contattare il server. Controlla la connessione o riprova.";

      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === aiMsgId);
        if (idx === -1) return prev;

        const updated = [...prev];
        updated[idx].content = errorMsg;
        return updated;
      });

      await logInteraction(trimmed, errorMsg);
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
      if (inputRef.current) inputRef.current.focus();
    }
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLInputElement> = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // ===== CHAT MANAGEMENT =====
  const handleClear = () => {
    stopVoice();
    setMessages([WELCOME_MESSAGE]);
  };

  const showHelp = () => {
    // Se HELP è già nei messaggi, non aggiungerlo di nuovo
    const hasHelp = messages.some((m) => m.kind === "help");
    if (!hasHelp) {
      setMessages((prev) => [...prev, HELP_MESSAGE]);
    }
  };

  // ===== VOICE INPUT =====
  const toggleListen = () => {
    if (!hasSpeechInput || !recognitionRef.current) return;

    if (listening) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = recognitionRef.current;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = event.results[0]?.[0]?.transcript as string;
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
      if (inputRef.current) inputRef.current.focus();
    };

    try {
      recognition.start();
    } catch (err) {
      console.error("Speech recognition error:", err);
      setListening(false);
    }
  };

  const quickInsert = (cmd: string) => {
    setInput((prev) => (prev ? `${prev} ${cmd}` : cmd));
    if (inputRef.current) inputRef.current.focus();
  };

  // ===== QUICK COMMANDS BUTTONS =====
  const QUICK_COMMANDS = [
    { label: "📅 oggi", cmd: "oggi" },
    { label: "📍 aree", cmd: "aree" },
    { label: "🪑 tavoli", cmd: "tavoli" },
    { label: "⏳ attesa", cmd: "attesa" },
  ];

  // ===== HEADER BUTTONS =====
  const headerButtons = [
    {
      icon: "?",
      title: "Mostra cosa puoi chiedere",
      onClick: showHelp,
    },
    {
      icon: "🔊",
      title: voiceEnabled
        ? "Disattiva voce (ferma subito la lettura)"
        : "Attiva voce per leggere le risposte",
      onClick: toggleVoice,
      active: voiceEnabled,
    },
    {
      icon: "🧹",
      title: "Pulisci conversazione",
      onClick: handleClear,
    },
    {
      icon: "✕",
      title: "Chiudi assistente",
      onClick: () => {
        stopVoice();
        setOpen(false);
      },
    },
  ];

  // ===== RENDER =====
  return (
    <>
      {/* Bottone flottante quando è chiuso */}
      {!open && (
        <div className="fixed bottom-5 right-5 z-40">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Apri assistente AI"
            className="flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 px-4 py-2 shadow-[0_0_26px_rgba(250,204,21,0.65)] text-[14px] font-semibold text-slate-900 hover:brightness-110 transition-all"
          >
            <span className="h-7 w-7 rounded-full bg-slate-900/90 flex items-center justify-center text-[16px]">
              🤖
            </span>
            <span>Assistente</span>
          </button>
        </div>
      )}

      {/* Widget fluttuante */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed bottom-4 right-4 z-50 flex justify-end"
            initial={{ opacity: 0, scale: 0.96, x: 20, y: 20 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, x: 20, y: 20 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
          >
            <div className="w-[460px] max-w-[90vw] max-h-[82vh] rounded-3xl border border-amber-500/50 bg-gradient-to-b from-[#050509] to-[#020107] shadow-[0_0_40px_rgba(250,204,21,0.55)] text-slate-50 flex flex-col overflow-hidden">
              {/* Header */}
              <header className="flex items-center justify-between px-5 py-3 border-b border-amber-500/40 bg-black/70">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-gradient-to-br from-amber-400 via-yellow-300 to-amber-600 flex items-center justify-center shadow-[0_0_18px_rgba(250,204,21,0.9)] text-[18px]">
                    🤖
                  </div>
                  <div className="leading-tight">
                    <div className="text-[15px] font-semibold">
                      Reservio AI Assistant
                    </div>
                    <div className="text-[12px] text-amber-200/80">
                      Guida viva al gestionale
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {headerButtons.map((btn, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={btn.onClick}
                      title={btn.title}
                      aria-label={btn.title}
                      className={`h-8 w-8 rounded-full border flex items-center justify-center text-[13px] transition-all ${
                        btn.active
                          ? "border-emerald-400 bg-emerald-500/15 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.8)]"
                          : "border-amber-400/70 text-amber-100 hover:bg-amber-400/10 hover:border-amber-300"
                      }`}
                    >
                      {btn.icon}
                    </button>
                  ))}
                </div>
              </header>

              {/* Quick Commands */}
              <div className="px-5 pt-2 pb-2 border-b border-amber-500/30 bg-black/50">
                <div className="text-[12px] text-amber-200/90 mb-1">
                  Comandi rapidi
                </div>
                <div className="flex flex-wrap gap-2 text-[12px]">
                  {QUICK_COMMANDS.map((cmd) => (
                    <button
                      key={cmd.cmd}
                      onClick={() => quickInsert(cmd.cmd)}
                      className="px-3 py-1.5 rounded-full bg-black/70 border border-amber-500/80 hover:bg-amber-500/10 hover:shadow-[0_0_12px_rgba(250,204,21,0.6)] transition-all"
                    >
                      {cmd.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Messages Container */}
              <div className="flex-1 flex flex-col px-5 py-3">
                <div
                  ref={scrollRef}
                  className="flex-1 space-y-3 overflow-y-auto pr-1 text-[15px] leading-relaxed custom-scroll"
                  style={{ maxHeight: "54vh" }}
                  role="log"
                  aria-live="polite"
                  aria-label="Messaggi della chat"
                >
                  {messages.map((msg) => (
                    <MessageBubble
                      key={msg.id}
                      role={msg.role}
                      isSystem={msg.kind !== "normal"}
                    >
                      {msg.content}
                    </MessageBubble>
                  ))}

                  {loading && (
                    <div className="flex justify-start">
                      <div className="inline-flex items-center gap-2 rounded-2xl bg-black/75 border border-amber-500/45 px-3 py-2 text-[14px] text-amber-100">
                        <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                        <span>Sto ragionando sulla richiesta…</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Input Bar */}
              <footer className="px-5 pb-3 pt-2 border-t border-amber-500/40 bg-black/75">
                <div className="flex items-center gap-2.5">
                  {/* Mic Button */}
                  <button
                    type="button"
                    onClick={toggleListen}
                    disabled={!hasSpeechInput}
                    title={
                      hasSpeechInput
                        ? "Dettatura vocale (italiano)"
                        : "Il browser non supporta la dettatura vocale"
                    }
                    aria-label="Toggle speech input"
                    className={`h-9 w-9 rounded-full border flex items-center justify-center text-[15px] transition-all ${
                      hasSpeechInput
                        ? listening
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-100 shadow-[0_0_10px_rgba(16,185,129,0.7)]"
                          : "border-amber-500/80 text-amber-100 hover:bg-amber-500/10"
                        : "border-slate-700 text-slate-500 cursor-not-allowed"
                    }`}
                  >
                    🎙️
                  </button>

                  {/* Text Input */}
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Scrivi un comando o una domanda…"
                    className="flex-1 rounded-2xl bg-black/75 border border-amber-500/70 px-3 py-2.5 text-[15px] text-amber-50 placeholder:text-amber-200/55 outline-none focus:border-amber-300 focus:ring-1 focus:ring-amber-400/80"
                    aria-label="Input messaggio chat"
                  />

                  {/* Send Button */}
                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={loading || !input.trim()}
                    className="h-9 px-4 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[14px] font-semibold text-slate-900 shadow-[0_0_18px_rgba(250,204,21,0.7)] disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed hover:brightness-110 transition-all"
                    aria-label="Invia messaggio"
                  >
                    Invia
                  </button>
                </div>

                <div className="mt-1.5 text-[11px] text-amber-200/80">
                  Suggerimento: prova con{" "}
                  <span className="font-semibold">oggi</span>,{" "}
                  <span className="font-semibold">tavoli</span> oppure scrivi
                  una frase tipo{" "}
                  <span className="italic">
                    "come cambio l'orario di una prenotazione?"
                  </span>
                  .
                </div>
              </footer>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Scrollbar Styles */}
      <style jsx global>{`
        .custom-scroll::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scroll::-webkit-scrollbar-thumb {
          background: rgba(251, 191, 36, 0.8);
          border-radius: 999px;
        }
        .custom-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
      `}</style>
    </>
  );
}

// ===== MESSAGE BUBBLE COMPONENT =====
interface MessageBubbleProps {
  role: "user" | "assistant";
  isSystem?: boolean;
  children: React.ReactNode;
}

function MessageBubble({ role, isSystem = false, children }: MessageBubbleProps) {
  const isUser = role === "user";
  const baseClasses = "max-w-[84%] whitespace-pre-wrap px-4 py-2.5 rounded-2xl";

  const userClasses =
    "bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-900 shadow-[0_0_18px_rgba(250,204,21,0.65)]";

  const assistantClasses = isSystem
    ? "bg-black/75 border border-amber-500/45 text-amber-50 opacity-80"
    : "bg-black/75 border border-amber-500/45 text-amber-50";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`${baseClasses} ${isUser ? userClasses : assistantClasses}`}>
        {children}
      </div>
    </div>
  );
}
