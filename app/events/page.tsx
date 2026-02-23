// app/events/page.tsx
"use client";

import Navigation from "@/components/Navigation";
import { useRestaurantStore } from "@/lib/store";
import { t } from "@/lib/locales";
import { useMemo, useState } from "react";

interface Event {
  id: string;
  name: string;
  description: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  maxGuests: number;
  currentGuests: number;
  price: number;
  image?: string;
  status: "upcoming" | "ongoing" | "completed" | "cancelled";
}

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toISODate(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function addDays(base: Date, days: number) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function minutesOfHHMM(hhmm: string) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((hhmm || "").trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  return hh * 60 + mm;
}

/**
 * Calcolo semplice:
 * - upcoming: start > now
 * - ongoing: start <= now < start+dur
 * - completed: now >= start+dur
 */
function computeStatus(dateISO: string, timeHHMM: string, durationMinutes = 180): Event["status"] {
  const mins = minutesOfHHMM(timeHHMM);
  if (mins == null) return "upcoming";

  const [y, mo, da] = dateISO.split("-").map((x) => Number(x));
  if (!y || !mo || !da) return "upcoming";

  const start = new Date(y, mo - 1, da, Math.floor(mins / 60), mins % 60, 0, 0);
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  const now = new Date();

  if (now < start) return "upcoming";
  if (now >= start && now < end) return "ongoing";
  return "completed";
}

export default function EventsPage() {
  const { language, user } = useRestaurantStore();
  const [selectedEvent, setSelectedEvent] = useState<string | null>(null);

  // Eventi di esempio - in produzione verranno da Supabase.
  // Patch: rendiamo le date future rispetto a oggi, così la pagina resta “viva”.
  const events = useMemo<Event[]>(() => {
    const today = new Date();
    const e1Date = toISODate(addDays(today, 10));
    const e2Date = toISODate(addDays(today, 17));
    const e3Date = toISODate(addDays(today, 30));
    const e4Date = toISODate(addDays(today, 5));

    const list: Array<Omit<Event, "status"> & { durationMinutes?: number }> = [
      {
        id: "1",
        name: language === "it" ? "Cena Degustazione" : "Tasting Dinner",
        description:
          language === "it"
            ? "Menu degustazione di 5 portate con abbinamento vini"
            : "5-course tasting menu with wine pairing",
        date: e1Date,
        time: "20:00",
        maxGuests: 40,
        currentGuests: 28,
        price: 85.0,
        durationMinutes: 180,
      },
      {
        id: "2",
        name: language === "it" ? "Brunch Domenicale" : "Sunday Brunch",
        description:
          language === "it"
            ? "Brunch completo con bevande incluse"
            : "Full brunch with drinks included",
        date: e2Date,
        time: "11:30",
        maxGuests: 60,
        currentGuests: 45,
        price: 35.0,
        durationMinutes: 150,
      },
      {
        id: "3",
        name: language === "it" ? "Cena Speciale" : "Special Dinner",
        description:
          language === "it"
            ? "Cena speciale con menù dedicato e intrattenimento"
            : "Special dinner with dedicated menu and entertainment",
        date: e3Date,
        time: "20:30",
        maxGuests: 80,
        currentGuests: 72,
        price: 150.0,
        durationMinutes: 210,
      },
      {
        id: "4",
        name: language === "it" ? "Cooking Class" : "Cooking Class",
        description:
          language === "it"
            ? "Lezione di cucina italiana con chef professionista"
            : "Italian cooking lesson with professional chef",
        date: e4Date,
        time: "18:00",
        maxGuests: 20,
        currentGuests: 16,
        price: 75.0,
        durationMinutes: 120,
      },
    ];

    return list.map((e) => ({
      ...e,
      status: computeStatus(e.date, e.time, e.durationMinutes ?? 180),
    }));
  }, [language]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "upcoming":
        return "bg-blue-100 text-blue-800";
      case "ongoing":
        return "bg-green-100 text-green-800";
      case "completed":
        return "bg-gray-100 text-gray-800";
      case "cancelled":
        return "bg-red-100 text-red-800";
      default:
        return "bg-slate-100 text-slate-800";
    }
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, Record<string, string>> = {
      upcoming: { it: "Prossimamente", en: "Upcoming" },
      ongoing: { it: "In corso", en: "Ongoing" },
      completed: { it: "Completato", en: "Completed" },
      cancelled: { it: "Annullato", en: "Cancelled" },
    };
    return labels[status]?.[language] || status;
  };

  const isEventFull = (event: Event) => event.currentGuests >= event.maxGuests;

  const selected = useMemo(() => {
    if (!selectedEvent) return null;
    return events.find((e) => e.id === selectedEvent) ?? null;
  }, [selectedEvent, events]);

  return (
    <>
      <Navigation />

      <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-2">
            {t(language, "nav.events")}
          </h1>
          <p className="text-slate-600 mb-8">
            {language === "it"
              ? "Scopri i nostri eventi speciali e prenota il tuo posto"
              : "Discover our special events and book your spot"}
          </p>

          {/* Selected event banner (uses selectedEvent so TS is happy + UX better) */}
          {selected && (
            <div className="mb-6 rounded-lg border border-teal-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-teal-700">
                    {language === "it" ? "Selezionato" : "Selected"}
                  </div>
                  <div className="text-lg font-bold text-slate-900">
                    {selected.name}
                  </div>
                  <div className="text-sm text-slate-600">
                    {new Date(selected.date).toLocaleDateString(
                      language === "it" ? "it-IT" : "en-US",
                    )}{" "}
                    · {selected.time} · €{selected.price.toFixed(2)}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(null)}
                    className="px-4 py-2 rounded-lg font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                  >
                    {language === "it" ? "Chiudi" : "Close"}
                  </button>

                  <button
                    type="button"
                    disabled={isEventFull(selected) || !user}
                    className={`px-6 py-2 rounded-lg font-semibold transition-colors ${
                      isEventFull(selected) || !user
                        ? "bg-slate-300 text-slate-500 cursor-not-allowed"
                        : "bg-teal-600 hover:bg-teal-700 text-white"
                    }`}
                    onClick={() => {
                      // Placeholder: qui andrà la prenotazione reale (Supabase)
                      // per ora teniamo solo UX + build verde.
                      if (!user) return;
                      if (isEventFull(selected)) return;
                      alert(
                        language === "it"
                          ? `Richiesta inviata: ${selected.name}`
                          : `Request sent: ${selected.name}`,
                      );
                    }}
                  >
                    {!user
                      ? language === "it"
                        ? "Accedi"
                        : "Login"
                      : isEventFull(selected)
                        ? language === "it"
                          ? "Completo"
                          : "Full"
                        : language === "it"
                          ? "Conferma"
                          : "Confirm"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Events Grid */}
          <div className="grid md:grid-cols-2 gap-6">
            {events.map((event) => {
              const isSelected = selectedEvent === event.id;
              return (
                <div
                  key={event.id}
                  className={`bg-white rounded-lg shadow-lg overflow-hidden hover:shadow-xl transition-shadow ${
                    isSelected ? "ring-2 ring-teal-400" : ""
                  }`}
                >
                  {/* Image Placeholder */}
                  <div className="w-full h-48 bg-gradient-to-br from-purple-200 to-pink-200 flex items-center justify-center relative">
                    <span className="text-slate-500 text-sm">
                      {language === "it" ? "Immagine evento" : "Event image"}
                    </span>
                    <div className="absolute top-4 right-4">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                          event.status,
                        )}`}
                      >
                        {getStatusLabel(event.status)}
                      </span>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-6">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">
                      {event.name}
                    </h3>

                    <p className="text-slate-600 text-sm mb-4">
                      {event.description}
                    </p>

                    {/* Date & Time */}
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <p className="text-xs text-slate-500 mb-1">
                          {language === "it" ? "Data" : "Date"}
                        </p>
                        <p className="font-semibold text-slate-900">
                          {new Date(event.date).toLocaleDateString(
                            language === "it" ? "it-IT" : "en-US",
                          )}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 mb-1">
                          {language === "it" ? "Orario" : "Time"}
                        </p>
                        <p className="font-semibold text-slate-900">
                          {event.time}
                        </p>
                      </div>
                    </div>

                    {/* Guests Capacity */}
                    <div className="mb-4">
                      <div className="flex justify-between items-center mb-2">
                        <p className="text-xs text-slate-500">
                          {language === "it"
                            ? "Posti disponibili"
                            : "Available spots"}
                        </p>
                        <p className="text-sm font-semibold text-slate-900">
                          {event.currentGuests}/{event.maxGuests}
                        </p>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full transition-all ${
                            isEventFull(event) ? "bg-red-600" : "bg-teal-600"
                          }`}
                          style={{
                            width: `${(event.currentGuests / event.maxGuests) * 100}%`,
                          }}
                        ></div>
                      </div>
                    </div>

                    {/* Price & Buttons */}
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs text-slate-500">
                          {language === "it"
                            ? "Prezzo a persona"
                            : "Price per person"}
                        </p>
                        <p className="text-2xl font-bold text-teal-600">
                          €{event.price.toFixed(2)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(event.id)}
                          className={`px-4 py-2 rounded-lg font-semibold border transition-colors ${
                            isSelected
                              ? "border-teal-400 bg-teal-50 text-teal-800"
                              : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                          }`}
                        >
                          {language === "it" ? "Dettagli" : "Details"}
                        </button>

                        <button
                          disabled={isEventFull(event) || !user}
                          onClick={() => setSelectedEvent(event.id)}
                          className={`px-6 py-2 rounded-lg font-semibold transition-colors ${
                            isEventFull(event) || !user
                              ? "bg-slate-300 text-slate-500 cursor-not-allowed"
                              : "bg-teal-600 hover:bg-teal-700 text-white"
                          }`}
                        >
                          {!user
                            ? language === "it"
                              ? "Accedi"
                              : "Login"
                            : isEventFull(event)
                              ? language === "it"
                                ? "Completo"
                                : "Full"
                              : language === "it"
                                ? "Prenota"
                                : "Book"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Empty State */}
          {events.length === 0 && (
            <div className="text-center py-12">
              <p className="text-slate-600 text-lg">
                {language === "it"
                  ? "Nessun evento disponibile"
                  : "No events available"}
              </p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}