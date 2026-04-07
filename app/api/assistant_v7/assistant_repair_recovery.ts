import type { AssistantUiContext } from "./assistant_nora_prompt";
import { buildUnderstandingClarifier, detectUnderstandingGap } from "./assistant_understanding_clarification";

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
}) {
  const clarifier = args?.userMessage
    ? buildUnderstandingClarifier({
        userMessage: args.userMessage,
        uiContext: args.uiContext,
      })
    : null;

  if (clarifier) return clarifier.answer;

  return "Va bene, riallineamoci subito. Dimmi solo in quale area vuoi che ti aiuti adesso: staff, prenotazioni, servizio o altro blocco operativo.";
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
    /\bdipendent|staff|squadra|prenot|tavol|servizio|evento|ordine|cliente|haccp|turni\b/.test(
      text,
    ) || /\bnuovo dipendente\b/.test(text);

  return blockerFrame && localObject
    ? { detected: true, reason: "local_how_to_blocker_detected" }
    : { detected: false, reason: "no_local_how_to_blocker" };
}

export function buildLocalHowToBlockerReply(args: {
  userMessage: string;
  uiContext?: AssistantUiContext | null;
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
      })?.answer ||
      "Va bene. Ti aiuto sullo staff. Dimmi solo se vuoi aggiungere un nuovo cameriere oppure completare una scheda gia aperta."
    );
  }

  const text = normalizeRecoveryText(args.userMessage);
  const pageKey = normUi(args.uiContext?.pageKey);
  const moduleKey = normUi(args.uiContext?.moduleKey);
  const pathname = normUi(args.uiContext?.pathname);

  const onStaff =
    pageKey === "staff" ||
    pageKey === "staff_hub" ||
    moduleKey === "staff" ||
    moduleKey === "staff_hub" ||
    pathname.includes("/admin/staff");

  const mentionsStaff =
    /\bdipendent|staff|squadra|nuovo dipendente\b/.test(text) || onStaff;

  if (mentionsStaff) {
    return "Va bene, andiamo sul blocco giusto. Dimmi solo dove si ferma: apertura scheda, compilazione dati o salvataggio finale del dipendente.";
  }

  if (/\bprenot|cliente|tavol\b/.test(text)) {
    return "Va bene, partiamo dal blocco vero. Dimmi solo dove si ferma: apertura scheda, compilazione dati o conferma finale.";
  }

  return "Va bene, andiamo sul punto che ti blocca. Dimmi solo dove si ferma: apertura schermata, compilazione oppure salvataggio finale.";
}
