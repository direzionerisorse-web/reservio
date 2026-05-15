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
  destination: "event_menus" | "restaurant_menu";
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
const EVENT_MENU_REVIEW_STORAGE_KEY = "wepax:event-menu-import-review:v1";
const RESTAURANT_MENU_REVIEW_STORAGE_KEY = "wepax:restaurant-menu-import-review:v1";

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

function normalizeForContext(value: unknown): string {
  return safeText(value, 1_800)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(value: unknown, hints: string[]): boolean {
  const text = normalizeForContext(value);

  return hints.some((hint) => {
    const normalizedHint = normalizeForContext(hint);
    return normalizedHint ? text.includes(normalizedHint) : false;
  });
}

function isServiceMenuCandidate(candidate: ExcelEventMenuDraftCandidate) {
  const draft = candidate.draft;

  return hasAny(
    [
      candidate.title,
      candidate.subtitle,
      candidate.sourceSheetName,
      candidate.sourceGroupLabel,
      draft.name,
      draft.target,
      draft.notes,
      draft.sourceKind,
      ...draft.items,
      ...draft.missingFields,
      ...draft.warnings,
    ].join(" "),
    [
      "menu a la carte",
      "menu alla carta",
      "a la carte",
      "alla carta",
      "carta vini",
      "wine list",
      "cocktail",
      "aperitivi",
      "caffetteria",
      "listino",
      "prezzi sulle singole voci",
      "wine_list",
      "beverage_list",
      "price_list",
    ],
  );
}

function normalizeMissingFields(args: {
  fields: string[];
  isServiceMenu: boolean;
}): string[] {
  const seen = new Set<string>();
  const output: string[] = [];

  for (const raw of args.fields) {
    let field = safeText(raw, 140);
    const normalized = normalizeForContext(field);

    if (
      args.isServiceMenu &&
      (normalized === "prezzo adulto" ||
        normalized === "prezzo bambino" ||
        normalized.includes("prezzo adulto da confermare") ||
        normalized.includes("prezzo bambino da confermare"))
    ) {
      field = "prezzi sulle singole voci";
    }

    const key = normalizeForContext(field);
    if (!field || seen.has(key)) continue;

    seen.add(key);
    output.push(field);
  }

  return output.slice(0, MAX_MISSING_FIELDS);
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
  isServiceMenu: boolean;
}) {
  if (args.isServiceMenu) return false;
  if (args.preselect === "all") return true;
  if (args.preselect === "none") return false;

  return args.candidate.ui.recommended;
}

function normalizeCandidate(args: {
  candidate: ExcelEventMenuDraftCandidate;
  preselect: "recommended" | "all" | "none";
}): EventMenuReviewPageCandidate {
  const draft = args.candidate.draft;
  const isServiceMenu = isServiceMenuCandidate(args.candidate);
  const previewLimit = isServiceMenu ? 36 : MAX_PREVIEW_ITEMS;

  return {
    id: safeText(args.candidate.id, 140) || safeText(draft.name, 140),
    title: safeText(args.candidate.title, 180) || safeText(draft.name, 180),
    subtitle: isServiceMenu
      ? [
          "Carta del locale",
          "prezzi sulle singole voci",
          `${args.candidate.rowCount} righe`,
        ]
          .filter(Boolean)
          .join(" · ")
      : safeText(args.candidate.subtitle, 260) ||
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
    target: isServiceMenu
      ? "Menu à la carte / servizio ristorante"
      : safeText(draft.target, 180) || "Evento su misura",
    previewItems: args.candidate.ui.previewItems
      .map((item) => safeText(item, 220))
      .filter(Boolean)
      .slice(0, previewLimit),
    missingFields: normalizeMissingFields({
      fields: args.candidate.ui.missingFields,
      isServiceMenu,
    }),
    warnings: args.candidate.warnings
      .map((warning) => safeText(warning, 220))
      .filter(Boolean)
      .slice(0, MAX_WARNINGS),
    recommended: Boolean(args.candidate.ui.recommended),
    selected: shouldSelectCandidate({
      candidate: args.candidate,
      preselect: args.preselect,
      isServiceMenu,
    }),
  };
}

function isMostlyServiceMenu(candidates: EventMenuReviewPageCandidate[]) {
  if (!candidates.length) return false;

  const serviceCount = candidates.filter((candidate) =>
    hasAny(
      [
        candidate.subtitle,
        candidate.target,
        ...candidate.missingFields,
        ...candidate.previewItems,
      ].join(" "),
      [
        "carta del locale",
        "menu a la carte",
        "menu alla carta",
        "servizio ristorante",
        "carta vini",
        "listino",
        "prezzi sulle singole voci",
      ],
    ),
  ).length;

  return serviceCount >= Math.ceil(candidates.length / 2);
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
  const mostlyServiceMenu = isMostlyServiceMenu(candidates);

  const actions = mostlyServiceMenu
    ? uniqueActions(["keep_as_price_list", "review_manually", "cancel"])
    : uniqueActions(
        input.splitResult.actions.map((action) => normalizeAction(action)),
      );

  const primaryAction =
    (mostlyServiceMenu
      ? "keep_as_price_list"
      : normalizeAction(input.splitResult.ui.primaryAction)) ||
    actions[0] ||
    "review_manually";

  return {
    title: mostlyServiceMenu
      ? "Carta del locale da controllare"
      : safeText(input.splitResult.title, 180) || "Revisione import menu",
    subtitle: mostlyServiceMenu
      ? "Questa non sembra una proposta eventi completa. Controlla voci e prezzi, poi tienila separata dai menu eventi."
      : safeText(input.splitResult.subtitle, 280) ||
        "Controlla le bozze trovate prima di salvarle.",
    fileName: safeText(input.fileName, 220) || "File importato",
    strategy: input.splitResult.strategy,
    destination: mostlyServiceMenu ? "restaurant_menu" : "event_menus",
    candidates,
    warnings: normalizeWarnings(input.splitResult),
    actions,
    primaryAction,
    source: "excel_event_menu_split",
    createdAt: new Date().toISOString(),
  };
}

export function buildEventMenuReviewPageHref(
  payload?: Pick<EventMenuReviewPagePayload, "destination"> | null,
): string {
  if (payload?.destination === "restaurant_menu") {
    return "/admin/menu/import-review";
  }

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
    href: buildEventMenuReviewPageHref(payload),
    localStorageKey:
      payload.destination === "restaurant_menu"
        ? RESTAURANT_MENU_REVIEW_STORAGE_KEY
        : EVENT_MENU_REVIEW_STORAGE_KEY,
    localStorageValue: JSON.stringify(payload),
  };
}
