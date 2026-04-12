import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import {
  detectTaskRuntimeOperationalFocus,
  type TaskRuntimeActionHint,
} from "./assistant_task_runtime_clarification";

export type UnderstandingGapKind =
  | "repair_clarification"
  | "staff_add_clarification"
  | "local_action_clarification";

export type UnderstandingGapDecision = {
  detected: boolean;
  kind: UnderstandingGapKind | null;
  reason: string;
};

function normalizeUnderstandingText(input: unknown) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function normUi(value?: string | null) {
  return String(value || "").trim().toLowerCase();
}

function buildRuntimeContinuationLine(
  taskRuntimeAction?: TaskRuntimeActionHint | null,
) {
  if (!taskRuntimeAction?.label) return "";
  if (
    taskRuntimeAction.kind !== "prepare" &&
    taskRuntimeAction.kind !== "navigate" &&
    taskRuntimeAction.kind !== "hold"
  ) {
    return "";
  }

  return taskRuntimeAction.label.trim();
}

function buildReservationFocusRecoveryLine(
  taskRuntimeAction?: TaskRuntimeActionHint | null,
) {
  const focus = detectTaskRuntimeOperationalFocus(taskRuntimeAction);
  const target = String(taskRuntimeAction?.target || "").trim().toLowerCase();

  if (focus !== "reservation_management") return "";
  if (target.includes("/admin/checkin")) {
    return "Hai ragione, resto sul check-in. Dimmi solo il passaggio giusto e ci resto sopra.";
  }
  if (target.includes("/admin/customers")) {
    return "Hai ragione, resto sui clienti. Dimmi solo il passaggio giusto e ci resto sopra.";
  }
  if (target.includes("/admin/calendar")) {
    return "Hai ragione, resto sul calendario prenotazioni. Dimmi solo il passaggio giusto e ci resto sopra.";
  }
  return "Hai ragione, resto sulle prenotazioni. Dimmi solo il passaggio giusto e ci resto sopra.";
}

function buildReservationFocusActionLine(
  taskRuntimeAction?: TaskRuntimeActionHint | null,
) {
  const focus = detectTaskRuntimeOperationalFocus(taskRuntimeAction);
  const target = String(taskRuntimeAction?.target || "").trim().toLowerCase();

  if (focus !== "reservation_management") return "";
  if (target.includes("/admin/checkin")) {
    return "Va bene. Restiamo sul check-in. Mi serve solo capire il passaggio: devi aprire la lista arrivi, segnare l'arrivo oppure chiudere un ingresso?";
  }
  if (target.includes("/admin/customers")) {
    return "Va bene. Restiamo sui clienti. Mi serve solo capire il passaggio: devi aprire la scheda giusta, sistemare i dati oppure controllare lo storico?";
  }
  if (target.includes("/admin/calendar")) {
    return "Va bene. Restiamo sul calendario prenotazioni. Mi serve solo capire il passaggio: devi guardare il giorno giusto, spostare una prenotazione oppure controllare il servizio?";
  }
  return "";
}

function inferStickyTopic(args: {
  userMessage: string;
  previousUserMessage?: string | null;
  uiContext?: AssistantUiContext | null;
}) {
  const merged = normalizeUnderstandingText(
    [args.previousUserMessage, args.userMessage].filter(Boolean).join(" "),
  );
  const pageKey = normUi(args.uiContext?.pageKey);
  const moduleKey = normUi(args.uiContext?.moduleKey);
  const pathname = normUi(args.uiContext?.pathname);

  if (
    /\bcamerier/i.test(merged) ||
    /\bdipendent/i.test(merged) ||
    /\bstaff\b/.test(merged) ||
    /\bsquadra\b/.test(merged) ||
    pageKey === "staff" ||
    moduleKey === "staff" ||
    pathname.includes("/admin/staff")
  ) {
    return "staff";
  }

  if (
    /\bprenot/i.test(merged) ||
    /\btavol/i.test(merged) ||
    /\bclient/i.test(merged) ||
    /\bcheck-?in\b/.test(merged) ||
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
    pathname.includes("/admin/checkin") ||
    pathname.includes("/admin/customers")
  ) {
    return "reservations";
  }

  if (/\bservizio\b|\bsala\b|\bcucina\b/.test(merged)) {
    return "service";
  }

  return "unknown";
}

function isRepairClarification(text: string) {
  return [
    /\bnon mi capisci\b/,
    /\bnon capisci quello che chiedo\b/,
    /\bnon e quello che ti ho chiesto\b/,
    /\bti ho chiesto un altra cosa\b/,
    /\bti ho chiesto altro\b/,
    /\bnon hai capito\b/,
    /\bnon intendevo questo\b/,
    /\bti stavo chiedendo altro\b/,
  ].some((pattern) => pattern.test(text));
}

function isStaffAddRequest(text: string) {
  const action =
    /\b(aggiungere|aggiungi|inserire|inserisci|caricare|carica|creare|crea)\b/.test(
      text,
    ) || /\bnuovo dipendente\b/.test(text);
  const staffObject =
    /\bcamerier/i.test(text) ||
    /\bdipendent/i.test(text) ||
    /\bstaff\b/.test(text) ||
    /\bsquadra\b/.test(text);

  return action && staffObject;
}

function isGenericLocalActionRequest(text: string) {
  const action =
    /\b(aggiungere|aggiungi|inserire|inserisci|caricare|carica|salvare|salva|aprire|apri|modificare|modifica)\b/.test(
      text,
    );
  const localObject =
    /\bstaff\b/.test(text) ||
    /\bsquadra\b/.test(text) ||
    /\bprenot/i.test(text) ||
    /\btavol/i.test(text) ||
    /\bcliente\b/.test(text) ||
    /\bevento\b/.test(text);

  return action && localObject;
}

export function detectUnderstandingGap(args: {
  userMessage: string;
  parsed?: ParsedIntent | null;
  uiContext?: AssistantUiContext | null;
}): UnderstandingGapDecision {
  const text = normalizeUnderstandingText(args.userMessage);
  const parsedType = String(args.parsed?.type || "").trim().toLowerCase();

  if (!text) {
    return { detected: false, kind: null, reason: "empty_message" };
  }

  if (isRepairClarification(text)) {
    return {
      detected: true,
      kind: "repair_clarification",
      reason: "repair_clarification_signal_detected",
    };
  }

  if (
    isStaffAddRequest(text) &&
    (parsedType === "check_status" || parsedType === "help" || !parsedType)
  ) {
    return {
      detected: true,
      kind: "staff_add_clarification",
      reason: "staff_add_request_should_not_fall_back_to_status",
    };
  }

  if (
    isGenericLocalActionRequest(text) &&
    (parsedType === "check_status" || parsedType === "help" || !parsedType)
  ) {
    return {
      detected: true,
      kind: "local_action_clarification",
      reason: "generic_local_action_request_needs_clarifier",
    };
  }

  return {
    detected: false,
    kind: null,
    reason: "no_understanding_gap",
  };
}

export function shouldAskClarifyingQuestion(args: {
  userMessage: string;
  parsed?: ParsedIntent | null;
  uiContext?: AssistantUiContext | null;
}) {
  return detectUnderstandingGap(args).detected;
}

export function buildUnderstandingClarifier(args: {
  userMessage: string;
  parsed?: ParsedIntent | null;
  uiContext?: AssistantUiContext | null;
  previousUserMessage?: string | null;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
}) {
  const decision = detectUnderstandingGap(args);
  const stickyTopic = inferStickyTopic(args);
  const pageKey = normUi(args.uiContext?.pageKey);
  const moduleKey = normUi(args.uiContext?.moduleKey);
  const pathname = normUi(args.uiContext?.pathname);
  const onStaff =
    pageKey === "staff" ||
    pageKey === "staff_hub" ||
    moduleKey === "staff" ||
    moduleKey === "staff_hub" ||
    pathname.includes("/admin/staff");
  const onStaffSchedule =
    moduleKey === "staff_schedule" || pathname.includes("/admin/staff/schedule");
  const runtimeContinuationLine = buildRuntimeContinuationLine(
    args.taskRuntimeAction,
  );
  const reservationFocusRecoveryLine = buildReservationFocusRecoveryLine(
    args.taskRuntimeAction,
  );
  const reservationFocusActionLine = buildReservationFocusActionLine(
    args.taskRuntimeAction,
  );
  const looksLikeStaffPlanning =
    /\bturni\b/.test(normalizeUnderstandingText(args.userMessage)) ||
    /\breparto\b/.test(normalizeUnderstandingText(args.userMessage)) ||
    /\bsala\b/.test(normalizeUnderstandingText(args.userMessage)) ||
    /\bcucina\b/.test(normalizeUnderstandingText(args.userMessage)) ||
    /\bbar\b/.test(normalizeUnderstandingText(args.userMessage)) ||
    /\bfascia\b/.test(normalizeUnderstandingText(args.userMessage)) ||
    /\bruoli\b/.test(normalizeUnderstandingText(args.userMessage)) ||
    /\bcopertura\b/.test(normalizeUnderstandingText(args.userMessage)) ||
    onStaffSchedule;

  if (!decision.detected) return null;

  switch (decision.kind) {
    case "repair_clarification":
      return {
        answer:
          runtimeContinuationLine
            ? `Hai ragione, resto sul punto utile. ${runtimeContinuationLine}`
            : reservationFocusRecoveryLine
              ? reservationFocusRecoveryLine
            : stickyTopic === "staff" && looksLikeStaffPlanning
            ? "Hai ragione, resto sui turni. Riprendiamo da reparto, fascia, persone e ruoli senza uscire dal piano."
            : stickyTopic === "staff"
              ? "Hai ragione, resto sullo staff. Dimmi solo il passaggio giusto e ci resto sopra."
            : stickyTopic === "reservations"
              ? "Hai ragione, resto sul fronte clienti e prenotazioni. Dimmi solo se dobbiamo creare o modificare una prenotazione, lavorare su tavoli o check-in, oppure sistemare un cliente."
              : "Hai ragione, qui non ti ho seguito bene. Rimettiamoci sul punto giusto: dimmi in una riga cosa vuoi fare adesso e ci resto sopra.",
        reason: decision.reason,
      };

    case "staff_add_clarification":
      return {
        answer: onStaff
          ? "Certo. Per aggiungere un membro nello staff, parti dalla nuova scheda dipendente. Dimmi solo se sei gi\u00E0 dentro quella schermata oppure se devo guidarti dal primo passaggio."
          : "Certo. Ti aiuto ad aggiungere il membro nello staff. Il primo passo \u00E8 aprire la scheda nuovo dipendente. Dimmi solo se sei gi\u00E0 l\u00EC oppure se devo guidarti dal primo click.",
        reason: decision.reason,
      };

    case "local_action_clarification":
      return {
        answer:
          args.taskRuntimeAction?.kind === "ask" &&
          args.taskRuntimeAction.label
            ? args.taskRuntimeAction.label
            : runtimeContinuationLine
              ? `Va bene. Restiamo sul passo utile gia aperto. ${runtimeContinuationLine}`
            : reservationFocusActionLine
              ? reservationFocusActionLine
            : stickyTopic === "reservations"
              ? "Va bene. Restiamo sul fronte clienti e prenotazioni. Mi serve solo capire il passaggio: devi aprire la scheda giusta, sistemare i dati, assegnare un tavolo oppure chiudere il check-in?"
            : "Va bene. Per aiutarti bene su questo punto mi serve solo capire il passaggio: stai cercando di aprire la scheda, compilare i dati o salvare alla fine?",
        reason: decision.reason,
      };

    default:
      return null;
  }
}
