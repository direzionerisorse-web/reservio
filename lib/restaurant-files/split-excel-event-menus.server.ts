import type {
  ExtractedEventMenuDraft,
  ExtractedEventMenuSection,
} from "./extract-event-menu-draft.server";
import type {
  NormalizedExcelMenuCandidate,
  NormalizedExcelRow,
  NormalizeRestaurantExcelResult,
} from "./normalize-restaurant-excel.server";

export type ExcelEventMenuSplitStrategy =
  | "separate_menus"
  | "choose_menus"
  | "single_menu"
  | "price_list_only"
  | "manual_review";

export type ExcelEventMenuSplitAction =
  | "create_separate_menus"
  | "choose_which_to_save"
  | "merge_into_one_menu"
  | "keep_as_price_list"
  | "review_manually"
  | "cancel";

export type ExcelEventMenuDraftCandidate = {
  id: string;
  title: string;
  subtitle: string;
  sourceSheetName: string;
  sourceGroupLabel: string;
  confidence: "high" | "medium" | "low";
  draft: ExtractedEventMenuDraft;
  rowCount: number;
  warnings: string[];
  ui: {
    badge: string;
    highlight: string;
    previewItems: string[];
    missingFields: string[];
    recommended: boolean;
  };
};

export type ExcelEventMenuSplitResult = {
  ok: boolean;
  strategy: ExcelEventMenuSplitStrategy;
  title: string;
  subtitle: string;
  candidates: ExcelEventMenuDraftCandidate[];
  actions: ExcelEventMenuSplitAction[];
  warnings: string[];
  answer: string;
  error?: string;
  ui: {
    layout: "large_review";
    primaryAction: ExcelEventMenuSplitAction;
    secondaryActions: ExcelEventMenuSplitAction[];
    groupsCount: number;
    recommendedCount: number;
  };
};

type GroupedRows = {
  label: string;
  rows: NormalizedExcelRow[];
  sourceSheetName: string;
  groupByHeader: string | null;
};

const MAX_GROUPS = 12;
const MAX_ROWS_PER_GROUP = 120;
const MAX_ITEMS = 100;
const MAX_SECTION_ITEMS = 50;

const GROUP_HINTS = [
  "menu",
  "menù",
  "pacchetto",
  "package",
  "formula",
  "proposta",
  "opzione",
  "tipo",
  "categoria",
  "nome",
  "titolo",
];

const DESCRIPTION_HINTS = [
  "descrizione",
  "dettaglio",
  "portata",
  "piatto",
  "voce",
  "prodotto",
  "articolo",
  "item",
  "menu",
  "menù",
];

const SECTION_HINTS: Array<{
  title: string;
  hints: string[];
}> = [
  {
    title: "Antipasti",
    hints: ["antipasto", "antipasti", "starter", "entrée"],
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
    hints: ["bevanda", "bevande", "vino", "vini", "acqua", "bibite", "birra"],
  },
  {
    title: "Condizioni",
    hints: ["condizioni", "acconto", "caparra", "saldo", "validità", "validita"],
  },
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

function makeId(parts: string[]): string {
  return parts
    .map((part) => normalizeForSearch(part).replace(/\s+/g, "-"))
    .filter(Boolean)
    .join("-")
    .slice(0, 120) || "excel-menu";
}

function headerMatches(header: string, hints: string[]): boolean {
  return hasAny(header, hints);
}

function pickFirstHeader(headers: string[], hints: string[]): string | null {
  return headers.find((header) => headerMatches(header, hints)) ?? null;
}

function rowValue(row: NormalizedExcelRow, headers: string[]): string {
  for (const header of headers) {
    const value = safeText(row[header], 240);
    if (value) return value;
  }

  return "";
}

function parsePrice(value: unknown): number {
  const raw = safeText(value, 120);
  if (!raw) return 0;

  const match =
    raw.match(/€\s*(\d{1,5}(?:[,.]\d{1,2})?)/) ||
    raw.match(/\b(\d{1,5}(?:[,.]\d{1,2})?)\s*(?:€|euro|eur)\b/i) ||
    raw.match(/\b(\d{1,5}(?:[,.]\d{1,2})?)\b/);

  if (!match?.[1]) return 0;

  const parsed = Number(match[1].replace(",", "."));
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;

  return Math.round(parsed * 100) / 100;
}

function priceFromHeaders(row: NormalizedExcelRow, headers: string[]): number {
  for (const header of headers) {
    const price = parsePrice(row[header]);
    if (price > 0) return price;
  }

  return 0;
}

function inferSectionTitle(value: string): string {
  for (const section of SECTION_HINTS) {
    if (hasAny(value, section.hints)) return section.title;
  }

  return "Portate";
}

function looksLikeUsefulItem(value: string): boolean {
  const text = safeText(value, 240);
  const normalized = normalizeForSearch(text);

  if (!text || text.length < 3) return false;
  if (/^[\d\s.,€%-]+$/.test(text)) return false;

  if (
    hasAny(normalized, ["totale", "iva", "subtotal", "subtotale", "saldo"]) &&
    text.length < 80
  ) {
    return false;
  }

  return true;
}

function findGroupHeader(candidate: NormalizedExcelMenuCandidate): string | null {
  const preferred = [
    ...candidate.signals.packageColumns,
    ...candidate.headers.filter((header) => headerMatches(header, GROUP_HINTS)),
  ];

  return uniqueStrings(preferred, 1)[0] ?? null;
}

function shouldUseSheetAsSingleGroup(
  candidate: NormalizedExcelMenuCandidate,
): boolean {
  if (candidate.probableKind === "wine_list") return true;
  if (candidate.probableKind === "beverage_list") return true;
  if (candidate.rows.length < 6) return true;

  return !findGroupHeader(candidate);
}

function groupCandidateRows(candidate: NormalizedExcelMenuCandidate): GroupedRows[] {
  if (shouldUseSheetAsSingleGroup(candidate)) {
    return [
      {
        label: candidate.sheetName,
        rows: candidate.rows.slice(0, MAX_ROWS_PER_GROUP),
        sourceSheetName: candidate.sheetName,
        groupByHeader: null,
      },
    ];
  }

  const groupHeader = findGroupHeader(candidate);

  if (!groupHeader) {
    return [
      {
        label: candidate.sheetName,
        rows: candidate.rows.slice(0, MAX_ROWS_PER_GROUP),
        sourceSheetName: candidate.sheetName,
        groupByHeader: null,
      },
    ];
  }

  const groups = new Map<string, NormalizedExcelRow[]>();

  for (const row of candidate.rows) {
    const rawLabel = safeText(row[groupHeader], 120);
    const label = rawLabel || "Senza nome";

    const existing = groups.get(label) ?? [];
    if (existing.length < MAX_ROWS_PER_GROUP) {
      existing.push(row);
    }

    groups.set(label, existing);
  }

  return Array.from(groups.entries())
    .map(([label, rows]) => ({
      label,
      rows,
      sourceSheetName: candidate.sheetName,
      groupByHeader: groupHeader,
    }))
    .filter((group) => group.rows.length > 0)
    .slice(0, MAX_GROUPS);
}

function detectAdultPrice(args: {
  rows: NormalizedExcelRow[];
  adultPriceHeaders: string[];
  priceHeaders: string[];
}): number {
  for (const row of args.rows) {
    const adultPrice = priceFromHeaders(row, args.adultPriceHeaders);
    if (adultPrice > 0) return adultPrice;
  }

  for (const row of args.rows) {
    const genericPrice = priceFromHeaders(row, args.priceHeaders);
    if (genericPrice > 0) return genericPrice;
  }

  return 0;
}

function detectChildPrice(args: {
  rows: NormalizedExcelRow[];
  childPriceHeaders: string[];
}): number {
  for (const row of args.rows) {
    const childPrice = priceFromHeaders(row, args.childPriceHeaders);
    if (childPrice > 0) return childPrice;
  }

  return 0;
}

function buildSectionsFromGroup(args: {
  group: GroupedRows;
  candidate: NormalizedExcelMenuCandidate;
}): ExtractedEventMenuSection[] {
  const descriptionHeaders =
    args.candidate.signals.descriptionColumns.length > 0
      ? args.candidate.signals.descriptionColumns
      : [
          pickFirstHeader(args.candidate.headers, DESCRIPTION_HINTS),
          ...args.candidate.headers,
        ].filter((header): header is string => Boolean(header));

  const sectionHeaders = args.candidate.signals.sectionColumns;
  const sectionMap = new Map<string, string[]>();

  for (const row of args.group.rows) {
    const item = rowValue(row, descriptionHeaders);
    if (!looksLikeUsefulItem(item)) continue;

    const sectionFromColumn = rowValue(row, sectionHeaders);
    const sectionTitle =
      safeText(sectionFromColumn, 80) || inferSectionTitle(item) || "Portate";

    const existing = sectionMap.get(sectionTitle) ?? [];
    if (existing.length < MAX_SECTION_ITEMS) {
      existing.push(item);
    }

    sectionMap.set(sectionTitle, existing);
  }

  return Array.from(sectionMap.entries())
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

function inferTargetFromLabel(label: string): string {
  if (hasAny(label, ["battesimo", "comunione", "cresima", "famiglia"])) {
    return "Eventi di famiglia";
  }

  if (hasAny(label, ["azienda", "aziendale", "business", "meeting"])) {
    return "Cene aziendali / gruppi business";
  }

  if (hasAny(label, ["compleanno", "festa"])) {
    return "Compleanni / feste private";
  }

  if (hasAny(label, ["premium", "degustazione", "chef", "gourmet"])) {
    return "Eventi speciali / clienti alto valore";
  }

  if (hasAny(label, ["banchetto", "matrimonio", "cerimonia"])) {
    return "Banchetti e cerimonie";
  }

  return "Evento su misura";
}

function inferDraftName(groupLabel: string, sheetName: string): string {
  const label = safeText(groupLabel, 120);
  const sheet = safeText(sheetName, 120);

  if (label && normalizeForSearch(label) !== "senza nome") {
    return /^menu\b/i.test(label) ? label : `Menu ${label}`;
  }

  return /^menu\b/i.test(sheet) ? sheet : `Menu ${sheet}`;
}

function buildMissingFields(args: {
  adultPrice: number;
  childPrice: number;
  sections: ExtractedEventMenuSection[];
  groupLabel: string;
  isServiceMenu: boolean;
}): string[] {
  const missing: string[] = [];

  if (!args.isServiceMenu) {
    if (args.adultPrice <= 0) missing.push("prezzo adulto");
    if (args.childPrice <= 0) missing.push("prezzo bambino");
  }

  const joinedItems = args.sections
    .flatMap((section) => [section.title, ...section.items])
    .join(" ");

  if (!hasAny(joinedItems, ["bevande", "acqua", "vino", "bibite"])) {
    missing.push("bevande incluse o escluse");
  }

  if (!hasAny(joinedItems, ["torta", "dessert", "dolce"])) {
    missing.push("torta o dessert");
  }

  if (!hasAny(joinedItems, ["acconto", "caparra", "saldo"])) {
    missing.push("acconto/caparra");
  }

  if (!args.sections.length || flattenSectionItems(args.sections).length < 2) {
    missing.push("portate del menu");
  }

  return uniqueStrings(missing, 12);
}

function isServiceMenuCandidate(candidate: NormalizedExcelMenuCandidate) {
  if (
    candidate.probableKind === "price_list" ||
    candidate.probableKind === "wine_list" ||
    candidate.probableKind === "beverage_list"
  ) {
    return true;
  }

  return hasAny(
    [candidate.sheetName, candidate.extractedText, candidate.headers.join(" ")].join(" "),
    [
      "alla carta",
      "a la carte",
      "à la carte",
      "carta vini",
      "cocktail",
      "aperitivi",
      "caffetteria",
      "listino",
      "listino prezzi",
      "prezzi sulle singole voci",
    ],
  );
}

function confidenceForGroup(args: {
  sections: ExtractedEventMenuSection[];
  adultPrice: number;
  childPrice: number;
  rowCount: number;
  groupByHeader: string | null;
}): "high" | "medium" | "low" {
  let score = 0;

  if (args.groupByHeader) score += 2;
  if (args.rowCount >= 4) score += 2;
  if (args.sections.length >= 2) score += 2;
  if (flattenSectionItems(args.sections).length >= 4) score += 2;
  if (args.adultPrice > 0) score += 2;
  if (args.childPrice > 0) score += 1;

  if (score >= 8) return "high";
  if (score >= 4) return "medium";
  return "low";
}

function buildDraftFromGroup(args: {
  group: GroupedRows;
  candidate: NormalizedExcelMenuCandidate;
  fileName: string;
}): ExcelEventMenuDraftCandidate {
  const sections = buildSectionsFromGroup({
    group: args.group,
    candidate: args.candidate,
  });

  const items = flattenSectionItems(sections);

  const adultPrice = detectAdultPrice({
    rows: args.group.rows,
    adultPriceHeaders: args.candidate.signals.adultPriceColumns,
    priceHeaders: args.candidate.signals.priceColumns,
  });

  const childPrice = detectChildPrice({
    rows: args.group.rows,
    childPriceHeaders: args.candidate.signals.childPriceColumns,
  });

  const isServiceMenu = isServiceMenuCandidate(args.candidate);

  const missingFields = buildMissingFields({
    adultPrice,
    childPrice,
    sections,
    groupLabel: args.group.label,
    isServiceMenu,
  });

  const confidence = confidenceForGroup({
    sections,
    adultPrice,
    childPrice,
    rowCount: args.group.rows.length,
    groupByHeader: args.group.groupByHeader,
  });

  const warnings: string[] = [];

  if (!args.group.groupByHeader) {
    warnings.push("Questo gruppo nasce dal foglio intero, non da un pacchetto separato.");
  }

  if (confidence === "low") {
    warnings.push("La divisione non è sicura: meglio controllare prima di salvare.");
  }

  if (!items.length) {
    warnings.push("Non ho trovato portate chiare in questo gruppo.");
  }

  const name = inferDraftName(args.group.label, args.group.sourceSheetName);
  const target = inferTargetFromLabel(`${args.group.label} ${args.group.sourceSheetName}`);

  const draft: ExtractedEventMenuDraft = {
    name,
    kind: confidence === "high" ? "standard" : "custom",
    target,
    adultPrice,
    childPrice,
    sampleAdults: 20,
    sampleChildren: childPrice > 0 ? 5 : 0,
    notes: [
      `Bozza separata da Excel: ${safeText(args.fileName, 180)}.`,
      `Origine: foglio "${args.group.sourceSheetName}".`,
      args.group.groupByHeader
        ? `Gruppo rilevato dalla colonna "${args.group.groupByHeader}".`
        : "Gruppo rilevato dal foglio intero.",
    ].join("\n"),
    items,
    sections,
    missingFields,
    warnings,
    sourceFileName: args.fileName,
    sourceKind: "excel_price_grid",
  };

  return {
    id: makeId([args.group.sourceSheetName, args.group.label]),
    title: name,
    subtitle: [
      target,
      isServiceMenu
        ? "prezzi sulle singole voci"
        : adultPrice > 0
          ? `adulto ${adultPrice} €`
          : "prezzo adulto da confermare",
      !isServiceMenu && childPrice > 0 ? `bambino ${childPrice} €` : "",
      `${args.group.rows.length} righe`,
    ]
      .filter(Boolean)
      .join(" · "),
    sourceSheetName: args.group.sourceSheetName,
    sourceGroupLabel: args.group.label,
    confidence,
    draft,
    rowCount: args.group.rows.length,
    warnings,
    ui: {
      badge: confidence === "high" ? "Pronto da rivedere" : "Da controllare",
      highlight:
        confidence === "high"
          ? "Buona base menu"
          : confidence === "medium"
            ? "Base utile, da rifinire"
            : "Serve revisione",
      previewItems: items.slice(0, 6),
      missingFields,
      recommended: confidence !== "low" && items.length >= 2,
    },
  };
}

function actionLabel(action: ExcelEventMenuSplitAction): string {
  switch (action) {
    case "create_separate_menus":
      return "Crea menu separati";
    case "choose_which_to_save":
      return "Fammi scegliere quali salvare";
    case "merge_into_one_menu":
      return "Unisci in un solo menu";
    case "keep_as_price_list":
      return "Tieni solo il listino";
    case "review_manually":
      return "Rivedi manualmente";
    case "cancel":
      return "Annulla";
  }
}

function buildActions(args: {
  candidates: ExcelEventMenuDraftCandidate[];
}): ExcelEventMenuSplitAction[] {
  const recommended = args.candidates.filter((candidate) => candidate.ui.recommended);

  if (args.candidates.length > 1) {
    return [
      recommended.length > 1 ? "create_separate_menus" : "choose_which_to_save",
      "choose_which_to_save",
      "merge_into_one_menu",
      "keep_as_price_list",
      "review_manually",
      "cancel",
    ];
  }

  if (args.candidates.length === 1) {
    return [
      "choose_which_to_save",
      "merge_into_one_menu",
      "keep_as_price_list",
      "review_manually",
      "cancel",
    ];
  }

  return ["keep_as_price_list", "review_manually", "cancel"];
}

function strategyFromCandidates(
  candidates: ExcelEventMenuDraftCandidate[],
): ExcelEventMenuSplitStrategy {
  if (!candidates.length) return "price_list_only";

  const recommended = candidates.filter((candidate) => candidate.ui.recommended);

  if (candidates.length > 1 && recommended.length > 1) {
    return "separate_menus";
  }

  if (candidates.length > 1) {
    return "choose_menus";
  }

  if (candidates.length === 1 && candidates[0]?.confidence !== "low") {
    return "single_menu";
  }

  return "manual_review";
}

function buildTitle(strategy: ExcelEventMenuSplitStrategy): string {
  switch (strategy) {
    case "separate_menus":
      return "Ho trovato più menu nell’Excel";
    case "choose_menus":
      return "Ho trovato più gruppi da controllare";
    case "single_menu":
      return "Ho trovato una base menu dall’Excel";
    case "price_list_only":
      return "Sembra più un listino che un menu";
    case "manual_review":
    default:
      return "Excel da rivedere prima di salvare";
  }
}

function buildSubtitle(args: {
  strategy: ExcelEventMenuSplitStrategy;
  candidates: ExcelEventMenuDraftCandidate[];
}) {
  const recommendedCount = args.candidates.filter(
    (candidate) => candidate.ui.recommended,
  ).length;

  if (args.strategy === "separate_menus") {
    return `Io lo dividerei in ${recommendedCount} basi menu separate, così ogni pacchetto resta pulito e riutilizzabile.`;
  }

  if (args.strategy === "choose_menus") {
    return "Ci sono più gruppi utili, ma prima sceglierei quali trasformare in menu veri.";
  }

  if (args.strategy === "single_menu") {
    return "La struttura sembra una sola base menu: conviene rivederla e poi salvarla.";
  }

  if (args.strategy === "price_list_only") {
    return "Lo terrei come listino operativo, almeno finché non scegliamo quali righe diventano menu.";
  }

  return "C’è materiale utile, ma serve una revisione prima di salvare qualcosa.";
}

function buildAnswer(args: {
  title: string;
  subtitle: string;
  candidates: ExcelEventMenuDraftCandidate[];
  actions: ExcelEventMenuSplitAction[];
  warnings: string[];
}) {
  const lines: string[] = [
    args.title,
    "",
    args.subtitle,
    "",
    "**Candidati trovati:**",
  ];

  if (!args.candidates.length) {
    lines.push("- Non ho trovato menu separabili con sicurezza.");
  } else {
    for (const candidate of args.candidates.slice(0, 8)) {
      lines.push(
        `- **${candidate.title}** · ${candidate.subtitle} · ${candidate.ui.highlight}`,
      );

      if (candidate.ui.previewItems.length) {
        lines.push(
          `  Prime voci: ${candidate.ui.previewItems.slice(0, 4).join(", ")}`,
        );
      }

      if (candidate.ui.missingFields.length) {
        lines.push(
          `  Da completare: ${candidate.ui.missingFields.slice(0, 4).join(", ")}`,
        );
      }
    }
  }

  if (args.warnings.length) {
    lines.push(
      "",
      "**Da controllare:**",
      ...args.warnings.slice(0, 8).map((warning) => `- ${warning}`),
    );
  }

  lines.push(
    "",
    "**Azioni consigliate:**",
    ...args.actions.map((action) => `- ${actionLabel(action)}`),
  );

  return lines.join("\n").trim();
}

function collectWarnings(args: {
  excelResult: NormalizeRestaurantExcelResult;
  candidates: ExcelEventMenuDraftCandidate[];
}) {
  const warnings = [...args.excelResult.warnings];

  if (args.candidates.length > MAX_GROUPS) {
    warnings.push(`Ho limitato la divisione ai primi ${MAX_GROUPS} gruppi utili.`);
  }

  const lowConfidenceCount = args.candidates.filter(
    (candidate) => candidate.confidence === "low",
  ).length;

  if (lowConfidenceCount > 0) {
    warnings.push(
      `${lowConfidenceCount} gruppo/i hanno lettura debole e vanno controllati prima del salvataggio.`,
    );
  }

  const withoutPriceCount = args.candidates.filter(
    (candidate) => candidate.draft.adultPrice <= 0,
  ).length;

  if (withoutPriceCount > 0) {
    warnings.push(
      `${withoutPriceCount} bozza/e non hanno prezzo adulto riconosciuto.`,
    );
  }

  return uniqueStrings(warnings, 12);
}

export function splitExcelEventMenus(args: {
  excelResult: NormalizeRestaurantExcelResult;
  fileName: string;
}): ExcelEventMenuSplitResult {
  const fileName = safeText(args.fileName, 240) || "file Excel";

  if (!args.excelResult.ok) {
    const error =
      args.excelResult.error ||
      "Non riesco a dividere questo Excel in menu utilizzabili.";

    const actions: ExcelEventMenuSplitAction[] = [
      "keep_as_price_list",
      "review_manually",
      "cancel",
    ];

    return {
      ok: false,
      strategy: "manual_review",
      title: "Excel da rivedere",
      subtitle: error,
      candidates: [],
      actions,
      warnings: args.excelResult.warnings,
      answer: [
        "Non riesco a dividere questo Excel in menu utilizzabili.",
        "",
        `Motivo: ${error}`,
        "",
        "Io lo terrei come materiale da rivedere manualmente prima di salvarlo nella libreria eventi.",
      ].join("\n"),
      error,
      ui: {
        layout: "large_review",
        primaryAction: "review_manually",
        secondaryActions: ["keep_as_price_list", "cancel"],
        groupsCount: 0,
        recommendedCount: 0,
      },
    };
  }

  const candidates = args.excelResult.candidates
    .flatMap((candidate) =>
      groupCandidateRows(candidate).map((group) =>
        buildDraftFromGroup({
          group,
          candidate,
          fileName,
        }),
      ),
    )
    .filter((candidate) => candidate.draft.items.length > 0 || candidate.rowCount > 0)
    .slice(0, MAX_GROUPS);

  const strategy = strategyFromCandidates(candidates);
  const actions = buildActions({ candidates });
  const title = buildTitle(strategy);
  const subtitle = buildSubtitle({ strategy, candidates });
  const warnings = collectWarnings({
    excelResult: args.excelResult,
    candidates,
  });

  const recommendedCount = candidates.filter(
    (candidate) => candidate.ui.recommended,
  ).length;

  return {
    ok: candidates.length > 0,
    strategy,
    title,
    subtitle,
    candidates,
    actions,
    warnings,
    answer: buildAnswer({
      title,
      subtitle,
      candidates,
      actions,
      warnings,
    }),
    ui: {
      layout: "large_review",
      primaryAction: actions[0] ?? "review_manually",
      secondaryActions: actions.slice(1),
      groupsCount: candidates.length,
      recommendedCount,
    },
  };
}

export function summarizeExcelEventMenuSplit(
  result: ExcelEventMenuSplitResult,
): string {
  const lines = [
    result.title,
    result.subtitle,
    "",
    `Gruppi trovati: ${result.candidates.length}`,
    `Consigliati: ${result.ui.recommendedCount}`,
  ];

  if (result.candidates.length) {
    lines.push(
      "",
      "Prime bozze:",
      ...result.candidates.slice(0, 8).map((candidate) => {
        const price =
          candidate.draft.adultPrice > 0
            ? ` · adulto ${candidate.draft.adultPrice} €`
            : "";
        return `- ${candidate.title}${price} · ${candidate.confidence}`;
      }),
    );
  }

  return lines.join("\n").trim();
}
