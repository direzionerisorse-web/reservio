export type CuratedChapterGuide = {
  routeHint?: string;
  sidebarPath?: string;
  purpose?: string;
  usage?: string[];
  checks?: string[];
  avoid?: string[];
  searchHints?: string[];
  toneHint?: string;
};

export const CURATED_GUIDE_BY_CHAPTER: Partial<Record<string, CuratedChapterGuide>> = {
  "how-to-use-this-guide": {
    routeHint: "Manuale operativo / AI Docs",
    sidebarPath: "Manuale / guida interna",
    purpose:
      "Spiegare come usare il manuale del locale in modo pratico, seguendo l’ordine giusto: prima il set-up, poi il lavoro reale del ristorante.",
    usage: [
      "Usa questa guida come riferimento pratico per capire dove cliccare, cosa compilare e cosa controllare prima di passare alla schermata successiva.",
      "Prima chiudi bene impostazioni, aree, tavoli e staff. Poi passi a prenotazioni, check-in, controllo della sala e direzione.",
      "Aggiorna il manuale ogni volta che una procedura del locale diventa più chiara o più stabile.",
    ],
    checks: [
      "Controlla sempre se il locale sta ancora lavorando con dati provvisori.",
      "Verifica che il manuale usi i nomi veri delle pagine e la lingua reale del locale.",
    ],
    avoid: [
      "Non usare il gestionale troppo a lungo con impostazioni provvisorie.",
      "Non trasformare il manuale in testo tecnico da sviluppo.",
    ],
    searchHints: ["manuale", "guida interna", "ai docs", "come usare", "ordine corretto"],
    toneHint: "Guida introduttiva pratica, chiara e non tecnica.",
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
    searchHints: ["setup iniziale", "wizard impostazioni", "configurazione locale", "aree", "orari", "branding"],
    toneHint: "Set-up serio e definitivo, non provvisorio.",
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
    searchHints: ["gestisci aree", "aree cliente", "aree interne", "visibilità pubblica"],
    toneHint: "Struttura del locale chiara e coerente con il lavoro reale.",
  },

  staff: {
    routeHint: "/admin/staff",
    sidebarPath: "Gestione -> Staff",
    purpose:
      "Creare l’anagrafica reale del personale del locale, collegando ogni persona al reparto giusto, alla figura corretta e alle eventuali aree consentite.",
    usage: [
      "Clicca Nuova persona e inserisci nome, contatto e dati base.",
      "Scegli il reparto corretto e poi la figura operativa corretta.",
      "Se una persona non lavora in tutto il locale, limita le aree consentite.",
      "Ricontrolla l’elenco finale per evitare doppioni o persone fuori reparto.",
    ],
    checks: [
      "Controlla che reparto e figura non siano confusi tra loro.",
      "Verifica stato attivo e aree consentite.",
      "Usa l’elenco per tenere pulita la struttura del team reale.",
    ],
    avoid: [
      "Non creare doppioni della stessa persona.",
      "Non usare il reparto come se fosse il ruolo.",
      "Non lasciare persone sospese o uscite ancora attive nel sistema.",
    ],
    searchHints: ["staff", "anagrafica personale", "reparti", "figure operative", "aree consentite"],
    toneHint: "Anagrafica del team concreta e pulita.",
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
    searchHints: ["staff hub", "coperture", "assenze", "squadra pronta", "reparti fragili"],
    toneHint: "Centro rapido per leggere la prontezza del team.",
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
    searchHints: ["turni", "presenze", "schedule", "copertura reparto", "preset"],
    toneHint: "Pianificazione operativa, non teorica.",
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
    searchHints: ["service orders", "ordine di servizio", "reparti", "istruzioni operative", "invio link"],
    toneHint: "Comunicazione reparto per reparto, corta e concreta.",
  },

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
    searchHints: ["prenotazioni", "calendario", "oggi", "nuova prenotazione", "archivio prenotazioni"],
    toneHint: "Gestione quotidiana del carico reale del locale.",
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
    searchHints: ["check-in", "reception", "arrivo cliente", "scanner qr", "lista del giorno"],
    toneHint: "Trasformare il previsto in reale.",
  },

  "dashboard-today": {
    routeHint: "/admin/dashboard/today / dashboard oggi se presente",
    sidebarPath: "Dashboard -> Oggi",
    purpose:
      "Avere una panoramica sintetica della giornata per capire subito il peso del servizio e la distribuzione del carico tra le aree.",
    usage: [
      "Apri Dashboard Oggi all’inizio del turno e quando la situazione cambia.",
      "Leggi i numeri principali in alto.",
      "Scendi sulle aree per capire dove si concentra il servizio.",
      "Usa questa vista prima di entrare nel dettaglio del Centro di Controllo.",
    ],
    checks: [
      "Controlla persone, confermate, attese e lista d’attesa.",
      "Guarda la distribuzione del carico per area.",
      "Usa questa schermata per avere un colpo d’occhio prima della regia live.",
    ],
    avoid: [
      "Non confondere panoramica e controllo operativo tavolo per tavolo.",
      "Non fermarti qui quando hai bisogno del dettaglio reale della sala.",
    ],
    searchHints: ["dashboard oggi", "panoramica giornata", "lista d'attesa", "carico area"],
    toneHint: "Colpo d'occhio prima della regia live.",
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
    searchHints: ["gestione tavoli", "stato sala", "tavoli occupati", "filtri area", "pannello laterale"],
    toneHint: "Console viva della sala, non mappa ferma.",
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
    searchHints: ["assegnazione tavoli", "collega prenotazione", "stato tavolo", "equilibrio sala"],
    toneHint: "Passaggio di servizio, non clic meccanico.",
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
    searchHints: ["piantina sala", "vista sala", "aree", "pressione zona", "tavoli in arrivo"],
    toneHint: "Lettura della sala come organismo vivo.",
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
    searchHints: ["centro di controllo", "cockpit live", "regia servizio", "pressione sala", "pannello laterale"],
    toneHint: "Cabina di regia del servizio in corso.",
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
    searchHints: ["direttore", "priorità", "segnalazioni operative", "schede priorità"],
    toneHint: "Lettura alta della giornata, non micro-gestione cieca.",
  },

  "service-start-end": {
    routeHint: "/admin/service/start / /admin/service/end",
    sidebarPath: "Servizio -> Inizio servizio / Fine servizio",
    purpose:
      "Guidare apertura e chiusura del servizio in modo ordinato, lasciando stato chiaro, note utili e continuità tra un turno e l’altro.",
    usage: [
      "A inizio servizio controlla Dashboard Oggi, Staff Hub e Centro di Controllo prima di partire.",
      "Se ci sono eventi o reparti coinvolti, prepara i Service Orders e fai un briefing breve ma chiaro.",
      "A fine servizio verifica che tavoli, arrivi, note e task aperti siano allineati.",
      "Lascia il sistema pulito e una traccia utile per il turno successivo o per il giorno dopo.",
    ],
    checks: [
      "Controlla carico previsto, coperture staff e stato sala prima di partire.",
      "Verifica che a fine servizio non restino tavoli, note o attività in sospeso senza presa in carico.",
      "Usa questi passaggi per costruire memoria utile del locale.",
    ],
    avoid: [
      "Non iniziare il servizio senza aver allineato squadra, tavoli e priorità.",
      "Non chiudere il servizio solo a sensazione.",
      "Non lasciare criticità importanti senza una traccia scritta.",
    ],
    searchHints: ["inizio servizio", "fine servizio", "apertura", "chiusura turno", "continuità turno"],
    toneHint: "Apertura e chiusura ordinate, senza lasciare sporco operativo.",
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
    searchHints: ["briefing", "debrief", "memoria operativa", "allineamento squadra"],
    toneHint: "Breve, concreto, utile al turno successivo.",
  },

  "events-and-quotes": {
    routeHint: "/admin/events / /admin/events/manage / percorsi eventi e preventivi",
    sidebarPath: "Eventi -> richieste / preventivi / schede evento / menu",
    purpose:
      "Gestire le richieste più strutturate del cliente, collegando parte commerciale, organizzazione del locale e lavoro dei reparti.",
    usage: [
      "Parti dalla richiesta cliente e valuta se aprire un preventivo o una scheda evento.",
      "Collega area, orario, pax, menu e note operative.",
      "Usa questo blocco per far dialogare eventi, turni, tavoli e service orders.",
      "Mantieni il flusso ordinato dal primo contatto fino al giorno dell’evento.",
    ],
    checks: [
      "Controlla tipo evento, numero ospiti, area coinvolta e impatto sul servizio del locale.",
      "Verifica che menu, note e reparti siano coerenti con la struttura dell’evento.",
      "Usa questo modulo per evitare che le informazioni restino sparse.",
    ],
    avoid: [
      "Non trattare un evento come semplice prenotazione grande.",
      "Non lasciare scollegati menu, turni, reparti e orari.",
      "Non promettere operatività già definita se il flusso è ancora in preparazione.",
    ],
    searchHints: ["eventi", "preventivi", "scheda evento", "menu evento", "impatto sul servizio"],
    toneHint: "Flusso commerciale e operativo collegati.",
  },

  "reorders-and-purchase-sheet": {
    routeHint: "/admin/reorders / foglio acquisti / link reparti",
    sidebarPath: "Riordini / Foglio acquisti",
    purpose:
      "Raccogliere le mancanze dei reparti in modo ordinato senza obbligare tutti a usare l’intero gestionale.",
    usage: [
      "Invia il link di riordino al reparto o al responsabile quando deve segnalare ciò che manca.",
      "Lascia che il reparto compili solo quello che serve davvero.",
      "Raccogli le richieste separate per reparto e poi leggile nel foglio consolidato.",
      "Usa il consolidato per controllo, stampa o invio operativo.",
    ],
    checks: [
      "Controlla che le richieste siano chiare e separate per reparto.",
      "Verifica che il consolidato finale sia leggibile e pronto per controllo o acquisto.",
      "Usa questo flusso per togliere caos da messaggi sparsi e richieste a voce.",
    ],
    avoid: [
      "Non lasciare che le mancanze restino disperse tra telefono, chat e memoria.",
      "Non costringere i reparti a usare tutto il sistema se per loro basta un flusso semplice.",
    ],
    searchHints: ["riordini", "foglio acquisti", "link reparti", "consolidato reparto"],
    toneHint: "Togliere caos alle richieste materiali.",
  },

  "assistant-audio-docs": {
    routeHint: "/assistant / /admin/docs / microfono / ai docs",
    sidebarPath: "Assistente / Audio AI / AI Docs",
    purpose:
      "Usare l’intelligenza artificiale come supporto al metodo del locale, per recuperare procedure, chiarire passaggi e rendere più leggibile il lavoro vero del ristorante.",
    usage: [
      "Usa l’Assistente AI testuale per fare domande operative o recuperare procedure utili.",
      "Usa il microfono per dettare quando serve velocità, ma rileggi sempre prima dell’invio finale.",
      "Usa Audio AI per briefing e debrief vocali quando il flusso del locale lo richiede.",
      "Usa AI Docs per conservare procedure, regole interne e memoria utile del locale.",
    ],
    checks: [
      "Controlla che le domande siano chiare e orientate al lavoro reale del locale.",
      "Verifica che AI Docs contenga materiale utile e non testo generico.",
      "Usa l’AI come supporto al metodo, non come sostituto del metodo.",
    ],
    avoid: [
      "Non trattare l’AI come magia.",
      "Non riempire AI Docs di testo bello ma finto.",
      "Non inviare contenuti vocali o trascritti senza un controllo umano finale.",
    ],
    searchHints: ["assistente", "audio ai", "ai docs", "microfono", "manuale operativo ai"],
    toneHint: "Supporto al metodo, non scorciatoia magica.",
  },

  "go-live-daily-use": {
    routeHint: "go-live operativo / uso quotidiano del locale",
    sidebarPath: "Flusso generale del sistema",
    purpose:
      "Portare il locale online in modo ordinato e trasformare il sistema in metodo di lavoro quotidiano, non in un insieme di schermate sparse.",
    usage: [
      "Controlla che il wizard iniziale sia chiuso bene prima di partire davvero.",
      "Verifica aree, tavoli, staff e turni prima del go-live.",
      "Fai almeno una prova completa su prenotazione, check-in e controllo tavoli.",
      "Usa Dashboard Oggi e Centro di Controllo come base della giornata operativa.",
      "Aggiorna il manuale ogni volta che una procedura del locale diventa più chiara.",
    ],
    checks: [
      "Controlla che il set-up non sia rimasto a metà.",
      "Verifica che il locale stia usando il sistema come metodo di lavoro e non come insieme di moduli isolati.",
      "Usa il go-live per partire bene, non per aspettare la perfezione assoluta.",
    ],
    avoid: [
      "Non andare online in modo confuso.",
      "Non rimandare per mesi la pulizia del set-up iniziale.",
      "Non lasciare il sistema scollegato dal lavoro vero del locale.",
    ],
    searchHints: ["go-live", "uso quotidiano", "metodo di lavoro", "partenza locale"],
    toneHint: "Sistema come metodo quotidiano, non raccolta di schermate.",
  },

  haccp: {
    routeHint: "/admin/haccp",
    sidebarPath: "HACCP",
    purpose:
      "Controllare lo stato dei controlli HACCP del locale, mantenendo lettura chiara di ciò che è stato fatto, di ciò che manca e di ciò che richiede attenzione.",
    usage: [
      "Usa questa parte per leggere rapidamente controlli completati, mancanti o da riprendere.",
      "Collega la lettura HACCP ai momenti di inizio servizio e fine servizio quando il flusso del locale lo richiede.",
      "Usa la schermata per mantenere ordine nei controlli, non solo per registrare numeri.",
    ],
    checks: [
      "Controlla se ci sono elementi mancanti, in ritardo o fuori attenzione.",
      "Verifica che i controlli importanti risultino davvero registrati.",
      "Usa il blocco HACCP per sapere se il servizio parte o chiude con punti aperti da seguire.",
    ],
    avoid: [
      "Non trattare HACCP come formalità scollegata dal lavoro reale del locale.",
      "Non considerare chiuso un controllo se non risulta registrato chiaramente.",
      "Non inventare azioni o dettagli di pagina non ancora confermati dal materiale reale.",
    ],
    searchHints: ["haccp", "controlli mancanti", "fuori attenzione", "inizio servizio", "fine servizio"],
    toneHint: "Controlli reali, non rituale burocratico.",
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
    searchHints: ["clienti", "rubrica", "storico cliente", "contatti", "abitudini"],
    toneHint: "Memoria relazionale del locale.",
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
    searchHints: ["pos", "cassa", "conto", "pagamento", "rilascio tavolo"],
    toneHint: "Chiusura ordinata del tavolo.",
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
    searchHints: ["notifiche", "canali interni", "avvisi rapidi", "responsabili", "direttore"],
    toneHint: "Messaggio giusto, alla persona giusta.",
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
    searchHints: ["analytics", "andamento locale", "confronti storici", "indicatori direzione"],
    toneHint: "Numeri al servizio delle decisioni, non numeri per i numeri.",
  },

  "giornata-operativa-del-ristoratore": {
    routeHint: "flusso trasversale del sistema",
    sidebarPath: "Uso quotidiano del locale",
    purpose:
      "Leggere la giornata del ristorante come un flusso unico, dall’apertura alla chiusura, usando il sistema nel momento giusto e nel modo giusto.",
    usage: [
      "Parti dal controllo iniziale di Dashboard Oggi, Staff Hub e stato generale del servizio.",
      "Passa poi a prenotazioni, arrivi e controllo della sala quando il locale entra nel vivo.",
      "Usa Centro di Controllo e Direttore durante i momenti di pressione o quando serve una lettura più alta della giornata.",
      "Chiudi bene il servizio lasciando traccia utile, note e ordine per il giorno dopo.",
    ],
    checks: [
      "Controlla che ogni fase della giornata lasci il sistema allineato alla realtà del locale.",
      "Verifica che il passaggio tra previsto, reale e memoria utile sia chiaro.",
    ],
    avoid: [
      "Non usare le schermate come moduli isolati senza un filo di lavoro quotidiano.",
      "Non lasciare che la giornata resti solo nella testa delle persone.",
    ],
    searchHints: ["giornata operativa", "flusso unico", "apertura", "servizio", "chiusura"],
    toneHint: "Il sistema come giornata viva del locale.",
  },
};

function pushListSection(lines: string[], title: string, items?: string[]) {
  const clean = Array.isArray(items)
    ? items.map((x) => String(x || "").trim()).filter(Boolean)
    : [];

  if (!clean.length) return;

  lines.push(title);
  for (const item of clean) lines.push(`- ${item}`);
}

export function buildCuratedGuideText(chapterId: string): string {
  const guide = CURATED_GUIDE_BY_CHAPTER[chapterId];
  if (!guide) return "";

  const lines: string[] = [];

  if (guide.routeHint) lines.push(`Route reale o attesa: ${guide.routeHint}`);
  if (guide.sidebarPath) lines.push(`Percorso sidebar: ${guide.sidebarPath}`);
  if (guide.purpose) lines.push(`A cosa serve: ${guide.purpose}`);
  if (guide.toneHint) lines.push(`Tono guida: ${guide.toneHint}`);

  pushListSection(lines, "Come si usa:", guide.usage);
  pushListSection(lines, "Cosa controllare:", guide.checks);
  pushListSection(lines, "Errori da evitare:", guide.avoid);
  pushListSection(lines, "Parole chiave operative:", guide.searchHints);

  return lines.join("\n").trim();
}