"use client";

import Navigation from "@/components/Navigation";
import { useRestaurantStore } from "@/lib/store";
import { t } from "@/lib/locales";
import { useMemo, useState } from "react";

interface Event {
  id: string;
  name: string;
  description: string;
  date: string;
  time: string;
  maxGuests: number;
  currentGuests: number;
  price: number;
  image?: string;
  status: "upcoming" | "ongoing" | "completed" | "cancelled";
}

export default function EventsPage() {
  const { language, user } = useRestaurantStore();
  const [selectedEvent, setSelectedEvent] = useState<string | null>(null);

  // Eventi di esempio - in produzione verrebbero da Supabase
  const events = useMemo<Event[]>(
    () => [
      {
        id: "1",
        name: language === "it" ? "Cena Degustazione" : "Tasting Dinner",
        description:
          language === "it"
            ? "Menu degustazione di 5 portate con abbinamento vini"
            : "5-course tasting menu with wine pairing",
        date: "2025-12-15",
        time: "20:00",
        maxGuests: 40,
        currentGuests: 28,
        price: 85.0,
        status: "upcoming",
      },
      {
        id: "2",
        name: language === "it" ? "Brunch Domenicale" : "Sunday Brunch",
        description:
          language === "it"
            ? "Brunch completo con bevande incluse"
            : "Full brunch with drinks included",
        date: "2025-12-21",
        time: "11:30",
        maxGuests: 60,
        currentGuests: 45,
        price: 35.0,
        status: "upcoming",
      },
      {
        id: "3",
        name: language === "it" ? "Cena di Capodanno" : "New Year's Eve Dinner",
        description:
          language === "it"
            ? "Cena spettacolare per festeggiare l'arrivo del nuovo anno"
            : "Spectacular dinner to celebrate the new year",
        date: "2025-12-31",
        time: "20:30",
        maxGuests: 80,
        currentGuests: 72,
        price: 150.0,
        status: "upcoming",
      },
      {
        id: "4",
        name: language === "it" ? "Cooking Class" : "Cooking Class",
        description:
          language === "it"
            ? "Lezione di cucina italiana con chef professionista"
            : "Italian cooking lesson with professional chef",
        date: "2025-12-10",
        time: "18:00",
        maxGuests: 20,
        currentGuests: 16,
        price: 75.0,
        status: "upcoming",
      },
    ],
    [language],
  );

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
