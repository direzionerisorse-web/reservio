import type {
  ExcelEventMenuDraftCandidate,
  ExcelEventMenuSplitAction,
  ExcelEventMenuSplitResult,
  ExcelEventMenuSplitStrategy,
} from "./split-excel-event-menus.server";

export type EventMenuReviewPageAction =
  | "create_separate_menus"
  | "choose_which_to_save"
  | "merge_into_one_menu"
  | "keep_as_price_list"
  | "review_manually"
  | "cancel";

export type EventMenuReviewPageCandidate = {
  id: string;
  title: string;
  subtitle: string;
  sourceSheetName: string;
  sourceGroupLabel: string;
  confidence: "high" | "medium" | "low";
  rowCount: number;
  adultPrice: number;
  childPrice: number;
  target: string;
  previewItems: string[];
  missingFields: string[];
  warnings: string[];
  recommended: boolean;
  selected: boolean;
};

export type EventMenuReviewPagePayload = {
  title: string;
  subtitle: string;
  fileName: string;
  strategy: ExcelEventMenuSplitStrategy;
  candidates: EventMenuReviewPageCandidate[];
  warnings: string[];
  actions: EventMenuReviewPageAction[];
  primaryAction: EventMenuReviewPageAction;
  source: "excel_event_menu_split";
  createdAt: string;
};

type BuildEventMenuReviewPagePayloadInput = {
  splitResult: ExcelEventMenuSplitResult;
  fileName: string;
  preselect?: "recommended" | "all" | "none";
};

const MAX_CANDIDATES = 24;
const MAX_PREVIEW_ITEMS = 12;
const MAX_WARNINGS = 12;
const MAX_MISSING_FIELDS = 12;

function safeText(value: unknown, max = 500): string {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function safeNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) return fallback;

  return Math.round(parsed * 100) / 100;
}

function normalizeAction(
  action: ExcelEventMenuSplitAction,
): EventMenuReviewPageAction {
  return action;
}

function uniqueActions(
  actions: EventMenuReviewPageAction[],
): EventMenuReviewPageAction[] {
  const seen = new Set<EventMenuReviewPageAction>();
  const output: EventMenuReviewPageAction[] = [];

  for (const action of actions) {
    if (seen.has(action)) continue;

    seen.add(action);
    output.push(action);
  }

  if (!seen.has("cancel")) {
    output.push("cancel");
  }

  return output.slice(0, 8);
}

function shouldSelectCandidate(args: {
  candidate: ExcelEventMenuDraftCandidate;
  preselect: "recommended" | "all" | "none";
}) {
  if (args.preselect === "all") return true;
  if (args.preselect === "none") return false;

  return args.candidate.ui.recommended;
}

function normalizeCandidate(args: {
  candidate: ExcelEventMenuDraftCandidate;
  preselect: "recommended" | "all" | "none";
}): EventMenuReviewPageCandidate {
  const draft = args.candidate.draft;

  return {
    id: safeText(args.candidate.id, 140) || safeText(draft.name, 140),
    title: safeText(args.candidate.title, 180) || safeText(draft.name, 180),
    subtitle:
      safeText(args.candidate.subtitle, 260) ||
      [
        safeText(draft.target, 120),
        draft.adultPrice > 0 ? `adulto ${draft.adultPrice} €` : "",
        draft.childPrice > 0 ? `bambino ${draft.childPrice} €` : "",
        `${args.candidate.rowCount} righe`,
      ]
        .filter(Boolean)
        .join(" · "),
    sourceSheetName:
      safeText(args.candidate.sourceSheetName, 140) || "Foglio Excel",
    sourceGroupLabel:
      safeText(args.candidate.sourceGroupLabel, 140) ||
      safeText(args.candidate.title, 140) ||
      "Gruppo",
    confidence: args.candidate.confidence,
    rowCount: Math.max(0, Math.round(safeNumber(args.candidate.rowCount))),
    adultPrice: safeNumber(draft.adultPrice),
    childPrice: safeNumber(draft.childPrice),
    target: safeText(draft.target, 180) || "Evento su misura",
    previewItems: args.candidate.ui.previewItems
      .map((item) => safeText(item, 220))
      .filter(Boolean)
      .slice(0, MAX_PREVIEW_ITEMS),
    missingFields: args.candidate.ui.missingFields
      .map((field) => safeText(field, 140))
      .filter(Boolean)
      .slice(0, MAX_MISSING_FIELDS),
    warnings: args.candidate.warnings
      .map((warning) => safeText(warning, 220))
      .filter(Boolean)
      .slice(0, MAX_WARNINGS),
    recommended: Boolean(args.candidate.ui.recommended),
    selected: shouldSelectCandidate({
      candidate: args.candidate,
      preselect: args.preselect,
    }),
  };
}

function normalizeWarnings(
  splitResult: ExcelEventMenuSplitResult,
): string[] {
  const warnings = [
    ...splitResult.warnings,
    ...splitResult.candidates.flatMap((candidate) => candidate.warnings),
  ];

  const seen = new Set<string>();
  const output: string[] = [];

  for (const raw of warnings) {
    const warning = safeText(raw, 220);
    const key = warning.toLowerCase();

    if (!warning || seen.has(key)) continue;

    seen.add(key);
    output.push(warning);

    if (output.length >= MAX_WARNINGS) break;
  }

  return output;
}

export function buildEventMenuReviewPagePayload(
  input: BuildEventMenuReviewPagePayloadInput,
): EventMenuReviewPagePayload {
  const preselect = input.preselect ?? "recommended";

  const candidates = input.splitResult.candidates
    .slice(0, MAX_CANDIDATES)
    .map((candidate) =>
      normalizeCandidate({
        candidate,
        preselect,
      }),
    );

  const actions = uniqueActions(
    input.splitResult.actions.map((action) => normalizeAction(action)),
  );

  const primaryAction =
    normalizeAction(input.splitResult.ui.primaryAction) ||
    actions[0] ||
    "review_manually";

  return {
    title: safeText(input.splitResult.title, 180) || "Revisione import menu",
    subtitle:
      safeText(input.splitResult.subtitle, 280) ||
      "Controlla le bozze trovate prima di salvarle.",
    fileName: safeText(input.fileName, 220) || "File importato",
    strategy: input.splitResult.strategy,
    candidates,
    warnings: normalizeWarnings(input.splitResult),
    actions,
    primaryAction,
    source: "excel_event_menu_split",
    createdAt: new Date().toISOString(),
  };
}

export function buildEventMenuReviewPageHref(): string {
  return "/admin/events/menus/import-review";
}

export function buildEventMenuReviewPageOpenInstruction(
  payload: EventMenuReviewPagePayload,
): {
  href: string;
  localStorageKey: string;
  localStorageValue: string;
} {
  return {
    href: buildEventMenuReviewPageHref(),
    localStorageKey: "wepax:event-menu-import-review:v1",
    localStorageValue: JSON.stringify(payload),
  };
}