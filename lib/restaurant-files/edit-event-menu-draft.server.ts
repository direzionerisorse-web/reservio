import type {
  ExtractedEventMenuDraft,
  ExtractedEventMenuSection,
} from "./extract-event-menu-draft.server";

export type EventMenuDraftEditAction =
  | "update_name"
  | "update_target"
  | "update_adult_price"
  | "update_child_price"
  | "update_sample_adults"
  | "update_sample_children"
  | "add_item"
  | "remove_item"
  | "add_note"
  | "set_beverages_included"
  | "set_beverages_excluded"
  | "set_cake_included"
  | "set_cake_excluded"
  | "set_deposit"
  | "set_validity"
  | "mark_field_completed"
  | "unknown";

export type EventMenuDraftEditChange = {
  action: EventMenuDraftEditAction;
  label: string;
  value?: string | number | boolean | null;
};

export type EventMenuDraftEditResult = {
  ok: boolean;
  draft: ExtractedEventMenuDraft;
  changes: EventMenuDraftEditChange[];
  answer: string;
  warnings: string[];
  needsClarification: boolean;
  clarificationQuestion?: string;
};

type EditIntent = {
  name?: string;
  target?: string;
  adultPrice?: number;
  childPrice?: number;
  sampleAdults?: number;
  sampleChildren?: number;
  addItems: string[];
  removeItems: string[];
  notes: string[];
  beveragesIncluded?: boolean;
  cakeIncluded?: boolean;
  deposit?: string;
  validity?: string;
};

const MAX_ITEMS = 120;
const MAX_SECTION_ITEMS = 60;
const MAX_NOTES_CHARS = 1_800;

const SECTION_HINTS: Array<{
  title: string;
  hints: string[];
}> = [
  {
    title: "Antipasti",
    hints: ["antipasto", "antipasti"],
  },
  {
    title: "Primi",
    hints: ["primo", "primi", "pasta", "risotto"],
  },
  {
    title: "Secondi",
    hints: ["secondo", "secondi", "carne", "pesce"],
  },
  {
    title: "Contorni",
    hints: ["contorno", "contorni", "verdure", "patate"],
  },
  {
    title: "Dessert",
    hints: ["dessert", "dolce", "dolci", "torta", "frutta"],
  },
  {
    title: "Bevande",
    hints: ["bevanda", "bevande", "acqua", "vino", "vini", "bibite", "birra"],
  },
  {
    title: "Condizioni",
    hints: ["acconto", "caparra", "saldo", "validità", "validita", "condizioni"],
  },
];

const TARGET_HINTS: Array<{
  target: string;
  hints: string[];
}> = [
  {
    target: "Eventi di famiglia",
    hints: ["battesimo", "comunione", "cresima", "famiglia", "cerimonia"],
  },
  {
    target: "Compleanni / feste private",
    hints: ["compleanno", "festa privata", "feste private"],
  },
  {
    target: "Cene aziendali / gruppi business",
    hints: ["azienda", "aziendale", "business", "meeting"],
  },
  {
    target: "Banchetti e cerimonie",
    hints: ["banchetto", "banchetti", "matrimonio", "ricevimento"],
  },
  {
    target: "Eventi speciali / clienti alto valore",
    hints: ["premium", "degustazione", "gourmet", "chef"],
  },
];

const ADD_ITEM_HINTS = [
  "aggiungi",
  "aggiungiamo",
  "metti",
  "inserisci",
  "inseriamo",
  "prevedi",
  "prevediamo",
];

const REMOVE_ITEM_HINTS = [
  "togli",
  "togliamo",
  "rimuovi",
  "rimuoviamo",
  "elimina",
  "eliminiamo",
  "leva",
  "leviamo",
];

function safeText(value: unknown, max = 500): string {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeForSearch(value: unknown): string {
  return safeText(value, 2_000)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}€%.,]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(value: unknown, hints: string[]): boolean {
  const normalized = normalizeForSearch(value);
  if (!normalized) return false;

  return hints.some((hint) => {
    const normalizedHint = normalizeForSearch(hint);
    return normalizedHint ? normalized.includes(normalizedHint) : false;
  });
}

function parseNumber(value: unknown): number | null {
  const raw = safeText(value, 120);
  const match = raw.match(/(\d{1,5}(?:[,.]\d{1,2})?)/);
  if (!match?.[1]) return null;

  const numberValue = Number(match[1].replace(",", "."));
  if (!Number.isFinite(numberValue) || numberValue < 0) return null;

  return Math.round(numberValue * 100) / 100;
}

function parseInteger(value: unknown): number | null {
  const parsed = parseNumber(value);
  if (parsed == null) return null;

  return Math.max(0, Math.round(parsed));
}

function uniqueStrings(values: string[], maxItems = MAX_ITEMS): string[] {
  const seen = new Set<string>();
  const output: string[] = [];

  for (const raw of values) {
    const value = safeText(raw, 240);
    const key = normalizeForSearch(value);

    if (!value || !key || seen.has(key)) continue;

    seen.add(key);
    output.push(value);

    if (output.length >= maxItems) break;
  }

  return output;
}

function cloneDraft(draft: ExtractedEventMenuDraft): ExtractedEventMenuDraft {
  return {
    ...draft,
    items: [...draft.items],
    sections: draft.sections.map((section) => ({
      title: section.title,
      items: [...section.items],
    })),
    missingFields: [...draft.missingFields],
    warnings: [...draft.warnings],
  };
}

function detectTargetFromText(text: string): string | null {
  for (const option of TARGET_HINTS) {
    if (hasAny(text, option.hints)) return option.target;
  }

  return null;
}

function extractQuotedValue(text: string): string | null {
  const match =
    text.match(/["“”']([^"“”']{2,120})["“”']/) ||
    text.match(/(?:chiamalo|chiamala|rinominalo|rinominala|nome|titolo)\s+(.{2,120})$/i);

  const value = safeText(match?.[1], 120);
  return value || null;
}

function extractName(message: string): string | null {
  const normalized = normalizeForSearch(message);

  if (
    !normalized.includes("nome") &&
    !normalized.includes("titolo") &&
    !normalized.includes("chiamalo") &&
    !normalized.includes("chiamala") &&
    !normalized.includes("rinominalo") &&
    !normalized.includes("rinominala")
  ) {
    return null;
  }

  const quoted = extractQuotedValue(message);
  if (quoted) return quoted;

  const match =
    message.match(/(?:nome|titolo)\s+(?:menu\s+)?(.{2,120})$/i) ||
    message.match(/(?:chiamalo|chiamala|rinominalo|rinominala)\s+(.{2,120})$/i);

  const name = safeText(match?.[1], 120)
    .replace(/^menu\s+/i, "Menu ")
    .trim();

  if (!name) return null;
  if (/^menu\b/i.test(name)) return name;

  return `Menu ${name}`;
}

function extractPrice(args: {
  message: string;
  kind: "adult" | "child";
}): number | null {
  const message = args.message;

  const adultPattern =
    /(?:adulto|adulti|prezzo adulto|prezzo adulti|quota adulto|quota adulti|persona adulta|pax adulti)\D{0,24}(\d{1,5}(?:[,.]\d{1,2})?)/i;

  const childPattern =
    /(?:bambino|bambini|bimbi|bimbo|prezzo bambino|prezzo bambini|quota bambino|quota bambini|pax bambini)\D{0,24}(\d{1,5}(?:[,.]\d{1,2})?)/i;

  const reverseAdultPattern =
    /(\d{1,5}(?:[,.]\d{1,2})?)\s*(?:€|euro|eur)?\s*(?:adulto|adulti|a persona|pax adulti)/i;

  const reverseChildPattern =
    /(\d{1,5}(?:[,.]\d{1,2})?)\s*(?:€|euro|eur)?\s*(?:bambino|bambini|bimbi|bimbo|pax bambini)/i;

  const match =
    args.kind === "adult"
      ? message.match(adultPattern) || message.match(reverseAdultPattern)
      : message.match(childPattern) || message.match(reverseChildPattern);

  if (!match?.[1]) return null;

  return parseNumber(match[1]);
}

function extractGuestCount(args: {
  message: string;
  kind: "adult" | "child";
}): number | null {
  const adultPattern =
    /(?:adulti|adulto)\D{0,16}(\d{1,4})|(\d{1,4})\s*(?:adulti|adulto)/i;
  const childPattern =
    /(?:bambini|bambino|bimbi|bimbo)\D{0,16}(\d{1,4})|(\d{1,4})\s*(?:bambini|bambino|bimbi|bimbo)/i;

  const match =
    args.kind === "adult"
      ? args.message.match(adultPattern)
      : args.message.match(childPattern);

  return parseInteger(match?.[1] ?? match?.[2]);
}

function cleanItemText(value: string): string {
  return safeText(value, 240)
    .replace(/^(aggiungi|aggiungiamo|metti|inserisci|inseriamo|prevedi|prevediamo)\s+/i, "")
    .replace(/^(togli|togliamo|rimuovi|rimuoviamo|elimina|eliminiamo|leva|leviamo)\s+/i, "")
    .replace(/^(anche|pure)\s+/i, "")
    .replace(/\s+(al|nel|nella|tra|fra)\s+(menu|menù|portate|bozza)$/i, "")
    .trim();
}

function splitItemCandidates(value: string): string[] {
  return value
    .split(/,|;|\s+\+\s+|\s+ e poi\s+|\s+ poi\s+/i)
    .map(cleanItemText)
    .filter((item) => item.length >= 3)
    .slice(0, 20);
}

function extractAddItems(message: string): string[] {
  const normalized = normalizeForSearch(message);
  if (!ADD_ITEM_HINTS.some((hint) => normalized.includes(normalizeForSearch(hint)))) {
    return [];
  }

  const match =
    message.match(/(?:aggiungi|aggiungiamo|metti|inserisci|inseriamo|prevedi|prevediamo)\s+(.+)$/i) ??
    null;

  const raw = safeText(match?.[1], 500);
  if (!raw) return [];

  const withoutPrices = raw
    .replace(/(?:prezzo adulto|prezzo adulti|adulto|adulti)\D{0,18}\d{1,5}(?:[,.]\d{1,2})?/gi, "")
    .replace(/(?:prezzo bambino|prezzo bambini|bambino|bambini|bimbi)\D{0,18}\d{1,5}(?:[,.]\d{1,2})?/gi, "")
    .trim();

  if (!withoutPrices) return [];

  return splitItemCandidates(withoutPrices).filter((item) => {
    const normalizedItem = normalizeForSearch(item);
    return ![
      "prezzo",
      "quota",
      "adulto",
      "adulti",
      "bambino",
      "bambini",
      "nome",
      "titolo",
      "validita",
      "acconto",
      "caparra",
    ].some((noise) => normalizedItem === noise || normalizedItem.startsWith(`${noise} `));
  });
}

function extractRemoveItems(message: string): string[] {
  const normalized = normalizeForSearch(message);
  if (
    !REMOVE_ITEM_HINTS.some((hint) =>
      normalized.includes(normalizeForSearch(hint)),
    )
  ) {
    return [];
  }

  const match =
    message.match(/(?:togli|togliamo|rimuovi|rimuoviamo|elimina|eliminiamo|leva|leviamo)\s+(.+)$/i) ??
    null;

  const raw = safeText(match?.[1], 500);
  if (!raw) return [];

  return splitItemCandidates(raw);
}

function extractDeposit(message: string): string | null {
  if (!hasAny(message, ["acconto", "caparra"])) return null;

  const match =
    message.match(/(?:acconto|caparra)\D{0,24}(\d{1,5}(?:[,.]\d{1,2})?\s*(?:€|euro|eur|%)?)/i) ||
    message.match(/(\d{1,5}(?:[,.]\d{1,2})?\s*(?:€|euro|eur|%)?)\D{0,24}(?:acconto|caparra)/i);

  const value = safeText(match?.[1], 80);
  if (!value) return "Acconto/caparra da definire con il cliente.";

  return `Acconto/caparra: ${value}.`;
}

function extractValidity(message: string): string | null {
  if (!hasAny(message, ["validità", "validita", "scadenza", "valido fino", "entro il"])) {
    return null;
  }

  const match =
    message.match(/(?:validità|validita|scadenza|valido fino|entro il)\s+(.{2,120})$/i) ||
    message.match(/(?:vale|valido)\s+(.{2,120})$/i);

  const value = safeText(match?.[1], 120);
  if (!value) return "Validità proposta da definire.";

  return `Validità proposta: ${value}.`;
}

function detectBeverages(message: string): boolean | undefined {
  if (!hasAny(message, ["bevande", "acqua", "vino", "bibite"])) return undefined;

  if (hasAny(message, ["escluse", "esclusa", "non incluse", "non incluso", "a parte"])) {
    return false;
  }

  if (hasAny(message, ["incluse", "inclusa", "compresa", "comprese", "compreso"])) {
    return true;
  }

  return undefined;
}

function detectCake(message: string): boolean | undefined {
  if (!hasAny(message, ["torta", "dessert", "dolce"])) return undefined;

  if (hasAny(message, ["esclusa", "escluso", "non inclusa", "non incluso", "a parte"])) {
    return false;
  }

  if (hasAny(message, ["inclusa", "incluso", "compresa", "compreso"])) {
    return true;
  }

  return undefined;
}

function inferSectionTitle(item: string): string {
  const normalized = normalizeForSearch(item);

  for (const section of SECTION_HINTS) {
    if (section.hints.some((hint) => normalized.includes(normalizeForSearch(hint)))) {
      return section.title;
    }
  }

  return "Portate";
}

function parseEditIntent(message: string): EditIntent {
  const target = detectTargetFromText(message);
  const adultPrice = extractPrice({ message, kind: "adult" });
  const childPrice = extractPrice({ message, kind: "child" });
  const sampleAdults = extractGuestCount({ message, kind: "adult" });
  const sampleChildren = extractGuestCount({ message, kind: "child" });

  const beveragesIncluded = detectBeverages(message);
  const cakeIncluded = detectCake(message);

  const notes: string[] = [];
  const deposit = extractDeposit(message);
  const validity = extractValidity(message);

  if (deposit) notes.push(deposit);
  if (validity) notes.push(validity);

  if (beveragesIncluded === true) {
    notes.push("Bevande incluse nella proposta.");
  } else if (beveragesIncluded === false) {
    notes.push("Bevande escluse dalla proposta.");
  }

  if (cakeIncluded === true) {
    notes.push("Torta inclusa nella proposta.");
  } else if (cakeIncluded === false) {
    notes.push("Torta esclusa dalla proposta.");
  }

  return {
    name: extractName(message) ?? undefined,
    target: target ?? undefined,
    adultPrice: adultPrice ?? undefined,
    childPrice: childPrice ?? undefined,
    sampleAdults: sampleAdults ?? undefined,
    sampleChildren: sampleChildren ?? undefined,
    addItems: extractAddItems(message),
    removeItems: extractRemoveItems(message),
    notes,
    beveragesIncluded,
    cakeIncluded,
    deposit: deposit ?? undefined,
    validity: validity ?? undefined,
  };
}

function removeMissingField(
  missingFields: string[],
  matches: string[],
): string[] {
  return missingFields.filter((field) => !hasAny(field, matches));
}

function appendNote(existingNotes: string, note: string): string {
  const cleanNote = safeText(note, 300);
  if (!cleanNote) return existingNotes;

  const current = safeText(existingNotes, MAX_NOTES_CHARS);
  if (hasAny(current, [cleanNote])) return current;

  return [current, cleanNote].filter(Boolean).join("\n").slice(0, MAX_NOTES_CHARS);
}

function addItemToSections(
  sections: ExtractedEventMenuSection[],
  item: string,
): ExtractedEventMenuSection[] {
  const title = inferSectionTitle(item);
  const next = sections.map((section) => ({
    title: section.title,
    items: [...section.items],
  }));

  let section = next.find((candidate) => candidate.title === title);
  if (!section) {
    section = {
      title,
      items: [],
    };
    next.push(section);
  }

  section.items = uniqueStrings([...section.items, item], MAX_SECTION_ITEMS);

  return next.slice(0, 12);
}

function removeItemFromSections(
  sections: ExtractedEventMenuSection[],
  query: string,
): ExtractedEventMenuSection[] {
  const normalizedQuery = normalizeForSearch(query);

  if (!normalizedQuery) return sections;

  return sections
    .map((section) => ({
      title: section.title,
      items: section.items.filter((item) => {
        const normalizedItem = normalizeForSearch(item);
        return (
          !normalizedItem.includes(normalizedQuery) &&
          !normalizedQuery.includes(normalizedItem)
        );
      }),
    }))
    .filter((section) => section.items.length > 0);
}

function buildChangeLabel(change: EventMenuDraftEditChange): string {
  if (change.value === undefined || change.value === null || change.value === "") {
    return change.label;
  }

  if (typeof change.value === "boolean") {
    return `${change.label}: ${change.value ? "sì" : "no"}`;
  }

  return `${change.label}: ${change.value}`;
}

function buildAnswer(args: {
  draft: ExtractedEventMenuDraft;
  changes: EventMenuDraftEditChange[];
  warnings: string[];
  needsClarification: boolean;
  clarificationQuestion?: string;
}): string {
  if (args.needsClarification) {
    return [
      args.clarificationQuestion ||
        "Mi serve un dettaglio in più per aggiornare bene la bozza.",
      "",
      "La bozza resta aperta: appena mi dai il dato, la aggiorno senza ricominciare da capo.",
    ].join("\n");
  }

  const lines = [
    "Perfetto, ho aggiornato la bozza.",
    "",
    "**Modifiche fatte:**",
    ...args.changes.map((change) => `- ${buildChangeLabel(change)}`),
    "",
    "**Bozza aggiornata:**",
    `- Nome: ${args.draft.name}`,
    `- Adatto per: ${args.draft.target}`,
    `- Prezzo adulto: ${
      args.draft.adultPrice > 0 ? `${args.draft.adultPrice} €` : "da confermare"
    }`,
    `- Prezzo bambino: ${
      args.draft.childPrice > 0 ? `${args.draft.childPrice} €` : "da confermare"
    }`,
    `- Portate: ${args.draft.items.length}`,
  ];

  if (args.draft.missingFields.length) {
    lines.push(
      "",
      "**Ancora da completare:**",
      ...args.draft.missingFields.slice(0, 8).map((field) => `- ${field}`),
    );
  }

  if (args.warnings.length) {
    lines.push(
      "",
      "**Da controllare:**",
      ...args.warnings.slice(0, 6).map((warning) => `- ${warning}`),
    );
  }

  lines.push("", "Vuoi salvarlo ora nei menu eventi o lo sistemiamo ancora?");

  return lines.join("\n").trim();
}

function applyEditIntent(args: {
  draft: ExtractedEventMenuDraft;
  intent: EditIntent;
}): {
  draft: ExtractedEventMenuDraft;
  changes: EventMenuDraftEditChange[];
  warnings: string[];
} {
  const draft = cloneDraft(args.draft);
  const changes: EventMenuDraftEditChange[] = [];
  const warnings: string[] = [];

  if (args.intent.name) {
    draft.name = args.intent.name;
    changes.push({
      action: "update_name",
      label: "nome menu",
      value: args.intent.name,
    });
  }

  if (args.intent.target) {
    draft.target = args.intent.target;
    changes.push({
      action: "update_target",
      label: "uso consigliato",
      value: args.intent.target,
    });
  }

  if (args.intent.adultPrice !== undefined) {
    draft.adultPrice = args.intent.adultPrice;
    draft.missingFields = removeMissingField(draft.missingFields, [
      "prezzo adulto",
      "adulto",
      "adulti",
    ]);
    changes.push({
      action: "update_adult_price",
      label: "prezzo adulto",
      value: `${args.intent.adultPrice} €`,
    });
  }

  if (args.intent.childPrice !== undefined) {
    draft.childPrice = args.intent.childPrice;
    draft.missingFields = removeMissingField(draft.missingFields, [
      "prezzo bambino",
      "bambino",
      "bambini",
    ]);
    changes.push({
      action: "update_child_price",
      label: "prezzo bambino",
      value: `${args.intent.childPrice} €`,
    });
  }

  if (args.intent.sampleAdults !== undefined) {
    draft.sampleAdults = args.intent.sampleAdults;
    changes.push({
      action: "update_sample_adults",
      label: "adulti di esempio",
      value: args.intent.sampleAdults,
    });
  }

  if (args.intent.sampleChildren !== undefined) {
    draft.sampleChildren = args.intent.sampleChildren;
    changes.push({
      action: "update_sample_children",
      label: "bambini di esempio",
      value: args.intent.sampleChildren,
    });
  }

  for (const item of args.intent.addItems) {
    draft.items = uniqueStrings([...draft.items, item], MAX_ITEMS);
    draft.sections = addItemToSections(draft.sections, item);
    draft.missingFields = removeMissingField(draft.missingFields, [
      "portate",
      "menu",
    ]);
    changes.push({
      action: "add_item",
      label: "portata aggiunta",
      value: item,
    });
  }

  for (const item of args.intent.removeItems) {
    const beforeItems = draft.items.length;
    draft.items = draft.items.filter((existingItem) => {
      const normalizedExisting = normalizeForSearch(existingItem);
      const normalizedQuery = normalizeForSearch(item);
      return (
        !normalizedExisting.includes(normalizedQuery) &&
        !normalizedQuery.includes(normalizedExisting)
      );
    });
    draft.sections = removeItemFromSections(draft.sections, item);

    if (draft.items.length === beforeItems) {
      warnings.push(`Non ho trovato una portata chiarissima da togliere per: ${item}.`);
    } else {
      changes.push({
        action: "remove_item",
        label: "portata rimossa",
        value: item,
      });
    }
  }

  for (const note of args.intent.notes) {
    draft.notes = appendNote(draft.notes, note);
    changes.push({
      action: "add_note",
      label: "nota aggiunta",
      value: note,
    });
  }

  if (args.intent.beveragesIncluded === true) {
    draft.missingFields = removeMissingField(draft.missingFields, [
      "bevande",
      "incluse",
      "escluse",
    ]);
    changes.push({
      action: "set_beverages_included",
      label: "bevande incluse",
      value: true,
    });
  }

  if (args.intent.beveragesIncluded === false) {
    draft.missingFields = removeMissingField(draft.missingFields, [
      "bevande",
      "incluse",
      "escluse",
    ]);
    changes.push({
      action: "set_beverages_excluded",
      label: "bevande escluse",
      value: true,
    });
  }

  if (args.intent.cakeIncluded === true) {
    draft.missingFields = removeMissingField(draft.missingFields, [
      "torta",
      "dessert",
      "dolce",
    ]);
    changes.push({
      action: "set_cake_included",
      label: "torta inclusa",
      value: true,
    });
  }

  if (args.intent.cakeIncluded === false) {
    draft.missingFields = removeMissingField(draft.missingFields, [
      "torta",
      "dessert",
      "dolce",
    ]);
    changes.push({
      action: "set_cake_excluded",
      label: "torta esclusa",
      value: true,
    });
  }

  if (args.intent.deposit) {
    draft.missingFields = removeMissingField(draft.missingFields, [
      "acconto",
      "caparra",
      "saldo",
    ]);
    changes.push({
      action: "set_deposit",
      label: "acconto/caparra",
      value: args.intent.deposit,
    });
  }

  if (args.intent.validity) {
    draft.missingFields = removeMissingField(draft.missingFields, [
      "validità",
      "validita",
      "scadenza",
    ]);
    changes.push({
      action: "set_validity",
      label: "validità proposta",
      value: args.intent.validity,
    });
  }

  draft.items = uniqueStrings(draft.items, MAX_ITEMS);
  draft.sections = draft.sections
    .map((section) => ({
      title: section.title,
      items: uniqueStrings(section.items, MAX_SECTION_ITEMS),
    }))
    .filter((section) => section.items.length > 0)
    .slice(0, 12);
  draft.missingFields = uniqueStrings(draft.missingFields, 20);
  draft.warnings = uniqueStrings([...draft.warnings, ...warnings], 20);

  return {
    draft,
    changes,
    warnings,
  };
}

function needsClarification(args: {
  message: string;
  changes: EventMenuDraftEditChange[];
}): {
  value: boolean;
  question?: string;
} {
  if (args.changes.length > 0) {
    return {
      value: false,
    };
  }

  const normalized = normalizeForSearch(args.message);

  if (hasAny(normalized, ["prezzo", "quota", "costo"])) {
    return {
      value: true,
      question:
        "Che prezzo devo mettere? Scrivimi per esempio: “adulti 55 e bambini 30”.",
    };
  }

  if (hasAny(normalized, ["bevande"])) {
    return {
      value: true,
      question:
        "Le bevande le consideriamo incluse o escluse dalla proposta?",
    };
  }

  if (hasAny(normalized, ["torta", "dessert", "dolce"])) {
    return {
      value: true,
      question:
        "La torta la consideriamo inclusa oppure esclusa dalla proposta?",
    };
  }

  if (hasAny(normalized, ["acconto", "caparra"])) {
    return {
      value: true,
      question:
        "Che acconto o caparra devo indicare nella bozza?",
    };
  }

  return {
    value: true,
    question:
      "Dimmi cosa vuoi cambiare nella bozza: prezzo, nome, portate, bevande, torta, acconto o validità.",
  };
}

export function editEventMenuDraft(args: {
  draft: ExtractedEventMenuDraft;
  message: string;
}): EventMenuDraftEditResult {
  const message = safeText(args.message, 1_000);
  const baseDraft = cloneDraft(args.draft);

  if (!message) {
    return {
      ok: false,
      draft: baseDraft,
      changes: [],
      answer: [
        "Non ho ricevuto una modifica da applicare.",
        "",
        "Scrivimi cosa vuoi cambiare nella bozza e la aggiorno senza ricominciare da capo.",
      ].join("\n"),
      warnings: [],
      needsClarification: true,
      clarificationQuestion:
        "Cosa vuoi modificare: prezzi, portate, bevande, torta, nome o condizioni?",
    };
  }

  const intent = parseEditIntent(message);
  const applied = applyEditIntent({
    draft: baseDraft,
    intent,
  });

  const clarification = needsClarification({
    message,
    changes: applied.changes,
  });

  const answer = buildAnswer({
    draft: applied.draft,
    changes: applied.changes,
    warnings: applied.warnings,
    needsClarification: clarification.value,
    clarificationQuestion: clarification.question,
  });

  return {
    ok: applied.changes.length > 0,
    draft: applied.draft,
    changes: applied.changes,
    answer,
    warnings: applied.warnings,
    needsClarification: clarification.value,
    clarificationQuestion: clarification.question,
  };
}