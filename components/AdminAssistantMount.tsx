"use client";

import { usePathname } from "next/navigation";
import AssistantWidget from "./AssistantWidget";

/**
 * Monta l'assistente SOLO nelle sezioni admin.
 * Così i clienti (login / dashboard ospiti / pagina prenotazione)
 * non vedono il widget.
 */
export default function AdminAssistantMount() {
  const pathname = usePathname();

  const show =
    pathname?.startsWith("/admin") ||
    pathname === "/admin-dashboard";

  if (!show) return null;

  return <AssistantWidget />;
}
