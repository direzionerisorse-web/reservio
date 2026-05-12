import type {
  ParsedRestaurantFile,
  ParsedRestaurantFileSheet,
} from "./parse-restaurant-file.server";

export type NormalizedExcelMenuKind =
  | "event_menu"
  | "price_list"
  | "wine_list"
  | "beverage_list"
  | "event_quote"
  | "unknown";

export type NormalizedExcelRow = Record<string, string>;

export type NormalizedExcelMenuCandidate = {
  sheetName: string;
  probableKind: NormalizedExcelMenuKind;
  confidence: "high" | "medium" | "low";
  headers: string[];
  rows: NormalizedExcelRow[];
  extractedText: string;
  warnings: string[];
  signals: {
    headerRowIndex: number | null;
    priceColumns: string[];
    adultPriceColumns: string[];
    childPriceColumns: string[];
    descriptionColumns: string[];
    sectionColumns: string[];
    packageColumns: string[];
    skippedRows: number;
  };
};

export type NormalizeRestaurantExcelResult = {
  ok: boolean;
  fileName: string;
  candidates: NormalizedExcelMenuCandidate[];
  warnings: string[];
  error?: string;
};

type HeaderCandidate = {
  index: number;
  score: number;
  headers: string[];
};

const MAX_ROWS = 300;
const MAX_COLUMNS = 40;
const MAX_TEXT_CHARS = 50_000;

const PRICE_HINTS = [
  "prezzo",
  "price",
  "importo",
  "costo",
  "cost",
  "€",
  "eur",
  "euro",
  "quota",
  "tariffa",
  "listino",
];

const ADULT_HINTS = [
  "adulto",
  "adulti",
  "adult",
  "adults",
  "persona adulta",
  "pax adulti",
];

const CHILD_HINTS = [
  "bambino",
  "bambini",
  "bimbi",
  "bimbo",
  "child",
  "children",
  "kids",
  "baby",
  "pax bambini",
];

const DESCRIPTION_HINTS = [
  "descrizione",
  "description",
  "dettaglio",
  "dettagli",
  "portata",
  "piatto",
  "voce",
  "item",
  "prodotto",
  "articolo",
  "menu",
  "menù",
];

const SECTION_HINTS = [
  "sezione",
  "categoria",
  "category",
  "reparto",
  "tipo",
  "portata",
  "course",
  "gruppo",
];

const PACKAGE_HINTS = [
  "pacchetto",
  "package",
  "proposta",
  "formula",
  "opzione",
  "menu",
  "menù",
  "base",
];

const MENU_HINTS = [
  "antipasto",
  "antipasti",
  "primo",
  "primi",
  "secondo",
  "secondi",
  "contorno",
  "contorni",
  "dessert",
  "dolce",
  "torta",
  "bevande incluse",
  "menù",
  "menu",
  "banchetto",
  "battesimo",
  "comunione",
  "cresima",
  "cerimonia",
];

const QUOTE_HINTS = [
  "preventivo",
  "totale",
  "acconto",
  "saldo",
  "iva",
  "sconto",
  "cliente",
  "data evento",
  "validità",
  "validita",
  "caparra",
];

const WINE_HINTS = [
  "vino",
  "vini",
  "cantina",
  "bollicine",
  "spumante",
  "prosecco",
  "champagne",
  "vermentino",
  "cannonau",
  "nebbiolo",
  "chianti",
  "rosso",
  "bianco",
  "rosato",
  "annata",
];

const BEVERAGE_HINTS = [
  "bevanda",
  "bevande",
  "bibita",
  "bibite",
  "acqua",
  "coca",
  "cola",
  "fanta",
  "birra",
  "cocktail",
  "amaro",
  "amari",
  "liquore",
  "liquori",
  "caffè",
  "caffe",
];

const TOTAL_ROW_HINTS = [
  "totale",
  "subtotal",
  "subtotale",
  "tot.",
  "tot ",
  "iva",
  "imponibile",
  "saldo",
  "acconto",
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
  return safeText(value, 1000)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}€%]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(value: string, hints: string[]): boolean {
  const text = normalizeForSearch(value);
  if (!text) return false;

  return hints.some((hint) => {
    const normalizedHint = normalizeForSearch(hint);
    return normalizedHint ? text.includes(normalizedHint) : false;
  });
}

function countHintMatches(value: string, hints: string[]): number {
  const text = normalizeForSearch(value);
  if (!text) return 0;

  return hints.reduce((count, hint) => {
    const normalizedHint = normalizeForSearch(hint);
    return normalizedHint && text.includes(normalizedHint) ? count + 1 : count;
  }, 0);
}

function isMostlyNumeric(value: string): boolean {
  const text = safeText(value, 200);
  if (!text) return false;

  const numericChars = text.replace(/[^0-9.,€%\s-]/g, "").length;
  return numericChars / Math.max(1, text.length) > 0.75;
}

function isEmptyRow(row: string[]): boolean {
  return row.every((cell) => !safeText(cell, 80));
}

function trimRow(row: string[]): string[] {
  const cells = row
    .slice(0, MAX_COLUMNS)
    .map((cell) => safeText(cell, 500));

  let lastUsefulIndex = cells.length - 1;
  while (lastUsefulIndex >= 0 && !cells[lastUsefulIndex]) {
    lastUsefulIndex -= 1;
  }

  return cells.slice(0, lastUsefulIndex + 1);
}

function normalizeRows(rows: string[][]): string[][] {
  return rows
    .slice(0, MAX_ROWS)
    .map(trimRow)
    .filter((row) => !isEmptyRow(row));
}

function makeHeaderName(value: string, index: number): string {
  const base = safeText(value, 80);
  return base || `Colonna ${index + 1}`;
}

function uniqueHeaders(headers: string[]): string[] {
  const seen = new Map<string, number>();

  return headers.map((header, index) => {
    const base = makeHeaderName(header, index);
    const key = normalizeForSearch(base) || `colonna_${index + 1}`;
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);

    if (count === 0) return base;
    return `${base} ${count + 1}`;
  });
}

function scoreHeaderRow(row: string[]): number {
  const usefulCells = row.map((cell) => safeText(cell, 120)).filter(Boolean);
  if (usefulCells.length < 2) return 0;

  const joined = usefulCells.join(" ");
  let score = usefulCells.length;

  score += countHintMatches(joined, PRICE_HINTS) * 5;
  score += countHintMatches(joined, ADULT_HINTS) * 4;
  score += countHintMatches(joined, CHILD_HINTS) * 4;
  score += countHintMatches(joined, DESCRIPTION_HINTS) * 4;
  score += countHintMatches(joined, SECTION_HINTS) * 3;
  score += countHintMatches(joined, PACKAGE_HINTS) * 3;

  const mostlyNumericCells = usefulCells.filter(isMostlyNumeric).length;
  score -= mostlyNumericCells * 2;

  const shortTextCells = usefulCells.filter(
    (cell) => !isMostlyNumeric(cell) && cell.length <= 40,
  ).length;
  score += shortTextCells;

  return Math.max(0, score);
}

function findHeaderCandidate(rows: string[][]): HeaderCandidate {
  const scanRows = rows.slice(0, Math.min(25, rows.length));

  const candidates = scanRows
    .map((row, index) => ({
      index,
      score: scoreHeaderRow(row),
      headers: uniqueHeaders(row),
    }))
    .sort((a, b) => b.score - a.score);

  const best = candidates[0];

  if (best && best.score >= 8) {
    return best;
  }

  const widestRow = rows
    .map((row, index) => ({
      index,
      score: row.filter(Boolean).length,
      headers: uniqueHeaders(row.map((_, cellIndex) => `Colonna ${cellIndex + 1}`)),
    }))
    .sort((a, b) => b.score - a.score)[0];

  return {
    index: nullIndex(),
    score: widestRow?.score ?? 0,
    headers:
      widestRow?.headers ??
      uniqueHeaders(["Colonna 1", "Colonna 2", "Colonna 3"]),
  };
}

function nullIndex(): number {
  return -1;
}

function rowLooksLikeTotal(row: string[]): boolean {
  const joined = normalizeForSearch(row.join(" "));
  if (!joined) return false;

  if (!hasAny(joined, TOTAL_ROW_HINTS)) return false;

  const nonEmpty = row.filter((cell) => safeText(cell, 80)).length;
  return nonEmpty <= 4 || joined.startsWith("totale") || joined.startsWith("subtotal");
}

function rowToRecord(headers: string[], row: string[]): NormalizedExcelRow {
  const record: NormalizedExcelRow = {};

  headers.forEach((header, index) => {
    const value = safeText(row[index], 500);
    if (value) record[header] = value;
  });

  return record;
}

function classifyColumns(headers: string[]) {
  const priceColumns = headers.filter((header) => hasAny(header, PRICE_HINTS));
  const adultPriceColumns = headers.filter(
    (header) => hasAny(header, PRICE_HINTS) && hasAny(header, ADULT_HINTS),
  );
  const childPriceColumns = headers.filter(
    (header) => hasAny(header, PRICE_HINTS) && hasAny(header, CHILD_HINTS),
  );
  const descriptionColumns = headers.filter((header) =>
    hasAny(header, DESCRIPTION_HINTS),
  );
  const sectionColumns = headers.filter((header) => hasAny(header, SECTION_HINTS));
  const packageColumns = headers.filter((header) => hasAny(header, PACKAGE_HINTS));

  return {
    priceColumns,
    adultPriceColumns,
    childPriceColumns,
    descriptionColumns,
    sectionColumns,
    packageColumns,
  };
}

function detectProbableKind(args: {
  sheetName: string;
  headers: string[];
  rows: NormalizedExcelRow[];
  text: string;
}): {
  kind: NormalizedExcelMenuKind;
  confidence: "high" | "medium" | "low";
} {
  const haystack = [
    args.sheetName,
    args.headers.join(" "),
    args.text,
  ].join("\n");

  const menuScore = countHintMatches(haystack, MENU_HINTS);
  const quoteScore = countHintMatches(haystack, QUOTE_HINTS);
  const wineScore = countHintMatches(haystack, WINE_HINTS);
  const beverageScore = countHintMatches(haystack, BEVERAGE_HINTS);
  const priceScore = countHintMatches(haystack, PRICE_HINTS);
  const packageScore = countHintMatches(haystack, PACKAGE_HINTS);

  const hasRows = args.rows.length > 0;
  const hasPrices = priceScore > 0 || args.rows.some((row) =>
    Object.values(row).some((value) => /€|\b\d{1,4}[,.]\d{1,2}\b/.test(value)),
  );

  if (wineScore >= 3 && wineScore >= beverageScore) {
    return {
      kind: "wine_list",
      confidence: wineScore >= 6 ? "high" : "medium",
    };
  }

  if (beverageScore >= 3 && menuScore < 4) {
    return {
      kind: "beverage_list",
      confidence: beverageScore >= 6 ? "high" : "medium",
    };
  }

  if (quoteScore >= 3 && hasPrices) {
    return {
      kind: "event_quote",
      confidence: quoteScore >= 6 ? "high" : "medium",
    };
  }

  if ((menuScore >= 4 || packageScore >= 2) && hasRows) {
    return {
      kind: "event_menu",
      confidence: menuScore >= 8 || (menuScore >= 4 && hasPrices) ? "high" : "medium",
    };
  }

  if (hasPrices) {
    return {
      kind: "price_list",
      confidence: priceScore >= 3 ? "medium" : "low",
    };
  }

  return {
    kind: "unknown",
    confidence: "low",
  };
}

function recordsToText(rows: NormalizedExcelRow[], maxRows = 80): string {
  return rows
    .slice(0, maxRows)
    .map((row) =>
      Object.entries(row)
        .map(([key, value]) => `${key}: ${value}`)
        .join(" | "),
    )
    .filter(Boolean)
    .join("\n")
    .slice(0, MAX_TEXT_CHARS)
    .trim();
}

function normalizeSheet(sheet: ParsedRestaurantFileSheet): NormalizedExcelMenuCandidate {
  const warnings: string[] = [];
  const normalizedRows = normalizeRows(sheet.rows);

  if (sheet.rows.length > MAX_ROWS) {
    warnings.push(`Nel foglio "${sheet.name}" ho considerato le prime ${MAX_ROWS} righe.`);
  }

  const headerCandidate = findHeaderCandidate(normalizedRows);
  const hasDetectedHeader = headerCandidate.index >= 0;
  const headers = hasDetectedHeader
    ? headerCandidate.headers
    : uniqueHeaders(
        normalizedRows[0]?.map((_, index) => `Colonna ${index + 1}`) ?? [
          "Colonna 1",
        ],
      );

  const dataRows = hasDetectedHeader
    ? normalizedRows.slice(headerCandidate.index + 1)
    : normalizedRows;

  let skippedRows = 0;

  const rows = dataRows
    .map((row) => {
      if (rowLooksLikeTotal(row)) {
        skippedRows += 1;
        return null;
      }

      return rowToRecord(headers, row);
    })
    .filter((row): row is NormalizedExcelRow => {
      if (!row) return false;
      return Object.values(row).some((value) => safeText(value, 80));
    });

  if (!hasDetectedHeader) {
    warnings.push(
      `Nel foglio "${sheet.name}" non ho trovato intestazioni chiare: ho creato colonne generiche.`,
    );
  }

  if (skippedRows > 0) {
    warnings.push(
      `Nel foglio "${sheet.name}" ho ignorato ${skippedRows} riga/e di totale o riepilogo.`,
    );
  }

  const columnSignals = classifyColumns(headers);
  const extractedText = recordsToText(rows);
  const classification = detectProbableKind({
    sheetName: sheet.name,
    headers,
    rows,
    text: [sheet.text, extractedText].join("\n"),
  });

  return {
    sheetName: safeText(sheet.name, 120) || "Foglio",
    probableKind: classification.kind,
    confidence: classification.confidence,
    headers,
    rows,
    extractedText,
    warnings,
    signals: {
      headerRowIndex: hasDetectedHeader ? headerCandidate.index : null,
      priceColumns: columnSignals.priceColumns,
      adultPriceColumns: columnSignals.adultPriceColumns,
      childPriceColumns: columnSignals.childPriceColumns,
      descriptionColumns: columnSignals.descriptionColumns,
      sectionColumns: columnSignals.sectionColumns,
      packageColumns: columnSignals.packageColumns,
      skippedRows,
    },
  };
}

export function normalizeRestaurantExcel(
  parsedFile: ParsedRestaurantFile,
): NormalizeRestaurantExcelResult {
  const fileName = safeText(parsedFile.fileName, 240) || "file";
  const warnings = [...parsedFile.warnings];

  if (!parsedFile.ok) {
    return {
      ok: false,
      fileName,
      candidates: [],
      warnings,
      error: parsedFile.error || "File Excel non leggibile.",
    };
  }

  if (!parsedFile.sheets?.length) {
    return {
      ok: false,
      fileName,
      candidates: [],
      warnings,
      error: "Questo file non contiene fogli Excel leggibili.",
    };
  }

  const candidates = parsedFile.sheets
    .map((sheet) => normalizeSheet(sheet))
    .filter((candidate) => candidate.rows.length > 0);

  if (!candidates.length) {
    return {
      ok: false,
      fileName,
      candidates: [],
      warnings,
      error: "Non ho trovato righe utili nei fogli Excel.",
    };
  }

  return {
    ok: true,
    fileName,
    candidates,
    warnings,
  };
}

export function summarizeExcelCandidates(
  candidates: NormalizedExcelMenuCandidate[],
): string {
  return candidates
    .map((candidate) => {
      const parts = [
        `Foglio: ${candidate.sheetName}`,
        `Tipo probabile: ${candidate.probableKind}`,
        `Affidabilità: ${candidate.confidence}`,
        `Righe utili: ${candidate.rows.length}`,
      ];

      if (candidate.signals.priceColumns.length) {
        parts.push(`Colonne prezzo: ${candidate.signals.priceColumns.join(", ")}`);
      }

      if (candidate.signals.adultPriceColumns.length) {
        parts.push(
          `Prezzo adulti: ${candidate.signals.adultPriceColumns.join(", ")}`,
        );
      }

      if (candidate.signals.childPriceColumns.length) {
        parts.push(
          `Prezzo bambini: ${candidate.signals.childPriceColumns.join(", ")}`,
        );
      }

      return parts.join("\n");
    })
    .join("\n\n---\n\n")
    .slice(0, MAX_TEXT_CHARS)
    .trim();
}