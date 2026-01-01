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
    mode?: "proactive" | "standard";
  };
};

type AssistantAction =
  | { type: "navigate"; target?: string }
  | { type: "open_new_reservation" }
  | { type: "open_tables" }
  | { type: "open_calendar" }
  | { type: "inject_notification"; level?: string; message?: string }
  | { type: "none" }
  | { type: string; [key: string]: any };

type AssistantApiResponse = {
  ok: boolean;
  answer?: string;
  action?: AssistantAction;
  navigateTo?: string | null;
  meta?: any;
  brain?: {
    usedLLM?: boolean;
    parsedIntent?: any;
    ragChunks?: boolean;
  };
  operations?: any;
  error?: string;
};

type QuickAction =
  | {
      type?: "navigate";
      label: string;
      to: string;
      hint: string;
    }
  | {
      type: "command";
      label: string;
      cmd: string;
      hint: string;
      preMessage: string;
    };

type QuickCommand = {
  label: string;
  cmd: string;
  preMessage: string;
};

const WAKE_WORD = "reservio";

// ===== CONSTANTS =====
const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  kind: "welcome",
  content: [
    "Ciao, sono l'assistente AI di Reservio.",
    "",
    "Posso aiutarti con prenotazioni, aree, tavoli, check-in, lista d'attesa e analisi del tuo ristorante.",
    "",
    "Suggerimento veloce:",
    '• scrivi o dì "oggi" per vedere le prenotazioni del giorno',
    '• dì "Reservio, fammi un riepilogo di oggi"',
    "• usa i pulsanti in alto per i comandi rapidi.",
  ].join("\n"),
  timestamp: Date.now(),
};

const HELP_MESSAGE: ChatMessage = {
  id: "help",
  role: "assistant",
  kind: "help",
  content: [
    "Ecco alcuni esempi di cosa puoi chiedermi (anche a voce):",
    "",
    '📅  "oggi" oppure "Reservio, elencami i prenotati di oggi"',
    "Mostra tutte le prenotazioni della giornata corrente.",
    "",
    '📍  "area ristorante oggi" oppure "Reservio, riepilogo sala interna alle 21"',
    "Statistiche per area e fascia oraria.",
    "",
    '🪑  "tavoli" oppure "Reservio, fammi vedere i tavoli liberi"',
    "Mostra lo stato dei tavoli (liberi / occupati / bloccati).",
    "",
    '⏳  "attesa"',
    "Mostra l\'eventuale lista d\'attesa.",
    "",
    "Comandi naturali:",
    '• "Reservio, prenota Mario Rossi alle 21 per 4 in sala"',
    '• "Reservio, sposta William a tavolo 12"',
    '• "Reservio, come sono messo di coperti questa sera?"',
  ].join("\n"),
  timestamp: Date.now(),
};

const generateId = () =>
  `msg_${Date.now()}_${Math.random().toString(36).slice(2)}`;

// ===== MAIN COMPONENT =====
export default function AssistantWidget() {
  const pathname = usePathname();

  // Mostra solo nelle sezioni admin
  const isAdminRoute =
    pathname?.startsWith("/admin") || pathname === "/admin-dashboard";
  if (!isAdminRoute) return null;

  // ===== STATE =====
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false); // ↔ compatto / full height
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [listening, setListening] = useState(false);
  const [hasSpeechInput, setHasSpeechInput] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [autoListen, setAutoListen] = useState(false); // ascolto continuo intelligente

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // ===== QUICK ACTIONS (TOP BAR) =====
    const QUICK_ACTIONS = [
    {
      label: "➕ Nuova prenotazione",
      to: "/admin/reservations/manage",
      hint: "Apri subito il form a sinistra",
    },
    {
      label: "📅 Calendario",
      to: "/admin/calendar",
      hint: "Vai alla vista calendario prenotazioni",
    },
    {
      label: "🪑 Gestione tavoli",
      to: "/admin/tables/advanced-page",
      hint: "Apri la piantina tavoli",
    },
    {
      label: "📡 Real-Time",
      to: "/admin/realtime",
      hint: "Apri il monitor LIVE di sala",
    },
    {
      label: "📊 Analisi",
      to: "/admin/analytics",
      hint: "Vai alla dashboard Analytics",
    },
  ];


  // ===== QUICK COMMANDS (BOTTOM) =====
  const QUICK_COMMANDS: QuickCommand[] = [
    {
      label: "📅 oggi",
      cmd: "oggi",
      preMessage: "📅 Ti mostro le prenotazioni di oggi…",
    },
    {
      label: "🪑 tavoli",
      cmd: "tavoli",
      preMessage: "🪑 Controllo lo stato dei tavoli…",
    },
    {
      label: "📡 Realtime",
      cmd: "situazione oggi",
      preMessage: "📡 Sto preparando il riepilogo in tempo reale di oggi…",
    },
    {
      label: "⏳ attesa",
      cmd: "attesa",
      preMessage: "⏳ Controllo la lista d'attesa…",
    },
  ];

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
    recognition.continuous = true; // ascolto continuo

    recognition.onstart = () => setListening(true);
    recognition.onerror = () => setListening(false);
    recognition.onend = () => {
      setListening(false);
      // se è attivo l'ascolto intelligente, riavvia
      if (autoListen) {
        try {
          recognition.start();
        } catch {
          // ignore
        }
      }
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.onstart = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.onresult = null;
      recognition.stop?.();
    };
  }, [autoListen]);

  // Auto scroll in fondo quando vengono aggiunti messaggi
  useEffect(() => {
    if (!scrollRef.current) return;
    const scrollContainer = scrollRef.current;
    requestAnimationFrame(() => {
      scrollContainer.scrollTop = scrollContainer.scrollHeight;
    });
  }, [messages, open, compact]);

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
          mode: "proactive",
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

  // ===== CORE SEND LOGIC (testo o voce) =====
  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    // === NAVIGAZIONE LOCALE (prima di chiamare l'AI) ===
    const lower = trimmed.toLowerCase();

        const navigationMap: Record<string, string> = {
      "vai a prenotazioni": "/admin/reservations",
      prenotazioni: "/admin/reservations",
      "nuova prenotazione": "/admin/reservations/manage",
      "apri nuova prenotazione": "/admin/reservations/manage",
      "vai al calendario": "/admin/calendar",
      calendario: "/admin/calendar",
      "vai a tavoli": "/admin/tables/advanced-page",
      "gestione tavoli": "/admin/tables/advanced-page",
      tavoli: "/admin/tables/advanced-page",
      "vai a clienti": "/admin/customers",
      clienti: "/admin/customers",
      "vai a dashboard": "/admin",
      dashboard: "/admin",
      realtime: "/admin/realtime",
      "real time": "/admin/realtime",
      "situazione live": "/admin/realtime",
      "stato in tempo reale": "/admin/realtime",
      analisi: "/admin/analytics",
      analytics: "/admin/analytics",
      statistiche: "/admin/analytics",
    };


    for (const key in navigationMap) {
      if (lower.includes(key)) {
        const to = navigationMap[key];

        window.dispatchEvent(
          new CustomEvent("reservio:navigate", {
            detail: { to },
          })
        );

        const aiMsg: ChatMessage = {
          id: generateId(),
          role: "assistant",
          kind: "normal",
          content: `👌 Vado alla sezione **${
            to === "/admin/reservations/new" ? "Nuova prenotazione" : to
          }**…`,
          timestamp: Date.now(),
        };

        setMessages((prev) => [
          ...prev,
          {
            id: generateId(),
            role: "user",
            kind: "normal",
            content: trimmed,
            timestamp: Date.now(),
          },
          aiMsg,
        ]);
        speakIfEnabled(aiMsg.content);
        setInput("");
        return;
      }
    }

    // Messaggio utente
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

    // History recente per contesto (pronta se in futuro la passi alla route)
    const recentMessages = messages
      .slice(-6)
      .filter((m) => m.kind === "normal")
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));
    void recentMessages; // per ora non usata, ma pronta

    try {
      // 🔥 QUI USIAMO L'ENDPOINT NUOVO ULTRA OPERATOR v7
      const res = await fetch("/api/assistant_v7", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          options: {
            restaurantId: "solstitium-1",
            autoCreateReservations: true,
            autoSendWhatsApp: true,
          },
          // se in futuro vuoi passare anche la history, la aggiungi qui
        }),
        signal: abortControllerRef.current?.signal,
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data: AssistantApiResponse = await res.json().catch(() => null);

      if (!data || !data.answer) {
        const fallback =
          "Non ho ricevuto una risposta valida dal motore AI. Riprova tra pochi secondi.";
        setMessages((prev) => {
          const idx = prev.findIndex((m) => m.id === aiMsgId);
          if (idx === -1) return prev;
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            content: fallback,
          };
          return updated;
        });
        await logInteraction(trimmed, fallback);
        return;
      }

      const aiContent: string = data.answer;

      // Aggiorna messaggio AI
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

      speakIfEnabled(aiContent);
      await logInteraction(trimmed, aiContent);

      // 🔁 Gestione navigazione da navigateTo (mappato lato backend)
      if (data.navigateTo && typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("reservio:navigate", {
            detail: { to: data.navigateTo },
          })
        );
      }

      // 🔁 Gestione ACTION dal motore ULTRA (fallback extra)
      const action = data.action;

      if (action && typeof window !== "undefined") {
        // 1) Navigate generico
        if (action.type === "navigate" && action.target) {
          window.dispatchEvent(
            new CustomEvent("reservio:navigate", {
              detail: { to: action.target },
            })
          );
        }

        // 2) Alias comodi
        if (action.type === "open_new_reservation") {
          window.dispatchEvent(
            new CustomEvent("reservio:navigate", {
              detail: { to: "/admin/reservations/new" },
            })
          );
        }

        if (action.type === "open_tables") {
          window.dispatchEvent(
            new CustomEvent("reservio:navigate", {
              detail: { to: "/admin/tables/advanced-page" },
            })
          );
        }

        if (action.type === "open_calendar") {
          window.dispatchEvent(
            new CustomEvent("reservio:navigate", {
              detail: { to: "/admin/calendar" },
            })
          );
        }

        // 3) Notifiche UI
        if (action.type === "inject_notification") {
          window.dispatchEvent(
            new CustomEvent("reservio:notify", {
              detail: {
                level: (action as any).level || "info",
                message: (action as any).message || "",
              },
            })
          );
        }
      }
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

  // ===== HANDLERS DI INPUT =====
  const handleSend = async () => {
    if (!input.trim()) return;
    await sendMessage(input);
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLTextAreaElement> = (
    e
  ) => {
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
    const hasHelp = messages.some((m) => m.kind === "help");
    if (!hasHelp) {
      setMessages((prev) => [...prev, HELP_MESSAGE]);
    }
  };

  // ===== VOICE INPUT + WAKE WORD =====
  const processVoiceTranscript = (transcriptRaw: string) => {
    const transcript = transcriptRaw.trim();
    if (!transcript) return;

    const lower = transcript.toLowerCase();
    const hasWake = lower.includes(WAKE_WORD);

    if (!hasWake) {
      // niente wake-word → opzionale: solo scrive nel box
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      return;
    }

    // strip wake-word
    const commandText = transcript
      .replace(new RegExp(WAKE_WORD, "ig"), "")
      .trim();

    if (!commandText) {
      // solo "Reservio" → prompt leggero
      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: "assistant",
          kind: "normal",
          content:
            '👂 Ti sto ascoltando. Dimmi pure cosa devo fare, ad esempio: "prenotati di oggi" o "riepilogo sala alle 21".',
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    // invio diretto del comando vocale
    void sendMessage(commandText);
  };

  const toggleListen = () => {
    if (!hasSpeechInput || !recognitionRef.current) return;

    const recognition = recognitionRef.current;

    if (autoListen) {
      // spegni ascolto continuo
      setAutoListen(false);
      setListening(false);
      recognition.onresult = null;
      recognition.stop();
      return;
    }

    // accendi ascolto continuo intelligente
    setAutoListen(true);

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = event.results[0]?.[0]?.transcript as string;
      if (transcript) {
        processVoiceTranscript(transcript);
      }
      if (inputRef.current) inputRef.current.focus();
    };

    try {
      recognition.start();
    } catch (err) {
      console.error("Speech recognition error:", err);
      setListening(false);
      setAutoListen(false);
    }
  };

  // ===== QUICK ACTIONS (TOP) =====
  const handleQuickAction = (action: QuickAction) => {
    if (action.type === "navigate") {
      const to = action.to;

      // Dispatch globale per il layout admin
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("reservio:navigate", {
            detail: { to },
          })
        );
      }

      const msg: ChatMessage = {
        id: generateId(),
        role: "assistant",
        kind: "normal",
        content: `🔥 Apro **${action.label}**…`,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, msg]);
      speakIfEnabled(msg.content);
      return;
    }

    if (action.type === "command") {
      // Messaggio di conferma prima della chiamata all'AI
      const pre: ChatMessage = {
        id: generateId(),
        role: "assistant",
        kind: "normal",
        content: action.preMessage,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, pre]);
      speakIfEnabled(pre.content);

      void sendMessage(action.cmd);
    }
  };

  // ===== QUICK COMMANDS (BOTTOM) =====
  const handleQuickCommandClick = (qc: QuickCommand) => {
    const pre: ChatMessage = {
      id: generateId(),
      role: "assistant",
      kind: "normal",
      content: qc.preMessage,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, pre]);
    speakIfEnabled(pre.content);
    void sendMessage(qc.cmd);
  };

  // ===== HEADER BUTTONS =====
  const headerButtons = [
    {
      icon: "?",
      title: "Mostra cosa puoi chiedere",
      onClick: showHelp,
      active: false,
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
      icon: autoListen ? "🎙️" : "🎤",
      title: autoListen
        ? 'Disattiva ascolto continuo "Reservio…"'
        : 'Attiva ascolto vocale continuo (wake-word "Reservio")',
      onClick: toggleListen,
      active: autoListen,
    },
    {
      icon: compact ? "▢" : "▣",
      title: compact
        ? "Espandi la chat alla massima altezza"
        : "Compatta la chat in basso",
      onClick: () => setCompact((prev) => !prev),
      active: false,
    },
    {
      icon: "🧹",
      title: "Pulisci conversazione",
      onClick: handleClear,
      active: false,
    },
    {
      icon: "✕",
      title: "Chiudi assistente",
      onClick: () => {
        stopVoice();
        setAutoListen(false);
        setOpen(false);
      },
      active: false,
    },
  ];

  // ===== RENDER =====
  const panelHeightClass = compact ? "h-[360px]" : "h-[88vh]";

  return (
    <>
      {/* Bottone flottante quando è chiuso */}
      {!open && (
        <div className="fixed bottom-6 right-6 z-40">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Apri assistente AI"
            className="flex items-center gap-2 rounded-full bg-gradient-to-r from-cyan-400 to-sky-500 px-4 py-2 shadow-[0_0_28px_rgba(56,189,248,0.85)] text-[14px] font-semibold text-slate-950 hover:brightness-110 transition-all"
          >
            <span className="h-7 w-7 rounded-full bg-slate-950/90 flex items-center justify-center text-[16px]">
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
            className="fixed right-6 bottom-6 z-50 flex justify-end"
            initial={{ opacity: 0, scale: 0.96, x: 20, y: 20 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, x: 20, y: 20 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
          >
            <div
              className={`w-[580px] max-w-[96vw] ${panelHeightClass} rounded-3xl border border-cyan-400/55 bg-gradient-to-b from-[#050816] via-[#020711] to-[#03030a] shadow-[0_0_42px_rgba(56,189,248,0.55)] text-slate-50 flex flex-col overflow-hidden`}
            >
              {/* Header */}
              <header className="flex items-center justify-between px-5 py-3 border-b border-cyan-400/45 bg-black/70">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-gradient-to-br from-cyan-400 via-sky-400 to-violet-500 flex items-center justify-center shadow-[0_0_22px_rgba(129,140,248,0.9)] text-[18px]">
                    🤖
                  </div>
                  <div className="leading-tight">
                    <div className="text-[15px] font-semibold">
                      Reservio AI Assistant
                    </div>
                    <div className="text-[12px] text-cyan-200/80">
                      Guida viva e analitica al gestionale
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
                          : "border-cyan-300/70 text-cyan-100 hover:bg-cyan-400/10 hover:border-cyan-200"
                      }`}
                    >
                      {btn.icon}
                    </button>
                  ))}
                </div>
              </header>

              {/* Quick Actions (Nuova prenotazione / Calendario / Tavoli / Situazione oggi) */}
              <div className="px-5 pt-2 pb-2 border-b border-cyan-400/30 bg-black/60">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[12px] text-cyan-200/90">
                    Azioni rapide
                  </span>
                  <span className="text-[11px] text-cyan-200/60">
                    Puoi anche dire:{" "}
                    <span className="italic">
                      "Reservio, apri la gestione tavoli"
                    </span>
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 text-[12px]">
                  {QUICK_ACTIONS.map((act) => (
                    <button
                      key={act.label}
                      onClick={() => handleQuickAction(act)}
                      title={act.hint}
                      className="px-3 py-1.5 rounded-full bg-slate-950/80 border border-cyan-400/70 hover:bg-cyan-500/10 hover:shadow-[0_0_12px_rgba(56,189,248,0.7)] transition-all"
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Messages Container */}
              <div className="flex-1 flex flex-col px-5 py-3 min-h-0">
                <div
                  ref={scrollRef}
                  className="flex-1 space-y-3 overflow-y-auto pr-1 text-[15px] leading-relaxed custom-scroll"
                  role="log"
                  aria-live="polite"
                  aria-label="Messaggi della chat"
                >
                  {messages.map((msg) => {
  let safeContent: string;

  // Se l’AI risponde con un oggetto complesso
  if (typeof msg.content === "object" && msg.content !== null) {
    const anyContent: any = msg.content;

    // Se esiste campo markdown → usalo
    if (typeof anyContent.markdown === "string") {
      safeContent = anyContent.markdown;
    } else {
      // fallback JSON leggibile
      safeContent =
        "📊 Risposta strutturata:\n\n" +
        JSON.stringify(anyContent, null, 2);
    }
  } else {
    // normale stringa
    safeContent = msg.content;
  }

  return (
    <MessageBubble
      key={msg.id}
      role={msg.role}
      isSystem={msg.kind !== "normal"}
    >
      {safeContent}
    </MessageBubble>
  );
})}

                  {loading && (
                    <div className="flex justify-start">
                      <div className="inline-flex items-center gap-2 rounded-2xl bg-slate-950/80 border border-cyan-400/60 px-3 py-2 text-[14px] text-cyan-100">
                        <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
                        <span>Sto ragionando sulla richiesta…</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Input Bar */}
              <footer className="px-5 pb-3 pt-2 border-t border-cyan-400/40 bg-black/80">
                {/* Comandi rapidi testuali */}
                <div className="mb-2 flex flex-wrap gap-2 text-[11px] text-cyan-200/80">
                  {QUICK_COMMANDS.map((cmd) => (
                    <button
                      key={cmd.cmd}
                      onClick={() => handleQuickCommandClick(cmd)}
                      className="px-2 py-1 rounded-full border border-cyan-300/40 bg-slate-950/70 hover:bg-cyan-500/10 transition-all"
                    >
                      {cmd.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-end gap-2.5">
                  {/* Mic state indicator (solo icona, il vero toggle è in header) */}
                  <div
                    className={`h-9 w-9 rounded-full border flex items-center justify-center text-[15px] ${
                      hasSpeechInput
                        ? autoListen
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-100 shadow-[0_0_10px_rgba(16,185,129,0.7)]"
                          : "border-cyan-400/80 text-cyan-100"
                        : "border-slate-700 text-slate-500"
                    }`}
                    title={
                      hasSpeechInput
                        ? autoListen
                          ? 'Ascolto continuo attivo: dì "Reservio…"'
                          : "Attiva il microfono dall'icona in alto per l'ascolto continuo"
                        : "Il browser non supporta la dettatura vocale"
                    }
                  >
                    🎙️
                  </div>

                  {/* Textarea Input */}
                  <div className="flex-1">
                    <textarea
                      ref={inputRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder='Scrivi o dì un comando, es: "Reservio, elencami i prenotati di oggi…"'
                      rows={4}
                      className="w-full rounded-2xl bg-slate-950/80 border border-cyan-400/70 px-3 py-2.5 text-[14px] text-cyan-50 placeholder:text-cyan-200/55 outline-none focus:border-cyan-200 focus:ring-1 focus:ring-cyan-300/80 resize-none"
                      aria-label="Input messaggio chat"
                    />
                  </div>

                  {/* Send Button */}
                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={loading || !input.trim()}
                    className="h-10 px-4 rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-400 text-[14px] font-semibold text-slate-950 shadow-[0_0_22px_rgba(56,189,248,0.8)] disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed hover:brightness-110 transition-all mb-0.5"
                    aria-label="Invia messaggio"
                  >
                    Invia
                  </button>
                </div>

                <div className="mt-1.5 text-[11px] text-cyan-200/80">
                  Suggerimento: prova a dire{" "}
                  <span className="font-semibold">
                    “Reservio, riepilogo delle prenotazioni di oggi”
                  </span>{" "}
                  oppure{" "}
                  <span className="font-semibold">
                    “Reservio, come sono messo in sala alle 21?”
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
          background: linear-gradient(
            to bottom,
            rgba(56, 189, 248, 0.95),
            rgba(129, 140, 248, 0.9)
          );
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

function MessageBubble({
  role,
  isSystem = false,
  children,
}: MessageBubbleProps) {
  const isUser = role === "user";
  const baseClasses =
    "max-w-[84%] whitespace-pre-wrap px-4 py-2.5 rounded-2xl";

  const userClasses =
    "bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow-[0_0_20px_rgba(56,189,248,0.65)]";

  const assistantClasses = isSystem
    ? "bg-slate-950/85 border border-violet-400/60 text-violet-50 opacity-90"
    : "bg-slate-950/85 border border-cyan-400/55 text-cyan-50";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`${baseClasses} ${isUser ? userClasses : assistantClasses}`}
      >
        {children}
      </div>
    </div>
  );
}
