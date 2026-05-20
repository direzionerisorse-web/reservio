import type { RestaurantDocumentClassification } from "./classify-restaurant-document.server";
import type {
  NormalizedExcelMenuCandidate,
  NormalizedExcelRow,
  NormalizeRestaurantExcelResult,
} from "./normalize-restaurant-excel.server";
import type { ParsedRestaurantFile } from "./parse-restaurant-file.server";
import {
  extractRestaurantMenuLineDetailsFromText,
  extractRestaurantMenuLinesFromText,
} from "./extract-restaurant-menu-lines.server";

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
const MAX_ITEMS = 180;
const MAX_SECTION_ITEMS = 80;

const SECTION_ALIASES: Array<{
  title: string;
  hints: string[];
}> = [
  {
    title: "Cucina di Mare",
    hints: [
      "cucina di mare",
      "la nostra cucina di mare",
      "mare",
      "pesce",
      "crudité di mare",
      "crudite di mare",
      "crudi di mare",
      "seafood",
    ],
  },
  {
    title: "Cucina di Terra",
    hints: [
      "cucina di terra",
      "la nostra cucina di terra",
      "terra",
      "carne",
      "griglia",
      "brace",
      "meat",
    ],
  },
  {
    title: "Antipasti",
    hints: [
      "antipasto",
      "antipasti",
      "antipasti di mare",
      "antipasti di terra",
      "entrée",
      "entree",
      "starter",
      "starters",
      "appetizer",
      "appetizers",
      "aperitivo",
      "aperitivi",
      "apetizier",
      "appetizier",
      "stuzzichini",
      "sfizi",
      "sfiziosità",
      "sfiziosita",
      "finger food",
      "amuse bouche",
      "amuse-bouche",
      "benvenuto dello chef",
      "welcome food",
    ],
  },
  {
    title: "Taglieri e Condivisione",
    hints: [
      "tagliere",
      "taglieri",
      "salumi",
      "formaggi",
      "selezione formaggi",
      "board",
      "sharing",
      "sharing plate",
      "da condividere",
      "condivisione",
      "plateau",
      "gran plateau",
      "platter",
    ],
  },
  {
    title: "Buffet",
    hints: [
      "buffet",
      "buffet freddo",
      "buffet caldo",
      "isole buffet",
      "isola buffet",
      "angolo buffet",
      "standing buffet",
      "apericena",
      "aperitivo rinforzato",
      "coffee break",
      "break",
      "welcome buffet",
    ],
  },
  {
    title: "Tapas e Assaggi",
    hints: [
      "tapas",
      "pinchos",
      "pintxos",
      "assaggi",
      "assaggini",
      "degustazione",
      "degustazioni",
      "piccoli assaggi",
      "mini porzioni",
      "mini burger",
      "mini bun",
      "cicchetti",
      "bocconi",
      "bites",
    ],
  },
  {
    title: "Primi",
    hints: [
      "primo",
      "primi",
      "primi piatti",
      "pasta",
      "paste",
      "risotto",
      "risotti",
      "fregola",
      "gnocchi",
      "ravioli",
      "culurgiones",
      "lasagna",
      "lasagne",
      "spaghetti",
      "linguine",
      "trofie",
      "tagliatelle",
      "paccheri",
      "orecchiette",
      "riso",
      "noodles",
    ],
  },
  {
    title: "Secondi",
    hints: [
      "secondo",
      "secondi",
      "secondi piatti",
      "carne",
      "pesce",
      "pollo",
      "manzo",
      "maiale",
      "agnello",
      "vitello",
      "cavallo",
      "tonno",
      "salmone",
      "branzino",
      "orata",
      "frittura",
      "grigliata",
      "arrosto",
      "main course",
      "main courses",
    ],
  },
  {
    title: "Pizzeria",
    hints: [
      "pizza",
      "pizze",
      "pizzeria",
      "focaccia",
      "focacce",
      "calzone",
      "calzoni",
      "pins",
      "pinsa",
      "pinse",
      "schiacciata",
      "impasto",
      "margherita",
      "capricciosa",
      "napoletana",
      "bufala",
    ],
  },
  {
    title: "Burger e Street Food",
    hints: [
      "burger",
      "hamburger",
      "panino",
      "panini",
      "sandwich",
      "club sandwich",
      "wrap",
      "piadina",
      "kebab",
      "taco",
      "tacos",
      "street food",
      "hot dog",
      "fritti",
      "fritto",
      "crocchette",
      "nuggets",
    ],
  },
  {
    title: "Sushi e Crudi",
    hints: [
      "sushi",
      "sashimi",
      "nigiri",
      "uramaki",
      "hosomaki",
      "temaki",
      "poke",
      "pokè",
      "tartare",
      "ceviche",
      "carpaccio",
      "crudo",
      "crudi",
      "raw bar",
    ],
  },
  {
    title: "Vegetariano e Vegano",
    hints: [
      "vegetariano",
      "vegetariana",
      "vegetariani",
      "vegano",
      "vegana",
      "vegan",
      "plant based",
      "plant-based",
      "senza carne",
      "verdure",
      "legumi",
    ],
  },
  {
    title: "Contorni",
    hints: [
      "contorno",
      "contorni",
      "verdure",
      "patate",
      "chips",
      "insalata",
      "insalate",
      "side dish",
      "side dishes",
      "grill",
      "grigliate",
      "forno",
    ],
  },
  {
    title: "Menu Bambini",
    hints: [
      "menu bambini",
      "menù bambini",
      "bambini",
      "bimbi",
      "kids",
      "baby menu",
      "baby",
      "children",
      "junior",
    ],
  },
  {
    title: "Dessert",
    hints: [
      "dessert",
      "dolce",
      "dolci",
      "torta",
      "torte",
      "frutta",
      "gelato",
      "gelati",
      "sorbetto",
      "sorbetti",
      "tiramisù",
      "tiramisu",
      "cheesecake",
      "panna cotta",
      "semifreddo",
      "mousse",
      "crema catalana",
      "pasticceria",
      "piccola pasticceria",
      "petit four",
      "desserts",
    ],
  },
  {
    title: "Colazione e Brunch",
    hints: [
      "colazione",
      "breakfast",
      "brunch",
      "uova",
      "omelette",
      "pancake",
      "croissant",
      "cornetto",
      "cornetti",
      "yogurt",
      "granola",
      "toast",
      "avocado toast",
    ],
  },
  {
    title: "Vini",
    hints: [
      "vini",
      "vino",
      "carta vini",
      "vini bianchi",
      "vini rossi",
      "vini rosati",
      "bollicine",
      "spumanti",
      "champagne",
      "prosecco",
      "bianchi",
      "rossi",
      "rosati",
      "cantina",
      "calice",
      "bottiglia",
      "wine",
      "wines",
    ],
  },
  {
    title: "Cocktail e Aperitivi",
    hints: [
      "cocktail",
      "cocktails",
      "drink",
      "drinks",
      "aperitivo",
      "aperitivi",
      "spritz",
      "negroni",
      "americano",
      "gin tonic",
      "mojito",
      "margarita",
      "martini",
      "long drink",
      "mocktail",
      "analcolico",
      "analcolici",
      "mixology",
    ],
  },
  {
    title: "Bevande",
    hints: [
      "bevanda",
      "bevande",
      "acqua",
      "bibita",
      "bibite",
      "soft drink",
      "soft drinks",
      "succhi",
      "spremute",
      "birra",
      "birre",
      "caffè",
      "caffe",
      "caffetteria",
      "amaro",
      "amari",
      "liquore",
      "liquori",
      "distillati",
      "bevande calde",
      "bevande fredde",
    ],
  },
  {
    title: "Fine Dining e Degustazioni",
    hints: [
      "fine dining",
      "gourmet",
      "signature",
      "chef",
      "menu degustazione",
      "menù degustazione",
      "percorso degustazione",
      "percorso",
      "wine pairing",
      "abbinamento vini",
      "esperienza",
      "experience",
      "tasting menu",
    ],
  },
  {
    title: "Condizioni",
    hints: [
      "condizioni",
      "acconto",
      "caparra",
      "saldo",
      "validità",
      "validita",
      "no show",
      "cancellazione",
      "cancellation",
      "policy",
      "servizio",
      "coperto",
      "allergeni",
      "intolleranze",
      "surgelati",
      "congelati",
      "iva",
      "pagamento",
    ],
  },
];

const TARGET_HINTS: Array<{
  target: string;
  hints: string[];
}> = [
  {
    target: "Menu à la carte / servizio ristorante",
    hints: [
      "à la carte",
      "a la carte",
      "alla carta",
      "coperto",
      "servizio e coperto",
      "la nostra cucina",
      "cucina di mare",
      "cucina di terra",
      "antipasti di mare",
      "antipasti di terra",
      "primi di mare",
      "primi di terra",
      "secondi di mare",
      "secondi di terra",
    ],
  },
  {
    target: "Aperitivo / cocktail / pre-serata",
    hints: [
      "aperitivo",
      "apericena",
      "cocktail",
      "drink",
      "stuzzichini",
      "finger food",
      "tapas",
      "sfizi",
      "taglieri",
      "spritz",
      "mocktail",
    ],
  },
  {
    target: "Buffet / evento in piedi",
    hints: [
      "buffet",
      "standing",
      "coffee break",
      "aperitivo rinforzato",
      "isole buffet",
      "welcome buffet",
    ],
  },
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
    hints: [
      "premium",
      "degustazione",
      "gourmet",
      "chef",
      "esperienza",
      "fine dining",
      "signature",
    ],
  },
  {
    target: "Banchetti e cerimonie",
    hints: ["banchetto", "banchetti", "ricevimento", "matrimonio", "wedding"],
  },
  {
    target: "Carta vini / bevande",
    hints: [
      "carta vini",
      "vini bianchi",
      "vini rossi",
      "cocktail list",
      "drink list",
      "bevande",
      "birre",
    ],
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
  "iban",
  "p.iva",
  "partita iva",
  "codice fiscale",
  "privacy",
  "cookie",
  "www.",
  "http",
];

const MENU_ITEM_SIGNAL_HINTS = [
  "insalata",
  "vellutata",
  "vellutina",
  "zuppa",
  "minestra",
  "polpo",
  "cozze",
  "vongole",
  "arselle",
  "ostriche",
  "gamberi",
  "gambero",
  "scampi",
  "astice",
  "aragosta",
  "calamari",
  "seppia",
  "seppie",
  "totano",
  "tonno",
  "salmone",
  "branzino",
  "orata",
  "spigola",
  "dentice",
  "fritto",
  "frittura",
  "grigliata",
  "mare",
  "pesce",
  "tartare",
  "carpaccio",
  "ceviche",
  "crudite",
  "crudité",
  "sauté",
  "saute",
  "crostini",
  "pane",
  "focaccia",
  "schiacciata",
  "carasau",
  "tagliere",
  "salumi",
  "prosciutto",
  "mortadella",
  "speck",
  "bresaola",
  "formaggi",
  "pecorino",
  "caprino",
  "miele",
  "noci",
  "fregola",
  "fregula",
  "pasta",
  "spaghetti",
  "linguine",
  "trofie",
  "tagliatelle",
  "gnocchi",
  "ravioli",
  "culurgiones",
  "paccheri",
  "lasagna",
  "risotto",
  "riso",
  "ragù",
  "ragu",
  "bottarga",
  "pesto",
  "pomodoro",
  "basilico",
  "carne",
  "manzo",
  "tagliata",
  "costata",
  "filetto",
  "entrecote",
  "controfiletto",
  "pollo",
  "maiale",
  "agnello",
  "vitello",
  "cavallo",
  "rucola",
  "grana",
  "patate",
  "chips",
  "verdure",
  "melanzane",
  "zucchine",
  "peperoni",
  "insalate",
  "pizza",
  "pizze",
  "margherita",
  "bufala",
  "calzone",
  "pinsa",
  "burger",
  "hamburger",
  "panino",
  "panini",
  "sandwich",
  "wrap",
  "taco",
  "tacos",
  "sushi",
  "sashimi",
  "nigiri",
  "uramaki",
  "poke",
  "pokè",
  "tapas",
  "cicchetti",
  "stuzzichini",
  "finger food",
  "buffet",
  "dessert",
  "dolce",
  "dolci",
  "torta",
  "tiramisù",
  "tiramisu",
  "cheesecake",
  "panna cotta",
  "crema catalana",
  "gelato",
  "sorbetto",
  "frutta",
  "anguria",
  "vino",
  "vini",
  "vermentino",
  "cannonau",
  "nepente",
  "costamolino",
  "sastreria",
  "karmis",
  "birra",
  "cocktail",
  "spritz",
  "negroni",
  "mojito",
  "gin tonic",
  "caffè",
  "caffe",
  "amaro",
];

const TECHNICAL_WARNING_HINTS = [
  "image of type",
  "unlikely to display in web browsers",
  "could not be converted",
  "unsupported image",
  "unrecognised image",
  "unrecognized image",
  "emf",
  "wmf",
];

const ALLERGEN_LABEL_TO_ICON: Record<string, string> = {
  glutine: "🌾",
  crostacei: "🦐",
  uova: "🥚",
  pesce: "🐟",
  arachidi: "🥜",
  soia: "🫘",
  latte: "🥛",
  "frutta a guscio": "🌰",
  sedano: "🥬",
  senape: "🟡",
  sesamo: "🌱",
  solfiti: "🧂",
  molluschi: "🐚",
  lupini: "🫛",
  agrumi: "🍊",
};

function safeText(value: unknown, max = 500): string {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function safeBodyText(value: unknown, max = MAX_TEXT_CHARS): string {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n[^\S\n]+/g, "\n")
    .replace(/[^\S\n]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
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
    .slice(0, 1_800);
}

function parsePriceValue(value: unknown): number | null {
  const raw = safeText(value, 180);
  if (!raw) return null;

  const priceMatch =
    raw.match(/€\s*(\d{1,5}(?:[,.]\d{1,2})?)/) ||
    raw.match(/\b(\d{1,5}(?:[,.]\d{1,2})?)\s*(?:€|euro|eur)\b/i) ||
    raw.match(
      /\b(?:prezzo|quota|tariffa|costo|importo|cad\.?|cadauno|cadauna)\D{0,30}(\d{1,5}(?:[,.]\d{1,2})?)\b/i,
    ) ||
    raw.match(/\s(\d{1,4}(?:[,.]\d{1,2})?)\s*$/);

  const numericRaw = priceMatch?.[1];
  if (!numericRaw) return null;

  const valueNumber = Number(numericRaw.replace(",", "."));
  if (!Number.isFinite(valueNumber) || valueNumber <= 0) return null;

  return Math.round(valueNumber * 100) / 100;
}

function stripTrailingPrice(value: unknown): string {
  return safeText(value, 300)
    .replace(/\s+[€]?\s*\d{1,5}(?:[,.]\d{1,2})?\s*(?:€|euro|eur)?\s*$/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function hasMenuItemSignal(value: unknown): boolean {
  const text = normalizeForSearch(value);
  if (!text) return false;

  return hasAny(text, MENU_ITEM_SIGNAL_HINTS);
}

function hasLetter(value: unknown): boolean {
  return /\p{L}/u.test(String(value ?? ""));
}

function cleanMenuItemLine(value: unknown): string {
  return safeText(value, 300)
    .replace(/\s+\*+$/g, "")
    .replace(/^[•\-–—·]+\s*/g, "")
    .replace(/\s*(?:[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]\s*)+$/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function allergenIconsFromRawLine(value: unknown): string {
  const icons = Array.from(
    String(value ?? "").matchAll(/[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]/gu),
    (match) => match[0],
  );

  return uniqueStrings(icons, 12).join("");
}

function allergenIconsFromLabels(labels: string[]): string {
  return uniqueStrings(
    labels
      .map((label) => ALLERGEN_LABEL_TO_ICON[normalizeForSearch(label)] || "")
      .filter(Boolean),
    12,
  ).join("");
}

function descriptionFromMenuRaw(args: {
  raw: string;
  name: string;
  price: number | null;
}): string {
  let description = safeText(args.raw, 700);
  const name = safeText(args.name, 120);

  if (name) {
    description = description.replace(
      new RegExp(`^\\s*${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*`, "i"),
      "",
    );
  }

  if (args.price != null) {
    const price = args.price.toFixed(2).replace(".", ",");
    description = description
      .replace(new RegExp(`\\b${price.replace(",", "[,.]")}\\s*(?:€|euro|eur)?\\b`, "i"), "")
      .replace(new RegExp(`\\b${String(args.price).replace(".", "[,.]")}\\s*(?:€|euro|eur)?\\b`, "i"), "");
  }

  return description
    .replace(/\b(le classiche|le semplici|di terra|di mare|le nostre proposte|pizzeria|pizze)\b/gi, "")
    .replace(/[|]+/g, " ")
    .replace(
      /\s*(?:glutine|latte|lattosio|uova?|pesce|crostacei|molluschi|frutta a guscio|frutta secca|sedano|soia|senape|sesamo|solfiti|lupini|arachidi|agrumi)(?:\s*[,;/]\s*(?:glutine|latte|lattosio|uova?|pesce|crostacei|molluschi|frutta a guscio|frutta secca|sedano|soia|senape|sesamo|solfiti|lupini|arachidi|agrumi))*\s*$/i,
      "",
    )
    .replace(/\s*(?:[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]\s*)+$/gu, "")
    .replace(/\s+\*+$/g, "")
    .replace(/^[\s,;:·–—.-]+|[\s,;:·–—.-]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function normalizeMenuLineForSplit(value: unknown): string {
  return safeText(value, 1200)
    .replace(/[ \t]+/g, " ")
    .replace(/\s+([*])\s+/g, " $1 ")
    .replace(/\s+([🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱])\s*/gu, " $1 ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function hasMenuPrice(value: unknown): boolean {
  return parsePriceValue(value) != null;
}

function splitCompactedMenuLine(value: unknown): string[] {
  const line = normalizeMenuLineForSplit(value);
  if (!line) return [];

  const explicitParts = line
    .split(/\s{2,}|\t+/g)
    .map((part) => safeText(part, 400))
    .filter(Boolean);

  if (explicitParts.length > 1) {
    const rebuilt: string[] = [];
    let pending = "";

    for (const part of explicitParts) {
      const next = pending ? `${pending} ${part}` : part;

      if (hasMenuPrice(next)) {
        rebuilt.push(next);
        pending = "";
      } else {
        pending = next;
      }
    }

    if (pending) rebuilt.push(pending);

    if (rebuilt.length > 1) return rebuilt;
  }

  const segments: string[] = [];
  const pattern =
    /(.+?\b\d{1,4}(?:[,.]\d{1,2})?(?:\s*(?:€|euro|eur))?(?:\s*[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]+)*)\s+(?=(?:[A-ZÀ-ÖØ-Þ][\p{L}'’`-]+|🍴|📋))/gu;

  let remaining = line;
  let match = pattern.exec(line);

  while (match) {
    const segment = safeText(match[1], 400);
    if (segment) segments.push(segment);

    remaining = line.slice(pattern.lastIndex).trim();
    match = pattern.exec(line);
  }

  if (segments.length) {
    if (remaining) segments.push(remaining);
    return segments;
  }

  const priceMatches = Array.from(
    line.matchAll(/\b\d{1,4}(?:[,.]\d{1,2})?(?:\s*(?:€|euro|eur))?\b/gi),
  );

  if (priceMatches.length <= 1) return [line];

  const output: string[] = [];
  let start = 0;

  for (let index = 0; index < priceMatches.length; index += 1) {
    const matchItem = priceMatches[index];
    const matchIndex = matchItem.index ?? 0;
    const matchText = matchItem[0] ?? "";
    const endOfPrice = matchIndex + matchText.length;

    const nextMatch = priceMatches[index + 1];
    const nextStart = nextMatch?.index ?? line.length;

    let segmentEnd = endOfPrice;

    const allergenTail = line.slice(endOfPrice, nextStart);
    const allergenMatch = allergenTail.match(
      /^\s*(?:[*]\s*)?(?:[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]\s*)+/u,
    );

    if (allergenMatch) {
      segmentEnd = endOfPrice + allergenMatch[0].length;
    }

    const segment = safeText(line.slice(start, segmentEnd), 400);
    if (segment) output.push(segment);

    start = segmentEnd;
  }

  const tail = safeText(line.slice(start), 400);
  if (tail) output.push(tail);

  return output.length ? output : [line];
}

function expandPotentialMenuLines(line: string): string[] {
  const parts = splitCompactedMenuLine(line);

  return parts
    .map((part) => safeText(part, 420))
    .filter(Boolean)
    .filter((part) => {
      const normalized = normalizeForSearch(part);

      if (!normalized) return false;
      if (normalized.includes("legenda allergeni")) return false;
      if (normalized.includes("prodotti contrassegnati")) return false;
      if (normalized.includes("servizio e coperto")) return false;

      return true;
    });
}

function isTechnicalWarning(value: unknown): boolean {
  return hasAny(value, TECHNICAL_WARNING_HINTS);
}

function cleanWarning(value: unknown): string {
  const warning = safeText(value, 240);
  if (!warning || isTechnicalWarning(warning)) return "";
  return warning;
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
      normalized.includes("baby") ||
      normalized.includes("junior") ||
      normalized.includes("kids") ||
      normalized.includes("child") ||
      normalized.includes("children")
    ) {
      label = "child";
    } else if (
      normalized.includes("adulto") ||
      normalized.includes("adulti") ||
      normalized.includes("adult") ||
      normalized.includes("persona") ||
      normalized.includes("persone") ||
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

  return candidates.slice(0, 60);
}

function looksLikeEventPackagePrice(source: string): boolean {
  const normalized = normalizeForSearch(source);

  return hasAny(normalized, [
    "menu",
    "menù",
    "pacchetto",
    "formula",
    "quota",
    "persona",
    "persone",
    "pax",
    "adulto",
    "adulti",
    "degustazione",
    "banchetto",
    "buffet",
    "aperitivo rinforzato",
    "apericena",
  ]);
}

function inferAdultPrice(candidates: PriceCandidate[]): number {
  const adult = candidates.find((candidate) => candidate.label === "adult");
  if (adult) return adult.value;

  const genericPackagePrice = candidates.find(
    (candidate) =>
      candidate.label === "generic" && looksLikeEventPackagePrice(candidate.source),
  );

  return genericPackagePrice?.value ?? 0;
}

function inferChildPrice(candidates: PriceCandidate[]): number {
  const child = candidates.find((candidate) => candidate.label === "child");
  return child?.value ?? 0;
}

function detectTarget(text: string): string {
  for (const option of TARGET_HINTS) {
    if (hasAny(text, option.hints)) return option.target;
  }

  return "Menu / proposta ristorante";
}

function titleCaseMenuName(value: string): string {
  const cleaned = safeText(value, 120)
    .replace(/\.(pdf|docx|xlsx|xls|csv|txt|md)$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "Menu da file";

  if (/^(menu|menù|carta|listino)\b/i.test(cleaned)) return cleaned;

  return `Menu ${cleaned}`;
}

function inferName(args: {
  fileName: string;
  text: string;
  classification: RestaurantDocumentClassification;
}): string {
  const lines = splitUsefulLines(args.text).slice(0, 28);

  const explicitLine = lines.find((line) => {
    const normalized = normalizeForSearch(line);
    return (
      normalized.includes("menu ") ||
      normalized.startsWith("menu") ||
      normalized.includes("menu") ||
      normalized.includes("menù") ||
      normalized.includes("carta vini") ||
      normalized.includes("listino") ||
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
    return "Carta vini";
  }

  if (args.classification.kind === "beverage_list") {
    return "Listino bevande";
  }

  if (args.classification.kind === "price_list") {
    return "Listino prezzi";
  }

  if (args.classification.kind === "excel_price_grid") {
    return "Griglia prezzi";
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
      normalized.length <= 55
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
  if (!hasLetter(text)) return false;
  if (hasAny(normalized, ITEM_NOISE_HINTS)) return false;
  if (/^[\d\s.,€%-]+$/.test(text)) return false;

  const price = parsePriceValue(text);
  if (price != null) {
    return hasMenuItemSignal(text) || stripTrailingPrice(text).split(" ").length >= 1;
  }

  const words = normalized.split(" ").filter(Boolean);
  if (words.length > 30) return false;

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
      "cocktail",
      "buffet",
      "tapas",
      "tagliere",
      "pizza",
      "sushi",
    ])
  );
}

function looksLikeUsefulItemInSection(line: string, sectionTitle: string): boolean {
  const text = safeText(line, 300);
  const normalized = normalizeForSearch(text);

  if (!text || text.length < 2) return false;
  if (!hasLetter(text)) return false;
  if (hasAny(normalized, ITEM_NOISE_HINTS)) return false;
  if (detectSectionTitle(text)) return false;

  const clean = cleanMenuItemLine(text);
  if (!clean || clean.length < 2) return false;

  const words = normalizeForSearch(clean).split(" ").filter(Boolean);
  if (words.length > 26) return false;

  if (parsePriceValue(text) != null) return true;
  if (hasMenuItemSignal(text)) return true;

  return [
    "Vini",
    "Bevande",
    "Cocktail e Aperitivi",
    "Dessert",
    "Contorni",
    "Taglieri e Condivisione",
  ].includes(sectionTitle);
}

function looksLikeWineListText(value: unknown): boolean {
  const text = normalizeForSearch(value);
  if (!text) return false;

  const hasWineSections =
    text.includes("le bollicine") ||
    text.includes("bianchi di sardegna") ||
    text.includes("bianchi nazionali") ||
    text.includes("rossi di sardegna") ||
    text.includes("rossi nazionali") ||
    text.includes("rosati");
  const hasWineTerms =
    text.includes("vermentino") ||
    text.includes("cannonau") ||
    text.includes("prosecco") ||
    text.includes("champagne") ||
    text.includes("docg") ||
    text.includes(" doc ") ||
    text.includes(" igt ");
  const hasPrices = parsePriceValue(text) != null || /€\s*\d{1,4}/u.test(String(value ?? ""));

  return hasPrices && hasWineSections && hasWineTerms;
}

function extractSectionsFromText(
  text: string,
  documentKind?: RestaurantDocumentClassification["kind"],
): ExtractedEventMenuSection[] {
  const sections: ExtractedEventMenuSection[] = [];
  let currentSection: ExtractedEventMenuSection | null = null;
  const effectiveDocumentKind =
    documentKind === "wine_list" || looksLikeWineListText(text)
      ? "wine_list"
      : documentKind;
  const structuredLines = extractRestaurantMenuLineDetailsFromText(text, {
    documentKind: effectiveDocumentKind,
  }).items;

  for (const menuLine of structuredLines) {
    const title = safeText(menuLine.sectionTitle, 80) || "Portate";
    const section =
      sections.find((item) => item.title === title) ?? {
        title,
        items: [],
      };

    if (!sections.includes(section)) {
      sections.push(section);
    }

    if (section.items.length < MAX_SECTION_ITEMS) {
      const allergenIcons =
        allergenIconsFromRawLine(menuLine.raw) ||
        allergenIconsFromLabels(menuLine.allergens);
      const price =
        menuLine.price != null
          ? `${menuLine.price.toFixed(2).replace(".", ",")} €`
          : "";
      const description = descriptionFromMenuRaw({
        raw: menuLine.raw,
        name: menuLine.name,
        price: menuLine.price,
      });
      const item = [
        cleanMenuItemLine(menuLine.name),
        description ? `- ${description}` : "",
        price,
        allergenIcons,
      ]
        .filter(Boolean)
        .join(" ");
      if (item) section.items.push(item);
    }
  }

  if (structuredLines.length >= 3) {
    return sections
      .map((section) => ({
        title: section.title,
        items: uniqueStrings(section.items, MAX_SECTION_ITEMS),
      }))
      .filter((section) => section.items.length > 0)
      .slice(0, 18);
  }

  for (const rawLine of splitUsefulLines(text)) {
    const expandedLines = expandPotentialMenuLines(rawLine);

    for (const line of expandedLines.length ? expandedLines : [rawLine]) {
      const detectedTitle = detectSectionTitle(line);

      if (detectedTitle) {
        currentSection =
          sections.find((section) => section.title === detectedTitle) ?? {
            title: detectedTitle,
            items: [],
          };

        if (!sections.includes(currentSection)) {
          sections.push(currentSection);
        }

        continue;
      }

      const lineLooksUseful =
        currentSection != null
          ? looksLikeUsefulItemInSection(line, currentSection.title)
          : looksLikeUsefulMenuItem(line);

      if (!lineLooksUseful) continue;

      if (!currentSection) {
        const autoSection = SECTION_ALIASES.find((section) =>
          hasAny(line, section.hints),
        );

        currentSection =
          sections.find(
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
        const item = cleanMenuItemLine(line);
        if (item) currentSection.items.push(item);
      }
    }
  }

  return sections
    .map((section) => ({
      title: section.title,
      items: uniqueStrings(section.items, MAX_SECTION_ITEMS),
    }))
    .filter((section) => section.items.length > 0)
    .slice(0, 18);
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
    const rawItem = rowValue(row, descriptionHeaders);
    const sectionFromColumn = rowValue(row, sectionHeaders);
    const packageFromColumn = rowValue(row, packageHeaders);
    const price = extractPriceFromRow(row, candidate.signals.priceColumns);
    const baseTitle =
      safeText(sectionFromColumn, 80) ||
      safeText(packageFromColumn, 80) ||
      SECTION_ALIASES.find((section) => hasAny(rawItem, section.hints))?.title ||
      "Portate";

    const normalizedLines = extractRestaurantMenuLinesFromText(
      [baseTitle, rawItem, price != null ? `${price} €` : ""]
        .filter(Boolean)
        .join(" "),
    );

    const normalizedItem = normalizedLines[0];
    const item = normalizedItem
      ? [
          cleanMenuItemLine(normalizedItem.name),
          normalizedItem.price != null
            ? `${normalizedItem.price.toFixed(2).replace(".", ",")} €`
            : "",
          allergenIconsFromLabels(normalizedItem.allergens),
        ]
          .filter(Boolean)
          .join(" ")
      : cleanMenuItemLine(rawItem);

    if (!item || (!normalizedItem && !looksLikeUsefulMenuItem(rawItem))) continue;

    const title = normalizedItem?.sectionTitle || baseTitle;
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
    .slice(0, 18);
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

  return prices.slice(0, 60);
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
    .slice(0, 18);
}

function flattenSectionItems(sections: ExtractedEventMenuSection[]): string[] {
  return uniqueStrings(
    sections.flatMap((section) => section.items),
    MAX_ITEMS,
  );
}

function isAlaCarteOrServiceMenu(args: {
  text: string;
  classification: RestaurantDocumentClassification;
}): boolean {
  if (
    args.classification.kind === "wine_list" ||
    args.classification.kind === "beverage_list" ||
    args.classification.kind === "price_list"
  ) {
    return true;
  }

  return hasAny(args.text, [
    "alla carta",
    "a la carte",
    "à la carte",
    "servizio e coperto",
    "coperto",
    "allergeni",
    "antipasti di mare",
    "antipasti di terra",
    "primi di mare",
    "secondi di mare",
    "cucina di mare",
    "cucina di terra",
    "vini bianchi",
    "vini rossi",
  ]);
}

function buildNotes(args: {
  classification: RestaurantDocumentClassification;
  text: string;
  adultPrice: number;
  childPrice: number;
  sections: ExtractedEventMenuSection[];
}): string {
  const notes: string[] = [];
  const menuLineDetails = extractRestaurantMenuLineDetailsFromText(args.text, {
    documentKind: args.classification.kind,
  });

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
      "surgelati",
      "congelati",
      "coperto",
      "servizio",
      "iva",
      "no show",
      "cancellazione",
    ]),
  );

  if (conditionLines.length) {
    notes.push(`Dal file: ${uniqueStrings(conditionLines, 10).join(" · ")}`);
  }

  if (menuLineDetails.notes.length) {
    notes.push(`Note di servizio: ${uniqueStrings(menuLineDetails.notes, 8).join(" · ")}`);
  }

  const ignoredAllergenLegendCount = menuLineDetails.ignored.filter(
    (item) => item.reason === "allergen_legend",
  ).length;

  if (ignoredAllergenLegendCount > 0) {
    notes.push(
      "Legenda allergeni letta come nota di supporto, non come voce menu.",
    );
  }

  const sectionNames = args.sections.map((section) => section.title);
  if (sectionNames.length) {
    notes.push(`Sezioni lette: ${uniqueStrings(sectionNames, 12).join(", ")}.`);
  }

  const isServiceMenu = isAlaCarteOrServiceMenu({
    text: args.text,
    classification: args.classification,
  });

  if (!isServiceMenu && args.adultPrice <= 0) {
    notes.push("Prezzo adulto da confermare se il file è una proposta evento.");
  }

  if (!isServiceMenu && args.childPrice <= 0) {
    notes.push("Prezzo bambino da confermare se previsto.");
  }

  if (isServiceMenu) {
    notes.push(
      "Sembra un menu o listino di servizio: i prezzi sono sulle singole voci, non come quota unica evento.",
    );
  }

  return notes.join("\n").slice(0, 1_800).trim();
}

function hasAnyPrice(text: string): boolean {
  return splitUsefulLines(text).some((line) => parsePriceValue(line) != null);
}

function buildMissingFields(args: {
  adultPrice: number;
  childPrice: number;
  text: string;
  sections: ExtractedEventMenuSection[];
  classification: RestaurantDocumentClassification;
}): string[] {
  const missing: string[] = [];
  const isServiceMenu = isAlaCarteOrServiceMenu({
    text: args.text,
    classification: args.classification,
  });

  if (isServiceMenu) {
    if (!hasAnyPrice(args.text)) {
      missing.push("prezzi delle voci");
    }

    if (!args.sections.length || flattenSectionItems(args.sections).length < 2) {
      missing.push("voci del menu");
    }

    return uniqueStrings(missing, 20);
  }

  if (args.adultPrice <= 0) missing.push("prezzo adulto");
  if (args.childPrice <= 0) missing.push("prezzo bambino");

  if (!hasAny(args.text, ["bevande", "acqua", "vino", "bibite", "drink"])) {
    missing.push("bevande incluse o escluse");
  }

  if (!hasAny(args.text, ["torta", "dessert", "dolce", "frutta"])) {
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
  text: string;
}): string[] {
  const rawWarnings = [
    ...args.parsedFile.warnings,
    ...(args.excelResult?.warnings ?? []),
    ...args.classification.warnings,
  ];

  const warnings = rawWarnings.map(cleanWarning).filter(Boolean);

  const isServiceMenu = isAlaCarteOrServiceMenu({
    text: args.text,
    classification: args.classification,
  });

  if (
    !isServiceMenu &&
    (args.classification.kind === "wine_list" ||
      args.classification.kind === "beverage_list" ||
      args.classification.kind === "price_list" ||
      args.classification.kind === "excel_price_grid")
  ) {
    warnings.push(
      "Il file sembra più un listino o una base prezzi che un menu completo pronto per il cliente.",
    );
  }

  if (args.classification.confidence === "low") {
    warnings.push(
      "La lettura non è sicura: meglio rivedere la bozza prima di usarla.",
    );
  }

  if (!args.sections.length) {
    warnings.push("Non ho trovato voci ordinate in modo chiaro.");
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
    classification.kind === "excel_price_grid" ||
    classification.kind === "generic_restaurant_doc"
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
      warnings: [
        ...parsedFile.warnings.map(cleanWarning).filter(Boolean),
        ...classification.warnings.map(cleanWarning).filter(Boolean),
      ],
      error:
        parsedFile.error ||
        "Non riesco a leggere abbastanza contenuto per preparare una bozza.",
    };
  }

  if (!canExtractDraft(classification)) {
    return {
      ok: false,
      draft: null,
      warnings: [
        ...parsedFile.warnings.map(cleanWarning).filter(Boolean),
        ...classification.warnings.map(cleanWarning).filter(Boolean),
      ],
      error:
        "Questo documento non sembra un menu, un listino o un preventivo da trasformare in bozza.",
    };
  }

  const text = safeBodyText(parsedFile.text, MAX_TEXT_CHARS);
  const excelCandidates = excelResult?.ok ? excelResult.candidates : [];

  const textSections = extractSectionsFromText(text, classification.kind);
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
    notes: "",
    items,
    sections,
    missingFields: [],
    warnings: [],
    sourceFileName: safeText(parsedFile.fileName, 240) || "file",
    sourceKind: classification.kind,
  };

  draft.notes = buildNotes({
    classification,
    text,
    adultPrice,
    childPrice,
    sections,
  });

  draft.missingFields = buildMissingFields({
    adultPrice,
    childPrice,
    text,
    sections,
    classification,
  });

  const warnings = buildWarnings({
    parsedFile,
    excelResult,
    classification,
    sections,
    text,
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
    `Prezzo adulto: ${
      draft.adultPrice > 0 ? `${draft.adultPrice} €` : "da confermare"
    }`,
    `Prezzo bambino: ${
      draft.childPrice > 0 ? `${draft.childPrice} €` : "da confermare"
    }`,
    "",
    "Voci principali:",
    ...draft.items.slice(0, 18).map((item) => `- ${item}`),
  ];

  if (draft.sections.length) {
    lines.push(
      "",
      "Sezioni trovate:",
      ...draft.sections
        .slice(0, 12)
        .map((section) => `- ${section.title}: ${section.items.length} voci`),
    );
  }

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
