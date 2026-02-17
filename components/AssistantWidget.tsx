"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import type { KeyboardEventHandler } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { useRestaurantStore } from "@/lib/store";

// ============================================
// TYPES
// ============================================

type SpeechRecognitionEvent = any;
type SpeechRecognition = any;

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
  restaurantId: string;
  context: {
    pathname: string;
    messageCount?: number;
    mode?: "proactive" | "standard";
  };
};

type AssistantAction =
  | { type: "navigate"; target: string }
  | { type: "open_new_reservation" }
  | { type: "open_tables" }
  | { type: "open_calendar" }
  | {
      type: "inject_notification";
      level: "success" | "error" | "info" | "warning";
      message: string;
    }
  | { type: "none" };

type AssistantApiResponse = {
  ok: boolean;
  answer: string;
  action?: AssistantAction;
  navigateTo?: string | null;
  meta?: {
    usedLLM?: boolean;
    usedRAG?: boolean;
    parsedIntent?: string;
    confidence?: number;
    latencyMs?: number;
  };
  error?: string;
};

type QuickAction = {
  label: string;
  to: string;
  hint: string;
};

type QuickCommand = {
  label: string;
  cmd: string;
  preMessage: string;
};

type FeedbackRating = -1 | 0 | 1;

const WAKE_WORD = "wepax";

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[2]) : null;
}

function setCookie(name: string, value: string, days = 30) {
  if (typeof document === "undefined") return;
  const v = encodeURIComponent(value);
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${name}=${v}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
}

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  kind: "welcome",
  content: [
    "Ciao, sono l'assistente AI di WePax.",
    "",
    "Posso aiutarti con prenotazioni, tavoli, lista d'attesa e analisi operative.",
    "",
    "Esempi:",
    "• 'oggi' per vedere le prenotazioni del giorno",
    "• 'WePax, riepilogo di oggi' per un riepilogo intelligente",
    "• usa i pulsanti in alto per azioni rapide",
  ].join("\n"),
  timestamp: 0,
};

const HELP_MESSAGE: ChatMessage = {
  id: "help",
  role: "assistant",
  kind: "help",
  content: [
    "Ecco alcuni esempi di cosa puoi chiedermi:",
    "",
    '📅  "oggi" oppure "WePax, elencami i prenotati di oggi"',
    "📍  riepilogo per area e fascia oraria",
    '🪑  "tavoli liberi" oppure "WePax, fammi vedere i tavoli liberi"',
    '⏳  "attesa" per la lista d\'attesa',
    '📊  "come sono messo questa sera?" per KPI della serata',
  ].join("\n"),
  timestamp: 0,
};

const QUICK_ACTIONS: QuickAction[] = [
  {
    label: "➕ Nuova prenotazione",
    to: "/admin/reservations/manage",
    hint: "Apri il form",
  },
  {
    label: "📅 Calendario",
    to: "/admin/calendar",
    hint: "Vai al calendario prenotazioni",
  },
  {
    label: "🪑 Gestione tavoli",
    to: "/admin/tables/advanced-page",
    hint: "Apri la piantina tavoli",
  },
  { label: "📡 Sala", to: "/admin/realtime", hint: "Apri il monitor di sala" },
  {
    label: "📊 Analisi",
    to: "/admin/analytics",
    hint: "Vai alla dashboard Analisi",
  },
];

const QUICK_COMMANDS: QuickCommand[] = [
  {
    label: "📅 oggi",
    cmd: "riepilogo prenotazioni di oggi",
    preMessage: "📅 Ti preparo il riepilogo delle prenotazioni di oggi…",
  },
  {
    label: "🪑 tavoli",
    cmd: "vai a tavoli",
    preMessage: "🪑 Apro la gestione tavoli…",
  },
  {
    label: "⏳ attesa",
    cmd: "vai a lista d'attesa",
    preMessage: "⏳ Apro la lista d'attesa…",
  },
  {
    label: "📡 sala",
    cmd: "vai a realtime",
    preMessage: "📡 Apro il monitor di sala…",
  },
];

const generateId = () =>
  `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

export default function AssistantWidget() {
  const pathname = usePathname();
  const router = useRouter();

  // ✅ restaurantId: store + cookie fallback
  const restaurantIdFromStore = useRestaurantStore((s: any) => {
    return (s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null) as string | null;
  });

  const restaurantId = useMemo(() => {
    return (
      restaurantIdFromStore ||
      getCookie("active-restaurant-id") ||
      getCookie("restaurant_id") ||
      null
    );
  }, [restaurantIdFromStore]);

  // ✅ PATCH: persisto il tenant in cookie + localStorage con tutte le chiavi compat
  useEffect(() => {
    const rid = (restaurantId || "").toString().trim();
    if (!rid) return;

    // cookie compat
    setCookie("active-restaurant-id", rid);
    setCookie("restaurant_id", rid);
    setCookie("restaurantId", rid);
    setCookie("tenantId", rid);

    // localStorage compat
    try {
      localStorage.setItem("wepax_restaurant_id", rid);
      localStorage.setItem("restaurantId", rid);
      localStorage.setItem("tenantId", rid);
      localStorage.setItem("restaurant_id", rid);
      localStorage.setItem("active-restaurant-id", rid);
    } catch {
      // ignore
    }
  }, [restaurantId]);

  const isAdminRoute = useMemo(() => {
    if (!pathname) return false;
    return (
      pathname.startsWith("/admin") ||
      pathname === "/admin-dashboard" ||
      pathname.startsWith("/admin-dashboard")
    );
  }, [pathname]);

  // UI state
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { ...WELCOME_MESSAGE, timestamp: Date.now() },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSpeechInput, setHasSpeechInput] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [autoListen, setAutoListen] = useState(false);

  // ✅ Feedback per-messaggio (solo assistant normal)
  const [feedbackByMsgId, setFeedbackByMsgId] = useState<
    Record<string, FeedbackRating>
  >({});

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // =========================
  // NAVIGATION (reliable)
  // =========================
  const navigate = useCallback(
    (to: string, replace?: boolean) => {
      const target = (to || "").trim();
      if (!target) return;

      if (replace) router.replace(target);
      else router.push(target);

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("reservio:navigate", {
            detail: { to: target, replace: !!replace },
          }),
        );
        window.dispatchEvent(
          new CustomEvent("wepax:navigate", {
            detail: { to: target, replace: !!replace },
          }),
        );
      }
    },
    [router],
  );

  const navigationRules = useMemo(
    () =>
      [
        {
          keys: ["vai a prenotazioni", "prenotazioni", "gestione prenotazioni"],
          to: "/admin/prenotazioni",
        },
        {
          keys: [
            "nuova prenotazione",
            "apri nuova prenotazione",
            "crea prenotazione",
          ],
          to: "/admin/reservations/manage",
        },
        { keys: ["vai al calendario", "calendario"], to: "/admin/calendar" },
        {
          keys: ["vai a tavoli", "gestione tavoli", "tavoli", "tavolo"],
          to: "/admin/tables/advanced-page",
        },
        { keys: ["vai a clienti", "clienti"], to: "/admin/customers" },
        {
          keys: [
            "vai a realtime",
            "real time",
            "realtime",
            "situazione in tempo reale",
            "situazione sala",
          ],
          to: "/admin/realtime",
        },
        {
          keys: ["analisi", "analytics", "statistiche"],
          to: "/admin/analytics",
        },
        {
          keys: ["lista d'attesa", "attesa", "waiting list"],
          to: "/admin/prenotazioni",
        },
        { keys: ["dashboard", "vai a dashboard"], to: "/admin-dashboard" },
      ] as const,
    [],
  );

  // =========================
  // VOICE
  // =========================
  const speakIfEnabled = useCallback(
    (text: string) => {
      if (!voiceEnabled || typeof window === "undefined") return;
      const synth = window.speechSynthesis;
      if (!synth) return;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "it-IT";
      u.rate = 1;
      u.pitch = 1;
      synth.speak(u);
    },
    [voiceEnabled],
  );

  const stopVoice = useCallback(() => {
    if (typeof window === "undefined") return;
    const synth = window.speechSynthesis;
    if (synth) synth.cancel();
  }, []);

  const logInteraction = useCallback(
    async (userMsg: string, aiResponse: string) => {
      if (!restaurantId) return;
      try {
        const log: InteractionLog = {
          userMessage: userMsg,
          aiResponse,
          timestamp: Date.now(),
          userFeedback: null,
          restaurantId,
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
    },
    [restaurantId, pathname, messages.length],
  );

  // =========================
  // FEEDBACK (thumbs)
  // =========================
  const sendFeedback = useCallback(
    async (opts: {
      contextKey: string;
      rating: FeedbackRating;
      message?: string;
      meta?: Record<string, any>;
    }) => {
      if (!restaurantId) return;

      try {
        await fetch("/api/ai/feedback", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-tenant-id": String(restaurantId),
            "x-restaurant-id": String(restaurantId),
          },
          body: JSON.stringify({
            channel: "assistant",
            context_key: opts.contextKey,
            rating: opts.rating,
            message: opts.message || "",
            meta: opts.meta || {},
          }),
        });
      } catch (err) {
        console.warn("feedback failed", err);
      }
    },
    [restaurantId],
  );

  const handleFeedback = useCallback(
    async (msg: ChatMessage, rating: FeedbackRating) => {
      setFeedbackByMsgId((prev) => {
        const cur = prev[msg.id] ?? 0;
        const next: FeedbackRating = cur === rating ? 0 : rating;
        return { ...prev, [msg.id]: next };
      });

      const current = feedbackByMsgId[msg.id] ?? 0;
      const finalRating: FeedbackRating = current === rating ? 0 : rating;

      const meta = {
        pathname: pathname || "",
        ts: Date.now(),
        restaurantId,
        msgId: msg.id,
        kind: msg.kind || "normal",
        answer_preview: String(msg.content || "").slice(0, 800),
      };

      await sendFeedback({
        contextKey: msg.id,
        rating: finalRating,
        message: "",
        meta,
      });
    },
    [feedbackByMsgId, pathname, restaurantId, sendFeedback],
  );

  // =========================
  // SEND MESSAGE
  // =========================
  const sendMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || loading) return;

      const lower = trimmed.toLowerCase();
      for (const rule of navigationRules) {
        if (rule.keys.some((k) => lower.includes(k))) {
          navigate(rule.to);

          const aiMsg: ChatMessage = {
            id: generateId(),
            role: "assistant",
            kind: "normal",
            content: "👌 Perfetto. Ti porto lì adesso.",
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

      if (!restaurantId) {
        const warn =
          "Per usare l'assistente devo avere un ristorante selezionato. Seleziona un ristorante e riprova.";
        setMessages((prev) => [
          ...prev,
          {
            id: generateId(),
            role: "user",
            kind: "normal",
            content: trimmed,
            timestamp: Date.now(),
          },
          {
            id: generateId(),
            role: "assistant",
            kind: "normal",
            content: warn,
            timestamp: Date.now(),
          },
        ]);
        speakIfEnabled(warn);
        setInput("");
        return;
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
      setError(null);

      const aiMsgId = generateId();
      const aiPlaceholder: ChatMessage = {
        id: aiMsgId,
        role: "assistant",
        kind: "normal",
        content: "",
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, aiPlaceholder]);

      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      try {
        const rid = String(restaurantId);

        const res = await fetch("/api/assistant_v7", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-restaurant-id": rid,
            "x-tenant-id": rid,
          },
          body: JSON.stringify({
            message: trimmed,
            restaurantId: rid,
            tenantId: rid,
            options: {
              autoCreateReservations: true,
              autoSendWhatsApp: true,
              includeOperationalContext: true,
              restaurantId: rid,
              tenantId: rid,
            },
          }),
          signal: abortController.signal,
        });

        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          throw new Error(`HTTP ${res.status}${txt ? ` — ${txt}` : ""}`);
        }

        const data: AssistantApiResponse = await res.json();
        if (!data?.ok) {
          const errMsg = data?.error || "Risposta non valida dal server AI.";
          setError(errMsg);
          throw new Error(errMsg);
        }

        const aiContent =
          data?.answer?.trim() ||
          "Risposta non disponibile. Riprova tra pochi secondi.";

        setMessages((prev) => {
          const idx = prev.findIndex((m) => m.id === aiMsgId);
          if (idx === -1) return prev;
          const updated = [...prev];
          updated[idx] = { ...updated[idx], content: aiContent };
          return updated;
        });

        speakIfEnabled(aiContent);
        await logInteraction(trimmed, aiContent);

        if (data?.navigateTo) navigate(data.navigateTo);
        if (data?.action) {
          const action = data.action;
          if (action.type === "navigate" && (action as any).target)
            navigate((action as any).target);
          if (action.type === "open_new_reservation")
            navigate("/admin/reservations/manage");
          if (action.type === "open_tables")
            navigate("/admin/tables/advanced-page");
          if (action.type === "open_calendar") navigate("/admin/calendar");
          if (
            action.type === "inject_notification" &&
            typeof window !== "undefined"
          ) {
            window.dispatchEvent(
              new CustomEvent("reservio:notify", {
                detail: {
                  level: (action as any).level,
                  message: (action as any).message,
                },
              }),
            );
          }
        }
      } catch (err: any) {
        if (err?.name === "AbortError") return;

        const errorMsg = "Impossibile aggiornare ora. Riprova tra poco.";
        setError(errorMsg);

        setMessages((prev) => {
          const idx = prev.findIndex((m) => m.id === aiMsgId);
          if (idx === -1) return prev;
          const updated = [...prev];
          updated[idx] = { ...updated[idx], content: errorMsg };
          return updated;
        });

        await logInteraction(trimmed, errorMsg);
      } finally {
        setLoading(false);
        abortControllerRef.current = null;
        if (inputRef.current) inputRef.current.focus();
      }
    },
    [
      loading,
      restaurantId,
      navigationRules,
      navigate,
      speakIfEnabled,
      logInteraction,
    ],
  );

  // =========================
  // EFFECTS
  // =========================
  useEffect(() => {
    if (!isAdminRoute) return;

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
    recognition.continuous = true;

    recognition.onend = () => {
      if (autoListen) {
        try {
          recognition.start();
        } catch {
          //
        }
      }
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.onend = null;
      recognition.onresult = null;
      recognition.stop?.();
    };
  }, [autoListen, isAdminRoute]);

  useEffect(() => {
    if (!scrollRef.current) return;
    const el = scrollRef.current;
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
  }, [messages, open, compact]);

  // =========================
  // UI HANDLERS
  // =========================
  const toggleVoice = () => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (!next) stopVoice();
      return next;
    });
  };

  const processVoiceTranscript = useCallback(
    (transcriptRaw: string) => {
      const transcript = transcriptRaw.trim();
      if (!transcript) return;
      const lower = transcript.toLowerCase();
      const hasWake = lower.includes(WAKE_WORD);

      if (!hasWake) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        return;
      }

      const commandText = transcript
        .replace(new RegExp(WAKE_WORD, "ig"), "")
        .trim();

      if (!commandText) {
        setMessages((prev) => [
          ...prev,
          {
            id: generateId(),
            role: "assistant",
            kind: "normal",
            content:
              '👂 Ti ascolto. Esempio: "WePax, vai a tavoli" oppure "WePax, riepilogo di oggi".',
            timestamp: Date.now(),
          },
        ]);
        return;
      }

      void sendMessage(commandText);
    },
    [sendMessage],
  );

  const toggleListen = () => {
    if (!hasSpeechInput || !recognitionRef.current) return;
    const recognition = recognitionRef.current;

    if (autoListen) {
      setAutoListen(false);
      recognition.onresult = null;
      recognition.stop();
      return;
    }

    setAutoListen(true);

    recognition.onresult = (e: SpeechRecognitionEvent) => {
      const transcript = e.results[0]?.[0]?.transcript as string;
      if (transcript) processVoiceTranscript(transcript);
      if (inputRef.current) inputRef.current.focus();
    };

    try {
      recognition.start();
    } catch (err) {
      console.error("Speech recognition error", err);
      setAutoListen(false);
    }
  };

  const handleSend = async () => {
    if (!input.trim()) return;
    await sendMessage(input);
  };

  const handleKeyDown: KeyboardEventHandler<HTMLTextAreaElement> = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleClear = () => {
    stopVoice();
    setMessages([{ ...WELCOME_MESSAGE, timestamp: Date.now() }]);
    setError(null);
    setFeedbackByMsgId({});
  };

  const showHelp = () => {
    const hasHelp = messages.some((m) => m.kind === "help");
    if (!hasHelp)
      setMessages((prev) => [
        ...prev,
        { ...HELP_MESSAGE, timestamp: Date.now() },
      ]);
  };

  const handleQuickAction = (action: QuickAction) => {
    navigate(action.to);
    const msg: ChatMessage = {
      id: generateId(),
      role: "assistant",
      kind: "normal",
      content: `Apro ${action.label}…`,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, msg]);
    speakIfEnabled(msg.content);
  };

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

  const headerButtons = [
    { icon: "?", title: "Mostra esempi", onClick: showHelp, active: false },
    {
      icon: "🔊",
      title: voiceEnabled ? "Disattiva voce" : "Attiva voce",
      onClick: toggleVoice,
      active: voiceEnabled,
    },
    {
      icon: autoListen ? "🎙️" : "🎤",
      title: autoListen
        ? 'Disattiva ascolto continuo "WePax…"'
        : 'Attiva ascolto continuo (wake-word "WePax")',
      onClick: toggleListen,
      active: autoListen,
    },
    {
      icon: compact ? "▢" : "▣",
      title: compact ? "Espandi" : "Compatta",
      onClick: () => setCompact((prev) => !prev),
      active: false,
    },
    { icon: "🧹", title: "Pulisci chat", onClick: handleClear, active: false },
    {
      icon: "✕",
      title: "Chiudi",
      onClick: () => {
        stopVoice();
        setAutoListen(false);
        setOpen(false);
      },
      active: false,
    },
  ];

  const panelHeightClass = compact ? "h-[360px]" : "h-[88vh]";

  if (!isAdminRoute) return null;

  return (
    <>
      {!open && (
        <div className="fixed bottom-6 right-6 z-[9999]">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Apri assistente AI"
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-semibold transition-all shadow-[0_0_18px_rgba(56,189,248,0.28)]
              ${restaurantId ? "bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 hover:brightness-110" : "bg-gray-400 text-gray-800 opacity-80"}
            `}
            title={
              restaurantId
                ? "Apri assistente"
                : "Seleziona un ristorante per attivare l'assistente"
            }
          >
            <span className="h-7 w-7 rounded-full bg-slate-950/90 flex items-center justify-center text-[16px]">
              🤖
            </span>
            <span>Assistente</span>
          </button>
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed right-6 bottom-6 z-[9999] flex justify-end"
            initial={{ opacity: 0, scale: 0.96, x: 20, y: 20 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, x: 20, y: 20 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
          >
            <div
              className={`w-[580px] max-w-[96vw] ${panelHeightClass} rounded-3xl border border-cyan-400/45 bg-gradient-to-b from-[#050816] via-[#020711] to-[#03030a] shadow-[0_0_34px_rgba(56,189,248,0.32)] text-slate-50 flex flex-col overflow-hidden`}
            >
              <header className="flex items-center justify-between px-5 py-3 border-b border-cyan-400/35 bg-black/70">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-gradient-to-br from-cyan-400 via-sky-400 to-violet-500 flex items-center justify-center shadow-[0_0_16px_rgba(129,140,248,0.45)] text-[18px]">
                    🤖
                  </div>
                  <div className="leading-tight">
                    <div className="text-[15px] font-semibold">
                      WePax AI Assistant
                    </div>
                    <div className="text-[12px] text-cyan-200/80">
                      {restaurantId
                        ? "Operativo e pronto"
                        : "Seleziona un ristorante per iniziare"}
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
                          ? "border-emerald-400 bg-emerald-500/12 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.4)]"
                          : "border-cyan-300/60 text-cyan-100 hover:bg-cyan-400/8 hover:border-cyan-200"
                      }`}
                    >
                      {btn.icon}
                    </button>
                  ))}
                </div>
              </header>

              <div className="px-5 pt-2 pb-2 border-b border-cyan-400/25 bg-black/60">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[12px] text-cyan-200/90">
                    Azioni rapide
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 text-[12px]">
                  {QUICK_ACTIONS.map((act) => (
                    <button
                      key={act.label}
                      onClick={() => handleQuickAction(act)}
                      title={act.hint}
                      className="px-3 py-1.5 rounded-full bg-slate-950/80 border border-cyan-400/55 hover:bg-cyan-500/8 hover:shadow-[0_0_10px_rgba(56,189,248,0.35)] transition-all"
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="px-5 py-2 bg-red-950/35 border-b border-red-700/45 text-red-200 text-[13px]">
                  {error}
                </div>
              )}

              <div className="flex-1 flex flex-col px-5 py-3 min-h-0">
                <div
                  ref={scrollRef}
                  className="flex-1 space-y-3 overflow-y-auto pr-1 text-[15px] leading-relaxed custom-scroll"
                  role="log"
                  aria-live="polite"
                  aria-label="Messaggi della chat"
                >
                  {messages.map((msg) => {
                    const isAssistantNormal =
                      msg.role === "assistant" &&
                      msg.kind === "normal" &&
                      !!msg.content?.trim();
                    const canFeedback =
                      isAssistantNormal &&
                      msg.id !== "welcome" &&
                      msg.id !== "help";
                    const fbVal: FeedbackRating = feedbackByMsgId[msg.id] ?? 0;

                    return (
                      <MessageBubble
                        key={msg.id}
                        role={msg.role}
                        isSystem={msg.kind !== "normal"}
                        showFeedback={canFeedback}
                        feedbackValue={fbVal}
                        onFeedback={(rating) =>
                          void handleFeedback(msg, rating)
                        }
                      >
                        {msg.content}
                      </MessageBubble>
                    );
                  })}

                  {loading && (
                    <div className="flex justify-start">
                      <div className="inline-flex items-center gap-2 rounded-2xl bg-slate-950/80 border border-cyan-400/55 px-3 py-2 text-[14px] text-cyan-100">
                        <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
                        <span>Sto ragionando…</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <footer className="px-5 pb-3 pt-2 border-t border-cyan-400/30 bg-black/80">
                <div className="mb-2 flex flex-wrap gap-2 text-[11px] text-cyan-200/80">
                  {QUICK_COMMANDS.map((cmd) => (
                    <button
                      key={cmd.cmd}
                      onClick={() => handleQuickCommandClick(cmd)}
                      className="px-2 py-1 rounded-full border border-cyan-300/35 bg-slate-950/70 hover:bg-cyan-500/8 transition-all"
                    >
                      {cmd.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-end gap-2.5">
                  <div
                    className={`h-9 w-9 rounded-full border flex items-center justify-center text-[15px] ${
                      hasSpeechInput
                        ? autoListen
                          ? "border-emerald-400 bg-emerald-500/18 text-emerald-100 shadow-[0_0_10px_rgba(16,185,129,0.35)]"
                          : "border-cyan-400/70 text-cyan-100"
                        : "border-slate-700 text-slate-500"
                    }`}
                    title={
                      hasSpeechInput
                        ? autoListen
                          ? 'Ascolto continuo attivo: dì "WePax…"'
                          : "Attiva il microfono dall'icona in alto"
                        : "Browser non supporta dettatura"
                    }
                  >
                    🎙️
                  </div>

                  <div className="flex-1">
                    <textarea
                      ref={inputRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder='Scrivi o dì: "WePax, vai a tavoli"'
                      rows={4}
                      className="w-full rounded-2xl bg-slate-950/80 border border-cyan-400/60 px-3 py-2.5 text-[14px] text-cyan-50 placeholder:text-cyan-200/55 outline-none focus:border-cyan-200 focus:ring-1 focus:ring-cyan-300/60 resize-none"
                      aria-label="Input chat"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={loading || !input.trim()}
                    className="h-10 px-4 rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-400 text-[14px] font-semibold text-slate-950 shadow-[0_0_16px_rgba(56,189,248,0.35)] disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed hover:brightness-110 transition-all mb-0.5"
                    aria-label="Invia"
                  >
                    Invia
                  </button>
                </div>

                <div className="mt-1.5 text-[11px] text-cyan-200/80">
                  Tip: prova{" "}
                  <span className="font-semibold">"vai a tavoli"</span> oppure{" "}
                  <span className="font-semibold">"vai a realtime"</span>.
                </div>
              </footer>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <style jsx global>{`
        .custom-scroll::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scroll::-webkit-scrollbar-thumb {
          background: linear-gradient(
            to bottom,
            rgba(56, 189, 248, 0.78),
            rgba(129, 140, 248, 0.7)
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

interface MessageBubbleProps {
  role: "user" | "assistant";
  isSystem?: boolean;
  children: any;
  showFeedback?: boolean;
  feedbackValue?: FeedbackRating;
  onFeedback?: (rating: FeedbackRating) => void;
}

function MessageBubble({
  role,
  isSystem = false,
  children,
  showFeedback = false,
  feedbackValue = 0,
  onFeedback,
}: MessageBubbleProps) {
  const isUser = role === "user";
  const baseClasses = "max-w-[84%] whitespace-pre-wrap px-4 py-2.5 rounded-2xl";
  const userClasses =
    "bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow-[0_0_14px_rgba(56,189,248,0.28)]";
  const assistantClasses = isSystem
    ? "bg-slate-950/85 border border-violet-400/55 text-violet-50 opacity-90"
    : "bg-slate-950/85 border border-cyan-400/50 text-cyan-50";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`${baseClasses} ${isUser ? userClasses : assistantClasses}`}
      >
        <div>{children}</div>

        {showFeedback && !isUser && (
          <div className="mt-2 flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => onFeedback?.(1)}
              title="Utile"
              className={`h-7 w-7 rounded-full border text-[12px] transition-all ${
                feedbackValue === 1
                  ? "border-emerald-400 bg-emerald-500/12 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.35)]"
                  : "border-cyan-300/35 text-cyan-100 hover:bg-cyan-400/8"
              }`}
            >
              👍
            </button>
            <button
              type="button"
              onClick={() => onFeedback?.(-1)}
              title="Non utile"
              className={`h-7 w-7 rounded-full border text-[12px] transition-all ${
                feedbackValue === -1
                  ? "border-rose-400 bg-rose-500/12 text-rose-200 shadow-[0_0_10px_rgba(244,63,94,0.32)]"
                  : "border-cyan-300/35 text-cyan-100 hover:bg-cyan-400/8"
              }`}
            >
              👎
            </button>
            {feedbackValue !== 0 && (
              <button
                type="button"
                onClick={() => onFeedback?.(0)}
                title="Annulla"
                className="h-7 px-2 rounded-full border border-cyan-300/28 text-[11px] text-cyan-100 hover:bg-cyan-400/8 transition-all"
              >
                Annulla
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
