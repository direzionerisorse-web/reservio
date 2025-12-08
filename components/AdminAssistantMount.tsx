"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import AssistantWidget from "./AssistantWidget";

/**
 * Monta l'assistente SOLO nelle sezioni admin.
 * Ora include anche il listener globale per la navigazione.
 */
export default function AdminAssistantMount() {
  const pathname = usePathname();
  const router = useRouter();

  const show =
    pathname?.startsWith("/admin") ||
    pathname === "/admin-dashboard";

  // ⬇️ LISTENER CHE PERMETTE ALL'AI DI APRIRE LE VISTE
  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (!event.data || typeof event.data !== "object") return;
      if (event.data.type !== "RESERVIO_NAVIGATE") return;

      const to = event.data.to;
      if (!to || typeof to !== "string") return;

      console.log("🔀 AI Navigation →", to);
      router.push(to);
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [router]);

  if (!show) return null;

  return <AssistantWidget />;
}
