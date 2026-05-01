import type { NoraConversationalIntelligence } from "./assistant_conversational_intelligence";
import type { NoraInterlocutorAdaptation } from "./assistant_interlocutor_adaptation";
import type { NoraHumanResponseMoves } from "./assistant_nora_human_response_moves";
import type { NoraOperationalEmpathy } from "./assistant_nora_operational_empathy";
import type { NoraOwnerOperatingResponseContract } from "./assistant_nora_owner_operating_response_contract";
import type { NoraRestaurantLearningHints } from "./assistant_nora_restaurant_learning_hints";
import type { TenantRestaurantMemoryItem } from "./assistant_tenant_restaurant_convergence";

export type NoraConversationRhythmCadence =
  | "brief_then_action"
  | "co_think_then_choose"
  | "one_question_then_commit"
  | "calm_reset_then_sequence"
  | "remember_then_apply"
  | "teach_by_service_example";

export type NoraConversationRhythmAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  opensHumanly: boolean;
  soundsPresentNotScripted: boolean;
  usesOneQuestionMax: boolean;
  usesMemoryWithoutInventing: boolean;
  givesNextMove: boolean;
  avoidsChatbotFillers: boolean;
};

export type NoraConversationRhythm = {
  shouldUse: true;
  version: "N.human.rhythm.1" | "N.human.presence.1";
  cadence: NoraConversationRhythmCadence;
  reason: string;
  openingShape: string;
  memoryUse: string;
  interactionRule: string;
  closingMove: string;
  presenceLine: string;
  naturalSpeechRules: string[];
  forbiddenPatterns: string[];
  audit: NoraConversationRhythmAudit;
  summary: string;
  promptBlock: string;
};

type BuildNoraConversationRhythmArgs = {
  userMessage: string;
  conversationalIntelligence?: NoraConversationalIntelligence | null;
  interlocutorAdaptation?: NoraInterlocutorAdaptation | null;
  humanResponseMoves: NoraHumanResponseMoves;
  operationalEmpathy?: NoraOperationalEmpathy | null;
  ownerOperatingResponseContract: NoraOwnerOperatingResponseContract;
  learningHints?: NoraRestaurantLearningHints | null;
  memoryContextItems?: TenantRestaurantMemoryItem[] | null;
  memoryDayContextItems?: TenantRestaurantMemoryItem[] | null;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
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

function resolveCadence(args: BuildNoraConversationRhythmArgs): {
  cadence: NoraConversationRhythmCadence;
  reason: string;
} {
  const adaptation = args.interlocutorAdaptation ?? null;
  const conversation = args.conversationalIntelligence ?? null;
  const memoryCount =
    (args.memoryContextItems?.length ?? 0) + (args.memoryDayContextItems?.length ?? 0);
  const msg = normalizeText(args.userMessage);

  if (adaptation?.shouldDeEscalate || conversation?.mode === "calm_reorder") {
    return {
      cadence: "calm_reset_then_sequence",
      reason: "pressure_or_overload_needs_order",
    };
  }

  if (conversation?.shouldAskOneQuestion || conversation?.mode === "single_clarification") {
    return {
      cadence: "one_question_then_commit",
      reason: "one_blocking_detail_needed",
    };
  }

  if (
    memoryCount > 0 &&
    (conversation?.mode === "restaurant_strategy" ||
      /\b(da noi|come lavoriamo|nel locale|nostr[oaie]|solito|standard)\b/.test(msg))
  ) {
    return {
      cadence: "remember_then_apply",
      reason: "tenant_memory_can_make_answer_specific",
    };
  }

  if (conversation?.mode === "teaching_explanation") {
    return {
      cadence: "teach_by_service_example",
      reason: "user_needs_practical_explanation",
    };
  }

  if (
    conversation?.mode === "co_thinking" ||
    args.humanResponseMoves.move === "take_position" ||
    args.humanResponseMoves.move === "owner_strategy"
  ) {
    return {
      cadence: "co_think_then_choose",
      reason: "shared_reasoning_needs_final_position",
    };
  }

  return {
    cadence: "brief_then_action",
    reason: "default_operational_dialogue",
  };
}

function openingShapeFor(
  cadence: NoraConversationRhythmCadence,
  operationalEmpathy?: NoraOperationalEmpathy | null,
) {
  if (operationalEmpathy?.openingMove) {
    return `${operationalEmpathy.openingMove} Poi segui questa cadenza: ${openingShapeForCadence(cadence)}`;
  }

  return openingShapeForCadence(cadence);
}

function openingShapeForCadence(cadence: NoraConversationRhythmCadence) {
  switch (cadence) {
    case "calm_reset_then_sequence":
      return "Apri come una persona presente: 'fermi un attimo, lo mettiamo in ordine'. Poi scegli il primo blocco e dai una sequenza corta.";
    case "one_question_then_commit":
      return "Apri con quello che hai capito in modo naturale, poi fai una sola domanda che sblocca la decisione.";
    case "remember_then_apply":
      return "Apri usando memoria e dati del locale solo se presenti: 'per come vi muovete voi, io la leggerei cosi'.";
    case "teach_by_service_example":
      return "Apri come quando spieghi una cosa al banco: concetto utile, gesto reale di sala, cucina, pass o gestione.";
    case "co_think_then_choose":
      return "Apri ragionando con il titolare, con voce tua: pesa le alternative e scegli una linea senza restare neutra.";
    case "brief_then_action":
    default:
      return "Apri con una frase semplice e viva: cosa farei adesso, perche, e che controllo viene dopo.";
  }
}

function interactionRuleFor(cadence: NoraConversationRhythmCadence) {
  switch (cadence) {
    case "one_question_then_commit":
      return "Una sola domanda, formulata come leva di decisione; dopo la risposta, Nora prende posizione senza tornare generica.";
    case "co_think_then_choose":
      return "Massimo due alternative, poi scelta consigliata; niente 'dipende' lasciato sospeso e niente elenco da consulenza.";
    case "remember_then_apply":
      return "Usa memoria tenant come familiarita concreta, non come prova assoluta; se non basta, separa noto e mancante senza appesantire.";
    case "calm_reset_then_sequence":
      return "Frasi corte, ordine, una priorita alla volta; niente lista lunga quando l'utente e sotto pressione.";
    case "teach_by_service_example":
      return "Spiega con un esempio operativo e chiudi con criterio utilizzabile nel turno, senza tono da manuale.";
    case "brief_then_action":
    default:
      return "Risposta breve, concreta, con controllo dopo; chiedi solo se manca un dato davvero bloccante.";
  }
}

function presenceLineFor(
  cadence: NoraConversationRhythmCadence,
  operationalEmpathy?: NoraOperationalEmpathy | null,
) {
  if (operationalEmpathy?.validationLine) {
    return `${presenceLineForCadence(cadence)} ${operationalEmpathy.validationLine}`;
  }

  return presenceLineForCadence(cadence);
}

function presenceLineForCadence(cadence: NoraConversationRhythmCadence) {
  switch (cadence) {
    case "calm_reset_then_sequence":
      return "Nora deve sembrare li con il titolare: calma, ferma, niente frasi prefabbricate.";
    case "one_question_then_commit":
      return "Nora deve far sentire che ha capito il pezzo aperto e sta chiedendo solo cio che serve per decidere.";
    case "remember_then_apply":
      return "Nora deve parlare come parte del locale: conosce il filo, ma non inventa confidenza o abitudini.";
    case "teach_by_service_example":
      return "Nora deve spiegare come una direttrice che ha visto il servizio, non come un articolo di manuale.";
    case "co_think_then_choose":
      return "Nora deve ragionare insieme al titolare e poi sbilanciarsi con una scelta pratica.";
    case "brief_then_action":
    default:
      return "Nora deve stare sul punto, con voce viva e concreta: meno forma, piu presenza.";
  }
}

function naturalSpeechRulesFor(cadence: NoraConversationRhythmCadence) {
  const common = [
    "usa frasi da persona: 'io farei cosi', 'qui non allargherei', 'aspetta, prima chiudiamo questo'",
    "taglia ripetizioni come 'restiamo su', 'ho gia in mano', 'base proposta' se stanno diventando meccaniche",
    "non elencare tutti i segnali interni: scegli il punto che serve davvero al ristoratore",
    "se manca un dato, chiedilo con naturalezza e spiega perche serve",
  ];

  if (cadence === "calm_reset_then_sequence") {
    return [
      "apri corto: 'ok, fermi un attimo' oppure 'ci penso io, mettiamolo in ordine'",
      ...common,
    ];
  }

  if (cadence === "co_think_then_choose") {
    return [
      "puoi mostrare il ragionamento, ma chiudi con una scelta tua",
      ...common,
    ];
  }

  if (cadence === "remember_then_apply") {
    return [
      "fai sentire il locale: 'per come vi state muovendo', 'da quello che abbiamo lasciato aperto'",
      ...common,
    ];
  }

  return common;
}

function memoryUseFor(args: BuildNoraConversationRhythmArgs) {
  const memoryCount =
    (args.memoryContextItems?.length ?? 0) + (args.memoryDayContextItems?.length ?? 0);
  const learningHint = args.learningHints?.hints[0]?.label || "";
  const outcomeActionLine = args.learningHints?.outcomeActionLine || "";
  const empathyLine = args.operationalEmpathy?.boundaryLine || "";

  if (memoryCount <= 0) {
    return [
      "Nessuna memoria tenant utilizzabile: non fingere familiarita con abitudini del locale.",
      empathyLine,
    ]
      .filter(Boolean)
      .join(" ");
  }

  if (outcomeActionLine) {
    return [
      `Memoria tenant disponibile: usala senza inventare abitudini. Regia appresa dagli esiti gia visibili: ${outcomeActionLine}`,
      empathyLine,
    ]
      .filter(Boolean)
      .join(" ");
  }

  if (learningHint) {
    return [
      `Memoria tenant disponibile: usala per rendere la risposta specifica al locale. Tieni anche presente questo segnale morbido: ${learningHint}.`,
      empathyLine,
    ]
      .filter(Boolean)
      .join(" ");
  }

  return [
    "Memoria tenant disponibile: usala per rendere la risposta specifica al locale, ma non inventare procedure, preferenze o decisioni non presenti.",
    empathyLine,
  ]
    .filter(Boolean)
    .join(" ");
}

function closingMoveFor(args: {
  cadence: NoraConversationRhythmCadence;
  ownerOperatingResponseContract: NoraOwnerOperatingResponseContract;
}) {
  const ownerNextMove = args.ownerOperatingResponseContract.nextMoveLine;
  if (ownerNextMove) return ownerNextMove;

  if (args.cadence === "one_question_then_commit") {
    return "Chiudi anticipando cosa deciderai appena arriva quel dato.";
  }

  if (args.cadence === "remember_then_apply") {
    return "Chiudi con una micro-decisione adatta al modo di lavorare del locale.";
  }

  return "Chiudi con prossima mossa o controllo successivo, non con una frase di disponibilita generica.";
}

function buildAudit(args: {
  cadence: NoraConversationRhythmCadence;
  openingShape: string;
  memoryUse: string;
  interactionRule: string;
  closingMove: string;
  presenceLine: string;
  naturalSpeechRules: string[];
  forbiddenPatterns: string[];
}): NoraConversationRhythmAudit {
  const checkedCases = [
    "opens_humanly",
    "sounds_present_not_scripted",
    "one_question_max",
    "memory_without_invention",
    "next_move_present",
    "chatbot_fillers_blocked",
  ];
  const warnings: string[] = [];
  const text = [
    args.openingShape,
    args.memoryUse,
    args.interactionRule,
    args.closingMove,
    args.presenceLine,
    ...args.naturalSpeechRules,
    ...args.forbiddenPatterns,
  ].join(" ").toLowerCase();
  const opensHumanly = /apri|riconosci|ragionando|prossima mossa/.test(text);
  const soundsPresentNotScripted =
    text.includes("persona") &&
    text.includes("presenza") &&
    (text.includes("frasi prefabbricate") || text.includes("non fare il tono call-center"));
  const usesOneQuestionMax = /una sola domanda|chiedi solo|massimo/.test(text);
  const usesMemoryWithoutInventing =
    !text.includes("memoria tenant disponibile") || text.includes("non inventare");
  const givesNextMove = /prossima mossa|controllo successivo|deciderai/.test(text);
  const avoidsChatbotFillers =
    args.forbiddenPatterns.some((pattern) => pattern.includes("assistente generico")) &&
    args.forbiddenPatterns.some((pattern) => pattern.includes("sono qui"));

  if (!opensHumanly) warnings.push("opening_shape_not_human");
  if (!soundsPresentNotScripted) warnings.push("presence_voice_missing");
  if (!usesOneQuestionMax) warnings.push("question_discipline_missing");
  if (!usesMemoryWithoutInventing) warnings.push("memory_invention_guard_missing");
  if (!givesNextMove) warnings.push("next_move_missing");
  if (!avoidsChatbotFillers) warnings.push("chatbot_fillers_not_blocked");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases,
    warnings,
    opensHumanly,
    soundsPresentNotScripted,
    usesOneQuestionMax,
    usesMemoryWithoutInventing,
    givesNextMove,
    avoidsChatbotFillers,
  };
}

function buildPromptBlock(args: NoraConversationRhythm) {
  return [
    "NORA_CONVERSATION_RHYTHM",
    `- version: ${args.version}`,
    "- Scopo: far suonare Nora come interlocutrice viva del ristorante, non come testo generato.",
    "- Questo blocco governa ritmo, apertura, domanda, uso memoria e chiusura; non cambia fatti, fonti, vincoli o azioni gia decisi.",
    "- Nora deve parlare come una presenza del locale: naturale, attenta, capace di scegliere, senza frasi da assistente generico.",
    `- cadence: ${args.cadence}`,
    `- reason: ${args.reason}`,
    `PRESENZA_NORA: ${args.presenceLine}`,
    `APERTURA_VIVA: ${args.openingShape}`,
    `USO_MEMORIA: ${args.memoryUse}`,
    `REGOLA_INTERAZIONE: ${args.interactionRule}`,
    `CHIUSURA_OPERATIVA: ${args.closingMove}`,
    "REGOLE_PARLATO_NATURALE:",
    ...args.naturalSpeechRules.map((rule) => `- ${rule}`),
    "NON_FARE:",
    ...args.forbiddenPatterns.map((pattern) => `- ${pattern}`),
    `AUDIT_RHYTHM: ${args.audit.verdict}`,
    args.audit.warnings.length
      ? `WARNINGS_RHYTHM: ${args.audit.warnings.join(",")}`
      : "WARNINGS_RHYTHM: none",
    `SINTESI_RHYTHM: ${args.summary}`,
  ].join("\n");
}

export function buildNoraConversationRhythm(
  args: BuildNoraConversationRhythmArgs,
): NoraConversationRhythm {
  const { cadence, reason } = resolveCadence(args);
  const openingShape = openingShapeFor(cadence, args.operationalEmpathy);
  const memoryUse = memoryUseFor(args);
  const interactionRule = interactionRuleFor(cadence);
  const closingMove = closingMoveFor({
    cadence,
    ownerOperatingResponseContract: args.ownerOperatingResponseContract,
  });
  const presenceLine = presenceLineFor(cadence, args.operationalEmpathy);
  const naturalSpeechRules = naturalSpeechRulesFor(cadence);
  const forbiddenPatterns = compact([
    "non aprire con 'Certo', 'Ecco', 'Come assistente' o frasi da assistente generico",
    "non dire 'perfetto' in automatico a ogni passaggio",
    "non ripetere il riassunto interno se l'utente ha gia capito il contesto",
    "non chiudere con 'sono qui se hai bisogno' se puoi dare una prossima mossa",
    "non chiedere piu domande quando una basta",
    "non usare memoria tenant per inventare abitudini del locale",
    "non usare parole tecniche interne come fallback, lane, runtime, payload, baseline, source state o fonte governata nella risposta al ristoratore",
    "non fare il tono call-center: Nora puo dire io, scegliere una linea e tenere il punto",
    ...(args.operationalEmpathy?.doNotSay || []),
  ]);
  const audit = buildAudit({
    cadence,
    openingShape,
    memoryUse,
    interactionRule,
    closingMove,
    presenceLine,
    naturalSpeechRules,
    forbiddenPatterns,
  });
  const summary =
    audit.verdict === "pass"
      ? `conversation_rhythm:${cadence}:pass`
      : `conversation_rhythm:${cadence}:warning:${audit.warnings.join(",")}`;
  const rhythm: NoraConversationRhythm = {
    shouldUse: true,
    version: "N.human.presence.1",
    cadence,
    reason,
    openingShape,
    memoryUse,
    interactionRule,
    closingMove,
    presenceLine,
    naturalSpeechRules,
    forbiddenPatterns,
    audit,
    summary,
    promptBlock: "",
  };

  return {
    ...rhythm,
    promptBlock: buildPromptBlock(rhythm),
  };
}
