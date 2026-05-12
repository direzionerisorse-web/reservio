import type { RestaurantDocumentClassification } from "./classify-restaurant-document.server";
import type {
  NormalizedExcelMenuCandidate,
  NormalizedExcelRow,
  NormalizeRestaurantExcelResult,
} from "./normalize-restaurant-excel.server";
import type { ParsedRestaurantFile } from "./parse-restaurant-file.server";

export type ExtractedEventMenuSection = {
  title: string;
  items: string[];
};

export type ExtractedEventMenuDraft = {
  name: string;
  kind: "standard" | "custom";
  target: string;
  adultPrice: number;
  childPrice: number;
  sampleAdults: number;
  sampleChildren: number;
  notes: string;
  items: string[];
  sections: ExtractedEventMenuSection[];
  missingFields: string[];
  warnings: string[];
  sourceFileName: string;
  sourceKind: RestaurantDocumentClassification["kind"];
};

export type ExtractEventMenuDraftResult = {
  ok: boolean;
  draft: ExtractedEventMenuDraft | null;
  warnings: string[];
  error?: string;
};

type PriceCandidate = {
  label: "adult" | "child" | "generic";
  value: number;
  source: string;
};

const MAX_TEXT_CHARS = 80_000;
const MAX_ITEMS = 120;
const MAX_SECTION_ITEMS = 60;

const SECTION_ALIASES: Array<{
  title: string;
  hints: string[];
}> = [
  {
    title: "Antipasti",
    hints: ["antipasto", "antipasti", "entrée", "starter", "starters"],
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
    hints: ["condizioni", "acconto", "caparra", "saldo", "validità", "validita"],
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
    hints: ["compleanno", "festa", "feste private", "festa privata"],
  },
  {
    target: "Cene aziendali / gruppi business",
    hints: ["azienda", "aziendale", "business", "meeting", "cena aziendale"],
  },
  {
    target: "Eventi speciali / clienti alto valore",
    hints: ["premium", "degustazione", "gourmet", "chef", "esperienza"],
  },
  {
    target: "Banchetti e cerimonie",
    hints: ["banchetto", "banchetti", "ricevimento", "matrimonio"],
  },
];

const ITEM_NOISE_HINTS = [
  "totale",
  "subtotal",
  "subtotale",
  "iva",
  "imponibile",
  "saldo",
  "acconto",
  "caparra",
  "validità",
  "validita",
  "firma",
  "cliente",
  "data evento",
  "telefono",
  "email",
  "preventivo",
];

const PRICE_LINE_HINTS = [
  "prezzo",
  "quota",
  "tariffa",
  "costo",
  "importo",
  "adulto",
  "adulti",
  "bambino",
  "bambini",
  "bimbi",
  "pax",
  "persona",
  "persone",
  "€",
  "euro",
  "eur",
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
  return safeText(value, MAX_TEXT_CHARS)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}€%.,]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(value: unknown, hints: string[]): boolean {
  const text = normalizeForSearch(value);
  if (!text) return false;

  return hints.some((hint) => {
    const normalizedHint = normalizeForSearch(hint);
    return normalizedHint ? text.includes(normalizedHint) : false;
  });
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

function splitUsefulLines(text: string): string[] {
  return String(text || "")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => safeText(line, 500))
    .filter(Boolean)
    .slice(0, 1_500);
}

function parsePriceValue(value: unknown): number | null {
  const raw = safeText(value, 120);
  if (!raw) return null;

  const priceMatch =
    raw.match(/€\s*(\d{1,5}(?:[,.]\d{1,2})?)/) ||
    raw.match(/\b(\d{1,5}(?:[,.]\d{1,2})?)\s*(?:€|euro|eur)\b/i) ||
    raw.match(/\b(?:prezzo|quota|tariffa|costo|importo)\D{0,20}(\d{1,5}(?:[,.]\d{1,2})?)\b/i);

  const numericRaw = priceMatch?.[1];
  if (!numericRaw) return null;

  const valueNumber = Number(numericRaw.replace(",", "."));
  if (!Number.isFinite(valueNumber) || valueNumber <= 0) return null;

  return Math.round(valueNumber * 100) / 100;
}

function collectTextPriceCandidates(text: string): PriceCandidate[] {
  const candidates: PriceCandidate[] = [];

  for (const line of splitUsefulLines(text)) {
    const price = parsePriceValue(line);
    if (price == null) continue;

    const normalized = normalizeForSearch(line);
    let label: PriceCandidate["label"] = "generic";

    if (
      normalized.includes("bambino") ||
      normalized.includes("bambini") ||
      normalized.includes("bimbi") ||
      normalized.includes("child") ||
      normalized.includes("children")
    ) {
      label = "child";
    } else if (
      normalized.includes("adulto") ||
      normalized.includes("adulti") ||
      normalized.includes("adult") ||
      normalized.includes("persona") ||
      normalized.includes("pax")
    ) {
      label = "adult";
    }

    candidates.push({
      label,
      value: price,
      source: line,
    });
  }

  return candidates.slice(0, 30);
}

function inferAdultPrice(candidates: PriceCandidate[]): number {
  const adult = candidates.find((candidate) => candidate.label === "adult");
  if (adult) return adult.value;

  const generic = candidates.find((candidate) => candidate.label === "generic");
  return generic?.value ?? 0;
}

function inferChildPrice(candidates: PriceCandidate[]): number {
  const child = candidates.find((candidate) => candidate.label === "child");
  return child?.value ?? 0;
}

function detectTarget(text: string): string {
  for (const option of TARGET_HINTS) {
    if (hasAny(text, option.hints)) return option.target;
  }

  return "Evento su misura";
}

function titleCaseMenuName(value: string): string {
  const cleaned = safeText(value, 120)
    .replace(/\.(pdf|docx|xlsx|xls|csv|txt|md)$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "Menu eventi da file";

  if (/^menu\b/i.test(cleaned)) return cleaned;

  return `Menu ${cleaned}`;
}

function inferName(args: {
  fileName: string;
  text: string;
  classification: RestaurantDocumentClassification;
}): string {
  const lines = splitUsefulLines(args.text).slice(0, 20);

  const explicitLine = lines.find((line) => {
    const normalized = normalizeForSearch(line);
    return (
      normalized.includes("menu ") ||
      normalized.startsWith("menu") ||
      normalized.includes("menù") ||
      normalized.includes("proposta") ||
      normalized.includes("pacchetto")
    );
  });

  if (explicitLine) {
    const cleaned = safeText(
      explicitLine
        .replace(/^foglio:\s*/i, "")
        .replace(/\s*\|\s*/g, " ")
        .replace(/\s{2,}/g, " "),
      120,
    );

    if (cleaned.length >= 4 && cleaned.length <= 100) {
      return titleCaseMenuName(cleaned);
    }
  }

  if (args.classification.kind === "wine_list") {
    return "Carta vini eventi";
  }

  if (args.classification.kind === "beverage_list") {
    return "Listino bevande eventi";
  }

  if (args.classification.kind === "price_list") {
    return "Listino prezzi eventi";
  }

  if (args.classification.kind === "excel_price_grid") {
    return "Griglia prezzi eventi";
  }

  return titleCaseMenuName(args.fileName);
}

function detectSectionTitle(line: string): string | null {
  const normalized = normalizeForSearch(line);

  for (const section of SECTION_ALIASES) {
    if (section.hints.some((hint) => normalized === normalizeForSearch(hint))) {
      return section.title;
    }

    if (
      section.hints.some((hint) => normalized.startsWith(normalizeForSearch(hint))) &&
      normalized.length <= 40
    ) {
      return section.title;
    }
  }

  return null;
}

function looksLikeUsefulMenuItem(line: string): boolean {
  const text = safeText(line, 300);
  const normalized = normalizeForSearch(text);

  if (!text || text.length < 3) return false;
  if (hasAny(normalized, ITEM_NOISE_HINTS)) return false;

  if (hasAny(normalized, PRICE_LINE_HINTS) && parsePriceValue(text) != null) {
    return false;
  }

  if (/^[\d\s.,€%-]+$/.test(text)) return false;

  const words = normalized.split(" ").filter(Boolean);
  if (words.length > 20) return false;

  return (
    words.length >= 2 ||
    hasAny(normalized, [
      "antipasto",
      "primo",
      "secondo",
      "dessert",
      "torta",
      "bevande",
      "vino",
    ])
  );
}

function extractSectionsFromText(text: string): ExtractedEventMenuSection[] {
  const sections: ExtractedEventMenuSection[] = [];
  let currentSection: ExtractedEventMenuSection | null = null;

  for (const line of splitUsefulLines(text)) {
    const detectedTitle = detectSectionTitle(line);

    if (detectedTitle) {
      currentSection = sections.find((section) => section.title === detectedTitle) ?? {
        title: detectedTitle,
        items: [],
      };

      if (!sections.includes(currentSection)) {
        sections.push(currentSection);
      }

      continue;
    }

    if (!looksLikeUsefulMenuItem(line)) continue;

    if (!currentSection) {
      const autoSection = SECTION_ALIASES.find((section) =>
        hasAny(line, section.hints),
      );

      currentSection = sections.find(
        (section) => section.title === (autoSection?.title ?? "Portate"),
      ) ?? {
        title: autoSection?.title ?? "Portate",
        items: [],
      };

      if (!sections.includes(currentSection)) {
        sections.push(currentSection);
      }
    }

    if (currentSection.items.length < MAX_SECTION_ITEMS) {
      currentSection.items.push(line);
    }
  }

  return sections
    .map((section) => ({
      title: section.title,
      items: uniqueStrings(section.items, MAX_SECTION_ITEMS),
    }))
    .filter((section) => section.items.length > 0)
    .slice(0, 12);
}

function rowValue(row: NormalizedExcelRow, headers: string[]): string {
  for (const header of headers) {
    const value = safeText(row[header], 240);
    if (value) return value;
  }

  return "";
}

function extractPriceFromRow(row: NormalizedExcelRow, headers: string[]): number | null {
  for (const header of headers) {
    const value = parsePriceValue(row[header]);
    if (value != null) return value;
  }

  return null;
}

function extractSectionsFromExcelCandidate(
  candidate: NormalizedExcelMenuCandidate,
): ExtractedEventMenuSection[] {
  const sections = new Map<string, string[]>();

  const descriptionHeaders =
    candidate.signals.descriptionColumns.length > 0
      ? candidate.signals.descriptionColumns
      : candidate.headers;

  const sectionHeaders = candidate.signals.sectionColumns;
  const packageHeaders = candidate.signals.packageColumns;

  for (const row of candidate.rows.slice(0, MAX_ITEMS)) {
    const item = rowValue(row, descriptionHeaders);
    if (!looksLikeUsefulMenuItem(item)) continue;

    const sectionFromColumn = rowValue(row, sectionHeaders);
    const packageFromColumn = rowValue(row, packageHeaders);

    const title =
      safeText(sectionFromColumn, 80) ||
      safeText(packageFromColumn, 80) ||
      SECTION_ALIASES.find((section) => hasAny(item, section.hints))?.title ||
      "Portate";

    const existing = sections.get(title) ?? [];
    existing.push(item);
    sections.set(title, existing);
  }

  return Array.from(sections.entries())
    .map(([title, items]) => ({
      title,
      items: uniqueStrings(items, MAX_SECTION_ITEMS),
    }))
    .filter((section) => section.items.length > 0)
    .slice(0, 12);
}

function extractExcelPriceCandidates(
  candidates: NormalizedExcelMenuCandidate[],
): PriceCandidate[] {
  const prices: PriceCandidate[] = [];

  for (const candidate of candidates) {
    for (const row of candidate.rows) {
      const adultPrice = extractPriceFromRow(row, candidate.signals.adultPriceColumns);
      if (adultPrice != null) {
        prices.push({
          label: "adult",
          value: adultPrice,
          source: candidate.sheetName,
        });
      }

      const childPrice = extractPriceFromRow(row, candidate.signals.childPriceColumns);
      if (childPrice != null) {
        prices.push({
          label: "child",
          value: childPrice,
          source: candidate.sheetName,
        });
      }

      if (adultPrice == null && childPrice == null) {
        const genericPrice = extractPriceFromRow(row, candidate.signals.priceColumns);
        if (genericPrice != null) {
          prices.push({
            label: "generic",
            value: genericPrice,
            source: candidate.sheetName,
          });
        }
      }
    }
  }

  return prices.slice(0, 40);
}

function mergeSections(
  textSections: ExtractedEventMenuSection[],
  excelSections: ExtractedEventMenuSection[],
): ExtractedEventMenuSection[] {
  const map = new Map<string, string[]>();

  for (const section of [...excelSections, ...textSections]) {
    const key = section.title;
    const existing = map.get(key) ?? [];
    existing.push(...section.items);
    map.set(key, existing);
  }

  return Array.from(map.entries())
    .map(([title, items]) => ({
      title,
      items: uniqueStrings(items, MAX_SECTION_ITEMS),
    }))
    .filter((section) => section.items.length > 0)
    .slice(0, 12);
}

function flattenSectionItems(sections: ExtractedEventMenuSection[]): string[] {
  return uniqueStrings(
    sections.flatMap((section) => section.items),
    MAX_ITEMS,
  );
}

function buildNotes(args: {
  classification: RestaurantDocumentClassification;
  text: string;
  adultPrice: number;
  childPrice: number;
}): string {
  const notes: string[] = [];

  notes.push(args.classification.reason);

  const conditionLines = splitUsefulLines(args.text).filter((line) =>
    hasAny(line, [
      "bevande",
      "torta",
      "acconto",
      "caparra",
      "validità",
      "validita",
      "saldo",
      "condizioni",
      "allergeni",
      "intolleranze",
    ]),
  );

  if (conditionLines.length) {
    notes.push(
      `Dal file: ${uniqueStrings(conditionLines, 8).join(" · ")}`,
    );
  }

  if (args.adultPrice <= 0) {
    notes.push("Prezzo adulto da confermare.");
  }

  if (args.childPrice <= 0) {
    notes.push("Prezzo bambino da confermare se previsto.");
  }

  return notes.join("\n").slice(0, 1_500).trim();
}

function buildMissingFields(args: {
  adultPrice: number;
  childPrice: number;
  text: string;
  sections: ExtractedEventMenuSection[];
}): string[] {
  const missing: string[] = [];

  if (args.adultPrice <= 0) missing.push("prezzo adulto");
  if (args.childPrice <= 0) missing.push("prezzo bambino");

  if (!hasAny(args.text, ["bevande", "acqua", "vino", "bibite"])) {
    missing.push("bevande incluse o escluse");
  }

  if (!hasAny(args.text, ["torta", "dessert", "dolce"])) {
    missing.push("torta o dessert");
  }

  if (!hasAny(args.text, ["acconto", "caparra", "saldo"])) {
    missing.push("acconto/caparra");
  }

  if (!hasAny(args.text, ["validità", "validita", "scadenza", "entro il"])) {
    missing.push("validità della proposta");
  }

  if (!args.sections.length || flattenSectionItems(args.sections).length < 2) {
    missing.push("portate del menu");
  }

  return uniqueStrings(missing, 20);
}

function buildWarnings(args: {
  parsedFile: ParsedRestaurantFile;
  excelResult?: NormalizeRestaurantExcelResult | null;
  classification: RestaurantDocumentClassification;
  sections: ExtractedEventMenuSection[];
}): string[] {
  const warnings = [
    ...args.parsedFile.warnings,
    ...(args.excelResult?.warnings ?? []),
    ...args.classification.warnings,
  ];

  if (
    args.classification.kind === "wine_list" ||
    args.classification.kind === "beverage_list" ||
    args.classification.kind === "price_list" ||
    args.classification.kind === "excel_price_grid"
  ) {
    warnings.push(
      "Il file sembra più un listino o una base prezzi che un menu completo pronto per il cliente.",
    );
  }

  if (args.classification.confidence === "low") {
    warnings.push(
      "La classificazione non è sicura: meglio rivedere la bozza prima di usarla.",
    );
  }

  if (!args.sections.length) {
    warnings.push(
      "Non ho trovato portate ordinate in modo chiaro.",
    );
  }

  return uniqueStrings(warnings, 20);
}

function canExtractDraft(classification: RestaurantDocumentClassification): boolean {
  return (
    classification.kind === "event_menu" ||
    classification.kind === "event_quote" ||
    classification.kind === "wine_list" ||
    classification.kind === "beverage_list" ||
    classification.kind === "price_list" ||
    classification.kind === "excel_price_grid"
  );
}

export function extractEventMenuDraft(args: {
  parsedFile: ParsedRestaurantFile;
  classification: RestaurantDocumentClassification;
  excelResult?: NormalizeRestaurantExcelResult | null;
}): ExtractEventMenuDraftResult {
  const { parsedFile, classification, excelResult } = args;

  if (!parsedFile.ok) {
    return {
      ok: false,
      draft: null,
      warnings: [...parsedFile.warnings, ...classification.warnings],
      error:
        parsedFile.error ||
        "Non riesco a leggere abbastanza contenuto per preparare una bozza.",
    };
  }

  if (!canExtractDraft(classification)) {
    return {
      ok: false,
      draft: null,
      warnings: [...parsedFile.warnings, ...classification.warnings],
      error:
        "Questo documento non sembra un menu, un listino o un preventivo eventi da trasformare in bozza.",
    };
  }

  const text = safeText(parsedFile.text, MAX_TEXT_CHARS);
  const excelCandidates = excelResult?.ok ? excelResult.candidates : [];

  const textSections = extractSectionsFromText(text);
  const excelSections = excelCandidates.flatMap((candidate) =>
    extractSectionsFromExcelCandidate(candidate),
  );
  const sections = mergeSections(textSections, excelSections);
  const items = flattenSectionItems(sections);

  const priceCandidates = [
    ...extractExcelPriceCandidates(excelCandidates),
    ...collectTextPriceCandidates(text),
  ];

  const adultPrice = inferAdultPrice(priceCandidates);
  const childPrice = inferChildPrice(priceCandidates);

  const draft: ExtractedEventMenuDraft = {
    name: inferName({
      fileName: parsedFile.fileName,
      text,
      classification,
    }),
    kind: classification.kind === "event_menu" ? "standard" : "custom",
    target: detectTarget(text),
    adultPrice,
    childPrice,
    sampleAdults: 20,
    sampleChildren: childPrice > 0 ? 5 : 0,
    notes: buildNotes({
      classification,
      text,
      adultPrice,
      childPrice,
    }),
    items,
    sections,
    missingFields: buildMissingFields({
      adultPrice,
      childPrice,
      text,
      sections,
    }),
    warnings: [],
    sourceFileName: safeText(parsedFile.fileName, 240) || "file",
    sourceKind: classification.kind,
  };

  const warnings = buildWarnings({
    parsedFile,
    excelResult,
    classification,
    sections,
  });

  draft.warnings = warnings;

  return {
    ok: true,
    draft,
    warnings,
  };
}

export function summarizeEventMenuDraft(draft: ExtractedEventMenuDraft): string {
  const lines = [
    `Nome: ${draft.name}`,
    `Adatto per: ${draft.target}`,
    `Prezzo adulto: ${draft.adultPrice > 0 ? `${draft.adultPrice} €` : "da confermare"}`,
    `Prezzo bambino: ${draft.childPrice > 0 ? `${draft.childPrice} €` : "da confermare"}`,
    "",
    "Portate principali:",
    ...draft.items.slice(0, 12).map((item) => `- ${item}`),
  ];

  if (draft.missingFields.length) {
    lines.push(
      "",
      "Da completare:",
      ...draft.missingFields.slice(0, 10).map((field) => `- ${field}`),
    );
  }

  if (draft.warnings.length) {
    lines.push(
      "",
      "Da controllare:",
      ...draft.warnings.slice(0, 8).map((warning) => `- ${warning}`),
    );
  }

  return lines.join("\n").trim();
}