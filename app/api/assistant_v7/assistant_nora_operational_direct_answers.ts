export type NoraOperationalDirectAnswerKind =
  | "service_crisis"
  | "mixed_role_trial"
  | "customer_table_tension"
  | "menu_margin_build"
  | "mixed_service_employment_boundary"
  | "event_birthday_plan"
  | "department_reorder"
  | "staff_shortage"
  | "off";

export type NoraOperationalDirectAnswer = {
  shouldUse: boolean;
  version: "N.operational.direct_answers.1";
  kind: NoraOperationalDirectAnswerKind;
  reason: string;
  answer: string | null;
  summary: string;
};

type MenuDirectContext = "pizzeria" | "degustazione" | "generic";

type DirectAnswerContext =
  | "menu"
  | "haccp_temperature"
  | "customer_complaint"
  | "briefing"
  | "event_birthday"
  | "bar_reorder"
  | "staff_shortage"
  | "director"
  | "generic";

type DirectTransformType =
  | "staff"
  | "printable"
  | "whatsapp"
  | "shorter"
  | "elegant"
  | "manager"
  | "priority";

type LastDirectAnswerContext = {
  context: DirectAnswerContext;
  createdAt: number;
};

let lastDirectAnswerContext: LastDirectAnswerContext | null = null;

function setLastDirectAnswerContext(context: DirectAnswerContext): void {
  lastDirectAnswerContext = { context, createdAt: Date.now() };
}

function getLastDirectAnswerContext(): LastDirectAnswerContext | null {
  if (!lastDirectAnswerContext) return null;

  const maxAgeMs = 20 * 60 * 1000;
  if (Date.now() - lastDirectAnswerContext.createdAt > maxAgeMs) {
    lastDirectAnswerContext = null;
    return null;
  }

  return lastDirectAnswerContext;
}

function normalizeOperationalDirectText(value: unknown): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, needles: string[]): boolean {
  return needles.some((needle) => text.includes(needle));
}

function hasPattern(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

function off(reason: string): NoraOperationalDirectAnswer {
  return {
    shouldUse: false,
    version: "N.operational.direct_answers.1",
    kind: "off",
    reason,
    answer: null,
    summary: "Nessuna risposta operativa diretta deterministica.",
  };
}

function on(
  kind: Exclude<NoraOperationalDirectAnswerKind, "off">,
  reason: string,
  answer: string,
  summary: string,
): NoraOperationalDirectAnswer {
  return {
    shouldUse: true,
    version: "N.operational.direct_answers.1",
    kind,
    reason,
    answer,
    summary,
  };
}

function buildServiceCrisisAnswer(): string {
  return [
    "Io qui farei cosi, subito:",
    "",
    '1. Vai tu, o mandi la persona piu calma, al tavolo 8: "Vi ho visti, ci penso io adesso."',
    "",
    "2. Non aspetti il cameriere in ritardo: copri tu il primo passaggio o assegni il tavolo a un altro cameriere libero.",
    "",
    "3. Dai una piccola attenzione controllata: acqua, pane, un assaggio semplice o almeno un tempo realistico. Niente promesse eleganti se non sei sicuro.",
    "",
    "4. Quando arriva il cameriere, non lo correggi in sala. Due parole fuori vista e un compito chiaro: recuperare tono, tempi e presenza.",
    "",
    '5. Dopo 5 minuti ripassi al tavolo: "Adesso va meglio?"',
    "",
    "Adesso l'obiettivo non e spiegare il ritardo: e far sentire il tavolo preso in carico.",
  ].join("\n");
}

function buildMixedRoleTrialAnswer(): string {
  return [
    "Io non gli darei tutta la sala stasera.",
    "",
    "Lo proverei, ma in modo controllato:",
    "",
    "1. Gli dai una zona limitata, non il comando completo della sala.",
    "",
    "2. Gli dici prima cosa osservi: tono con la squadra, priorita nei momenti caldi, capacita di decidere senza creare confusione.",
    "",
    "3. Tieni una persona esperta come paracadute, ma senza sminuirlo davanti agli altri.",
    "",
    "4. Se sbaglia, correggi fuori vista e gli lasci una seconda mossa chiara.",
    "",
    "5. Dopo il turno decidi, non durante il picco: guardi tenuta, lucidita e rispetto della squadra.",
    "",
    "Quindi si: prova vera, ma perimetro stretto. Stasera deve dimostrare materiale da responsabile, non ricevere gia tutta la responsabilita.",
  ].join("\n");
}

function buildCustomerTableTensionAnswer(): string {
  return [
    "Io qui non lo metterei in automatico allo stesso tavolo.",
    "",
    "Gli darei una risposta morbida ma guidata:",
    "",
    '"Ti tengo il tavolo migliore possibile, pero oggi ti metto leggermente piu comodo rispetto alla cucina, cosi stai meglio."',
    "",
    "La linea e questa:",
    "",
    "1. Rispetti la preferenza, ma non la trasformi in promessa cieca.",
    "",
    "2. Proteggi l'esperienza del cliente: se l'ultima volta li vicino si e lamentato, ripetere uguale e rischioso.",
    "",
    '3. Se insiste, glielo dici con calma: "L\'altra volta li vicino alla cucina non era stato ideale, preferisco sistemarti meglio."',
    "",
    "4. Internamente lo segnerei come preferenza condizionata: tavolo richiesto se non peggiora comfort, rumore o servizio.",
    "",
    "Non serve fare muro. Serve fargli sentire che lo conosci, ma che stai scegliendo per farlo stare meglio.",
  ].join("\n");
}

function buildMenuMarginAnswer(): string {
  return [
    "Ti preparo una prima traccia semplice e con margine buono:",
    "",
    "1. Antipasto",
    "Crostino caldo o piccolo flan di stagione con salsa semplice. Costa poco, si prepara prima e apre bene la cena.",
    "",
    "2. Primo",
    "Pasta fresca o risotto con una base comune gia pronta: crema di verdura, fondo leggero, formaggio o erba aromatica. Qui il margine di solito si costruisce bene.",
    "",
    "3. Secondo",
    "Taglio controllato e porzione precisa: pollo, maiale, baccala, uovo, legume nobile o una proposta vegetale fatta bene. Eviterei ingredienti costosi messi solo per fare scena.",
    "",
    "4. Contorno",
    "Verdura di stagione lavorata in modo furbo: arrosto, crema, insalata tiepida o chips. Deve riusare parte della linea.",
    "",
    "5. Dolce",
    "Dolce al cucchiaio: crema, mousse, panna cotta, tiramisu leggero o semifreddo. Alto controllo, buona resa, servizio veloce.",
    "",
    "Logica margine:",
    "- poche basi riutilizzate",
    "- preparazioni anticipabili",
    "- ingredienti costosi solo dove si vedono davvero",
    "- porzioni pesate",
    "- prezzo deciso dopo aver visto costi reali e numero portate",
    "",
    "Io lo venderei come menu snello, non come degustazione complicata. Per chiuderlo bene mi serve solo una scelta: carne, pesce o vegetariano?",
  ].join("\n");
}

function buildMixedServiceEmploymentBoundaryAnswer(): string {
  return [
    "Io separerei le due cose.",
    "",
    "Per stasera, se ti serve copertura, non gli darei subito un ruolo pieno: lo metterei affiancato a una persona solida, su una zona semplice e con compiti chiari.",
    "",
    "Mossa prudente adesso:",
    "1. niente responsabilita critica alla prima sera",
    "2. zona limitata",
    "3. una persona che lo osserva",
    "4. controllo dopo il primo momento caldo",
    "",
    "La parte assunzione la deciderei dopo il servizio, non nel picco. Li guardi puntualita, tono col cliente, tenuta sotto pressione e capacita di seguire istruzioni.",
    "",
    "Se poi vuoi ragionare su contratto, livello o costo, lo facciamo in una corsia separata con i dati giusti.",
  ].join("\n");
}

function buildPrintablePizzeriaFoodCostTable(): string {
  return [
    "Eccola. Tabella operativa pizzeria, pronta da compilare e stampare.",
    "",
    "TABELLA FOOD COST PIZZERIA",
    "Data: ____________________  Servizio: □ Pranzo  □ Cena",
    "Responsabile: ____________________",
    "",
    "| # | Pizza | Costo porzione € | Prezzo vendita € | Food cost % | Margine lordo € | Stato |",
    "|---|---|---:|---:|---:|---:|---|",
    "| 1 | Margherita del locale | | | | | □ ok  □ rivedere |",
    "| 2 | Marinara rinforzata | | | | | □ ok  □ rivedere |",
    "| 3 | Patate e rosmarino | | | | | □ ok  □ rivedere |",
    "| 4 | Zucchine e ricotta | | | | | □ ok  □ rivedere |",
    "| 5 | Salsiccia e cipolla | | | | | □ ok  □ rivedere |",
    "| 6 | Ortolana di stagione | | | | | □ ok  □ rivedere |",
    "| 7 | Bianca mortadella dosata | | | | | □ ok  □ rivedere |",
    "| 8 | Pizza del giorno | | | | | □ ok  □ rivedere |",
    "",
    "FORMULA",
    "Food cost % = Costo porzione ÷ Prezzo vendita × 100",
    "Target margine pizze base: 22–28%  |  Pizze immagine: fino a 35%",
    "",
    "REGOLE DI LINEA",
    "□ Pesare sempre mozzarella, proteine e topping costosi",
    "□ Almeno 3 pizze con food cost sotto il 28%",
    "□ Pizza del giorno: ingredienti da consumare o spingere",
    "□ Rivedere ogni settimana le voci fuori target",
    "",
    "Firma responsabile: ____________________________",
    "",
    "Quando inserisci i costi reali, dimmi i numeri e calcolo food cost e margine per ogni pizza.",
  ].join("\n");
}

function buildPrintableDegustazioneFoodCostTable(): string {
  return [
    "Eccola. Tabella operativa menu degustazione, pronta da compilare.",
    "",
    "TABELLA FOOD COST MENU DEGUSTAZIONE",
    "Data: ____________________  Servizio: □ Pranzo  □ Cena  □ Evento",
    "Responsabile: ____________________",
    "Portate: ____  Prezzo menu: € ____",
    "",
    "| # | Portata | Piatto | Costo porzione € | Food cost % | Stato |",
    "|---|---|---|---:|---:|---|",
    "| 1 | Antipasto | | | | □ ok  □ rivedere |",
    "| 2 | Primo | | | | □ ok  □ rivedere |",
    "| 3 | Secondo | | | | □ ok  □ rivedere |",
    "| 4 | Contorno | | | | □ ok  □ rivedere |",
    "| 5 | Dolce | | | | □ ok  □ rivedere |",
    "| — | Totale costo menu | | | | |",
    "",
    "FORMULA",
    "Food cost % portata = Costo porzione ÷ Prezzo menu × 100",
    "Food cost % totale = Somma costi ÷ Prezzo menu × 100",
    "Target menu degustazione: 28–33%",
    "",
    "REGOLE",
    "□ Ingredienti costosi solo dove il cliente li vede davvero",
    "□ Almeno 2 portate con food cost sotto il 25%",
    "□ Prezzo finale deciso dopo aver visto il totale costi",
    "□ Porzioni pesate, non a occhio",
    "",
    "Firma responsabile: ____________________________",
    "",
    "Dimmi i costi reali di ogni portata e chiudo il calcolo.",
  ].join("\n");
}

function buildPrintableGenericFoodCostTable(): string {
  return [
    "Eccola. Tabella food cost generica, adattabile a qualsiasi reparto.",
    "",
    "TABELLA FOOD COST",
    "Data: ____________________  Reparto: ____________________",
    "Responsabile: ____________________",
    "",
    "| # | Prodotto / Piatto | Ingredienti principali | Costo porzione € | Prezzo vendita € | Food cost % | Margine lordo € | Stato |",
    "|---|---|---|---:|---:|---:|---:|---|",
    "| 1 | | | | | | | □ ok  □ rivedere |",
    "| 2 | | | | | | | □ ok  □ rivedere |",
    "| 3 | | | | | | | □ ok  □ rivedere |",
    "| 4 | | | | | | | □ ok  □ rivedere |",
    "| 5 | | | | | | | □ ok  □ rivedere |",
    "| 6 | | | | | | | □ ok  □ rivedere |",
    "",
    "FORMULA",
    "Food cost % = Costo porzione ÷ Prezzo vendita × 100",
    "Margine lordo = Prezzo vendita − Costo porzione",
    "",
    "TARGET ORIENTATIVO",
    "□ Prodotti di margine: 22–28%",
    "□ Prodotti immagine: fino a 35%",
    "□ Rivedere ogni settimana le voci fuori target",
    "",
    "Firma responsabile: ____________________________",
    "",
    "Inserisci prodotti e costi reali, calcolo tutto.",
  ].join("\n");
}

function buildCustomerMenuMessage(context: MenuDirectContext): string {
  if (context === "pizzeria") {
    return [
      "Eccola in versione WhatsApp cliente.",
      "",
      "🍕 Ciao! Abbiamo preparato una linea pizzeria semplice, curata e pensata per valorizzare ingredienti buoni senza appesantire il menu.",
      "",
      "Le proposte principali sono:",
      "",
      "• Margherita del locale",
      "• Marinara rinforzata",
      "• Patate e rosmarino",
      "• Zucchine e ricotta",
      "• Salsiccia e cipolla",
      "• Ortolana di stagione",
      "• Bianca con mortadella dosata",
      "• Pizza del giorno",
      "",
      "La Pizza del giorno cambia in base agli ingredienti migliori disponibili e alle preparazioni fresche del servizio.",
      "",
      "Quando arrivi, se vuoi, ti consigliamo noi quella più adatta ai tuoi gusti.",
    ].join("\n");
  }

  if (context === "degustazione") {
    return [
      "Eccola in versione WhatsApp cliente.",
      "",
      "🍽️ Ciao! Abbiamo preparato un menu semplice e curato, pensato per valorizzare ingredienti buoni e mantenere una linea pulita dall’inizio alla fine.",
      "",
      "Le portate principali sono:",
      "",
      "• Antipasto del giorno",
      "• Primo con base di stagione",
      "• Secondo con porzione controllata e contorno coerente",
      "• Dolce al cucchiaio",
      "",
      "Il menu può cambiare in base agli ingredienti migliori disponibili e al servizio del giorno.",
      "",
      "Quando arrivi, se vuoi, ti consigliamo noi il percorso più adatto ai tuoi gusti.",
    ].join("\n");
  }

  return [
    "Eccola in versione WhatsApp cliente.",
    "",
    "🍴 Ciao! Abbiamo preparato una proposta semplice e curata, pensata per valorizzare ingredienti buoni senza complicare il servizio.",
    "",
    "L’idea è tenere pochi elementi chiari, ben fatti e facili da raccontare al tavolo.",
    "",
    "La proposta può cambiare in base alla stagione, agli ingredienti disponibili e al servizio del giorno.",
    "",
    "Quando arrivi, ti consigliamo noi la scelta più adatta ai tuoi gusti.",
  ].join("\n");
}

function buildStaffSimpleMenuVersion(context: MenuDirectContext): string {
  if (context === "pizzeria") {
    return [
      "Eccola in versione staff, più semplice.",
      "",
      "MENU PIZZERIA - LINEA OPERATIVA",
      "",
      "Obiettivo: vendere pizze buone, semplici da produrre e con margine pulito.",
      "",
      "1. Margherita del locale",
      "Pizza base da tenere sempre stabile. Deve uscire veloce e uguale ogni volta.",
      "",
      "2. Marinara rinforzata",
      "Costo basso, buona resa. Non caricare troppo capperi o olive.",
      "",
      "3. Patate e rosmarino",
      "Pizza di volume. Patate sottili, cottura controllata, niente eccessi di olio.",
      "",
      "4. Zucchine e ricotta",
      "Vegetariana semplice. Ricotta a ciuffi, non spalmata senza controllo.",
      "",
      "5. Salsiccia e cipolla",
      "Si vende bene, ma la salsiccia va pesata. Deve dare sapore, non coprire tutto.",
      "",
      "6. Ortolana di stagione",
      "Usare verdure già presenti in linea. Non deve diventare una pizza svuota-frigo disordinata.",
      "",
      "7. Bianca mortadella dosata",
      "Pizza immagine. Mortadella a uscita forno, quantità controllata.",
      "",
      "8. Pizza del giorno",
      "Da decidere prima del servizio. Serve a spingere ingredienti buoni o da consumare.",
      "",
      "Regola staff:",
      "ingredienti costosi sempre dosati, pizze semplici sempre curate, pizza del giorno spiegata bene al cliente.",
    ].join("\n");
  }

  if (context === "degustazione") {
    return [
      "Eccola in versione staff, più semplice.",
      "",
      "MENU CUCINA - LINEA OPERATIVA",
      "",
      "Obiettivo: portate buone, semplici da produrre, con margine pulito.",
      "",
      "1. Antipasto",
      "Preparazione anticipata. Deve uscire veloce e uguale ogni servizio.",
      "",
      "2. Primo",
      "Base comune riutilizzata. Non cambiare la ricetta durante il servizio.",
      "",
      "3. Secondo",
      "Grammatura precisa. La proteina va pesata, non data a occhio.",
      "",
      "4. Contorno",
      "Verdura di stagione già in linea. Deve sembrare pensato, non buttato.",
      "",
      "5. Dolce",
      "Porzionatura chiara. Preparazione anticipata, servizio veloce.",
      "",
      "Regola staff:",
      "porzioni pesate, niente varianti non approvate, dolce sempre pronto prima del servizio.",
    ].join("\n");
  }

  return [
    "Eccola in versione staff, più semplice.",
    "",
    "LINEA OPERATIVA MENU",
    "",
    "Obiettivo: tenere una proposta chiara, vendibile e sostenibile durante il servizio.",
    "",
    "1. Poche voci forti",
    "Meglio pochi piatti fatti bene che troppe proposte difficili da gestire.",
    "",
    "2. Ingredienti comuni",
    "Usare basi che tornano su più piatti, così cucina e magazzino restano più puliti.",
    "",
    "3. Costi controllati",
    "Gli ingredienti cari devono essere visibili al cliente, non nascosti dentro preparazioni confuse.",
    "",
    "4. Porzioni precise",
    "Niente porzioni a occhio sui piatti che pesano sul margine.",
    "",
    "5. Racconto semplice",
    "La sala deve sapere spiegare la proposta in poche parole.",
    "",
    "Regola staff:",
    "se una proposta non si riesce a spiegare bene e produrre bene durante il servizio, va semplificata.",
  ].join("\n");
}

function buildHaccpTemperatureAlertAnswer(): string {
  return [
    "Frigo fuori temperatura: agisci subito, in questo ordine.",
    "",
    "1. Verifica la temperatura reale: usa una sonda, non solo il display.",
    "",
    "2. Controlla cosa c'è dentro: i prodotti ad alto rischio vanno spostati subito in un altro frigo a temperatura corretta o in abbattitore.",
    "",
    "3. Documenta: annota ora, temperatura rilevata e azione fatta. Serve per il registro HACCP.",
    "",
    "4. Identifica la causa: porta lasciata aperta, guasto tecnico, sovraccarico. Non lasciare la questione sospesa.",
    "",
    "5. Se il frigo è guasto, chiama subito l'assistenza e avvisa il responsabile HACCP.",
    "",
    "6. Fino a quando il problema non è chiuso, quel frigo non si usa.",
    "",
    "Regola: il dubbio sulla catena del freddo non si risolve a occhio. Se non sei sicuro sulla tenuta dei prodotti, scarta.",
  ].join("\n");
}

function buildCustomerComplaintResponseAnswer(): string {
  return [
    "Eccola. Risposta al reclamo per attesa, con tono calmo e soluzione concreta.",
    "",
    "Versione al tavolo:",
    '"Mi dispiace per l\'attesa, non è quello che vogliamo per voi. Verifico subito e mi occupo io personalmente del resto della serata."',
    "",
    "Versione WhatsApp dopo la serata:",
    '"Buonasera, siamo dispiaciuti per l\'attesa di questa sera. Non è il servizio che vogliamo darvi. Se vuole, saremo felici di averla nuovamente ospite: scriviamo noi per la prossima prenotazione."',
    "",
    "Regola:",
    "- scuse brevi, senza giustificazioni lunghe",
    "- soluzione concreta, anche piccola",
    "- controllo finale: qualcuno torna al tavolo dopo 5 minuti",
  ].join("\n");
}

function buildBriefingPreServiceAnswer(): string {
  return [
    "Briefing pre-servizio. Leggilo in 30 secondi, poi vai.",
    "",
    "SITUAZIONE",
    "— Controlla prenotazioni aperte, coperti e fasce più cariche.",
    "— Segnala tavoli delicati: feste, bambini, clienti abituali, richieste particolari.",
    "— Verifica aree scoperte o punti critici già noti.",
    "",
    "SQUADRA",
    "— Chi copre sala, cucina, bar, accoglienza.",
    "— Chi è il riferimento se nasce un problema.",
    "— Eventuali assenze o sostituzioni last minute.",
    "",
    "TONO DEL SERVIZIO",
    "— Ritmo previsto: tranquillo / medio / carico.",
    "— Punti di attenzione: tavolo difficile, evento, cliente da gestire con cura.",
    "— Una sola regola da ricordare oggi: ____________________.",
    "",
    "CHIUSURA",
    "— Domande? Chi non ha capito qualcosa lo dice adesso, non durante il servizio.",
    "— Pronti. Si parte.",
  ].join("\n");
}

function buildBriefingByDepartmentAnswer(): string {
  return [
    "Briefing diviso per reparto. Un foglio per area, si legge in 20 secondi.",
    "",
    "SALA",
    "— Coperti previsti e fasce calde.",
    "— Tavoli da presidiare con attenzione.",
    "— Tono: ____________________.",
    "— Riferimento per i problemi: ____________________.",
    "",
    "CUCINA",
    "— Piatti del giorno e varianti.",
    "— Ingredienti da spingere o da non usare.",
    "— Tempi di uscita: rispettare l'ordine, niente fughe in avanti.",
    "— Riferimento: ____________________.",
    "",
    "BAR",
    "— Proposte del giorno e cocktail da spingere.",
    "— Eventuali mancanze o sostituzioni.",
    "— Riferimento: ____________________.",
    "",
    "REGOLA DEL TURNO",
    "Una sola cosa da tenere in testa oggi: ____________________.",
  ].join("\n");
}
function buildBirthdayEventPlanAnswer(): string {
  return [
    "Per 25 persone non allargherei troppo: farei una festa semplice, ordinata e facile da servire.",
    "",
    "Linea che userei:",
    "",
    "1. Formula chiara",
    "Meglio una proposta unica con 2 o 3 varianti controllate: adulti, bambini, eventuali intolleranze.",
    "",
    "2. Menu furbo",
    "Antipasti condivisi o aperitivo rinforzato, un primo o pizza/portata principale, torta gestita bene, bevande definite prima.",
    "",
    "3. Sala",
    "Un’area dedicata, tavolo torta già previsto, passaggio camerieri semplice e un responsabile unico per il cliente.",
    "",
    "4. Cucina",
    "Preparazioni anticipate, poche uscite, niente piatti che bloccano la linea. Per 25 persone il rischio non è il piatto: è il ritmo.",
    "",
    "5. Prezzo",
    "Io farei prezzo a persona, con cosa è incluso e cosa resta extra. Così eviti discussioni a fine festa.",
    "",
    "Prima mossa: bloccherei area, orario, formula menu e torta. Poi preparerei una scheda operativa per sala e cucina.",
  ].join("\n");
}

function buildBirthdayEventOpsSheetAnswer(): string {
  return [
    "Eccola. Scheda operativa festa, pronta per sala e cucina.",
    "",
    "SCHEDA OPERATIVA - COMPLEANNO 25 PERSONE",
    "",
    "Data: ____________________  Orario arrivo: ____________________",
    "Nome cliente: ____________________  Telefono: ____________________",
    "Persone: 25  Bambini: ____  Adulti: ____",
    "Area assegnata: ____________________",
    "Responsabile sala: ____________________",
    "Responsabile cucina: ____________________",
    "",
    "SALA",
    "□ Area preparata prima dell’arrivo",
    "□ Tavolo torta previsto",
    "□ Tavolo regali / appoggio previsto",
    "□ Sedute bambini controllate",
    "□ Referente cliente identificato",
    "□ Timing torta concordato",
    "□ Bevande extra spiegate prima",
    "",
    "CUCINA",
    "□ Menu confermato",
    "□ Intolleranze / allergie verificate",
    "□ Preparazioni anticipate",
    "□ Uscite principali programmate",
    "□ Torta gestita con sala",
    "□ Extra non previsti da confermare prima di uscire",
    "",
    "TIMING",
    "Arrivo ospiti: ____",
    "Prima uscita: ____",
    "Portata principale: ____",
    "Torta: ____",
    "Chiusura prevista: ____",
    "",
    "NOTE CLIENTE",
    "____________________________________________________________",
    "____________________________________________________________",
    "",
    "Regola: una persona parla col cliente, non cinque. La festa deve sembrare semplice anche quando dietro è organizzata.",
  ].join("\n");
}

function buildBirthdayEventCustomerWhatsappAnswer(): string {
  return [
    "Eccola in versione WhatsApp cliente.",
    "",
    "Ciao! Per il compleanno da 25 persone io imposterei una formula semplice e ordinata, così la festa resta piacevole e il servizio scorre bene.",
    "",
    "Ti proporrei:",
    "• area dedicata o tavoli vicini",
    "• menu concordato prima",
    "• gestione torta e momento auguri",
    "• bevande incluse o extra definite in anticipo",
    "• attenzione a bambini, allergie o richieste particolari",
    "",
    "Per chiuderla bene mi servono solo questi dati:",
    "1. data e orario",
    "2. numero adulti e bambini",
    "3. torta portata da voi o preparata da noi",
    "4. eventuali allergie o intolleranze",
    "",
    "Da lì ti preparo una proposta chiara con cosa è incluso e prezzo a persona.",
  ].join("\n");
}

function buildBirthdayEventStaffVersionAnswer(): string {
  return [
    "Versione staff, semplice.",
    "",
    "COMPLEANNO 25 PERSONE - COSA TENERE IN TESTA",
    "",
    "SALA",
    "1. Un solo referente parla col cliente.",
    "2. Area pronta prima dell’arrivo.",
    "3. Torta e auguri non si improvvisano: orario concordato.",
    "4. Bambini, passeggini e regali vanno gestiti subito.",
    "",
    "CUCINA",
    "1. Menu semplice, poche uscite.",
    "2. Preparazioni anticipate.",
    "3. Allergie e intolleranze controllate prima.",
    "4. Extra solo se confermati dal responsabile.",
    "",
    "Regola del servizio:",
    "la festa deve sembrare fluida. Se qualcosa cambia, sala e cucina si parlano prima, non davanti al cliente.",
  ].join("\n");
}

function buildBarWeekendReorderAnswer(): string {
  return [
    "Per il bar prima del weekend partirei dalle cose che ti bloccano il servizio, non da una lista infinita.",
    "",
    "RIORDINO BAR - PRIMA DEL WEEKEND",
    "",
    "Urgente da controllare:",
    "1. Acqua naturale e frizzante",
    "2. Bibite principali",
    "3. Birre più vendute",
    "4. Vino al calice / bollicine",
    "5. Caffè, latte, zucchero, bicchieri e tovagliolini",
    "",
    "Aperitivo e servizio:",
    "1. Ghiaccio",
    "2. Agrumi",
    "3. Toniche e soda",
    "4. Bitter, vermouth, gin base",
    "5. Patatine, olive, snack o accompagnamenti",
    "",
    "Da verificare:",
    "1. Scorte magazzino reale",
    "2. Prodotti aperti",
    "3. Scadenze corte",
    "4. Extra per eventi o tavoli grandi",
    "",
    "Io farei così: prima blocchi le mancanze che fermano il servizio, poi sistemi le cose di immagine. Il weekend si perde più spesso per ghiaccio, acqua, birra e bicchieri che per prodotti speciali.",
  ].join("\n");
}

function buildBarReorderStaffAnswer(): string {
  return [
    "Versione per i ragazzi.",
    "",
    "RIORDINO BAR - CONTROLLO VELOCE",
    "",
    "□ Acqua naturale",
    "□ Acqua frizzante",
    "□ Bibite principali",
    "□ Birre più vendute",
    "□ Vino al calice",
    "□ Bollicine",
    "□ Ghiaccio",
    "□ Agrumi",
    "□ Toniche / soda",
    "□ Caffè / latte / zucchero",
    "□ Bicchieri",
    "□ Tovagliolini",
    "□ Snack aperitivo",
    "",
    "Segnare subito:",
    "□ cosa manca",
    "□ cosa è sotto scorta",
    "□ cosa è aperto ma quasi finito",
    "",
    "Regola: prima le cose che bloccano il servizio, poi il resto.",
  ].join("\n");
}

function buildBarReorderPrintableChecklistAnswer(): string {
  return [
    "CHECKLIST STAMPABILE - RIORDINO BAR WEEKEND",
    "",
    "Data: ____________________",
    "Responsabile: ____________________",
    "",
    "BLOCCANTI SERVIZIO",
    "□ Acqua naturale",
    "□ Acqua frizzante",
    "□ Bibite principali",
    "□ Birre più vendute",
    "□ Ghiaccio",
    "□ Bicchieri",
    "□ Tovagliolini",
    "",
    "APERITIVO",
    "□ Agrumi",
    "□ Toniche",
    "□ Soda",
    "□ Bitter",
    "□ Vermouth",
    "□ Gin base",
    "□ Snack",
    "□ Olive / patatine / accompagnamenti",
    "",
    "CAFFETTERIA",
    "□ Caffè",
    "□ Latte",
    "□ Zucchero",
    "□ Palette",
    "□ Tazze / bicchieri asporto",
    "",
    "VINI E BOLLICINE",
    "□ Vino bianco",
    "□ Vino rosso",
    "□ Bollicine",
    "□ Bottiglie aperte controllate",
    "",
    "DA CONTROLLARE",
    "□ Scadenze corte",
    "□ Prodotti aperti",
    "□ Sotto scorta",
    "□ Extra per eventi",
    "",
    "Note ordine:",
    "____________________________________________________________",
    "____________________________________________________________",
    "",
    "Firma responsabile: ____________________________",
  ].join("\n");
}

function buildBarReorderPriorityAnswer(): string {
  return [
    "Lo dividerei così.",
    "",
    "URGENTE",
    "1. Ghiaccio",
    "2. Acqua naturale e frizzante",
    "3. Bibite principali",
    "4. Birre più vendute",
    "5. Bicchieri e tovagliolini",
    "6. Caffè, latte e zucchero",
    "",
    "DA CONTROLLARE",
    "1. Toniche, soda e agrumi",
    "2. Vino al calice e bollicine",
    "3. Snack aperitivo",
    "4. Bottiglie aperte",
    "5. Scadenze corte",
    "6. Extra per eventi o tavoli grandi",
    "",
    "Regola: urgente è tutto ciò che ferma il servizio. Da controllare è ciò che peggiora l’esperienza ma non blocca subito il bar.",
  ].join("\n");
}

function buildStaffShortageFullRoomAnswer(): string {
  return [
    "Con sala piena e una persona in meno non allargherei il servizio: lo stringerei.",
    "",
    "Mossa pratica:",
    "",
    "1. Taglia il superfluo",
    "Niente passaggi eleganti inutili. Priorità a accoglienza, comande, uscita piatti e tavoli caldi.",
    "",
    "2. Dividi la sala in zone più piccole",
    "Meglio poche zone chiare che tutti che corrono dappertutto.",
    "",
    "3. Dai un referente unico",
    "Una persona controlla ritmo, attese e tavoli delicati. Non deve servire tutto: deve vedere tutto.",
    "",
    "4. Proteggi accoglienza e prime comande",
    "Se perdi l’ingresso o la prima attesa, il servizio si sporca subito.",
    "",
    "5. Avvisa cucina e bar",
    "Devono sapere che la sala è corta: uscite ordinate, niente picchi inutili, comunicazione se qualcosa rallenta.",
    "",
    "Regola: stasera non devi fare il servizio più bello. Devi fare un servizio pulito, leggibile e senza tavoli dimenticati.",
  ].join("\n");
}

function buildStaffShortageManagerMessageAnswer(): string {
  return [
    "Messaggio per il responsabile di sala.",
    "",
    "Stasera siamo corti con sala piena. Ti chiedo di tenere il controllo del ritmo, non di coprire tutto tu.",
    "",
    "Priorità:",
    "1. dividere bene le zone",
    "2. proteggere accoglienza e prime comande",
    "3. controllare tavoli in attesa",
    "4. avvisarmi subito se una zona va fuori mano",
    "5. tenere allineati cucina e bar sui tempi",
    "",
    "Tagliamo il superfluo e teniamo il servizio pulito.",
  ].join("\n");
}

function buildStaffShortageShortBriefingAnswer(): string {
  return [
    "Briefing corto.",
    "",
    "Stasera siamo una persona sotto con sala piena.",
    "Zone chiare, niente corse inutili.",
    "Priorità: accoglienza, comande, tavoli in attesa, uscita piatti.",
    "Se una zona si sporca, si segnala subito.",
    "Meglio servizio semplice e pulito che elegante ma fuori controllo.",
  ].join("\n");
}

function buildStaffShortageWhatsappAnswer(): string {
  return [
    "Versione WhatsApp per i ragazzi:",
    "",
    "Stasera sala piena e siamo una persona sotto.",
    "",
    "Regola: zone chiare e servizio pulito.",
    "",
    "Priorità:",
    "• accoglienza veloce",
    "• prime comande",
    "• tavoli in attesa",
    "• uscita piatti ordinata",
    "• segnalare subito se una zona va fuori ritmo",
    "",
    "Niente corse a caso. Ci si parla e si tiene la sala in mano.",
  ].join("\n");
}
function buildDirectorNoLiveContextAnswer(): string {
  return [
    "Senza segnali live non ti invento il quadro del locale.",
    "",
    "Io partirei da tre controlli, in questo ordine:",
    "",
    "1. Coperti e arrivi della prossima fascia.",
    "2. Area più carica o più delicata.",
    "3. Criticità aperte: attese, note cliente, HACCP, staff o cucina.",
    "",
    "Se vuoi una lettura vera adesso, il primo punto è capire dove rischi di perdere mano: prenotazioni, squadra, servizio o controlli.",
  ].join("\n");
}

function buildTransformationForContext(
  context: DirectAnswerContext,
  transformType: DirectTransformType,
): string | null {
  if (context === "haccp_temperature") {
    if (transformType === "staff") {
      return [
        "Versione per i ragazzi, breve e diretta.",
        "",
        "FRIGO FUORI TEMPERATURA — COSA FARE ADESSO",
        "",
        "□ Misura la temperatura reale con la sonda",
        "□ Sposta i prodotti a rischio in un altro frigo",
        "□ Segna ora, temperatura e cosa hai fatto",
        "□ Avvisa il responsabile",
        "□ Non usare quel frigo finché non è risolto",
        "",
        "Se non sei sicuro su un prodotto: scarta. Non si discute.",
      ].join("\n");
    }

    if (transformType === "printable") {
      return [
        "CHECKLIST STAMPABILE — FRIGO FUORI TEMPERATURA",
        "",
        "Data: ____________________  Ora rilevazione: ____________________",
        "Responsabile: ____________________",
        "",
        "□ Temperatura display rilevata: ____ °C",
        "□ Temperatura sonda rilevata: ____ °C",
        "□ Prodotti ad alto rischio identificati",
        "□ Prodotti spostati in frigo alternativo o abbattitore",
        "□ Causa identificata: □ porta aperta  □ guasto  □ sovraccarico  □ altro: ____",
        "□ Assistenza tecnica chiamata, se guasto: ____________________",
        "□ Responsabile HACCP avvisato",
        "□ Registrazione completata nel registro HACCP",
        "□ Frigo messo fuori uso fino a risoluzione",
        "",
        "Prodotti scartati: ____________________",
        "Prodotti conservati: ____________________",
        "Note: ____________________",
        "",
        "Firma responsabile: ____________________________",
      ].join("\n");
    }

    if (transformType === "whatsapp") {
      return [
        "Messaggio per il responsabile:",
        "",
        "⚠️ Frigo [nome/numero] fuori temperatura: rilevata __°C alle __:__.",
        "Prodotti spostati. Causa: [da verificare].",
        "Frigo fermo fino a risoluzione.",
        "Attendo istruzioni.",
      ].join("\n");
    }

    if (transformType === "shorter") {
      return [
        "Frigo fuori temperatura: sonda, sposta prodotti, documenta, avvisa responsabile, frigo fermo.",
        "Se hai dubbi su un prodotto: scarta.",
      ].join("\n");
    }
  }

  if (context === "customer_complaint") {
    if (transformType === "whatsapp") {
      return [
        "Versione WhatsApp:",
        "",
        '"Buonasera, siamo dispiaciuti per l\'attesa di questa sera. Non è il servizio che vogliamo darvi. Se vuole, saremo felici di averla nuovamente ospite: scriviamo noi per la prossima prenotazione."',
      ].join("\n");
    }

    if (transformType === "shorter") {
      return [
        "Versione breve:",
        "",
        '"Mi dispiace per l\'attesa. Verifico subito e mi occupo io del resto della serata."',
      ].join("\n");
    }

    if (transformType === "elegant") {
      return [
        "Versione più elegante:",
        "",
        '"La ringraziamo per la pazienza di questa sera. Siamo dispiaciuti per i tempi di attesa: non rispecchiano lo standard che vogliamo offrire. Sarà nostra cura far sì che la prossima visita sia all\'altezza delle sue aspettative."',
      ].join("\n");
    }

    if (transformType === "staff") {
      return [
        "Per i ragazzi: sequenza reclamo attesa.",
        "",
        "1. Ascolta senza interrompere.",
        '2. Di\': "Mi dispiace, me ne occupo io adesso."',
        "3. Porta qualcosa di concreto: acqua, pane o un gesto visibile.",
        '4. Torna dopo 5 minuti: "Adesso va meglio?"',
        "5. Non discutere in sala. Mai.",
      ].join("\n");
    }
  }

  if (context === "briefing") {
    if (transformType === "shorter") {
      return [
        "Brevissimo, 30 secondi:",
        "",
        "Situazione: coperti, tavoli caldi, punti critici.",
        "Squadra: chi copre cosa, chi è il riferimento.",
        "Regola del turno: una sola cosa da tenere in testa.",
        "Pronti. Si parte.",
      ].join("\n");
    }

    if (transformType === "whatsapp") {
      return [
        "Versione WhatsApp per i ragazzi:",
        "",
        "📋 Briefing pre-servizio",
        "",
        "Situazione: controlla prenotazioni e fasce calde.",
        "Squadra: ogni reparto sa cosa copre.",
        "Tono: ____________________.",
        "Regola oggi: ____________________.",
        "",
        "Pronti alle ____:____. Chi ha dubbi scrive adesso.",
      ].join("\n");
    }

    if (transformType === "staff") {
      return buildBriefingByDepartmentAnswer();
    }

    if (transformType === "printable") {
      return [
        "BRIEFING STAMPABILE",
        "",
        "Data: ____________________  Servizio: □ Pranzo  □ Cena",
        "Responsabile: ____________________",
        "",
        "SITUAZIONE",
        "Coperti previsti: ____  Fascia più carica: ____",
        "Tavoli da presidiare: ____________________",
        "Note: ____________________",
        "",
        "SQUADRA",
        "Sala: ____________________",
        "Cucina: ____________________",
        "Bar: ____________________",
        "Accoglienza: ____________________",
        "Riferimento problemi: ____________________",
        "",
        "TONO E PRIORITÀ",
        "Ritmo previsto: □ Tranquillo  □ Medio  □ Carico",
        "Punto di attenzione: ____________________",
        "Regola del turno: ____________________",
        "",
        "Firma responsabile: ____________________________",
      ].join("\n");
    }
  }
  if (context === "event_birthday") {
    if (transformType === "printable") {
      return buildBirthdayEventOpsSheetAnswer();
    }

    if (transformType === "whatsapp") {
      return buildBirthdayEventCustomerWhatsappAnswer();
    }

    if (transformType === "staff") {
      return buildBirthdayEventStaffVersionAnswer();
    }

    if (transformType === "shorter") {
      return [
        "Compleanno 25 persone: formula semplice, area dedicata, menu concordato, torta gestita e prezzo a persona chiaro.",
        "Prima chiudi data, orario, adulti/bambini, torta e allergie. Poi fai scheda sala/cucina.",
      ].join("\n");
    }
  }

  if (context === "bar_reorder") {
    if (transformType === "staff") {
      return buildBarReorderStaffAnswer();
    }

    if (transformType === "printable") {
      return buildBarReorderPrintableChecklistAnswer();
    }

    if (transformType === "priority") {
      return buildBarReorderPriorityAnswer();
    }

    if (transformType === "whatsapp") {
      return [
        "Versione WhatsApp per i ragazzi:",
        "",
        "Controllo bar prima del weekend:",
        "",
        "• acqua naturale/frizzante",
        "• bibite principali",
        "• birre più vendute",
        "• ghiaccio",
        "• agrumi, toniche e soda",
        "• caffè, latte, zucchero",
        "• bicchieri e tovagliolini",
        "• snack aperitivo",
        "",
        "Segnate cosa manca, cosa è sotto scorta e cosa è aperto ma quasi finito.",
      ].join("\n");
    }
  }

  if (context === "staff_shortage") {
    if (transformType === "manager") {
      return buildStaffShortageManagerMessageAnswer();
    }

    if (transformType === "shorter") {
      return buildStaffShortageShortBriefingAnswer();
    }

    if (transformType === "whatsapp") {
      return buildStaffShortageWhatsappAnswer();
    }

    if (transformType === "staff") {
      return buildStaffShortageShortBriefingAnswer();
    }

    if (transformType === "printable") {
      return [
        "CHECKLIST RAPIDA - SALA PIENA CON PERSONA MANCANTE",
        "",
        "Data: ____________________  Servizio: □ Pranzo  □ Cena",
        "Responsabile: ____________________",
        "",
        "□ Zone sala divise",
        "□ Accoglienza presidiata",
        "□ Prime comande protette",
        "□ Tavoli in attesa controllati",
        "□ Cucina avvisata",
        "□ Bar avvisato",
        "□ Tavoli delicati segnati",
        "□ Superfluo tagliato",
        "",
        "Zona più critica: ____________________",
        "Persona jolly: ____________________",
        "Note: ____________________",
      ].join("\n");
    }
  }
  if (context === "director" && transformType === "staff") {
    return [
      "Versione per lo staff:",
      "",
      "Partiamo dai tre controlli che tengono il servizio in mano:",
      "",
      "1. Arrivi e coperti della prossima fascia.",
      "2. Area più carica o più delicata.",
      "3. Criticità aperte: attese, note cliente, HACCP, squadra o cucina.",
      "",
      "Ognuno controlla il proprio reparto e segnala subito quello che può farci perdere ritmo.",
    ].join("\n");
  }

  return null;
}

export function buildNoraOperationalDirectAnswer(args: {
  userMessage: string;
  previousUserMessage?: string | null;
}): NoraOperationalDirectAnswer {
  const current = normalizeOperationalDirectText(args.userMessage);
  const previous = normalizeOperationalDirectText(args.previousUserMessage);

  if (!current) return off("empty_message");

  const wantsStaffVersion = hasAny(current, [
    "per i ragazzi",
    "per lo staff",
    "versione staff",
    "per la sala",
    "per la cucina",
    "spiegalo allo staff",
    "spiegala allo staff",
    "piu semplice",
    "più semplice",
    "semplifica",
    "semplificata",
  ]);

  const wantsPrintable =
    hasAny(current, [
      "stampabile",
      "checklist stampabile",
      "fammi la checklist",
      "fammi la tabella",
      "falla stampabile",
      "preparami la checklist",
      "tabella stampabile",
      "preparami la tabella",
      "scheda operativa",
      "scheda",
      "foglio operativo",
    ]) ||
    (hasAny(current, ["stampa"]) &&
      hasAny(current, ["checklist", "tabella", "briefing", "menu", "food cost", "pizzeria", "cucina", "margine"]));

  const wantsWhatsapp = hasAny(current, [
    "whatsapp",
    "mandamela",
    "mandalo",
    "mandamelo",
    "mandamela in whatsapp",
    "mandamelo in whatsapp",
    "manda ai ragazzi",
  ]);

  const wantsShorter = hasAny(current, [
    "piu corta",
    "più corta",
    "piu corto",
    "più corto",
    "corta",
    "breve",
    "brevissima",
    "30 secondi",
    "20 secondi",
  ]);

  const wantsElegant = hasAny(current, [
    "piu elegante",
    "più elegante",
    "elegante",
    "formale",
    "piu formale",
    "più formale",
  ]);

  const wantsManagerMessage = hasAny(current, [
    "responsabile di sala",
    "al responsabile",
    "capo sala",
    "caposala",
    "manager",
  ]);

  const wantsPrioritySplit = hasAny(current, [
    "urgente",
    "da controllare",
    "priorita",
    "priorità",
    "dividilo",
    "dividi",
  ]);

  const transformType: DirectTransformType | null = wantsManagerMessage
    ? "manager"
    : wantsPrioritySplit
      ? "priority"
      : wantsStaffVersion
        ? "staff"
        : wantsPrintable
          ? "printable"
          : wantsWhatsapp
            ? "whatsapp"
            : wantsShorter
              ? "shorter"
              : wantsElegant
                ? "elegant"
                : null;

  const lastContext = getLastDirectAnswerContext();

  if (transformType && lastContext) {
    const transformed = buildTransformationForContext(
      lastContext.context,
      transformType,
    );

    if (transformed) {
      setLastDirectAnswerContext(lastContext.context);

      return on(
        "service_crisis",
        `transformation_${transformType}_on_${lastContext.context}`,
        transformed,
        `Trasformazione ${transformType} su contesto ${lastContext.context}.`,
      );
    }
  }

  if (
    hasAny(current, ["frigo", "frigorifero", "abbattitore", "cella"]) &&
    hasAny(current, [
      "fuori temperatura",
      "temperatura sbagliata",
      "non raffredda",
      "troppo caldo",
      "fuori range",
      "anomalia temperatura",
      "cosa faccio",
      "che faccio",
      "come mi muovo",
    ])
  ) {
    setLastDirectAnswerContext("haccp_temperature");

    return on(
      "service_crisis",
      "haccp_temperature_alert_immediate",
      buildHaccpTemperatureAlertAnswer(),
      "Frigo fuori temperatura: azione immediata HACCP.",
    );
  }

  if (
    hasAny(current, ["cliente", "ospite"]) &&
    hasAny(current, [
      "lamenta",
      "lamentato",
      "si lamenta",
      "reclamo",
      "reclama",
      "aspettato troppo",
      "attesa troppo",
      "non e contento",
      "non è contento",
      "arrabbiato",
      "deluso",
      "insoddisfatto",
    ]) &&
    hasAny(current, [
      "preparami",
      "prepara",
      "risposta",
      "cosa gli dico",
      "come rispondo",
      "cosa dico",
      "aiutami",
      "dammi",
    ])
  ) {
    setLastDirectAnswerContext("customer_complaint");

    return on(
      "customer_table_tension",
      "customer_complaint_response_request",
      buildCustomerComplaintResponseAnswer(),
      "Reclamo cliente: risposta pronta al tavolo e WhatsApp.",
    );
  }

  if (
    hasAny(current, ["briefing", "pre servizio", "pre-servizio", "prima del servizio"]) &&
    hasAny(current, [
      "preparami",
      "fammi",
      "prepara",
      "fai",
      "costruisci",
      "dimmi",
      "cosa dico",
      "cosa diciamo",
    ])
  ) {
    const wantsByDepartment = hasAny(current, [
      "dividi",
      "diviso",
      "per reparto",
      "sala cucina",
      "cucina bar",
      "sala bar",
      "sala cucina bar",
      "per area",
    ]);

    setLastDirectAnswerContext("briefing");

    return on(
      "service_crisis",
      "briefing_pre_service_request",
      wantsByDepartment
        ? buildBriefingByDepartmentAnswer()
        : buildBriefingPreServiceAnswer(),
      "Briefing pre-servizio prodotto direttamente.",
    );
  }

  if (
    hasAny(current, [
      "cosa vedi adesso nel locale",
      "cosa vedi nel locale",
      "cosa vedi adesso",
      "da dove parto",
      "dove parto",
    ])
  ) {
    setLastDirectAnswerContext("director");

    return on(
      "service_crisis",
      "director_no_live_context_question",
      buildDirectorNoLiveContextAnswer(),
      "Domanda di regia locale senza contesto live sufficiente.",
    );
  }
  if (
    hasAny(current, ["festa", "compleanno", "evento"]) &&
    hasAny(current, ["persone", "pax", "25", "venticinque"]) &&
    hasAny(current, ["consigli", "consiglio", "preparare", "preparami", "devo", "cosa mi consigli"])
  ) {
    setLastDirectAnswerContext("event_birthday");

    return on(
      "event_birthday_plan",
      "birthday_event_plan_request",
      buildBirthdayEventPlanAnswer(),
      "Festa/compleanno: piano operativo diretto.",
    );
  }

  if (
    hasAny(current, ["riordino", "ordine", "scorte", "mancanze"]) &&
    hasAny(current, ["bar", "banco"]) &&
    hasAny(current, ["weekend", "fine settimana", "prima del weekend", "sabato", "domenica"])
  ) {
    setLastDirectAnswerContext("bar_reorder");

    return on(
      "department_reorder",
      "bar_weekend_reorder_request",
      buildBarWeekendReorderAnswer(),
      "Riordino bar prima del weekend: lista operativa diretta.",
    );
  }
  const hasImmediateTime = hasAny(current, [
    "stasera",
    "questa sera",
    "adesso",
    "ora",
    "subito",
    "sono le",
    "21:",
    "20:",
    "22:",
  ]);

  const asksOwnerMove = hasPattern(current, [
    /\btu cosa faresti\b/,
    /\bcosa faresti\b/,
    /\bche faccio\b/,
    /\bcome mi muovo\b/,
    /\bcosa faccio\b/,
  ]);

  const hasMoneyOrContract = hasAny(current, [
    "quanto gli do",
    "quanto pago",
    "che contratto",
    "livello ccnl",
    "ccnl",
    "netto",
    "lordo",
    "busta paga",
    "costo azienda",
    "ore settimanali",
    "40 ore",
    "30 ore",
    "20 ore",
  ]);

  if (
    hasAny(current, ["sala piena", "sala carica", "locale pieno", "tutto pieno"]) &&
    hasAny(current, [
      "manca una persona",
      "mi manca una persona",
      "manca personale",
      "siamo corti",
      "sono corto",
      "copertura",
      "scoperto",
    ]) &&
    (hasImmediateTime || asksOwnerMove || hasAny(current, ["come mi muovo"]))
  ) {
    setLastDirectAnswerContext("staff_shortage");

    return on(
      "staff_shortage",
      "full_room_staff_shortage_owner_move",
      buildStaffShortageFullRoomAnswer(),
      "Sala piena con persona mancante: piano operativo diretto.",
    );
  }

  if (
    hasImmediateTime &&
    hasAny(current, ["assumo", "assumere", "prendo", "lo prendo"]) &&
    hasAny(current, ["cameriere", "cameriera", "persona", "ragazzo", "ragazza"]) &&
    asksOwnerMove &&
    !hasMoneyOrContract
  ) {
    setLastDirectAnswerContext("generic");

    return on(
      "mixed_service_employment_boundary",
      "immediate_hiring_word_without_payroll_request",
      buildMixedServiceEmploymentBoundaryAnswer(),
      "Domanda mista tra copertura del servizio e possibile assunzione.",
    );
  }

  if (
    hasAny(current, ["tavolo"]) &&
    hasAny(current, ["nervoso", "arrabbiato", "lamenta", "attesa", "ritardo"]) &&
    hasAny(current, ["cameriere", "staff", "sala", "servizio"]) &&
    (hasImmediateTime || asksOwnerMove)
  ) {
    setLastDirectAnswerContext("generic");

    return on(
      "service_crisis",
      "live_table_staff_delay_owner_move",
      buildServiceCrisisAnswer(),
      "Crisi viva di sala: tavolo nervoso, ritardo staff.",
    );
  }

  if (
    hasImmediateTime &&
    hasAny(current, ["responsabile", "capo sala", "caposala"]) &&
    hasAny(current, ["provo", "nuovo", "metto", "do la responsabilita", "faccio fare"]) &&
    asksOwnerMove
  ) {
    setLastDirectAnswerContext("generic");

    return on(
      "mixed_role_trial",
      "immediate_role_trial_with_structural_weight",
      buildMixedRoleTrialAnswer(),
      "Prova ruolo durante il servizio.",
    );
  }

  if (
    hasAny(current, ["cliente"]) &&
    hasAny(current, ["sempre"]) &&
    hasAny(current, ["tavolo"]) &&
    hasAny(current, ["cucina", "lamentato", "lamenta", "ultima volta", "l ultima volta"]) &&
    (asksOwnerMove || hasAny(current, ["che faccio", "come mi muovo"]))
  ) {
    setLastDirectAnswerContext("generic");

    return on(
      "customer_table_tension",
      "recurring_table_preference_conflicts_with_lived_complaint",
      buildCustomerTableTensionAnswer(),
      "Preferenza tavolo ricorrente in tensione con comfort cliente.",
    );
  }

  if (
    hasAny(current, ["menu"]) &&
    hasAny(current, ["degustazione"]) &&
    hasAny(current, ["margine", "food cost", "costo"]) &&
    hasAny(current, ["fammi", "preparami", "creami", "costruisci", "voglio"]) &&
    hasAny(current, ["sabato", "sera", "stasera"])
  ) {
    setLastDirectAnswerContext("menu");

    return on(
      "menu_margin_build",
      "owner_asks_real_menu_proposal_with_margin",
      buildMenuMarginAnswer(),
      "Richiesta reale di menu con margine.",
    );
  }

  const previousMenuContext = hasAny(previous, [
    "menu",
    "degustazione",
    "margine",
    "pizzeria",
    "pizza",
    "pizze",
    "food cost",
    "cucina",
    "margherita",
    "marinara",
  ]);

  const isPizzeriaMenuContext = hasAny(previous, [
    "pizzeria",
    "pizza",
    "pizze",
    "margherita",
    "marinara",
  ]);

  const isDegustazioneMenuContext = hasAny(previous, [
    "degustazione",
    "antipasto",
    "primo",
    "secondo",
    "cucina",
  ]);

  const menuDirectContext: MenuDirectContext = isPizzeriaMenuContext
    ? "pizzeria"
    : isDegustazioneMenuContext
      ? "degustazione"
      : "generic";

  if (wantsPrintable && previousMenuContext) {
    setLastDirectAnswerContext("menu");

    return on(
      "menu_margin_build",
      "printable_table_followup",
      menuDirectContext === "pizzeria"
        ? buildPrintablePizzeriaFoodCostTable()
        : menuDirectContext === "degustazione"
          ? buildPrintableDegustazioneFoodCostTable()
          : buildPrintableGenericFoodCostTable(),
      "Tabella stampabile prodotta dal contesto menu.",
    );
  }

  if (wantsWhatsapp && previousMenuContext) {
    setLastDirectAnswerContext("menu");

    return on(
      "menu_margin_build",
      "customer_menu_version_followup",
      buildCustomerMenuMessage(menuDirectContext),
      "Versione WhatsApp cliente dal contesto menu.",
    );
  }

  if (wantsStaffVersion && previousMenuContext) {
    setLastDirectAnswerContext("menu");

    return on(
      "menu_margin_build",
      "staff_simple_menu_followup",
      buildStaffSimpleMenuVersion(menuDirectContext),
      "Versione staff dal contesto menu.",
    );
  }

  if (
    previousMenuContext &&
    hasAny(current, ["fammi", "preparami", "ok", "vai", "procedi"])
  ) {
    setLastDirectAnswerContext("menu");

    return on(
      "menu_margin_build",
      "short_followup_to_menu_margin_request",
      buildMenuMarginAnswer(),
      "Follow-up corto su menu.",
    );
  }

  return off("no_operational_direct_case");
}