"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRestaurantStore } from "@/lib/store";
import { supabase } from "@/lib/supabaseClient";
import { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard,
  Settings,
  UtensilsCrossed,
  Calendar,
  CheckCircle2,
  Clock,
  Users,
  TrendingUp,
  Mail,
  Users2,
  LogOut,
  ChevronLeft,
  ChevronRight,
  LucideIcon,
  Sparkles,
  Layers,
  LayoutGrid,
  Zap,
  Mic,
  BookOpen,
  Ticket,
  ClipboardList,
  Package2,
  Rocket,
  MoonStar,
} from "lucide-react";

interface MenuItem {
  label: string;
  href: string;
  icon: LucideIcon;
  prefetch?: boolean;
  category:
    | "dashboard"
    | "reservations"
    | "management"
    | "analytics"
    | "settings";
  badge?: string;
  badgeTone?: "live" | "today";
}

const menuItems: MenuItem[] = [
  {
    label: "Dashboard",
    href: "/admin",
    icon: LayoutDashboard,
    category: "dashboard",
  },
  {
    label: "Inizio servizio",
    href: "/admin/service/start",
    icon: Rocket,
    category: "dashboard",
    prefetch: false,
  },
  {
    label: "Centro di Controllo",
    href: "/admin/cockpit-live",
    icon: LayoutGrid,
    category: "dashboard",
    badge: "LIVE",
    badgeTone: "live",
  },
  {
    label: "Direttore",
    href: "/admin/director",
    icon: ClipboardList,
    category: "dashboard",
  },
  {
    label: "Fine servizio",
    href: "/admin/service/end",
    icon: MoonStar,
    category: "dashboard",
    prefetch: false,
  },
  {
    label: "Calendario",
    href: "/admin/calendar",
    icon: Calendar,
    category: "reservations",
  },
  {
    label: "Oggi",
    href: "/admin/prenotazioni",
    icon: Clock,
    category: "reservations",
    badge: "OGGI",
    badgeTone: "today",
  },
  {
    label: "Nuova prenotazione",
    href: "/admin/reservations/manage",
    icon: Calendar,
    category: "reservations",
  },
  {
    label: "Archivio prenotazioni",
    href: "/admin/reservations",
    icon: Users,
    category: "reservations",
  },
  {
    label: "Check-in & Reception",
    href: "/admin/checkin",
    icon: CheckCircle2,
    category: "reservations",
  },
  {
    label: "Gestione tavoli",
    href: "/admin/tables/advanced-page",
    icon: Zap,
    category: "reservations",
  },
  {
    label: "Eventi, menu & preventivi",
    href: "/admin/events",
    icon: Ticket,
    category: "reservations",
    prefetch: false,
  },
  {
    label: "Crea evento",
    href: "/admin/events/new",
    icon: ClipboardList,
    category: "reservations",
    prefetch: false,
  },
  {
    label: "Menu",
    href: "/admin/menu",
    icon: UtensilsCrossed,
    category: "management",
  },
  {
    label: "Riordini",
    href: "/admin/reorders",
    icon: Package2,
    category: "management",
    prefetch: false,
  },
  {
    label: "Clienti",
    href: "/admin/customers",
    icon: Users,
    category: "management",
  },
  {
    label: "Staff Hub",
    href: "/admin/staff/hub",
    icon: Users2,
    category: "management",
    badge: "AI",
    badgeTone: "today",
  },
  {
    label: "Staff (Persone)",
    href: "/admin/staff",
    icon: Users2,
    category: "management",
  },
  {
    label: "Turni & Presenze",
    href: "/admin/staff/schedule",
    icon: Calendar,
    category: "management",
    prefetch: false,
  },
  {
    label: "Audio AI",
    href: "/admin/ops-audio",
    icon: Mic,
    category: "management",
    badge: "AI",
    badgeTone: "today",
    prefetch: false,
  },
  {
    label: "Analytics",
    href: "/admin/analytics",
    icon: TrendingUp,
    category: "analytics",
  },
  {
    label: "Marketing",
    href: "/admin/marketing",
    icon: Mail,
    category: "analytics",
  },
  {
    label: "AI Analytics",
    href: "/admin/ai-analytics",
    icon: Sparkles,
    category: "analytics",
  },
  {
    label: "Manuale",
    href: "/admin/docs",
    icon: BookOpen,
    category: "analytics",
    badge: "AI",
    badgeTone: "today",
    prefetch: false,
  },
  {
    label: "Conoscenza",
    href: "/admin/knowledge",
    icon: BookOpen,
    category: "analytics",
    badge: "AI",
    badgeTone: "today",
    prefetch: false,
  },
  {
    label: "Impostazioni",
    href: "/admin/settings",
    icon: Settings,
    category: "settings",
  },
  {
    label: "Gestisci Aree",
    href: "/admin/areas",
    icon: Layers,
    category: "settings",
  },
];

interface CategoryConfig {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
  hoverBg: string;
  miniDivider?: string;
}

const categoryConfig: Record<string, CategoryConfig> = {
  dashboard: {
    label: "Dashboard",
    color: "from-primary-600 to-primary-700",
    bgColor: "bg-primary-900/20",
    borderColor: "border-primary-700/50",
    textColor: "text-primary-300",
    hoverBg: "hover:bg-primary-800/30",
    miniDivider: "bg-primary-500/30",
  },
  reservations: {
    label: "Prenotazioni",
    color: "from-secondary-600 to-secondary-700",
    bgColor: "bg-secondary-900/20",
    borderColor: "border-secondary-700/50",
    textColor: "text-secondary-300",
    hoverBg: "hover:bg-secondary-800/30",
    miniDivider: "bg-secondary-500/30",
  },
  management: {
    label: "Gestione",
    color: "from-accent-600 to-accent-700",
    bgColor: "bg-accent-900/20",
    borderColor: "border-accent-700/50",
    textColor: "text-accent-300",
    hoverBg: "hover:bg-accent-800/30",
    miniDivider: "bg-accent-500/30",
  },
  analytics: {
    label: "Analytics",
    color: "from-emerald-600 to-emerald-700",
    bgColor: "bg-emerald-900/20",
    borderColor: "border-emerald-700/50",
    textColor: "text-emerald-300",
    hoverBg: "hover:bg-emerald-800/30",
    miniDivider: "bg-emerald-500/30",
  },
  settings: {
    label: "Impostazioni",
    color: "from-neutral-600 to-neutral-700",
    bgColor: "bg-neutral-700/20",
    borderColor: "border-neutral-600/50",
    textColor: "text-neutral-300",
    hoverBg: "hover:bg-neutral-700/30",
    miniDivider: "bg-white/10",
  },
};

function isActivePath(pathname: string, href: string) {
  if (pathname === href) return true;
  if (href === "/admin") return pathname === "/admin";
  return pathname.startsWith(href + "/");
}

const SIDEBAR_OPEN_W = 256;
const SIDEBAR_CLOSED_W = 72;
const LS_KEY = "reservio_admin_sidebar_open";

function isHeavyRoute(href: string) {
  return (
    href === "/admin/tables/advanced-page" ||
    href === "/admin/analytics" ||
    href === "/admin/ai-analytics" ||
    href === "/admin/prenotazioni" ||
    href.startsWith("/admin/prenotazioni/") ||
    href === "/admin/ops-audio" ||
    href.startsWith("/admin/ops-audio/") ||
    href === "/admin/docs" ||
    href.startsWith("/admin/docs/") ||
    href === "/admin/knowledge" ||
    href.startsWith("/admin/knowledge/") ||
    href === "/admin/events" ||
    href.startsWith("/admin/events/") ||
    href === "/admin/reorders" ||
    href.startsWith("/admin/reorders/") ||
    href === "/admin/director" ||
    href.startsWith("/admin/director/")
  );
}

type SidebarAttentionBadgeState =
  | null
  | {
      total: number;
      newCount: number;
      urgentCount: number;
      label: string;
      tone: "events" | "director" | "urgent";
    };

type DirectorBadgeState = SidebarAttentionBadgeState;
type EventsBadgeState = SidebarAttentionBadgeState;

export default function AdminSidebar() {
  const pathname = usePathname();
  const isPreviewRoute =
    pathname === "/preview" ||
    pathname.startsWith("/preview/") ||
    (typeof window !== "undefined" &&
      (window.location.pathname === "/preview" ||
        window.location.pathname.startsWith("/preview/")));
  const navigationBase = isPreviewRoute ? "/preview" : "/admin";
  const { user, setUser } = useRestaurantStore();
  const [isOpen, setIsOpen] = useState(true);

  const [directorBadge, setDirectorBadge] = useState<DirectorBadgeState>(null);
  const [eventsBadge, setEventsBadge] = useState<EventsBadgeState>(null);

  const DIRECTOR_BADGE_ENDPOINT = "/api/director/cards?summary=1";
  const EVENTS_BADGE_ENDPOINT = "/api/admin/event-inquiries/sidebar-summary";

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LS_KEY);
      if (saved === "0") setIsOpen(false);
      if (saved === "1") setIsOpen(true);
    } catch {}
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(LS_KEY, isOpen ? "1" : "0");
    } catch {}

    try {
      const w = isOpen ? `${SIDEBAR_OPEN_W}px` : `${SIDEBAR_CLOSED_W}px`;
      document.documentElement.style.setProperty("--admin-sidebar-w", w);
    } catch {}
  }, [isOpen]);

  const handleLogout = () => {
    document.cookie = "auth-token=; path=/; max-age=0";
    document.cookie = "user-role=; path=/; max-age=0";
    document.cookie = "active-restaurant-id=; path=/; max-age=0";
    setUser(null);
    window.location.href = "/login";
  };

  const groupedItems = useMemo(() => {
    return menuItems.reduce(
      (acc, item) => {
        const cat = item.category;
        if (!acc[cat]) acc[cat] = [];
        acc[cat].push(item);
        return acc;
      },
      {} as Record<string, MenuItem[]>,
    );
  }, []);

  useEffect(() => {
    if (isPreviewRoute) return;
    let alive = true;
    let timer: ReturnType<typeof setInterval> | null = null;
    const directorController = new AbortController();
    const eventsController = new AbortController();

    async function loadDirectorBadge(accessToken: string, restaurantId: string) {
      try {
        const res = await fetch(DIRECTOR_BADGE_ENDPOINT, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          signal: directorController.signal,
          headers: {
            "x-client": "admin-sidebar",
            Authorization: `Bearer ${accessToken}`,
            ...(restaurantId ? { "x-restaurant-id": restaurantId } : {}),
          },
        });

        if (!alive) return;

        if (!res.ok) {
          setDirectorBadge(null);
          return;
        }

        const json: any = await res.json();
        if (!alive) return;

        const total = Number(json?.counts?.total ?? 0);
        const newCount = Number(json?.counts?.new ?? 0);
        const urgentCount = Number(json?.counts?.urgent ?? 0);

        if (!Number.isFinite(total) || total <= 0) {
          setDirectorBadge(null);
          return;
        }

        setDirectorBadge({
          total: Math.max(0, Math.trunc(total)),
          newCount: Math.max(0, Math.trunc(newCount)),
          urgentCount: Math.max(0, Math.trunc(urgentCount)),
          label: urgentCount > 0 ? "Urgente" : "Nuovo",
          tone: urgentCount > 0 ? "urgent" : "director",
        });
      } catch {
        if (!alive) return;
        setDirectorBadge(null);
      }
    }

    async function loadEventsBadge(accessToken: string, restaurantId: string) {
      try {
        const res = await fetch(EVENTS_BADGE_ENDPOINT, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          signal: eventsController.signal,
          headers: {
            "x-client": "admin-sidebar",
            Authorization: `Bearer ${accessToken}`,
            ...(restaurantId ? { "x-restaurant-id": restaurantId } : {}),
          },
        });

        if (!alive) return;

        if (!res.ok) {
          setEventsBadge(null);
          return;
        }

        const json: any = await res.json();
        if (!alive) return;

        const total = Number(
          json?.counts?.pending ??
            json?.counts?.open ??
            json?.counts?.total ??
            0,
        );

        const newCount = Number(
          json?.counts?.new ??
            json?.counts?.pending ??
            json?.counts?.open ??
            total,
        );

        const urgentCount = Number(json?.counts?.urgent ?? 0);

        if (!Number.isFinite(total) || total <= 0) {
          setEventsBadge(null);
          return;
        }

        setEventsBadge({
          total: Math.max(0, Math.trunc(total)),
          newCount: Math.max(0, Math.trunc(newCount)),
          urgentCount: Math.max(0, Math.trunc(urgentCount)),
          label: "Nuovi",
          tone: "events",
        });
      } catch {
        if (!alive) return;
        setEventsBadge(null);
      }
    }

    async function loadAllBadges() {
      try {
        const cookieMap = Object.fromEntries(
          document.cookie
            .split(";")
            .map((part) => {
              const value = part.trim();
              const separator = value.indexOf("=");
              return separator < 0
                ? [value, ""]
                : [value.slice(0, separator), value.slice(separator + 1)];
            })
            .filter(([key]) => Boolean(key)),
        );
        let cookieToken = "";
        try {
          cookieToken = decodeURIComponent(cookieMap["auth-token"] || "");
        } catch {
          cookieToken = "";
        }
        const tokenLooksLikeJwt = cookieToken.split(".").length === 3;
        let cookieTokenIsFresh = false;
        if (tokenLooksLikeJwt) {
          try {
            const encodedPayload = cookieToken.split(".")[1] || "";
            const normalizedPayload = encodedPayload
              .replace(/-/g, "+")
              .replace(/_/g, "/");
            const paddedPayload = normalizedPayload.padEnd(
              normalizedPayload.length + ((4 - (normalizedPayload.length % 4)) % 4),
              "=",
            );
            const payload = JSON.parse(atob(paddedPayload));
            cookieTokenIsFresh =
              Number.isFinite(Number(payload?.exp)) &&
              Number(payload.exp) * 1000 > Date.now() + 30_000;
          } catch {
            cookieTokenIsFresh = false;
          }
        }

        let accessToken = cookieTokenIsFresh ? cookieToken : "";
        if (!accessToken) {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          accessToken = session?.access_token || "";
        }

        if (!alive) return;

        if (!accessToken) {
          setDirectorBadge(null);
          setEventsBadge(null);
          return;
        }

        let restaurantId = "";
        try {
          restaurantId = decodeURIComponent(
            cookieMap["active-restaurant-id"] || cookieMap.restaurant_id || "",
          );
        } catch {
          restaurantId = "";
        }

        await Promise.allSettled([
          loadDirectorBadge(accessToken, restaurantId),
          loadEventsBadge(accessToken, restaurantId),
        ]);
      } catch {
        if (!alive) return;
        setDirectorBadge(null);
        setEventsBadge(null);
      }
    }

    loadAllBadges();
    timer = setInterval(loadAllBadges, 45_000);

    return () => {
      alive = false;
      try {
        directorController.abort();
      } catch {}
      try {
        eventsController.abort();
      } catch {}
      if (timer) clearInterval(timer);
    };
  }, [isPreviewRoute, pathname, DIRECTOR_BADGE_ENDPOINT, EVENTS_BADGE_ENDPOINT]);

  const shellWClass = isOpen ? "w-64" : "w-[72px]";
  const navGapClass = isOpen ? "space-y-6 px-2" : "space-y-3 px-1";
  const navLinkBase = isOpen
    ? "justify-start px-3"
    : "justify-center px-0 w-12 mx-auto";

  return (
    <>
      <div aria-hidden className={`shrink-0 ${shellWClass}`} />

      <aside
        className={`admin-shell-sidebar fixed left-0 top-0 bottom-0 z-50 shrink-0 ${shellWClass}
        bg-gradient-to-b from-neutral-900 via-neutral-950 to-neutral-950
        border-r border-neutral-800 transition-[width] duration-300
        flex flex-col overflow-hidden`}
      >
        <style jsx global>{`
          :root {
            --admin-sidebar-w: ${SIDEBAR_OPEN_W}px;
          }
          .admin-shell {
            padding-left: var(--admin-sidebar-w);
          }
          @media (min-width: 0px) {
            .admin-shell {
              padding-left: 0;
            }
          }
          @keyframes reservioPulseDot {
            0% {
              transform: scale(1);
              opacity: 0.7;
              filter: drop-shadow(0 0 0 rgba(255, 255, 255, 0));
            }
            50% {
              transform: scale(1.28);
              opacity: 1;
              filter: drop-shadow(0 0 12px rgba(255, 255, 255, 0.38));
            }
            100% {
              transform: scale(1);
              opacity: 0.7;
              filter: drop-shadow(0 0 0 rgba(255, 255, 255, 0));
            }
          }
          @keyframes reservioPulsePill {
            0% {
              transform: scale(1);
              box-shadow: 0 0 0 rgba(0, 0, 0, 0);
            }
            50% {
              transform: scale(1.03);
              box-shadow: 0 0 24px rgba(251, 191, 36, 0.18);
            }
            100% {
              transform: scale(1);
              box-shadow: 0 0 0 rgba(0, 0, 0, 0);
            }
          }
          .badgeDot {
            width: 8px;
            height: 8px;
            border-radius: 9999px;
            display: inline-block;
            animation: reservioPulseDot 1.35s infinite;
          }
          .badgeDotLive {
            background: rgba(34, 197, 94, 1);
            box-shadow: 0 0 14px rgba(34, 197, 94, 0.55);
          }
          .badgeDotToday {
            background: rgba(6, 182, 212, 1);
            box-shadow: 0 0 14px rgba(6, 182, 212, 0.55);
          }
          .badgeDotEvents {
            background: rgba(251, 191, 36, 1);
            box-shadow: 0 0 14px rgba(251, 191, 36, 0.62);
          }
          .badgeDotDirector {
            background: rgba(244, 63, 94, 1);
            box-shadow: 0 0 14px rgba(244, 63, 94, 0.62);
          }
          .sidebarAttentionPill {
            animation: reservioPulsePill 1.8s infinite;
          }
          .adminNav::-webkit-scrollbar {
            width: 10px;
          }
          .adminNav::-webkit-scrollbar-track {
            background: rgba(255, 255, 255, 0.03);
          }
          .adminNav::-webkit-scrollbar-thumb {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 9999px;
            border: 2px solid rgba(0, 0, 0, 0);
            background-clip: padding-box;
          }
          .adminNav::-webkit-scrollbar-thumb:hover {
            background: rgba(255, 255, 255, 0.16);
          }
        `}</style>

        <div className="h-16 px-4 border-b border-neutral-800 flex items-center justify-between gap-3 shrink-0">
          {isOpen ? (
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary-600 to-secondary-600 flex items-center justify-center flex-shrink-0 shadow-lg shadow-primary-500/20">
                <span className="text-white font-bold text-base">S</span>
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-semibold text-white">WePax</h1>
                <p className="text-xs text-neutral-400">Admin</p>
              </div>
            </div>
          ) : (
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary-600 to-secondary-600 flex items-center justify-center mx-auto shadow-lg shadow-primary-500/20">
              <span className="text-white font-bold text-base">S</span>
            </div>
          )}

          <button
            onClick={() => setIsOpen((v) => !v)}
            className="p-1.5 hover:bg-neutral-800 rounded-md transition-colors flex-shrink-0"
            aria-label="Toggle sidebar"
          >
            {isOpen ? (
              <ChevronLeft size={18} className="text-neutral-400" />
            ) : (
              <ChevronRight size={18} className="text-neutral-400" />
            )}
          </button>
        </div>

        <nav
          className={`adminNav flex-1 overflow-y-auto overscroll-contain py-4 ${navGapClass}`}
        >
          {Object.entries(groupedItems).map(([category, items]) => {
            const config =
              categoryConfig[category as keyof typeof categoryConfig];

            return (
              <div key={category}>
                {isOpen ? (
                  <div
                    className={`px-3 py-2 mb-2 rounded-lg ${config.bgColor} border ${config.borderColor}`}
                  >
                    <p
                      className={`text-xs font-bold uppercase tracking-wide ${config.textColor}`}
                    >
                      {config.label}
                    </p>
                  </div>
                ) : (
                  <div className="my-2 flex justify-center">
                    <div
                      className={`h-px w-10 ${
                        config.miniDivider || "bg-white/10"
                      } rounded-full`}
                    />
                  </div>
                )}

                <div className="space-y-1">
                  {items.map((item) => {
                    const itemHref = item.href.replace(/^\/admin(?=\/|$)/, navigationBase);
                    const active = isActivePath(pathname, itemHref);
                    const Icon = item.icon;
                    const itemConfig =
                      categoryConfig[item.category as keyof typeof categoryConfig];

                    const isTablesRoute =
                      item.href.startsWith("/admin/tables") &&
                      pathname.startsWith("/admin/tables");
                    const isLive = item.badgeTone === "live";
                    const isToday = item.badgeTone === "today";

                    const base = `flex items-center gap-3 h-11 rounded-xl transition-all duration-150 group relative ${navLinkBase}`;

                    const activeCls =
                      active || isTablesRoute
                        ? `bg-gradient-to-r ${
                            isTablesRoute
                              ? "from-cyan-600 to-purple-600"
                              : itemConfig.color
                          } text-white shadow-lg ${
                            isTablesRoute ? "shadow-cyan-500/30" : ""
                          }`
                        : `text-neutral-400 ${itemConfig.hoverBg} hover:text-neutral-200`;

                    const shouldDisablePrefetch = isHeavyRoute(item.href);
                    const computedPrefetch =
                      typeof item.prefetch === "boolean"
                        ? item.prefetch
                        : !shouldDisablePrefetch;

                    const isDirectorItem = item.href === "/admin/director";
                    const isEventsItem = item.href === "/admin/events";

                    const showDirectorBadge =
                      isDirectorItem && !!directorBadge && directorBadge.total > 0;

                    const showEventsBadge =
                      isEventsItem && !!eventsBadge && eventsBadge.total > 0;

                    const dynamicBadge = showDirectorBadge
                      ? directorBadge
                      : showEventsBadge
                        ? eventsBadge
                        : null;

                    const dynamicBadgeDotClass =
                      dynamicBadge?.tone === "urgent"
                        ? "badgeDotDirector"
                        : dynamicBadge?.tone === "director"
                          ? "badgeDotDirector"
                          : dynamicBadge?.tone === "events"
                            ? "badgeDotEvents"
                            : isLive
                              ? "badgeDotLive"
                              : "badgeDotToday";

                    const dynamicBadgePillClass =
                      dynamicBadge?.tone === "urgent"
                        ? "ml-auto text-xs px-2.5 py-1 rounded-full font-extrabold whitespace-nowrap flex items-center gap-1.5 bg-rose-500/18 text-rose-100 border border-rose-300/25 sidebarAttentionPill"
                        : dynamicBadge?.tone === "director"
                          ? "ml-auto text-xs px-2.5 py-1 rounded-full font-extrabold whitespace-nowrap flex items-center gap-1.5 bg-fuchsia-500/18 text-fuchsia-100 border border-fuchsia-300/25 sidebarAttentionPill"
                          : dynamicBadge?.tone === "events"
                            ? "ml-auto text-xs px-2.5 py-1 rounded-full font-extrabold whitespace-nowrap flex items-center gap-1.5 bg-amber-400/20 text-amber-100 border border-amber-300/30 sidebarAttentionPill"
                            : "ml-auto text-xs px-2 py-0.5 bg-white/15 border border-white/10 rounded-full font-bold whitespace-nowrap flex items-center gap-1.5";

                    return (
                      <Link
                        key={item.href}
                        href={itemHref}
                        prefetch={computedPrefetch}
                        aria-current={active ? "page" : undefined}
                        title={!isOpen ? item.label : undefined}
                        className={`${base} ${activeCls}`}
                      >
                        <div className="relative flex items-center justify-center">
                          <Icon
                            size={20}
                            className="flex-shrink-0"
                            strokeWidth={1.5}
                          />

                          {!isOpen && dynamicBadge ? (
                            <span
                              className={`absolute -right-3 -top-2 min-w-[1.35rem] rounded-full px-1.5 py-[2px] text-[10px] font-black leading-none shadow-[0_0_20px_rgba(0,0,0,0.35)] sidebarAttentionPill ${
                                dynamicBadge.tone === "urgent"
                                  ? "bg-rose-500 text-white"
                                  : dynamicBadge.tone === "director"
                                    ? "bg-fuchsia-500 text-white"
                                    : "bg-amber-400 text-[#1a1200]"
                              }`}
                            >
                              {dynamicBadge.total}
                            </span>
                          ) : null}
                        </div>

                        {isOpen && (
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span className="text-sm font-medium truncate">
                              {item.label}
                            </span>

                            {dynamicBadge && (
                              <span className={dynamicBadgePillClass}>
                                <span
                                  className={`badgeDot ${dynamicBadgeDotClass}`}
                                />
                                {dynamicBadge.total}
                              </span>
                            )}

                            {!dynamicBadge && item.badge && (
                              <span className="ml-auto text-xs px-2 py-0.5 bg-white/15 border border-white/10 rounded-full font-bold whitespace-nowrap flex items-center gap-1.5">
                                <span
                                  className={`badgeDot ${
                                    isLive
                                      ? "badgeDotLive"
                                      : isToday
                                        ? "badgeDotToday"
                                        : "badgeDotToday"
                                  }`}
                                />
                                {item.badge}
                              </span>
                            )}
                          </div>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-neutral-800 p-3 space-y-2 shrink-0">
          {user && isOpen && (
            <div className="px-3 py-2.5 rounded-lg bg-neutral-800/30 border border-neutral-700 hover:bg-neutral-800/50 transition-colors">
              <p className="text-xs font-semibold text-white truncate">
                {user.name}
              </p>
              <p className="text-xs text-neutral-400 truncate mt-0.5">
                {user.email}
              </p>
            </div>
          )}

          <button
            onClick={handleLogout}
            title="Esci"
            className={`w-full h-11 flex items-center justify-center gap-2 rounded-xl
            bg-gradient-to-r from-neutral-700 to-neutral-800 hover:from-neutral-600 hover:to-neutral-700
            text-neutral-100 font-medium text-sm transition-all`}
          >
            <LogOut size={18} />
            {isOpen && <span>Esci</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
