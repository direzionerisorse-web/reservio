// components/AdminAssistantMount.tsx
"use client";

import { useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";

type NavigateDetail = { to?: string; replace?: boolean };

const AssistantWidget = dynamic(() => import("./AssistantWidget"), {
  ssr: false,
});

export default function AdminAssistantMount() {
  const pathname = usePathname();
  const router = useRouter();

  const isAdminRoute = useMemo(() => {
    if (!pathname) return false;
    return (
      pathname.startsWith("/admin") ||
      pathname === "/admin-dashboard" ||
      pathname.startsWith("/admin-dashboard")
    );
  }, [pathname]);

  // ✅ Bridge navigazione: ascolta eventi e usa router (affidabile)
  useEffect(() => {
    if (!isAdminRoute) return;

    const onNavigate = (e: Event) => {
      const ce = e as CustomEvent<NavigateDetail>;
      const to = ce?.detail?.to;
      if (!to || typeof to !== "string") return;

      const target = to.trim();
      if (!target) return;

      if (ce.detail?.replace) router.replace(target);
      else router.push(target);
    };

    window.addEventListener("reservio:navigate", onNavigate as EventListener);
    window.addEventListener("wepax:navigate", onNavigate as EventListener);

    return () => {
      window.removeEventListener(
        "reservio:navigate",
        onNavigate as EventListener,
      );
      window.removeEventListener("wepax:navigate", onNavigate as EventListener);
    };
  }, [isAdminRoute, router]);

  if (!isAdminRoute) return null;

  return <AssistantWidget />;
}
