import { ADMIN_DASH_CANONICAL } from "./ui-helpers";

export type AssistantNavigationRule = {
  keys: readonly string[];
  to: string;
};

export const ASSISTANT_NAVIGATION_RULES: readonly AssistantNavigationRule[] = [
  {
    keys: [
      "vai a prenotazioni",
      "vai alle prenotazioni",
      "aprimi le prenotazioni",
      "apri le prenotazioni",
      "portami alle prenotazioni",
      "gestione prenotazioni",
      "apri gestione prenotazioni",
      "vai alla gestione prenotazioni",
    ],
    to: "/admin/prenotazioni",
  },
  {
    keys: [
      "nuova prenotazione",
      "apri nuova prenotazione",
      "crea prenotazione",
      "portami alla nuova prenotazione",
      "vai a nuova prenotazione",
      "apri form prenotazione",
      "apri il form prenotazione",
    ],
    to: "/admin/reservations/manage",
  },
  {
    keys: [
      "vai al calendario",
      "aprimi il calendario",
      "apri il calendario",
      "portami al calendario",
      "vai a calendario",
      "apri calendario prenotazioni",
    ],
    to: "/admin/calendar",
  },
  {
    keys: [
      "vai a tavoli",
      "vai ai tavoli",
      "aprimi i tavoli",
      "apri i tavoli",
      "gestione tavoli",
      "apri gestione tavoli",
      "portami ai tavoli",
      "portami alla gestione tavoli",
    ],
    to: "/admin/tables/advanced-page",
  },
  {
    keys: [
      "vai a clienti",
      "vai ai clienti",
      "aprimi i clienti",
      "apri i clienti",
      "portami ai clienti",
      "apri rubrica clienti",
    ],
    to: "/admin/customers",
  },
  {
    keys: [
      "vai agli eventi",
      "apri eventi",
      "apri gli eventi",
      "eventi e preventivi",
      "gestione eventi",
      "gestione preventivi",
    ],
    to: "/admin/events",
  },
  {
    keys: [
      "nuovo evento",
      "crea evento",
      "nuovo preventivo evento",
      "crea preventivo evento",
      "prepara evento",
    ],
    to: "/admin/events/new",
  },
  {
    keys: [
      "menu eventi",
      "menu per eventi",
      "libreria menu eventi",
      "basi menu eventi",
    ],
    to: "/admin/events/menus",
  },
  {
    keys: [
      "vai a realtime",
      "vai al realtime",
      "apri realtime",
      "aprimi realtime",
      "apri real time",
      "vai al centro di controllo",
      "aprimi il centro di controllo",
      "apri il centro di controllo",
      "portami al centro di controllo",
      "apri cockpit live",
      "vai a cockpit live",
    ],
    to: "/admin/cockpit-live",
  },
  {
    keys: [
      "vai ad analytics",
      "vai agli analytics",
      "apri analytics",
      "aprimi analytics",
      "portami ad analytics",
      "apri statistiche",
      "vai alle statistiche",
      "portami alle statistiche",
    ],
    to: "/admin/analytics",
  },
  {
    keys: [
      "dashboard",
      "vai a dashboard",
      "vai alla dashboard",
      "aprimi dashboard",
      "apri dashboard",
      "portami alla dashboard",
    ],
    to: ADMIN_DASH_CANONICAL,
  },
] as const;
