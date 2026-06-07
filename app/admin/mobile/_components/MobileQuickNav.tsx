"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  Bot,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Home,
  Menu,
  PartyPopper,
  Phone,
  ShieldCheck,
  Utensils,
  Users,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type MobileNavItem = {
  label: string;
  href: string;
  short: string;
  description: string;
  icon: LucideIcon;
};

const mobileNavItems: MobileNavItem[] = [
  {
    label: "Nora",
    href: "/admin/mobile/nora",
    short: "N",
    description: "Assistente operativo da telefono",
    icon: Bot,
  },
  {
    label: "Giornata",
    href: "/admin/mobile/day",
    short: "Gi",
    description: "Prenotazioni e feste per data",
    icon: CalendarDays,
  },
  {
    label: "Oggi",
    href: "/admin/mobile/today",
    short: "Og",
    description: "Prenotazioni, arrivi e conferme",
    icon: CalendarDays,
  },
  {
    label: "Tavoli",
    href: "/admin/mobile/tables",
    short: "Ta",
    description: "Sala rapida e segnali tavolo",
    icon: Utensils,
  },
  {
    label: "Sala",
    href: "/admin/mobile/live",
    short: "Sa",
    description: "Priorita vive del servizio",
    icon: Activity,
  },
  {
    label: "Eventi",
    href: "/admin/mobile/events",
    short: "Ev",
    description: "Richieste e preventivi",
    icon: PartyPopper,
  },
  {
    label: "Clienti",
    href: "/admin/mobile/customers",
    short: "Cl",
    description: "Rubrica e note essenziali",
    icon: Users,
  },
  {
    label: "HACCP",
    href: "/admin/mobile/haccp",
    short: "H",
    description: "Controlli del giorno",
    icon: ShieldCheck,
  },
  {
    label: "Servizio",
    href: "/admin/mobile/service",
    short: "Se",
    description: "Apertura, chiusura e consegne",
    icon: ClipboardList,
  },
  {
    label: "Richiami",
    href: "/admin/mobile/phone-calls",
    short: "Ri",
    description: "Telefonate e prossime azioni",
    icon: Phone,
  },
];

function isActive(pathname: string, href: string) {
  if (href === "/admin/mobile/nora") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MobileQuickNav({ tone = "light" }: { tone?: "light" | "dark" }) {
  const pathname = usePathname() || "";
  const [drawerOpen, setDrawerOpen] = useState(false);
  const dark = tone === "dark";
  const hubActive = pathname === "/admin/mobile";

  useEffect(() => {
    if (!drawerOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [drawerOpen]);

  return (
    <>
      <nav
        aria-label="Navigazione mobile WePAX"
        className={
          dark
            ? "border-b border-white/10 bg-[#071012] px-3 py-2"
            : "border-b border-[#E7ECE9] bg-white px-3 py-2"
        }
      >
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={drawerOpen}
            className={[
              "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-2xl px-3 text-sm font-black",
              dark
                ? "bg-white/[0.08] text-white active:bg-white/[0.14]"
                : "bg-[#172026] text-white active:bg-[#2A3632]",
            ].join(" ")}
          >
            <Menu className="h-4 w-4" />
            Menu
          </button>

          <Link
            href="/admin/mobile"
            aria-current={hubActive ? "page" : undefined}
            className={[
              "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-2xl px-3 text-sm font-black",
              hubActive
                ? "bg-[#155E63] text-white"
                : dark
                  ? "bg-white/[0.08] text-white/78 active:bg-white/[0.14]"
                  : "bg-[#F3F6F5] text-[#52615B] active:bg-[#E8EFEC]",
            ].join(" ")}
          >
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-current/10 text-[0.68rem]">
              W
            </span>
            Hub
          </Link>

          {mobileNavItems.slice(0, 6).map((item) => {
            const active = isActive(pathname, item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-2xl px-3 text-sm font-black",
                  active
                    ? "bg-[#155E63] text-white"
                    : dark
                      ? "bg-white/[0.08] text-white/78 active:bg-white/[0.14]"
                      : "bg-[#F3F6F5] text-[#52615B] active:bg-[#E8EFEC]",
                ].join(" ")}
              >
                <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-current/10 text-[0.68rem]">
                  {item.short}
                </span>
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      {drawerOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu mobile WePAX"
          className="fixed inset-0 z-[90] bg-black/45"
        >
          <div className="absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-[2rem] bg-white px-4 pb-5 pt-4 shadow-2xl">
            <div className="mx-auto h-1.5 w-12 rounded-full bg-[#DDE5E1]" />
            <div className="mt-5 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-black uppercase tracking-[0.16em] text-[#155E63]">
                  WePAX Mobile
                </p>
                <h2 className="mt-1 text-2xl font-black text-[#172026]">
                  Dove vuoi andare?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F0F2F5] text-[#52615B]"
                aria-label="Chiudi menu mobile"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid gap-2">
              <Link
                href="/admin/mobile"
                onClick={() => setDrawerOpen(false)}
                aria-current={hubActive ? "page" : undefined}
                className={[
                  "flex min-h-16 items-center gap-3 rounded-3xl border px-4 py-3",
                  hubActive
                    ? "border-[#155E63] bg-[#E9F7F2]"
                    : "border-[#DDE5E1] bg-white active:bg-[#F6F8F7]",
                ].join(" ")}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#172026] text-white">
                  <Home className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-black text-[#172026]">
                    Hub
                  </span>
                  <span className="block truncate text-sm font-semibold text-[#66736E]">
                    Ingresso rapido da telefono
                  </span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-[#A7B2AE]" />
              </Link>

              {mobileNavItems.map((item) => {
                const active = isActive(pathname, item.href);
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={[
                      "flex min-h-16 items-center gap-3 rounded-3xl border px-4 py-3",
                      active
                        ? "border-[#155E63] bg-[#E9F7F2]"
                        : "border-[#DDE5E1] bg-white active:bg-[#F6F8F7]",
                    ].join(" ")}
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E9F7F2] text-[#155E63]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-black text-[#172026]">
                        {item.label}
                      </span>
                      <span className="block truncate text-sm font-semibold text-[#66736E]">
                        {item.description}
                      </span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-[#A7B2AE]" />
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
