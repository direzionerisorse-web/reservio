import mammoth from "mammoth";
import { PdfReader } from "pdfreader";
import * as XLSX from "xlsx";

export type ParsedRestaurantFileSheet = {
  name: string;
  rows: string[][];
  text: string;
};

export type ParsedRestaurantFile = {
  ok: boolean;
  fileName: string;
  mimeType: string;
  text: string;
  pages?: number;
  sheets?: ParsedRestaurantFileSheet[];
  warnings: string[];
  error?: string;
};

export type ParseRestaurantFileInput = {
  buffer: Buffer | ArrayBuffer | Uint8Array;
  fileName: string;
  mimeType?: string | null;
};

type PdfReaderItem = {
  page?: number;
  text?: string;
  x?: number;
  y?: number;
};

type PdfTextFragment = {
  text: string;
  x: number;
  y: number;
};

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_TEXT_CHARS = 80_000;
const MAX_EXCEL_SHEETS = 12;
const MAX_EXCEL_ROWS_PER_SHEET = 300;
const MAX_EXCEL_COLUMNS_PER_SHEET = 40;
const MAX_CELL_CHARS = 500;

function safeText(value: unknown, max = 500): string {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .trim()
    .slice(0, Math.max(0, max));
}

function compactLine(value: unknown, max = 500): string {
  return safeText(value, max).replace(/\s+/g, " ").trim();
}

function isTechnicalDocxWarning(value: unknown): boolean {
  const text = compactLine(value, 500).toLowerCase();

  if (!text) return false;

  return (
    text.includes("image of type") ||
    text.includes("is unlikely to display in web browsers") ||
    text.includes("could not be converted") ||
    text.includes("unsupported image") ||
    text.includes("unrecognised image") ||
    text.includes("unrecognized image") ||
    text.includes("emf") ||
    text.includes("wmf")
  );
}

function normalizeDocxWarning(value: unknown): string {
  const warning = compactLine(value, 240);
  if (!warning) return "";

  if (isTechnicalDocxWarning(warning)) {
    return "Il file contiene elementi grafici non leggibili automaticamente. Il testo del documento è stato comunque letto.";
  }

  return warning;
}

function pushUniqueWarning(warnings: string[], warning: string) {
  const clean = compactLine(warning, 240);
  if (!clean) return;

  const key = clean.toLowerCase();
  const alreadyExists = warnings.some(
    (item) => compactLine(item, 240).toLowerCase() === key,
  );

  if (!alreadyExists) {
    warnings.push(clean);
  }
}

function normalizeBuffer(input: Buffer | ArrayBuffer | Uint8Array): Buffer {
  if (Buffer.isBuffer(input)) return input;
  if (input instanceof ArrayBuffer) return Buffer.from(input);
  return Buffer.from(input);
}

function normalizeFileName(fileName: unknown): string {
  const normalized = safeText(fileName, 240);
  return normalized || "file";
}

function normalizeMimeType(mimeType: unknown): string {
  return safeText(mimeType, 160).toLowerCase();
}

function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  if (dot < 0) return "";
  return fileName.slice(dot + 1).toLowerCase().trim();
}

function detectRestaurantFileKind(args: {
  fileName: string;
  mimeType: string;
}): "pdf" | "docx" | "xlsx" | "txt" | "unknown" {
  const ext = extensionOf(args.fileName);
  const mime = args.mimeType;

  if (ext === "pdf" || mime.includes("application/pdf")) return "pdf";

  if (
    ext === "docx" ||
    mime.includes(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )
  ) {
    return "docx";
  }

  if (
    ext === "xlsx" ||
    ext === "xls" ||
    ext === "csv" ||
    mime.includes("application/vnd.ms-excel") ||
    mime.includes(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ) ||
    mime.includes("text/csv")
  ) {
    return "xlsx";
  }

  if (
    ext === "txt" ||
    ext === "md" ||
    mime.startsWith("text/plain") ||
    mime.includes("text/markdown")
  ) {
    return "txt";
  }

  return "unknown";
}

function limitText(text: string, warnings: string[]): string {
  if (text.length <= MAX_TEXT_CHARS) return text;

  warnings.push(
    "Il testo estratto è molto lungo: ho tenuto solo la parte iniziale utile alla lettura.",
  );

  return text.slice(0, MAX_TEXT_CHARS).trim();
}

function failResult(args: {
  fileName: string;
  mimeType: string;
  error: string;
  warnings?: string[];
}): ParsedRestaurantFile {
  return {
    ok: false,
    fileName: args.fileName,
    mimeType: args.mimeType,
    text: "",
    warnings: args.warnings ?? [],
    error: args.error,
  };
}

function pdfRowToLine(row: PdfTextFragment[]): string {
  const sortedRow = row.sort((a, b) => a.x - b.x);
  const rowHasPrice = sortedRow.some((fragment) =>
    /(?:€|eur|euro|\d{1,4}[,.]\d{2})/iu.test(fragment.text),
  );
  const rowSpan =
    sortedRow.length > 1 ? sortedRow[sortedRow.length - 1].x - sortedRow[0].x : 0;
  const line = sortedRow
    .reduce<string[]>((parts, fragment, index) => {
      const previous = sortedRow[index - 1];
      if (
        rowHasPrice &&
        previous &&
        rowSpan > 10 &&
        fragment.x - previous.x > 1.45
      ) {
        parts.push("|");
      }
      parts.push(fragment.text);
      return parts;
    }, [])
    .join(" ")
    .replace(/\s+([,.;:/])/g, "$1")
    .replace(/(\d)\s+(?=\d(?:[,.;]|$))/g, "$1")
    .replace(/(\d)\s*,\s*(\d{2})/g, "$1,$2")
    .replace(/([€])\s+/g, "$1")
    .replace(/\s*\|\s*/g, " | ")
    .replace(/\s{2,}/g, " ")
    .trim();

  return repairPdfMenuLine(line);
}

const WINE_COLUMN_HEADERS = [
  { title: "Bianchi di Sardegna", pattern: /\bbianchi\s+di\s+sardegna\b/i },
  { title: "Bianchi nazionali", pattern: /\bbianchi\s+nazionali\b/i },
  { title: "Rossi di Sardegna", pattern: /\brossi\s+di\s+sardegna\b/i },
  { title: "Rossi nazionali", pattern: /\brossi\s+nazionali\b/i },
  { title: "Bollicine", pattern: /\b(?:le\s+)?bollicine\b/i },
];

function wineColumnHeaderTitle(value: unknown): string {
  const text = compactLine(value, 120);
  return WINE_COLUMN_HEADERS.find((header) => header.pattern.test(text))?.title || "";
}

function buildWineColumnPageText(rows: PdfTextFragment[][]): string | null {
  const headerIndex = rows.findIndex((row) => {
    const rowText = compactLine(row.map((fragment) => fragment.text).join(" "), 800);
    const matches = WINE_COLUMN_HEADERS.filter((header) => header.pattern.test(rowText));
    return matches.length >= 3;
  });
  if (headerIndex < 0) return null;

  const headerColumns = rows[headerIndex]
    .map((fragment) => ({
      title: wineColumnHeaderTitle(fragment.text),
      x: fragment.x,
    }))
    .filter((column) => column.title)
    .sort((a, b) => a.x - b.x);

  const uniqueHeaderColumns = headerColumns.filter(
    (column, index, list) =>
      list.findIndex((candidate) => candidate.title === column.title) === index,
  );
  if (uniqueHeaderColumns.length < 3) return null;

  const bands = uniqueHeaderColumns.map((column, index, list) => {
    const previous = list[index - 1];
    const next = list[index + 1];
    return {
      title: column.title,
      minX: previous ? (previous.x + column.x) / 2 : -Infinity,
      maxX: next ? (column.x + next.x) / 2 : Infinity,
    };
  });

  const sectionLines = new Map<string, string[]>(
    bands.map((band) => [band.title, []]),
  );

  for (const row of rows.slice(headerIndex + 1)) {
    for (const band of bands) {
      const bandFragments = row.filter(
        (fragment) =>
          fragment.x >= band.minX &&
          fragment.x < band.maxX &&
          !wineColumnHeaderTitle(fragment.text),
      );
      const line = pdfRowToLine(bandFragments);
      if (line) sectionLines.get(band.title)?.push(line);
    }
  }

  return bands
    .map((band) => {
      const lines = sectionLines.get(band.title)?.filter(Boolean) ?? [];
      return lines.length ? [band.title, ...lines].join("\n") : "";
    })
    .filter(Boolean)
    .join("\n");
}

function buildPdfPageText(fragments: PdfTextFragment[]): string {
  const usefulFragments = fragments
    .filter((fragment) => compactLine(fragment.text, 120))
    .sort((a, b) => a.y - b.y || a.x - b.x);

  const rows: PdfTextFragment[][] = [];

  for (const fragment of usefulFragments) {
    const previousRow = rows[rows.length - 1];
    const previousY = previousRow?.[0]?.y;

    if (
      !previousRow ||
      previousY == null ||
      Math.abs(fragment.y - previousY) > 0.18
    ) {
      rows.push([fragment]);
      continue;
    }

    previousRow.push(fragment);
  }

  const wineColumnText = buildWineColumnPageText(rows);
  if (wineColumnText) return wineColumnText;

  return rows
    .map((row) => pdfRowToLine(row))
    .filter(Boolean)
    .join("\n");
}

function repairPdfMenuLine(value: string): string {
  return value
    .replace(/\bA\s+ntipasti\b/gi, "Antipasti")
    .replace(/\bV\s+ini\b/gi, "Vini")
    .replace(/\bKar\s+mis\b/gi, "Karmis")
    .replace(/\bCosta\s+molino\b/gi, "Costamolino")
    .replace(/\s{2,}/g, " ")
    .trim();
}

async function parseTextFile(args: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}): Promise<ParsedRestaurantFile> {
  const warnings: string[] = [];
  const text = limitText(args.buffer.toString("utf8").trim(), warnings);

  if (!text) {
    return failResult({
      fileName: args.fileName,
      mimeType: args.mimeType,
      error: "Non riesco a leggere testo utile da questo file.",
      warnings,
    });
  }

  return {
    ok: true,
    fileName: args.fileName,
    mimeType: args.mimeType,
    text,
    warnings,
  };
}

async function parseDocxFile(args: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}): Promise<ParsedRestaurantFile> {
  const warnings: string[] = [];

  try {
    const result = await mammoth.extractRawText({
      buffer: args.buffer,
    });

    for (const message of result.messages ?? []) {
      pushUniqueWarning(warnings, normalizeDocxWarning(message.message));
    }

    const text = limitText(result.value.trim(), warnings);

    if (!text) {
      return failResult({
        fileName: args.fileName,
        mimeType: args.mimeType,
        error: "Non riesco a leggere testo utile da questo documento Word.",
        warnings,
      });
    }

    return {
      ok: true,
      fileName: args.fileName,
      mimeType: args.mimeType,
      text,
      warnings,
    };
  } catch {
    return failResult({
      fileName: args.fileName,
      mimeType: args.mimeType,
      error: "Non riesco a leggere questo documento Word.",
      warnings,
    });
  }
}

function parsePdfFile(args: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}): Promise<ParsedRestaurantFile> {
  const warnings: string[] = [];

  return new Promise((resolve) => {
    const pages = new Map<number, PdfTextFragment[]>();
    let currentPage = 1;
    let finished = false;

    function finish(result: ParsedRestaurantFile) {
      if (finished) return;
      finished = true;
      resolve(result);
    }

    try {
      const reader = new PdfReader();

      reader.parseBuffer(
        args.buffer,
        (error: unknown, item: PdfReaderItem | null) => {
          if (error) {
            finish(
              failResult({
                fileName: args.fileName,
                mimeType: args.mimeType,
                error: "Non riesco a leggere questo PDF.",
                warnings,
              }),
            );
            return;
          }

          if (!item) {
            const orderedPages = Array.from(pages.entries()).sort(
              ([a], [b]) => a - b,
            );

            const text = limitText(
              orderedPages
                .map(([, fragments]) => buildPdfPageText(fragments))
                .join("\n\n")
                .replace(/[ \t]{2,}/g, " ")
                .trim(),
              warnings,
            );

            if (!text) {
              finish(
                failResult({
                  fileName: args.fileName,
                  mimeType: args.mimeType,
                  error:
                    "Non riesco a leggere testo utile da questo PDF. Potrebbe essere una scansione o un'immagine.",
                  warnings,
                }),
              );
              return;
            }

            finish({
              ok: true,
              fileName: args.fileName,
              mimeType: args.mimeType,
              text,
              pages: Math.max(1, orderedPages.length),
              warnings,
            });
            return;
          }

          if (typeof item.page === "number" && Number.isFinite(item.page)) {
            currentPage = Math.max(1, Math.round(item.page));
            if (!pages.has(currentPage)) pages.set(currentPage, []);
            return;
          }

          const text = compactLine(item.text, 800);
          if (!text) return;

          if (!pages.has(currentPage)) pages.set(currentPage, []);
          pages.get(currentPage)?.push({
            text,
            x: typeof item.x === "number" && Number.isFinite(item.x) ? item.x : 0,
            y: typeof item.y === "number" && Number.isFinite(item.y) ? item.y : 0,
          });
        },
      );
    } catch {
      finish(
        failResult({
          fileName: args.fileName,
          mimeType: args.mimeType,
          error: "Non riesco a leggere questo PDF.",
          warnings,
        }),
      );
    }
  });
}

function normalizeExcelCell(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  return compactLine(value, MAX_CELL_CHARS);
}

function rowsToText(rows: string[][]): string {
  return rows
    .map((row) => row.map((cell) => cell.trim()).filter(Boolean).join(" | "))
    .filter(Boolean)
    .join("\n")
    .trim();
}

async function parseExcelFile(args: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}): Promise<ParsedRestaurantFile> {
  const warnings: string[] = [];

  try {
    const workbook = XLSX.read(args.buffer, {
      type: "buffer",
      cellDates: true,
      cellFormula: false,
      cellHTML: false,
      cellNF: false,
      cellStyles: false,
      raw: false,
    });

    const sheetNames = workbook.SheetNames.slice(0, MAX_EXCEL_SHEETS);

    if (workbook.SheetNames.length > MAX_EXCEL_SHEETS) {
      warnings.push(
        `Il file Excel contiene molti fogli: ho letto i primi ${MAX_EXCEL_SHEETS}.`,
      );
    }

    const sheets: ParsedRestaurantFileSheet[] = [];

    for (const sheetName of sheetNames) {
      const worksheet = workbook.Sheets[sheetName];
      if (!worksheet) continue;

      const rawRows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
        header: 1,
        blankrows: false,
        defval: "",
        raw: false,
      });

      const limitedRows = rawRows.slice(0, MAX_EXCEL_ROWS_PER_SHEET);

      if (rawRows.length > MAX_EXCEL_ROWS_PER_SHEET) {
        warnings.push(
          `Nel foglio "${sheetName}" ho letto le prime ${MAX_EXCEL_ROWS_PER_SHEET} righe.`,
        );
      }

      const rows = limitedRows
        .map((row) =>
          row
            .slice(0, MAX_EXCEL_COLUMNS_PER_SHEET)
            .map((cell) => normalizeExcelCell(cell)),
        )
        .map((row) => {
          let lastUsefulIndex = row.length - 1;

          while (lastUsefulIndex >= 0 && !row[lastUsefulIndex]) {
            lastUsefulIndex -= 1;
          }

          return row.slice(0, lastUsefulIndex + 1);
        })
        .filter((row) => row.some(Boolean));

      if (!rows.length) continue;

      sheets.push({
        name: compactLine(sheetName, 120) || "Foglio",
        rows,
        text: rowsToText(rows),
      });
    }

    const text = limitText(
      sheets
        .map((sheet) => [`Foglio: ${sheet.name}`, sheet.text].join("\n"))
        .join("\n\n---\n\n")
        .trim(),
      warnings,
    );

    if (!text || !sheets.length) {
      return failResult({
        fileName: args.fileName,
        mimeType: args.mimeType,
        error: "Non riesco a leggere dati utili da questo file Excel.",
        warnings,
      });
    }

    return {
      ok: true,
      fileName: args.fileName,
      mimeType: args.mimeType,
      text,
      sheets,
      warnings,
    };
  } catch {
    return failResult({
      fileName: args.fileName,
      mimeType: args.mimeType,
      error: "Non riesco a leggere questo file Excel.",
      warnings,
    });
  }
}

export async function parseRestaurantFile(
  input: ParseRestaurantFileInput,
): Promise<ParsedRestaurantFile> {
  const fileName = normalizeFileName(input.fileName);
  const mimeType = normalizeMimeType(input.mimeType);
  const buffer = normalizeBuffer(input.buffer);
  const warnings: string[] = [];

  if (!buffer.byteLength) {
    return failResult({
      fileName,
      mimeType,
      error: "Il file è vuoto.",
    });
  }

  if (buffer.byteLength > MAX_FILE_BYTES) {
    return failResult({
      fileName,
      mimeType,
      error: "Il file è troppo grande. Carica un file più leggero.",
      warnings: ["Per questa lettura iniziale il limite è 8 MB."],
    });
  }

  const kind = detectRestaurantFileKind({
    fileName,
    mimeType,
  });

  if (kind === "unknown") {
    return failResult({
      fileName,
      mimeType,
      error:
        "Formato file non supportato. Posso leggere PDF testuali, Word, Excel o TXT.",
      warnings,
    });
  }

  if (kind === "pdf") {
    return parsePdfFile({
      buffer,
      fileName,
      mimeType,
    });
  }

  if (kind === "docx") {
    return parseDocxFile({
      buffer,
      fileName,
      mimeType,
    });
  }

  if (kind === "xlsx") {
    return parseExcelFile({
      buffer,
      fileName,
      mimeType,
    });
  }

  return parseTextFile({
    buffer,
    fileName,
    mimeType,
  });
}
