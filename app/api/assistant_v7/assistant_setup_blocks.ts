export type SetupAreasTablesDraft = {
  areaNames?: string[];
  numberingMode?: "existing" | "from_scratch";
};

export type SetupBookingRulesDraft = {
  lunchHours?: string;
  dinnerHours?: string;
  slotMinutes?: number;
  durationMinutes?: number;
  maxPartySize?: number;
  closureNotes?: string;
};

export type SetupTeamAccessDraft = {
  roles?: string[];
  inviteChannels?: string[];
  scopeNotes?: string;
};

function hasText(value: unknown) {
  return !!String(value || "").trim();
}

function uniqueStrings(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}

export function isSetupShortAdvanceFollowUp(text: string) {
  return /\b(ok|va bene|perfetto|continua|vai avanti|vai|passiamo|proseguiamo|partiamo|iniziamo|adesso|poi|dopo)\b/i.test(
    text,
  );
}

export function isSetupShortCorrectionFollowUp(text: string) {
  return /\b(quello no|non quello|lascia stare|tieni questo|teniamo questo|questo va bene|quello va bene|solo questo|usa questo)\b/i.test(
    text,
  );
}

export function safeSetupAreasTablesDraft(input?: Record<string, unknown> | null): SetupAreasTablesDraft {
  const raw =
    input?.setupAreasTablesDraft &&
    typeof input.setupAreasTablesDraft === "object" &&
    !Array.isArray(input.setupAreasTablesDraft)
      ? (input.setupAreasTablesDraft as Record<string, unknown>)
      : {};

  return {
    areaNames: Array.isArray(raw.areaNames)
      ? raw.areaNames.map((x) => String(x || "").trim()).filter(Boolean)
      : undefined,
    numberingMode:
      raw.numberingMode === "existing" || raw.numberingMode === "from_scratch"
        ? raw.numberingMode
        : undefined,
  };
}

export function extractSetupAreasTablesDraft(
  text: string,
  existing?: SetupAreasTablesDraft | null,
): SetupAreasTablesDraft {
  const draft: SetupAreasTablesDraft = {
    areaNames: existing?.areaNames ? [...existing.areaNames] : undefined,
    numberingMode: existing?.numberingMode,
  };
  const normalized = text.toLowerCase().trim();

  if (/\b(annulla|azzera|resetta)\b/.test(normalized)) {
    return {};
  }

  if (/\b(senza numerazione|togli numerazione|lascia stare la numerazione)\b/.test(normalized)) {
    delete draft.numberingMode;
  } else if (/\b(da zero|nuova numerazione|impostiamo da zero)\b/.test(normalized)) {
    draft.numberingMode = "from_scratch";
  } else if (/\b(gia numerati|già numerati|numerati|esiste gia|esiste già)\b/.test(normalized)) {
    draft.numberingMode = "existing";
  }

  if (/\b(solo aree|tieni solo le aree)\b/.test(normalized)) {
    delete draft.numberingMode;
  }

  if (/\b(solo numerazione|tieni solo la numerazione)\b/.test(normalized)) {
    delete draft.areaNames;
  }

  if (/\b(senza aree|togli aree|lascia stare le aree)\b/.test(normalized)) {
    delete draft.areaNames;
  }

  const areaLine = text.match(/\b(?:aree?|sale?)\b\s*[:=-]?\s*([^.;\n]+)/i);
  const source = areaLine?.[1] || text;
  const areaNames = source
    .split(/[;,/]+/)
    .map((part) => part.trim())
    .filter((part) =>
      /\b(sala|saletta|veranda|dehors|terrazza|giardino|interna|esterna|priv[eé]|bar)\b/i.test(
        part,
      ),
    )
    .map((part) => part.replace(/^(aree?|sale?)\s*/i, "").trim())
    .filter(Boolean);
  if (areaNames.length) draft.areaNames = uniqueStrings(areaNames);

  return draft;
}

export function didSetupAreasTablesDraftProgress(args: {
  previous: SetupAreasTablesDraft;
  current: SetupAreasTablesDraft;
}) {
  return JSON.stringify(args.previous) !== JSON.stringify(args.current);
}

export function hasAnySetupAreasTablesDraft(draft?: SetupAreasTablesDraft | null) {
  return !!((draft?.areaNames || []).length || draft?.numberingMode);
}

export function hasCompleteSetupAreasTablesDraft(draft: SetupAreasTablesDraft) {
  return !!((draft.areaNames || []).length && draft.numberingMode);
}

function readSetupServiceWindow(text: string, service: "lunch" | "dinner") {
  const lowered = text.toLowerCase();
  const serviceLabel = service === "lunch" ? "(?:pranzo)" : "(?:cena|sera|serale)";
  const explicit = lowered.match(
    new RegExp(`${serviceLabel}\\s*(\\d{1,2}(?::\\d{2})?\\s*[-a]\\s*\\d{1,2}(?::\\d{2})?)`, "i"),
  );
  return explicit?.[1] ? explicit[1].replace(/\s+/g, " ").trim() : "";
}

export function safeSetupBookingRulesDraft(
  input?: Record<string, unknown> | null,
): SetupBookingRulesDraft {
  const raw =
    input?.setupBookingRulesDraft &&
    typeof input.setupBookingRulesDraft === "object" &&
    !Array.isArray(input.setupBookingRulesDraft)
      ? (input.setupBookingRulesDraft as Record<string, unknown>)
      : {};

  const asNumber = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value) ? value : undefined;

  return {
    lunchHours: String(raw.lunchHours || "").trim() || undefined,
    dinnerHours: String(raw.dinnerHours || "").trim() || undefined,
    slotMinutes: asNumber(raw.slotMinutes),
    durationMinutes: asNumber(raw.durationMinutes),
    maxPartySize: asNumber(raw.maxPartySize),
    closureNotes: String(raw.closureNotes || "").trim() || undefined,
  };
}

export function extractSetupBookingRulesDraft(
  text: string,
  existing?: SetupBookingRulesDraft | null,
): SetupBookingRulesDraft {
  const draft: SetupBookingRulesDraft = { ...(existing || {}) };
  const normalized = text.toLowerCase().trim();

  if (/\b(annulla|azzera|resetta)\b/.test(normalized)) {
    return {};
  }

  if (/\b(solo pranzo|tieni solo pranzo)\b/.test(normalized)) {
    delete draft.dinnerHours;
  }
  if (/\b(solo cena|tieni solo cena)\b/.test(normalized)) {
    delete draft.lunchHours;
  }
  if (/\b(senza slot|togli slot|lascia stare gli slot)\b/.test(normalized)) {
    delete draft.slotMinutes;
  }
  if (/\b(senza durata|togli durata|lascia stare la durata)\b/.test(normalized)) {
    delete draft.durationMinutes;
  }
  if (/\b(senza max|togli max|lascia stare il max)\b/.test(normalized)) {
    delete draft.maxPartySize;
  }
  if (/\b(senza chiusure|togli chiusure|lascia stare le chiusure)\b/.test(normalized)) {
    delete draft.closureNotes;
  }

  const lunchHours = readSetupServiceWindow(text, "lunch");
  if (lunchHours) draft.lunchHours = lunchHours;
  const dinnerHours = readSetupServiceWindow(text, "dinner");
  if (dinnerHours) draft.dinnerHours = dinnerHours;

  const slotMatch = normalized.match(/(?:ogni|slot)\s*(\d{1,3})\s*min/);
  if (slotMatch?.[1]) draft.slotMinutes = Number(slotMatch[1]);

  const durationMatch = normalized.match(/durata(?: standard)?\s*(\d{1,3})\s*(ore|min)/);
  if (durationMatch?.[1]) {
    const raw = Number(durationMatch[1]);
    draft.durationMinutes = durationMatch[2] === "ore" ? raw * 60 : raw;
  }

  const maxPartyMatch = normalized.match(/max\s*(\d{1,2})\s*(?:persone|coperti|per tavolo)?/);
  if (maxPartyMatch?.[1]) draft.maxPartySize = Number(maxPartyMatch[1]);

  const closureMatch = text.match(
    /\b(?:chius[oi]|chiusure|giorni di chiusura|blocchi?)\b\s*[:=-]?\s*([^.;\n]+)/i,
  );
  if (closureMatch?.[1]) draft.closureNotes = closureMatch[1].trim();

  return draft;
}

export function didSetupBookingRulesDraftProgress(args: {
  previous: SetupBookingRulesDraft;
  current: SetupBookingRulesDraft;
}) {
  return JSON.stringify(args.previous) !== JSON.stringify(args.current);
}

export function hasAnySetupBookingRulesDraft(draft?: SetupBookingRulesDraft | null) {
  return !!(
    hasText(draft?.lunchHours) ||
    hasText(draft?.dinnerHours) ||
    draft?.slotMinutes ||
    draft?.durationMinutes ||
    draft?.maxPartySize ||
    hasText(draft?.closureNotes)
  );
}

export function hasCompleteSetupBookingRulesDraft(draft: SetupBookingRulesDraft) {
  return !!((draft.lunchHours || draft.dinnerHours) && draft.slotMinutes);
}

export function safeSetupTeamAccessDraft(input?: Record<string, unknown> | null): SetupTeamAccessDraft {
  const raw =
    input?.setupTeamAccessDraft &&
    typeof input.setupTeamAccessDraft === "object" &&
    !Array.isArray(input.setupTeamAccessDraft)
      ? (input.setupTeamAccessDraft as Record<string, unknown>)
      : {};

  return {
    roles: Array.isArray(raw.roles)
      ? raw.roles.map((x) => String(x || "").trim()).filter(Boolean)
      : undefined,
    inviteChannels: Array.isArray(raw.inviteChannels)
      ? raw.inviteChannels.map((x) => String(x || "").trim()).filter(Boolean)
      : undefined,
    scopeNotes: String(raw.scopeNotes || "").trim() || undefined,
  };
}

export function extractSetupTeamAccessDraft(
  text: string,
  existing?: SetupTeamAccessDraft | null,
): SetupTeamAccessDraft {
  const draft: SetupTeamAccessDraft = {
    roles: existing?.roles ? [...existing.roles] : undefined,
    inviteChannels: existing?.inviteChannels ? [...existing.inviteChannels] : undefined,
    scopeNotes: existing?.scopeNotes,
  };
  const normalized = text.toLowerCase().trim();

  if (/\b(annulla|azzera|resetta)\b/.test(normalized)) {
    return {};
  }

  if (/\b(senza ruoli|togli ruoli|lascia stare i ruoli)\b/.test(normalized)) {
    delete draft.roles;
  }
  if (/\b(senza inviti|togli inviti|lascia stare gli inviti)\b/.test(normalized)) {
    delete draft.inviteChannels;
  }
  if (/\b(senza permessi|togli permessi|lascia stare i permessi)\b/.test(normalized)) {
    delete draft.scopeNotes;
  }
  if (/\b(solo ruoli|tieni solo i ruoli)\b/.test(normalized)) {
    delete draft.inviteChannels;
    delete draft.scopeNotes;
  }
  if (/\b(solo inviti|tieni solo gli inviti)\b/.test(normalized)) {
    delete draft.roles;
    delete draft.scopeNotes;
  }

  const roles = Array.from(
    new Set(
      (text.match(
        /\b(titolare|manager|responsabile|sala|amministrazione|cassa|marketing|direzione)\b/gi,
      ) || []).map((x) => x.toLowerCase()),
    ),
  );
  if (roles.length) draft.roles = roles;

  const channels = Array.from(
    new Set(
      (text.match(/\b(mail|email|telefono|whatsapp)\b/gi) || []).map((x) =>
        x.toLowerCase() === "mail" ? "email" : x.toLowerCase(),
      ),
    ),
  );
  if (channels.length) draft.inviteChannels = channels;

  const scopeMatch = text.match(/\b(?:vede|vedono|accesso|permessi?)\b\s*[:=-]?\s*([^.;\n]+)/i);
  if (scopeMatch?.[1]) draft.scopeNotes = scopeMatch[1].trim();

  return draft;
}

export function didSetupTeamAccessDraftProgress(args: {
  previous: SetupTeamAccessDraft;
  current: SetupTeamAccessDraft;
}) {
  return JSON.stringify(args.previous) !== JSON.stringify(args.current);
}

export function hasAnySetupTeamAccessDraft(draft?: SetupTeamAccessDraft | null) {
  return !!(
    (draft?.roles || []).length ||
    (draft?.inviteChannels || []).length ||
    hasText(draft?.scopeNotes)
  );
}

export function hasCompleteSetupTeamAccessDraft(draft: SetupTeamAccessDraft) {
  return !!((draft.roles || []).length && (draft.inviteChannels || []).length);
}
