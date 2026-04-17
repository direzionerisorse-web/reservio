export type QuickCategoryKey =
  | "reservations"
  | "service"
  | "control"
  | "staff"
  | "events";

export type HeaderButtonTone =
  | "neutral"
  | "voice"
  | "listen"
  | "layout"
  | "utility"
  | "danger";

const ADMIN_DASH_CANONICAL = "/admin/admin-dashboard";
const ADMIN_DASH_LEGACY = "/admin-dashboard";

function canonicalizeAdminDashboardPath(to: string) {
  const t = (to || "").trim();
  if (!t) return t;

  if (t === ADMIN_DASH_LEGACY) return ADMIN_DASH_CANONICAL;
  if (t.startsWith(ADMIN_DASH_LEGACY + "/")) {
    return ADMIN_DASH_CANONICAL + t.slice(ADMIN_DASH_LEGACY.length);
  }

  return t;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return (
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false
    );
  } catch {
    return false;
  }
}

function formatMessageTime(timestamp: number) {
  if (!timestamp) return "";
  try {
    return new Intl.DateTimeFormat("it-IT", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
}

function isSameDay(a: number, b: number) {
  const da = new Date(a);
  const db = new Date(b);
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  );
}

function shouldShowConversationDivider(
  currentTs: number,
  previousTs?: number,
) {
  if (!currentTs) return false;
  if (!previousTs) return true;
  if (!isSameDay(currentTs, previousTs)) return true;
  return currentTs - previousTs > 1000 * 60 * 35;
}

function formatConversationDivider(timestamp: number) {
  if (!timestamp) return "";
  const now = new Date();
  const date = new Date(timestamp);

  const sameYear = now.getFullYear() === date.getFullYear();
  const today = isSameDay(now.getTime(), timestamp);
  const yesterday = isSameDay(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime(),
    timestamp,
  );

  if (today) {
    return `Oggi • ${formatMessageTime(timestamp)}`;
  }

  if (yesterday) {
    return `Ieri • ${formatMessageTime(timestamp)}`;
  }

  try {
    const datePart = new Intl.DateTimeFormat("it-IT", {
      day: "2-digit",
      month: "short",
      ...(sameYear ? {} : { year: "numeric" }),
    }).format(date);

    return `${datePart} • ${formatMessageTime(timestamp)}`;
  } catch {
    return formatMessageTime(timestamp);
  }
}

function isPathSelected(
  currentPath: string | null | undefined,
  targetPath: string,
): boolean {
  const current = canonicalizeAdminDashboardPath(
    String(currentPath || "").trim(),
  );
  const target = canonicalizeAdminDashboardPath(
    String(targetPath || "").trim(),
  );

  if (!current || !target) return false;
  if (current === target) return true;
  if (target !== "/" && current.startsWith(`${target}/`)) return true;

  return false;
}

function labelForSuggestedNav(target: string) {
  const t = String(target || "").trim().toLowerCase();

  if (t.includes("staff/schedule")) return "Vai ai turni";
  if (t.includes("tables") || t.includes("tavol")) return "Vai ai tavoli";
  if (t.includes("calendar") || t.includes("calend")) return "Apri calendario";
  if (t.includes("haccp")) return "Vai a HACCP";
  if (t.includes("service/start")) return "Vai a Inizio servizio";
  if (t.includes("service/end")) return "Vai a Fine servizio";
  if (
    t.includes("prenot") ||
    t.includes("reservations") ||
    t.includes("booking")
  ) {
    return "Vai alle prenotazioni";
  }
  if (t.includes("analytics") || t.includes("analit") || t.includes("stat")) {
    return "Apri analisi";
  }
  if (
    t.includes("cockpit-live") ||
    t.includes("realtime") ||
    t.includes("live") ||
    t.includes("sala") ||
    t.includes("centro")
  ) {
    return "Apri Centro di controllo";
  }
  if (t.includes("director")) return "Vai al Direttore";
  if (t.includes("dashboard")) return "Vai alla dashboard";
  if (t.includes("docs") || t.includes("manual")) return "Apri il Manuale";
  if (t.includes("customers") || t.includes("client")) return "Vai ai Clienti";
  if (t.includes("events")) return "Vai a Eventi";
  if (t.includes("staff")) return "Vai allo Staff";

  return "Vai alla schermata suggerita";
}

function deriveSuggestedTarget(msg: {
  navigateTo?: string | null;
  action?: { type?: string; target?: string } | null;
}): string | null {
  const nav = String(msg.navigateTo || "").trim();
  if (nav) return nav;

  const a = msg.action;
  if (!a) return null;

  if (a.type === "navigate") return String(a.target || "").trim();
  if (a.type === "open_new_reservation") {
    return "/admin/reservations/manage";
  }
  if (a.type === "open_tables") return "/admin/tables/advanced-page";
  if (a.type === "open_calendar") return "/admin/calendar";
  if ((a as any).type === "open_analytics") return "/admin/analytics";

  return null;
}

function deriveModuleKey(pathname: string | null | undefined): string {
  const p = String(pathname || "").trim().toLowerCase();

  if (!p) return "unknown";
  if (
    p === "/admin" ||
    p === ADMIN_DASH_CANONICAL ||
    p === ADMIN_DASH_LEGACY
  ) {
    return "dashboard";
  }
  if (p.includes("/haccp")) return "haccp";
  if (p.includes("/service/start")) return "service_start";
  if (p.includes("/service/end")) return "service_end";
  if (p.includes("/service-orders")) return "service_orders";
  if (p.includes("/reorders")) return "reorders";
  if (p.includes("/ops/briefing")) return "ops_briefing";
  if (p.includes("/ops/debrief")) return "ops_debrief";
  if (p.includes("/cockpit-live")) return "cockpit_live";
  if (p.includes("/director")) return "director";
  if (p.includes("/events")) return "events";
  if (p.includes("/tables")) return "tables";
  if (p.includes("/calendar")) return "calendar";
  if (p.includes("/ai-analytics")) return "ai_analytics";
  if (p.includes("/analytics")) return "analytics";
  if (p.includes("/realtime")) return "realtime";
  if (p.includes("/reservations/manage")) return "reservation_form";
  if (p.includes("/reservations")) return "reservations";
  if (p.includes("/prenotazioni")) return "prenotazioni";
  if (p.includes("/docs")) return "docs";
  if (p.includes("/staff/hub")) return "staff_hub";
  if (p.includes("/staff/schedule")) return "staff_schedule";
  if (p.includes("/staff")) return "staff";
  if (p.includes("/settings")) return "settings";
  if (p.includes("/checkin")) return "checkin";
  if (p.includes("/areas")) return "areas";
  if (p.includes("/customers")) return "customers";
  if (p.includes("/menu")) return "menu";
  if (p.includes("/marketing")) return "marketing";
  if (p.includes("/ops-audio")) return "ops_audio";

  return "admin";
}

function derivePageKey(pathname: string | null | undefined): string {
  const p = String(pathname || "").trim();
  if (!p) return "unknown";
  return (
    p
      .replace(/^\/+/, "")
      .replace(/[^\w/-]+/g, "_")
      .replace(/\//g, "__")
      .slice(0, 120) || "unknown"
  );
}

function moduleAccent(moduleKey: string) {
  const k = String(moduleKey || "").toLowerCase();
  if (k === "haccp") {
    return {
      ring: "from-emerald-400/30 via-cyan-400/16 to-sky-400/20",
      chip: "border-emerald-300/42 bg-emerald-400/22 text-emerald-50 shadow-[0_0_24px_rgba(16,185,129,0.16)]",
      soft: "from-emerald-400/18 via-cyan-400/11 to-sky-400/12",
      action:
        "border-emerald-300/38 bg-emerald-400/20 text-emerald-50 shadow-[0_14px_34px_rgba(16,185,129,0.20)]",
    };
  }
  if (k === "service_start") {
    return {
      ring: "from-sky-400/30 via-cyan-400/16 to-indigo-400/20",
      chip: "border-sky-300/42 bg-sky-400/22 text-sky-50 shadow-[0_0_24px_rgba(56,189,248,0.16)]",
      soft: "from-sky-400/18 via-cyan-400/11 to-indigo-400/12",
      action:
        "border-sky-300/38 bg-sky-400/20 text-sky-50 shadow-[0_14px_34px_rgba(56,189,248,0.20)]",
    };
  }
  if (k === "service_end") {
    return {
      ring: "from-amber-400/30 via-orange-400/16 to-rose-400/20",
      chip: "border-amber-300/42 bg-amber-400/22 text-amber-50 shadow-[0_0_24px_rgba(245,158,11,0.16)]",
      soft: "from-amber-400/18 via-orange-400/11 to-rose-400/12",
      action:
        "border-amber-300/38 bg-amber-400/20 text-amber-50 shadow-[0_14px_34px_rgba(245,158,11,0.20)]",
    };
  }
  if (k === "cockpit_live") {
    return {
      ring: "from-violet-400/32 via-cyan-400/16 to-sky-400/20",
      chip: "border-violet-300/42 bg-violet-400/22 text-violet-50 shadow-[0_0_24px_rgba(139,92,246,0.16)]",
      soft: "from-violet-400/18 via-cyan-400/11 to-sky-400/12",
      action:
        "border-violet-300/38 bg-violet-400/20 text-violet-50 shadow-[0_14px_34px_rgba(139,92,246,0.20)]",
    };
  }
  if (k === "dashboard") {
    return {
      ring: "from-cyan-400/30 via-sky-400/16 to-violet-400/20",
      chip: "border-cyan-300/42 bg-cyan-400/22 text-cyan-50 shadow-[0_0_24px_rgba(56,189,248,0.16)]",
      soft: "from-cyan-400/18 via-sky-400/11 to-violet-400/12",
      action:
        "border-cyan-300/38 bg-cyan-400/20 text-cyan-50 shadow-[0_14px_34px_rgba(56,189,248,0.20)]",
    };
  }
  return {
    ring: "from-cyan-400/30 via-sky-400/16 to-violet-400/20",
    chip: "border-cyan-300/34 bg-cyan-400/16 text-cyan-50 shadow-[0_0_18px_rgba(56,189,248,0.12)]",
    soft: "from-cyan-400/18 via-sky-400/11 to-violet-400/12",
    action:
      "border-cyan-300/34 bg-cyan-400/18 text-cyan-50 shadow-[0_14px_34px_rgba(56,189,248,0.18)]",
  };
}

function moduleLabel(moduleKey: string) {
  const k = String(moduleKey || "").toLowerCase();
  switch (k) {
    case "cockpit_live":
      return "Centro di controllo";
    case "service_start":
      return "Inizio servizio";
    case "service_end":
      return "Fine servizio";
    case "reservation_form":
      return "Nuova prenotazione";
    case "reservations":
    case "prenotazioni":
      return "Prenotazioni";
    case "haccp":
      return "HACCP";
    case "ops_briefing":
      return "Briefing";
    case "ops_debrief":
      return "Debrief";
    case "service_orders":
      return "Ordini di servizio";
    case "tables":
      return "Gestione tavoli";
    case "calendar":
      return "Calendario";
    case "director":
      return "Direttore";
    case "docs":
      return "Manuale";
    case "dashboard":
      return "Dashboard";
    case "staff_hub":
      return "Staff Hub";
    case "staff_schedule":
      return "Turni";
    case "staff":
      return "Staff";
    case "events":
      return "Eventi";
    case "checkin":
      return "Check-in";
    case "analytics":
      return "Analytics";
    case "ai_analytics":
      return "AI Analytics";
    case "customers":
      return "Clienti";
    case "menu":
      return "Menu";
    case "marketing":
      return "Marketing";
    case "ops_audio":
      return "Audio AI";
    case "settings":
      return "Impostazioni";
    case "reorders":
      return "Riordini";
    case "areas":
      return "Aree";
    case "admin":
      return "Pannello";
    default:
      return "Schermata";
  }
}

function sidebarPageLabel(
  pathname: string | null | undefined,
  moduleKey: string,
) {
  const p = canonicalizeAdminDashboardPath(
    String(pathname || "").trim(),
  ).toLowerCase();

  if (!p) return moduleLabel(moduleKey);
  if (p === "/admin" || p === ADMIN_DASH_CANONICAL.toLowerCase()) {
    return "Dashboard";
  }
  if (p.includes("/admin/cockpit-live")) return "Centro di controllo";
  if (p.includes("/admin/service/start")) return "Inizio servizio";
  if (p.includes("/admin/service/end")) return "Fine servizio";
  if (p.includes("/admin/ops/briefing")) return "Briefing";
  if (p.includes("/admin/ops/debrief")) return "Debrief";
  if (p.includes("/admin/haccp")) return "HACCP";
  if (p.includes("/admin/reservations/manage")) return "Nuova prenotazione";
  if (p.includes("/admin/reservations") || p.includes("/admin/prenotazioni")) {
    return "Prenotazioni";
  }
  if (p.includes("/admin/tables/advanced-page")) return "Gestione tavoli";
  if (p.includes("/admin/calendar")) return "Calendario";
  if (p.includes("/admin/events")) return "Eventi";
  if (p.includes("/admin/staff/hub")) return "Staff Hub";
  if (p.includes("/admin/staff/schedule")) return "Turni";
  if (p.includes("/admin/staff")) return "Staff";
  if (p.includes("/admin/service-orders")) return "Ordini di servizio";
  if (p.includes("/admin/docs")) return "Manuale";
  if (p.includes("/admin/ai-analytics")) return "AI Analytics";
  if (p.includes("/admin/analytics")) return "Analytics";
  if (p.includes("/admin/director")) return "Direttore";
  if (p.includes("/admin/checkin")) return "Check-in";
  if (p.includes("/admin/customers")) return "Clienti";
  if (p.includes("/admin/menu")) return "Menu";
  if (p.includes("/admin/marketing")) return "Marketing";
  if (p.includes("/admin/ops-audio")) return "Audio AI";

  return moduleLabel(moduleKey);
}

function quickCategoryLabel(key: QuickCategoryKey) {
  switch (key) {
    case "reservations":
      return "Prenotazioni";
    case "service":
      return "Servizio";
    case "control":
      return "Controllo";
    case "staff":
      return "Staff";
    case "events":
      return "Eventi";
    default:
      return "";
  }
}

function quickCategoryClass(key: QuickCategoryKey, active: boolean) {
  if (!active) {
    return "border-white/10 bg-white/[0.05] text-white/70 hover:border-white/18 hover:bg-white/[0.09] hover:text-white";
  }

  if (key === "reservations") {
    return "border-cyan-300/44 bg-[linear-gradient(180deg,rgba(34,211,238,0.28),rgba(14,165,233,0.18))] text-cyan-50 shadow-[0_12px_30px_rgba(34,211,238,0.24)] ring-1 ring-cyan-300/18";
  }
  if (key === "service") {
    return "border-emerald-300/44 bg-[linear-gradient(180deg,rgba(52,211,153,0.28),rgba(5,150,105,0.18))] text-emerald-50 shadow-[0_12px_30px_rgba(16,185,129,0.24)] ring-1 ring-emerald-300/18";
  }
  if (key === "control") {
    return "border-violet-300/44 bg-[linear-gradient(180deg,rgba(167,139,250,0.28),rgba(124,58,237,0.18))] text-violet-50 shadow-[0_12px_30px_rgba(139,92,246,0.24)] ring-1 ring-violet-300/18";
  }
  if (key === "staff") {
    return "border-amber-300/44 bg-[linear-gradient(180deg,rgba(251,191,36,0.28),rgba(217,119,6,0.18))] text-amber-50 shadow-[0_12px_30px_rgba(245,158,11,0.24)] ring-1 ring-amber-300/18";
  }
  return "border-rose-300/44 bg-[linear-gradient(180deg,rgba(251,113,133,0.28),rgba(225,29,72,0.18))] text-rose-50 shadow-[0_12px_30px_rgba(244,63,94,0.24)] ring-1 ring-rose-300/18";
}

function headerButtonClass(
  tone: HeaderButtonTone = "neutral",
  active = false,
) {
  if (tone === "danger") {
    return active
      ? "border-rose-300/44 bg-rose-300/18 text-rose-50 shadow-[0_0_28px_rgba(244,63,94,0.18)]"
      : "border-[#f0dfc5]/12 bg-white/[0.04] text-[#f3e8d7]/76 hover:border-rose-300/24 hover:bg-rose-300/10 hover:text-white";
  }
  if (tone === "voice") {
    return active
      ? "border-[#d9c2a4]/44 bg-[#d9c2a4]/18 text-[#fff4e2] shadow-[0_0_28px_rgba(217,194,164,0.16)]"
      : "border-[#f0dfc5]/12 bg-white/[0.04] text-[#f3e8d7]/76 hover:border-[#d9c2a4]/26 hover:bg-[#d9c2a4]/10 hover:text-white";
  }
  if (tone === "listen") {
    return active
      ? "border-emerald-300/40 bg-emerald-300/18 text-emerald-50 shadow-[0_0_28px_rgba(52,211,153,0.18)]"
      : "border-[#f0dfc5]/12 bg-white/[0.04] text-[#f3e8d7]/76 hover:border-emerald-300/24 hover:bg-emerald-300/10 hover:text-white";
  }
  if (tone === "layout") {
    return active
      ? "border-[#b9d4be]/40 bg-[#b9d4be]/18 text-[#f0fbf2] shadow-[0_0_28px_rgba(185,212,190,0.16)]"
      : "border-[#f0dfc5]/12 bg-white/[0.04] text-[#f3e8d7]/76 hover:border-[#b9d4be]/24 hover:bg-[#b9d4be]/10 hover:text-white";
  }
  if (tone === "utility") {
    return active
      ? "border-[#e2c79e]/44 bg-[#e2c79e]/18 text-[#fff4e3] shadow-[0_0_28px_rgba(226,199,158,0.16)]"
      : "border-[#f0dfc5]/12 bg-white/[0.04] text-[#f3e8d7]/76 hover:border-[#e2c79e]/24 hover:bg-[#e2c79e]/10 hover:text-white";
  }

  return active
    ? "border-[#f0dfc5]/18 bg-white/[0.10] text-white shadow-[0_0_20px_rgba(255,255,255,0.05)]"
    : "border-[#f0dfc5]/12 bg-white/[0.04] text-[#f3e8d7]/76 hover:border-[#f0dfc5]/18 hover:bg-white/[0.08] hover:text-white";
}

export {
  ADMIN_DASH_CANONICAL,
  ADMIN_DASH_LEGACY,
  canonicalizeAdminDashboardPath,
  deriveModuleKey,
  derivePageKey,
  deriveSuggestedTarget,
  formatConversationDivider,
  formatMessageTime,
  headerButtonClass,
  isPathSelected,
  isSameDay,
  labelForSuggestedNav,
  moduleAccent,
  moduleLabel,
  prefersReducedMotion,
  quickCategoryClass,
  quickCategoryLabel,
  shouldShowConversationDivider,
  sidebarPageLabel,
};
