export type CuratedChapterGuide = {
  routeHint?: string;
  sidebarPath?: string;
  purpose?: string;
  usage?: string[];
  checks?: string[];
  avoid?: string[];
};

export const CURATED_GUIDE_BY_CHAPTER: Partial<Record<string, CuratedChapterGuide>> = {
  prenotazioni: {
    routeHint: "/admin/reservations / /admin/prenotazioni",
    sidebarPath: "Prenotazioni -> Calendario / Oggi / Nuova prenotazione / Archivio prenotazioni",
    purpose:
      "Gestire prenotazioni, calendario, giornata operativa, nuova prenotazione e storico con linguaggio pratico da ristoratore.",
    usage: [
      "Usa Calendario per leggere mese, settimana o lista e capire il carico del giorno.",
      "Usa Oggi per il colpo d’occhio operativo su persone, confermate, attese e distribuzione per area.",
      "Usa Nuova prenotazione per inserire manualmente una richiesta controllando prima orario, area e carico del giorno.",
      "Usa Archivio prenotazioni per rileggere giornate passate e recuperare storico clienti e coperti.",
    ],
    checks: [
      "Controlla sempre data, orario, area e stato prima di salvare.",
      "Guarda il carico del giorno per evitare squilibri di servizio.",
    ],
    avoid: [
      "Non promettere uno slot solo per accontentare il cliente se area e fascia non reggono.",
      "Non descrivere funzioni non certe come automazioni avanzate se non emergono chiaramente dal materiale.",
    ],
  },
  "checkin-reception": {
    routeHint: "/admin/checkin",
    sidebarPath: "Prenotazioni -> Check-in & Reception",
    purpose:
      "Registrare l’arrivo reale del cliente e separare bene ingresso, reception e passaggio alla sala.",
    usage: [
      "Apri la schermata di check-in dall’area Prenotazioni.",
      "Usa scanner QR o verifica nominativo secondo il flusso reale disponibile.",
      "Registra il check-in e controlla che compaia nella lista del giorno.",
    ],
    checks: [
      "Controlla che l’arrivo risulti davvero registrato nel riepilogo del giorno.",
      "Usa il check-in per allineare ingresso, tavoli e lettura del servizio.",
    ],
    avoid: ["Non trattare il check-in come semplice formalità."],
  },
  "gestione-tavoli": {
    routeHint: "/admin/tables/advanced-page",
    sidebarPath: "Prenotazioni -> Gestione tavoli",
    purpose:
      "Leggere la situazione reale della sala per aree e tavoli, con vista operativa e pannello laterale.",
    usage: [
      "Leggi in alto KPI, filtri e stato operativo generale.",
      "Usa i filtri area per concentrarti sulla zona che ti interessa.",
      "Clicca un tavolo per aprire dettagli e azioni nel pannello laterale.",
      "Usa la schermata come console operativa, non come semplice piantina statica.",
    ],
    checks: [
      "Controlla stato tavoli, prenotati in arrivo, offline o bloccati.",
      "Verifica coerenza tra area filtrata e tavoli mostrati.",
    ],
    avoid: [
      "Non descrivere questa pagina come semplice mappa di layout se il comportamento è realtime operativo.",
      "Non affermare che si possano creare o eliminare tavoli qui se il materiale non lo conferma chiaramente.",
    ],
  },
  "assegnazione-tavoli": {
    routeHint: "/admin/tables/advanced-page",
    sidebarPath: "Prenotazioni -> Gestione tavoli",
    purpose:
      "Assegnare un tavolo a una prenotazione e rimetterlo disponibile quando il flusso lo consente.",
    usage: [
      "Seleziona il tavolo dalla vista operativa.",
      "Apri il pannello laterale e usa solo le azioni realmente presenti.",
      "Collega il tavolo alla prenotazione corretta e ricontrolla area e stato.",
    ],
    checks: [
      "Verifica sempre che la prenotazione associata sia quella giusta.",
      "Controlla che lo stato del tavolo cambi davvero in modo coerente.",
    ],
    avoid: ["Non descrivere pulsanti o flussi non leggibili chiaramente dal materiale."],
  },
  "piantina-sala": {
    routeHint: "/admin/tables/advanced-page",
    sidebarPath: "Prenotazioni -> Gestione tavoli",
    purpose:
      "Visualizzare la sala come griglia operativa dei tavoli, con aree, stato realtime e pannello laterale.",
    usage: [
      "Apri Gestione tavoli e usa la vista principale della sala.",
      "Filtra per area quando vuoi isolare una zona del locale.",
      "Clicca un tavolo per leggerne i dettagli e usare le azioni rapide presenti.",
    ],
    checks: [
      "Controlla tavoli visibili, occupati, prenotati in arrivo e bloccati.",
      "Verifica che la lettura della sala corrisponda all’area selezionata.",
    ],
    avoid: [
      "Non scrivere che qui si creano o eliminano tavoli se il materiale non lo dimostra.",
      "Non chiamarla semplice piantina statica se la pagina è una console operativa realtime.",
    ],
  },
  "cockpit-control-center": {
    routeHint: "/admin/cockpit-live",
    sidebarPath: "Dashboard -> Centro di Controllo",
    purpose:
      "Usare la cabina di regia operativa del servizio per leggere tavoli, aree, stato sala, pressione e pannello operatore.",
    usage: [
      "Leggi in alto i numeri principali del servizio.",
      "Scendi sulle aree e osserva tavolo per tavolo.",
      "Quando selezioni un tavolo, usa il pannello laterale per dettagli e azioni rapide reali.",
    ],
    checks: [
      "Controlla aree, pressione del servizio e stato tavoli.",
      "Usa i filtri per pulire la lettura quando la sala è piena.",
    ],
    avoid: ["Non ridurre il Cockpit a semplice dashboard riassuntiva se la pagina è operativa e realtime."],
  },
  "ai-director": {
    routeHint: "/admin/director",
    sidebarPath: "Dashboard -> Direttore",
    purpose:
      "Leggere segnalazioni operative, priorità e dettaglio di supporto per capire dove intervenire prima.",
    usage: [
      "Apri Direttore dalla sidebar.",
      "Filtra per vista, stato o priorità se i volumi sono alti.",
      "Apri il dettaglio della segnalazione per capire il contesto operativo.",
    ],
    checks: ["Concentrati prima su segnalazioni nuove e ad alta priorità."],
    avoid: ["Non presentare il Direttore come sostituto del manager."],
  },
  "staff-hub": {
    routeHint: "/admin/staff/hub",
    sidebarPath: "Gestione -> Staff Hub",
    purpose:
      "Avere il centro rapido del personale con accesso a staff, turni, service orders e lettura operativa del giorno.",
    usage: [
      "Controlla i numeri rapidi in alto.",
      "Apri Anagrafica Staff, Schedule o Service Orders in base al bisogno.",
      "Usa questa schermata prima del briefing.",
    ],
    checks: ["Verifica coperture, assenze e prontezza dei reparti."],
  },
  "turni-presenze": {
    routeHint: "/admin/staff/schedule",
    sidebarPath: "Gestione -> Turni & Presenze",
    purpose:
      "Distribuire il personale reparto per reparto sulla settimana e preparare la copertura del servizio.",
    usage: [
      "Scegli settimana o giorno.",
      "Apri il reparto da sistemare.",
      "Usa preset se hai schemi ricorrenti.",
      "Stampa quando serve una copia pulita.",
    ],
    checks: ["Guarda il servizio reale prima di compilare i turni."],
  },
  "ordine-di-servizio": {
    routeHint: "/admin/service-orders",
    sidebarPath: "Gestione -> Service Orders",
    purpose:
      "Mandare ordini chiari ai reparti con riferimento servizio, area, pax e note operative.",
    usage: [
      "Compila i dati principali del servizio.",
      "Scrivi una nota generale solo se serve a tutti.",
      "Personalizza poi reparto per reparto.",
    ],
    checks: ["Controlla bene i reparti critici come Bar, Cucina, Pizzeria e Sala."],
  },
};

export function buildCuratedGuideText(chapterId: string): string {
  const guide = CURATED_GUIDE_BY_CHAPTER[chapterId];
  if (!guide) return "";

  const lines: string[] = [];

  if (guide.routeHint) lines.push(`Route reale o attesa: ${guide.routeHint}`);
  if (guide.sidebarPath) lines.push(`Percorso sidebar: ${guide.sidebarPath}`);
  if (guide.purpose) lines.push(`A cosa serve: ${guide.purpose}`);

  if (guide.usage?.length) {
    lines.push("Come si usa:");
    for (const item of guide.usage) lines.push(`- ${item}`);
  }

  if (guide.checks?.length) {
    lines.push("Cosa controllare:");
    for (const item of guide.checks) lines.push(`- ${item}`);
  }

  if (guide.avoid?.length) {
    lines.push("Cosa non inventare / da evitare:");
    for (const item of guide.avoid) lines.push(`- ${item}`);
  }

  return lines.join("\n");
}