import type { ParsedRestaurantFile } from "./parse-restaurant-file.server";
import type {
  NormalizedExcelMenuCandidate,
  NormalizeRestaurantExcelResult,
} from "./normalize-restaurant-excel.server";

export type RestaurantDocumentKind =
  | "event_menu"
  | "event_quote"
  | "wine_list"
  | "beverage_list"
  | "price_list"
  | "excel_price_grid"
  | "generic_restaurant_doc"
  | "unknown";

export type RestaurantDocumentConfidence = "high" | "medium" | "low";

export type RestaurantDocumentClassification = {
  kind: RestaurantDocumentKind;
  confidence: RestaurantDocumentConfidence;
  reason: string;
  suggestedUse: string;
  warnings: string[];
  signals: {
    fileName: string;
    mimeType: string;
    isExcel: boolean;
    sheets: number;
    menuScore: number;
    quoteScore: number;
    wineScore: number;
    beverageScore: number;
    priceScore: number;
    genericScore: number;
    excelGridScore: number;
    detectedPrices: boolean;
    detectedAdultChildPrices: boolean;
    detectedSections: boolean;
    detectedPackages: boolean;
  };
};

type ScoreBundle = {
  menuScore: number;
  quoteScore: number;
  wineScore: number;
  beverageScore: number;
  priceScore: number;
  genericScore: number;
  excelGridScore: number;
};

const MAX_CLASSIFICATION_TEXT = 80_000;

const MENU_HINTS = [
  "menu",
  "menù",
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
  "banchetto",
  "cerimonia",
  "battesimo",
  "comunione",
  "cresima",
  "compleanno",
  "festa privata",
  "evento di famiglia",
  "proposta gastronomica",
  "portate",
];

const QUOTE_HINTS = [
  "preventivo",
  "proposta economica",
  "totale",
  "subtotale",
  "acconto",
  "caparra",
  "saldo",
  "iva",
  "sconto",
  "validità",
  "validita",
  "condizioni",
  "cliente",
  "data evento",
  "numero ospiti",
  "pagamento",
  "conferma evento",
  "offerta",
];

const WINE_HINTS = [
  "carta vini",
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
  "barolo",
  "amarone",
  "rosso",
  "bianco",
  "rosato",
  "annata",
  "doc",
  "docg",
  "igt",
  "calice",
  "bottiglia",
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
  "sprite",
  "birra",
  "birre",
  "cocktail",
  "aperitivo",
  "amaro",
  "amari",
  "liquore",
  "liquori",
  "caffè",
  "caffe",
  "distillati",
  "analcolico",
  "analcolici",
];

const PRICE_HINTS = [
  "prezzo",
  "prezzi",
  "price",
  "importo",
  "costo",
  "costi",
  "quota",
  "tariffa",
  "listino",
  "€",
  "eur",
  "euro",
  "adulto",
  "adulti",
  "bambino",
  "bambini",
  "pax",
  "persona",
  "persone",
];

const GENERIC_RESTAURANT_HINTS = [
  "ristorante",
  "pizzeria",
  "bar",
  "sala",
  "cucina",
  "servizio",
  "clienti",
  "prenotazioni",
  "tavoli",
  "orari",
  "apertura",
  "chiusura",
  "regolamento",
  "procedura",
  "haccp",
  "staff",
  "reparto",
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
  return safeText(value, MAX_CLASSIFICATION_TEXT)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}€%.,]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function countHintMatches(text: string, hints: string[]): number {
  const normalizedText = normalizeForSearch(text);
  if (!normalizedText) return 0;

  return hints.reduce((count, hint) => {
    const normalizedHint = normalizeForSearch(hint);
    return normalizedHint && normalizedText.includes(normalizedHint)
      ? count + 1
      : count;
  }, 0);
}

function hasPricePattern(text: string): boolean {
  return (
    /€\s*\d{1,5}(?:[,.]\d{1,2})?/.test(text) ||
    /\b\d{1,5}(?:[,.]\d{1,2})?\s*(?:€|euro|eur)\b/i.test(text) ||
    /\b(?:prezzo|quota|tariffa|costo|importo)\D{0,20}\d{1,5}(?:[,.]\d{1,2})?\b/i.test(
      text,
    )
  );
}

function hasAdultChildSignals(text: string): boolean {
  const normalizedText = normalizeForSearch(text);
  const hasAdult =
    normalizedText.includes("adulto") ||
    normalizedText.includes("adulti") ||
    normalizedText.includes("adult");
  const hasChild =
    normalizedText.includes("bambino") ||
    normalizedText.includes("bambini") ||
    normalizedText.includes("bimbi") ||
    normalizedText.includes("child") ||
    normalizedText.includes("children") ||
    normalizedText.includes("kids");

  return hasAdult && hasChild;
}

function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  if (dot < 0) return "";
  return fileName.slice(dot + 1).toLowerCase().trim();
}

function isExcelLike(parsedFile: ParsedRestaurantFile): boolean {
  const ext = extensionOf(parsedFile.fileName);
  const mime = safeText(parsedFile.mimeType, 160).toLowerCase();

  return (
    ext === "xlsx" ||
    ext === "xls" ||
    ext === "csv" ||
    mime.includes("spreadsheet") ||
    mime.includes("excel") ||
    mime.includes("text/csv") ||
    Boolean(parsedFile.sheets?.length)
  );
}

function scoreExcelCandidate(candidate: NormalizedExcelMenuCandidate): ScoreBundle {
  const text = [
    candidate.sheetName,
    candidate.headers.join(" "),
    candidate.extractedText,
    candidate.probableKind,
  ].join("\n");

  let menuScore = countHintMatches(text, MENU_HINTS);
  let quoteScore = countHintMatches(text, QUOTE_HINTS);
  let wineScore = countHintMatches(text, WINE_HINTS);
  let beverageScore = countHintMatches(text, BEVERAGE_HINTS);
  let priceScore = countHintMatches(text, PRICE_HINTS);
  const genericScore = countHintMatches(text, GENERIC_RESTAURANT_HINTS);
  let excelGridScore = 0;

  if (candidate.probableKind === "event_menu") menuScore += 8;
  if (candidate.probableKind === "event_quote") quoteScore += 8;
  if (candidate.probableKind === "wine_list") wineScore += 8;
  if (candidate.probableKind === "beverage_list") beverageScore += 8;
  if (candidate.probableKind === "price_list") priceScore += 8;

  if (candidate.rows.length >= 3) excelGridScore += 4;
  if (candidate.rows.length >= 10) excelGridScore += 4;
  if (candidate.headers.length >= 3) excelGridScore += 3;

  if (candidate.signals.priceColumns.length > 0) {
    priceScore += 8;
    excelGridScore += 4;
  }

  if (
    candidate.signals.adultPriceColumns.length > 0 ||
    candidate.signals.childPriceColumns.length > 0
  ) {
    priceScore += 5;
    menuScore += 3;
    excelGridScore += 3;
  }

  if (candidate.signals.sectionColumns.length > 0) {
    menuScore += 3;
    excelGridScore += 2;
  }

  if (candidate.signals.packageColumns.length > 0) {
    menuScore += 4;
    priceScore += 2;
    excelGridScore += 3;
  }

  return {
    menuScore,
    quoteScore,
    wineScore,
    beverageScore,
    priceScore,
    genericScore,
    excelGridScore,
  };
}

function addScores(a: ScoreBundle, b: ScoreBundle): ScoreBundle {
  return {
    menuScore: a.menuScore + b.menuScore,
    quoteScore: a.quoteScore + b.quoteScore,
    wineScore: a.wineScore + b.wineScore,
    beverageScore: a.beverageScore + b.beverageScore,
    priceScore: a.priceScore + b.priceScore,
    genericScore: a.genericScore + b.genericScore,
    excelGridScore: a.excelGridScore + b.excelGridScore,
  };
}

function scoreParsedText(text: string): ScoreBundle {
  return {
    menuScore: countHintMatches(text, MENU_HINTS),
    quoteScore: countHintMatches(text, QUOTE_HINTS),
    wineScore: countHintMatches(text, WINE_HINTS),
    beverageScore: countHintMatches(text, BEVERAGE_HINTS),
    priceScore: countHintMatches(text, PRICE_HINTS),
    genericScore: countHintMatches(text, GENERIC_RESTAURANT_HINTS),
    excelGridScore: 0,
  };
}


function bestKindFromScores(args: {
  scores: ScoreBundle;
  isExcel: boolean;
  detectedPrices: boolean;
  detectedAdultChildPrices: boolean;
  detectedPackages: boolean;
  candidateCount: number;
}): RestaurantDocumentKind {
  const {
    scores,
    isExcel,
    detectedPrices,
    detectedAdultChildPrices,
    detectedPackages,
    candidateCount,
  } = args;

  if (isExcel && scores.excelGridScore >= 10 && scores.menuScore < 5) {
    return "excel_price_grid";
  }

  if (
    scores.wineScore >= 6 &&
    scores.wineScore >= scores.beverageScore &&
    scores.wineScore >= scores.menuScore
  ) {
    return "wine_list";
  }

  if (
    detectedPrices &&
    scores.wineScore >= 4 &&
    scores.wineScore >= scores.beverageScore &&
    !detectedAdultChildPrices
  ) {
    return "wine_list";
  }

  if (
    scores.beverageScore >= 6 &&
    scores.beverageScore > scores.wineScore &&
    scores.beverageScore >= scores.menuScore
  ) {
    return "beverage_list";
  }

  if (
    scores.quoteScore >= 5 &&
    detectedPrices &&
    scores.quoteScore >= scores.menuScore - 2
  ) {
    return "event_quote";
  }

  if (
    scores.menuScore >= 6 ||
    (scores.menuScore >= 4 && detectedPrices) ||
    (detectedAdultChildPrices && detectedPackages)
  ) {
    return "event_menu";
  }

  if (
    detectedPrices ||
    scores.priceScore >= 6 ||
    (isExcel && candidateCount > 0 && scores.excelGridScore >= 7)
  ) {
    return isExcel ? "excel_price_grid" : "price_list";
  }

  if (scores.genericScore >= 3) {
    return "generic_restaurant_doc";
  }

  return "unknown";
}

function confidenceFromKind(args: {
  kind: RestaurantDocumentKind;
  scores: ScoreBundle;
  detectedPrices: boolean;
  detectedAdultChildPrices: boolean;
  detectedSections: boolean;
  detectedPackages: boolean;
  candidateCount: number;
}): RestaurantDocumentConfidence {
  const {
    kind,
    scores,
    detectedPrices,
    detectedAdultChildPrices,
    detectedSections,
    detectedPackages,
    candidateCount,
  } = args;

  if (kind === "unknown") return "low";

  if (kind === "event_menu") {
    if (
      scores.menuScore >= 10 &&
      (detectedPrices || detectedSections || detectedPackages)
    ) {
      return "high";
    }

    if (scores.menuScore >= 6) return "medium";
    return "low";
  }

  if (kind === "event_quote") {
    if (scores.quoteScore >= 8 && detectedPrices) return "high";
    if (scores.quoteScore >= 5) return "medium";
    return "low";
  }

  if (kind === "wine_list") {
    if (scores.wineScore >= 10 && detectedPrices) return "high";
    if (scores.wineScore >= 6) return "medium";
    return "low";
  }

  if (kind === "beverage_list") {
    if (scores.beverageScore >= 10 && detectedPrices) return "high";
    if (scores.beverageScore >= 6) return "medium";
    return "low";
  }

  if (kind === "excel_price_grid") {
    if (
      candidateCount > 0 &&
      scores.excelGridScore >= 12 &&
      (detectedPrices || detectedAdultChildPrices)
    ) {
      return "high";
    }

    if (scores.excelGridScore >= 7 || detectedPrices) return "medium";
    return "low";
  }

  if (kind === "price_list") {
    if (scores.priceScore >= 10 && detectedPrices) return "high";
    if (scores.priceScore >= 6 || detectedPrices) return "medium";
    return "low";
  }

  if (kind === "generic_restaurant_doc") {
    return scores.genericScore >= 5 ? "medium" : "low";
  }

  return "low";
}

function reasonForKind(args: {
  kind: RestaurantDocumentKind;
  confidence: RestaurantDocumentConfidence;
  scores: ScoreBundle;
  isExcel: boolean;
  candidateCount: number;
  detectedPrices: boolean;
  detectedAdultChildPrices: boolean;
  detectedPackages: boolean;
}): string {
  const {
    kind,
    confidence,
    isExcel,
    candidateCount,
    detectedPrices,
    detectedAdultChildPrices,
    detectedPackages,
  } = args;

  const prefix =
    confidence === "high"
      ? "Il documento è abbastanza chiaro."
      : confidence === "medium"
        ? "Il documento sembra abbastanza leggibile, ma va controllato."
        : "Il documento non è chiarissimo.";

  if (kind === "event_menu") {
    const details = [
      "Ho trovato segnali da menu eventi o proposta gastronomica.",
      detectedPrices ? "Sono presenti anche prezzi o quote." : "",
      detectedAdultChildPrices
        ? "Ci sono riferimenti distinti ad adulti e bambini."
        : "",
      detectedPackages ? "Sembra contenere pacchetti o formule." : "",
    ]
      .filter(Boolean)
      .join(" ");

    return `${prefix} ${details}`.trim();
  }

  if (kind === "event_quote") {
    return `${prefix} Sembra un preventivo o una proposta economica per evento, con riferimenti a importi, condizioni o cliente.`;
  }

  if (kind === "wine_list") {
    return `${prefix} Ho trovato molti riferimenti a vini, bottiglie, cantina o annate.`;
  }

  if (kind === "beverage_list") {
    return `${prefix} Ho trovato riferimenti a bevande, bibite, birre, cocktail o distillati.`;
  }

  if (kind === "excel_price_grid") {
    return `${prefix} ${
      isExcel
        ? `Il file Excel contiene ${candidateCount} foglio/i utile/i con struttura tabellare.`
        : "Il documento sembra organizzato come griglia prezzi."
    }`;
  }

  if (kind === "price_list") {
    return `${prefix} Sembra soprattutto un listino prezzi, non ancora un menu completo pronto per il cliente.`;
  }

  if (kind === "generic_restaurant_doc") {
    return `${prefix} Sembra materiale operativo del ristorante, ma non abbastanza specifico da trattarlo come menu o preventivo.`;
  }

  return "Non ho abbastanza segnali per capire con sicurezza che tipo di documento sia.";
}

function suggestedUseForKind(kind: RestaurantDocumentKind): string {
  switch (kind) {
    case "event_menu":
      return "Preparare una bozza menu eventi da rivedere prima del salvataggio.";
    case "event_quote":
      return "Usarlo come base per un preventivo evento, controllando prezzi e condizioni.";
    case "wine_list":
      return "Usarlo come carta vini o allegato bevande per proposte evento.";
    case "beverage_list":
      return "Usarlo come listino bevande o sezione bevande per preventivi.";
    case "price_list":
      return "Trasformarlo in una base prezzi controllata prima di usarlo con i clienti.";
    case "excel_price_grid":
      return "Normalizzare i fogli e decidere se creare uno o più menu/listini separati.";
    case "generic_restaurant_doc":
      return "Riassumerlo o trasformarlo in una nota operativa interna.";
    case "unknown":
    default:
      return "Chiedere conferma su come usare il file prima di procedere.";
  }
}

function buildSignals(args: {
  parsedFile: ParsedRestaurantFile;
  excelResult?: NormalizeRestaurantExcelResult | null;
  scores: ScoreBundle;
  isExcel: boolean;
  detectedPrices: boolean;
  detectedAdultChildPrices: boolean;
  detectedSections: boolean;
  detectedPackages: boolean;
}): RestaurantDocumentClassification["signals"] {
  const candidates = args.excelResult?.candidates ?? [];

  return {
    fileName: safeText(args.parsedFile.fileName, 240) || "file",
    mimeType: safeText(args.parsedFile.mimeType, 160),
    isExcel: args.isExcel,
    sheets: args.parsedFile.sheets?.length ?? candidates.length,
    menuScore: args.scores.menuScore,
    quoteScore: args.scores.quoteScore,
    wineScore: args.scores.wineScore,
    beverageScore: args.scores.beverageScore,
    priceScore: args.scores.priceScore,
    genericScore: args.scores.genericScore,
    excelGridScore: args.scores.excelGridScore,
    detectedPrices: args.detectedPrices,
    detectedAdultChildPrices: args.detectedAdultChildPrices,
    detectedSections: args.detectedSections,
    detectedPackages: args.detectedPackages,
  };
}

export function classifyRestaurantDocument(args: {
  parsedFile: ParsedRestaurantFile;
  excelResult?: NormalizeRestaurantExcelResult | null;
}): RestaurantDocumentClassification {
  const parsedFile = args.parsedFile;
  const warnings = [...parsedFile.warnings];

  if (!parsedFile.ok) {
    return {
      kind: "unknown",
      confidence: "low",
      reason:
        parsedFile.error ||
        "Non riesco a leggere abbastanza contenuto per classificare il documento.",
      suggestedUse: "Caricare un file leggibile oppure incollare il contenuto in chat.",
      warnings,
      signals: {
        fileName: safeText(parsedFile.fileName, 240) || "file",
        mimeType: safeText(parsedFile.mimeType, 160),
        isExcel: false,
        sheets: 0,
        menuScore: 0,
        quoteScore: 0,
        wineScore: 0,
        beverageScore: 0,
        priceScore: 0,
        genericScore: 0,
        excelGridScore: 0,
        detectedPrices: false,
        detectedAdultChildPrices: false,
        detectedSections: false,
        detectedPackages: false,
      },
    };
  }

  const isExcel = isExcelLike(parsedFile);
  const text = safeText(parsedFile.text, MAX_CLASSIFICATION_TEXT);
  let scores = scoreParsedText(text);

  const excelCandidates = args.excelResult?.candidates ?? [];

  if (args.excelResult && !args.excelResult.ok && args.excelResult.error) {
    warnings.push(args.excelResult.error);
  }

  for (const candidate of excelCandidates) {
    scores = addScores(scores, scoreExcelCandidate(candidate));
  }

  if (isExcel && excelCandidates.length > 0) {
    scores.excelGridScore += 5;
  }

  const excelText = excelCandidates
    .map((candidate) =>
      [
        candidate.sheetName,
        candidate.headers.join(" "),
        candidate.extractedText,
      ].join("\n"),
    )
    .join("\n\n");

  const combinedText = [text, excelText].join("\n\n").slice(0, MAX_CLASSIFICATION_TEXT);

  const detectedPrices =
    hasPricePattern(combinedText) ||
    excelCandidates.some((candidate) => candidate.signals.priceColumns.length > 0);

  const detectedAdultChildPrices =
    hasAdultChildSignals(combinedText) ||
    excelCandidates.some(
      (candidate) =>
        candidate.signals.adultPriceColumns.length > 0 ||
        candidate.signals.childPriceColumns.length > 0,
    );

  const detectedSections = excelCandidates.some(
    (candidate) => candidate.signals.sectionColumns.length > 0,
  );

  const detectedPackages =
    countHintMatches(combinedText, ["pacchetto", "formula", "proposta", "opzione"]) >
      0 ||
    excelCandidates.some((candidate) => candidate.signals.packageColumns.length > 0);

  const kind = bestKindFromScores({
    scores,
    isExcel,
    detectedPrices,
    detectedAdultChildPrices,
    detectedPackages,
    candidateCount: excelCandidates.length,
  });

  const confidence = confidenceFromKind({
    kind,
    scores,
    detectedPrices,
    detectedAdultChildPrices,
    detectedSections,
    detectedPackages,
    candidateCount: excelCandidates.length,
  });

  const reason = reasonForKind({
    kind,
    confidence,
    scores,
    isExcel,
    candidateCount: excelCandidates.length,
    detectedPrices,
    detectedAdultChildPrices,
    detectedPackages,
  });

  const suggestedUse = suggestedUseForKind(kind);

  return {
    kind,
    confidence,
    reason,
    suggestedUse,
    warnings,
    signals: buildSignals({
      parsedFile,
      excelResult: args.excelResult ?? null,
      scores,
      isExcel,
      detectedPrices,
      detectedAdultChildPrices,
      detectedSections,
      detectedPackages,
    }),
  };
}

export function classificationKindLabel(kind: RestaurantDocumentKind): string {
  switch (kind) {
    case "event_menu":
      return "Menu eventi";
    case "event_quote":
      return "Preventivo evento";
    case "wine_list":
      return "Carta vini";
    case "beverage_list":
      return "Listino bevande";
    case "price_list":
      return "Listino prezzi";
    case "excel_price_grid":
      return "Griglia prezzi Excel";
    case "generic_restaurant_doc":
      return "Documento operativo";
    case "unknown":
    default:
      return "Documento da controllare";
  }
}

export function summarizeRestaurantDocumentClassification(
  classification: RestaurantDocumentClassification,
): string {
  const lines = [
    `Tipo: ${classificationKindLabel(classification.kind)}`,
    `Affidabilità: ${classification.confidence}`,
    `Motivo: ${classification.reason}`,
    `Uso consigliato: ${classification.suggestedUse}`,
  ];

  if (classification.warnings.length) {
    lines.push(
      "",
      "Da controllare:",
      ...classification.warnings.slice(0, 8).map((warning) => `- ${warning}`),
    );
  }

  return lines.join("\n").trim();
}
