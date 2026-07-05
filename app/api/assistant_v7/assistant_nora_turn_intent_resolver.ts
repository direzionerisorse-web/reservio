import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { NoraConversationContinuationDecision } from "./assistant_conversation_continuity";
import type { NoraDirectUserCommandDecision } from "./assistant_nora_direct_user_command";
import type {
  NoraConversationState,
  NoraConversationStateDomain,
} from "./assistant_nora_conversation_state";
import type { NoraIntentionCoreDecision } from "./assistant_nora_intention_core";

/**
 * Boundary with assistant_nora_request_arbitrator:
 * this resolver is the primary turn-precedence contract for the live message.
 * It decides whether the current turn breaks continuity before memory, page
 * context, active flows, right-hemisphere posture, or the LLM can shape the
 * answer. Request arbitration may still run downstream for reasoning posture,
 * domain flavor, and proactive/support signals, but it must not reverse this
 * resolver's explicit command/navigation/correction/continuation decision.
 */

export type NoraTurnIntentKind =
  | "explicit_operational_command"
  | "explicit_navigation"
  | "explicit_correction"
  | "strong_domain_signal"
  | "continuation_or_transformation"
  | "active_flow_continuation"
  | "new_topic_unclear";

export type NoraTurnIntentResolver = {
  shouldUse: boolean;
  version: "N.turn_intent.resolver.1";
  kind: NoraTurnIntentKind;
  reason: string;
  domain: NoraConversationStateDomain | null;
  breaksContinuity: boolean;
  shouldRespectActiveFlow: boolean;
  requiresTool: boolean;
  requiresConfirmation: boolean;
  actionLabel: string | null;
  promptBlock: string;
  summary: string;
};

function compactText(value: unknown, max = 220) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function normalizeText(value: unknown) {
  return compactText(value, 1200)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, " ")
    .replace(/[^\p{L}\p{N}\s/_-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isNoShowCommand(text: string) {
  return /\b(segna|marca|metti|chiudi|registra)\b.{0,40}\b(no\s*show|no_show|noshow)\b/u.test(
    text,
  );
}

function isCheckInCommand(text: string) {
  return /\b(segna|marca|registra)\b.{0,50}\b(arrivat[aoie]|check\s*in|check-in)\b/u.test(
    text,
  );
}

function isStaffPresenceCommand(text: string) {
  return (
    /\b(segna|segni|metti|marca|registrami|registralo|registrala)\b.{0,80}\b(presente|presenza|in turno|turno)\b/u.test(
      text,
    ) &&
    /\b(staff|squadra|dipendente|camerier|cuoc|barman|direttore|responsabile|dalle|alle|oggi|domani)\b/u.test(
      text,
    )
  );
}

function isReminderCommand(text: string) {
  return /\b(ricordami|mi ricordi|mi ricorderesti|me lo ricordi|promemoria|fammi ricordare|ricordamelo)\b/u.test(
    text,
  );
}

function isServiceOrderCommand(text: string) {
  return /\b(prepara|crea|fammi|apri|imposta|scrivi)\b.{0,70}\bordine di servizio\b/u.test(
    text,
  );
}

function isNavigation(parsed: ParsedIntent | null | undefined, text: string) {
  const parsedType = compactText(parsed?.type, 80);
  if (parsedType === "open_section") return true;
  return /\b(apri|aprimi|vai|portami|mostrami|fammi vedere|entra)\b.{0,50}\b(giornata|oggi|prenotazioni|calendario|calendar|tavoli|sala|sala live|live|clienti|rubrica|eventi|preventivi|staff|turni|riordini|menu|haccp|servizio|richiami|telefonate|conoscenza|memoria|manuale|impostazioni|settings|director|analytics|ordini)\b/u.test(
    text,
  );
}

function navigationDomain(
  parsed: ParsedIntent | null | undefined,
  text: string,
  fallback: NoraConversationStateDomain,
): NoraConversationStateDomain {
  const target = normalizeText(parsed?.targetSection || text);

  if (/\b(clienti|rubrica|customer|customers)\b/u.test(target)) return "customers";
  if (/\b(prenotazioni|prenotazione|oggi|giornata|calendario|calendar|richiami|telefonate)\b/u.test(target)) return "reservations";
  if (/\b(eventi|evento|preventivi|preventivo)\b/u.test(target)) return "restaurant_operations";
  if (/\b(staff|turni|presenze|squadra|personale)\b/u.test(target)) return "staff";
  if (/\b(haccp|temperature|sicurezza alimentare)\b/u.test(target)) return "haccp_food_safety";
  if (/\b(menu|food cost|foodcost|riordini|ordini)\b/u.test(target)) return "food_cost_menu";
  if (/\b(tavoli|sala|live|servizio)\b/u.test(target)) return "hospitality_service";
  if (/\b(conoscenza|memoria|manuale|impostazioni|settings|director|analytics)\b/u.test(target)) return "wepax_system";

  return fallback;
}
function isExplicitCorrection(
  text: string,
  continuation: NoraConversationContinuationDecision,
) {
  if (isNoShowCommand(text)) return false;
  if (continuation.kind === "correction") return true;
  return /\b(hai sbagliato|non hai capito|non intendevo|non era quello|non cosi|non così|riparti|rifalla|rifallo|non ha risolto|non funziona)\b/u.test(
    text,
  );
}

function buildPromptBlock(
  resolved: Omit<NoraTurnIntentResolver, "promptBlock">,
) {
  if (!resolved.shouldUse) return "";

  return [
    "NORA_TURN_INTENT_RESOLVER_V1",
    `- Intento primario: ${resolved.kind}`,
    resolved.domain ? `- Dominio primario: ${resolved.domain}` : "",
    resolved.actionLabel ? `- Azione: ${resolved.actionLabel}` : "",
    `- Rompe continuita: ${resolved.breaksContinuity ? "si" : "no"}`,
    `- Rispetta flow attivo: ${resolved.shouldRespectActiveFlow ? "si" : "no"}`,
    `- Richiede tool: ${resolved.requiresTool ? "si" : "no"}`,
    `- Richiede conferma: ${resolved.requiresConfirmation ? "si" : "no"}`,
    `- Motivo: ${resolved.reason}`,
    "- Gerarchia: comando operativo esplicito > navigazione esplicita > correzione dichiarata > dominio corrente forte > continuazione breve > flow/contesto.",
    "- Regola: il messaggio corrente chiaro vince su pagina, memoria, stato conversazionale e tema precedente.",
    "- Regola: `no show` e comandi simili sono azioni operative, non correzioni solo perche contengono `no`.",
    "- Regola: se e continuazione breve, resta sul lavoro vivo e non aprire categorie.",
  ]
    .filter(Boolean)
    .join("\n");
}

function finish(
  resolved: Omit<NoraTurnIntentResolver, "promptBlock" | "summary">,
): NoraTurnIntentResolver {
  const summary = [
    `turn_intent:${resolved.kind}`,
    resolved.domain ? `domain:${resolved.domain}` : "",
    resolved.actionLabel ? `action:${resolved.actionLabel}` : "",
    resolved.breaksContinuity ? "breaks_continuity" : "keeps_continuity",
  ]
    .filter(Boolean)
    .join("|");

  const withoutPrompt = { ...resolved, summary };
  return {
    ...withoutPrompt,
    promptBlock: buildPromptBlock(withoutPrompt),
  };
}

export function buildNoraTurnIntentResolver(args: {
  userMessage: string;
  parsed?: ParsedIntent | null;
  directUserCommand: NoraDirectUserCommandDecision;
  conversationContinuation: NoraConversationContinuationDecision;
  conversationState: NoraConversationState;
  intentionCore: NoraIntentionCoreDecision;
  activeFlowType?: string | null;
}): NoraTurnIntentResolver {
  const text = normalizeText(args.userMessage);
  const activeFlowType = compactText(args.activeFlowType, 100);

  if (!text) {
    return finish({
      shouldUse: false,
      version: "N.turn_intent.resolver.1",
      kind: "new_topic_unclear",
      reason: "empty_message",
      domain: null,
      breaksContinuity: false,
      shouldRespectActiveFlow: false,
      requiresTool: false,
      requiresConfirmation: false,
      actionLabel: null,
    });
  }

  if (args.directUserCommand.detected) {
    return finish({
      shouldUse: true,
      version: "N.turn_intent.resolver.1",
      kind: "explicit_operational_command",
      reason: `direct_user_command:${args.directUserCommand.reason}`,
      domain: "customers",
      breaksContinuity: true,
      shouldRespectActiveFlow: false,
      requiresTool: true,
      requiresConfirmation: false,
      actionLabel: args.directUserCommand.kind || "direct_user_command",
    });
  }

  if (isNoShowCommand(text) || isCheckInCommand(text) || isStaffPresenceCommand(text)) {
    const staff = isStaffPresenceCommand(text);
    return finish({
      shouldUse: true,
      version: "N.turn_intent.resolver.1",
      kind: "explicit_operational_command",
      reason: staff
        ? "staff_presence_command_detected_before_continuity"
        : isNoShowCommand(text)
          ? "no_show_command_detected_before_correction"
          : "checkin_command_detected_before_continuity",
      domain: staff ? "staff" : "reservations",
      breaksContinuity: true,
      shouldRespectActiveFlow: false,
      requiresTool: true,
      requiresConfirmation: true,
      actionLabel: staff
        ? "staff_presence"
        : isNoShowCommand(text)
          ? "mark_no_show"
          : "checkin_arrival",
    });
  }

  if (isReminderCommand(text) || isServiceOrderCommand(text)) {
    return finish({
      shouldUse: true,
      version: "N.turn_intent.resolver.1",
      kind: "explicit_operational_command",
      reason: isReminderCommand(text)
        ? "reminder_command_detected"
        : "service_order_command_detected",
      domain: isReminderCommand(text) ? "general" : "restaurant_operations",
      breaksContinuity: true,
      shouldRespectActiveFlow: false,
      requiresTool: true,
      requiresConfirmation: false,
      actionLabel: isReminderCommand(text) ? "reminder" : "service_order",
    });
  }

  if (isNavigation(args.parsed, text)) {
    const actionLabel = compactText(args.parsed?.targetSection, 100) || "navigation";
    return finish({
      shouldUse: true,
      version: "N.turn_intent.resolver.1",
      kind: "explicit_navigation",
      reason: "navigation_detected_before_continuation",
      domain: navigationDomain(args.parsed, text, args.conversationState.liveDomain),
      breaksContinuity: true,
      shouldRespectActiveFlow: false,
      requiresTool: true,
      requiresConfirmation: false,
      actionLabel,
    });
  }

  if (isExplicitCorrection(text, args.conversationContinuation)) {
    return finish({
      shouldUse: true,
      version: "N.turn_intent.resolver.1",
      kind: "explicit_correction",
      reason: "correction_after_operational_command_checks",
      domain: args.conversationState.liveDomain,
      breaksContinuity: false,
      shouldRespectActiveFlow: true,
      requiresTool: false,
      requiresConfirmation: false,
      actionLabel: "repair_previous_answer",
    });
  }

  if (
    args.intentionCore.detected &&
    args.intentionCore.domain !== "general" &&
    args.conversationState.shouldBreakForCurrentIntent
  ) {
    return finish({
      shouldUse: true,
      version: "N.turn_intent.resolver.1",
      kind: "strong_domain_signal",
      reason: `current_message_domain_precedence:${args.intentionCore.reason}`,
      domain: args.intentionCore.domain,
      breaksContinuity: true,
      shouldRespectActiveFlow: false,
      requiresTool: args.intentionCore.kind === "system_action",
      requiresConfirmation: false,
      actionLabel: args.intentionCore.goalLabel || null,
    });
  }

  if (args.conversationContinuation.shouldContinue) {
    return finish({
      shouldUse: true,
      version: "N.turn_intent.resolver.1",
      kind: "continuation_or_transformation",
      reason: `continuation:${args.conversationContinuation.kind}`,
      domain: args.conversationState.liveDomain,
      breaksContinuity: false,
      shouldRespectActiveFlow: true,
      requiresTool: false,
      requiresConfirmation: false,
      actionLabel: args.conversationContinuation.kind,
    });
  }

  if (activeFlowType) {
    return finish({
      shouldUse: true,
      version: "N.turn_intent.resolver.1",
      kind: "active_flow_continuation",
      reason: `active_flow_available:${activeFlowType}`,
      domain: args.conversationState.liveDomain,
      breaksContinuity: false,
      shouldRespectActiveFlow: true,
      requiresTool: false,
      requiresConfirmation: false,
      actionLabel: activeFlowType,
    });
  }

  return finish({
    shouldUse: true,
    version: "N.turn_intent.resolver.1",
    kind: "new_topic_unclear",
    reason: "no_strong_intent_signal",
    domain: args.conversationState.liveDomain,
    breaksContinuity: false,
    shouldRespectActiveFlow: false,
    requiresTool: false,
    requiresConfirmation: false,
    actionLabel: null,
  });
}
