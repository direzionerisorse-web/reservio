// components/AdminAssistantMount.tsx
"use client";

import { useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";

type NavigateDetail = { to?: string; replace?: boolean };

const AssistantWidget = dynamic(() => import("./AssistantWidget"), {
  ssr: false,
});

const ADMIN_DASH_CANONICAL = "/admin/admin-dashboard";
const ADMIN_DASH_LEGACY = "/admin-dashboard";
const ADMIN_MOBILE_ROOT = "/admin/mobile";

function canonicalizeAdminDashboardPath(to: string) {
  const t = (to || "").trim();
  if (!t) return t;

  if (t === ADMIN_DASH_LEGACY) return ADMIN_DASH_CANONICAL;
  if (t.startsWith(ADMIN_DASH_LEGACY + "/")) {
    return ADMIN_DASH_CANONICAL + t.slice(ADMIN_DASH_LEGACY.length);
  }

  return t;
}

function safeStr(x: any, fallback = "") {
  const s = String(x ?? "").trim();
  return s || fallback;
}

function isAdminMobileShellRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname === ADMIN_MOBILE_ROOT || pathname.startsWith(`${ADMIN_MOBILE_ROOT}/`);
}

/**
 * Normalizza target "umani" -> path admin
 * (Frontend semplice per ristoratore, mapping qui)
 */
function normalizeAssistantTargetToAdminPath(raw: string): string {
  const t = safeStr(raw, "");
  if (!t) return "";

  // Se è già un path assoluto, lo usiamo (dopo canonicalize + guard).
  if (t.startsWith("/")) return canonicalizeAdminDashboardPath(t);

  const x = t.toLowerCase();

  // sinonimi
  if (["dashboard", "home", "inizio", "admin-dashboard"].includes(x)) return ADMIN_DASH_CANONICAL;

  if (["tavoli", "tables", "sala", "floor", "piantina"].includes(x)) return "/admin/tables/advanced-page";
  if (["prenotazioni", "reservations", "booking"].includes(x)) return "/admin/prenotazioni";
  if (["nuova prenotazione", "new reservation", "new_reservation", "newreservation"].includes(x))
    return "/admin/reservations/manage";
  if (["calendario", "calendar"].includes(x)) return "/admin/calendar";
  if (["analisi", "analytics", "statistiche"].includes(x)) return "/admin/analytics";
  if (["realtime", "tempo reale", "live"].includes(x)) return "/admin/cockpit-live";

  // fallback: prova a trattarlo come sotto-path di /admin
  // es: "settings" -> /admin/settings
  return canonicalizeAdminDashboardPath(`/admin/${x.replace(/^\/+/, "")}`);
}

/**
 * Guard: fail-closed. In admin mount navighiamo SOLO dentro area admin.
 * Evita exploit o errori che portano l'utente fuori contesto.
 */
function isAllowedAdminTarget(path: string): boolean {
  const p = safeStr(path, "");
  if (!p) return false;

  // accetta legacy dash (che poi canonicalizziamo), canonical dash, e tutto /admin/*
  if (p === ADMIN_DASH_LEGACY) return true;
  if (p.startsWith(ADMIN_DASH_LEGACY + "/")) return true;
  if (p === ADMIN_DASH_CANONICAL) return true;
  if (p.startsWith(ADMIN_DASH_CANONICAL + "/")) return true;

  return p.startsWith("/admin");
}

export default function AdminAssistantMount() {
  const pathname = usePathname();
  const router = useRouter();

  const isAdminRoute = useMemo(() => {
    if (!pathname) return false;

    // Nora Mobile è una shell dedicata: non deve montare il vecchio widget flottante.
    if (isAdminMobileShellRoute(pathname)) return false;

    return (
      pathname.startsWith("/admin") ||
      pathname === ADMIN_DASH_LEGACY ||
      pathname.startsWith(ADMIN_DASH_LEGACY) ||
      pathname === ADMIN_DASH_CANONICAL ||
      pathname.startsWith(ADMIN_DASH_CANONICAL)
    );
  }, [pathname]);

  // ✅ Bridge navigazione: ascolta eventi e usa router (affidabile)
  useEffect(() => {
    if (!isAdminRoute) return;

    const onNavigate = (e: Event) => {
      const ce = e as CustomEvent<NavigateDetail>;
      const to = ce?.detail?.to;
      if (!to || typeof to !== "string") return;

      const targetRaw = to.trim();
      if (!targetRaw) return;

      // 1) normalize human targets -> admin paths
      const normalized = normalizeAssistantTargetToAdminPath(targetRaw);

      // 2) canonicalize legacy dash
      const target = canonicalizeAdminDashboardPath(normalized);

      // 3) fail-closed: solo admin
      if (!isAllowedAdminTarget(target)) {
        console.warn("[AdminAssistantMount] Blocked navigation outside admin:", targetRaw, "->", target);
        return;
      }

      if (ce.detail?.replace) router.replace(target);
      else router.push(target);
    };

    window.addEventListener("reservio:navigate", onNavigate as EventListener);
    window.addEventListener("wepax:navigate", onNavigate as EventListener);

    return () => {
      window.removeEventListener("reservio:navigate", onNavigate as EventListener);
      window.removeEventListener("wepax:navigate", onNavigate as EventListener);
    };
  }, [isAdminRoute, router]);

  if (!isAdminRoute) return null;

  return <AssistantWidget />;
}