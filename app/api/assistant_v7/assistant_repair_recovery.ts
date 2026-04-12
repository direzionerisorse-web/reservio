import type { AssistantUiContext } from "./assistant_nora_prompt";
import { buildUnderstandingClarifier, detectUnderstandingGap } from "./assistant_understanding_clarification";
import {
  detectTaskRuntimeOperationalFocus,
  type TaskRuntimeActionHint,
} from "./assistant_task_runtime_clarification";

export type RepairRecoveryIntent = {
  detected: boolean;
  reason: string;
};

export type LocalHowToBlockerIntent = {
  detected: boolean;
  reason: string;
};

function normalizeRecoveryText(input: unknown) {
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

function inferRecoveryTopic(args: {
  userMessage?: string;
  previousUserMessage?: string | null;
  uiContext?: AssistantUiContext | null;
}) {
  const text = normalizeRecoveryText(
    [args.previousUserMessage, args.userMessage].filter(Boolean).join(" "),
  );
  const pageKey = normUi(args.uiContext?.pageKey);
  const moduleKey = normUi(args.uiContext?.moduleKey);
  const pathname = normUi(args.uiContext?.pathname);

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
    /\bcheck-?in\b/.test(text) ||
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

  if (/\bservizio\b|\bsala\b|\bcucina\b/.test(text)) {
    return "service";
  }

  return "unknown";
}

export function detectRepairRecoveryIntent(
  userMessage: string,
): RepairRecoveryIntent {
  const text = normalizeRecoveryText(userMessage);
  if (!text) return { detected: false, reason: "empty_message" };

  const patterns = [
    /\bnon hai capito\b/,
    /\bnon hai capito cosa chiedevo\b/,
    /\bnon intendevo questo\b/,
    /\bti stavo chiedendo altro\b/,
    /\bnon era questo\b/,
    /\bhai capito male\b/,
    /\bnon e questo che volevo\b/,
    /\bnon mi capisci\b/,
    /\bnon capisci quello che chiedo\b/,
    /\bnon e quello che ti ho chiesto\b/,
    /\bti ho chiesto un altra cosa\b/,
    /\bti ho chiesto altro\b/,
  ];

  return patterns.some((pattern) => pattern.test(text))
    ? { detected: true, reason: "repair_recovery_signal_detected" }
    : { detected: false, reason: "no_repair_recovery_signal" };
}

export function buildRepairRecoveryReply(args?: {
  userMessage?: string;
  uiContext?: AssistantUiContext | null;
  previousUserMessage?: string | null;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
}) {
  const clarifier = args?.userMessage
    ? buildUnderstandingClarifier({
        userMessage: args.userMessage,
        uiContext: args.uiContext,
        previousUserMessage: args.previousUserMessage,
        taskRuntimeAction: args.taskRuntimeAction,
      })
    : null;

  if (clarifier) return clarifier.answer;

  const topic = inferRecoveryTopic({
    userMessage: args?.userMessage,
    previousUserMessage: args?.previousUserMessage,
    uiContext: args?.uiContext,
  });
  const runtimeFocus = detectTaskRuntimeOperationalFocus(args?.taskRuntimeAction);
  const runtimeTarget = String(args?.taskRuntimeAction?.target || "").trim().toLowerCase();

  if (topic === "staff") {
    return "Hai ragione, restiamo sullo staff. Dimmi solo se vuoi inserire il nuovo membro oppure se ti si blocca in un punto preciso della scheda.";
  }

  if (topic === "reservations") {
    if (runtimeFocus === "reservation_management" && runtimeTarget.includes("/admin/checkin")) {
      return "Hai ragione, resto sul check-in. Dimmi solo se dobbiamo aprire gli arrivi, segnare un ingresso oppure sbloccare un passaggio preciso.";
    }

    if (runtimeFocus === "reservation_management" && runtimeTarget.includes("/admin/customers")) {
      return "Hai ragione, resto sui clienti. Dimmi solo se dobbiamo aprire la scheda giusta, sistemare i dati oppure controllare uno storico.";
    }

    if (runtimeFocus === "reservation_management" && runtimeTarget.includes("/admin/calendar")) {
      return "Hai ragione, resto sul calendario prenotazioni. Dimmi solo se dobbiamo guardare il giorno giusto, spostare una prenotazione oppure stringere sul servizio.";
    }

    return "Hai ragione, resto sulle prenotazioni. Dimmi solo se vuoi creare, modificare oppure sbloccare un passaggio preciso.";
  }

  if (topic === "events") {
    return "Hai ragione, resto su eventi e preventivi. Dimmi solo se dobbiamo preparare il preventivo, chiarire la richiesta cliente oppure sistemare la scheda evento.";
  }

  if (topic === "service") {
    return "Hai ragione, resto sul servizio. Dimmi solo il punto operativo su cui vuoi che ti guidi adesso.";
  }

  return "Hai ragione, qui non ti ho seguito bene. Dimmi in una riga il punto operativo corretto e ci resto sopra.";
}

export function detectLocalHowToBlocker(
  userMessage: string,
): LocalHowToBlockerIntent {
  const text = normalizeRecoveryText(userMessage);
  if (!text) return { detected: false, reason: "empty_message" };

  const blockerFrame =
    /\bnon riesco a\b/.test(text) ||
    /\bnon mi fa\b/.test(text) ||
    /\bnon trovo dove\b/.test(text) ||
    /\bnon trovo come\b/.test(text) ||
    /\bnon si apre\b/.test(text) ||
    /\bnon carica\b/.test(text) ||
    /\bnon salva\b/.test(text) ||
    /\bnon mi fa salvare\b/.test(text);

  const localObject =
    /\bdipendent|staff|squadra|prenot|tavol|servizio|evento|ordine|client|check-?in|haccp|turni\b/.test(
      text,
    ) || /\bnuovo dipendente\b/.test(text);

  return blockerFrame && localObject
    ? { detected: true, reason: "local_how_to_blocker_detected" }
    : { detected: false, reason: "no_local_how_to_blocker" };
}

export function buildLocalHowToBlockerReply(args: {
  userMessage: string;
  uiContext?: AssistantUiContext | null;
  taskRuntimeAction?: TaskRuntimeActionHint | null;
}) {
  const understandingGap = detectUnderstandingGap({
    userMessage: args.userMessage,
    uiContext: args.uiContext,
  });
  if (understandingGap.kind === "staff_add_clarification") {
    return (
      buildUnderstandingClarifier({
        userMessage: args.userMessage,
        uiContext: args.uiContext,
        previousUserMessage: args.userMessage,
        taskRuntimeAction: args.taskRuntimeAction,
      })?.answer ||
      "Certo. Per inserire il nuovo membro nello staff, il primo passo e aprire la scheda dipendente. Dimmi solo se ti manca l'apertura, la compilazione oppure il salvataggio finale."
    );
  }

  const text = normalizeRecoveryText(args.userMessage);
  const pageKey = normUi(args.uiContext?.pageKey);
  const moduleKey = normUi(args.uiContext?.moduleKey);
  const pathname = normUi(args.uiContext?.pathname);
  const runtimeFocus = detectTaskRuntimeOperationalFocus(args.taskRuntimeAction);
  const runtimeTarget = String(args.taskRuntimeAction?.target || "").trim().toLowerCase();

  const onStaff =
    pageKey === "staff" ||
    pageKey === "staff_hub" ||
    moduleKey === "staff" ||
    moduleKey === "staff_hub" ||
    pathname.includes("/admin/staff");

  const mentionsStaff =
    /\bdipendent|staff|squadra|nuovo dipendente\b/.test(text) || onStaff;

  if (mentionsStaff) {
    return "Va bene, restiamo sullo staff. Dimmi solo dove si blocca: quando apri la scheda, mentre compili i dati oppure al salvataggio finale del dipendente.";
  }

  if (/\bprenot|client|tavol|check-?in\b/.test(text)) {
    if (runtimeFocus === "reservation_management" && runtimeTarget.includes("/admin/checkin")) {
      return "Va bene, restiamo sul check-in. Dimmi solo se si blocca nell'apertura arrivi, nel segno presenza oppure nella chiusura dell'ingresso.";
    }

    if (runtimeFocus === "reservation_management" && runtimeTarget.includes("/admin/customers")) {
      return "Va bene, restiamo sui clienti. Dimmi solo se si blocca nell'apertura della scheda, nei dati cliente oppure nello storico.";
    }

    if (runtimeFocus === "reservation_management" && runtimeTarget.includes("/admin/calendar")) {
      return "Va bene, restiamo sul calendario prenotazioni. Dimmi solo se si blocca nel giorno giusto, nello spostamento oppure nel controllo del servizio.";
    }

    return "Va bene, restiamo sul fronte clienti e prenotazioni. Dimmi solo se si blocca nell'apertura della scheda, nei dati cliente o prenotazione, nell'assegnazione tavolo oppure nella conferma finale.";
  }

  return "Va bene, andiamo sul punto che ti blocca. Dimmi solo se si ferma all'apertura, mentre compili oppure al salvataggio finale.";
}
