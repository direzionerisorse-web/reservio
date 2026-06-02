"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

import NoraAvatar from "@/components/assistant-widget/NoraAvatar";
import { MobileQuickNav } from "./_components/MobileQuickNav";
import { useActiveRestaurantDisplayName } from "./_components/useActiveRestaurantDisplayName";

type MobileModule = {
  title: string;
  description: string;
  href: string;
  icon: ReactNode;
  avatarClassName: string;
  badge?: string;
};

const brandWordmarkUrl = "/brand/wepax-wordmark-mobile-silver.png";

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

function ServiceIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
    >
      <path d="M4 6h16M4 12h16M4 18h10" />
      <path d="m16 17 2 2 3-4" />
    </svg>
  );
}

function CustomersIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
    >
      <path d="M16 19a4 4 0 0 0-8 0" />
      <circle cx="12" cy="8" r="3" />
      <path d="M19 17a3 3 0 0 0-2.2-2.9M5 17a3 3 0 0 1 2.2-2.9" />
    </svg>
  );
}

const modules: MobileModule[] = [
  {
    title: "Prenotazioni",
    description: "Oggi, conferme e tavoli da telefono",
    href: "/admin/mobile/today",
    icon: <CalendarIcon />,
    avatarClassName: "bg-sky-100 text-sky-700",
    badge: "Oggi",
  },
  {
    title: "Tavoli",
    description: "Sala rapida, liberi e da controllare",
    href: "/admin/mobile/tables",
    icon: <TablesIcon />,
    avatarClassName: "bg-emerald-100 text-emerald-700",
  },
  {
    title: "Sala live",
    description: "Priorità e anomalie del servizio",
    href: "/admin/mobile/live",
    icon: <PulseIcon />,
    avatarClassName: "bg-violet-100 text-violet-700",
    badge: "Live",
  },
  {
    title: "Richiami",
    description: "Chiamate, note e prossime azioni",
    href: "/admin/mobile/phone-calls",
    icon: <PhoneIcon />,
    avatarClassName: "bg-amber-100 text-amber-700",
  },
  {
    title: "Eventi",
    description: "Richieste, feste e preventivi",
    href: "/admin/mobile/events",
    icon: <PartyIcon />,
    avatarClassName: "bg-rose-100 text-rose-700",
  },
  {
    title: "Clienti",
    description: "Rubrica, note e storico essenziale",
    href: "/admin/mobile/customers",
    icon: <CustomersIcon />,
    avatarClassName: "bg-indigo-100 text-indigo-700",
  },
  {
    title: "HACCP",
    description: "Controlli e temperature",
    href: "/admin/mobile/haccp",
    icon: <ShieldIcon />,
    avatarClassName: "bg-lime-100 text-lime-700",
  },
  {
    title: "Servizio",
    description: "Apertura, chiusura e consegne",
    href: "/admin/mobile/service",
    icon: <ServiceIcon />,
    avatarClassName: "bg-cyan-100 text-cyan-700",
    badge: "Turno",
  },
];

export default function AdminMobilePage() {
  const restaurantDisplayName = useActiveRestaurantDisplayName();

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-[2rem] bg-white text-[#172026] shadow-2xl shadow-black/25">
      <header className="shrink-0 bg-[#070A0C] px-5 pb-5 pt-5 text-white">
        <div className="flex min-w-0 items-center justify-between gap-4">
          <div className="min-w-0">
            <Image
  src={brandWordmarkUrl}
  alt="WePAX"
  width={205}
  height={36}
  priority
  className="h-9 w-auto max-w-[205px] object-contain"
  draggable={false}
/>
            <p className="mt-3 truncate text-[0.95rem] font-semibold tracking-[0.02em] text-white/72">
              {restaurantDisplayName} · ristorante attivo
            </p>
          </div>

          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] text-[0.68rem] font-bold tracking-[0.18em] text-[#2DD4BF] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04),0_12px_30px_rgba(0,0,0,0.28)]">
            AI
          </div>
        </div>
      </header>

      <section className="shrink-0 bg-[#F7F3EA] px-3 py-3">
        <div className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-[#6B7A80] shadow-sm">
          <SearchIcon />
          <div className="text-sm">Cerca in WePAX...</div>
        </div>
      </section>

      <MobileQuickNav />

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
