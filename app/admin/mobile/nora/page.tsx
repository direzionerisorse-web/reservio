"use client";

import Link from "next/link";
import NoraAvatar from "@/components/assistant-widget/NoraAvatar";
import { useActiveRestaurantDisplayName } from "../_components/useActiveRestaurantDisplayName";

const quickReplies = [
  "Sì, conferma tutte",
  "Mostra dettagli",
  "Situazione HACCP",
];

function BackIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M22 16.9v2.4a2 2 0 0 1-2.2 2 19 19 0 0 1-8.3-3 18.5 18.5 0 0 1-5.8-5.8 19 19 0 0 1-3-8.3A2 2 0 0 1 4.7 2h2.4a2 2 0 0 1 2 1.7l.4 2.5a2 2 0 0 1-.5 1.7L7.8 9.1a15 15 0 0 0 7.1 7.1l1.2-1.2a2 2 0 0 1 1.7-.5l2.5.4a2 2 0 0 1 1.7 2Z" />
    </svg>
  );
}

function DotsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
      <circle cx="12" cy="5" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="12" cy="19" r="1.8" />
    </svg>
  );
}

function SmileIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.9">
      <circle cx="12" cy="12" r="9" />
      <path d="M8 10h.01M16 10h.01M8.5 14.5c1 1.3 2.2 2 3.5 2s2.5-.7 3.5-2" />
    </svg>
  );
}

function PaperclipIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.9">
      <path d="m21.4 11.6-8.9 8.9a6 6 0 0 1-8.5-8.5l9.5-9.5a4 4 0 0 1 5.7 5.7L9.8 17.6a2 2 0 0 1-2.8-2.8l8.7-8.7" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m22 2-7 20-4-9-9-4 20-7Z" />
      <path d="M22 2 11 13" />
    </svg>
  );
}

export default function AdminMobileNoraPage() {
  const restaurantDisplayName = useActiveRestaurantDisplayName();

  return (
    <main className="mx-auto flex h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-[2rem] bg-[#F7F3EA] text-[#172026] shadow-2xl shadow-black/25">
      <header className="shrink-0 bg-[#155E63] text-white">
        <div className="flex items-center gap-3 px-3 py-3">
          <Link
            href="/admin/mobile"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/95 active:bg-white/10"
            aria-label="Torna ai moduli mobile"
          >
            <BackIcon />
          </Link>

          <NoraAvatar className="h-11 w-11 shrink-0 rounded-full bg-white/20 ring-1 ring-white/30" priority />

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-semibold leading-tight">Nora</h1>
            <p className="truncate text-xs text-white/80">
              online · {restaurantDisplayName}
            </p>
          </div>

          <div className="flex items-center gap-5 text-white/90">
            <PhoneIcon />
            <DotsIcon />
          </div>
        </div>
      </header>

      <section className="flex-1 overflow-y-auto bg-[#F7F3EA] px-3 py-3">
        <div className="mb-3 flex justify-center">
          <span className="rounded-lg bg-white/90 px-3 py-1 text-xs font-medium uppercase text-[#6B7A80] shadow-sm">
            Oggi
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex justify-start">
            <div className="max-w-[78%] rounded-lg rounded-tl-sm bg-white px-3 py-2 text-[0.95rem] leading-6 text-[#172026] shadow-sm">
              Ciao! Sono Nora, pronta per il servizio. Sto lavorando su{" "}
              <strong>{restaurantDisplayName}</strong>. Cosa ti serve?
              <div className="mt-1 text-left text-[0.68rem] text-[#6B7A80]">
                18:32
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <div className="max-w-[78%] rounded-lg rounded-tr-sm bg-[#E2FBF4] px-3 py-2 text-[0.95rem] leading-6 text-[#172026] shadow-sm">
              Com’è messa la sala stasera?
              <div className="mt-1 text-right text-[0.68rem] text-[#6B7A80]">
                18:33 ✓✓
              </div>
            </div>
          </div>

          <div className="flex justify-start">
            <div className="max-w-[82%] rounded-lg rounded-tl-sm bg-white px-3 py-2 text-[0.95rem] leading-6 text-[#172026] shadow-sm">
              Hai <strong>24 coperti confermati</strong> su 60 disponibili. 3 prenotazioni in attesa di conferma per le 20:30. Vuoi che le gestisca?
              <div className="mt-1 text-left text-[0.68rem] text-[#6B7A80]">
                18:33
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {quickReplies.map((reply) => (
              <button
                key={reply}
                type="button"
                className="rounded-full border border-[#155E63] bg-white px-3 py-2 text-sm font-semibold text-[#155E63] shadow-sm active:bg-[#E2FBF4]"
              >
                {reply}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="shrink-0 bg-[#F8FAFC] px-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="flex h-11 w-9 shrink-0 items-center justify-center text-[#6B7A80]"
            aria-label="Emoji"
          >
            <SmileIcon />
          </button>

          <div className="flex min-h-11 flex-1 items-center rounded-full bg-white px-4 text-[0.95rem] text-[#6B7A80] shadow-sm">
            Scrivi a Nora…
          </div>

          <button
            type="button"
            className="flex h-11 w-9 shrink-0 items-center justify-center text-[#6B7A80]"
            aria-label="Allega"
          >
            <PaperclipIcon />
          </button>

          <button
            type="button"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2DD4BF] text-[#172026] shadow-sm"
            aria-label="Invia"
          >
            <SendIcon />
          </button>
        </div>
      </section>
    </main>
  );
}