"use client";

import type { ReactNode } from "react";
import { useMemo } from "react";
import { usePathname } from "next/navigation";

import AdminAssistantMount from "@/components/AdminAssistantMount";
import { RestaurantProvider } from "@/lib/context/RestaurantContext";

type Props = {
  children: ReactNode;
};

function isPublicLightRoute(pathname: string | null) {
  if (!pathname) return false;
  return pathname === "/" || pathname.startsWith("/r/") || pathname.startsWith("/d/");
}

export default function AppShell({ children }: Props) {
  const pathname = usePathname();

  const isLightPublicRoute = useMemo(
    () => isPublicLightRoute(pathname),
    [pathname],
  );

  if (isLightPublicRoute) {
    return <>{children}</>;
  }

  return (
    <>
      <RestaurantProvider>{children}</RestaurantProvider>
      <AdminAssistantMount />
    </>
  );
}
