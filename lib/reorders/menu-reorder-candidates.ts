export type ReorderDepartmentKey =
  | "kitchen"
  | "pizzeria"
  | "bar"
  | "dining"
  | "shared";

export type ReorderCandidateInputItem = {
  name?: unknown;
  note?: unknown;
  price?: unknown;
  tags?: unknown;
};

export type ReorderCandidateInputSection = {
  title?: unknown;
  items?: unknown;
};

export type ReorderItemCandidate = {
  departmentKey: ReorderDepartmentKey;
  departmentLabel: string;
  itemLabel: string;
  itemSource: string;
  confidence: "high" | "medium";
  reason: string;
};

const DEPARTMENT_LABELS: Record<ReorderDepartmentKey, string> = {
  kitchen: "Cucina",
  pizzeria: "Pizzeria",
  bar: "Bar",
  dining: "Sala",
  shared: "Ingredienti comuni",
};

const PREPARED_DISH_HINTS = [
  "alla",
  "allo",
  "alle",
  "su ",
  "dello chef",
  "del giorno",
  "agli agrumi",
  "al ragu",
  "al ragù",
  "in salsa",
  "al forno",
  "alla catalana",
  "alla brace",
  "saltato",
  "saltata",
  "marinato",
  "marinata",
  "mantecato",
  "mantecata",
  "gratin",
  "vellutina",
  "saute",
  "sautè",
  "zuppa",
  "crema",
  "filetto",
  "trancio",
  "costata",
  "contorno",
  "trofie",
  "fregola",
  "risotto",
  "gnocchi",
  "ravioli",
  "spaghetti",
  "linguine",
  "tagliata",
  "tagliere",
  "frittura",
  "fritto",
  "fritta",
  "chips",
  "crostini",
  "petali",
  "selezione",
  "coni",
  "persone",
  "schiacciata",
  "insalata di",
  "glutine",
  "molluschi",
  "crostacei",
  "cheesecake",
  "panna cotta",
  "tiramisu",
  "tiramisù",
];

const SUPPLY_CONTEXT_HINTS = [
  "kg",
  "lt",
  "pz",
  "cartone",
  "cartoni",
  "cassa",
  "casse",
  "busta",
  "buste",
  "scatola",
  "scatole",
  "confezione",
  "materia prima",
  "ingredienti",
  "dispensa",
  "fornitura",
  "riordino",
  "listino",
];

const RULES: Array<{
  key: ReorderDepartmentKey;
  reason: string;
  hints: string[];
}> = [
  {
    key: "shared",
    reason: "ingrediente usato da cucina e pizzeria",
    hints: [
      "farina",
      "lievito",
      "mozzarella",
      "fiordilatte",
      "pomodoro",
      "pelati",
      "passata",
      "olio",
      "sale",
      "origano",
      "basilico",
      "uova",
      "burro",
    ],
  },
  {
    key: "pizzeria",
    reason: "articolo tipico pizzeria",
    hints: [
      "impasto",
      "semola",
      "pinsa",
      "base pizza",
      "cartoni pizza",
      "pale pizza",
      "forno pizza",
      "cornicione",
      "bufala",
      "salame piccante",
      "wurstel",
    ],
  },
  {
    key: "bar",
    reason: "articolo bar o bevande",
    hints: [
      "acqua",
      "bibita",
      "bibite",
      "coca",
      "cola",
      "fanta",
      "sprite",
      "tonica",
      "birra",
      "vino",
      "vini",
      "prosecco",
      "gin",
      "vodka",
      "rum",
      "whisky",
      "amaro",
      "liquore",
      "caffe",
      "caffè",
      "capsule",
      "zucchero",
    ],
  },
  {
    key: "dining",
    reason: "materiale sala o servizio",
    hints: [
      "tovaglioli",
      "tovaglie",
      "posate",
      "bicchieri",
      "calici",
      "piatti monouso",
      "cannucce",
      "runner",
      "sapone bagno",
      "carta bagno",
      "carta mani",
      "detergente sala",
    ],
  },
  {
    key: "kitchen",
    reason: "materia prima cucina",
    hints: [
      "pasta",
      "riso",
      "carne",
      "manzo",
      "pollo",
      "maiale",
      "agnello",
      "pesce",
      "tonno",
      "salmone",
      "gamberi",
      "cozze",
      "vongole",
      "calamari",
      "verdure",
      "patate",
      "insalata",
      "panna",
      "formaggio",
      "parmigiano",
      "pecorino",
    ],
  },
];

function safeText(value: unknown, max = 300) {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalize(value: unknown) {
  return safeText(value, 500)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasHint(text: string, hints: string[]) {
  return hints.some((hint) => {
    const cleanHint = normalize(hint);
    return cleanHint ? text.includes(cleanHint) : false;
  });
}

function looksPreparedDish(text: string) {
  return hasHint(text, PREPARED_DISH_HINTS);
}

function wordCount(value: string) {
  return normalize(value).split(" ").filter(Boolean).length;
}

function hasSupplyContext(text: string) {
  return hasHint(text, SUPPLY_CONTEXT_HINTS);
}

function normalizeItemLabel(value: unknown) {
  return safeText(value, 120)
    .replace(/[🐙🥔🍋🦪🐚🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱🥜🫘🥬🟡🧂🫛]/gu, "")
    .replace(/\([^)]*\d{1,4}(?:[,.]\d{1,2})?\s*€[^)]*\)/g, "")
    .replace(/€\s*\d{1,4}(?:[,.]\d{1,2})?/g, "")
    .replace(/\b\d{1,4}(?:[,.]\d{1,2})?\s*€\b/g, "")
    .replace(/\b\d{1,4}(?:[,.]\d{1,2})\b/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function sectionBias(sectionTitle: string): ReorderDepartmentKey | null {
  const text = normalize(sectionTitle);

  if (hasHint(text, ["pizzeria", "pizza", "pizze"])) return "pizzeria";
  if (hasHint(text, ["bevande", "vini", "cocktail", "bar", "caffetteria"])) {
    return "bar";
  }
  if (hasHint(text, ["sala", "servizio", "monouso", "tovagliato"])) return "dining";
  if (hasHint(text, ["cucina", "ingredienti", "dispensa", "materie prime"])) {
    return "kitchen";
  }

  return null;
}

function classifyCandidate(args: {
  label: string;
  sectionTitle: string;
  itemText: string;
  kind: string;
}): ReorderItemCandidate | null {
  const label = normalizeItemLabel(args.label);
  const text = normalize([args.sectionTitle, args.itemText, label].join(" "));
  const biased = sectionBias(args.sectionTitle);
  const kindAllowsList =
    args.kind === "price list" ||
    args.kind === "price_list" ||
    args.kind === "wine" ||
    args.kind === "beverage" ||
    args.kind === "cocktail";

  if (!label || label.length < 3 || !/\p{L}/u.test(label)) return null;
  if (label.includes("=") || label.includes(":")) return null;
  if (looksPreparedDish(text)) return null;

  for (const rule of RULES) {
    if (!hasHint(text, rule.hints)) continue;
    if (
      (rule.key === "kitchen" || rule.key === "pizzeria" || rule.key === "shared") &&
      (!hasSupplyContext(text) || wordCount(label) > 4)
    ) {
      return null;
    }
    if (rule.key === "bar" && !kindAllowsList && biased !== "bar") return null;
    if (rule.key === "dining" && !hasSupplyContext(text) && biased !== "dining") return null;

    return {
      departmentKey: rule.key,
      departmentLabel: DEPARTMENT_LABELS[rule.key],
      itemLabel: label,
      itemSource: safeText(args.sectionTitle, 120) || "Listino",
      confidence: rule.key === biased ? "high" : "medium",
      reason: rule.reason,
    };
  }

  if (!biased) return null;
  if (biased !== "bar" && biased !== "dining") return null;
  if (!kindAllowsList && !hasSupplyContext(text)) return null;
  if (wordCount(label) > 4) return null;

  return {
    departmentKey: biased,
    departmentLabel: DEPARTMENT_LABELS[biased],
    itemLabel: label,
    itemSource: safeText(args.sectionTitle, 120) || "Listino",
    confidence: "medium",
    reason: "coerente con la sezione del listino",
  };
}

export function inferReorderCandidatesFromMenu(args: {
  kind?: unknown;
  sections?: unknown;
}): ReorderItemCandidate[] {
  const kind = normalize(args.kind);
  const sections = Array.isArray(args.sections) ? args.sections : [];
  const out: ReorderItemCandidate[] = [];
  const seen = new Set<string>();

  for (const rawSection of sections) {
    const section = rawSection as ReorderCandidateInputSection;
    const sectionTitle = safeText(section?.title, 120);
    const items = Array.isArray(section?.items) ? section.items : [];

    for (const rawItem of items) {
      const item = rawItem as ReorderCandidateInputItem;
      const label = safeText(item?.name ?? rawItem, 160);
      const itemText = [
        label,
        item?.note,
        item?.price,
        Array.isArray(item?.tags) ? item.tags.join(" ") : "",
      ].join(" ");
      const candidate = classifyCandidate({
        label,
        sectionTitle,
        itemText,
        kind,
      });

      if (!candidate) continue;

      const key = `${candidate.departmentKey}|${normalize(candidate.itemLabel)}`;
      if (seen.has(key)) continue;

      seen.add(key);
      out.push(candidate);
    }
  }

  return out.slice(0, 120);
}

export function groupReorderCandidates(candidates: ReorderItemCandidate[]) {
  return (Object.keys(DEPARTMENT_LABELS) as ReorderDepartmentKey[])
    .map((key) => ({
      key,
      label: DEPARTMENT_LABELS[key],
      items: candidates.filter((candidate) => candidate.departmentKey === key),
    }))
    .filter((group) => group.items.length > 0);
}
