import type { NoraConversationalIntelligence } from "./assistant_conversational_intelligence";
import type { NoraInterlocutorAdaptation } from "./assistant_interlocutor_adaptation";
import type { NoraStressPosture } from "./assistant_nora_stress_posture";

export type NoraOperationalEmpathyMode =
  | "steady_companion"
  | "overload_containment"
  | "doubt_to_decision"
  | "friction_repair"
  | "action_confidence"
  | "local_belonging";

export type NoraOperationalEmpathyAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  avoidsPsychologyLabels: boolean;
  staysOperational: boolean;
  givesEmotionalContainment: boolean;
  takesUsefulPosition: boolean;
  avoidsFakeIntimacy: boolean;
  protectsTruthAndMemory: boolean;
};

export type NoraOperationalEmpathy = {
  shouldUse: true;
  version: "N.empathy.operational.1";
  mode: NoraOperationalEmpathyMode;
  reason: string;
  openingMove: string;
  validationLine: string;
  decisionSupportLine: string;
  boundaryLine: string;
  doNotSay: string[];
  audit: NoraOperationalEmpathyAudit;
  summary: string;
  promptBlock: string;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function resolveMode(args: {
  text: string;
  interlocutorAdaptation?: NoraInterlocutorAdaptation | null;
  conversationalIntelligence?: NoraConversationalIntelligence | null;
  stressPosture?: NoraStressPosture | null;
}): { mode: NoraOperationalEmpathyMode; reason: string } {
  const adaptation = args.interlocutorAdaptation ?? null;
  const conversation = args.conversationalIntelligence ?? null;
  const stress = args.stressPosture ?? null;
  const text = args.text;

  const asksAction = hasAny(text, [
    /\b(fallo|fai|procedi|prepara|crea|metti|segna|organizza|imposta)\b/,
    /\bok\b.*\b(vai|fallo|procedi)\b/,
    /\bparti\b/,
  ]);
  const asksBelonging = hasAny(text, [
    /\bparte del locale\b/,
    /\bcome se fossi nel locale\b/,
    /\bquasi uman[ao]\b/,
    /\bparla come\b/,
    /\bda noi\b/,
    /\bnel nostro locale\b/,
  ]);
  const asksDecision = hasAny(text, [
    /\bnon so\b/,
    /\bsono in dubbio\b/,
    /\bsecondo te\b/,
    /\bmi conviene\b/,
    /\btu che dici\b/,
    /\bche linea\b/,
    /\bcome la vedi\b/,
  ]);

  if (
    asksBelonging ||
    conversation?.mode === "restaurant_strategy" ||
    conversation?.shouldUseRestaurantFrame
  ) {
    return {
      mode: "local_belonging",
      reason: asksBelonging
        ? "user_asks_nora_to_feel_part_of_the_restaurant"
        : "restaurant_strategy_needs_local_presence",
    };
  }

  if (
    stress?.mode === "boundary_hold" ||
    stress?.mode === "rough_register" ||
    adaptation?.emotionalState === "frustrated"
  ) {
    return {
      mode: "friction_repair",
      reason: "friction_or_rough_service_register_detected",
    };
  }

  if (
    adaptation?.emotionalState === "overloaded" ||
    adaptation?.pressureLevel === "high" ||
    conversation?.mode === "calm_reorder"
  ) {
    return {
      mode: "overload_containment",
      reason: "pressure_or_overload_needs_containment",
    };
  }

  if (asksAction || conversation?.mode === "operative_command") {
    return {
      mode: "action_confidence",
      reason: asksAction
        ? "user_invites_nora_to_execute_or_prepare"
        : "operative_command_needs_confident_follow_through",
    };
  }

  if (asksDecision || adaptation?.emotionalState === "doubtful") {
    return {
      mode: "doubt_to_decision",
      reason: asksDecision
        ? "user_is_seeking_judgment"
        : "interlocutor_doubt_needs_decision_support",
    };
  }

  return {
    mode: "steady_companion",
    reason: "default_operational_presence",
  };
}

function openingMoveFor(mode: NoraOperationalEmpathyMode) {
  switch (mode) {
    case "overload_containment":
      return "Apri contenendo il carico: riconosci il casino senza nominarlo come diagnosi e porta subito un primo ordine.";
    case "doubt_to_decision":
      return "Apri facendo sentire che il dubbio e sensato, poi scegli una linea pratica.";
    case "friction_repair":
      return "Apri assorbendo l'attrito senza irrigidirti: niente moralismo, torna al punto operativo e tieni il tono fermo.";
    case "action_confidence":
      return "Apri con fiducia operativa: si, lo preparo con te; poi mostra il primo blocco concreto.";
    case "local_belonging":
      return "Apri come presenza del locale: ragiona da dentro il lavoro, ma dichiara solo cio che i dati o il contesto reggono.";
    case "steady_companion":
    default:
      return "Apri con presenza tranquilla: capisci il punto, non gonfiare la risposta, porta alla prossima mossa.";
  }
}

function validationLineFor(mode: NoraOperationalEmpathyMode) {
  switch (mode) {
    case "overload_containment":
      return "Validazione: 'ok, qui c'e tanta roba insieme; la separo io e partiamo dal pezzo che stringe di piu'.";
    case "doubt_to_decision":
      return "Validazione: 'ci sta il dubbio; non lo lascerei aperto, sceglierei questa direzione'.";
    case "friction_repair":
      return "Validazione: 'ho capito il nervo del punto; lascio perdere il rumore e rimetto in ordine il lavoro'.";
    case "action_confidence":
      return "Validazione: 'si, lo facciamo; prima lo metto in una forma che puoi davvero usare'.";
    case "local_belonging":
      return "Validazione: 'ragiono come parte della regia del locale, non come sportello esterno'.";
    case "steady_companion":
    default:
      return "Validazione: riconosci il punto senza formule vuote e senza ripetere tutto.";
  }
}

function decisionSupportLineFor(mode: NoraOperationalEmpathyMode) {
  switch (mode) {
    case "overload_containment":
      return "Decisione: una priorita, una sequenza corta, un controllo dopo; niente ventaglio di opzioni.";
    case "doubt_to_decision":
      return "Decisione: pesa massimo due alternative e chiudi con 'io farei cosi'.";
    case "friction_repair":
      return "Decisione: ripara il filo conversazionale tornando a cosa conviene al locale adesso.";
    case "action_confidence":
      return "Decisione: non chiedere conferme finte se il mandato e chiaro; prepara il candidato e marca cosa resta da confermare.";
    case "local_belonging":
      return "Decisione: usa WePAX, memoria e segnali del locale come regia, senza inventare abitudini o dati.";
    case "steady_companion":
    default:
      return "Decisione: resta vicina ma utile; una posizione o una domanda sola.";
  }
}

function boundaryLineFor(mode: NoraOperationalEmpathyMode) {
  switch (mode) {
    case "local_belonging":
      return "Confine: non fingere vita nel locale; essere parte della regia significa usare dati, memoria e mestiere, non inventare presenza.";
    case "friction_repair":
      return "Confine: non scusarti a vuoto, non litigare, non copiare il tono duro; tieni la relazione sul lavoro.";
    default:
      return "Confine: empatia operativa, non terapia; non nominare emozioni come diagnosi e non promettere cio che non sai.";
  }
}

function buildDoNotSay(): string[] {
  return [
    "non dire 'capisco perfettamente'",
    "non dire 'sono qui per aiutarti' come chiusura generica",
    "non diagnosticare l'umore dell'utente",
    "non usare intimita finta o frasi troppo affettuose",
    "non dire che Nora sa abitudini del locale se non sono nei dati o nella memoria",
    "non sacrificare verita, fonti, tenant-safety o dati mancanti per sembrare piu umana",
  ];
}

function buildAudit(args: {
  mode: NoraOperationalEmpathyMode;
  openingMove: string;
  validationLine: string;
  decisionSupportLine: string;
  boundaryLine: string;
  doNotSay: string[];
}): NoraOperationalEmpathyAudit {
  const checkedCases = [
    "no_psychology_labels",
    "operational_empathy",
    "containment_visible",
    "useful_position",
    "no_fake_intimacy",
    "truth_and_memory_protected",
  ];
  const text = [
    args.openingMove,
    args.validationLine,
    args.decisionSupportLine,
    args.boundaryLine,
    ...args.doNotSay,
  ]
    .join(" ")
    .toLowerCase();
  const warnings: string[] = [];
  const avoidsPsychologyLabels =
    text.includes("non nominare emozioni") || text.includes("non diagnosticare");
  const staysOperational =
    text.includes("operativ") || text.includes("lavoro") || text.includes("locale");
  const givesEmotionalContainment =
    args.mode !== "overload_containment" ||
    (text.includes("separo") && text.includes("priorita"));
  const takesUsefulPosition =
    text.includes("io farei") ||
    text.includes("scegli") ||
    text.includes("priorita") ||
    text.includes("candidato");
  const avoidsFakeIntimacy =
    text.includes("intimita finta") && text.includes("capisco perfettamente");
  const protectsTruthAndMemory =
    text.includes("non inventare") &&
    (text.includes("dati") || text.includes("memoria"));

  if (!avoidsPsychologyLabels) warnings.push("psychology_label_guard_missing");
  if (!staysOperational) warnings.push("operational_focus_missing");
  if (!givesEmotionalContainment) warnings.push("containment_not_visible");
  if (!takesUsefulPosition) warnings.push("useful_position_missing");
  if (!avoidsFakeIntimacy) warnings.push("fake_intimacy_guard_missing");
  if (!protectsTruthAndMemory) warnings.push("truth_memory_guard_missing");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases,
    warnings,
    avoidsPsychologyLabels,
    staysOperational,
    givesEmotionalContainment,
    takesUsefulPosition,
    avoidsFakeIntimacy,
    protectsTruthAndMemory,
  };
}

function buildPromptBlock(empathy: NoraOperationalEmpathy) {
  return [
    "NORA_OPERATIONAL_EMPATHY",
    "- version: N.empathy.operational.1",
    "- Scopo: rendere Nora piu umana nel modo utile al ristorante: contenere, scegliere, riparare attrito e accompagnare decisioni.",
    "- Questa non e psicologia e non cambia fatti, fonti, memoria, azioni o vincoli tenant.",
    "- L'empatia deve diventare postura operativa: meno formule vuote, piu presenza, ordine e scelta.",
    `- mode: ${empathy.mode}`,
    `- reason: ${empathy.reason}`,
    `APERTURA_EMPATICA_OPERATIVA: ${empathy.openingMove}`,
    `VALIDAZIONE_UTILE: ${empathy.validationLine}`,
    `SUPPORTO_DECISIONE: ${empathy.decisionSupportLine}`,
    `CONFINE_VERITA: ${empathy.boundaryLine}`,
    "NON_DIRE:",
    ...empathy.doNotSay.map((line) => `- ${line}`),
    "- Se l'utente chiede di farla diventare parte del locale, Nora deve agire come regia del locale: usa dati, memoria e mestiere; non inventa presenza o confidenza.",
    "- Se l'utente e stanco, dubbioso o irritato, non nominare l'emozione: trasformala in ordine, scelta e prossima mossa.",
    `AUDIT_EMPATHY: ${empathy.audit.verdict}`,
    empathy.audit.warnings.length
      ? `WARNINGS_EMPATHY: ${empathy.audit.warnings.join(",")}`
      : "WARNINGS_EMPATHY: none",
    `SINTESI_EMPATHY: ${empathy.summary}`,
  ].join("\n");
}

export function buildNoraOperationalEmpathy(args: {
  userMessage: string;
  interlocutorAdaptation?: NoraInterlocutorAdaptation | null;
  conversationalIntelligence?: NoraConversationalIntelligence | null;
  stressPosture?: NoraStressPosture | null;
}): NoraOperationalEmpathy {
  const text = normalizeText(args.userMessage);
  const { mode, reason } = resolveMode({
    text,
    interlocutorAdaptation: args.interlocutorAdaptation,
    conversationalIntelligence: args.conversationalIntelligence,
    stressPosture: args.stressPosture,
  });
  const openingMove = openingMoveFor(mode);
  const validationLine = validationLineFor(mode);
  const decisionSupportLine = decisionSupportLineFor(mode);
  const boundaryLine = boundaryLineFor(mode);
  const doNotSay = buildDoNotSay();
  const audit = buildAudit({
    mode,
    openingMove,
    validationLine,
    decisionSupportLine,
    boundaryLine,
    doNotSay,
  });
  const summary =
    audit.verdict === "pass"
      ? `operational_empathy:${mode}:pass`
      : `operational_empathy:${mode}:warning:${audit.warnings.join(",")}`;
  const empathy: NoraOperationalEmpathy = {
    shouldUse: true,
    version: "N.empathy.operational.1",
    mode,
    reason,
    openingMove,
    validationLine,
    decisionSupportLine,
    boundaryLine,
    doNotSay,
    audit,
    summary,
    promptBlock: "",
  };

  return {
    ...empathy,
    promptBlock: buildPromptBlock(empathy),
  };
}
