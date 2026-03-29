import {
  AlertTriangle,
  Armchair,
  Boxes,
  CalendarDays,
  ClipboardList,
  Clock3,
  LayoutGrid,
  Play,
  Radar,
  Sparkles,
  Square,
  Users,
} from "lucide-react";
import type { QuickCategoryKey } from "./ui-helpers";

export type QuickAction = {
  label: string;
  to: string;
  hint: string;
  icon: any;
  category: QuickCategoryKey;
};

export type QuickCommand = {
  label: string;
  cmd: string;
  preMessage: string;
  icon: any;
};

export const QUICK_ACTIONS: QuickAction[] = [
  {
    label: "Nuova prenotazione",
    to: "/admin/reservations/manage",
    hint: "Apri il form prenotazione",
    icon: Sparkles,
    category: "reservations",
  },
  {
    label: "Calendario",
    to: "/admin/calendar",
    hint: "Apri calendario",
    icon: CalendarDays,
    category: "reservations",
  },
  {
    label: "Tavoli",
    to: "/admin/tables/advanced-page",
    hint: "Apri gestione tavoli",
    icon: Armchair,
    category: "reservations",
  },
  {
    label: "Inizio servizio",
    to: "/admin/service/start",
    hint: "Apri la pagina di avvio servizio",
    icon: Play,
    category: "service",
  },
  {
    label: "Fine servizio",
    to: "/admin/service/end",
    hint: "Apri la chiusura servizio",
    icon: Square,
    category: "service",
  },
  {
    label: "Briefing",
    to: "/admin/ops/briefing",
    hint: "Apri briefing operativo",
    icon: ClipboardList,
    category: "service",
  },
  {
    label: "Centro controllo",
    to: "/admin/cockpit-live",
    hint: "Apri il Centro di controllo",
    icon: Radar,
    category: "control",
  },
  {
    label: "Ordini servizio",
    to: "/admin/service-orders",
    hint: "Apri ordini di servizio",
    icon: Boxes,
    category: "control",
  },
  {
    label: "Staff",
    to: "/admin/staff",
    hint: "Apri la sezione staff",
    icon: Users,
    category: "staff",
  },
  {
    label: "Eventi",
    to: "/admin/events",
    hint: "Apri eventi e preventivi",
    icon: Sparkles,
    category: "events",
  },
];

export const QUICK_COMMANDS: QuickCommand[] = [
  {
    label: "Oggi",
    cmd: "Fammi un riepilogo operativo di oggi: prenotazioni, arrivi e criticità.",
    preMessage: "Ti preparo il riepilogo di oggi…",
    icon: CalendarDays,
  },
  {
    label: "Prenotazioni giorno",
    cmd: "Dammi l’elenco delle prenotazioni del giorno con orario, nome, pax, area, stato e note importanti. Chiudi con totale prenotazioni e totale coperti.",
    preMessage: "Recupero le prenotazioni del giorno…",
    icon: ClipboardList,
  },
  {
    label: "Pax per area",
    cmd: "Dammi i pax del giorno divisi per area. Voglio una lettura operativa breve con area, pax previsti e punto di attenzione se noti squilibri.",
    preMessage: "Controllo i pax per area…",
    icon: Users,
  },
  {
    label: "Prenotazioni per area",
    cmd: "Dammi il numero di prenotazioni del giorno divise per area, con una lettura rapida di carico per ogni zona.",
    preMessage: "Controllo le prenotazioni per area…",
    icon: LayoutGrid,
  },
  {
    label: "Ritardi",
    cmd: "Controlla se ci sono ritardi, tavoli in attesa o prenotazioni del giorno che richiedono attenzione immediata. Se trovi criticità, dimmi prima quelle.",
    preMessage: "Controllo eventuali ritardi e punti critici…",
    icon: AlertTriangle,
  },
  {
    label: "Arrivi 30m",
    cmd: "Ho arrivi nei prossimi 30 minuti? Dammi una lista breve con orario, nome, pax e note.",
    preMessage: "Controllo i prossimi arrivi…",
    icon: Clock3,
  },
  {
    label: "Sala adesso",
    cmd: "Dammi una fotografia della sala adesso: tempi, code e punti critici.",
    preMessage: "Ti preparo la fotografia della sala…",
    icon: Radar,
  },
];