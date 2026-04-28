import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import {
  buildOperationalContextSignals,
  isOperationalLocalIntent,
  isProceduralIntent,
} from "./assistant_operational_context";
import {
  detectNoraStaffStrategyIntent,
  staffStrategyUiLooksDistracting,
} from "./assistant_staff_strategy_router";

export type OperationalKnowledgePriority =
  | "local_operational"
  | "director_first"
  | "memory_first"
  | "docs_last_resort";

export type OperationalPriorityDecision = {
  priority: OperationalKnowledgePriority;
  reason: string;
};

type ClientRecentTurnPrioritySignal = {
  lastModuleKey?: string;
  lastPageKey?: string;
  currentIntent?: string;
  currentPriority?: string;
  lastMicroGoal?: string;
  lastRecommendedNextStep?: string;
} | null;

type ClientOperationalSnapshotPrioritySignal = {
  flowType?: string;
  agendaKind?: string;
  agendaTopic?: string;
  taskKind?: string;
  taskDomain?: string;
  motionState?: string;
  motionTurns?: number;
  currentStep?: string;
  nextUsefulAction?: string;
  primaryPendingQuestion?: string;
  protectedDomains?: string[];
  constraintLabels?: string[];
  timeframe?: string;
  serviceMoment?: string;
  reservationFocus?: string;
  department?: string;
  setupScope?: string;
  riskLabel?: string;
} | null;

function normalizePriorityText(input: unknown) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function inferPriorityDomain(args: {
  pageKey?: string | null;
  moduleKey?: string | null;
}) {
  const pageKey = normalizePriorityText(args.pageKey);
  const moduleKey = normalizePriorityText(args.moduleKey);
  const combined = [pageKey, moduleKey].filter(Boolean).join(" ");

  if (!combined) return "generic";
  if (
    combined.includes("reservation") ||
    combined.includes("prenot") ||
    combined.includes("calendar") ||
    combined.includes("calendario") ||
    combined.includes("checkin") ||
    combined.includes("customer") ||
    combined.includes("cliente") ||
    combined.includes("table") ||
    combined.includes("tavoli")
  ) {
    return "front_of_house";
  }

  if (
    combined.includes("setup") ||
    combined.includes("settings") ||
    combined.includes("config") ||
    combined.includes("anagrafica") ||
    combined.includes("team access") ||
    combined.includes("access")
  ) {
    return "setup";
  }

  if (
    combined.includes("staff") ||
    combined.includes("service") ||
    combined.includes("cockpit") ||
    combined.includes("briefing") ||
    combined.includes("debrief") ||
    combined.includes("reorder")
  ) {
    return "operations";
  }

  if (combined.includes("director")) return "director";
  if (combined.includes("doc") || combined.includes("manuale")) return "docs";
  if (combined.includes("analytic")) return "analytics";
  if (combined.includes("event")) return "events";
  if (combined.includes("haccp")) return "haccp";

  return "generic";
}

function looksLikeShortOperationalFollowUp(message: string) {
  const text = normalizePriorityText(message);
  if (!text) return false;

  const tokens = text.split(" ").filter(Boolean);
  if (text.length <= 72 || tokens.length <= 11) return true;

  return (
    /\b(ok|okay|va bene|perfetto|si|sì|vai|procedi|continua|andiamo|fallo|fai tu|esatto|giusto|bene|ora|adesso)\b/.test(
      text,
    ) ||
    /\b(non|anzi|correggo|riparti|riprendiamo|da qui|come detto|quello di prima|quella di prima)\b/.test(
      text,
    )
  );
}

function resolveClientContinuityPriority(args: {
  userMessage: string;
  uiContext?: AssistantUiContext | null;
  clientRecentTurn?: ClientRecentTurnPrioritySignal;
  clientOperationalSnapshot?: ClientOperationalSnapshotPrioritySignal;
}) {
  const recentTurn = args.clientRecentTurn ?? null;
  const snapshot = args.clientOperationalSnapshot ?? null;
  if (!recentTurn && !snapshot) return null;
  if (!looksLikeShortOperationalFollowUp(args.userMessage)) return null;

  const continuityAnchorCount = [
    recentTurn?.currentIntent,
    recentTurn?.currentPriority,
    recentTurn?.lastMicroGoal,
    recentTurn?.lastRecommendedNextStep,
    snapshot?.currentStep,
    snapshot?.riskLabel,
  ]
    .map((item) => String(item || "").trim())
    .filter(Boolean).length;

  if (
    continuityAnchorCount < 2 &&
    !String(recentTurn?.currentPriority || "").trim() &&
    !String(snapshot?.currentStep || "").trim()
  ) {
    return null;
  }

  const previousDomain = inferPriorityDomain({
    pageKey: recentTurn?.lastPageKey || null,
    moduleKey:
      recentTurn?.lastModuleKey ||
      snapshot?.taskDomain ||
      snapshot?.protectedDomains?.[0] ||
      null,
  });
  const currentDomain = inferPriorityDomain({
    pageKey: args.uiContext?.pageKey || null,
    moduleKey: args.uiContext?.moduleKey || null,
  });

  const uiMayDistractFromThread =
    currentDomain === "docs" ||
    currentDomain === "analytics" ||
    currentDomain === "generic";
  const crossDomainShift =
    previousDomain !== "generic" &&
    currentDomain !== "generic" &&
    previousDomain !== currentDomain;

  if (!uiMayDistractFromThread && !crossDomainShift) return null;

  return {
    priority:
      previousDomain === "director"
        ? ("director_first" as const)
        : ("local_operational" as const),
    reason:
      previousDomain === "director"
        ? "client_continuity_restores_director_priority"
        : "client_continuity_restores_operational_priority",
  };
}

function inferSnapshotPriorityDomain(
  snapshot?: ClientOperationalSnapshotPrioritySignal,
) {
  const taskDomain = normalizePriorityText(snapshot?.taskDomain);
  if (
    taskDomain === "setup" ||
    taskDomain === "staff" ||
    taskDomain === "reservations" ||
    taskDomain === "operations"
  ) {
    return taskDomain;
  }

  const protectedDomain = normalizePriorityText(snapshot?.protectedDomains?.[0]);
  if (protectedDomain.includes("restaurant_setup")) return "setup";
  if (protectedDomain.includes("staff_planning")) return "staff";
  if (
    protectedDomain.includes("reservation_management") ||
    protectedDomain.includes("table_management")
  ) {
    return "reservations";
  }

  const agendaTopic = normalizePriorityText(snapshot?.agendaTopic);
  if (
    agendaTopic === "setup" ||
    agendaTopic === "staff" ||
    agendaTopic === "reservations" ||
    agendaTopic === "operations"
  ) {
    return agendaTopic;
  }

  return "generic";
}

function hasStrongOperationalSnapshot(
  snapshot?: ClientOperationalSnapshotPrioritySignal,
) {
  if (!snapshot) return false;

  const strongAnchors = [
    snapshot.taskKind,
    snapshot.taskDomain,
    snapshot.currentStep,
    snapshot.nextUsefulAction,
    snapshot.primaryPendingQuestion,
    snapshot.riskLabel,
    snapshot.setupScope,
    snapshot.reservationFocus,
    snapshot.department,
  ]
    .map((item) => String(item || "").trim())
    .filter(Boolean).length;

  const protectedDomainsCount = Array.isArray(snapshot.protectedDomains)
    ? snapshot.protectedDomains.map((item) => String(item || "").trim()).filter(Boolean)
        .length
    : 0;
  const constraintLabelsCount = Array.isArray(snapshot.constraintLabels)
    ? snapshot.constraintLabels.map((item) => String(item || "").trim()).filter(Boolean)
        .length
    : 0;
  const motionState = normalizePriorityText(snapshot.motionState);
  const motionTurns =
    typeof snapshot.motionTurns === "number" && Number.isFinite(snapshot.motionTurns)
      ? Math.max(0, snapshot.motionTurns)
      : 0;

  return (
    strongAnchors >= 2 ||
    protectedDomainsCount > 0 ||
    constraintLabelsCount > 0 ||
    motionState === "stalled" ||
    motionState === "stuck" ||
    motionTurns >= 2
  );
}

function resolveClientOperationalSnapshotPriority(args: {
  userMessage: string;
  uiContext?: AssistantUiContext | null;
  clientOperationalSnapshot?: ClientOperationalSnapshotPrioritySignal;
}) {
  const snapshot = args.clientOperationalSnapshot ?? null;
  if (!snapshot) return null;
  if (!hasStrongOperationalSnapshot(snapshot)) return null;

  const userMessage = normalizePriorityText(args.userMessage);
  if (!userMessage) return null;

  const shortFollowUp = looksLikeShortOperationalFollowUp(args.userMessage);
  const situationalFollowUp =
    /\b(cosa faccio|che faccio|come mi muovo|da dove parto|quale chiudo|quale faccio|restiamo qui|andiamo avanti|procedi|vai|ok|va bene|continua|e ora|adesso|ora)\b/.test(
      userMessage,
    );
  if (!shortFollowUp && !situationalFollowUp) return null;

  const snapshotDomain = inferSnapshotPriorityDomain(snapshot);
  if (snapshotDomain === "generic") return null;

  const currentDomain = inferPriorityDomain({
    pageKey: args.uiContext?.pageKey || null,
    moduleKey: args.uiContext?.moduleKey || null,
  });
  const uiLooksDirector =
    currentDomain === "director" ||
    normalizePriorityText(args.uiContext?.pathname).includes("/admin/director");
  const snapshotNeedsDirectorRegia =
    snapshotDomain === "operations" &&
    (uiLooksDirector ||
      /\b(priorita|regia|quadro|pressione|criticita|criticità)\b/.test(userMessage));

  return {
    priority: snapshotNeedsDirectorRegia
      ? ("director_first" as const)
      : ("local_operational" as const),
    reason: snapshotNeedsDirectorRegia
      ? "client_operational_snapshot_restores_director_regia"
      : "client_operational_snapshot_restores_local_block",
  };
}

function looksLikeMemoryOrContinuityNeed(message: string) {
  const m = String(message || "").toLowerCase().trim();

  const hints = [
    "prima",
    "prima di oggi",
    "prima abbiamo",
    "mi avevi detto",
    "avevamo detto",
    "cosa avevamo fatto",
    "cosa è successo",
    "cosa e successo",
    "com'era andata",
    "come era andata",
    "follow-up",
    "follow up",
    "rimasto aperto",
    "rimaste aperte",
    "aperto da prima",
    "nota lasciata",
    "passaggio consegne",
    "debrief",
    "briefing precedente",
    "turno precedente",
    "ieri",
    "stamattina",
    "oggi prima",
    "in precedenza",
    "già successo",
    "gia successo",
  ];

  return hints.some((x) => m.includes(x));
}

function looksLikeDirectorNeed(message: string, ui?: AssistantUiContext | null) {
  const s = buildOperationalContextSignals({ userMessage: message, uiContext: ui });

  const hints = [
    "priorità",
    "priorita",
    "organizzo",
    "come mi organizzo",
    "da dove parto",
    "cosa controllo prima",
    "cosa faccio prima",
    "cosa faccio adesso",
    "situazione operativa",
    "turno di oggi",
    "servizio di oggi",
    "criticità",
    "criticita",
    "pressione",
    "picco",
    "copertura",
    "pax attesi",
    "regia",
    "quadro generale",
    "punto del turno",
  ];

  const operationalPages = [
    "cockpit_live",
    "service_start",
    "service_end",
    "ops_briefing",
    "ops_debrief",
  ];

  if (hints.some((x) => s.message.includes(x))) return true;

  if (
    operationalPages.includes(s.pageKey) ||
    operationalPages.includes(s.moduleKey) ||
    s.pathname.includes("/cockpit-live") ||
    s.pathname.includes("/service/start") ||
    s.pathname.includes("/service/end") ||
    s.pathname.includes("/ops/briefing") ||
    s.pathname.includes("/ops/debrief")
  ) {
    return true;
  }

  return false;
}

function looksLikeSystemSetupNeed(
  message: string,
  ui?: AssistantUiContext | null,
) {
  const s = buildOperationalContextSignals({
    userMessage: message,
    uiContext: ui,
  });

  const hints = [
    "team e accessi",
    "chi puo usare",
    "chi può usare",
    "ruoli",
    "permessi",
    "accessi",
    "inviti",
    "anagrafica locale",
    "sale e tavoli",
    "orari e prenotazioni",
    "configurazione",
    "impostazioni",
    "settings",
  ];

  const setupPages = [
    "settings",
    "areas",
    "staff_config",
    "team_access",
    "restaurant_form",
    "restaurant_settings",
  ];

  if (hints.some((x) => s.message.includes(x))) return true;

  if (
    setupPages.includes(s.pageKey) ||
    setupPages.includes(s.moduleKey) ||
    s.pathname.includes("/admin/settings") ||
    s.pathname.includes("/admin/areas") ||
    s.pathname.includes("/admin/select-restaurant") ||
    s.pathname.includes("/admin/form")
  ) {
    return true;
  }

  return false;
}

export function resolveOperationalKnowledgePriority(args: {
  parsed: ParsedIntent;
  userMessage: string;
  uiContext?: AssistantUiContext | null;
  clientRecentTurn?: ClientRecentTurnPrioritySignal;
  clientOperationalSnapshot?: ClientOperationalSnapshotPrioritySignal;
}): OperationalPriorityDecision {
  const parsed = args.parsed;
  const userMessage = String(args.userMessage || "");
  const uiContext = args.uiContext ?? null;
  const staffStrategyIntent = detectNoraStaffStrategyIntent(userMessage);

  if (staffStrategyIntent.detected) {
    return {
      priority: "local_operational",
      reason: staffStrategyUiLooksDistracting(uiContext)
        ? "staff_strategy_user_intent_overrides_distracting_module"
        : "staff_strategy_user_intent_is_primary",
    };
  }

  const clientOperationalSnapshotPriority =
    resolveClientOperationalSnapshotPriority({
      userMessage,
      uiContext,
      clientOperationalSnapshot: args.clientOperationalSnapshot ?? null,
    });
  if (clientOperationalSnapshotPriority) {
    return clientOperationalSnapshotPriority;
  }

  const clientContinuityPriority = resolveClientContinuityPriority({
    userMessage,
    uiContext,
    clientRecentTurn: args.clientRecentTurn ?? null,
    clientOperationalSnapshot: args.clientOperationalSnapshot ?? null,
  });

  if (clientContinuityPriority) {
    return clientContinuityPriority;
  }

  if (looksLikeSystemSetupNeed(userMessage, uiContext)) {
    return {
      priority: "local_operational",
      reason: "wepax_system_setup_context_is_enough",
    };
  }

  if (isProceduralIntent(parsed, userMessage, uiContext)) {
    return {
      priority: "docs_last_resort",
      reason: "procedural_or_docs_like_request",
    };
  }

  if (looksLikeMemoryOrContinuityNeed(userMessage)) {
    return {
      priority: "memory_first",
      reason: "continuity_or_recent_past_needed",
    };
  }

  if (looksLikeDirectorNeed(userMessage, uiContext)) {
    return {
      priority: "director_first",
      reason: "director_style_operational_overview_needed",
    };
  }

  if (isOperationalLocalIntent(parsed, userMessage, uiContext)) {
    return {
      priority: "local_operational",
      reason: "local_operational_context_is_enough",
    };
  }

  return {
    priority: "local_operational",
    reason: "default_local_operational_priority",
  };
}
