import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import {
  buildOperationalContextSignals,
  isOperationalLocalIntent,
  isProceduralIntent,
} from "./assistant_operational_context";

export type OperationalKnowledgePriority =
  | "local_operational"
  | "director_first"
  | "memory_first"
  | "docs_last_resort";

export type OperationalPriorityDecision = {
  priority: OperationalKnowledgePriority;
  reason: string;
};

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
}): OperationalPriorityDecision {
  const parsed = args.parsed;
  const userMessage = String(args.userMessage || "");
  const uiContext = args.uiContext ?? null;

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
