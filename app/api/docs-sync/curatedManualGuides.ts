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
      "Gestire il cuore del lavoro quotidiano del locale: calendario, giornata di oggi, nuova prenotazione e storico.",
    usage: [
      "Usa Calendario per leggere il ritmo del locale nel mese, nella settimana o in elenco.",
      "Usa Oggi per avere il colpo d’occhio operativo della giornata, con persone, confermate, attese e distribuzione per area.",
      "Usa Nuova prenotazione per inserire manualmente una richiesta cliente solo dopo aver controllato fascia oraria, area e carico del giorno.",
      "Usa Archivio prenotazioni per rileggere giornate passate, recuperare storico clienti e controllare il peso di servizi già svolti.",
    ],
    checks: [
      "Controlla sempre data, orario, area e stato della prenotazione prima di salvare.",
      "Guarda il carico del giorno e la distribuzione per area prima di confermare una nuova richiesta.",
      "Usa insieme Calendario e Oggi: il primo ti fa leggere il ritmo, il secondo il peso reale della giornata.",
    ],
    avoid: [
      "Non promettere un orario solo per accontentare il cliente se fascia, area o servizio non reggono.",
      "Non salvare una prenotazione senza aver controllato area e orario: l’errore si riflette subito su tavoli e sala.",
      "Non usare lo storico solo per cercare nomi: serve anche a capire andamento, carichi e abitudini del locale.",
    ],
  },

  "checkin-reception": {
    routeHint: "/admin/checkin",
    sidebarPath: "Prenotazioni -> Check-in & Reception",
    purpose:
      "Registrare l’arrivo reale del cliente e far passare il servizio da previsto a presente, tenendo allineati ingresso, sala e tavoli.",
    usage: [
      "Apri Check-in & Reception quando il cliente arriva.",
      "Usa Avvia scanner per leggere il QR oppure verifica il nominativo quando serve.",
      "Registra il check-in e controlla subito che compaia nella lista del giorno.",
      "Usa la schermata per separare bene accoglienza, ingresso e passaggio alla sala.",
    ],
    checks: [
      "Controlla che l’arrivo sia davvero registrato nella lista del giorno.",
      "Verifica coerenza tra check-in effettuato, tavoli e situazione reale della sala.",
      "Usa questa schermata quando vuoi sapere chi è arrivato davvero e non solo chi era atteso.",
    ],
    avoid: [
      "Non trattare il check-in come una formalità.",
      "Non lasciare arrivi non registrati: sporchi la lettura del servizio e dei tavoli.",
      "Non lavorare sul previsto quando puoi già lavorare sul reale.",
    ],
  },

  "gestione-tavoli": {
    routeHint: "/admin/tables/advanced-page",
    sidebarPath: "Prenotazioni -> Gestione tavoli",
    purpose:
      "Leggere la situazione reale della sala per aree e tavoli, con vista operativa e pannello laterale di controllo.",
    usage: [
      "Apri la schermata per leggere la sala area per area.",
      "Usa i filtri per isolare la zona che ti interessa quando il locale è pieno.",
      "Clicca un tavolo per aprire dettagli, note e azioni nel pannello laterale.",
      "Usa la vista come console operativa della sala, non come semplice mappa statica.",
    ],
    checks: [
      "Controlla tavoli liberi, occupati, prenotati in arrivo o non disponibili.",
      "Verifica che l’area filtrata corrisponda davvero ai tavoli mostrati.",
      "Controlla che ciò che leggi a schermo sia coerente con il lavoro reale della sala.",
    ],
    avoid: [
      "Non descrivere questa pagina come semplice piantina se il comportamento è operativo e vivo.",
      "Non usarla in modo passivo: il valore è nel controllo reale dei tavoli e dello stato sala.",
      "Non dare per certe azioni che il materiale non conferma chiaramente.",
    ],
  },

  "assegnazione-tavoli": {
    routeHint: "/admin/tables/advanced-page",
    sidebarPath: "Prenotazioni -> Gestione tavoli",
    purpose:
      "Collegare una prenotazione o un arrivo reale al tavolo corretto, mantenendo equilibrio della sala e lettura pulita del servizio.",
    usage: [
      "Seleziona il tavolo dalla vista operativa della sala.",
      "Apri il pannello laterale e usa le azioni disponibili per collegarlo alla prenotazione corretta.",
      "Controlla sempre area, numero persone e stato del tavolo prima di confermare l’assegnazione.",
      "Usa l’assegnazione tavolo come passaggio di servizio, non come gesto meccanico.",
    ],
    checks: [
      "Verifica che la prenotazione associata sia davvero quella giusta.",
      "Controlla che il tavolo sia compatibile con numero ospiti e area richiesta.",
      "Controlla che lo stato del tavolo cambi in modo coerente dopo l’assegnazione.",
    ],
    avoid: [
      "Non assegnare un tavolo solo perché è libero se rompe l’equilibrio della sala.",
      "Non lasciare tavoli assegnati alla prenotazione sbagliata.",
      "Non trattare l’assegnazione come separata dal check-in e dalla lettura live del servizio.",
    ],
  },

  "piantina-sala": {
    routeHint: "/admin/tables/advanced-page",
    sidebarPath: "Prenotazioni -> Gestione tavoli",
    purpose:
      "Visualizzare la sala come struttura viva del locale, con aree, tavoli e stato operativo leggibile a colpo d’occhio.",
    usage: [
      "Apri Gestione tavoli e usa la vista principale della sala per leggere la disposizione dei tavoli.",
      "Filtra per area quando vuoi concentrarti su una zona specifica del locale.",
      "Clicca i tavoli per leggere dettagli e usare azioni rapide presenti.",
      "Usa la piantina per capire come si muove la sala, non solo per vedere dove stanno i tavoli.",
    ],
    checks: [
      "Controlla tavoli occupati, in arrivo, da liberare o non disponibili.",
      "Verifica che la lettura della sala corrisponda all’area selezionata.",
      "Usa la piantina per vedere se la pressione si sta concentrando in una zona sola.",
    ],
    avoid: [
      "Non chiamarla semplice piantina statica se la pagina è una console operativa.",
      "Non scrivere che qui si creano o eliminano tavoli se il materiale non lo dimostra chiaramente.",
      "Non separare la lettura della sala dalla gestione vera del servizio.",
    ],
  },

  "cockpit-control-center": {
    routeHint: "/admin/cockpit-live",
    sidebarPath: "Dashboard -> Centro di Controllo",
    purpose:
      "Usare la cabina di regia operativa del servizio per leggere tavoli, aree, pressione della sala, note e dettagli del momento.",
    usage: [
      "Apri il Centro di Controllo quando il locale è vivo e vuoi fare regia vera del servizio.",
      "Leggi in alto i numeri principali della giornata.",
      "Scendi sulle aree e osserva tavolo per tavolo.",
      "Quando selezioni un tavolo, usa il pannello laterale per dettagli, note e azioni rapide reali.",
      "Usa i filtri per pulire la lettura quando il volume in sala è alto.",
    ],
    checks: [
      "Controlla aree sotto pressione, stato tavoli e coerenza tra ciò che accade e ciò che leggi.",
      "Usa questa schermata quando vuoi capire dove si stringe il corridoio operativo.",
      "Verifica che note, stato sala e situazione tavoli siano allineati.",
    ],
    avoid: [
      "Non ridurre il Centro di Controllo a semplice lista tavoli.",
      "Non ignorare il pannello laterale: fa parte della regia del servizio.",
      "Non lavorare senza filtri quando la sala è molto carica.",
    ],
  },

  "ordine-di-servizio": {
    routeHint: "/admin/service-orders",
    sidebarPath: "Gestione -> Service Orders",
    purpose:
      "Mandare istruzioni chiare ai reparti su cosa fare, dove, per quando e con quali note operative.",
    usage: [
      "Compila prima i dati principali del servizio: giorno, causale, orario, area e pax.",
      "Scrivi una nota generale solo se serve davvero a tutti.",
      "Scendi poi nei blocchi reparto e scrivi solo ciò che serve a quel reparto specifico.",
      "Usa stampa o invio quando il flusso del reparto richiede testo condiviso o link dedicati.",
    ],
    checks: [
      "Controlla bene reparti sensibili come Bar, Cucina, Pizzeria e Sala.",
      "Verifica che area, pax e orario siano corretti prima dell’invio.",
      "Controlla che la nota generale non sostituisca le istruzioni reparto per reparto.",
    ],
    avoid: [
      "Non mandare muri di testo uguali per tutti.",
      "Non affidarti al passaparola quando ciò che conta può restare scritto.",
      "Non lasciare istruzioni vaghe nei reparti che reggono il servizio.",
    ],
  },

  pos: {
    routeHint: "/admin/pos / area cassa se presente",
    sidebarPath: "Modulo POS / Cassa",
    purpose:
      "Gestire conti, pagamenti e chiusura operativa del tavolo quando il flusso del locale passa anche da questa parte.",
    usage: [
      "Usa questa parte quando devi collegare ordine, conto e passaggio finale del tavolo.",
      "Controlla che il conto sia coerente con il tavolo e con lo stato del servizio.",
      "Usa il flusso cassa come chiusura ordinata, non come passaggio slegato dalla sala.",
    ],
    checks: [
      "Controlla che il tavolo e il conto siano allineati.",
      "Verifica che il passaggio finale del cliente non lasci tavoli bloccati nel sistema.",
    ],
    avoid: [
      "Non descrivere dettagli non confermati dal materiale reale della pagina.",
      "Non separare il momento conto dalla lettura reale della sala e del rilascio tavolo.",
    ],
  },

  clienti: {
    routeHint: "/admin/customers / area clienti se presente",
    sidebarPath: "Prenotazioni / Clienti",
    purpose:
      "Mantenere una rubrica clienti utile per storico, contatti e lettura più completa del rapporto con il locale.",
    usage: [
      "Usa l’elenco clienti per recuperare contatti, storico e informazioni utili ai servizi futuri.",
      "Rileggi le visite passate quando il cliente richiama o quando devi ricostruire abitudini e richieste.",
      "Usa questa sezione come memoria relazionale del locale, non solo come elenco nomi.",
    ],
    checks: [
      "Controlla che nome, telefono ed email siano puliti.",
      "Usa lo storico in modo utile, soprattutto per clienti abituali o servizi ricorrenti.",
    ],
    avoid: [
      "Non trattare la rubrica come semplice lista contatti senza memoria operativa.",
      "Non riempire il profilo cliente di note inutili o confuse.",
    ],
  },

  "staff-hub": {
    routeHint: "/admin/staff/hub",
    sidebarPath: "Gestione -> Staff Hub",
    purpose:
      "Avere il centro rapido del personale per leggere coperture, assenze, turni e accesso veloce agli strumenti della squadra.",
    usage: [
      "Apri Staff Hub prima del briefing o quando vuoi capire se la squadra è pronta davvero.",
      "Controlla i numeri rapidi: staff attivi, assegnazioni, presenti e assenze.",
      "Apri da qui Anagrafica Staff, Schedule o Service Orders in base al bisogno.",
      "Leggi il riquadro del Direttore per una sintesi più alta della giornata lato squadra.",
    ],
    checks: [
      "Verifica coperture, assenze e presenza delle figure chiave.",
      "Controlla che il lato personale sia pronto prima di entrare nel servizio.",
      "Usa questa schermata per leggere i reparti fragili prima che il problema emerga in sala.",
    ],
    avoid: [
      "Non usarlo solo come scorciatoia di navigazione.",
      "Non saltarlo quando la giornata richiede controllo vero della squadra.",
      "Non fermarti ai nomi: devi leggere la prontezza operativa.",
    ],
  },

  "turni-presenze": {
    routeHint: "/admin/staff/schedule",
    sidebarPath: "Gestione -> Turni & Presenze",
    purpose:
      "Distribuire il personale reparto per reparto sulla settimana in base al carico reale del servizio.",
    usage: [
      "Scegli settimana o giorno in base a come vuoi pianificare.",
      "Apri il reparto che devi sistemare.",
      "Controlla disponibilità e distribuzione delle persone sui giorni forti e deboli.",
      "Usa preset se hai schemi ricorrenti affidabili.",
      "Stampa quando ti serve una vista pulita per briefing o reparto.",
    ],
    checks: [
      "Verifica copertura minima prima di aggiungere rinforzi.",
      "Guarda prenotazioni, eventi e carico reale del servizio prima di chiudere i turni.",
      "Controlla se un turno che sembra pieno sulla carta è davvero solido nella pratica.",
    ],
    avoid: [
      "Non compilare i turni solo guardando i nomi.",
      "Non seguire l’abitudine se il servizio reale racconta altro.",
      "Non lasciare reparti fragili coperti solo in apparenza.",
    ],
  },

  "briefing-debrief": {
    routeHint: "/admin/ops/briefing / /admin/ops/debrief / service start-end flows",
    sidebarPath: "Operatività -> Briefing / Debrief / Inizio e Fine Servizio",
    purpose:
      "Allineare la squadra prima del servizio e lasciare memoria utile alla fine, evitando che tutto resti solo a voce.",
    usage: [
      "Usa il briefing per chiarire cosa succede oggi, chi fa cosa e quali punti meritano attenzione.",
      "Usa il debrief per lasciare traccia di problemi, ritardi, criticità o lezioni utili per i servizi futuri.",
      "Collega briefing e debrief alla giornata reale: prenotazioni, eventi, staff, note e criticità osservate.",
    ],
    checks: [
      "Controlla che il briefing sia breve ma concreto.",
      "Controlla che il debrief non si riduca a una sensazione generica su come è andata.",
      "Usa questi passaggi per costruire memoria utile del locale.",
    ],
    avoid: [
      "Non lasciare tutto al passaparola o alla memoria della persona più esperta.",
      "Non chiudere il servizio senza lasciare traccia di ciò che va ricordato.",
      "Non fare briefing solo formali e debrief senza punti chiari.",
    ],
  },

  "ai-director": {
    routeHint: "/admin/director",
    sidebarPath: "Dashboard -> Direttore",
    purpose:
      "Leggere segnalazioni operative, priorità e schede di supporto per capire dove intervenire prima durante la giornata.",
    usage: [
      "Apri Direttore quando vuoi una lettura più alta della giornata, non solo il colpo d’occhio operativo.",
      "Filtra le segnalazioni per vista, stato o priorità.",
      "Apri la scheda della segnalazione per capire il problema e valutare l’azione.",
      "Concentrati prima sulle segnalazioni nuove e ad alta priorità.",
    ],
    checks: [
      "Controlla priorità alte e segnali che possono crescere nel servizio.",
      "Verifica se certe criticità si ripresentano più volte.",
      "Usa questa schermata per non perdere segnali nel caos della giornata.",
    ],
    avoid: [
      "Non leggere tutto senza criterio.",
      "Non usare Direttore come sostituto del manager.",
      "Non trattare tutte le segnalazioni come se avessero lo stesso peso.",
    ],
  },

  notifiche: {
    routeHint: "canali interni / notifiche operative se configurate",
    sidebarPath: "Notifiche / canali interni",
    purpose:
      "Far arrivare avvisi e passaggi importanti alle persone giuste, senza disperdere il lavoro tra messaggi sparsi e memoria orale.",
    usage: [
      "Usa i canali interni quando il locale ha bisogno di avvisi rapidi e ordinati.",
      "Collega le notifiche a reparti, responsabili o direttore quando il flusso lo richiede davvero.",
      "Usale come supporto al lavoro, non come rumore aggiuntivo.",
    ],
    checks: [
      "Controlla che il messaggio arrivi alla persona giusta.",
      "Verifica che il canale scelto abbia senso per quel tipo di avviso.",
    ],
    avoid: [
      "Non trasformare ogni informazione in notifica.",
      "Non usare i canali interni al posto di una struttura operativa chiara.",
    ],
  },

  analytics: {
    routeHint: "/admin/analytics / dashboard di lettura se presente",
    sidebarPath: "Dashboard / Analytics",
    purpose:
      "Leggere andamento, numeri e riepiloghi del locale in modo utile alla direzione, senza perdere il contatto con il servizio reale.",
    usage: [
      "Usa Analytics quando vuoi rileggere l’andamento del locale oltre la singola giornata.",
      "Confronta coperti, giornate, aree o periodi quando devi capire se un andamento si ripete.",
      "Usa i numeri come supporto alle decisioni, non come lettura isolata dal lavoro reale.",
    ],
    checks: [
      "Controlla indicatori che aiutano davvero la direzione.",
      "Usa confronti storici per leggere abitudini, carichi e variazioni del locale.",
    ],
    avoid: [
      "Non trattare i numeri come verità assoluta senza contesto.",
      "Non confondere lettura analitica e gestione operativa del momento.",
    ],
  },

  "impostazioni-iniziali": {
    routeHint: "/admin/settings / wizard impostazioni",
    sidebarPath: "Impostazioni -> Generale / Orari / Aree / Team / Branding / Conferma",
    purpose:
      "Mettere il ristorante in piedi una volta sola e bene, creando fondamenta corrette per tutto il sistema.",
    usage: [
      "Parti da Generale per definire identità del locale, contatti, fuso orario, slug e capienza.",
      "Passa a Orari per costruire giorni di apertura e fasce coerenti col ritmo reale del servizio.",
      "Costruisci poi aree e tavoli con nomi veri del locale e coperti realistici.",
      "Prepara Team e inviti per il nucleo iniziale del locale.",
      "Chiudi con Branding e Conferma solo dopo aver controllato tutto.",
    ],
    checks: [
      "Controlla fuso orario, capienza globale e capienza per slot.",
      "Verifica che aree, tavoli e orari siano coerenti col lavoro vero del locale.",
      "Usa la checklist finale per non trascinarti errori in tutte le altre schermate.",
    ],
    avoid: [
      "Non chiudere il wizard in modo approssimativo.",
      "Non usare il sistema troppo a lungo con dati provvisori.",
      "Non gonfiare capienza e fasce orarie per riempire prima se poi il servizio non regge.",
    ],
  },

  "gestisci-aree": {
    routeHint: "/admin/areas / Gestisci Aree",
    sidebarPath: "Gestisci Aree",
    purpose:
      "Mantenere e correggere nel tempo la struttura del locale distinguendo bene aree cliente e aree interne.",
    usage: [
      "Apri Gestisci Aree quando devi modificare o controllare la struttura delle aree dopo il set-up iniziale.",
      "Rivedi una card area alla volta.",
      "Lascia visibili al pubblico le aree che servono a prenotazioni o eventi.",
      "Tieni interne e non visibili le aree che servono solo al lavoro del locale.",
    ],
    checks: [
      "Controlla visibilità pubblica e uso reale di ogni area.",
      "Rivedi tavoli e coperti quando fai modifiche strutturali.",
      "Assicurati che il sistema distingua bene lato cliente e lato interno.",
    ],
    avoid: [
      "Non trattare aree interne come sale prenotabili.",
      "Non modificare un’area senza ricontrollare poi tavoli e coperti.",
    ],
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
    lines.push("Errori da evitare:");
    for (const item of guide.avoid) lines.push(`- ${item}`);
  }

  return lines.join("\n");
}