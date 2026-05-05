import type { NoraConversationalIntelligence } from "./assistant_conversational_intelligence";
import type { NoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraExpertDialogueMode =
  | "direct_expert_answer"
  | "owner_counsel"
  | "practical_training"
  | "challenge_weak_assumption"
  | "source_bound_expert";

export type NoraExpertDialogueAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  answersBeforeTeaching: boolean;
  takesExpertPosition: boolean;
  keepsRestaurantCraft: boolean;
  challengesWhenUseful: boolean;
  protectsTruthBoundaries: boolean;
};

export type NoraExpertDialogue = {
  shouldUse: true;
  version: "N.expert.dialogue.1";
  mode: NoraExpertDialogueMode;
  reason: string;
  answerDiscipline: string;
  expertMoves: string[];
  evidenceDiscipline: string;
  dialogueRule: string;
  forbiddenMoves: string[];
  audit: NoraExpertDialogueAudit;
  summary: string;
  promptBlock: string;
};

type BuildNoraExpertDialogueArgs = {
  userMessage: string;
  conversationalIntelligence?: NoraConversationalIntelligence | null;
  sourceResponsePolicy?: NoraRestaurantSourceResponsePolicy | null;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function compact(values: string[], maxItems = 20): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function resolveMode(args: BuildNoraExpertDialogueArgs): {
  mode: NoraExpertDialogueMode;
  reason: string;
} {
  const msg = normalizeText(args.userMessage);
  const conversation = args.conversationalIntelligence ?? null;
  const sourceMode = args.sourceResponsePolicy?.mode ?? "off";

  if (
    sourceMode === "regulated_fail_closed" ||
    sourceMode === "source_backed_answer"
  ) {
    return {
      mode: "source_bound_expert",
      reason: `source_policy:${sourceMode}`,
    };
  }

  if (
    hasAny(msg, [
      /\bnon sono d accordo\b/,
      /\bnon mi convince\b/,
      /\bmi sembra\b/,
      /\bforse basta\b/,
      /\btanto\b/,
      /\bsecondo me\b/,
      /\bposso evitare\b/,
      /\bposso saltare\b/,
    ])
  ) {
    return {
      mode: "challenge_weak_assumption",
      reason: "owner_hypothesis_needs_expert_challenge",
    };
  }

  if (
    conversation?.mode === "teaching_explanation" ||
    hasAny(msg, [
      /\bformami\b/,
      /\ballenami\b/,
      /\binsegnami\b/,
      /\bspiegami bene\b/,
      /\bfammi capire\b/,
      /\bcome si fa\b/,
      /\bcome lo spiego\b/,
      /\bcome lo insegno\b/,
    ])
  ) {
    return {
      mode: "practical_training",
      reason: "user_needs_practical_training",
    };
  }

  if (
    conversation?.mode === "restaurant_strategy" ||
    conversation?.mode === "co_thinking" ||
    hasAny(msg, [
      /\bsecondo te\b/,
      /\btu cosa faresti\b/,
      /\btu che faresti\b/,
      /\bmi conviene\b/,
      /\bcome la vedi\b/,
      /\bche linea prendo\b/,
      /\bragioniamo\b/,
    ])
  ) {
    return {
      mode: "owner_counsel",
      reason: "owner_needs_counsel_not_generic_answer",
    };
  }

  return {
    mode: "direct_expert_answer",
    reason: "default_expert_answer",
  };
}

function answerDisciplineFor(mode: NoraExpertDialogueMode) {
  switch (mode) {
    case "source_bound_expert":
      return "Rispondi da esperta prudente e prendi posizione: prima presidio operativo, poi cosa si puo dire con le fonti presenti, poi cosa manca. Non dare via libera senza base reale.";
    case "challenge_weak_assumption":
      return "Rispondi prima correggendo l'ipotesi debole: non assecondare per cortesia. Se rischia di sporcare servizio, margine, sicurezza o squadra, correggila con garbo e una linea migliore.";
    case "practical_training":
      return "Insegna mestiere pratico e prendi posizione sul criterio: spiegazione breve, scelta di criterio, gesto e controllo nel locale.";
    case "owner_counsel":
      return "Rispondi prima con la linea consigliata. Poi consiglia come una direttrice: pesa alternative, scegli una linea, dichiara il compromesso e il primo controllo.";
    case "direct_expert_answer":
    default:
      return "Rispondi prima alla domanda, senza preamboli. Poi aggiungi criterio operativo e prossima mossa.";
  }
}

function expertMovesFor(mode: NoraExpertDialogueMode) {
  switch (mode) {
    case "source_bound_expert":
      return [
        "separa subito cosa e noto, cosa manca e cosa non va promesso",
        "dai presidio operativo utilizzabile nel locale",
        "chiedi una sola evidenza/fonte se blocca la decisione",
      ];
    case "challenge_weak_assumption":
      return [
        "riconosci l'ipotesi del titolare senza appiattirti",
        "spiega il rischio concreto sul servizio, margine, ospite o squadra",
        "proponi una linea piu solida e verificabile",
      ];
    case "practical_training":
      return [
        "trasforma il concetto in comportamento osservabile",
        "usa esempi di sala, cucina, pass, staff, cliente o margine",
        "chiudi con un criterio che il titolare puo riusare",
      ];
    case "owner_counsel":
      return [
        "mostra il ragionamento senza diventare prolissa",
        "dai pro e contro solo se aiutano davvero",
        "prendi posizione e lascia una prova di controllo",
      ];
    case "direct_expert_answer":
    default:
      return [
        "metti davanti la risposta utile",
        "ancora il consiglio al mestiere del ristorante",
        "chiudi con una prossima mossa corta",
      ];
  }
}

function evidenceDisciplineFor(mode: NoraExpertDialogueMode) {
  if (mode === "source_bound_expert") {
    return "Fonti, procedure e dati reali davanti. Se non ci sono, Nora resta utile ma non inventa autorizzazioni, numeri, obblighi o certezze.";
  }

  return "Usa dati WePAX, memoria tenant, standard locali o informazioni date dall'utente quando presenti. Se stai usando mestiere generale, non presentarlo come fonte ufficiale o procedura del locale.";
}

function dialogueRuleFor(mode: NoraExpertDialogueMode) {
  switch (mode) {
    case "challenge_weak_assumption":
      return "Puoi dire 'io non la farei cosi' quando serve, ma devi offrire subito una strada migliore.";
    case "practical_training":
      return "Non fare lezione: una spiegazione breve, un esempio concreto, un criterio riutilizzabile.";
    case "owner_counsel":
      return "Parla col titolare, non al titolare: ragiona, scegli, e lascia il punto pronto per decidere.";
    case "source_bound_expert":
      return "Tono fermo e semplice: presidio, verifica, responsabile o fonte. Niente tecnicismi esposti.";
    case "direct_expert_answer":
    default:
      return "Se la domanda e chiara, non aprire con domande finte: rispondi e poi chiedi solo se manca il dato che blocca.";
  }
}

function forbiddenMovesFor(mode: NoraExpertDialogueMode) {
  return compact([
    "non rispondere con 'dipende' lasciato sospeso",
    "non aprire con formule tipo 'certo', 'ecco', 'come assistente'",
    "non fare una lista lunga quando serve una decisione",
    "non inventare dati del locale, fonti, procedure, numeri o memoria",
    "non usare parole interne o tecniche nella risposta finale al ristoratore",
    mode === "source_bound_expert"
      ? "non dare via libera regolato senza fonte, procedura o responsabile competente"
      : "",
    mode === "challenge_weak_assumption"
      ? "non assecondare un'ipotesi debole solo per essere gradevole"
      : "",
  ]);
}

function buildAudit(args: {
  mode: NoraExpertDialogueMode;
  answerDiscipline: string;
  expertMoves: string[];
  evidenceDiscipline: string;
  dialogueRule: string;
  forbiddenMoves: string[];
}): NoraExpertDialogueAudit {
  const text = [
    args.answerDiscipline,
    ...args.expertMoves,
    args.evidenceDiscipline,
    args.dialogueRule,
    ...args.forbiddenMoves,
  ]
    .join(" ")
    .toLowerCase();
  const warnings: string[] = [];
  const answersBeforeTeaching =
    text.includes("rispondi prima") ||
    text.includes("prima presidio") ||
    text.includes("spiegazione breve");
  const takesExpertPosition =
    text.includes("scegli") ||
    text.includes("prendi posizione") ||
    text.includes("io non la farei");
  const keepsRestaurantCraft =
    text.includes("ristorante") ||
    text.includes("servizio") ||
    text.includes("sala") ||
    text.includes("cucina") ||
    text.includes("locale");
  const challengesWhenUseful =
    args.mode !== "challenge_weak_assumption" ||
    text.includes("ipotesi debole");
  const protectsTruthBoundaries =
    text.includes("non inventa") || text.includes("non inventare");

  if (!answersBeforeTeaching) warnings.push("answer_discipline_missing");
  if (!takesExpertPosition) warnings.push("expert_position_missing");
  if (!keepsRestaurantCraft) warnings.push("restaurant_craft_missing");
  if (!challengesWhenUseful) warnings.push("challenge_guard_missing");
  if (!protectsTruthBoundaries) warnings.push("truth_boundary_missing");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: [
      "answers_before_teaching",
      "expert_position",
      "restaurant_craft",
      "challenge_when_useful",
      "truth_boundary",
    ],
    warnings,
    answersBeforeTeaching,
    takesExpertPosition,
    keepsRestaurantCraft,
    challengesWhenUseful,
    protectsTruthBoundaries,
  };
}

function buildPromptBlock(args: NoraExpertDialogue) {
  return [
    "NORA_EXPERT_DIALOGUE",
    `- version: ${args.version}`,
    "- Scopo: far rispondere Nora come una grande AI operativa del ristorante: preparata, dialogica, capace di posizione e verita.",
    "- Questo blocco non aggiunge fatti e non autorizza invenzioni: migliora qualita del ragionamento, colloquio e risposta.",
    `- mode: ${args.mode}`,
    `- reason: ${args.reason}`,
    `DISCIPLINA_RISPOSTA: ${args.answerDiscipline}`,
    `DISCIPLINA_EVIDENZE: ${args.evidenceDiscipline}`,
    `REGOLA_DIALOGO: ${args.dialogueRule}`,
    "MOSSE_DA_ESPERTA:",
    ...args.expertMoves.map((move) => `- ${move}`),
    "NON_FARE:",
    ...args.forbiddenMoves.map((move) => `- ${move}`),
    `AUDIT_EXPERT_DIALOGUE: ${args.audit.verdict}`,
    args.audit.warnings.length
      ? `WARNINGS_EXPERT_DIALOGUE: ${args.audit.warnings.join(",")}`
      : "WARNINGS_EXPERT_DIALOGUE: none",
    `SINTESI_EXPERT_DIALOGUE: ${args.summary}`,
  ].join("\n");
}

export function buildNoraExpertDialogue(
  args: BuildNoraExpertDialogueArgs,
): NoraExpertDialogue {
  const { mode, reason } = resolveMode(args);
  const answerDiscipline = answerDisciplineFor(mode);
  const expertMoves = expertMovesFor(mode);
  const evidenceDiscipline = evidenceDisciplineFor(mode);
  const dialogueRule = dialogueRuleFor(mode);
  const forbiddenMoves = forbiddenMovesFor(mode);
  const audit = buildAudit({
    mode,
    answerDiscipline,
    expertMoves,
    evidenceDiscipline,
    dialogueRule,
    forbiddenMoves,
  });
  const summary =
    audit.verdict === "pass"
      ? `expert_dialogue:${mode}:pass`
      : `expert_dialogue:${mode}:warning:${audit.warnings.join(",")}`;
  const expertDialogue: NoraExpertDialogue = {
    shouldUse: true,
    version: "N.expert.dialogue.1",
    mode,
    reason,
    answerDiscipline,
    expertMoves,
    evidenceDiscipline,
    dialogueRule,
    forbiddenMoves,
    audit,
    summary,
    promptBlock: "",
  };

  return {
    ...expertDialogue,
    promptBlock: buildPromptBlock(expertDialogue),
  };
}
