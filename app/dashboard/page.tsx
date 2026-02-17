"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Send, Mic, Copy, AlertCircle } from "lucide-react";

interface Reservation {
  id: string;
  name: string;
  date: string;
  time: string;
  pax: number;
  status: "confirmed" | "pending" | "cancelled";
  area?: string;
  table_number?: number;
  phone?: string;
}

interface TableOccupancy {
  id: string;
  table_number: number;
  capacity: number;
  status: string;
  guests_count?: number;
  area_id: string;
}

interface Alert {
  id: string;
  type: "warning" | "critical" | "info";
  title: string;
  message: string;
}

interface ChatMessage {
  id: string;
  type: "user" | "bot";
  content: string;
  alerts?: Alert[];
  timestamp: Date;
}

type LanguageKey =
  | "welcome"
  | "noBooking"
  | "confirmed"
  | "pending"
  | "chatPlaceholder"
  | "send"
  | "tables"
  | "available"
  | "occupied"
  | "blocked";

const translations: Record<string, Record<LanguageKey, string>> = {
  it: {
    welcome: "Benvenuto in Reservio",
    noBooking: "Nessuna prenotazione per oggi",
    confirmed: "Confermata",
    pending: "In sospeso",
    chatPlaceholder: 'Scrivi un comando... (es: "prenota Mario")',
    send: "Invia",
    tables: "Stato Tavoli",
    available: "Disponibili",
    occupied: "Occupati",
    blocked: "Bloccati",
  },
  en: {
    welcome: "Welcome to Reservio",
    noBooking: "No bookings for today",
    confirmed: "Confirmed",
    pending: "Pending",
    chatPlaceholder: 'Write a command... (e.g. "book Mario")',
    send: "Send",
    tables: "Table Status",
    available: "Available",
    occupied: "Occupied",
    blocked: "Blocked",
  },
};

export default function DashboardPage() {
  const [language, setLanguage] = useState<"it" | "en">("it");
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [tables, setTables] = useState<TableOccupancy[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const t = translations[language];

  // ============================================================
  //  LOAD + REALTIME (stable callbacks for ESLint)
  // ============================================================

  const loadReservations = useCallback(async () => {
    try {
      const today = new Date().toISOString().split("T")[0];
      const { data, error } = await supabase
        .from("reservations")
        .select("*")
        .eq("date", today)
        .order("time");

      if (error) throw error;
      setReservations(data || []);
    } catch (error) {
      console.error("Load reservations error:", error);
    }
  }, []);

  const loadTables = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("table_occupancy")
        .select("*")
        .order("table_number");

      if (error) throw error;
      setTables(data || []);
    } catch (error) {
      console.error("Load tables error:", error);
    }
  }, []);

  const setupRealtimeListeners = useCallback(() => {
    // Ascolta cambiamenti su reservations
    const reservationChannel = supabase
      .channel("reservations-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reservations" },
        () => {
          console.log("Reservations updated");
          void loadReservations();
        },
      )
      .subscribe();

    // Ascolta cambiamenti su table_occupancy
    const tableChannel = supabase
      .channel("tables-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "table_occupancy" },
        () => {
          console.log("Tables updated");
          void loadTables();
        },
      )
      .subscribe();

    return () => {
      reservationChannel.unsubscribe();
      tableChannel.unsubscribe();
    };
  }, [loadReservations, loadTables]);

  useEffect(() => {
    void loadReservations();
    void loadTables();

    const cleanup = setupRealtimeListeners();
    return () => {
      cleanup?.();
    };
  }, [loadReservations, loadTables, setupRealtimeListeners]);

  // ============================================================
  //  CHAT FUNCTIONS
  // ============================================================

  async function handleSendMessage() {
    if (!chatInput.trim()) return;

    const userMessage = chatInput;
    setChatInput("");
    setIsLoading(true);

    try {
      // Aggiungi messaggio utente
      const userMsg: ChatMessage = {
        id: `user_${Date.now()}`,
        type: "user",
        content: userMessage,
        timestamp: new Date(),
      };
      setChatMessages((prev) => [...prev, userMsg]);

      // Chiama il bot API
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMessage,
          conversationState: { activeFlow: null },
        }),
      });

      if (!response.ok) throw new Error("API error");

      const data = await response.json();

      // Aggiungi risposta bot
      const botMsg: ChatMessage = {
        id: `bot_${Date.now()}`,
        type: "bot",
        content: data.message,
        alerts: data.alerts,
        timestamp: new Date(),
      };
      setChatMessages((prev) => [...prev, botMsg]);

      // Refresh dati se il bot ha modificato qualcosa
      if (data.shouldRefreshTables) {
        await loadReservations();
        await loadTables();
      }
    } catch (error) {
      console.error("Chat error:", error);
      const errorMsg: ChatMessage = {
        id: `bot_${Date.now()}`,
        type: "bot",
        content: "❌ Errore nella comunicazione con il bot",
        timestamp: new Date(),
      };
      setChatMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  }

  // ============================================================
  //  SPEECH-TO-TEXT
  // ============================================================

  function handleSpeechStart() {
    if (!("webkitSpeechRecognition" in window)) {
      alert("Speech Recognition non supportato");
      return;
    }

    const recognition = new (window as any).webkitSpeechRecognition();
    recognition.language = language === "it" ? "it-IT" : "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => setIsSpeaking(true);
    recognition.onend = () => setIsSpeaking(false);
    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        .map((result: any) => result[0].transcript)
        .join("");
      setChatInput(transcript);
    };
    recognition.onerror = (event: any) => {
      console.error("Speech error:", event.error);
      setIsSpeaking(false);
    };

    recognition.start();
  }

  // ============================================================
  //  RENDER TABLE STATUS SUMMARY
  // ============================================================

  const tableStats = {
    total: tables.length,
    available: tables.filter((t) => t.status === "available").length,
    occupied: tables.filter((t) => t.status === "occupied").length,
    blocked: tables.filter((t) => t.status === "blocked").length,
  };

  return (
    <div className="flex h-screen bg-slate-900 text-white">
      {/* ============================================================
          LEFT PANEL: RESERVATIONS & TABLES
          ============================================================ */}
      <div className="flex-1 border-r border-slate-700 overflow-y-auto">
        <div className="p-6 max-w-4xl">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-4xl font-bold mb-2">{t.welcome}</h1>
            <div className="flex gap-2">
              <button
                onClick={() => setLanguage("it")}
                className={`px-3 py-1 rounded ${language === "it" ? "bg-teal-600" : "bg-slate-700"}`}
              >
                🇮🇹 IT
              </button>
              <button
                onClick={() => setLanguage("en")}
                className={`px-3 py-1 rounded ${language === "en" ? "bg-teal-600" : "bg-slate-700"}`}
              >
                🇬🇧 EN
              </button>
            </div>
          </div>

          {/* Table Status Summary */}
          <div className="grid grid-cols-4 gap-4 mb-8">
            <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
              <div className="text-sm text-slate-400">Totale</div>
              <div className="text-3xl font-bold">{tableStats.total}</div>
            </div>
            <div className="bg-slate-800 p-4 rounded-lg border border-emerald-700/30">
              <div className="text-sm text-emerald-400">✅ {t.available}</div>
              <div className="text-3xl font-bold text-emerald-400">
                {tableStats.available}
              </div>
            </div>
            <div className="bg-slate-800 p-4 rounded-lg border border-blue-700/30">
              <div className="text-sm text-blue-400">🟢 {t.occupied}</div>
              <div className="text-3xl font-bold text-blue-400">
                {tableStats.occupied}
              </div>
            </div>
            <div className="bg-slate-800 p-4 rounded-lg border border-red-700/30">
              <div className="text-sm text-red-400">🔴 {t.blocked}</div>
              <div className="text-3xl font-bold text-red-400">
                {tableStats.blocked}
              </div>
            </div>
          </div>

          {/* Reservations */}
          <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 mb-8">
            <h2 className="text-xl font-semibold mb-4">📋 Prenotazioni Oggi</h2>
            {reservations.length === 0 ? (
              <p className="text-slate-400">{t.noBooking}</p>
            ) : (
              <div className="space-y-3">
                {reservations.map((res) => (
                  <div
                    key={res.id}
                    className="bg-slate-700 p-3 rounded border border-slate-600 hover:border-teal-500 transition"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="font-semibold">{res.name}</div>
                        <div className="text-sm text-slate-400">
                          {res.date} • {res.time}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold">{res.pax} 👥</div>
                        <div
                          className={`text-xs px-2 py-1 rounded ${
                            res.status === "confirmed"
                              ? "bg-emerald-900/40 text-emerald-300"
                              : "bg-yellow-900/40 text-yellow-300"
                          }`}
                        >
                          {res.status === "confirmed" ? t.confirmed : t.pending}
                        </div>
                      </div>
                    </div>
                    {res.table_number && (
                      <div className="text-xs text-slate-300">
                        🪑 Tavolo {res.table_number}{" "}
                        {res.area && `• ${res.area}`}
                      </div>
                    )}
                    {res.phone && (
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(res.phone || "");
                        }}
                        className="text-xs text-slate-400 hover:text-teal-400 flex items-center gap-1 mt-1"
                      >
                        <Copy size={12} /> {res.phone}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tables List */}
          <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
            <h2 className="text-xl font-semibold mb-4">🪑 {t.tables}</h2>
            <div className="grid grid-cols-3 gap-2">
              {tables.map((table) => (
                <div
                  key={table.id}
                  className={`p-3 rounded border text-center transition ${
                    table.status === "available"
                      ? "bg-emerald-900/20 border-emerald-600 text-emerald-300"
                      : table.status === "occupied"
                        ? "bg-blue-900/20 border-blue-600 text-blue-300"
                        : "bg-red-900/20 border-red-600 text-red-300"
                  }`}
                >
                  <div className="font-bold">#{table.table_number}</div>
                  <div className="text-xs text-slate-400">
                    {table.capacity} posti
                  </div>
                  {table.status === "occupied" && table.guests_count && (
                    <div className="text-xs mt-1">👥 {table.guests_count}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================
          RIGHT PANEL: CHAT BOT
          ============================================================ */}
      <div className="w-96 bg-slate-800 border-l border-slate-700 flex flex-col">
        {/* Chat Header */}
        <div className="bg-slate-900 p-4 border-b border-slate-700">
          <div className="font-semibold">🤖 Reservio Bot</div>
          <div className="text-xs text-slate-400">Assistente IA Ristorante</div>
        </div>

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {chatMessages.length === 0 ? (
            <div className="text-slate-500 text-sm text-center py-8">
              <div className="mb-2">👋 Ciao! Sono Reservio</div>
              <div className="text-xs text-slate-600">
                Puoi chiedermi di gestire prenotazioni, tavoli e ricevere
                informazioni
              </div>
            </div>
          ) : (
            chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.type === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-xs px-3 py-2 rounded-lg text-sm ${
                    msg.type === "user"
                      ? "bg-teal-600 text-white rounded-tr-none"
                      : "bg-slate-700 text-slate-100 rounded-tl-none"
                  }`}
                >
                  {msg.content}
                  {msg.alerts && msg.alerts.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-slate-500 space-y-1">
                      {msg.alerts.map((alert) => (
                        <div
                          key={alert.id}
                          className={`text-xs flex items-start gap-1 ${
                            alert.type === "critical"
                              ? "text-red-300"
                              : "text-yellow-300"
                          }`}
                        >
                          <AlertCircle
                            size={12}
                            className="flex-shrink-0 mt-0.5"
                          />
                          <span>{alert.title}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Chat Input */}
        <div className="border-t border-slate-700 p-4 space-y-2 bg-slate-900">
          <div className="flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder={t.chatPlaceholder}
              disabled={isLoading}
              className="flex-1 bg-slate-700 border border-slate-600 rounded px-3 py-2 text-sm focus:outline-none focus:border-teal-500 disabled:opacity-50"
            />
            <button
              onClick={handleSendMessage}
              disabled={isLoading || !chatInput.trim()}
              className="bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded px-3 py-2 transition"
            >
              <Send size={18} />
            </button>
            <button
              onClick={handleSpeechStart}
              disabled={isLoading || isSpeaking}
              className={`rounded px-3 py-2 transition ${
                isSpeaking ? "bg-red-600" : "bg-slate-700 hover:bg-slate-600"
              }`}
            >
              <Mic size={18} />
            </button>
          </div>
          <div className="text-xs text-slate-500">
            {isSpeaking && "🎤 Ascoltando..."}
          </div>
        </div>
      </div>
    </div>
  );
}
