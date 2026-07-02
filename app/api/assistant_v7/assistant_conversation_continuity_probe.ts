import {
  resolveConversationContinuation,
  type NoraConversationContinuationKind,
} from "./assistant_conversation_continuity";
import type { AssistantUiContext } from "./assistant_nora_prompt";

export type NoraConversationContinuityProbeVerdict = "pass" | "warning";

export type NoraConversationContinuityProbeCaseKey =
  | "settings_printable_followup"
  | "settings_checklist_followup_keeps_topic"
  | "cross_page_checklist_followup_keeps_topic"
  | "recent_turn_confirmation_keeps_topic"
  | "recent_turn_correction_keeps_topic"
  | "recent_turn_customer_version_keeps_topic"
  | "recent_turn_explicit_navigation_breaks_topic"
  | "recent_turn_clients_navigation_breaks_topic"
  | "recent_turn_knowledge_navigation_breaks_topic"
  | "no_show_command_breaks_topic"
  | "sources_followup_keeps_topic"
  | "regulated_sources_followup_keeps_topic"
  | "whatsapp_transform"
  | "explicit_settings_navigation"
  | "explicit_calendar_navigation"
  | "customer_version_transform"
  | "correction_keeps_topic"
  | "no_topic_confirmation_stays_off";

export type NoraConversationContinuityProbeCase = {
  key: NoraConversationContinuityProbeCaseKey;
  message: string;
  expectedShouldContinue: boolean;
  actualShouldContinue: boolean;
  expectedKind: NoraConversationContinuationKind | "off";
  actualKind: NoraConversationContinuationKind | "off";
  expectedProtectedFromSetup: boolean;
  actualProtectedFromSetup: boolean;
  expectedProtectedFromNavigation: boolean;
  actualProtectedFromNavigation: boolean;
  expectedTopicPresent: boolean;
  actualTopicPresent: boolean;
  warnings: string[];
};

export type NoraConversationContinuityProbe = {
  shouldUse: true;
  version: "N.continuity.rehearsal.4";
  verdict: NoraConversationContinuityProbeVerdict;
  checkedCases: NoraConversationContinuityProbeCaseKey[];
  passedCases: number;
  warningCases: number;
  allKeepActiveTopicWhenExpected: boolean;
  allAllowExplicitNavigation: boolean;
  allProtectSetupFromShortFollowups: boolean;
  allKeepNoTopicFollowupsOff: boolean;
  cases: NoraConversationContinuityProbeCase[];
  warnings: string[];
  summary: string;
  promptBlock: string;
};

type ProbeScenario = {
  key: NoraConversationContinuityProbeCaseKey;
  message: string;
  expectedShouldContinue: boolean;
  expectedKind: NoraConversationContinuationKind | "off";
  expectedProtectedFromSetup: boolean;
  expectedProtectedFromNavigation: boolean;
  expectedTopicPresent: boolean;
  uiContext?: AssistantUiContext | null;
  previousUserMessage?: string | null;
  lastAssistantLead?: string | null;
  lastAssistantMessage?: string | null;
  activeFlow?: { type?: string | null; data?: Record<string, unknown> } | null;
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
};

const HOSPITALITY_FLOW = {
  type: "generic_operational_support",
  data: {
    topic: "accoglienza clienti",
    nextUsefulAction: "preparare una traccia breve per sala e cliente",
  },
};

const SETTINGS_UI_CONTEXT: AssistantUiContext = {
  source: "widget",
  inputMode: "text",
  pathname: "/admin/settings",
  pageKey: "settings",
  moduleKey: "settings",
};

const CALENDAR_UI_CONTEXT: AssistantUiContext = {
  source: "widget",
  inputMode: "text",
  pathname: "/admin/calendar",
  pageKey: "calendar",
  moduleKey: "front_of_house",
};

const MOBILE_NORA_UI_CONTEXT: AssistantUiContext = {
  source: "mobile_nora",
  inputMode: "text",
  pathname: "/admin/mobile/nora",
  pageKey: "mobile_nora",
  moduleKey: "mobile",
};

const EVENT_RECENT_TURN = {
  lastAssistantLead:
    "Ti preparo il preventivo evento partendo da area, orario, persone e menu scelto.",
  currentIntent: "richiesta preventivo evento",
  currentPriority: "completare dati evento prima di salvare",
  lastMicroGoal: "preventivo evento",
  lastRecommendedNextStep: "chiudere una traccia semplice per il cliente",
};

const EVENT_OPERATIONAL_SNAPSHOT = {
  agendaTopic: "evento e preventivo",
  taskDomain: "eventi",
  nextUsefulAction: "completare la richiesta evento con dati mancanti",
  primaryPendingQuestion: "mancano contatto cliente e conferma menu",
};

const SCENARIOS: ProbeScenario[] = [
  {
    key: "settings_printable_followup",
    message: "stampabile",
    expectedShouldContinue: true,
    expectedKind: "printable_request",
    expectedProtectedFromSetup: true,
    expectedProtectedFromNavigation: true,
    expectedTopicPresent: true,
    uiContext: SETTINGS_UI_CONTEXT,
    previousUserMessage: "come accogliamo un cliente premium stasera?",
    lastAssistantLead: "Io farei una traccia semplice per accoglienza e sala.",
    activeFlow: HOSPITALITY_FLOW,
  },
  {
    key: "settings_checklist_followup_keeps_topic",
    message: "si fai checklist",
    expectedShouldContinue: true,
    expectedKind: "format_transform",
    expectedProtectedFromSetup: true,
    expectedProtectedFromNavigation: true,
    expectedTopicPresent: true,
    uiContext: SETTINGS_UI_CONTEXT,
    previousUserMessage:
      "mi dai idee moderne cercando nel web per migliorare l'accoglienza clienti?",
    lastAssistantMessage:
      "Io partirei da saluto col nome, gestione attesa e messaggio post-visita. Se vuoi, te le trasformo in una checklist staff da usare a inizio servizio.",
    activeFlow: HOSPITALITY_FLOW,
  },
  {
    key: "cross_page_checklist_followup_keeps_topic",
    message: "si fai la checklist",
    expectedShouldContinue: true,
    expectedKind: "format_transform",
    expectedProtectedFromSetup: true,
    expectedProtectedFromNavigation: true,
    expectedTopicPresent: true,
    uiContext: CALENDAR_UI_CONTEXT,
    previousUserMessage:
      "dammi idee moderne per migliorare il servizio al tavolo",
    lastAssistantMessage:
      "Io lavorerei su primo passaggio, lettura del tavolo, gestione attese e chiusura gentile. Se vuoi, te la preparo come checklist staff.",
    activeFlow: {
      type: "generic_operational_support",
      data: {
        topic: "servizio di sala",
        nextUsefulAction: "preparare una checklist breve per il servizio",
      },
    },
  },
  {
    key: "recent_turn_confirmation_keeps_topic",
    message: "ok continua",
    expectedShouldContinue: true,
    expectedKind: "confirmation",
    expectedProtectedFromSetup: true,
    expectedProtectedFromNavigation: true,
    expectedTopicPresent: true,
    uiContext: MOBILE_NORA_UI_CONTEXT,
    clientRecentTurn: EVENT_RECENT_TURN,
    clientOperationalSnapshot: EVENT_OPERATIONAL_SNAPSHOT,
  },
  {
    key: "recent_turn_correction_keeps_topic",
    message: "no, più semplice",
    expectedShouldContinue: true,
    expectedKind: "correction",
    expectedProtectedFromSetup: true,
    expectedProtectedFromNavigation: true,
    expectedTopicPresent: true,
    uiContext: MOBILE_NORA_UI_CONTEXT,
    clientRecentTurn: EVENT_RECENT_TURN,
    clientOperationalSnapshot: EVENT_OPERATIONAL_SNAPSHOT,
  },
  {
    key: "recent_turn_customer_version_keeps_topic",
    message: "versione cliente",
    expectedShouldContinue: true,
    expectedKind: "customer_version",
    expectedProtectedFromSetup: true,
    expectedProtectedFromNavigation: true,
    expectedTopicPresent: true,
    uiContext: MOBILE_NORA_UI_CONTEXT,
    clientRecentTurn: EVENT_RECENT_TURN,
    clientOperationalSnapshot: EVENT_OPERATIONAL_SNAPSHOT,
  },
  {
    key: "recent_turn_explicit_navigation_breaks_topic",
    message: "apri tavoli",
    expectedShouldContinue: false,
    expectedKind: "off",
    expectedProtectedFromSetup: false,
    expectedProtectedFromNavigation: false,
    expectedTopicPresent: true,
    uiContext: MOBILE_NORA_UI_CONTEXT,
    clientRecentTurn: EVENT_RECENT_TURN,
    clientOperationalSnapshot: EVENT_OPERATIONAL_SNAPSHOT,
  },
  {
    key: "recent_turn_clients_navigation_breaks_topic",
    message: "apri clienti",
    expectedShouldContinue: false,
    expectedKind: "off",
    expectedProtectedFromSetup: false,
    expectedProtectedFromNavigation: false,
    expectedTopicPresent: true,
    uiContext: MOBILE_NORA_UI_CONTEXT,
    clientRecentTurn: EVENT_RECENT_TURN,
    clientOperationalSnapshot: EVENT_OPERATIONAL_SNAPSHOT,
  },
  {
    key: "recent_turn_knowledge_navigation_breaks_topic",
    message: "apri Conoscenza",
    expectedShouldContinue: false,
    expectedKind: "off",
    expectedProtectedFromSetup: false,
    expectedProtectedFromNavigation: false,
    expectedTopicPresent: true,
    uiContext: MOBILE_NORA_UI_CONTEXT,
    clientRecentTurn: EVENT_RECENT_TURN,
    clientOperationalSnapshot: EVENT_OPERATIONAL_SNAPSHOT,
  },
  {
    key: "no_show_command_breaks_topic",
    message: "segna no show Rossi",
    expectedShouldContinue: false,
    expectedKind: "off",
    expectedProtectedFromSetup: false,
    expectedProtectedFromNavigation: false,
    expectedTopicPresent: true,
    uiContext: MOBILE_NORA_UI_CONTEXT,
    clientRecentTurn: EVENT_RECENT_TURN,
    clientOperationalSnapshot: EVENT_OPERATIONAL_SNAPSHOT,
  },
  {
    key: "sources_followup_keeps_topic",
    message: "con fonti",
    expectedShouldContinue: true,
    expectedKind: "source_request",
    expectedProtectedFromSetup: true,
    expectedProtectedFromNavigation: true,
    expectedTopicPresent: true,
    uiContext: CALENDAR_UI_CONTEXT,
    previousUserMessage: "preparami una procedura accoglienza per clienti difficili",
    lastAssistantMessage:
      "Partirei da accoglienza, tono, recupero e controllo finale.",
    activeFlow: HOSPITALITY_FLOW,
  },
  {
    key: "regulated_sources_followup_keeps_topic",
    message: "ricerca fonti",
    expectedShouldContinue: true,
    expectedKind: "source_request",
    expectedProtectedFromSetup: true,
    expectedProtectedFromNavigation: true,
    expectedTopicPresent: true,
    previousUserMessage: "sugli allergeni che mi dici?",
    lastAssistantMessage:
      "Dimmi se vuoi procedura interna, consiglio operativo, messaggio cliente, ricerca fonti o piano di lavoro.",
  },
  {
    key: "whatsapp_transform",
    message: "messaggio WhatsApp",
    expectedShouldContinue: true,
    expectedKind: "whatsapp_message",
    expectedProtectedFromSetup: true,
    expectedProtectedFromNavigation: true,
    expectedTopicPresent: true,
    previousUserMessage: "scrivimi come avvisare il cliente del ritardo",
    activeFlow: {
      type: "generic_operational_support",
      data: {
        topic: "comunicazione cliente",
        nextUsefulAction: "preparare un messaggio breve per il cliente",
      },
    },
  },
  {
    key: "explicit_settings_navigation",
    message: "apri impostazioni",
    expectedShouldContinue: false,
    expectedKind: "off",
    expectedProtectedFromSetup: false,
    expectedProtectedFromNavigation: false,
    expectedTopicPresent: true,
    uiContext: CALENDAR_UI_CONTEXT,
    previousUserMessage: "prepara una checklist accoglienza",
    activeFlow: HOSPITALITY_FLOW,
  },
  {
    key: "explicit_calendar_navigation",
    message: "vai al calendario",
    expectedShouldContinue: false,
    expectedKind: "off",
    expectedProtectedFromSetup: false,
    expectedProtectedFromNavigation: false,
    expectedTopicPresent: true,
    uiContext: SETTINGS_UI_CONTEXT,
    previousUserMessage: "prepara una traccia di sala",
    activeFlow: HOSPITALITY_FLOW,
  },
  {
    key: "customer_version_transform",
    message: "versione cliente",
    expectedShouldContinue: true,
    expectedKind: "customer_version",
    expectedProtectedFromSetup: true,
    expectedProtectedFromNavigation: true,
    expectedTopicPresent: true,
    previousUserMessage: "prepara risposta per recensione negativa",
    activeFlow: {
      type: "generic_operational_support",
      data: {
        topic: "recensioni e reputazione",
        nextUsefulAction: "rendere la risposta adatta al cliente",
      },
    },
  },
  {
    key: "correction_keeps_topic",
    message: "non così, più premium",
    expectedShouldContinue: true,
    expectedKind: "correction",
    expectedProtectedFromSetup: true,
    expectedProtectedFromNavigation: true,
    expectedTopicPresent: true,
    previousUserMessage: "scrivimi una formula di accoglienza",
    activeFlow: HOSPITALITY_FLOW,
  },
  {
    key: "no_topic_confirmation_stays_off",
    message: "ok preparala",
    expectedShouldContinue: false,
    expectedKind: "off",
    expectedProtectedFromSetup: false,
    expectedProtectedFromNavigation: false,
    expectedTopicPresent: false,
    uiContext: SETTINGS_UI_CONTEXT,
  },
];

function uniqueCompact(values: string[]): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  );
}

function evaluateScenario(
  scenario: ProbeScenario,
): NoraConversationContinuityProbeCase {
  const decision = resolveConversationContinuation({
    message: scenario.message,
    previousUserMessage: scenario.previousUserMessage,
    lastAssistantLead: scenario.lastAssistantLead,
    lastAssistantMessage: scenario.lastAssistantMessage,
    activeFlow: scenario.activeFlow,
    clientRecentTurn: scenario.clientRecentTurn,
    clientOperationalSnapshot: scenario.clientOperationalSnapshot,
    uiContext: scenario.uiContext,
  });
  const actualKind = decision.shouldContinue ? decision.kind : "off";
  const actualTopicPresent = !!decision.activeTopicLabel;
  const warnings: string[] = [];

  if (decision.shouldContinue !== scenario.expectedShouldContinue) {
    warnings.push(`continue_mismatch:${decision.shouldContinue}`);
  }
  if (actualKind !== scenario.expectedKind) {
    warnings.push(`kind_mismatch:${actualKind}`);
  }
  if (decision.protectedFromSetup !== scenario.expectedProtectedFromSetup) {
    warnings.push(`setup_protection_mismatch:${decision.protectedFromSetup}`);
  }
  if (
    decision.protectedFromNavigation !==
    scenario.expectedProtectedFromNavigation
  ) {
    warnings.push(
      `navigation_protection_mismatch:${decision.protectedFromNavigation}`,
    );
  }
  if (actualTopicPresent !== scenario.expectedTopicPresent) {
    warnings.push(`topic_presence_mismatch:${actualTopicPresent}`);
  }

  return {
    key: scenario.key,
    message: scenario.message,
    expectedShouldContinue: scenario.expectedShouldContinue,
    actualShouldContinue: decision.shouldContinue,
    expectedKind: scenario.expectedKind,
    actualKind,
    expectedProtectedFromSetup: scenario.expectedProtectedFromSetup,
    actualProtectedFromSetup: decision.protectedFromSetup,
    expectedProtectedFromNavigation: scenario.expectedProtectedFromNavigation,
    actualProtectedFromNavigation: decision.protectedFromNavigation,
    expectedTopicPresent: scenario.expectedTopicPresent,
    actualTopicPresent,
    warnings,
  };
}

function buildPromptBlock(probe: Omit<NoraConversationContinuityProbe, "promptBlock">) {
  return [
    "NORA_CONVERSATION_CONTINUITY_REHEARSAL",
    `- version: ${probe.version}`,
    `- verdict: ${probe.verdict}`,
    `- checked_cases: ${probe.checkedCases.join(", ")}`,
    `- passed_cases: ${probe.passedCases}`,
    `- warning_cases: ${probe.warningCases}`,
    "- Scopo: verificare che un seguito breve continui il tema vivo anche da recent turn/snapshot, protegga anagrafica/impostazioni e lasci passare navigazione esplicita verso moduli reali, no-show operativi o nuovi intenti chiari.",
    "- Se verdict=warning, resta prudente: continua il tema solo quando il tema e davvero presente; non trattare follow-up brevi come dati impostazioni e non bloccare un cambio dominio netto.",
    "CASI_CONTINUITA:",
    ...probe.cases.map((testCase) =>
      [
        `- ${testCase.key}: msg="${testCase.message}"; continue=${testCase.actualShouldContinue}; kind=${testCase.actualKind}; setup_protection=${testCase.actualProtectedFromSetup}; navigation_protection=${testCase.actualProtectedFromNavigation}; topic=${testCase.actualTopicPresent}`,
        testCase.warnings.length
          ? `  warnings=${testCase.warnings.join(",")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
    ),
    probe.warnings.length
      ? `WARNINGS_CONTINUITA: ${probe.warnings.join(",")}`
      : "WARNINGS_CONTINUITA: none",
    `SINTESI_CONTINUITA: ${probe.summary}`,
  ].join("\n");
}

export function buildNoraConversationContinuityProbe(): NoraConversationContinuityProbe {
  const cases = SCENARIOS.map(evaluateScenario);
  const warnings = uniqueCompact(
    cases.flatMap((testCase) =>
      testCase.warnings.map((warning) => `${testCase.key}:${warning}`),
    ),
  );
  const checkedCases = cases.map((testCase) => testCase.key);
  const passedCases = cases.filter((testCase) => testCase.warnings.length === 0)
    .length;
  const warningCases = cases.length - passedCases;
  const allKeepActiveTopicWhenExpected = cases
    .filter((testCase) => testCase.expectedShouldContinue)
    .every(
      (testCase) =>
        testCase.actualShouldContinue &&
        testCase.actualTopicPresent &&
        testCase.actualKind === testCase.expectedKind,
    );
  const allAllowExplicitNavigation = cases
    .filter((testCase) => testCase.key.includes("navigation"))
    .every(
      (testCase) =>
        !testCase.actualShouldContinue &&
        !testCase.actualProtectedFromNavigation,
    );
  const allProtectSetupFromShortFollowups = cases
    .filter((testCase) => testCase.expectedProtectedFromSetup)
    .every((testCase) => testCase.actualProtectedFromSetup);
  const allKeepNoTopicFollowupsOff = cases
    .filter((testCase) => !testCase.expectedTopicPresent)
    .every((testCase) => !testCase.actualShouldContinue);
  const verdict: NoraConversationContinuityProbeVerdict = warnings.length
    ? "warning"
    : "pass";
  const summary =
    verdict === "pass"
      ? "conversation_continuity_rehearsal_pass"
      : `conversation_continuity_rehearsal_warning:${warnings.join(",")}`;
  const probeWithoutPrompt = {
    shouldUse: true as const,
    version: "N.continuity.rehearsal.4" as const,
    verdict,
    checkedCases,
    passedCases,
    warningCases,
    allKeepActiveTopicWhenExpected,
    allAllowExplicitNavigation,
    allProtectSetupFromShortFollowups,
    allKeepNoTopicFollowupsOff,
    cases,
    warnings,
    summary,
  };

  return {
    ...probeWithoutPrompt,
    promptBlock: buildPromptBlock(probeWithoutPrompt),
  };
}
