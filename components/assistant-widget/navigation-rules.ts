import { ADMIN_DASH_CANONICAL } from "./ui-helpers";

export type AssistantNavigationRule = {
  keys: readonly string[];
  to: string;
};

export const ASSISTANT_NAVIGATION_RULES: readonly AssistantNavigationRule[] = [
  {
    keys: [
      "vai a prenotazioni",
      "prenotazioni",
      "gestione prenotazioni",
    ],
    to: "/admin/prenotazioni",
  },
  {
    keys: [
      "nuova prenotazione",
      "apri nuova prenotazione",
      "crea prenotazione",
    ],
    to: "/admin/reservations/manage",
  },
  {
    keys: ["vai al calendario", "calendario"],
    to: "/admin/calendar",
  },
  {
    keys: ["vai a tavoli", "gestione tavoli", "tavoli", "tavolo"],
    to: "/admin/tables/advanced-page",
  },
  {
    keys: ["vai a clienti", "clienti"],
    to: "/admin/customers",
  },
  {
    keys: [
      "vai a realtime",
      "real time",
      "realtime",
      "situazione sala",
      "sala adesso",
      "centro di controllo",
    ],
    to: "/admin/cockpit-live",
  },
  {
    keys: ["analisi", "analytics", "statistiche"],
    to: "/admin/analytics",
  },
  {
    keys: ["dashboard", "vai a dashboard"],
    to: ADMIN_DASH_CANONICAL,
  },
] as const;