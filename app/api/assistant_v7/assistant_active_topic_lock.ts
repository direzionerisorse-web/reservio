import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { AssistantUiContext } from "./assistant_nora_prompt";

export type ActiveTopicLockKind =
  | "staff_howto_followup"
  | "reservation_followup"
  | "repair_locked_followup";

export type ActiveTopicLockDecision = {
  detected: boolean;
  kind: ActiveTopicLockKind | null;
  reason: string;
};

function normalizeLockText(input: unknown) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function inferTopic(text: string, uiContext?: AssistantUiContext | null) {
  const pageKey = String(uiContext?.pageKey || "").trim().toLowerCase();
  const moduleKey = String(uiContext?.moduleKey || "").trim().toLowerCase();
  const pathname = String(uiContext?.pathname || "").trim().toLowerCase();

  if (
    /\bcamerier/i.test(text) ||
    /\bdipendent/i.test(text) ||
    /\bstaff\b/.test(text) ||
    /\bsquadra\b/.test(text) ||
    pageKey === "staff" ||
    moduleKey === "staff" ||
    pathname.includes("/admin/staff")
  ) {
    return "staff";
  }

  if (
    /\bprenot/i.test(text) ||
    /\btavol/i.test(text) ||
    /\bclient/i.test(text) ||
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
    return "reservations";
  }

  if (
    /\bevent/i.test(text) ||
    /\bpreventiv/i.test(text) ||
    /\bospit/i.test(text) ||
    /\binvitat/i.test(text) ||
    /\bmenu\b/.test(text) ||
    /\baperitivo\b/.test(text) ||
    pageKey === "events" ||
    moduleKey === "events" ||
    pathname.includes("/admin/events")
  ) {
    return "events";
  }

  return "unknown";
}

function isShortActiveFollowUp(text: string) {
  if (!text) return false;

  return [
    /^(si|sì)$/i,
    /^\bdomani\b$/i,
    /^\bguidami tu\b$/i,
    /^\bguidami\b$/i,
    /^\bguidami dal primo click\b$/i,
    /^\bda li\b$/i,
    /^\bvai avanti\b$/i,
    /^\bquello intendo\b$/i,
    /^\bsolo questo\b$/i,
    /^\bte l ho gia detto\b.*\baiutami\b/i,
  ].some((pattern) => pattern.test(text));
}

export function detectActiveTopicFollowUp(args: {
  userMessage: string;
  previousUserMessage?: string | null;
  parsed?: ParsedIntent | null;
  uiContext?: AssistantUiContext | null;
  activeFlowType?: string | null;
}): ActiveTopicLockDecision {
  const currentText = normalizeLockText(args.userMessage);
  const previousText = normalizeLockText(args.previousUserMessage);
  const mergedText = [previousText, currentText].filter(Boolean).join(" ");
  const parsedType = String(args.parsed?.type || "").trim().toLowerCase();
  const activeFlowType = String(args.activeFlowType || "").trim().toLowerCase();
  const topic = inferTopic(mergedText, args.uiContext);

  if (!isShortActiveFollowUp(currentText)) {
    return { detected: false, kind: null, reason: "not_short_followup" };
  }

  if (
    activeFlowType === "create_reservation" ||
    activeFlowType === "confirm_reservation_update" ||
    activeFlowType === "select_reservation_to_modify" ||
    activeFlowType === "confirm_reservation_cancel" ||
    activeFlowType === "select_reservation_to_cancel" ||
    activeFlowType === "confirm_reservation_duplicate_create" ||
    parsedType === "create_reservation" ||
    (topic === "reservations" &&
      (/^\bdomani\b$/i.test(currentText) || /^(si|sì)$/i.test(currentText)))
  ) {
    return {
      detected: true,
      kind: "reservation_followup",
      reason: "short_followup_locked_to_reservation",
    };
  }

  if (
    topic === "staff" &&
    (/guidami/.test(currentText) ||
      /dal primo click/.test(currentText) ||
      /da li/.test(currentText) ||
      /vai avanti/.test(currentText) ||
      /solo questo/.test(currentText))
  ) {
    return {
      detected: true,
      kind: "staff_howto_followup",
      reason: "short_followup_locked_to_staff_howto",
    };
  }

  if (topic !== "unknown") {
    return {
      detected: true,
      kind: "repair_locked_followup",
      reason: "short_followup_locked_to_previous_topic",
    };
  }

  return {
    detected: false,
    kind: null,
    reason: "no_active_topic_followup_lock",
  };
}

export function shouldLockActiveTopic(args: {
  userMessage: string;
  previousUserMessage?: string | null;
  parsed?: ParsedIntent | null;
  uiContext?: AssistantUiContext | null;
  activeFlowType?: string | null;
}) {
  return detectActiveTopicFollowUp(args).detected;
}
