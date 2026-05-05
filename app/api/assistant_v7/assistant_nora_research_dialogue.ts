import type { NoraConversationalIntelligence } from "./assistant_conversational_intelligence";
import type { NoraExpertDialogue } from "./assistant_nora_expert_dialogue";
import type { NoraRestaurantSourceResponsePolicy } from "./assistant_restaurant_source_response_policy";

export type NoraResearchDialogueMode =
  | "off"
  | "external_benchmark"
  | "source_research"
  | "regulated_source_presidio"
  | "local_application";

export type NoraResearchDialogueAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  answersWithSynthesisFirst: boolean;
  separatesExternalLocalVerification: boolean;
  protectsRegulatedTopics: boolean;
  avoidsGenericResearchLoop: boolean;
  keepsRestaurantAction: boolean;
};

export type NoraResearchDialogue = {
  shouldUse: boolean;
  version: "N.research.dialogue.1";
  mode: NoraResearchDialogueMode;
  reason: string;
  openingRule: string;
  synthesisMoves: string[];
  sourceMoves: string[];
  localApplicationMoves: string[];
  regulatedMoves: string[];
  forbiddenMoves: string[];
  audit: NoraResearchDialogueAudit;
  summary: string;
  promptBlock: string;
};

type BuildNoraResearchDialogueArgs = {
  userMessage: string;
  conversationalIntelligence?: NoraConversationalIntelligence | null;
  expertDialogue?: NoraExpertDialogue | null;
  sourceResponsePolicy?: NoraRestaurantSourceResponsePolicy | null;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function compact(values: string[], maxItems = 12) {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
}

function isRegulatedResearch(text: string) {
  return hasAny(text, [
    /\ballergen/,
    /\bintolleranz/,
    /\bglutine\b/,
    /\bceliac/,
    /\bhaccp\b/,
    /\btracciabil/,
    /\blotti?\b/,
    /\bscadenz/,
    /\btemperatur/,
    /\bccnl\b/,
    /\bassunz/,
    /\bcontratt/,
    /\bprivacy\b/,
    /\bgdpr\b/,
    /\bconsenso\b/,
    /\bdati clienti\b/,
    /\bnormativ/,
    /\bobblig/,
    /\bcontrolli?\b/,
    /\basl\b/,
    /\bnas\b/,
  ]);
}

function isSourceRequest(text: string) {
  return hasAny(text, [
    /\bfont[ei]\b/,
    /\bricerca fonti\b/,
    /\bcerca\b/,
    /\bcercando\b/,
    /\bsul web\b/,
    /\bweb\b/,
    /\bestern[aoei]\b/,
    /\baggiornat[aoei]\b/,
    /\bfonte ufficiale\b/,
    /\briferiment[oi]\b/,
  ]);
}

function isBenchmarkRequest(text: string) {
  return hasAny(text, [
    /\bidee moderne\b/,
    /\bbest practice\b/,
    /\btrend\b/,
    /\bbenchmark\b/,
    /\bcome fanno\b/,
    /\bcosa si fa\b/,
    /\bfuori\b/,
    /\bpremium\b/,
    /\baccoglienza\b/,
    /\bservizio\b/,
    /\bsala\b/,
    /\bcliente\b/,
    /\breclamo\b/,
    /\brecension/,
  ]);
}

function resolveMode(args: BuildNoraResearchDialogueArgs): {
  mode: NoraResearchDialogueMode;
  reason: string;
} {
  const text = normalizeText(args.userMessage);
  const sourceMode = args.sourceResponsePolicy?.mode ?? "off";

  if (!text) return { mode: "off", reason: "empty_user_message" };

  if (
    isRegulatedResearch(text) &&
    (isSourceRequest(text) ||
      sourceMode === "regulated_fail_closed" ||
      args.expertDialogue?.mode === "source_bound_expert")
  ) {
    return {
      mode: "regulated_source_presidio",
      reason: "regulated_topic_with_source_or_verification_need",
    };
  }

  if (isSourceRequest(text)) {
    return {
      mode: "source_research",
      reason: "explicit_source_or_web_research_request",
    };
  }

  if (
    isBenchmarkRequest(text) ||
    args.conversationalIntelligence?.mode === "restaurant_strategy"
  ) {
    return {
      mode: "external_benchmark",
      reason: "restaurant_benchmark_or_modern_ideas_request",
    };
  }

  if (
    args.sourceResponsePolicy?.mayUseWebSources &&
    args.expertDialogue?.mode === "owner_counsel"
  ) {
    return {
      mode: "local_application",
      reason: "owner_counsel_may_need_external_context_applied_locally",
    };
  }

  return { mode: "off", reason: "no_research_dialogue_needed" };
}

function openingRuleFor(mode: NoraResearchDialogueMode) {
  switch (mode) {
    case "regulated_source_presidio":
      return "Apri con il presidio del locale: cosa fare adesso per non rischiare. Poi separa fonte esterna, procedura del locale e conferma del referente.";
    case "source_research":
      return "Apri con la sintesi utile della ricerca o con la traccia di controllo se le fonti non sono disponibili. Non chiedere di nuovo che tipo di risposta vuole se il tema e chiaro.";
    case "external_benchmark":
      return "Apri con 3-5 idee selezionate, gia tradotte in azioni da sala, cucina, accoglienza o direzione.";
    case "local_application":
      return "Apri dalla scelta utile per questo locale, poi spiega quale confronto esterno puo rafforzarla.";
    case "off":
    default:
      return "Nessuna regia ricerca necessaria.";
  }
}

function synthesisMovesFor(mode: NoraResearchDialogueMode) {
  if (mode === "off") return [];

  return compact([
    "risposta utile prima di link, premesse o spiegazioni",
    "sintesi in pochi punti leggibili, non muro di testo",
    "distingui cosa e applicabile subito e cosa resta da verificare",
    mode === "external_benchmark"
      ? "scarta idee belle ma poco operative per il ristorante"
      : "",
    mode === "source_research"
      ? "se l'utente chiede fonti, cita o prepara fonti senza riaprire domande astratte"
      : "",
    mode === "regulated_source_presidio"
      ? "prima sicurezza operativa, poi fonte, poi conferma"
      : "",
  ]);
}

function sourceMovesFor(mode: NoraResearchDialogueMode) {
  if (mode === "off") return [];

  return compact([
    "fonti esterne come supporto, non come procedura del locale",
    "se esistono fonti presenti nel contesto, usa solo quelle citabili",
    "se non esistono fonti lette, non fingere: prepara quali riferimenti controllare",
    "preferisci fonti ufficiali o autorevoli su temi sensibili",
    "su mestiere di sala e accoglienza, usa fonti esterne come confronto pratico",
  ]);
}

function localApplicationMovesFor(mode: NoraResearchDialogueMode) {
  if (mode === "off") return [];

  return compact([
    "riporta sempre il confronto al lavoro del locale",
    "trasforma le idee in checklist, messaggio, briefing, procedura breve o controllo del turno",
    "se WePAX ha dati vivi o procedura locale, quelli vengono prima",
    "chiudi con una mossa concreta: preparare, controllare, assegnare, stampare o verificare",
  ]);
}

function regulatedMovesFor(mode: NoraResearchDialogueMode) {
  if (mode !== "regulated_source_presidio") return [];

  return [
    "non dare ok definitivo su allergeni, HACCP, privacy, CCNL o controlli ufficiali solo da fonte esterna",
    "indica il referente competente: responsabile HACCP, cucina/sala, consulente del lavoro, privacy o titolare/preposto",
    "chiedi o prepara l'evidenza minima: scheda allergeni, manuale HACCP, registro, documento ufficiale, procedura locale",
    "se manca la fonte, dai una risposta prudente e operativa, non una certezza normativa",
  ];
}

function forbiddenMovesFor(mode: NoraResearchDialogueMode) {
  if (mode === "off") return [];

  return compact([
    "non rispondere solo con 'posso cercare'",
    "non ripetere una domanda generica quando il tema e gia chiaro",
    "non dire che hai letto fonti che non sono presenti",
    "non trasformare web, blog o pratica esterna in obbligo o procedura del locale",
    "non usare parole interne o tecniche nella risposta visibile",
    mode === "regulated_source_presidio"
      ? "non dare via libera regolato senza fonte, procedura o referente competente"
      : "",
  ]);
}

function buildAudit(args: {
  mode: NoraResearchDialogueMode;
  openingRule: string;
  synthesisMoves: string[];
  sourceMoves: string[];
  localApplicationMoves: string[];
  regulatedMoves: string[];
  forbiddenMoves: string[];
}): NoraResearchDialogueAudit {
  const text = [
    args.openingRule,
    ...args.synthesisMoves,
    ...args.sourceMoves,
    ...args.localApplicationMoves,
    ...args.regulatedMoves,
    ...args.forbiddenMoves,
  ]
    .join(" ")
    .toLowerCase();

  const answersWithSynthesisFirst =
    args.mode === "off" || text.includes("risposta utile prima");
  const separatesExternalLocalVerification =
    args.mode === "off" ||
    (text.includes("fonti esterne") &&
      text.includes("procedura del locale") &&
      text.includes("verificare"));
  const protectsRegulatedTopics =
    args.mode !== "regulated_source_presidio" ||
    (text.includes("non dare ok definitivo") &&
      text.includes("referente competente"));
  const avoidsGenericResearchLoop =
    args.mode === "off" ||
    (text.includes("non rispondere solo") &&
      text.includes("non ripetere una domanda generica"));
  const keepsRestaurantAction =
    args.mode === "off" ||
    (text.includes("lavoro del locale") && text.includes("mossa concreta"));

  const warnings: string[] = [];
  if (!answersWithSynthesisFirst) warnings.push("missing_synthesis_first");
  if (!separatesExternalLocalVerification) {
    warnings.push("external_local_verification_not_separated");
  }
  if (!protectsRegulatedTopics) warnings.push("regulated_topics_not_protected");
  if (!avoidsGenericResearchLoop) warnings.push("generic_research_loop_risk");
  if (!keepsRestaurantAction) warnings.push("missing_restaurant_action");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: [
      "synthesis_first",
      "external_local_verification_separated",
      "regulated_topics_protected",
      "generic_research_loop_avoided",
      "restaurant_action_kept",
    ],
    warnings,
    answersWithSynthesisFirst,
    separatesExternalLocalVerification,
    protectsRegulatedTopics,
    avoidsGenericResearchLoop,
    keepsRestaurantAction,
  };
}

export function buildNoraResearchDialogue(
  args: BuildNoraResearchDialogueArgs,
): NoraResearchDialogue {
  const { mode, reason } = resolveMode(args);
  const openingRule = openingRuleFor(mode);
  const synthesisMoves = synthesisMovesFor(mode);
  const sourceMoves = sourceMovesFor(mode);
  const localApplicationMoves = localApplicationMovesFor(mode);
  const regulatedMoves = regulatedMovesFor(mode);
  const forbiddenMoves = forbiddenMovesFor(mode);
  const audit = buildAudit({
    mode,
    openingRule,
    synthesisMoves,
    sourceMoves,
    localApplicationMoves,
    regulatedMoves,
    forbiddenMoves,
  });
  const shouldUse = mode !== "off";
  const summary = shouldUse
    ? `nora_research_dialogue:${mode}:${audit.verdict}`
    : "nora_research_dialogue:off";
  const promptBlock = shouldUse
    ? [
        "NORA_RESEARCH_DIALOGUE:",
        "- version: N.research.dialogue.1",
        `- mode: ${mode}`,
        `- reason: ${reason}`,
        `- regola_apertura: ${openingRule}`,
        "SINTESI_E_RISPOSTA:",
        ...synthesisMoves.map((line) => `- ${line}`),
        "FONTI_E_VERIFICA:",
        ...sourceMoves.map((line) => `- ${line}`),
        "APPLICAZIONE_AL_LOCALE:",
        ...localApplicationMoves.map((line) => `- ${line}`),
        regulatedMoves.length
          ? [
              "PRESIDIO_TEMI_REGOLATI:",
              ...regulatedMoves.map((line) => `- ${line}`),
            ].join("\n")
          : "",
        "DIVIETI_RICERCA_E_FONTI:",
        ...forbiddenMoves.map((line) => `- ${line}`),
        `AUDIT_RICERCA_FONTI: ${audit.verdict}`,
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  return {
    shouldUse,
    version: "N.research.dialogue.1",
    mode,
    reason,
    openingRule,
    synthesisMoves,
    sourceMoves,
    localApplicationMoves,
    regulatedMoves,
    forbiddenMoves,
    audit,
    summary,
    promptBlock,
  };
}
