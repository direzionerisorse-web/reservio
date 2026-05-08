export type NoraOperationalDirectAnswerKind =
  | "service_crisis"
  | "mixed_role_trial"
  | "customer_table_tension"
  | "menu_margin_build"
  | "mixed_service_employment_boundary"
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
    "1. Vai tu, o mandi la persona piu calma, al tavolo 8: \"Vi ho visti, ci penso io adesso.\"",
    "",
    "2. Non aspetti il cameriere in ritardo: copri tu il primo passaggio o assegni il tavolo a un altro cameriere libero.",
    "",
    "3. Dai una piccola attenzione controllata: acqua, pane, un assaggio semplice o almeno un tempo realistico. Niente promesse eleganti se non sei sicuro.",
    "",
    "4. Quando arriva il cameriere, non lo correggi in sala. Due parole fuori vista e un compito chiaro: recuperare tono, tempi e presenza.",
    "",
    "5. Dopo 5 minuti ripassi al tavolo: \"Adesso va meglio?\"",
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
    "\"Ti tengo il tavolo migliore possibile, pero oggi ti metto leggermente piu comodo rispetto alla cucina, cosi stai meglio.\"",
    "",
    "La linea e questa:",
    "",
    "1. Rispetti la preferenza, ma non la trasformi in promessa cieca.",
    "",
    "2. Proteggi l'esperienza del cliente: se l'ultima volta li vicino si e lamentato, ripetere uguale e rischioso.",
    "",
    "3. Se insiste, glielo dici con calma: \"L'altra volta li vicino alla cucina non era stato ideale, preferisco sistemarti meglio.\"",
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

export function buildNoraOperationalDirectAnswer(args: {
  userMessage: string;
  previousUserMessage?: string | null;
}): NoraOperationalDirectAnswer {
  const current = normalizeOperationalDirectText(args.userMessage);
  const previous = normalizeOperationalDirectText(args.previousUserMessage);

  if (!current) return off("empty_message");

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
    hasImmediateTime &&
    hasAny(current, ["assumo", "assumere", "prendo", "lo prendo"]) &&
    hasAny(current, ["cameriere", "cameriera", "persona", "ragazzo", "ragazza"]) &&
    asksOwnerMove &&
    !hasMoneyOrContract
  ) {
    return on(
      "mixed_service_employment_boundary",
      "immediate_hiring_word_without_payroll_request",
      buildMixedServiceEmploymentBoundaryAnswer(),
      "Domanda mista tra copertura del servizio e possibile assunzione: mossa prudente ora, contratto dopo.",
    );
  }

  if (
    hasAny(current, ["tavolo"]) &&
    hasAny(current, ["nervoso", "arrabbiato", "lamenta", "attesa", "ritardo"]) &&
    hasAny(current, ["cameriere", "staff", "sala", "servizio"]) &&
    (hasImmediateTime || asksOwnerMove)
  ) {
    return on(
      "service_crisis",
      "live_table_staff_delay_owner_move",
      buildServiceCrisisAnswer(),
      "Crisi viva di sala: tavolo nervoso, ritardo staff, azione immediata.",
    );
  }

  if (
    hasImmediateTime &&
    hasAny(current, ["responsabile", "capo sala", "caposala"]) &&
    hasAny(current, ["provo", "nuovo", "metto", "do la responsabilita", "faccio fare"]) &&
    asksOwnerMove
  ) {
    return on(
      "mixed_role_trial",
      "immediate_role_trial_with_structural_weight",
      buildMixedRoleTrialAnswer(),
      "Prova ruolo durante il servizio: confine operativo/strategico con perimetro stretto.",
    );
  }

  if (
    hasAny(current, ["cliente"]) &&
    hasAny(current, ["sempre"]) &&
    hasAny(current, ["tavolo"]) &&
    hasAny(current, ["cucina", "lamentato", "lamenta", "ultima volta", "l ultima volta"]) &&
    (asksOwnerMove || hasAny(current, ["che faccio", "come mi muovo"]))
  ) {
    return on(
      "customer_table_tension",
      "recurring_table_preference_conflicts_with_lived_complaint",
      buildCustomerTableTensionAnswer(),
      "Preferenza tavolo ricorrente in tensione con comfort cliente gia osservato.",
    );
  }

  if (
    hasAny(current, ["menu"]) &&
    hasAny(current, ["degustazione"]) &&
    hasAny(current, ["margine", "food cost", "costo"]) &&
    hasAny(current, ["fammi", "preparami", "creami", "costruisci", "voglio"]) &&
    hasAny(current, ["sabato", "sera", "stasera"])
  ) {
    return on(
      "menu_margin_build",
      "owner_asks_real_menu_proposal_with_margin",
      buildMenuMarginAnswer(),
      "Richiesta reale di menu: produrre una traccia, non chiedere il singolo piatto.",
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

  const wantsPrintableTable =
    hasAny(current, [
      "tabella stampabile",
      "fammi la tabella",
      "falla stampabile",
      "versione stampabile",
      "stampabile",
      "preparami la tabella",
    ]) ||
    (hasAny(current, ["stampa"]) &&
      hasAny(current, ["tabella", "menu", "food cost", "pizzeria", "cucina", "margine"]));

  if (wantsPrintableTable && previousMenuContext) {
    return on(
      "menu_margin_build",
      "printable_table_followup",
      menuDirectContext === "pizzeria"
        ? buildPrintablePizzeriaFoodCostTable()
        : menuDirectContext === "degustazione"
          ? buildPrintableDegustazioneFoodCostTable()
          : buildPrintableGenericFoodCostTable(),
      "Tabella stampabile prodotta direttamente dal contesto menu precedente.",
    );
  }

  const wantsCustomerVersion = hasAny(current, [
    "whatsapp",
    "mandamela in whatsapp",
    "mandalo in whatsapp",
    "mandala in whatsapp",
    "versione cliente",
    "per il cliente",
    "messaggio cliente",
    "da mandare al cliente",
    "scrivila per il cliente",
    "scrivilo per il cliente",
  ]);

  if (wantsCustomerVersion && previousMenuContext) {
    return on(
      "menu_margin_build",
      "customer_menu_version_followup",
      buildCustomerMenuMessage(menuDirectContext),
      "Versione cliente/WhatsApp prodotta direttamente dal contesto menu precedente.",
    );
  }

  const wantsStaffSimpleVersion = hasAny(current, [
    "piu semplice",
    "più semplice",
    "semplifica",
    "semplificata",
    "versione staff",
    "per lo staff",
    "per i ragazzi",
    "per la sala",
    "per la cucina",
    "spiegala allo staff",
    "spiegalo allo staff",
  ]);

  if (wantsStaffSimpleVersion && previousMenuContext) {
    return on(
      "menu_margin_build",
      "staff_simple_menu_followup",
      buildStaffSimpleMenuVersion(menuDirectContext),
      "Versione semplice/staff prodotta direttamente dal contesto menu precedente.",
    );
  }

  if (
    previousMenuContext &&
    hasAny(current, ["fammi", "preparami", "ok", "vai", "procedi"])
  ) {
    return on(
      "menu_margin_build",
      "short_followup_to_menu_margin_request",
      buildMenuMarginAnswer(),
      "Follow-up corto su menu con margine: produrre una traccia.",
    );
  }

  return off("no_operational_direct_case");
}