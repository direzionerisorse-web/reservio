// app/events/page.tsx
"use client";

import Link from "next/link";
import Navigation from "@/components/Navigation";
import { useRestaurantStore } from "@/lib/store";
import { t } from "@/lib/locales";

export default function EventsPage() {
  const { language, user } = useRestaurantStore();

  return (
    <>
      <Navigation />

      <main className="min-h-screen bg-slate-50 py-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
            <div className="max-w-2xl">
              <div className="inline-flex rounded-full bg-teal-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-teal-700">
                {t(language, "nav.events")}
              </div>

              <h1 className="mt-5 text-3xl font-black tracking-tight text-slate-950 md:text-4xl">
                {language === "it" ? "Eventi del locale" : "Restaurant events"}
              </h1>

              <p className="mt-3 text-base leading-7 text-slate-600">
                {language === "it"
                  ? "Gli eventi pubblici non sono ancora stati pubblicati online. Quando saranno disponibili, li troverai qui con data, orario, posti e modalità di richiesta."
                  : "Public events have not been published online yet. When available, you will find dates, times, seats and request details here."}
              </p>
            </div>

            <div className="mt-8 grid gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-sm font-black text-slate-950">
                  {language === "it" ? "Data chiara" : "Clear date"}
                </div>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  {language === "it"
                    ? "Ogni evento mostrerà giorno e orario."
                    : "Each event will show day and time."}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-sm font-black text-slate-950">
                  {language === "it" ? "Posti disponibili" : "Available seats"}
                </div>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  {language === "it"
                    ? "Vedrai se c'è ancora spazio prima di chiedere."
                    : "You will see availability before asking."}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-sm font-black text-slate-950">
                  {language === "it" ? "Richiesta semplice" : "Simple request"}
                </div>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  {language === "it"
                    ? "La richiesta partirà solo quando il locale avrà aperto le date."
                    : "Requests will open once the restaurant publishes dates."}
                </p>
              </div>
            </div>

            {user ? (
              <div className="mt-8 rounded-xl border border-teal-100 bg-teal-50 p-4 text-sm leading-6 text-teal-900">
                {language === "it"
                  ? "Se lavori nel locale, gestisci eventi e preventivi dall'area admin."
                  : "If you work at the restaurant, manage events and quotes from the admin area."}
                <div className="mt-3">
                  <Link
                    href="/admin/events"
                    className="inline-flex rounded-lg bg-teal-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-teal-800"
                  >
                    {language === "it" ? "Apri area eventi" : "Open events area"}
                  </Link>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </main>
    </>
  );
}
