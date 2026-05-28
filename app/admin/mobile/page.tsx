"use client";

import type { ReactNode } from "react";
import Link from "next/link";

import NoraAvatar from "@/components/assistant-widget/NoraAvatar";
import { useActiveRestaurantDisplayName } from "./_components/useActiveRestaurantDisplayName";

type MobileModule = {
  title: string;
  description: string;
  href: string;
  icon: ReactNode;
  avatarClassName: string;
  badge?: string;
};

const brandLogoUrl = "/brand/wepax-director-ai-new-logo.png";

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="m21 21-4.3-4.3" />
      <circle cx="11" cy="11" r="7" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
    >
      <path d="M4 8a3 3 0 0 1 3-3h1.2L10 3h4l1.8 2H17a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8Z" />
      <circle cx="12" cy="13" r="4" />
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

function ChevronIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
    >
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <path d="M8 3v4M16 3v4M4 10h16" />
    </svg>
  );
}

function TablesIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
    >
      <path d="M4 10h16" />
      <path d="M7 10V7a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3" />
      <path d="M7 10v8M17 10v8M10 18h4" />
    </svg>
  );
}

function PulseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
    >
      <path d="M3 12h4l2.2-4.5 3.4 9 2.2-5H21" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
    >
      <path d="M22 16.9v2.4a2 2 0 0 1-2.2 2 19 19 0 0 1-8.3-3 18.5 18.5 0 0 1-5.8-5.8 19 19 0 0 1-3-8.3A2 2 0 0 1 4.7 2h2.4a2 2 0 0 1 2 1.7l.4 2.5a2 2 0 0 1-.5 1.7L7.8 9.1a15 15 0 0 0 7.1 7.1l1.2-1.2a2 2 0 0 1 1.7-.5l2.5.4a2 2 0 0 1 1.7 2Z" />
    </svg>
  );
}

function PartyIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
    >
      <path d="m4 20 5.5-15 9.5 9.5L4 20Z" />
      <path d="M13 7c1.5-1.7 3.2-2.3 5-1.7M16 10c1.6-.4 3 .1 4 1.4M10 4c.5-1.4 1.6-2.1 3.2-2" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
    >
      <path d="M12 3 19 6v5c0 4.8-3.2 8.5-7 10-3.8-1.5-7-5.2-7-10V6l7-3Z" />
      <path d="m9.5 12.3 1.7 1.7 3.8-4" />
    </svg>
  );
}

const modules: MobileModule[] = [
  {
    title: "Prenotazioni",
    description: "Consulta e gestisci le prenotazioni",
    href: "/admin/prenotazioni",
    icon: <CalendarIcon />,
    avatarClassName: "bg-sky-100 text-sky-700",
    badge: "Oggi",
  },
  {
    title: "Tavoli",
    description: "Planimetria e mappa sala",
    href: "/admin/tables/advanced-page",
    icon: <TablesIcon />,
    avatarClassName: "bg-emerald-100 text-emerald-700",
  },
  {
    title: "Sala live",
    description: "Situazione del servizio in corso",
    href: "/admin/cockpit-live",
    icon: <PulseIcon />,
    avatarClassName: "bg-violet-100 text-violet-700",
    badge: "Live",
  },
  {
    title: "Richiami",
    description: "Telefonate e prossime azioni",
    href: "/admin/customers",
    icon: <PhoneIcon />,
    avatarClassName: "bg-amber-100 text-amber-700",
  },
  {
    title: "Eventi",
    description: "Richieste, feste e preventivi",
    href: "/admin/events/inquiries",
    icon: <PartyIcon />,
    avatarClassName: "bg-rose-100 text-rose-700",
  },
  {
    title: "HACCP",
    description: "Controlli e temperature",
    href: "/admin/haccp",
    icon: <ShieldIcon />,
    avatarClassName: "bg-lime-100 text-lime-700",
  },
];

export default function AdminMobilePage() {
  const restaurantDisplayName = useActiveRestaurantDisplayName();

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-[2rem] bg-white text-[#172026] shadow-2xl shadow-black/25">
      <header className="shrink-0 bg-[#155E63] px-4 pb-3 pt-4 text-white">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 p-1 shadow-sm">
              <div
                className="h-full w-full rounded-xl"
                style={{
                  backgroundImage: `url(${brandLogoUrl})`,
                  backgroundRepeat: "no-repeat",
                  backgroundPosition: "50% 48%",
                  backgroundSize: "255%",
                  boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.14)",
                }}
              />
            </div>

            <div className="min-w-0">
              <div className="truncate text-[1.35rem] font-extrabold tracking-[0.16em] text-white/95">
                WEPAX
              </div>
              <p className="mt-0.5 truncate text-xs font-medium text-white/80">
                {restaurantDisplayName} · ristorante attivo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-5 text-white/90">
            <CameraIcon />
            <DotsIcon />
          </div>
        </div>
      </header>

      <section className="shrink-0 bg-[#F7F3EA] px-3 py-3">
        <div className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-[#6B7A80] shadow-sm">
          <SearchIcon />
          <div className="text-sm">Cerca in WePAX...</div>
        </div>
      </section>

      <section className="flex-1 overflow-y-auto bg-white">
        <Link
          href="/admin/mobile/nora"
          className="flex items-center gap-3 border-b border-[#EEF0F2] bg-[#E2FBF4] px-4 py-3 active:bg-[#D6F6ED]"
        >
          <NoraAvatar className="h-14 w-14 shrink-0 rounded-full bg-[#155E63] ring-2 ring-white/80" />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-lg font-semibold text-[#172026]">
                Nora
              </h2>
              <span className="rounded-full bg-[#155E63] px-2 py-0.5 text-[0.68rem] font-bold text-white">
                online
              </span>
            </div>
            <p className="mt-0.5 truncate text-sm font-medium text-[#155E63]">
              {restaurantDisplayName} · assistente operativo
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="text-xs text-[#6B7A80]">18:44</span>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2DD4BF] px-1.5 text-xs font-bold text-[#172026]">
              3
            </span>
          </div>
        </Link>

        <div className="bg-white px-4 pb-1 pt-4 text-xs font-bold uppercase tracking-[0.18em] text-[#6B7A80]">
          Moduli
        </div>

        <div className="divide-y divide-[#EEF0F2]">
          {modules.map((module) => (
            <Link
              key={module.title}
              href={module.href}
              className="flex items-center gap-3 bg-white px-4 py-3.5 active:bg-[#F7F8FA]"
            >
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${module.avatarClassName}`}
              >
                {module.icon}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="truncate text-lg font-medium text-[#172026]">
                    {module.title}
                  </h3>
                  {module.badge ? (
                    <span className="rounded-full bg-[#F0F2F5] px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-[#6B7A80]">
                      {module.badge}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 truncate text-sm text-[#6B7A80]">
                  {module.description}
                </p>
              </div>

              <div className="text-[#C3CCD1]">
                <ChevronIcon />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}