import {
  classificationKindLabel,
  type RestaurantDocumentClassification,
} from "./classify-restaurant-document.server";
import type {
  ExtractedEventMenuDraft,
  ExtractEventMenuDraftResult,
} from "./extract-event-menu-draft.server";
import type {
  NormalizedExcelMenuCandidate,
  NormalizeRestaurantExcelResult,
} from "./normalize-restaurant-excel.server";
import type { ParsedRestaurantFile } from "./parse-restaurant-file.server";

export type EventMenuImportSuggestedAction =
  | "save_to_event_menus"
  | "edit_before_save"
  | "rewrite_for_customer"
  | "use_for_quote"
  | "whatsapp_version"
  | "split_into_multiple_menus"
  | "summary_only"
  | "cancel";

export type EventMenuImportReview = {
  ok: boolean;
  answer: string;
  summary: string;
  found: string[];
  missing: string[];
  warnings: string[];
  suggestedActions: EventMenuImportSuggestedAction[];
  operationalAdvice: string;
  error?: string;
};

type ReviewTone = "balanced" | "premium" | "practical";

type BuildEventMenuImportReviewInput = {
  parsedFile: ParsedRestaurantFile;
  classification: RestaurantDocumentClassification;
  draftResult: ExtractEventMenuDraftResult;
  excelResult?: NormalizeRestaurantExcelResult | null;
  tone?: ReviewTone;
};

const MAX_LIST_ITEMS = 12;
const MAX_WARNING_ITEMS = 10;

function safeText(value: unknown, max = 500): string {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function uniqueStrings(values: string[], maxItems = MAX_LIST_ITEMS): string[] {
  const seen = new Set<string>();
  const output: string[] = [];

  for (const raw of values) {
    const value = safeText(raw, 300);
    const key = value.toLowerCase();

    if (!value || seen.has(key)) continue;

    seen.add(key);
    output.push(value);

    if (output.length >= maxItems) break;
  }

  return output;
}

function formatEuro(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "da confermare";

  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

function humanConfidence(value: RestaurantDocumentClassification["confidence"]) {
  if (value === "high") return "alta";
  if (value === "medium") return "media";
  return "bassa";
}

function actionLabel(action: EventMenuImportSuggestedAction): string {
  switch (action) {
    case "save_to_event_menus":
      return "Salva nei menu eventi";
    case "edit_before_save":
      return "Modifica prima di salvare";
    case "rewrite_for_customer":
      return "Riscrivilo per il cliente";
    case "use_for_quote":
      return "Usa per un preventivo";
    case "whatsapp_version":
      return "Versione WhatsApp";
    case "split_into_multiple_menus":
      return "Dividi in più menu";
    case "summary_only":
      return "Fammi solo un riassunto";
    case "cancel":
      return "Annulla";
  }
}

function kindIntro(classification: RestaurantDocumentClassification): string {
  const label = classificationKindLabel(classification.kind);
  const confidence = humanConfidence(classification.confidence);

  switch (classification.kind) {
    case "event_menu":
      return `Mi sembra un **${label.toLowerCase()}**, con affidabilità ${confidence}.`;
    case "event_quote":
      return `Mi sembra un **${label.toLowerCase()}**, quindi più una proposta economica che un menu pulito da libreria. Affidabilità ${confidence}.`;
    case "wine_list":
      return `Mi sembra una **${label.toLowerCase()}**, utile come allegato o sezione bevande per eventi. Affidabilità ${confidence}.`;
    case "beverage_list":
      return `Mi sembra un **${label.toLowerCase()}**, utile per completare preventivi e proposte evento. Affidabilità ${confidence}.`;
    case "price_list":
      return `Mi sembra un **${label.toLowerCase()}**: buono come base, ma non ancora come proposta cliente finita. Affidabilità ${confidence}.`;
    case "excel_price_grid":
      return `Mi sembra una **${label.toLowerCase()}**: va trattata con calma, perché può contenere più pacchetti o più basi menu. Affidabilità ${confidence}.`;
    case "generic_restaurant_doc":
      return `Mi sembra un **${label.toLowerCase()}**, ma non abbastanza specifico da salvarlo subito come menu eventi. Affidabilità ${confidence}.`;
    case "unknown":
    default:
      return `Non riesco a classificarlo con sicurezza. Prima di usarlo, serve una verifica manuale.`;
  }
}

function collectFoundFromDraft(draft: ExtractedEventMenuDraft): string[] {
  const found: string[] = [];

  if (draft.name) found.push(`nome bozza: ${draft.name}`);
  if (draft.target) found.push(`uso consigliato: ${draft.target}`);

  if (draft.adultPrice > 0) {
    found.push(`prezzo adulto: ${formatEuro(draft.adultPrice)}`);
  }

  if (draft.childPrice > 0) {
    found.push(`prezzo bambino: ${formatEuro(draft.childPrice)}`);
  }

  if (draft.sections.length > 0) {
    const sectionNames = draft.sections
      .map((section) => section.title)
      .filter(Boolean)
      .slice(0, 8);

    if (sectionNames.length) {
      found.push(`sezioni riconosciute: ${sectionNames.join(", ")}`);
    }
  }

  if (draft.items.length > 0) {
    found.push(`${draft.items.length} voce/i o portata/e utili`);
  }

  if (draft.notes) {
    found.push("note operative recuperate dal file");
  }

  return uniqueStrings(found, MAX_LIST_ITEMS);
}

function collectFoundFromExcel(
  excelResult?: NormalizeRestaurantExcelResult | null,
): string[] {
  if (!excelResult?.ok || !excelResult.candidates.length) return [];

  const found: string[] = [];

  found.push(`${excelResult.candidates.length} foglio/i Excel utile/i`);

  const kinds = uniqueStrings(
    excelResult.candidates
      .map((candidate) => candidate.probableKind)
      .filter((kind) => kind !== "unknown"),
    6,
  );

  if (kinds.length) {
    found.push(`tipi probabili nei fogli: ${kinds.join(", ")}`);
  }

  const rows = excelResult.candidates.reduce(
    (total, candidate) => total + candidate.rows.length,
    0,
  );

  if (rows > 0) found.push(`${rows} riga/e Excel strutturate`);

  const priceColumns = uniqueStrings(
    excelResult.candidates.flatMap((candidate) => candidate.signals.priceColumns),
    8,
  );

  if (priceColumns.length) {
    found.push(`colonne prezzo: ${priceColumns.join(", ")}`);
  }

  const adultColumns = uniqueStrings(
    excelResult.candidates.flatMap(
      (candidate) => candidate.signals.adultPriceColumns,
    ),
    6,
  );

  const childColumns = uniqueStrings(
    excelResult.candidates.flatMap(
      (candidate) => candidate.signals.childPriceColumns,
    ),
    6,
  );

  if (adultColumns.length) {
    found.push(`colonne adulti: ${adultColumns.join(", ")}`);
  }

  if (childColumns.length) {
    found.push(`colonne bambini: ${childColumns.join(", ")}`);
  }

  return uniqueStrings(found, MAX_LIST_ITEMS);
}

function collectMissing(draft: ExtractedEventMenuDraft | null): string[] {
  if (!draft) return [];

  return uniqueStrings(draft.missingFields, MAX_LIST_ITEMS);
}

function collectWarnings(args: {
  parsedFile: ParsedRestaurantFile;
  classification: RestaurantDocumentClassification;
  draft: ExtractedEventMenuDraft | null;
  excelResult?: NormalizeRestaurantExcelResult | null;
}): string[] {
  return uniqueStrings(
    [
      ...args.parsedFile.warnings,
      ...args.classification.warnings,
      ...(args.draft?.warnings ?? []),
      ...(args.excelResult?.warnings ?? []),
    ],
    MAX_WARNING_ITEMS,
  );
}

function excelNeedsSplit(
  excelResult?: NormalizeRestaurantExcelResult | null,
): boolean {
  if (!excelResult?.ok) return false;

  if (excelResult.candidates.length > 1) return true;

  const first = excelResult.candidates[0];
  if (!first) return false;

  const packageColumns = first.signals.packageColumns.length > 0;
  const manyRows = first.rows.length >= 12;
  const eventMenuOrGrid =
    first.probableKind === "event_menu" || first.probableKind === "price_list";

  return packageColumns && manyRows && eventMenuOrGrid;
}

function buildSuggestedActions(args: {
  classification: RestaurantDocumentClassification;
  draft: ExtractedEventMenuDraft | null;
  excelResult?: NormalizeRestaurantExcelResult | null;
}): EventMenuImportSuggestedAction[] {
  const actions: EventMenuImportSuggestedAction[] = [];

  const hasDraft = Boolean(args.draft);

  if (excelNeedsSplit(args.excelResult)) {
    actions.push("split_into_multiple_menus");
  }

  if (hasDraft) {
    actions.push("edit_before_save");

    if (
      args.classification.kind === "event_menu" &&
      args.classification.confidence !== "low" &&
      (args.draft?.items.length ?? 0) > 0
    ) {
      actions.push("save_to_event_menus");
    }

    actions.push("rewrite_for_customer");
    actions.push("use_for_quote");
    actions.push("whatsapp_version");
  } else {
    actions.push("summary_only");
  }

  if (!actions.includes("edit_before_save") && hasDraft) {
    actions.unshift("edit_before_save");
  }

  actions.push("cancel");

  return uniqueActions(actions);
}

function uniqueActions(
  actions: EventMenuImportSuggestedAction[],
): EventMenuImportSuggestedAction[] {
  const seen = new Set<EventMenuImportSuggestedAction>();
  const output: EventMenuImportSuggestedAction[] = [];

  for (const action of actions) {
    if (seen.has(action)) continue;
    seen.add(action);
    output.push(action);
  }

  return output.slice(0, 8);
}

function buildOperationalAdvice(args: {
  classification: RestaurantDocumentClassification;
  draft: ExtractedEventMenuDraft | null;
  missing: string[];
  excelResult?: NormalizeRestaurantExcelResult | null;
  tone: ReviewTone;
}): string {
  const { classification, draft, missing, excelResult, tone } = args;

  if (!draft) {
    return "Io non lo salverei ancora. Prima chiarirei che tipo di materiale è e cosa vuoi farne.";
  }

  if (excelNeedsSplit(excelResult)) {
    return "Io prima dividerei il contenuto in basi separate, così non rischiamo di trasformare un listino unico in un menu confuso.";
  }

  if (classification.kind === "event_menu" && missing.length === 0) {
    if (tone === "premium") {
      return "Io lo salverei come base menu eventi e poi preparerei una versione più elegante per il cliente, pulita e pronta da inviare.";
    }

    return "Io lo salverei come base menu eventi: è abbastanza completo e può diventare riutilizzabile nei preventivi.";
  }

  if (classification.kind === "event_menu" && missing.length > 0) {
    return `Io lo terrei come bozza buona, ma prima di salvarlo completerei ${missing
      .slice(0, 3)
      .join(", ")}. Così evitiamo una proposta bella ma zoppa.`;
  }

  if (classification.kind === "event_quote") {
    return "Io non lo salverei subito come menu standard. Lo userei prima come base preventivo, controllando prezzi, condizioni e parti da non mostrare al cliente.";
  }

  if (
    classification.kind === "price_list" ||
    classification.kind === "excel_price_grid"
  ) {
    return "Io lo tratterei come listino di lavoro: utile per costruire menu e preventivi, ma da sistemare prima di mandarlo al cliente.";
  }

  if (
    classification.kind === "wine_list" ||
    classification.kind === "beverage_list"
  ) {
    return "Io lo userei come allegato o sezione bevande, non come menu principale. Può completare una proposta evento già pronta.";
  }

  return "Io lo rivedrei prima di salvarlo: c’è materiale utile, ma va ordinato meglio.";
}

function formatBulletList(items: string[], emptyText: string): string[] {
  if (!items.length) return [`- ${emptyText}`];
  return items.map((item) => `- ${item}`);
}

function buildDraftBlock(draft: ExtractedEventMenuDraft): string[] {
  const lines = [
    `**Nome bozza:** ${draft.name}`,
    `**Adatto per:** ${draft.target}`,
    `**Prezzo adulto:** ${formatEuro(draft.adultPrice)}`,
    `**Prezzo bambino:** ${formatEuro(draft.childPrice)}`,
  ];

  if (draft.sections.length) {
    lines.push(
      "",
      "**Sezioni riconosciute:**",
      ...draft.sections.slice(0, 8).map((section) => {
        const preview = section.items.slice(0, 3).join(", ");
        return `- ${section.title}${preview ? `: ${preview}` : ""}`;
      }),
    );
  } else if (draft.items.length) {
    lines.push(
      "",
      "**Prime voci utili:**",
      ...draft.items.slice(0, 8).map((item) => `- ${item}`),
    );
  }

  return lines;
}

function buildExcelBlock(
  candidates: NormalizedExcelMenuCandidate[],
): string[] {
  if (!candidates.length) return [];

  const lines = ["**Lettura Excel:**"];

  for (const candidate of candidates.slice(0, 5)) {
    const bits = [
      `${candidate.sheetName}`,
      `${candidate.rows.length} righe utili`,
      candidate.probableKind !== "unknown"
        ? `tipo probabile: ${candidate.probableKind}`
        : "",
      candidate.signals.priceColumns.length
        ? `prezzi: ${candidate.signals.priceColumns.join(", ")}`
        : "",
    ].filter(Boolean);

    lines.push(`- ${bits.join(" · ")}`);
  }

  if (candidates.length > 5) {
    lines.push(`- Altri ${candidates.length - 5} foglio/i da controllare.`);
  }

  return lines;
}

function buildActionText(actions: EventMenuImportSuggestedAction[]): string[] {
  return actions.map((action) => `- ${actionLabel(action)}`);
}

function buildSummary(args: {
  classification: RestaurantDocumentClassification;
  draft: ExtractedEventMenuDraft | null;
  found: string[];
  missing: string[];
}): string {
  const label = classificationKindLabel(args.classification.kind);

  if (!args.draft) {
    return `Ho letto il file e lo classificherei come: ${label}. Non ho però abbastanza elementi per preparare una bozza menu affidabile.`;
  }

  const foundText = args.found.length
    ? args.found.slice(0, 4).join("; ")
    : "alcuni contenuti utili";
  const missingText = args.missing.length
    ? ` Da completare: ${args.missing.slice(0, 4).join(", ")}.`
    : " Non vedo mancanze importanti nella prima lettura.";

  return `Ho letto il file e lo classificherei come: ${label}. Ho trovato ${foundText}.${missingText}`;
}

function buildAnswer(args: {
  parsedFile: ParsedRestaurantFile;
  classification: RestaurantDocumentClassification;
  draft: ExtractedEventMenuDraft | null;
  found: string[];
  missing: string[];
  warnings: string[];
  actions: EventMenuImportSuggestedAction[];
  operationalAdvice: string;
  excelResult?: NormalizeRestaurantExcelResult | null;
  tone: ReviewTone;
}): string {
  const lines: string[] = [];

  lines.push("Ho letto il file.");
  lines.push("");

  const fileName = safeText(args.parsedFile.fileName, 180);
  if (fileName) {
    lines.push(`**File:** ${fileName}`);
  }

  lines.push(kindIntro(args.classification));
  lines.push("");

  lines.push("**Cosa ho trovato:**");
  lines.push(
    ...formatBulletList(
      args.found,
      "ho trovato contenuto utile, ma non abbastanza ordinato da leggerlo come menu completo",
    ),
  );

  if (args.excelResult?.ok) {
    const excelBlock = buildExcelBlock(args.excelResult.candidates);
    if (excelBlock.length) {
      lines.push("", ...excelBlock);
    }
  }

  if (args.draft) {
    lines.push("", "**Bozza preparata:**");
    lines.push(...buildDraftBlock(args.draft));
  }

  lines.push("", "**Da completare o controllare:**");
  lines.push(
    ...formatBulletList(
      args.missing,
      "non vedo campi obbligatori mancanti nella prima lettura",
    ),
  );

  if (args.warnings.length) {
    lines.push("", "**Attenzioni:**");
    lines.push(...args.warnings.slice(0, MAX_WARNING_ITEMS).map((warning) => `- ${warning}`));
  }

  lines.push("", "**Il mio consiglio:**");
  lines.push(args.operationalAdvice);

  if (args.tone === "premium" && args.draft) {
    lines.push(
      "",
      "Prima di mandarlo al cliente, io lo riscriverei in una forma più elegante: poche parole giuste, portate ordinate e condizioni chiare. La sostanza c’è, ora va vestita bene.",
    );
  }

  lines.push("", "**Cosa vuoi fare ora?**");
  lines.push(...buildActionText(args.actions));

  return lines.join("\n").trim();
}

export function buildEventMenuImportReview(
  input: BuildEventMenuImportReviewInput,
): EventMenuImportReview {
  const tone = input.tone ?? "balanced";
  const draft = input.draftResult.draft;

  if (!input.parsedFile.ok) {
    const warnings = uniqueStrings(
      [...input.parsedFile.warnings, ...input.classification.warnings],
      MAX_WARNING_ITEMS,
    );

    const error =
      input.parsedFile.error ||
      input.draftResult.error ||
      "Non riesco a leggere bene questo file.";

    const answer = [
      "Non riesco a leggere bene questo file.",
      "",
      `**Problema:** ${error}`,
      "",
      "**Cosa puoi fare:**",
      "- caricare un PDF testuale, non una scansione fotografica",
      "- caricare un DOCX leggibile",
      "- caricare un Excel con righe e colonne chiare",
      "- oppure incollarmi il contenuto in chat e lo sistemo io",
    ].join("\n");

    return {
      ok: false,
      answer,
      summary: error,
      found: [],
      missing: [],
      warnings,
      suggestedActions: ["summary_only", "cancel"],
      operationalAdvice:
        "Io non procederei con il salvataggio. Prima serve un file leggibile.",
      error,
    };
  }

  const found = uniqueStrings(
    [
      ...(draft ? collectFoundFromDraft(draft) : []),
      ...collectFoundFromExcel(input.excelResult),
    ],
    MAX_LIST_ITEMS,
  );

  const missing = collectMissing(draft);

  const warnings = collectWarnings({
    parsedFile: input.parsedFile,
    classification: input.classification,
    draft,
    excelResult: input.excelResult ?? null,
  });

  const actions = buildSuggestedActions({
    classification: input.classification,
    draft,
    excelResult: input.excelResult ?? null,
  });

  const operationalAdvice = buildOperationalAdvice({
    classification: input.classification,
    draft,
    missing,
    excelResult: input.excelResult ?? null,
    tone,
  });

  const summary = buildSummary({
    classification: input.classification,
    draft,
    found,
    missing,
  });

  const answer = buildAnswer({
    parsedFile: input.parsedFile,
    classification: input.classification,
    draft,
    found,
    missing,
    warnings,
    actions,
    operationalAdvice,
    excelResult: input.excelResult ?? null,
    tone,
  });

  return {
    ok: true,
    answer,
    summary,
    found,
    missing,
    warnings,
    suggestedActions: actions,
    operationalAdvice,
  };
}