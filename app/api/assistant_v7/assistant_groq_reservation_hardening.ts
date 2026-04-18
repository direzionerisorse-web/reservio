import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { ModelPlannedReply } from "./assistant_model_output";

export type AreaFromDB = {
  id: string;
  name: string;
  max_tables: number | null;
};

type ReservationCriticalField =
  | "name"
  | "phone"
  | "date"
  | "time"
  | "pax"
  | "area";

type ReservationEssentialField =
  | "name"
  | "phone"
  | "date"
  | "time"
  | "pax";

type ReservationFieldState = "ok" | "missing" | "ambiguous" | "invalid";

type AreaNormalizationConfidence = "high" | "medium" | "low" | "none";

type AreaNormalizationResult = {
  raw: string | null;
  canonical: string | null;
  areaId: string | null;
  confidence: AreaNormalizationConfidence;
  state: ReservationFieldState;
  reason: string;
  availableAreas: string[];
  matchedCandidates: string[];
};

type ReservationDraftHardeningResult = {
  normalizedPatch: Record<string, any>;
  fieldStates: Record<ReservationCriticalField, ReservationFieldState>;
  missingFields: ReservationEssentialField[];
  ambiguousFields: ReservationEssentialField[];
  invalidFields: ReservationEssentialField[];
  canPatchFlow: boolean;
  readyForConfirmation: boolean;
  area: AreaNormalizationResult;
};

function getLocalISODate(d: Date = new Date()): string {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

function normalizeLookupText(input: unknown): string {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactLookupText(input: unknown): string {
  return normalizeLookupText(input).replace(/\s+/g, "");
}

function plusLocalDays(base: Date, days: number) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function normalizeReservationName(input: unknown): string | null {
  const value = String(input || "").replace(/\s+/g, " ").trim();
  if (!value) return null;
  if (value.length < 2) return null;
  return value.slice(0, 120);
}

function normalizeReservationPhone(input: unknown): string | null {
  const raw = String(input || "").trim();
  if (!raw) return null;

  const cleaned = raw.replace(/[^\d+]/g, "");
  const plusPrefixed = cleaned.startsWith("+");
  const digits = cleaned.replace(/[^\d]/g, "");

  if (digits.length < 6 || digits.length > 15) return null;

  return plusPrefixed ? `+${digits}` : digits;
}

function normalizeReservationDate(input: unknown): string | null {
  const raw = String(input || "").trim().toLowerCase();
  if (!raw) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  const slashMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (slashMatch) {
    const dd = Number(slashMatch[1]);
    const mm = Number(slashMatch[2]);
    let yy = Number(slashMatch[3]);

    if (yy < 100) yy += 2000;

    if (
      dd >= 1 &&
      dd <= 31 &&
      mm >= 1 &&
      mm <= 12 &&
      yy >= 2024 &&
      yy <= 2100
    ) {
      return `${yy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }

  const today = new Date();
  const todayIso = getLocalISODate(today);

  if (raw === "oggi") return todayIso;
  if (raw === "domani") return getLocalISODate(plusLocalDays(today, 1));
  if (raw === "dopodomani") return getLocalISODate(plusLocalDays(today, 2));

  return null;
}

function normalizeReservationTime(input: unknown): string | null {
  const raw = String(input || "").trim().toLowerCase();
  if (!raw) return null;

  const hhmm = raw.match(/^(\d{1,2})[:.](\d{2})$/);
  if (hhmm) {
    const hh = Number(hhmm[1]);
    const mm = Number(hhmm[2]);
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
    }
    return null;
  }

  if (/^\d{1,2}$/.test(raw)) {
    const hh = Number(raw);
    if (hh >= 0 && hh <= 23) {
      return `${String(hh).padStart(2, "0")}:00`;
    }
  }

  return null;
}

function normalizeReservationPax(input: unknown): number | null {
  if (typeof input === "number" && Number.isFinite(input)) {
    const n = Math.round(input);
    return n > 0 && n <= 100 ? n : null;
  }

  const raw = String(input || "").trim();
  if (!raw) return null;

  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    return n > 0 && n <= 100 ? n : null;
  }

  if (/^\d+(\s*\+\s*\d+)+$/.test(raw)) {
    const total = raw
      .split("+")
      .map((x) => Number(String(x).trim()))
      .filter((x) => Number.isFinite(x))
      .reduce((sum, x) => sum + x, 0);

    return total > 0 && total <= 100 ? total : null;
  }

  return null;
}

function looksLikeUuid(value: unknown) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || "").trim(),
  );
}

function isCustomerFacingAreaName(name: unknown) {
  const v = String(name || "").trim().toLowerCase();

  if (!v) return false;

  const blocked = [
    "cucina",
    "direzione",
    "office",
    "magazzino",
    "backoffice",
    "back office",
    "ufficio",
    "staff",
    "spogliatoio",
    "lavaggio",
    "dispensa",
  ];

  return !blocked.some((x) => v.includes(x));
}

export function getCustomerFacingAreaNames(areas: AreaFromDB[]) {
  return areas
    .map((a) => String(a.name || "").trim())
    .filter(Boolean)
    .filter((name) => isCustomerFacingAreaName(name));
}

function buildTenantAreaAliasEntries(areas: AreaFromDB[]) {
  const byAlias = new Map<
    string,
    Array<{
      id: string;
      name: string;
      confidence: AreaNormalizationConfidence;
    }>
  >();

  const addAlias = (
    alias: string,
    area: AreaFromDB,
    confidence: AreaNormalizationConfidence,
  ) => {
    const key = compactLookupText(alias);
    if (!key) return;

    const bucket = byAlias.get(key) || [];
    bucket.push({ id: area.id, name: area.name, confidence });
    byAlias.set(key, bucket);
  };

  for (const area of areas) {
    const name = String(area.name || "").trim();
    if (!name) continue;

    const normalized = normalizeLookupText(name);
    const compact = compactLookupText(name);
    const tokens = normalized.split(" ").filter(Boolean);

    addAlias(name, area, "high");
    addAlias(normalized, area, "high");
    addAlias(compact, area, "high");

    for (const token of tokens) {
      if (token.length >= 3) {
        addAlias(token, area, token.length >= 5 ? "medium" : "low");
      }
    }

    for (let i = 0; i < tokens.length - 1; i += 1) {
      const pair = `${tokens[i]} ${tokens[i + 1]}`.trim();
      if (pair) {
        addAlias(pair, area, "medium");
      }
    }
  }

  return byAlias;
}

function normalizeReservationAreaTenantAware(
  rawArea: unknown,
  areas: AreaFromDB[],
): AreaNormalizationResult {
  const raw = String(rawArea || "").trim();
  const availableAreas = getCustomerFacingAreaNames(areas);

  if (!raw) {
    return {
      raw: null,
      canonical: null,
      areaId: null,
      confidence: "none",
      state: "missing",
      reason: "area_missing",
      availableAreas,
      matchedCandidates: [],
    };
  }

  if (looksLikeUuid(raw)) {
    const direct = areas.find((a) => a.id === raw);
    if (direct && isCustomerFacingAreaName(direct.name)) {
      return {
        raw: direct.name,
        canonical: direct.name,
        areaId: direct.id,
        confidence: "high",
        state: "ok",
        reason: "area_id_match",
        availableAreas,
        matchedCandidates: [direct.name],
      };
    }

    return {
      raw: null,
      canonical: null,
      areaId: null,
      confidence: "none",
      state: "invalid",
      reason: "internal_area_id_not_display_safe",
      availableAreas,
      matchedCandidates: [],
    };
  }

  if (!areas.length) {
    return {
      raw,
      canonical: null,
      areaId: null,
      confidence: "none",
      state: "invalid",
      reason: "no_tenant_areas_configured",
      availableAreas,
      matchedCandidates: [],
    };
  }

  const customerFacingAreas = areas.filter((a) => isCustomerFacingAreaName(a.name));
  const aliasMap = buildTenantAreaAliasEntries(customerFacingAreas);
  const compactRaw = compactLookupText(raw);
  const exact = aliasMap.get(compactRaw) || [];

  const exactUniqueNames = Array.from(new Set(exact.map((x) => x.name)));

  if (exactUniqueNames.length === 1) {
    const winner = exact[0];
    const bestConfidence = exact.some((x) => x.confidence === "high")
      ? "high"
      : "medium";

    return {
      raw,
      canonical: winner.name,
      areaId: winner.id,
      confidence: bestConfidence,
      state: bestConfidence === "high" ? "ok" : "ambiguous",
      reason: bestConfidence === "high" ? "exact_alias_match" : "weak_alias_match",
      availableAreas,
      matchedCandidates: exactUniqueNames,
    };
  }

  if (exactUniqueNames.length > 1) {
    return {
      raw,
      canonical: null,
      areaId: null,
      confidence: "low",
      state: "ambiguous",
      reason: "multiple_alias_matches",
      availableAreas,
      matchedCandidates: exactUniqueNames,
    };
  }

  const containsMatches = customerFacingAreas.filter((area) => {
    const areaCompact = compactLookupText(area.name);
    return (
      compactRaw.length >= 4 &&
      (areaCompact.includes(compactRaw) || compactRaw.includes(areaCompact))
    );
  });

  const containsUniqueNames = Array.from(
    new Set(containsMatches.map((x) => x.name)),
  );

  if (containsUniqueNames.length === 1) {
    const winner = containsMatches[0];
    return {
      raw,
      canonical: winner.name,
      areaId: winner.id,
      confidence: "medium",
      state: "ambiguous",
      reason: "contains_match_only",
      availableAreas,
      matchedCandidates: containsUniqueNames,
    };
  }

  if (containsUniqueNames.length > 1) {
    return {
      raw,
      canonical: null,
      areaId: null,
      confidence: "low",
      state: "ambiguous",
      reason: "multiple_contains_matches",
      availableAreas,
      matchedCandidates: containsUniqueNames,
    };
  }

  return {
    raw,
    canonical: null,
    areaId: null,
    confidence: "none",
    state: "invalid",
    reason: "area_not_found_in_tenant_config",
    availableAreas,
    matchedCandidates: [],
  };
}

export function hardenReservationDraftPatch(args: {
  draft: Record<string, any>;
  areas: AreaFromDB[];
}): ReservationDraftHardeningResult {
  const draft = args.draft || {};
  const areas = args.areas || [];

  const normalizedName = normalizeReservationName(draft.name);
  const normalizedPhone = normalizeReservationPhone(draft.phone);
  const normalizedDate = normalizeReservationDate(draft.date);
  const normalizedTime = normalizeReservationTime(draft.time);
  const normalizedPax = normalizeReservationPax(
    draft.pax ?? draft.guests ?? draft.people,
  );
  const normalizedAdults = normalizeReservationPax(draft.adults);
  const normalizedChildren = normalizeReservationPax(draft.children);

  const area = normalizeReservationAreaTenantAware(draft.area, areas);

  const normalizedPatch: Record<string, any> = {
    ...draft,
  };

  if (normalizedName) normalizedPatch.name = normalizedName;
  else delete normalizedPatch.name;

  if (normalizedPhone) normalizedPatch.phone = normalizedPhone;
  else delete normalizedPatch.phone;

  if (normalizedDate) normalizedPatch.date = normalizedDate;
  else delete normalizedPatch.date;

  if (normalizedTime) normalizedPatch.time = normalizedTime;
  else delete normalizedPatch.time;

  if (typeof normalizedPax === "number") normalizedPatch.pax = normalizedPax;
  else delete normalizedPatch.pax;

  if (typeof normalizedAdults === "number") normalizedPatch.adults = normalizedAdults;
  else delete normalizedPatch.adults;

  if (typeof normalizedChildren === "number") {
    normalizedPatch.children = normalizedChildren;
  } else {
    delete normalizedPatch.children;
  }

  if (area.state === "ok" && area.areaId) {
    normalizedPatch.area = area.areaId;
  } else {
    delete normalizedPatch.area;
  }

  if (draft.notes != null) {
    const note = String(draft.notes).trim().slice(0, 1000);
    if (note) normalizedPatch.notes = note;
    else delete normalizedPatch.notes;
  }

  const fieldStates: Record<ReservationCriticalField, ReservationFieldState> = {
    name: normalizedName
      ? "ok"
      : String(draft.name || "").trim()
        ? "invalid"
        : "missing",
    phone: normalizedPhone
      ? "ok"
      : String(draft.phone || "").trim()
        ? "invalid"
        : "missing",
    date: normalizedDate
      ? "ok"
      : String(draft.date || "").trim()
        ? "invalid"
        : "missing",
    time: normalizedTime
      ? "ok"
      : String(draft.time || "").trim()
        ? "invalid"
        : "missing",
    pax:
      typeof normalizedPax === "number"
        ? "ok"
        : String(draft.pax ?? "").trim()
          ? "invalid"
          : "missing",
    area: area.state,
  };

  const essentialFields: ReservationEssentialField[] = [
    "name",
    "phone",
    "date",
    "time",
    "pax",
  ];

  const missingFields = essentialFields.filter(
    (field) => fieldStates[field] === "missing",
  );

  const ambiguousFields = essentialFields.filter(
    (field) => fieldStates[field] === "ambiguous",
  );

  const invalidFields = essentialFields.filter(
    (field) => fieldStates[field] === "invalid",
  );

  const canPatchFlow = true;

  const readyForConfirmation =
    missingFields.length === 0 &&
    ambiguousFields.length === 0 &&
    invalidFields.length === 0;

  return {
    normalizedPatch,
    fieldStates,
    missingFields,
    ambiguousFields,
    invalidFields,
    canPatchFlow,
    readyForConfirmation,
    area,
  };
}

function pickPrimaryReservationClarificationField(
  result: ReservationDraftHardeningResult,
): ReservationEssentialField | null {
  const priorityOrder: ReservationEssentialField[] = [
    "date",
    "time",
    "name",
    "phone",
    "pax",
  ];

  const blocking = new Set<ReservationEssentialField>([
    ...result.invalidFields,
    ...result.ambiguousFields,
    ...result.missingFields,
  ]);

  for (const field of priorityOrder) {
    if (blocking.has(field)) return field;
  }

  return null;
}

function buildReservationClarificationLead(
  field: ReservationEssentialField | null,
  state?: ReservationFieldState,
): string {
  if (!field) {
    return "Per registrarla bene mi serve ancora un dettaglio essenziale.";
  }

  if (state === "invalid" || state === "ambiguous") {
    switch (field) {
      case "date":
        return "La data non mi torna ancora in modo abbastanza affidabile.";
      case "time":
        return "L'orario non mi torna ancora in modo abbastanza affidabile.";
      case "name":
        return "Il nome cliente non mi torna ancora in modo abbastanza affidabile.";
      case "phone":
        return "Il telefono non mi torna ancora in modo abbastanza affidabile.";
      case "pax":
        return "Il numero pax non mi torna ancora in modo abbastanza affidabile.";
      default:
        return "C'è un dato essenziale da sistemare meglio.";
    }
  }

  switch (field) {
    case "date":
      return "Per proseguire mi serve solo il giorno.";
    case "time":
      return "Per proseguire mi serve solo l'orario.";
    case "name":
      return "Per proseguire mi serve solo il nome cliente.";
    case "phone":
      return "Per proseguire mi serve solo il telefono.";
    case "pax":
      return "Per proseguire mi serve solo il numero pax.";
    default:
      return "Per proseguire mi serve solo un ultimo dato essenziale.";
  }
}

function buildReservationSingleFieldQuestion(
  field: ReservationEssentialField | null,
  state?: ReservationFieldState,
): string {
  if (!field) {
    return "Dimmi solo il dato da completare o correggere e proseguo.";
  }

  const needsCorrection = state === "invalid" || state === "ambiguous";

  switch (field) {
    case "date":
      return "Dimmi solo per quale giorno la vuoi.";
    case "time":
      return "Dimmi solo l'orario.";
    case "name":
      return needsCorrection
        ? "Dimmi solo il nome cliente corretto."
        : "Dimmi solo il nome cliente.";
    case "phone":
      return needsCorrection
        ? "Dimmi solo il numero corretto."
        : "Dimmi solo il numero di telefono.";
    case "pax":
      return "Dimmi solo quante persone sono.";
    default:
      return "Dimmi solo il dato da completare o correggere e proseguo.";
  }
}

export function buildReservationHardeningAnswer(args: {
  result: ReservationDraftHardeningResult;
}): string {
  const { result } = args;
  const patch = result.normalizedPatch;

  const safePatchArea =
    typeof patch.area === "string" && !looksLikeUuid(patch.area) ? patch.area : null;

  const displayArea = result.area.canonical || safePatchArea || "—";

  const summaryLines = [
    `- Nome: ${patch.name || "—"}`,
    `- Telefono: ${patch.phone || "—"}`,
    `- Data: ${patch.date || "—"}`,
    `- Ora: ${patch.time || "—"}`,
    `- Pax: ${patch.pax ?? "—"}`,
    `- Area: ${displayArea}`,
  ];

  if (patch.notes) {
    summaryLines.push(`- Note: ${patch.notes}`);
  }

  if (!result.readyForConfirmation) {
    const primaryField = pickPrimaryReservationClarificationField(result);
    const primaryState = primaryField ? result.fieldStates[primaryField] : undefined;

    const lines: string[] = [
      buildReservationClarificationLead(primaryField, primaryState),
      "",
      "Quello che ho capito finora:",
      ...summaryLines,
    ];

    if (
      result.area.state !== "ok" &&
      result.area.raw &&
      !looksLikeUuid(result.area.raw) &&
      result.area.availableAreas.length
    ) {
      lines.push("");
      lines.push(`Area non confermata: "${result.area.raw}". Per ora non la uso come certa.`);
      lines.push(`Aree disponibili: ${result.area.availableAreas.join(", ")}.`);
    }

    lines.push("");
    lines.push(buildReservationSingleFieldQuestion(primaryField, primaryState));

    return lines.join("\n");
  }

  return [
    "Ho preparato una bozza prenotazione coerente.",
    "",
    "Riepilogo operativo:",
    ...summaryLines,
    "",
    "Nota importante: da questo passaggio ho costruito una bozza affidabile, ma non la tratto come prenotazione registrata finché non entra nel salvataggio reale del flusso.",
  ].join("\n");
}

function isPlainObject(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function stripUndefinedDeep<T extends Record<string, any>>(
  obj: T | null | undefined,
) {
  const out: Record<string, any> = {};

  for (const [key, value] of Object.entries(obj || {})) {
    if (value === undefined) continue;

    if (value && typeof value === "object" && !Array.isArray(value)) {
      const nested = stripUndefinedDeep(value as Record<string, any>);
      out[key] = nested;
      continue;
    }

    out[key] = value;
  }

  return out as T;
}

export function cleanReservationMergePatch<T extends Record<string, any>>(
  obj: T | null | undefined,
): Partial<T> {
  const out: Record<string, any> = {};

  for (const [key, rawValue] of Object.entries(obj || {})) {
    if (rawValue === undefined || rawValue === null) continue;

    if (typeof rawValue === "string") {
      const trimmed = rawValue.trim();
      if (!trimmed) continue;
      out[key] = trimmed;
      continue;
    }

    if (Array.isArray(rawValue)) {
      if (!rawValue.length) continue;
      out[key] = rawValue;
      continue;
    }

    if (isPlainObject(rawValue)) {
      const nested = cleanReservationMergePatch(rawValue);
      if (!Object.keys(nested).length) continue;
      out[key] = nested;
      continue;
    }

    out[key] = rawValue;
  }

  return out as Partial<T>;
}

function hasMeaningfulReservationValue(value: unknown): boolean {
  if (value === undefined || value === null) return false;

  if (typeof value === "string") {
    return value.trim().length > 0;
  }

  if (Array.isArray(value)) {
    return value.length > 0;
  }

  if (isPlainObject(value)) {
    return Object.keys(cleanReservationMergePatch(value)).length > 0;
  }

  return true;
}

export function mergeReservationDraftSafe(
  parts: Array<Record<string, any> | null | undefined>,
) {
  const merged: Record<string, any> = {};

  for (const part of parts) {
    const cleanedPart = cleanReservationMergePatch(
      stripUndefinedDeep((part || {}) as Record<string, any>),
    );

    for (const [key, value] of Object.entries(cleanedPart)) {
      if (!hasMeaningfulReservationValue(value)) continue;
      merged[key] = value;
    }
  }

  return merged;
}

export function hasMeaningfulReservationPatchObject(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;

  return (
    Object.keys(
      cleanReservationMergePatch(value as Record<string, any>),
    ).length > 0
  );
}

export function isReservationFlowCandidate(
  parsed: ParsedIntent,
  modelJson: ModelPlannedReply,
) {
  const parsedType = String(parsed?.type || "").trim().toLowerCase();
  const hasParsedDraft = hasMeaningfulReservationPatchObject(
    parsed?.reservationDraft,
  );
  const hasModelDraftPatch = hasMeaningfulReservationPatchObject(
    modelJson?.reservationDraftPatch,
  );
  const modelFlowType = String(modelJson?.flow?.type || "")
    .trim()
    .toLowerCase();

  if (parsedType === "help" || parsedType === "smalltalk") {
    return hasParsedDraft || hasModelDraftPatch;
  }

  if (
    parsedType === "create_reservation" ||
    parsedType === "modify_reservation"
  ) {
    return true;
  }

  if (hasParsedDraft || hasModelDraftPatch) {
    return true;
  }

  if (
    (modelFlowType === "create_reservation" ||
      modelFlowType === "modify_reservation") &&
    (hasParsedDraft || hasModelDraftPatch)
  ) {
    return true;
  }

  return false;
}
