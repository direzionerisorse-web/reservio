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
    hint: "Leggi subito le prenotazioni operative della giornata",
    icon: Clock,
    category: "reservations",
  },
  {
    label: "Calendario",
    to: "/admin/calendar",
    hint: "Controlla il carico prenotazioni nei prossimi giorni",
    icon: CalendarDays,
    category: "reservations",
  },
  {
    label: "Nuova prenotazione",
    to: "/admin/reservations/manage",
    hint: "Inserisci una nuova prenotazione",
    icon: Sparkles,
    category: "reservations",
  },
  {
    label: "Archivio",
    to: "/admin/reservations",
    hint: "Cerca storico e prenotazioni passate",
    icon: ClipboardList,
    category: "reservations",
  },
  {
    label: "Check-in",
    to: "/admin/checkin",
    hint: "Gestisci arrivi, accoglienza e reception",
    icon: CheckCircle2,
    category: "reservations",
  },
  {
    label: "Tavoli",
    to: "/admin/tables/advanced-page",
    hint: "Controlla la sala e l’assegnazione tavoli",
    icon: Zap,
    category: "reservations",
  },

  // SERVIZIO
  {
    label: "Inizio servizio",
    to: "/admin/service/start",
    hint: "Apri i controlli di avvio servizio",
    icon: Rocket,
    category: "service",
  },
  {
    label: "Centro controllo",
    to: "/admin/cockpit-live",
    hint: "Leggi la situazione live del ristorante",
    icon: LayoutGrid,
    category: "service",
  },
  {
    label: "Direttore",
    to: "/admin/director",
    hint: "Apri priorità e letture operative",
    icon: ClipboardList,
    category: "service",
  },
  {
    label: "Fine servizio",
    to: "/admin/service/end",
    hint: "Chiudi il turno con i controlli finali",
    icon: MoonStar,
    category: "service",
  },

  // CONTROLLO
  {
    label: "Dashboard",
    to: "/admin",
    hint: "Torna al quadro generale del locale",
    icon: LayoutDashboard,
    category: "control",
  },
  {
    label: "Analytics",
    to: "/admin/analytics",
    hint: "Leggi andamento e performance",
    icon: TrendingUp,
    category: "control",
  },
  {
    label: "AI Analytics",
    to: "/admin/ai-analytics",
    hint: "Apri insight e letture avanzate",
    icon: Sparkles,
    category: "control",
  },
  {
    label: "Manuale",
    to: "/admin/docs",
    hint: "Consulta procedure e guida operativa",
    icon: BookOpen,
    category: "control",
  },

  // STAFF
  {
    label: "Staff Hub",
    to: "/admin/staff/hub",
    hint: "Apri la vista operativa del personale",
    icon: Users2,
    category: "staff",
  },
  {
    label: "Staff",
    to: "/admin/staff",
    hint: "Controlla persone, ruoli e anagrafiche",
    icon: Users,
    category: "staff",
  },
  {
    label: "Turni",
    to: "/admin/staff/schedule",
    hint: "Controlla turni e coperture",
    icon: Calendar,
    category: "staff",
  },
  {
    label: "Audio AI",
    to: "/admin/ops-audio",
    hint: "Apri gli strumenti vocali operativi",
    icon: Mic,
    category: "staff",
  },

  // EVENTI
  {
    label: "Eventi",
    to: "/admin/events",
    hint: "Segui richieste evento e preventivi",
    icon: Ticket,
    category: "events",
  },
  {
    label: "Clienti",
    to: "/admin/customers",
    hint: "Consulta contatti, storico e relazione cliente",
    icon: Users,
    category: "events",
  },
  {
    label: "Menu",
    to: "/admin/menu",
    hint: "Apri e controlla i menu del locale",
    icon: UtensilsCrossed,
    category: "events",
  },
  {
    label: "Marketing",
    to: "/admin/marketing",
    hint: "Apri comunicazioni e iniziative clienti",
    icon: Mail,
    category: "events",
  },
];

export const QUICK_COMMANDS: QuickCommand[] = [
  {
    label: "Riepilogo oggi",
    cmd: "Fammi un riepilogo operativo di oggi. Voglio prima le priorità, poi prenotazioni, arrivi, carico sala e criticità.",
    preMessage: "Ti preparo il riepilogo operativo di oggi…",
    icon: CalendarDays,
  },
  {
    label: "Prenotazioni giorno",
    cmd: "Dammi le prenotazioni del giorno in modo ordinato con orario, nome, pax, area, stato e note importanti. Chiudi con totale prenotazioni e totale coperti.",
    preMessage: "Recupero le prenotazioni del giorno…",
    icon: ClipboardList,
  },
  {
    label: "Pax per area",
    cmd: "Dammi i pax previsti oggi divisi per area. Voglio una lettura breve e operativa con eventuali squilibri o punti di attenzione.",
    preMessage: "Controllo i pax per area…",
    icon: Users,
  },
  {
    label: "Prenotazioni per area",
    cmd: "Dammi il numero di prenotazioni del giorno per area, con una lettura rapida del carico zona per zona.",
    preMessage: "Controllo le prenotazioni per area…",
    icon: LayoutGrid,
  },
  {
    label: "Criticità",
    cmd: "Controlla se oggi ci sono ritardi, tavoli in attesa o prenotazioni che richiedono attenzione immediata. Se trovi criticità, dimmi prima quelle.",
    preMessage: "Controllo eventuali criticità operative…",
    icon: AlertTriangle,
  },
  {
    label: "Arrivi 30 min",
    cmd: "Ho arrivi nei prossimi 30 minuti? Dammi una lista breve con orario, nome, pax e note importanti.",
    preMessage: "Controllo i prossimi arrivi…",
    icon: Clock3,
  },
  {
    label: "Sala adesso",
    cmd: "Fammi una fotografia operativa della sala adesso. Voglio arrivi vicini, carico per area, eventuali tempi critici e punti di attenzione immediati.",
    preMessage: "Ti preparo la fotografia della sala…",
    icon: LayoutGrid,
  },
];