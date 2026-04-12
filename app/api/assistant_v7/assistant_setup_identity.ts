export type SetupIdentityDraft = {
  displayName?: string;
  phone?: string;
  email?: string;
  address?: string;
};

export function normalizeSetupIdentityText(input: string) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function isSetupIdentityControlPhrase(text: string) {
  const normalized = normalizeSetupIdentityText(text);
  if (!normalized) return true;

  return [
    "ok",
    "vai",
    "ok vai",
    "va bene",
    "perfetto",
    "continua",
    "vai avanti",
    "proseguiamo",
    "passiamo",
    "partiamo",
    "partiamo dall inizio",
    "partiamo dall'inizio",
    "dall inizio",
    "dall'inizio",
    "anagrafica",
    "anagrafica locale",
    "blocco",
    "blocco aperto",
    "me li scrivi tu",
    "scrivi tu",
    "scrivili tu",
    "scrivimeli tu",
  ].includes(normalized);
}

export function isSetupIdentityResetRequest(text: string) {
  const normalized = normalizeSetupIdentityText(text);
  return (
    normalized.includes("annulla quello che hai capito") ||
    normalized.includes("annulla quello che hai segnato") ||
    normalized.includes("cancella quello che hai capito") ||
    normalized.includes("resetta quello che hai capito") ||
    normalized.includes("dimentica quello che hai capito")
  );
}

export function isSetupIdentityDraftingRequest(text: string) {
  const normalized = normalizeSetupIdentityText(text);
  return /\b(scrivi|scrivimi|scrivili|scrivimeli|metti|mettimi|mettili|mettili giu|mettimi giu|fammi una bozza|fammi la bozza)\b/.test(
    normalized,
  );
}

export function isSetupIdentityCorrectionRequest(text: string) {
  const normalized = normalizeSetupIdentityText(text);
  return (
    /\b(intendevo|correzione|correggo|non quello|non cosi|togli|senza|lascia stare|non mettere|non segnare|solo|cambia|cambiamo|sostituisci|usa questo|non usare questo)\b/.test(
      normalized,
    ) || isSetupIdentityResetRequest(text)
  );
}

export function safeSetupIdentityDraft(input?: Record<string, unknown> | null): SetupIdentityDraft {
  const raw =
    input?.setupIdentityDraft &&
    typeof input.setupIdentityDraft === "object" &&
    !Array.isArray(input.setupIdentityDraft)
      ? (input.setupIdentityDraft as Record<string, unknown>)
      : {};

  const text = (value: unknown) => String(value || "").trim();

  return {
    displayName: text(raw.displayName) || undefined,
    phone: text(raw.phone) || undefined,
    email: text(raw.email) || undefined,
    address: text(raw.address) || undefined,
  };
}

export function hasAnySetupIdentityDraft(draft: SetupIdentityDraft) {
  return !!(draft.displayName || draft.phone || draft.email || draft.address);
}

export function hasCompleteSetupIdentityDraft(draft: SetupIdentityDraft) {
  return !!(draft.displayName && (draft.phone || draft.email) && draft.address);
}

export function didSetupIdentityDraftProgress(args: {
  previous: SetupIdentityDraft;
  current: SetupIdentityDraft;
}) {
  return (
    String(args.previous.displayName || "").trim() !==
      String(args.current.displayName || "").trim() ||
    String(args.previous.phone || "").trim() !==
      String(args.current.phone || "").trim() ||
    String(args.previous.email || "").trim() !==
      String(args.current.email || "").trim() ||
    String(args.previous.address || "").trim() !==
      String(args.current.address || "").trim()
  );
}

function splitSetupIdentityClauses(text: string) {
  return String(text || "")
    .split(/(?:[,;\n]+|\s+(?:e|ma|poi)\s+(?=(?:tieni|lascia|togli|senza|non mettere|non segnare|cambia|cambiamo|sostituisci|usa|metti|nome|nome visibile|nome insegna|insegna|indirizzo|telefono|cellulare|tel|email|mail|contatti)\b))/i)
    .map((part) => part.trim())
    .filter(Boolean);
}

function stripSetupIdentityLeadingControl(text: string) {
  return String(text || "")
    .replace(
      /^(?:intendevo|correzione|correggo|metti|scrivi|scrivimi|nome locale|nome visibile|nome insegna|nome|insegna|indirizzo completo|indirizzo|telefono|cellulare|tel|email|mail|contatti operativi|contatti)\s*[:,-]?\s*/i,
      "",
    )
    .trim();
}

function looksLikeSetupDisplayNameCandidate(text: string) {
  const raw = String(text || "").trim();
  if (!raw) return false;
  if (isSetupIdentityControlPhrase(raw) || isSetupIdentityResetRequest(raw)) return false;
  if (!/[a-zàèéìòù]/i.test(raw)) return false;

  const normalized = normalizeSetupIdentityText(raw);
  if (
    /\b(ok|vai|continua|annulla|cancella|resetta|dimentica|hai capito|intendevo|scrivi|scrivimi|metti|togli|lascia stare|solo|nome|insegna|indirizzo|contatti|telefono|cellulare|tel|email|mail)\b/.test(
      normalized,
    )
  ) {
    return false;
  }

  const tokens = raw.split(/\s+/).filter(Boolean);
  return tokens.length >= 1 && tokens.length <= 6;
}

function applySetupIdentityExplicitCorrections(args: {
  text: string;
  draft: SetupIdentityDraft;
}) {
  const fieldResetVerb = "(togli|senza|lascia stare|non mettere|non segnare|cambia|cambiamo|sostituisci)";
  const clauses = splitSetupIdentityClauses(args.text);

  for (const clause of clauses) {
    const normalized = normalizeSetupIdentityText(clause);
    if (!normalized) continue;

    const clearAddress =
      new RegExp(`\\b${fieldResetVerb}\\b.*\\b(indirizzo)\\b`).test(normalized) ||
      /\bnon usare questo come indirizzo\b/.test(normalized) ||
      /\b(indirizzo)\b.*\b(no|niente)\b/.test(normalized);
    const clearName =
      new RegExp(`\\b${fieldResetVerb}\\b.*\\b(nome|insegna)\\b`).test(
        normalized,
      ) ||
      /\bnon usare questo come (nome|insegna)\b/.test(normalized) ||
      /\b(nome|insegna)\b.*\b(no|niente)\b/.test(normalized);
    const clearPhone =
      new RegExp(`\\b${fieldResetVerb}\\b.*\\b(telefono|cellulare|tel)\\b`).test(normalized) ||
      /\bnon usare questo come (telefono|cellulare|tel)\b/.test(normalized);
    const clearEmail =
      new RegExp(`\\b${fieldResetVerb}\\b.*\\b(email|mail)\\b`).test(normalized) ||
      /\bnon usare questo come (email|mail)\b/.test(normalized);
    const clearContacts =
      new RegExp(`\\b${fieldResetVerb}\\b.*\\b(contatti)\\b`).test(normalized);

    if (clearAddress) delete args.draft.address;
    if (clearName) delete args.draft.displayName;
    if (clearPhone || clearContacts) delete args.draft.phone;
    if (clearEmail || clearContacts) delete args.draft.email;

    if (/\bsolo (il )?(nome|nome visibile|nome insegna|insegna)\b/.test(normalized)) {
      delete args.draft.phone;
      delete args.draft.email;
      delete args.draft.address;
    }

    if (/\bsolo (l )?indirizzo\b/.test(normalized)) {
      delete args.draft.displayName;
      delete args.draft.phone;
      delete args.draft.email;
    }

    if (/\bsolo (i )?contatti\b/.test(normalized)) {
      delete args.draft.address;
    }
  }
}

function readTaggedSetupIdentityValue(text: string, labels: string[]) {
  for (const label of labels) {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = text.match(
      new RegExp(`(?:^|[,;\\n])\\s*(?:${escaped})\\s*[:=-]?\\s*([^,;\\n]+)`, "i"),
    );
    if (match?.[1]) {
      return match[1].trim();
    }
  }

  return "";
}

function readAssignedSetupIdentityValue(text: string, labels: string[]) {
  for (const label of labels) {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const forward = text.match(
      new RegExp(
        `(?:^|[,;\\n])\\s*(.+?)\\s+(?:e|è|=|:)\\s+(?:il|lo|la|l')?\\s*${escaped}\\b`,
        "i",
      ),
    );
    if (forward?.[1]) {
      return forward[1].trim().replace(/^["']|["']$/g, "");
    }

    const backward = text.match(
      new RegExp(
        `(?:^|[,;\\n])\\s*(?:usa questo come|usa come|metti come)\\s+(?:il|lo|la|l')?\\s*${escaped}\\b\\s*[:=-]?\\s*(.+)`,
        "i",
      ),
    );
    if (backward?.[1]) {
      return backward[1].trim().replace(/^["']|["']$/g, "");
    }
  }

  return "";
}

function applyExplicitSetupIdentityFields(args: {
  text: string;
  draft: SetupIdentityDraft;
}) {
  const clauses = splitSetupIdentityClauses(args.text);

  for (const clause of clauses) {
    const sourceText = String(clause || "").trim();
    if (!sourceText) continue;

    const explicitName =
      readTaggedSetupIdentityValue(sourceText, [
        "nome",
        "nome locale",
        "nome visibile",
        "nome insegna",
        "insegna",
      ]) ||
      readAssignedSetupIdentityValue(sourceText, [
        "nome",
        "nome locale",
        "nome visibile",
        "nome insegna",
        "insegna",
      ]);
    if (explicitName && looksLikeSetupDisplayNameCandidate(explicitName)) {
      args.draft.displayName = explicitName.replace(/\s+/g, " ").trim();
    }

    const explicitAddress =
      readTaggedSetupIdentityValue(sourceText, [
        "indirizzo",
        "indirizzo completo",
      ]) ||
      readAssignedSetupIdentityValue(sourceText, ["indirizzo", "indirizzo completo"]);
    if (explicitAddress) {
      args.draft.address = explicitAddress.replace(/[|]+/g, " ").replace(/\s+/g, " ").trim();
    }

    const explicitPhone =
      readTaggedSetupIdentityValue(sourceText, [
        "telefono",
        "cellulare",
        "tel",
      ]) ||
      readAssignedSetupIdentityValue(sourceText, ["telefono", "cellulare", "tel"]);
    const phoneFromExplicit = explicitPhone.match(/(?:\+?\d[\d\s-]{7,}\d)/);
    if (phoneFromExplicit?.[0]) {
      args.draft.phone = phoneFromExplicit[0].replace(/\s+/g, " ").trim();
    }

    const explicitEmail =
      readTaggedSetupIdentityValue(sourceText, ["email", "mail"]) ||
      readAssignedSetupIdentityValue(sourceText, ["email", "mail"]);
    const emailFromExplicit = explicitEmail.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i);
    if (emailFromExplicit?.[0]) {
      args.draft.email = emailFromExplicit[0].trim();
    }
  }
}

function isFieldTargetedSetupMessage(text: string) {
  const normalized = normalizeSetupIdentityText(text);
  return /\b(nome|insegna|indirizzo|telefono|cellulare|tel|email|mail|contatti)\b/.test(
    normalized,
  );
}

function shouldApplyLooseDisplayNameFallback(args: {
  text: string;
  strippedText: string;
  draft: SetupIdentityDraft;
}) {
  const raw = String(args.strippedText || "").trim();
  if (!raw) return false;
  if (isFieldTargetedSetupMessage(args.text)) return false;
  if (args.draft.displayName) return false;
  return true;
}

function shouldApplyLooseAddressFallback(args: {
  text: string;
  draft: SetupIdentityDraft;
}) {
  if (isFieldTargetedSetupMessage(args.text)) return false;
  return !args.draft.address;
}

function looksLikeNaturalSetupAddressFallback(args: {
  text: string;
  normalizedText: string;
  draft: SetupIdentityDraft;
  emailMatch?: string | null;
  phoneMatch?: string | null;
}) {
  const raw = String(args.text || "").trim();
  if (!raw) return false;
  if (isSetupIdentityControlPhrase(raw) || isSetupIdentityResetRequest(raw)) return false;
  if (args.emailMatch || args.phoneMatch) return false;
  if (!args.draft.displayName || (!args.draft.phone && !args.draft.email) || args.draft.address) {
    return false;
  }

  const tokens = raw.split(/\s+/).filter(Boolean);
  if (tokens.length < 2 || tokens.length > 8) return false;
  if (!/[a-zàèéìòù]/i.test(raw)) return false;
  if (/\b(nome|insegna|locale|contatt|telefono|cellulare|tel|email|mail|anagrafica|blocco|partiamo|continua|vai|ok|perfetto|annulla|cancella|resetta)\b/.test(args.normalizedText)) {
    return false;
  }

  return true;
}

export function extractSetupIdentityDraft(
  text: string,
  existing?: SetupIdentityDraft | null,
): SetupIdentityDraft {
  if (isSetupIdentityResetRequest(text)) {
    return {};
  }

  const draft: SetupIdentityDraft = {
    ...(existing || {}),
  };

  applySetupIdentityExplicitCorrections({ text, draft });
  applyExplicitSetupIdentityFields({ text, draft });

  const emailMatch = text.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i);
  if (emailMatch?.[0]) draft.email = emailMatch[0].trim();

  const phoneMatch = text.match(/(?:\+?\d[\d\s-]{7,}\d)/);
  if (phoneMatch?.[0]) {
    draft.phone = phoneMatch[0].replace(/\s+/g, " ").trim();
  }

  const addressMatch = text.match(
    /\b(via|viale|piazza|p.zza|corso|largo|vicolo|strada|lungomare)\b[^,;\n]*/i,
  );
  if (addressMatch?.[0]) draft.address = addressMatch[0].trim();

  const normalizedText = normalizeSetupIdentityText(text);
  const strippedText = stripSetupIdentityLeadingControl(text);
  const parts = strippedText
    .split(/[,;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const firstPart = parts[0] || "";
  const isSetupNavigationPhrase = isSetupIdentityControlPhrase(firstPart);
  if (
    shouldApplyLooseDisplayNameFallback({
      text,
      strippedText,
      draft,
    }) &&
    firstPart &&
    !isSetupNavigationPhrase &&
    !/\b(contatt|telefono|cellulare|tel|email|mail|indirizzo|via|viale|piazza|corso|largo|vicolo|strada)\b/i.test(
      firstPart,
    ) &&
    looksLikeSetupDisplayNameCandidate(firstPart)
  ) {
    draft.displayName = firstPart.replace(/\s+/g, " ").trim();
  }

  if (
    shouldApplyLooseAddressFallback({
      text,
      draft,
    }) &&
    looksLikeNaturalSetupAddressFallback({
      text,
      normalizedText,
      draft,
      emailMatch: emailMatch?.[0] || null,
      phoneMatch: phoneMatch?.[0] || null,
    })
  ) {
    draft.address = text.replace(/[|]+/g, " ").replace(/\s+/g, " ").trim();
  }

  return draft;
}
