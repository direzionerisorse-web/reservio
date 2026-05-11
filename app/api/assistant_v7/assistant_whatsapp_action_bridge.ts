// app/api/assistant_v7/assistant_whatsapp_action_bridge.ts
// Ponte operativo WhatsApp.
// Step 1: rileva richiesta di invio e chiede il destinatario.
// Step 2: risoluzione contatti team/rubrica.
// Step 3: tavolo -> prenotazione attiva -> cliente -> WhatsApp.

import type { getActiveFlow } from "./1_core";

// ============================================================
// TIPI
// ============================================================

export type WhatsAppMessageSource =
  | "customer_complaint"
  | "staff_shortage"
  | "reorder"
  | "event"
  | "briefing"
  | "table_customer_message"
  | "generic";

export type WhatsAppAudienceHint =
  | "customer"
  | "staff"
  | "manager"
  | "owner"
  | null;

export type PendingWhatsAppMessage = {
  channel: "whatsapp";
  text: string;
  source: WhatsAppMessageSource;
  audienceHint: WhatsAppAudienceHint;
};

export type WhatsAppRecipientKind =
  | "customer"
  | "manager"
  | "owner"
  | "staff"
  | "manual";

export type WhatsAppBridgeIntent =
  | { kind: "ask_recipient"; pendingMessage: PendingWhatsAppMessage }
  | {
      kind: "recipient_clear";
      recipientKind: WhatsAppRecipientKind;
      pendingMessage: PendingWhatsAppMessage;
    }
  | {
      kind: "recipient_candidate_selection";
      pendingMessage: PendingWhatsAppMessage;
    }
  | { kind: "not_whatsapp" };

type ActiveFlowLike = ReturnType<typeof getActiveFlow>;

// ============================================================
// UTIL TESTO
// ============================================================

function normalizeText(input: unknown): string {
  return String(input || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, needles: string[]): boolean {
  return needles.some((needle) => text.includes(needle));
}

// ============================================================
// RILEVAMENTO RICHIESTA WHATSAPP
// ============================================================

export function isWhatsAppSendIntent(message: string): boolean {
  const text = normalizeText(message);
  if (!text) return false;

  const hasSendVerb = hasAny(text, [
    "mandamela",
    "mandamelo",
    "mandala",
    "mandalo",
    "manda",
    "inviala",
    "invialo",
    "invia",
    "spediscila",
    "spediscilo",
  ]);

  const hasWhatsAppChannel = hasAny(text, [
    "whatsapp",
    "su whatsapp",
    "in whatsapp",
    "via whatsapp",
  ]);

  return hasSendVerb && hasWhatsAppChannel;
}

// ============================================================
// LETTURA MESSAGGIO PRONTO DAL FLOW
// ============================================================

export function readPendingWhatsAppMessage(args: {
  activeFlow: ActiveFlowLike;
}): PendingWhatsAppMessage | null {
  const data =
    args.activeFlow?.data && typeof args.activeFlow.data === "object"
      ? (args.activeFlow.data as Record<string, unknown>)
      : {};

  const raw = data.pendingMessageToSend;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

  const msg = raw as Record<string, unknown>;

  const text = String(msg.text || "").trim();
  if (!text) return null;

  const channel = String(msg.channel || "whatsapp");
  if (channel !== "whatsapp") return null;

  const rawSource = String(msg.source || "generic");
  const source: WhatsAppMessageSource = [
    "customer_complaint",
    "staff_shortage",
    "reorder",
    "event",
    "briefing",
    "generic",
  ].includes(rawSource)
    ? (rawSource as WhatsAppMessageSource)
    : "generic";

  const rawAudienceHint =
    msg.audienceHint === null || msg.audienceHint === undefined
      ? null
      : String(msg.audienceHint);

  const audienceHint: WhatsAppAudienceHint = [
    "customer",
    "staff",
    "manager",
    "owner",
  ].includes(String(rawAudienceHint))
    ? (rawAudienceHint as Exclude<WhatsAppAudienceHint, null>)
    : null;

  return {
    channel: "whatsapp",
    text,
    source,
    audienceHint,
  };
}

export function isWhatsAppRecipientSelectionOpen(args: {
  activeFlow: ActiveFlowLike;
}): boolean {
  const data =
    args.activeFlow?.data && typeof args.activeFlow.data === "object"
      ? (args.activeFlow.data as Record<string, unknown>)
      : {};

  const topic = String(data.topic || "").trim().toLowerCase();

  return topic === "whatsapp_recipient_selection";
}

export function hasWhatsAppRecipientCandidates(args: {
  activeFlow: ActiveFlowLike;
}): boolean {
  const data =
    args.activeFlow?.data && typeof args.activeFlow.data === "object"
      ? (args.activeFlow.data as Record<string, unknown>)
      : {};

  const candidates = data.whatsappRecipientCandidates;

  return Array.isArray(candidates) && candidates.length > 0;
}

// ============================================================
// RILEVAMENTO DESTINATARIO DAL MESSAGGIO
// ============================================================

export function detectWhatsAppRecipientKind(
  message: string,
): WhatsAppRecipientKind | null {
  const text = normalizeText(message);
  if (!text) return null;

  if (
    hasAny(text, [
      "responsabile",
      "responsabile di sala",
      "responsabile sala",
      "caposala",
      "maitre",
      "maitre",
      "2",
      "opzione 2",
      "numero 2",
    ])
  ) {
    return "manager";
  }

  if (hasAny(text, [
    "manager", 
    "direttore", 
    "direzione","3",
    "opzione 3",
    "numero 3"
])) {
    return "manager";
  }

  if (hasAny(text, ["proprietario", "patron", "titolare"])) {
    return "owner";
  }

  if (
    hasAny(text, [
      "ai ragazzi",
      "allo staff",
      "alla squadra",
      "al personale",
      "ai camerieri",
      "ai colleghi",
    ])
  ) {
    return "staff";
  }

    if (
    hasAny(text, [
      "cliente",
      "al cliente",
      "alla cliente",
      "ospite",
      "all ospite",
      "tavolo",
      "al tavolo",
      "prenotazione",
      "alla prenotazione",
      "1",
      "opzione 1",
      "numero 1",
    ])
  ) {
    return "customer";
  }

  if (
    hasAny(text, [
      "numero manuale",
      "manuale",
      "a mano",
      "inserisco io",
      "metto il numero",
      "ti do il numero",
      "4",
      "opzione 4",
      "numero 4",
    ])
  ) {
    return "manual";
  }

  return null;
}

// ============================================================
// LOGICA BRIDGE PRINCIPALE
// ============================================================

export function detectWhatsAppBridgeIntent(args: {
  message: string;
  activeFlow: ActiveFlowLike;
}): WhatsAppBridgeIntent {
  const pendingMessage = readPendingWhatsAppMessage({
    activeFlow: args.activeFlow,
  });

  if (!pendingMessage) {
    return { kind: "not_whatsapp" };
  }

  const recipientKind = detectWhatsAppRecipientKind(args.message);
  const recipientSelectionOpen = isWhatsAppRecipientSelectionOpen({
    activeFlow: args.activeFlow,
  });

  if (recipientSelectionOpen && hasWhatsAppRecipientCandidates({ activeFlow: args.activeFlow })) {
    return {
      kind: "recipient_candidate_selection",
      pendingMessage,
    };
  }

  if (recipientSelectionOpen && recipientKind) {
    return {
      kind: "recipient_clear",
      recipientKind,
      pendingMessage,
    };
  }

  if (!isWhatsAppSendIntent(args.message)) {
    return { kind: "not_whatsapp" };
  }

  if (recipientKind) {
    return {
      kind: "recipient_clear",
      recipientKind,
      pendingMessage,
    };
  }

  return {
    kind: "ask_recipient",
    pendingMessage,
  };
}

// ============================================================
// RISPOSTE
// ============================================================

export function buildWhatsAppAskRecipientAnswer(args: {
  pendingMessage: PendingWhatsAppMessage;
}): string {
  const audienceHint = args.pendingMessage.audienceHint;

  const lines: string[] = ["A chi la mandiamo?", ""];

  lines.push("Posso prepararla per:");

  if (audienceHint === "customer") {
    lines.push("1. cliente del tavolo o della prenotazione");
    lines.push("2. responsabile di sala");
    lines.push("3. manager / proprietario");
    lines.push("4. numero manuale");
  } else if (audienceHint === "staff" || audienceHint === "manager") {
    lines.push("1. responsabile di sala");
    lines.push("2. manager / proprietario");
    lines.push("3. staff / squadra");
    lines.push("4. numero manuale");
  } else {
    lines.push("1. cliente");
    lines.push("2. responsabile di sala");
    lines.push("3. manager / proprietario");
    lines.push("4. numero manuale");
  }

  lines.push("");
  lines.push(
    "Dimmi il destinatario oppure scrivi il nome: preparo WhatsApp con il testo già pronto.",
  );

  return lines.join("\n");
}

export function buildWhatsAppRecipientClearAnswer(args: {
  recipientKind: WhatsAppRecipientKind;
  pendingMessage: PendingWhatsAppMessage;
}): { answer: string; whatsappUrl: string | null } {
  const { recipientKind, pendingMessage } = args;

  const recipientLabel: Record<WhatsAppRecipientKind, string> = {
    customer: "il cliente",
    manager: "il responsabile di sala",
    owner: "il proprietario",
    staff: "lo staff",
    manual: "il numero che inserisci tu",
  };

  const label = recipientLabel[recipientKind] || "il destinatario";

  const whatsappUrl = null;

  const answer = [
    `La preparo per ${label}.`,
    "",
    "Testo pronto:",
    "",
    pendingMessage.text,
    "",
    "Per aprire WhatsApp mi serve il numero giusto. Dimmi il numero oppure il nome esatto del contatto e lo cerco nella rubrica del locale.",
  ].join("\n");

  return { answer, whatsappUrl };
}

// ============================================================
// HELPER PER SALVARE IL MESSAGGIO PRONTO
// ============================================================

export function buildPendingWhatsAppMessagePayload(args: {
  text: string;
  source: WhatsAppMessageSource;
  audienceHint: WhatsAppAudienceHint;
}): PendingWhatsAppMessage {
  return {
    channel: "whatsapp",
    text: args.text,
    source: args.source,
    audienceHint: args.audienceHint,
  };
}