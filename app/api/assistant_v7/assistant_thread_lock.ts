import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { ActiveFlow } from "./1_core";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import { detectActiveTopicFollowUp } from "./assistant_active_topic_lock";
import { detectPendingFollowUpContract } from "./assistant_pending_followup_contract";

export type ThreadLockKind =
  | "none"
  | "topic_locked_staff_howto"
  | "draft_locked_reservation_followup"
  | "repair_on_locked_topic";

export type ThreadLockDecision = {
  detected: boolean;
  kind: ThreadLockKind;
  topic: "staff" | "reservations" | "events" | "unknown";
  reason: string;
};

function normalizeLockTopic(text: string, uiContext?: AssistantUiContext | null) {
  const lower = String(text || "").toLowerCase();
  const pageKey = String(uiContext?.pageKey || "").toLowerCase();
  const moduleKey = String(uiContext?.moduleKey || "").toLowerCase();
  const pathname = String(uiContext?.pathname || "").toLowerCase();

  if (
    /\bcamerier/i.test(lower) ||
    /\bdipendent/i.test(lower) ||
    /\bstaff\b/.test(lower) ||
    /\bsquadra\b/.test(lower) ||
    pageKey === "staff" ||
    moduleKey === "staff" ||
    pathname.includes("/admin/staff")
  ) {
    return "staff" as const;
  }

  if (
    /\bprenot/i.test(lower) ||
    /\btavol/i.test(lower) ||
    /\bclient/i.test(lower) ||
    pageKey === "reservations" ||
    pageKey === "prenotazioni" ||
    pageKey === "calendar" ||
    pageKey === "calendario" ||
    pageKey === "tables" ||
    pageKey === "tavoli" ||
    pageKey === "checkin" ||
    moduleKey === "reservations" ||
    moduleKey === "prenotazioni" ||
    moduleKey === "calendar" ||
    moduleKey === "calendario" ||
    moduleKey === "tables" ||
    moduleKey === "tavoli" ||
    moduleKey === "checkin" ||
    pathname.includes("/admin/reservations") ||
    pathname.includes("/admin/prenotazioni") ||
    pathname.includes("/admin/calendar") ||
    pathname.includes("/admin/tables") ||
    pathname.includes("/admin/checkin")
  ) {
    return "reservations" as const;
  }

  if (
    /\bevent/i.test(lower) ||
    /\bpreventiv/i.test(lower) ||
    /\bospit/i.test(lower) ||
    /\binvitat/i.test(lower) ||
    /\bmenu\b/.test(lower) ||
    /\baperitivo\b/.test(lower) ||
    pageKey === "events" ||
    moduleKey === "events" ||
    pathname.includes("/admin/events")
  ) {
    return "events" as const;
  }

  return "unknown" as const;
}

export function buildThreadLockDecision(args: {
  userMessage: string;
  previousUserMessage?: string | null;
  parsed?: ParsedIntent | null;
  uiContext?: AssistantUiContext | null;
  activeFlow?: ActiveFlow | null;
}): ThreadLockDecision {
  const mergedText = [args.previousUserMessage, args.userMessage]
    .filter(Boolean)
    .join(" ");
  const topic = normalizeLockTopic(mergedText, args.uiContext);

  const pendingContract = detectPendingFollowUpContract({
    userMessage: args.userMessage,
    activeFlow: args.activeFlow,
  });

  if (
    pendingContract.detected &&
    pendingContract.contract?.kind === "reservation_missing_fields"
  ) {
    return {
      detected: true,
      kind: "draft_locked_reservation_followup",
      topic: "reservations",
      reason: pendingContract.reason,
    };
  }

  if (
    pendingContract.detected &&
    pendingContract.contract?.kind === "staff_add_from_first_click"
  ) {
    return {
      detected: true,
      kind: "topic_locked_staff_howto",
      topic: "staff",
      reason: pendingContract.reason,
    };
  }

  const activeTopic = detectActiveTopicFollowUp({
    userMessage: args.userMessage,
    previousUserMessage: args.previousUserMessage,
    parsed: args.parsed,
    uiContext: args.uiContext,
    activeFlowType: args.activeFlow?.type || null,
  });

  if (activeTopic.kind === "reservation_followup") {
    return {
      detected: true,
      kind: "draft_locked_reservation_followup",
      topic: "reservations",
      reason: activeTopic.reason,
    };
  }

  if (activeTopic.kind === "staff_howto_followup") {
    return {
      detected: true,
      kind: "topic_locked_staff_howto",
      topic: "staff",
      reason: activeTopic.reason,
    };
  }

  if (activeTopic.kind === "repair_locked_followup" && topic !== "unknown") {
    return {
      detected: true,
      kind: "repair_on_locked_topic",
      topic,
      reason: activeTopic.reason,
    };
  }

  return {
    detected: false,
    kind: "none",
    topic,
    reason: "no_thread_lock",
  };
}

export function shouldForceActiveTopicDominance(args: {
  userMessage: string;
  previousUserMessage?: string | null;
  parsed?: ParsedIntent | null;
  uiContext?: AssistantUiContext | null;
  activeFlow?: ActiveFlow | null;
}) {
  return buildThreadLockDecision(args).kind === "topic_locked_staff_howto";
}

export function shouldForceActiveDraftDominance(args: {
  userMessage: string;
  previousUserMessage?: string | null;
  parsed?: ParsedIntent | null;
  uiContext?: AssistantUiContext | null;
  activeFlow?: ActiveFlow | null;
}) {
  return buildThreadLockDecision(args).kind === "draft_locked_reservation_followup";
}
