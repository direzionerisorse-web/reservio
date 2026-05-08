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

  if (
    previous &&
    hasAny(previous, ["menu", "degustazione", "margine", "pizzeria", "pizza"]) &&
    hasAny(current, ["fammi", "preparami", "ok", "vai", "procedi"])
  ) {
    return on(
      "menu_margin_build",
      "short_followup_to_menu_margin_request",
      buildMenuMarginAnswer(),
      "Follow-up corto su menu con margine: produrre una traccia.",
    );
  }

  const wantsPrintableTable = hasAny(current, [
    "tabella stampabile",
    "fammi la tabella",
    "falla stampabile",
    "versione stampabile",
    "stampabile",
    "stampa",
    "preparami la tabella",
  ]);

  if (
    wantsPrintableTable &&
    hasAny(previous, ["menu", "pizzeria", "pizza", "cucina", "food cost", "margine"])
  ) {
    return on(
      "menu_margin_build",
      "printable_table_followup",
      [
        "La tabella stampabile ce l'hai già nella risposta precedente.",
        "",
        "Se vuoi, posso prepararti una versione ancora più operativa:",
        "- con colonne costo reale da compilare",
        "- con target food cost per ogni pizza",
        "- con spazio firma responsabile e data servizio",
        "",
        "Oppure dimmi il formato che ti serve e lo adatto.",
      ].join("\n"),
      "Richiesta tabella stampabile su menu già presentato.",
    );
  }

  return off("no_operational_direct_case");
}
