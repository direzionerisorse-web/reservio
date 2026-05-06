import type { AssistantAction } from "./1_core";

export type NoraDirectUserCommandKind = "open_whatsapp";

export type NoraDirectUserCommandDecision = {
  detected: boolean;
  kind: NoraDirectUserCommandKind | null;
  answer: string;
  action: AssistantAction;
  recipientName: string | null;
  phone: string | null;
  needsContactLookup: boolean;
  sourceUserMessage: string | null;
  reason: string;
  promptBlock: string;
};

function normalizeDirectCommandText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, " ")
    .replace(/[^\w\s+]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanRecipientName(value: unknown) {
  const name = String(value || "")
    .replace(
      /\b(su|con|per|a|al|alla|un|una|messaggio|whatsapp|wa|cliente|contatto)\b/gi,
      " ",
    )
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!name || name.length > 80) return null;
  return name
    .split(/\s+/)
    .map((part) =>
      part.length <= 2 ? part : part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join(" ");
}

function extractPhoneFromText(value: string) {
  const match = value.match(/(?:\+?\d[\d\s().-]{6,}\d)/);
  if (!match) return null;

  const phone = match[0].replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 7 ? phone : null;
}

function extractWhatsAppRecipient(message: string) {
  const cleaned = message
    .replace(/(?:\+?\d[\d\s().-]{6,}\d)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const normalized = normalizeDirectCommandText(cleaned);

  const match =
    normalized.match(/\b(?:per|a|al|alla|con)\s+([\w\s'-]{2,80})$/) ||
    normalized.match(/\bwhatsapp\s+([\w\s'-]{2,80})$/);

  return cleanRecipientName(match?.[1] || "");
}

function buildWhatsAppUrl(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${encodeURIComponent(digits)}`;
}

function isExplicitWhatsAppCommand(message: string) {
  const text = normalizeDirectCommandText(message);
  if (!text.includes("whatsapp") && !/\bwa\b/.test(text)) return false;

  return /\b(apri|aprimi|prepara|scrivi|manda|invia|messaggio|contatta)\b/.test(
    text,
  );
}

function isRepairingMisreadSetup(message: string) {
  const text = normalizeDirectCommandText(message);
  return (
    /\b(non|no)\b/.test(text) &&
    /\b(configurando|impostazioni|settings|anagrafica|locale)\b/.test(text)
  );
}

function isAddressBookLookupFollowUp(message: string) {
  const text = normalizeDirectCommandText(message);
  return (
    /\b(prendilo|prendila|cercalo|cercala|trovalo|trovala|cerca|rubrica|contatto|contatti)\b/.test(
      text,
    ) &&
    /\b(rubrica|contatto|contatti|clienti|cliente)\b/.test(text)
  );
}

function buildPromptBlock(args: {
  message: string;
  recipientName: string | null;
  phone: string | null;
  reason: string;
}) {
  return [
    "NORA_DIRECT_USER_COMMAND",
    `- Comando riconosciuto: WhatsApp`,
    args.recipientName ? `- Contatto indicato: ${args.recipientName}` : "",
    args.phone ? "- Numero presente: si" : "- Numero presente: no",
    `- Motivo: ${args.reason}`,
    "- Regola: tratta la frase come richiesta d'azione del ristoratore, non come setup, guida, procedura o ricerca.",
    "- Se manca il numero, chiedi solo il numero o il contatto corretto. Non proporre menu di formati.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildNoraDirectUserCommandDecision(args: {
  userMessage: string;
  previousUserMessage?: string | null;
}): NoraDirectUserCommandDecision {
  const directWhatsApp = isExplicitWhatsAppCommand(args.userMessage);
  const repairFromPreviousWhatsApp =
    !directWhatsApp &&
    isRepairingMisreadSetup(args.userMessage) &&
    !!args.previousUserMessage &&
    isExplicitWhatsAppCommand(args.previousUserMessage);
  const addressBookFollowUp =
    !directWhatsApp &&
    isAddressBookLookupFollowUp(args.userMessage) &&
    !!args.previousUserMessage &&
    isExplicitWhatsAppCommand(args.previousUserMessage);
  const phoneFollowUp =
    !directWhatsApp &&
    !!args.previousUserMessage &&
    isExplicitWhatsAppCommand(args.previousUserMessage) &&
    !!extractPhoneFromText(args.userMessage);

  if (
    !directWhatsApp &&
    !repairFromPreviousWhatsApp &&
    !addressBookFollowUp &&
    !phoneFollowUp
  ) {
    return {
      detected: false,
      kind: null,
      answer: "",
      action: { type: "none" },
      recipientName: null,
      phone: null,
      needsContactLookup: false,
      sourceUserMessage: null,
      reason: "no_direct_command",
      promptBlock: "",
    };
  }

  const previousCommandMessage = String(args.previousUserMessage || "");
  const sourceMessage = directWhatsApp
    ? args.userMessage
    : phoneFollowUp
      ? `${previousCommandMessage} ${args.userMessage}`
      : previousCommandMessage;
  const phone = phoneFollowUp
    ? extractPhoneFromText(args.userMessage)
    : extractPhoneFromText(sourceMessage);
  const recipientName = extractWhatsAppRecipient(
    directWhatsApp ? sourceMessage : previousCommandMessage,
  );
  const url = phone ? buildWhatsAppUrl(phone) : null;
  const label = recipientName || "quel contatto";

  if (url) {
    return {
      detected: true,
      kind: "open_whatsapp",
      answer: `Certo, ti apro WhatsApp per ${label}.`,
      action: { type: "open_whatsapp", url, target: "_blank" },
      recipientName,
      phone,
      needsContactLookup: false,
      sourceUserMessage: sourceMessage,
      reason: directWhatsApp
        ? "explicit_whatsapp_command_with_phone"
        : phoneFollowUp
          ? "active_whatsapp_intention_phone_supplied"
          : "repair_previous_whatsapp_command_with_phone",
      promptBlock: buildPromptBlock({
        message: sourceMessage,
        recipientName,
        phone,
        reason: "numero presente",
      }),
    };
  }

  if (addressBookFollowUp) {
    return {
      detected: true,
      kind: "open_whatsapp",
      answer: "",
      action: { type: "none" },
      recipientName,
      phone: null,
      needsContactLookup: true,
      sourceUserMessage: sourceMessage,
      reason: "address_book_lookup_requested",
      promptBlock: buildPromptBlock({
        message: sourceMessage,
        recipientName,
        phone: null,
        reason: "cercare in rubrica",
      }),
    };
  }

  return {
    detected: true,
    kind: "open_whatsapp",
    answer: directWhatsApp
      ? `Certo. Per aprire WhatsApp per ${label} mi serve solo il numero, oppure scegli il contatto se è già in rubrica.`
      : `Hai ragione: non stavi configurando il locale. Vuoi aprire WhatsApp per ${label}. Mi serve solo il numero di ${label}, oppure scegli il contatto se è già in rubrica.`,
    action: { type: "none" },
    recipientName,
    phone: null,
    needsContactLookup: false,
    sourceUserMessage: sourceMessage,
    reason: directWhatsApp
      ? "explicit_whatsapp_command_missing_phone"
      : "repair_previous_whatsapp_command_missing_phone",
    promptBlock: buildPromptBlock({
      message: sourceMessage,
      recipientName,
      phone: null,
      reason: "numero mancante",
    }),
  };
}
