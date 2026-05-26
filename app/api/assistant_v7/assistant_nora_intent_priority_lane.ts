import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { NoraConversationContinuationDecision } from "./assistant_conversation_continuity";
import type { NoraMemoryUsePolicy } from "./assistant_nora_memory_use_policy";

export type NoraIntentPriorityLaneMode =
  | "off"
  | "explicit_new_intent"
  | "reminder"
  | "navigation"
  | "service_order"
  | "safe_internal_action"
  | "correction_repair";

export type NoraIntentPriorityLane = {
  shouldUse: boolean;
  version: "N.nora.intent.priority-lane.1";
  mode: NoraIntentPriorityLaneMode;
  reason: string;
  intentLabel: string | null;
  mustIgnorePreviousTopic: boolean;
  mustPreferDeterministicAction: boolean;
  promptBlock: string;
  summary: string;
};

function compactText(value: unknown, max = 240) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  return text.length <= max ? text : text.slice(0, Math.max(0, max - 1)).trim();
}

function normalizeText(value: unknown) {
  return compactText(value, 1600)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\p{L}\p{N}\s:/.,-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, tokens: string[]) {
  return tokens.some((token) => text.includes(token));
}

function resolveMode(args: {
  userMessage: string;
  parsed?: ParsedIntent | null;
  continuation: NoraConversationContinuationDecision;
}): {
  mode: NoraIntentPriorityLaneMode;
  reason: string;
  intentLabel: string | null;
} {
  const text = normalizeText(args.userMessage);
  const parsedType = String(args.parsed?.type || "").trim();
  const targetSection = String(args.parsed?.targetSection || "").trim();

  if (!text) {
    return { mode: "off", reason: "empty_message", intentLabel: null };
  }

  if (
    hasAny(text, [
      "ricordami",
      "mi ricordi",
      "mi ricorderesti",
      "me lo ricordi",
      "promemoria",
      "fammi ricordare",
      "ricordamelo",
    ])
  ) {
    return {
      mode: "reminder",
      reason: "explicit_reminder_request",
      intentLabel: "promemoria",
    };
  }

  if (
    parsedType === "open_section" ||
    hasAny(text, ["aprimi", "portami", "mostrami", "fammi vedere"]) ||
    /\b(apri|vai)\b.{0,40}\b(tavoli|prenotazioni|calendario|eventi|staff|riordini|menu|impostazioni|ordini di servizio)\b/u.test(
      text,
    )
  ) {
    return {
      mode: "navigation",
      reason: "explicit_navigation_or_open_section",
      intentLabel: targetSection || "navigazione",
    };
  }

  if (
    parsedType === "service_orders" ||
    targetSection === "service_orders" ||
    targetSection === "staff_service_orders" ||
    /\b(voglio|devo|vorrei|fammi|prepara|crea|imposta|aprimi|apri|fare|iniziare)\b.{0,60}\bordine di servizio\b/u.test(
      text,
    ) ||
    /\bordini di servizio\b/u.test(text)
  ) {
    return {
      mode: "service_order",
      reason: "explicit_service_order_request",
      intentLabel: "ordine di servizio",
    };
  }

  if (
    hasAny(text, [
      "nuova prenotazione",
      "nuovo evento",
      "nuovo preventivo",
      "crea una prenotazione",
      "crea un evento",
      "prepara un preventivo",
    ])
  ) {
    return {
      mode: "explicit_new_intent",
      reason: "explicit_new_operational_work",
      intentLabel: "nuovo lavoro operativo",
    };
  }

  if (
    args.continuation.kind === "correction" ||
    hasAny(text, ["hai sbagliato", "non hai capito", "non era quello", "riparti"])
  ) {
    return {
      mode: "correction_repair",
      reason: "owner_correction_or_repair",
      intentLabel: "correzione",
    };
  }

  if (args.continuation.reasons.includes("explicit_new_intent")) {
    return {
      mode: "explicit_new_intent",
      reason: "continuity_guard_detected_explicit_new_intent",
      intentLabel: "nuova intenzione",
    };
  }

  return { mode: "off", reason: "no_priority_lane_needed", intentLabel: null };
}

function buildPromptBlock(lane: Omit<NoraIntentPriorityLane, "promptBlock">) {
  if (!lane.shouldUse) return "";

  const lines = [
    "NORA_INTENT_PRIORITY_LANE_V1",
    `- mode: ${lane.mode}`,
    `- reason: ${lane.reason}`,
    lane.intentLabel ? `- intent_label: ${lane.intentLabel}` : "",
    `- ignore_previous_topic: ${lane.mustIgnorePreviousTopic ? "yes" : "no"}`,
    `- prefer_deterministic_action: ${lane.mustPreferDeterministicAction ? "yes" : "no"}`,
    "- Regola: se il ristoratore ha dato una nuova intenzione esplicita, quella vince sul tema precedente e sulla memoria.",
    "- La memoria serve a parlare meglio e lavorare meglio, non a trascinare Nora sul vecchio argomento.",
  ];

  if (lane.mode === "reminder") {
    lines.push(
      "- Promemoria: prepara o conferma il promemoria; non rispondere al contenuto come se fosse la richiesta principale.",
    );
  }
  if (lane.mode === "service_order") {
    lines.push(
      "- Ordine di servizio: apri/prepara il flusso ordini di servizio; se manca la consegna, chiedi solo cosa deve sapere lo staff.",
    );
  }
  if (lane.mode === "navigation") {
    lines.push(
      "- Navigazione: apri la pagina richiesta o spiega solo il dato bloccante se non puoi farlo.",
    );
  }
  if (lane.mode === "correction_repair") {
    lines.push(
      "- Correzione: riconosci l'errore in breve e riparti dalla richiesta corretta.",
    );
  }

  return lines.filter(Boolean).join("\n");
}

export function buildNoraIntentPriorityLane(args: {
  userMessage: string;
  parsed?: ParsedIntent | null;
  continuation: NoraConversationContinuationDecision;
  memoryUsePolicy: NoraMemoryUsePolicy;
}): NoraIntentPriorityLane {
  const resolved = resolveMode({
    userMessage: args.userMessage,
    parsed: args.parsed,
    continuation: args.continuation,
  });
  const shouldUse = resolved.mode !== "off";
  const mustIgnorePreviousTopic =
    shouldUse &&
    ["explicit_new_intent", "reminder", "navigation", "service_order"].includes(
      resolved.mode,
    );
  const mustPreferDeterministicAction =
    shouldUse &&
    ["reminder", "navigation", "service_order", "safe_internal_action"].includes(
      resolved.mode,
    );

  const withoutPrompt: Omit<NoraIntentPriorityLane, "promptBlock"> = {
    shouldUse,
    version: "N.nora.intent.priority-lane.1",
    mode: resolved.mode,
    reason:
      args.memoryUsePolicy.shouldUse && mustIgnorePreviousTopic
        ? `${resolved.reason}_over_memory_context`
        : resolved.reason,
    intentLabel: resolved.intentLabel,
    mustIgnorePreviousTopic,
    mustPreferDeterministicAction,
    summary: shouldUse
      ? `intent_priority_lane:${resolved.mode}:${resolved.reason}`
      : "intent_priority_lane:off",
  };

  return {
    ...withoutPrompt,
    promptBlock: buildPromptBlock(withoutPrompt),
  };
}
