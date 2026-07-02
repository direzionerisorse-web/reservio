import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { AssistantUiContext } from "./assistant_nora_prompt";

export type NoraConversationContinuationConfidence =
  | "low"
  | "medium"
  | "high";

export type NoraConversationContinuationKind =
  | "confirmation"
  | "format_transform"
  | "content_refinement"
  | "correction"
  | "source_request"
  | "printable_request"
  | "staff_version"
  | "customer_version"
  | "whatsapp_message"
  | "unknown";

export type NoraConversationCarry = {
  activeTopicLabel: string | null;
  previousUserMessage: string;
  lastAssistantLead: string;
  lastAssistantMessage: string;
  lastRecommendedNextStep: string;
  currentPriority: string;
  currentIntent: string;
  lastMicroGoal: string;
  activeFlowType: string | null;
  activeFlowSummary: string;
};

export type NoraConversationContinuationDecision = {
  shouldContinue: boolean;
  confidence: NoraConversationContinuationConfidence;
  kind: NoraConversationContinuationKind;
  activeTopicLabel: string | null;
  explicitNewIntentBreak: boolean;
  protectedFromSetup: boolean;
  protectedFromNavigation: boolean;
  promptBlock: string;
  suggestedLocalAnswer?: string | null;
  reasons: string[];
};

type ShortFollowUpDetection = {
  detected: boolean;
  kind: NoraConversationContinuationKind;
  reasons: string[];
};

const CONFIRMATION_PATTERNS = [
  /^(si|sì|ok|okay|va bene|procedi|andiamo|vai|continua)$/,
  /^(si|sì|ok|okay|va bene)\s+(fai|fallo|falla|prepara|preparala|procedi|vai|continua)$/,
  /^(fai|fallo|falla|prepara|preparala|procedi|vai|andiamo|continua)$/,
];

const FORMAT_PATTERNS = [
  /\bcheck\s*list\b/,
  /\bchecklist\b/,
  /\bprocedura\b/,
  /\btabella\b/,
  /\bversione breve\b/,
  /\bversione sintetica\b/,
  /\bword\b/,
  /\bpdf\b/,
];

const PRINTABLE_PATTERNS = [
  /\bstampabile\b/,
  /\bstampa\b/,
  /\bstampare\b/,
  /\bda stampare\b/,
  /\bversione stampa\b/,
];

const REFINEMENT_PATTERNS = [
  /\bpiu operativa\b/,
  /\bpiu pratic[ao]\b/,
  /\bpiu semplice\b/,
  /\bpiu chiara\b/,
  /\bpiu premium\b/,
  /\bpiu elegante\b/,
  /\bpiu da ristorante\b/,
  /\bmeno tecnica\b/,
  /\bmeno astratta\b/,
];

const SOURCE_PATTERNS = [
  /\bcon fonti\b/,
  /\bfonti\b/,
  /\bfonte\b/,
  /\bdal web\b/,
  /\bsul web\b/,
  /\bonline\b/,
  /\bcerca\b/,
  /\bverifica\b/,
];

const CORRECTION_PATTERNS = [
  /\bnon cosi\b/,
  /\bno\b/,
  /\bintendevo\b/,
  /\bquesta no\b/,
  /\bquesto no\b/,
  /\bmeglio\b/,
  /\bmanca\b/,
  /\bnon mi hai messo\b/,
  /\brifalla\b/,
  /\brifallo\b/,
  /\bcorreggi\b/,
];

const STAFF_PATTERNS = [/\bversione staff\b/, /\bper lo staff\b/, /\bstaff\b/];
const CUSTOMER_PATTERNS = [
  /\bversione cliente\b/,
  /\bper il cliente\b/,
  /\bper i clienti\b/,
  /\bcliente\b/,
  /\bclienti\b/,
];
const WHATSAPP_PATTERNS = [
  /\bwhatsapp\b/,
  /\bmessaggio whatsapp\b/,
  /\bmessaggio wa\b/,
];
const NAVIGATION_TARGET_PATTERN =
  /\b(giornata|oggi|prenotazioni|calendario|calendar|tavoli|sala|sala live|live|clienti|rubrica|eventi|preventivi|staff|turni|riordini|menu|haccp|servizio|richiami|telefonate|conoscenza|memoria|manuale|impostazioni|settings|director|analytics|ordini)\b/;

const NAVIGATION_VERB_PATTERN =
  /\b(apri|aprimi|vai|portami|entra|fammi vedere|mostrami)\b/;

const OPERATIONAL_NEW_INTENT_PATTERNS = [
  /\b(segna|marca|metti|chiudi|registra)\b.{0,30}\b(no\s+show|no_show|noshow)\b/,
];

const NEW_INTENT_BREAK_PATTERNS = [
  /\b(ricordami|mi ricordi|mi ricorderesti|me lo ricordi|promemoria|metti un promemoria|fammi ricordare|ricordamelo)\b/,
  /\b(che promemoria|quali promemoria|stato promemoria|annulla promemoria|cancella promemoria)\b/,
  /\b(apri|aprimi|vai|portami|mostrami|fammi vedere)\b.{0,40}\b(giornata|oggi|prenotazioni|calendario|calendar|tavoli|sala|sala live|live|clienti|rubrica|eventi|preventivi|staff|turni|riordini|menu|haccp|servizio|richiami|telefonate|conoscenza|memoria|manuale|impostazioni|settings|director|analytics|ordini)\b/,
  /\b(nuova prenotazione|nuovo evento|nuovo preventivo|crea una prenotazione|crea un evento)\b/,
  ...OPERATIONAL_NEW_INTENT_PATTERNS,
];

const NAVIGATION_PATTERNS = [
  /\b(apri|aprimi|vai|portami|entra|fammi vedere|mostrami)\b.{0,40}\b(giornata|oggi|prenotazioni|calendario|calendar|tavoli|sala|sala live|live|clienti|rubrica|eventi|preventivi|staff|turni|riordini|menu|haccp|servizio|richiami|telefonate|conoscenza|memoria|manuale|impostazioni|settings|director|analytics|ordini)\b/,
  /^\/(giornata|oggi|tavoli|calendario|calendar|prenotazioni|clienti|staff|turni|eventi|haccp|servizio|richiami|conoscenza|manuale|analytics|director|ordini)\b/,
];

const SETUP_OR_IDENTITY_TARGET_PATTERNS = [
  /\bnome locale\b/,
  /\bindirizzo\b/,
  /\bdescrizione locale\b/,
  /\banagrafica\b/,
  /\bimpostazioni\b/,
  /\bsettings\b/,
  /\bidentita\b/,
];

const HOSPITALITY_TOPIC_PATTERNS: Array<[RegExp, string]> = [
  [/\baccoglienza\b/, "accoglienza clienti"],
  [/\bospitalita\b|\bhospitality\b/, "ospitalità e servizio"],
  [/\bservizio di sala\b|\bsala\b|\bcamerier[ei]\b|\bmaitre\b/, "servizio di sala"],
  [/\breclami?\b|\bcliente arrabbiato\b|\bcliente nervoso\b/, "gestione clienti delicati"],
  [/\brecension[ei]\b|\breputation\b/, "recensioni e reputazione"],
  [/\bwhatsapp\b|\bmessaggio cliente\b|\bcomunicazione cliente\b/, "comunicazione cliente"],
  [/\bstaff\b|\bsquadra\b|\bbriefing\b|\bdebrief\b/, "staff e servizio"],
  [/\bevent[oi]\b|\bpreventiv[oi]\b|\bfest[ae]\b|\bbanchett[oi]\b/, "eventi e preventivi"],
  [/\ballergen[ei]\b|\bintolleranz[ae]\b|\bglutine\b|\bceliac[ao]\b/, "allergeni e intolleranze"],
  [/\bhaccp\b|\btracciabilita\b|\blott[oi]\b|\bscadenz[ae]\b|\btemperature?\b/, "HACCP e sicurezza alimentare"],
  [/\bccnl\b|\bassunzion[ei]\b|\bcontratt[oi]\b|\bbusta paga\b|\bferie\b|\bmalattia\b/, "lavoro e CCNL"],
  [/\bprivacy\b|\bgdpr\b|\bconsenso\b|\bdati clienti\b/, "privacy e dati clienti"],
  [/\bchecklist\b|\bprocedura\b/, "procedura operativa"],
  [/\bpremium\b|\belegante\b/, "esperienza cliente premium"],
];

function hasPattern(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function cleanCarryText(value: unknown, maxLength = 700) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function normalizeConversationText(input: unknown): string {
  return String(input || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, " ")
    .replace(/[^\w\s/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isBriefContinuationText(text: string) {
  if (!text) return false;

  const words = text.split(/\s+/).filter(Boolean);
  return text.length <= 110 || words.length <= 10;
}

function hasExplicitNavigationRequest(message: string) {
  const text = normalizeConversationText(message);
  return (
    hasPattern(text, NAVIGATION_PATTERNS) ||
    (NAVIGATION_VERB_PATTERN.test(text) && NAVIGATION_TARGET_PATTERN.test(text))
  );
}

function hasExplicitNewIntentRequest(message: string) {
  const text = normalizeConversationText(message);
  return hasPattern(text, NEW_INTENT_BREAK_PATTERNS);
}

function hasOperationalNewIntentRequest(message: string) {
  const text = normalizeConversationText(message);
  return hasPattern(text, OPERATIONAL_NEW_INTENT_PATTERNS);
}

function inferTopicLabelFromText(input: string): string | null {
  const text = normalizeConversationText(input);
  if (!text) return null;

  for (const [pattern, label] of HOSPITALITY_TOPIC_PATTERNS) {
    if (pattern.test(text)) return label;
  }

  if (/\bcliente\b|\bclienti\b|\bservizio\b/.test(text)) {
    return "servizio e clienti";
  }

  if (/\bristorante\b|\blocale\b/.test(text)) {
    return "operatività del locale";
  }

  return null;
}

function summarizeActiveFlowData(data: unknown): string {
  if (!data || typeof data !== "object" || Array.isArray(data)) return "";

  const record = data as Record<string, unknown>;
  const values = [
    record.topic,
    record.title,
    record.domain,
    record.kind,
    record.currentPriority,
    record.currentIntent,
    record.lastMicroGoal,
    record.nextUsefulAction,
  ]
    .map((value) => cleanCarryText(value, 120))
    .filter(Boolean);

  return Array.from(new Set(values)).join(" | ");
}

export function detectShortFollowUpIntent(
  message: string,
): ShortFollowUpDetection {
  const text = normalizeConversationText(message);
  const reasons: string[] = [];

  if (!text || !isBriefContinuationText(text)) {
    return { detected: false, kind: "unknown", reasons: ["not_brief"] };
  }

  if (hasExplicitNavigationRequest(message)) {
    return {
      detected: false,
      kind: "unknown",
      reasons: ["explicit_navigation_request"],
    };
  }

  if (hasOperationalNewIntentRequest(message)) {
    return {
      detected: false,
      kind: "unknown",
      reasons: ["operational_new_intent"],
    };
  }

  if (hasPattern(text, WHATSAPP_PATTERNS)) {
    return {
      detected: true,
      kind: "whatsapp_message",
      reasons: ["whatsapp_transform"],
    };
  }

  if (hasPattern(text, STAFF_PATTERNS)) {
    return {
      detected: true,
      kind: "staff_version",
      reasons: ["staff_version"],
    };
  }

  if (hasPattern(text, CUSTOMER_PATTERNS) && !/^client[ei]$/.test(text)) {
    return {
      detected: true,
      kind: "customer_version",
      reasons: ["customer_version"],
    };
  }

  if (hasPattern(text, CORRECTION_PATTERNS)) {
    return {
      detected: true,
      kind: "correction",
      reasons: ["correction_request"],
    };
  }

  if (hasPattern(text, SOURCE_PATTERNS)) {
    return {
      detected: true,
      kind: "source_request",
      reasons: ["source_request"],
    };
  }

  if (hasPattern(text, PRINTABLE_PATTERNS)) {
    return {
      detected: true,
      kind: "printable_request",
      reasons: ["printable_request"],
    };
  }

  if (hasPattern(text, REFINEMENT_PATTERNS)) {
    return {
      detected: true,
      kind: "content_refinement",
      reasons: ["content_refinement"],
    };
  }

  if (hasPattern(text, FORMAT_PATTERNS)) {
    return {
      detected: true,
      kind: "format_transform",
      reasons: ["format_transform"],
    };
  }

  if (hasPattern(text, CONFIRMATION_PATTERNS)) {
    reasons.push("confirmation");

    if (/\b(checklist|procedura|tabella|stampabile|whatsapp)\b/.test(text)) {
      return {
        detected: true,
        kind: detectContinuationTransform(message).kind,
        reasons,
      };
    }

    return { detected: true, kind: "confirmation", reasons };
  }

  return { detected: false, kind: "unknown", reasons: ["no_followup_signal"] };
}

export function detectContinuationTransform(message: string): {
  detected: boolean;
  kind: NoraConversationContinuationKind;
  reasons: string[];
} {
  const text = normalizeConversationText(message);

  if (hasExplicitNavigationRequest(message)) {
    return {
      detected: false,
      kind: "unknown",
      reasons: ["explicit_navigation_request"],
    };
  }

  if (hasPattern(text, WHATSAPP_PATTERNS)) {
    return {
      detected: true,
      kind: "whatsapp_message",
      reasons: ["whatsapp_transform"],
    };
  }

  if (hasPattern(text, STAFF_PATTERNS)) {
    return {
      detected: true,
      kind: "staff_version",
      reasons: ["staff_transform"],
    };
  }

  if (hasPattern(text, CUSTOMER_PATTERNS)) {
    return {
      detected: true,
      kind: "customer_version",
      reasons: ["customer_transform"],
    };
  }

  if (hasPattern(text, PRINTABLE_PATTERNS)) {
    return {
      detected: true,
      kind: "printable_request",
      reasons: ["printable_transform"],
    };
  }

  if (hasPattern(text, SOURCE_PATTERNS)) {
    return {
      detected: true,
      kind: "source_request",
      reasons: ["source_transform"],
    };
  }

  if (hasPattern(text, REFINEMENT_PATTERNS)) {
    return {
      detected: true,
      kind: "content_refinement",
      reasons: ["refinement_transform"],
    };
  }

  if (hasPattern(text, FORMAT_PATTERNS)) {
    return {
      detected: true,
      kind: "format_transform",
      reasons: ["format_transform"],
    };
  }

  return { detected: false, kind: "unknown", reasons: [] };
}

export function detectContinuationCorrection(message: string): {
  detected: boolean;
  reasons: string[];
} {
  const text = normalizeConversationText(message);
  if (hasOperationalNewIntentRequest(message)) {
    return { detected: false, reasons: ["operational_new_intent"] };
  }
  const detected = hasPattern(text, CORRECTION_PATTERNS);
  return { detected, reasons: detected ? ["correction_signal"] : [] };
}

export function buildConversationCarryFromMeta(args: {
  previousUserMessage?: string | null;
  lastAssistantLead?: string | null;
  lastAssistantMessage?: string | null;
  activeFlow?: { type?: string | null; data?: unknown } | null;
  clientRecentTurn?: {
    lastAssistantLead?: string;
    currentIntent?: string;
    currentPriority?: string;
    lastMicroGoal?: string;
    lastRecommendedNextStep?: string;
  } | null;
  clientOperationalSnapshot?: {
    agendaTopic?: string;
    taskDomain?: string;
    nextUsefulAction?: string;
    primaryPendingQuestion?: string;
  } | null;
}): NoraConversationCarry {
  const activeFlowSummary = summarizeActiveFlowData(args.activeFlow?.data);
  const previousUserMessage = cleanCarryText(args.previousUserMessage);
  const lastAssistantLead = cleanCarryText(
    args.lastAssistantLead || args.clientRecentTurn?.lastAssistantLead,
  );
  const lastAssistantMessage = cleanCarryText(args.lastAssistantMessage);
  const lastRecommendedNextStep = cleanCarryText(
    args.clientRecentTurn?.lastRecommendedNextStep ||
      args.clientOperationalSnapshot?.nextUsefulAction,
  );
  const currentPriority = cleanCarryText(
    args.clientRecentTurn?.currentPriority ||
      args.clientOperationalSnapshot?.primaryPendingQuestion,
  );
  const currentIntent = cleanCarryText(
    args.clientRecentTurn?.currentIntent ||
      args.clientOperationalSnapshot?.agendaTopic,
  );
  const lastMicroGoal = cleanCarryText(
    args.clientRecentTurn?.lastMicroGoal ||
      args.clientOperationalSnapshot?.taskDomain,
  );

  const activeTopicLabel =
    inferTopicLabelFromText(
      [
        activeFlowSummary,
        currentPriority,
        currentIntent,
        lastMicroGoal,
        lastRecommendedNextStep,
        lastAssistantLead,
        lastAssistantMessage,
        previousUserMessage,
      ]
        .filter(Boolean)
        .join(" "),
    ) || null;

  return {
    activeTopicLabel,
    previousUserMessage,
    lastAssistantLead,
    lastAssistantMessage,
    lastRecommendedNextStep,
    currentPriority,
    currentIntent,
    lastMicroGoal,
    activeFlowType: args.activeFlow?.type || null,
    activeFlowSummary,
  };
}

export function shouldProtectActiveTopic(args: {
  message: string;
  carry: NoraConversationCarry;
  followUp: ShortFollowUpDetection;
  uiContext?: AssistantUiContext | null;
}) {
  if (!args.followUp.detected) return false;
  if (hasExplicitNavigationRequest(args.message)) return false;
  if (!args.carry.activeTopicLabel) return false;

  const uiText = normalizeConversationText(
    [
      args.uiContext?.pathname,
      args.uiContext?.pageKey,
      args.uiContext?.moduleKey,
    ]
      .filter(Boolean)
      .join(" "),
  );
  const setupUi = hasPattern(uiText, SETUP_OR_IDENTITY_TARGET_PATTERNS);

  return setupUi || !!args.carry.activeTopicLabel;
}

function buildPromptBlock(args: {
  message: string;
  carry: NoraConversationCarry;
  kind: NoraConversationContinuationKind;
  protectedFromSetup: boolean;
  protectedFromNavigation: boolean;
  reasons: string[];
}) {
  const topic = args.carry.activeTopicLabel || "tema operativo appena trattato";
  const previousAssistant =
    args.carry.lastAssistantLead || args.carry.lastAssistantMessage;
  const previousUser = args.carry.previousUserMessage;

  return [
    "CONTINUITA_CONVERSAZIONE_NORA_V1",
    `- Frase attuale del ristoratore: ${args.message}`,
    `- Tema da mantenere: ${topic}`,
    `- Tipo di seguito riconosciuto: ${args.kind}`,
    previousUser ? `- Messaggio precedente utile: ${previousUser}` : "",
    previousAssistant
      ? `- Ultima direzione data da Nora: ${previousAssistant}`
      : "",
    args.carry.lastRecommendedNextStep
      ? `- Prossima azione già proposta: ${args.carry.lastRecommendedNextStep}`
      : "",
    "- Regola: prima continua il discorso appena fatto; non aprire categorie astratte.",
    "- Se la frase chiede una trasformazione, trasforma la risposta precedente nel formato richiesto.",
    "- Se chiede una correzione, correggi mantenendo lo stesso tema.",
    "- Se chiede fonti o web, resta sul tema e usa solo fonti disponibili; se non sono disponibili, dillo in modo pratico e continua con materiale utilizzabile.",
    args.protectedFromSetup
      ? "- Protezione attiva: non usare questa frase come nome, indirizzo, descrizione o dato impostazioni del locale."
      : "",
    args.protectedFromNavigation
      ? "- Protezione attiva: non navigare e non cambiare pagina senza richiesta esplicita."
      : "",
    "- Fai una sola domanda mirata solo se manca davvero un dato necessario.",
    args.reasons.length ? `- Motivi: ${args.reasons.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function maybeBuildLocalContinuationAnswer(_args: {
  decision: NoraConversationContinuationDecision;
  carry: NoraConversationCarry;
}): string | null {
  return null;
}

export function resolveConversationContinuation(args: {
  message: string;
  parsed?: ParsedIntent | null;
  previousUserMessage?: string | null;
  lastAssistantLead?: string | null;
  lastAssistantMessage?: string | null;
  activeFlow?: { type?: string | null; data?: unknown } | null;
  clientRecentTurn?: {
    lastAssistantLead?: string;
    currentIntent?: string;
    currentPriority?: string;
    lastMicroGoal?: string;
    lastRecommendedNextStep?: string;
  } | null;
  clientOperationalSnapshot?: {
    agendaTopic?: string;
    taskDomain?: string;
    nextUsefulAction?: string;
    primaryPendingQuestion?: string;
  } | null;
  uiContext?: AssistantUiContext | null;
}): NoraConversationContinuationDecision {
  const followUp = detectShortFollowUpIntent(args.message);
  const transform = detectContinuationTransform(args.message);
  const correction = detectContinuationCorrection(args.message);
  const carry = buildConversationCarryFromMeta(args);
  const explicitNavigation = hasExplicitNavigationRequest(args.message);
  const explicitNewIntent = hasExplicitNewIntentRequest(args.message);
  const parsedType = String(args.parsed?.type || "").trim();
  const parsedTargetsNavigation =
    parsedType === "open_section" && explicitNavigation;

  const kind = correction.detected
    ? "correction"
    : transform.detected
      ? transform.kind
      : followUp.kind;

  const reasons = Array.from(
    new Set([
      ...followUp.reasons,
      ...transform.reasons,
      ...correction.reasons,
      carry.activeTopicLabel ? "active_topic_available" : "",
      parsedTargetsNavigation ? "explicit_navigation" : "",
      explicitNewIntent ? "explicit_new_intent" : "",
    ].filter(Boolean)),
  );

  const shouldContinue =
    !explicitNewIntent &&
    !parsedTargetsNavigation &&
    !explicitNavigation &&
    followUp.detected &&
    !!carry.activeTopicLabel;
  const protectedFromSetup = shouldProtectActiveTopic({
    message: args.message,
    carry,
    followUp,
    uiContext: args.uiContext,
  });
  const protectedFromNavigation = shouldContinue && !explicitNavigation;

  const confidence: NoraConversationContinuationConfidence = shouldContinue
    ? kind === "confirmation" && reasons.length <= 2
      ? "medium"
      : "high"
    : followUp.detected
      ? "low"
      : "low";

  const decisionWithoutPrompt: NoraConversationContinuationDecision = {
    shouldContinue,
    confidence,
    kind: shouldContinue ? kind : "unknown",
    activeTopicLabel: carry.activeTopicLabel,
    explicitNewIntentBreak: explicitNewIntent,
    protectedFromSetup: shouldContinue && protectedFromSetup,
    protectedFromNavigation,
    promptBlock: "",
    suggestedLocalAnswer: null,
    reasons,
  };

  const promptBlock = shouldContinue
    ? buildPromptBlock({
        message: args.message,
        carry,
        kind,
        protectedFromSetup: decisionWithoutPrompt.protectedFromSetup,
        protectedFromNavigation,
        reasons,
      })
    : "";

  return {
    ...decisionWithoutPrompt,
    promptBlock,
    suggestedLocalAnswer: maybeBuildLocalContinuationAnswer({
      decision: decisionWithoutPrompt,
      carry,
    }),
  };
}

export function buildConversationContinuationPromptBlock(args: {
  decision: NoraConversationContinuationDecision;
}): string {
  return args.decision.shouldContinue ? args.decision.promptBlock : "";
}

export function buildConversationContinuationLookupMessage(args: {
  decision: NoraConversationContinuationDecision;
  userMessage: string;
  previousUserMessage?: string | null;
}) {
  const current = cleanCarryText(args.userMessage, 240);
  const previous = cleanCarryText(args.previousUserMessage, 500);

  if (
    args.decision.shouldContinue &&
    args.decision.kind === "source_request" &&
    args.decision.activeTopicLabel
  ) {
    return [
      previous,
      args.decision.activeTopicLabel,
      current,
    ]
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }

  return current;
}
