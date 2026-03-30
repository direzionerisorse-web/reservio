import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Clock3,
  LayoutDashboard,
  LayoutGrid,
  Mail,
  Mic,
  MoonStar,
  Rocket,
  Sparkles,
  Ticket,
  TrendingUp,
  Users,
  Users2,
  UtensilsCrossed,
  Zap,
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
  // PRENOTAZIONI
  {
    label: "Oggi",
    to: "/admin/prenotazioni",
    hint: "Apri la lista operativa delle prenotazioni di oggi",
    icon: Clock,
    category: "reservations",
  },
  {
    label: "Calendario",
    to: "/admin/calendar",
    hint: "Apri il calendario prenotazioni",
    icon: CalendarDays,
    category: "reservations",
  },
  {
    label: "Nuova prenotazione",
    to: "/admin/reservations/manage",
    hint: "Apri il form per inserire una nuova prenotazione",
    icon: Sparkles,
    category: "reservations",
  },
  {
    label: "Archivio prenotazioni",
    to: "/admin/reservations",
    hint: "Apri lo storico e l'archivio delle prenotazioni",
    icon: ClipboardList,
    category: "reservations",
  },
  {
    label: "Check-in",
    to: "/admin/checkin",
    hint: "Apri check-in e reception per gestire arrivi e accoglienza",
    icon: CheckCircle2,
    category: "reservations",
  },
  {
    label: "Gestione tavoli",
    to: "/admin/tables/advanced-page",
    hint: "Apri la gestione tavoli e la sala operativa",
    icon: Zap,
    category: "reservations",
  },

  // SERVIZIO
  {
    label: "Inizio servizio",
    to: "/admin/service/start",
    hint: "Apri l'avvio servizio con controlli operativi iniziali",
    icon: Rocket,
    category: "service",
  },
  {
    label: "Centro controllo",
    to: "/admin/cockpit-live",
    hint: "Apri il Centro di Controllo live del ristorante",
    icon: LayoutGrid,
    category: "service",
  },
  {
    label: "Direttore",
    to: "/admin/director",
    hint: "Apri il Direttore per priorità, lettura e decisioni operative",
    icon: ClipboardList,
    category: "service",
  },
  {
    label: "Fine servizio",
    to: "/admin/service/end",
    hint: "Apri la chiusura servizio e i controlli finali",
    icon: MoonStar,
    category: "service",
  },

  // CONTROLLO
  {
    label: "Dashboard",
    to: "/admin",
    hint: "Apri la dashboard generale del locale",
    icon: LayoutDashboard,
    category: "control",
  },
  {
    label: "Analytics",
    to: "/admin/analytics",
    hint: "Apri analytics per andamento, numeri e performance",
    icon: TrendingUp,
    category: "control",
  },
  {
    label: "AI Analytics",
    to: "/admin/ai-analytics",
    hint: "Apri AI Analytics per letture avanzate e insight",
    icon: Sparkles,
    category: "control",
  },
  {
    label: "Manuale",
    to: "/admin/docs",
    hint: "Apri il manuale operativo e la documentazione AI",
    icon: BookOpen,
    category: "control",
  },

  // STAFF
  {
    label: "Staff Hub",
    to: "/admin/staff/hub",
    hint: "Apri Staff Hub per la gestione operativa del personale",
    icon: Users2,
    category: "staff",
  },
  {
    label: "Staff",
    to: "/admin/staff",
    hint: "Apri l'anagrafica persone e la sezione staff",
    icon: Users,
    category: "staff",
  },
  {
    label: "Turni",
    to: "/admin/staff/schedule",
    hint: "Apri turni e presenze del personale",
    icon: Calendar,
    category: "staff",
  },
  {
    label: "Audio AI",
    to: "/admin/ops-audio",
    hint: "Apri gli strumenti Audio AI operativi",
    icon: Mic,
    category: "staff",
  },

  // EVENTI
  {
    label: "Eventi",
    to: "/admin/events",
    hint: "Apri eventi e preventivi per richieste, schede e gestione evento",
    icon: Ticket,
    category: "events",
  },
  {
    label: "Clienti",
    to: "/admin/customers",
    hint: "Apri clienti e anagrafica relazioni",
    icon: Users,
    category: "events",
  },
  {
    label: "Menu",
    to: "/admin/menu",
    hint: "Apri i menu del locale",
    icon: UtensilsCrossed,
    category: "events",
  },
  {
    label: "Marketing",
    to: "/admin/marketing",
    hint: "Apri marketing e comunicazioni",
    icon: Mail,
    category: "events",
  },
];

export const QUICK_COMMANDS: QuickCommand[] = [
  {
    label: "Oggi",
    cmd: "Fammi un riepilogo operativo di oggi: prenotazioni, arrivi, carico sala e criticità. Parti dalle cose più urgenti.",
    preMessage: "Ti preparo il riepilogo operativo di oggi…",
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
    cmd: "Dammi una fotografia della sala adesso: arrivi vicini, carico per area, eventuali tempi critici e punti di attenzione immediati.",
    preMessage: "Ti preparo la fotografia della sala…",
    icon: LayoutGrid,
  },
];