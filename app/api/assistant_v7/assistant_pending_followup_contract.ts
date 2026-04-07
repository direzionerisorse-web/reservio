import type { ActiveFlow } from "./1_core";
import type { AssistantUiContext } from "./assistant_nora_prompt";

export type PendingFollowUpContractKind =
  | "staff_add_from_first_click"
  | "reservation_missing_fields";

export type PendingFollowUpContract = {
  kind: PendingFollowUpContractKind;
  topic?: "staff" | "reservations";
  missingFields?: string[];
  stage?: "awaiting_open" | "inside_form" | "after_save";
};

export type PendingFollowUpDecision = {
  detected: boolean;
  contract: PendingFollowUpContract | null;
  reason: string;
};

function normalizePendingText(input: unknown) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function getContract(activeFlow?: ActiveFlow | null): PendingFollowUpContract | null {
  const raw = activeFlow?.data?.pendingFollowUpContract;
  if (!raw || typeof raw !== "object") return null;

  const kind = String((raw as any).kind || "").trim();
  if (kind !== "staff_add_from_first_click" && kind !== "reservation_missing_fields") {
    return null;
  }

  return {
    kind,
    topic:
      (raw as any).topic === "staff" || (raw as any).topic === "reservations"
        ? (raw as any).topic
        : undefined,
    missingFields: Array.isArray((raw as any).missingFields)
      ? (raw as any).missingFields.map((x: unknown) => String(x || "").trim()).filter(Boolean)
      : undefined,
    stage:
      (raw as any).stage === "awaiting_open" ||
      (raw as any).stage === "inside_form" ||
      (raw as any).stage === "after_save"
        ? (raw as any).stage
        : undefined,
  };
}

function isStaffFirstClickFollowUp(text: string) {
  return [
    /^\bguidami tu\b$/,
    /^\bguidami\b$/,
    /^\bguidami dal primo click\b$/,
    /^\baiutami tu\b$/,
    /^\bda li\b$/,
    /^\bvai avanti\b$/,
    /^\bsolo questo\b$/,
    /\bte l ho gia detto\b.*\baiutami\b/,
  ].some((pattern) => pattern.test(text));
}

function isStaffPresenceFollowUp(text: string) {
  return [
    /^\bci sono\b$/,
    /^\beccomi\b$/,
    /^\bsono dentro\b$/,
    /^\bsono qui\b$/,
    /^ok$/i,
    /^okay$/i,
  ].some((pattern) => pattern.test(text));
}

function isStaffSaveFollowUp(text: string) {
  return [
    /^\bho salvato\b/,
    /^\bsalvato\b$/,
    /^\bho fatto\b$/,
    /^\bfatto\b$/,
    /^\bok salvato\b$/,
    /^\be adesso\b$/,
    /^\bora\b$/,
  ].some((pattern) => pattern.test(text));
}

function isReservationMissingFollowUp(text: string) {
  return [
    /^(si|sì)$/i,
    /^\bdomani\b$/i,
    /^\boggi\b$/i,
    /^\bdopodomani\b$/i,
    /^\balle\s+\d{1,2}(?::\d{2})?\b/i,
    /^\bore\s+\d{1,2}(?::\d{2})?\b/i,
    /^\d{1,2}[:.]\d{2}$/i,
  ].some((pattern) => pattern.test(text));
}

export function detectPendingFollowUpContract(args: {
  userMessage: string;
  activeFlow?: ActiveFlow | null;
}): PendingFollowUpDecision {
  const text = normalizePendingText(args.userMessage);
  const contract = getContract(args.activeFlow);

  if (!text || !contract) {
    return {
      detected: false,
      contract: null,
      reason: !text ? "empty_message" : "no_pending_followup_contract",
    };
  }

  if (
    contract.kind === "staff_add_from_first_click" &&
    isStaffFirstClickFollowUp(text)
  ) {
    return {
      detected: true,
      contract: {
        ...contract,
        stage: "awaiting_open",
      },
      reason: "staff_first_click_followup_consumed",
    };
  }

  if (
    contract.kind === "staff_add_from_first_click" &&
    isStaffPresenceFollowUp(text)
  ) {
    return {
      detected: true,
      contract: {
        ...contract,
        stage: "inside_form",
      },
      reason: "staff_presence_followup_consumed",
    };
  }

  if (
    contract.kind === "staff_add_from_first_click" &&
    contract.stage === "inside_form" &&
    isStaffSaveFollowUp(text)
  ) {
    return {
      detected: true,
      contract: {
        ...contract,
        stage: "after_save",
      },
      reason: "staff_save_followup_consumed",
    };
  }

  if (
    contract.kind === "reservation_missing_fields" &&
    isReservationMissingFollowUp(text)
  ) {
    return {
      detected: true,
      contract,
      reason: "reservation_missing_fields_followup_consumed",
    };
  }

  return {
    detected: false,
    contract,
    reason: "pending_contract_not_matched",
  };
}

export function buildPendingFollowUpFlowSuggested(args: {
  activeFlowType?: string | null;
  existingData?: Record<string, unknown> | null;
  contract: PendingFollowUpContract;
}) {
  return {
    type: String(args.activeFlowType || "generic_operational_support"),
    data: {
      ...(args.existingData && typeof args.existingData === "object"
        ? args.existingData
        : {}),
      pendingFollowUpContract: args.contract,
    },
  };
}

export function buildPendingFollowUpReply(args: {
  decision: PendingFollowUpDecision;
  uiContext?: AssistantUiContext | null;
}) {
  const contract = args.decision.contract;
  if (!contract) return null;

  if (contract.kind === "staff_add_from_first_click") {
    if (args.decision.reason === "staff_save_followup_consumed") {
      return {
        answer:
          "Perfetto. Adesso controlla che il nuovo membro compaia nell'elenco staff e che ruolo, contatto e stato siano corretti. Se vedi un punto che non torna, dimmelo e lo sistemiamo da lì.",
        reason: args.decision.reason,
      };
    }

    if (args.decision.reason === "staff_presence_followup_consumed") {
      return {
        answer:
          "Perfetto. Adesso compila i dati essenziali del nuovo membro: nome, ruolo e contatto. Quando arrivi al salvataggio, se qualcosa si blocca dimmelo e ti porto al passaggio giusto.",
        reason: args.decision.reason,
      };
    }

    return {
      answer:
        "Va bene, ti guido io dal primo click. Apri la sezione staff e cerca il pulsante per aggiungere un nuovo dipendente. Appena sei davanti a quella scheda, scrivimi solo \"ci sono\" e ti porto al passaggio dopo.",
      reason: args.decision.reason,
    };
  }

  return null;
}
