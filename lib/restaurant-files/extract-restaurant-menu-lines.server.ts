export type RestaurantMenuLineItem = {
  sectionTitle: string;
  name: string;
  price: number | null;
  allergens: string[];
  frozen: boolean;
  raw: string;
};

export type RestaurantMenuLineExtraction = {
  items: RestaurantMenuLineItem[];
  notes: string[];
  ignored: Array<{
    reason: "allergen_legend" | "cover_charge" | "noise";
    raw: string;
  }>;
};

export type RestaurantMenuLineExtractionOptions = {
  documentKind?: "wine_list" | string;
};

const MAX_TEXT_CHARS = 80_000;
const MAX_MENU_LINES = 240;

const WINE_SECTION_HINTS: Array<{ title: string; hints: string[] }> = [
  {
    title: "Bollicine",
    hints: ["le bollicine", "bollicine", "vini spumanti"],
  },
  {
    title: "Bianchi di Sardegna",
    hints: ["bianchi di sardegna", "vini bianchi di sardegna"],
  },
  {
    title: "Bianchi nazionali",
    hints: ["bianchi nazionali", "vini bianchi nazionali"],
  },
  {
    title: "Rossi di Sardegna",
    hints: ["rossi di sardegna", "vini rossi di sardegna"],
  },
  {
    title: "Rossi nazionali",
    hints: ["rossi nazionali", "vini rossi nazionali"],
  },
  {
    title: "Rosati",
    hints: ["rosati", "vini rosati", "rose", "rosè", "rose wines"],
  },
  {
    title: "Vini dolci",
    hints: ["vini dolci", "passiti", "moscati", "dessert wines"],
  },
];

const WINE_PRODUCER_HINTS = [
  "Astoria",
  "Villa Rinaldi",
  "Sella & Mosca",
  "Alois Lageder",
  "Santadi",
  "Argiolas",
  "Cherchi",
  "Mogoro",
  "Pala",
  "Mesa",
  "Planeta",
  "Antinori",
  "Maculan",
  "Jermann",
  "Frescobaldi",
  "Domini Veneti",
  "La Tunella",
  "Piper Heidsieck",
  "Casanova di Neri",
  "Cusumano",
  "Damilano",
  "Surrau",
  "Sedilesu",
  "Siddura",
  "Capichera",
  "Korem",
  "Bovale",
  "Contini",
  "Masciarelli",
  "Castello di Volpaia",
  "Sardus Pater",
  "Masone Mannu",
  "Tondini",
];

const WINE_NAME_START_HINT =
  /\b(?:lounge|valdobbiadene|cartizze|crem[èe]|brut|champagne|prosecco|chardonnay|pinot|nero|rosso|bianco|vermentino|cannonau|gewurztraminer|gewürztraminer|sauvignon|torbato|karmis|pariglia|nepente|terre|costamolino|carignano|barolo|chianti|nebbiolo|montepulciano|amarone|muller|riesling|moscato|vigna|vendemmia|parallelo|cala|sciala|branu|iselis|argiolas|turriga|korem|barriu|puisteris|petrizza|karagnany|chio|rocca|ballu|mamuthone|villa|tiernu|sabadi|san\s+bernardino)\b/iu;

const SECTION_HINTS: Array<{ title: string; hints: string[] }> = [
  {
    title: "Cucina di Mare",
    hints: ["la nostra cucina di mare", "cucina di mare"],
  },
  {
    title: "Cucina di Terra",
    hints: ["la nostra cucina di terra", "cucina di terra"],
  },
  {
    title: "Antipasti",
    hints: [
      "antipasti di mare",
      "antipasti di terra",
      "antipasti",
      "antipasto",
      "starter",
      "starters",
      "aperitivo",
      "aperitivi",
      "stuzzichini",
      "sfizi",
      "finger food",
    ],
  },
  {
    title: "Taglieri e Condivisione",
    hints: [
      "taglieri",
      "tagliere",
      "sharing",
      "condivisione",
      "da condividere",
    ],
  },
  {
    title: "Buffet",
    hints: [
      "buffet",
      "isole buffet",
      "isola buffet",
      "buffet freddo",
      "buffet caldo",
      "apericena",
      "coffee break",
    ],
  },
  {
    title: "Tapas e Assaggi",
    hints: ["tapas", "assaggi", "assaggini", "cicchetti", "pinchos", "bocconi"],
  },
  {
    title: "Primi",
    hints: ["primi di mare", "primi di terra", "primi piatti", "primi", "primo"],
  },
  {
    title: "Secondi",
    hints: [
      "le carni",
      "secondi di mare",
      "secondi di terra",
      "secondi piatti",
      "secondi",
      "secondo",
    ],
  },
  {
    title: "Contorni",
    hints: ["contorni", "contorno"],
  },
  {
    title: "Dessert",
    hints: ["frutta e dessert della casa", "dessert", "dolci"],
  },
  {
    title: "Vini",
    hints: [
      "vini bianchi",
      "vini rossi",
      "vini rosati",
      "bollicine",
      "carta vini",
      "vini",
    ],
  },
  {
    title: "Cocktail e Aperitivi",
    hints: ["cocktail", "aperitivi", "aperitivo", "drink"],
  },
  {
    title: "Bevande",
    hints: ["bevande", "birre", "birra", "caffetteria"],
  },
  {
    title: "Pizzeria",
    hints: [
      "pizzeria",
      "pizze",
      "pizza",
      "pinse",
      "pinsa",
      "focacce",
      "focaccia",
      "le classiche",
      "le semplici",
    ],
  },
  {
    title: "Impasti e aggiunte",
    hints: [
      "impasti aggiunte",
      "impasti",
      "aggiunte",
      "extras",
      "services",
      "supplementi",
      "extra",
    ],
  },
  {
    title: "Servizio e informazioni",
    hints: ["servizio", "coperto", "servizio e coperto"],
  },
  {
    title: "Burger e Street Food",
    hints: ["burger", "hamburger", "panini", "panino", "sandwich", "street food"],
  },
  {
    title: "Sushi e Crudi",
    hints: ["sushi", "sashimi", "nigiri", "uramaki", "poke", "pokè", "crudi"],
  },
  {
    title: "Vegetariano e Vegano",
    hints: ["vegetariano", "vegetariana", "vegano", "vegana", "vegan"],
  },
  {
    title: "Menu Bambini",
    hints: ["menu bambini", "menù bambini", "bambini", "bimbi"],
  },
  {
    title: "Condizioni",
    hints: [
      "condizioni",
      "servizio",
      "coperto",
      "allergeni",
      "intolleranze",
      "surgelati",
      "congelati",
    ],
  },
];

const ALLERGEN_EMOJI_MAP: Record<string, string> = {
  "🐙": "molluschi",
  "🦪": "molluschi",
  "🐚": "molluschi",
  "🐟": "pesce",
  "🦑": "molluschi",
  "🦐": "crostacei",
  "🦞": "crostacei",
  "🌾": "glutine",
  "🥛": "latte",
  "🥚": "uova",
  "🥜": "arachidi",
  "🫘": "soia",
  "🌰": "frutta a guscio",
  "🥬": "sedano",
  "🟡": "senape",
  "🌱": "sesamo",
  "🧂": "solfiti",
  "🫛": "lupini",
};

const ALLERGEN_WORDS: Array<{ label: string; pattern: RegExp }> = [
  { label: "glutine", pattern: /\bglutine\b/i },
  { label: "latte", pattern: /\blatte\b|\blattosio\b/i },
  { label: "uova", pattern: /\buova?\b/i },
  { label: "pesce", pattern: /\bpesce\b/i },
  { label: "crostacei", pattern: /\bcrostace[io]\b/i },
  { label: "molluschi", pattern: /\bmollusch[io]\b/i },
  { label: "frutta a guscio", pattern: /\bfrutta a guscio\b|\bfrutta secca\b/i },
  { label: "sedano", pattern: /\bsedano\b/i },
  { label: "soia", pattern: /\bsoia\b/i },
  { label: "senape", pattern: /\bsenape\b/i },
  { label: "sesamo", pattern: /\bsesamo\b/i },
  { label: "solfiti", pattern: /\bsolfiti\b/i },
  { label: "lupini", pattern: /\blupini?\b/i },
  { label: "arachidi", pattern: /\barachidi?\b/i },
  { label: "agrumi", pattern: /\bagrumi?\b|\barancia\b|\blimone\b/i },
];

const MENU_WORD_HINTS = [
  "insalata",
  "zuppa",
  "vellutata",
  "polpo",
  "cozze",
  "vongole",
  "ostriche",
  "gamberi",
  "scampi",
  "astice",
  "calamari",
  "seppia",
  "tonno",
  "salmone",
  "branzino",
  "orata",
  "frittura",
  "grigliata",
  "tartare",
  "carpaccio",
  "crostini",
  "tagliere",
  "salumi",
  "formaggi",
  "fregola",
  "spaghetti",
  "linguine",
  "trofie",
  "ravioli",
  "gnocchi",
  "risotto",
  "lasagna",
  "tagliata",
  "filetto",
  "costata",
  "pollo",
  "agnello",
  "verdure",
  "patate",
  "pizza",
  "burger",
  "sushi",
  "dessert",
  "tiramisu",
  "tiramisù",
  "cheesecake",
  "panna cotta",
  "vino",
  "vermentino",
  "cannonau",
  "costamolino",
  "sastreria",
  "karmis",
  "birra",
  "cocktail",
  "spritz",
  "negroni",
];

function safeText(value: unknown, max = 800): string {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function repairCompactMenuText(value: unknown): string {
  return String(value ?? "")
    .replace(/\b(\d)\s+(\d)\s*,\s*(\d{2})\b/gu, "$1$2,$3")
    .replace(/\b(\d)\s+(\d)\b(?=\s*(?:$|[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]))/gu, "$1$2")
    .replace(/\bA\s+ntipasti\b/giu, "Antipasti")
    .replace(/\bV\s+ini\b/giu, "Vini")
    .replace(/\bKar\s+mis\b/giu, "Karmis")
    .replace(/\bCosta\s+molino\b/giu, "Costamolino")
    .replace(/\bSele\s+me\b/giu, "Seleme")
    .replace(/\bChi\s+anti\b/giu, "Chianti")
    .replace(/\bCucina\s+di\s+Ma\s+re\b/giu, "Cucina di Mare")
    .replace(/\bCucina\s+di\s+Te\s+rra\b/giu, "Cucina di Terra")
    .replace(/\bCaffetter\s+ia\b/giu, "Caffetteria");
}

function normalizeForSearch(value: unknown): string {
  return safeText(repairCompactMenuText(value), MAX_TEXT_CHARS)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}€%.,]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAnyHint(value: unknown, hints: string[]): boolean {
  const normalized = normalizeForSearch(value);
  if (!normalized) return false;

  return hints.some((hint) => {
    const normalizedHint = normalizeForSearch(hint);
    return normalizedHint ? normalized.includes(normalizedHint) : false;
  });
}

function sectionHintsForOptions(options?: RestaurantMenuLineExtractionOptions) {
  return options?.documentKind === "wine_list" ? WINE_SECTION_HINTS : SECTION_HINTS;
}

function parseMenuPrice(value: unknown): number | null {
  const raw = safeText(value, 700);
  const match =
    raw.match(/€\s*(\d{1,4}(?:[,.]\d{1,2})?)/i) ||
    raw.match(/\b(\d{1,4}(?:[,.]\d{1,2})?)\s*(?:€|euro|eur)\b/i) ||
    raw.match(/\b(\d{1,3}(?:[,.]\d{1,2})?)\b$/);

  const numericRaw = match?.[1];
  if (!numericRaw) return null;

  const parsed = Number(numericRaw.replace(",", "."));
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 500) return null;

  return Math.round(parsed * 100) / 100;
}

function isNoiseLine(value: unknown): boolean {
  const normalized = normalizeForSearch(value);
  if (!normalized) return true;

  return (
    normalized.includes("legenda allergeni") ||
    normalized.includes("prodotti contrassegnati") ||
    normalized.includes("informazioni sugli allergeni") ||
    normalized.includes("elenco allergeni") ||
    normalized.includes("allergeni presenti") ||
    normalized.includes("puo contenere tracce") ||
    normalized.includes("può contenere tracce") ||
    normalized.includes("chiedere al personale") ||
    normalized.includes("www ") ||
    normalized.includes("privacy") ||
    normalized.includes("partita iva") ||
    normalized.includes("p iva") ||
    normalized.includes("codice fiscale") ||
    normalized.includes("seguici su") ||
    normalized.includes("instagram") ||
    normalized.includes("facebook")
  );
}

function isAllergenLegendLine(value: unknown): boolean {
  const normalized = normalizeForSearch(value);
  if (!normalized) return false;

  if (
    normalized.includes("legenda allergeni") ||
    normalized.includes("elenco allergeni") ||
    normalized.includes("allergeni presenti") ||
    normalized.includes("informazioni sugli allergeni")
  ) {
    return true;
  }

  const allergenMatches = ALLERGEN_WORDS.filter((item) =>
    item.pattern.test(String(value ?? "")),
  ).length;
  const hasNumericLegend = /(?:^|\s)\d{1,2}\s*[-.)]?\s*[a-zà-ù]/i.test(
    String(value ?? ""),
  );

  return allergenMatches >= 3 && (hasNumericLegend || normalized.length < 180);
}

function isCoverChargeLine(value: unknown): boolean {
  const normalized = normalizeForSearch(value);
  return (
    /\bcoperto\b/.test(normalized) ||
    normalized.includes("servizio e coperto") ||
    normalized.includes("servizio incluso")
  );
}

function ignoredReasonForLine(
  value: unknown,
): RestaurantMenuLineExtraction["ignored"][number]["reason"] | null {
  if (isAllergenLegendLine(value)) return "allergen_legend";
  if (isCoverChargeLine(value)) return "cover_charge";
  if (isNoiseLine(value)) return "noise";
  return null;
}

function detectSectionTitle(
  value: unknown,
  options?: RestaurantMenuLineExtractionOptions,
): string | null {
  const normalized = normalizeForSearch(repairCompactMenuText(value));
  if (!normalized) return null;

  for (const section of sectionHintsForOptions(options)) {
    for (const hint of section.hints) {
      const normalizedHint = normalizeForSearch(hint);
      if (!normalizedHint) continue;

      if (normalized === normalizedHint || normalized.startsWith(`${normalizedHint} `)) {
        return section.title;
      }
    }
  }

  return null;
}

function findLastSectionHint(
  value: unknown,
  options?: RestaurantMenuLineExtractionOptions,
): {
  title: string;
  index: number;
  length: number;
} | null {
  const text = safeText(repairCompactMenuText(value), 900);
  if (!text) return null;

  let best: { title: string; index: number; length: number } | null = null;

  for (const section of sectionHintsForOptions(options)) {
    for (const hint of section.hints) {
      const escapedHint = hint.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const matches = Array.from(
        text.matchAll(new RegExp(escapedHint, "giu")),
      );
      const lastMatch = matches[matches.length - 1];

      if (!lastMatch || lastMatch.index == null) continue;

      const index = lastMatch.index;
      const length = lastMatch[0].length;

      if (!best || index >= best.index) {
        best = { title: section.title, index, length };
      }
    }
  }

  return best;
}

function collectAllergens(value: unknown): string[] {
  const raw = safeText(repairCompactMenuText(value), 900);
  const allergens = new Set<string>();
  const normalized = normalizeForSearch(raw);

  for (const char of Array.from(raw)) {
    const mapped = ALLERGEN_EMOJI_MAP[char];
    if (mapped) allergens.add(mapped);
  }

  for (const item of ALLERGEN_WORDS) {
    if (item.pattern.test(raw)) allergens.add(item.label);
  }

  if (
    /\b(pasta sfoglia|farina|impasto|pizza|focaccia|pinsa|pane|panino|glutine)\b/i.test(
      normalized,
    )
  ) {
    allergens.add("glutine");
  }

  if (
    /\b(mozzarella|bufala|gorgonzola|provolone|grana|parmigiano|pecorino|ovinfort?h|casizolu|formaggio|ricotta|panna|latte)\b/i.test(
      normalized,
    )
  ) {
    allergens.add("latte");
  }

  if (/\b(uovo|uova)\b/i.test(normalized)) {
    allergens.add("uova");
  }

  if (
    /\b(acciughe?|tonno|salmone|spada|bottarga|pesce)\b/i.test(normalized)
  ) {
    allergens.add("pesce");
  }

  if (/\b(gamberetti?|granchio|crostace[io])\b/i.test(normalized)) {
    allergens.add("crostacei");
  }

  if (/\b(frutti di mare|riccio|mollusch[io])\b/i.test(normalized)) {
    allergens.add("molluschi");
  }

  if (/\b(noci|frutta a guscio|frutta secca)\b/i.test(normalized)) {
    allergens.add("frutta a guscio");
  }

  return Array.from(allergens);
}

function cleanName(value: unknown): string {
  let text = safeText(repairCompactMenuText(value), 280);

  text = text.replace(/\(([^)]*)\)/g, (full, inner) => {
    const allergenCount = ALLERGEN_WORDS.filter((item) =>
      item.pattern.test(String(inner || "")),
    ).length;
    return allergenCount > 0 ? "" : full;
  });

  return text
    .replace(/^[•\-–—·|/\\]+\s*/g, "")
    .replace(/^[🍴📋]\s*/gu, "")
    .replace(/\s+\*+$/g, "")
    .replace(/\s*(?:[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]\s*)+$/gu, "")
    .replace(
      /\s*(?:glutine|latte|lattosio|uova?|pesce|crostacei|molluschi|frutta a guscio|frutta secca|sedano|soia|senape|sesamo|solfiti|lupini|arachidi|agrumi)(?:\s*[,;/]\s*(?:glutine|latte|lattosio|uova?|pesce|crostacei|molluschi|frutta a guscio|frutta secca|sedano|soia|senape|sesamo|solfiti|lupini|arachidi|agrumi))*\s*$/i,
      "",
    )
    .replace(/\b\d{1,4}(?:[,.]\d{1,2})?\s*(?:€|euro|eur)?\s*$/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function stripMenuPrice(value: unknown) {
  return safeText(value, 700)
    .replace(/€\.?\s*\d{1,4}(?:[,.]\d{1,2})?/giu, "")
    .replace(/\b\d{1,4}(?:[,.]\d{1,2})?\s*(?:€|euro|eur)\b/giu, "")
    .replace(/\b\d{1,3}(?:[,.]\d{1,2})?\b\s*$/giu, "")
    .replace(/[|]+/g, " ")
    .replace(/\s+[*]+\s*$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function cleanMenuDescription(value: unknown, name = "") {
  let text = safeText(value, 700);
  const cleanItemName = safeText(name, 180);

  if (cleanItemName) {
    text = text.replace(
      new RegExp(`^\\s*${cleanItemName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*`, "iu"),
      "",
    );
  }

  return text
    .replace(/[|]+/g, " ")
    .replace(
      /\s*(?:glutine|latte|lattosio|uova?|pesce|crostacei|molluschi|frutta a guscio|frutta secca|sedano|soia|senape|sesamo|solfiti|lupini|arachidi|agrumi)(?:\s*[,;/]\s*(?:glutine|latte|lattosio|uova?|pesce|crostacei|molluschi|frutta a guscio|frutta secca|sedano|soia|senape|sesamo|solfiti|lupini|arachidi|agrumi))*\s*$/i,
      "",
    )
    .replace(/^[\s,;:·–—.-]+|[\s,;:·–—.-]+$/g, "")
    .replace(/\s*(?:[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]\s*)+$/gu, "")
    .replace(/\s+\*+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function splitMenuNameAndDescription(value: unknown, sectionTitle: string) {
  const withoutPrice = stripMenuPrice(value);
  const explicitParts = withoutPrice
    .split(/\s+[–—-]\s+|\s+·\s+/)
    .map((part) => cleanMenuDescription(part))
    .filter(Boolean);

  if (explicitParts.length > 1) {
    return {
      name: cleanName(explicitParts[0]),
      description: cleanMenuDescription(explicitParts.slice(1).join(" · ")),
    };
  }

  const ingredientStart = withoutPrice.match(
    /\s+(?=(?:pomodoro|mozzarella|bufala|pasta\s+sfoglia|gin|vodka|rum|tequila|mezcal|whisky|vermouth|bitter|tonica|soda|succo|lime|limone|menta|basilico|sciroppo|caff[eè]|latte|acqua|birra)\b)/iu,
  );

  if (ingredientStart?.index != null) {
    const possibleName = cleanName(withoutPrice.slice(0, ingredientStart.index));
    const description = cleanMenuDescription(withoutPrice.slice(ingredientStart.index), possibleName);
    const words = normalizeForSearch(possibleName).split(" ").filter(Boolean);

    if (possibleName && words.length <= 6 && possibleName.length <= 80) {
      return { name: possibleName, description };
    }
  }

  const name = cleanName(withoutPrice);
  const isInformational = ["Servizio e informazioni", "Informazioni allergeni", "Condizioni"].includes(
    sectionTitle,
  );

  return {
    name,
    description: isInformational ? cleanMenuDescription(withoutPrice, name) : "",
  };
}

function normalizeGeneralPricedRow(row: string, sectionTitle: string): RestaurantMenuLineItem | null {
  const price = parseMenuPrice(row);
  const parts = splitMenuNameAndDescription(row, sectionTitle);

  if (!looksLikeMenuName(parts.name, sectionTitle, price)) {
    return null;
  }

  const raw = safeText(
    [
      parts.name,
      parts.description ? `- ${parts.description}` : "",
      price != null ? `${price.toFixed(2).replace(".", ",")} €` : "",
    ]
      .filter(Boolean)
      .join(" "),
    900,
  );

  return {
    sectionTitle,
    name: parts.name,
    price,
    allergens: collectAllergens(row),
    frozen: /\*/.test(row) || /\bsurgelat[oi]\b|\bcongelat[oi]\b/i.test(row),
    raw,
  };
}

function wineProducerMatch(value: string) {
  return WINE_PRODUCER_HINTS.map((producer) => {
    const match = value.match(
      new RegExp(`\\b${producer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "iu"),
    );
    return match && match.index != null
      ? { producer, index: match.index, length: match[0].length }
      : null;
  })
    .filter((match): match is { producer: string; index: number; length: number } => Boolean(match))
    .sort((a, b) => a.index - b.index)[0] ?? null;
}

function stripLeadingWinePairingNoise(value: string) {
  const text = safeText(value, 500);
  const startMatch = text.match(WINE_NAME_START_HINT);
  if (!startMatch || startMatch.index == null || startMatch.index <= 0) {
    return text;
  }

  const leading = normalizeForSearch(text.slice(0, startMatch.index));
  if (
    /^(per|con|dall|dall aperitivo|all aperitivo|ottimo|ottima|indicato|indicata|ideale|si abbina|si sposa)/i.test(
      leading,
    )
  ) {
    return safeText(text.slice(startMatch.index), 500);
  }

  return text;
}

function normalizeWineName(value: unknown) {
  let text = cleanName(value)
    .replace(/[€]+/g, "")
    .replace(
      /\b(?:dall['’]?\s*aperitivo|per\s+i\s+palati|ottimo|ottima|perfetto|perfetta|indicato|indicata|ideale|si\s+abbina|si\s+sposa|da\s+abbinare|in\s+abbinamento|in\s+accompagnamento)\b[\s\S]*$/iu,
      "",
    )
    .replace(/\s{2,}/g, " ")
    .trim();

  text = stripLeadingWinePairingNoise(text);

  const producer = wineProducerMatch(text);
  if (producer && producer.index > 0) {
    text = safeText(text.slice(0, producer.index), 180);
  }

  return cleanName(text)
    .replace(/\b(?:ottimo|ottima|perfetto|perfetta|indicato|indicata|ideale)\b.*$/iu, "")
    .replace(/^[\s,;:·–—.-]+|[\s,;:·–—.-]+$/g, "")
    .trim();
}

function normalizeWineItemName(value: unknown) {
  return cleanWinePairing(value)
    .replace(/\b(?:docg?\s*(?:superiore|riserva)?|igt|dop)\b(?:\s+vino\s+da)?\s*$/iu, "")
    .replace(/\b(?:vino\s+da|si\s+abbina|si\s+sposa)\b[\s\S]*$/iu, "")
    .replace(/\b(?:ottimo|ottima|perfetto|perfetta|indicato|indicata|ideale)\b.*$/iu, "")
    .replace(/\b(?:si\s+abbina|si\s+sposa|da\s+abbinare|in\s+abbinamento|in\s+accompagnamento)\b.*$/iu, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,;:·–—.-]+|[\s,;:·–—.-]+$/g, "")
    .trim();
}

function shouldSkipWineSegment(value: unknown, name: string) {
  const normalizedName = normalizeForSearch(name);
  if (!normalizedName || normalizedName.length < 3) return true;
  if (/^(con|per|dall|all|ai|alle|agli)\b/i.test(normalizedName)) return true;

  const text = normalizeForSearch(value);
  const hasProducer = Boolean(wineProducerMatch(safeText(value, 500)));
  const hasWineStart = WINE_NAME_START_HINT.test(safeText(value, 500));
  const startsAsPairing =
    /^(con|per|dall|all|ai|alle|agli|ottimo|ottima|indicato|indicata|ideale)\b/i.test(text);

  return startsAsPairing && !hasProducer && !hasWineStart;
}

function stripWinePrice(value: unknown) {
  return stripMenuPrice(value);
}

function cleanWinePairing(value: unknown) {
  return safeText(value, 700)
    .replace(/[€]+/g, "")
    .replace(/\b(?:docg?|igt|dop)\b\s+(?=superiore|riserva)/giu, "$&")
    .replace(/^[\s,;:·–—.-]+|[\s,;:·–—.-]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function cleanWineDetail(value: unknown) {
  return cleanWinePairing(value)
    .replace(/\b(?:si\s+abbina|si\s+sposa|ottimo|ottima|indicato|indicata|ideale|favoloso|sublime|eccezionale|esalta)\b[\s\S]*$/iu, "")
    .replace(/^[\s,;:·–—.-]+|[\s,;:·–—.-]+$/g, "")
    .trim();
}

function validWinePrice(price: number | null) {
  return price != null && price >= 4;
}

function parseValidWinePrice(value: unknown): number | null {
  const price = parseMenuPrice(value);
  return validWinePrice(price) ? price : null;
}

function winePairingStartIndex(value: unknown) {
  const text = safeText(value, 700);
  const match = text.match(
    /\b(?:dall['’]?\s*aperitivo|l['’]?\s*aperitivo|per\s+i\s+palati|ottimo|ottima|perfetto|perfetta|indicato|indicata|ideale|si\s+abbina|si\s+sposa|da\s+abbinare|in\s+abbinamento|in\s+accompagnamento|compagno\s+perfetto|destinato|favoloso|sublime|eccezionale|predilige|esalta|consigliato|apprezzato|trova\s+il\s+giusto|carni|salumi|minestre|primi|secondi|antipasti|aperitivi)\b/iu,
  );
  return match?.index ?? -1;
}

function normalizeWinePricedRow(row: string, sectionTitle: string): RestaurantMenuLineItem | null {
  const tableItem = normalizeWineTableRow(row, sectionTitle);
  if (tableItem) return tableItem;

  const price = parseValidWinePrice(row);
  if (price == null) return null;

  const withoutPrice = stripWinePrice(row);
  if (!withoutPrice) return null;

  const pairingIndex = winePairingStartIndex(withoutPrice);
  const beforePairing = cleanWinePairing(
    pairingIndex >= 0 ? withoutPrice.slice(0, pairingIndex) : withoutPrice,
  );
  const pairing = cleanWinePairing(pairingIndex >= 0 ? withoutPrice.slice(pairingIndex) : "");
  const producer = wineProducerMatch(beforePairing);
  const beforeProducer = producer
    ? cleanWinePairing(beforePairing.slice(0, producer.index))
    : beforePairing;
  const afterProducer = producer
    ? cleanWineDetail(beforePairing.slice(producer.index + producer.length))
    : "";
  const name = normalizeWineItemName(beforeProducer);

  if (!name || shouldSkipWineSegment(row, name)) return null;

  const raw = safeText(
    [
      name,
      producer?.producer ? `Cantina: ${producer.producer}` : "",
      afterProducer ? `Dettagli: ${afterProducer}` : "",
      pairing ? `Abbinamento: ${pairing}` : "",
      `${price.toFixed(2).replace(".", ",")} €`,
    ]
      .filter(Boolean)
      .join("; "),
    900,
  );

  return {
    sectionTitle,
    name,
    price,
    allergens: collectAllergens(row),
    frozen: false,
    raw,
  };
}

function normalizeWineTableRow(row: string, sectionTitle: string): RestaurantMenuLineItem | null {
  if (!row.includes("|")) return null;

  const price = parseValidWinePrice(row);
  if (price == null) return null;

  const columns = row
    .split("|")
    .map((column) => cleanWinePairing(stripWinePrice(column)))
    .filter(Boolean);
  if (columns.length < 3) return null;

  const producerColumnIndex = columns.findIndex((column) => wineProducerMatch(column));
  const producerColumn =
    producerColumnIndex >= 0 ? columns[producerColumnIndex] : "";
  const producer = wineProducerMatch(producerColumn);
  const nameColumns =
    producerColumnIndex > 0 ? columns.slice(0, producerColumnIndex) : columns.slice(0, 1);
  const detailColumns =
    producerColumnIndex >= 0
      ? columns.slice(producerColumnIndex + 1)
      : columns.slice(nameColumns.length);
  const name = normalizeWineItemName(nameColumns.join(" "));
  if (!name || shouldSkipWineSegment(row, name)) return null;

  const [firstDetail = "", ...otherDetails] = detailColumns.map((column) => cleanWineDetail(column)).filter(
    (column) => normalizeForSearch(column) !== normalizeForSearch(name),
  );
  const raw = safeText(
    [
      name,
      producer?.producer ? `Cantina: ${producer.producer}` : "",
      firstDetail ? `Dettagli: ${firstDetail}` : "",
      otherDetails.length ? `Abbinamento: ${otherDetails.join(" - ")}` : "",
      `${price.toFixed(2).replace(".", ",")} €`,
    ]
      .filter(Boolean)
      .join("; "),
    900,
  );

  return {
    sectionTitle,
    name,
    price,
    allergens: collectAllergens(row),
    frozen: false,
    raw,
  };
}

function mergeWinePrefixWithTableRow(prefix: string, row: string) {
  const cleanPrefix = normalizeWineItemName(prefix);
  if (!cleanPrefix || !row.includes("|")) return row;

  const columns = row.split("|");
  const firstColumn = cleanWinePairing(columns[0]);
  const mergedFirstColumn = [cleanPrefix, firstColumn]
    .filter(Boolean)
    .join(" ")
    .replace(/\s{2,}/g, " ")
    .trim();

  return [mergedFirstColumn, ...columns.slice(1)].join(" | ");
}

function looksLikeWineNamePrefix(row: string, nextRow: string | undefined) {
  const text = normalizeForSearch(row);
  if (!text || row.includes("|") || parseMenuPrice(row) != null) return false;
  if (!nextRow || !nextRow.includes("|") || parseMenuPrice(nextRow) == null) return false;
  if (detectSectionTitle(row, { documentKind: "wine_list" })) return false;
  if (/^(con|per|dall|all|ai|alle|agli|ottimo|ottima|si abbina|si sposa)\b/i.test(text)) {
    return false;
  }
  return text.split(" ").filter(Boolean).length <= 5;
}

function looksLikeWineContinuation(row: string) {
  const text = normalizeForSearch(row);
  if (!text || parseMenuPrice(row) != null || detectSectionTitle(row, { documentKind: "wine_list" })) {
    return false;
  }

  return (
    /^(con|per|dall|all|ai|alle|agli|ottimo|ottima|indicato|indicata|ideale|si abbina|si sposa|carni|salumi|minestre|primi|secondi|antipasti|aperitivi|formaggi|grigliate|pesce|aragosta|crostacei)\b/i.test(
      text,
    ) ||
    text.split(" ").length <= 5
  );
}

function extractWineListLineDetailsFromRows(
  rows: string[],
): RestaurantMenuLineExtraction {
  const items: RestaurantMenuLineItem[] = [];
  const notes: string[] = [];
  const ignored: RestaurantMenuLineExtraction["ignored"] = [];
  const seen = new Set<string>();
  let sectionTitle = "Carta vini";
  let pendingNamePrefix = "";

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    let row = rows[rowIndex];
    const rowSection = detectSectionTitle(row, { documentKind: "wine_list" });

    if (rowSection && parseMenuPrice(row) == null) {
      sectionTitle = rowSection;
      pendingNamePrefix = "";
      continue;
    }

    if (parseMenuPrice(row) == null) {
      if (looksLikeWineNamePrefix(row, rows[rowIndex + 1])) {
        pendingNamePrefix = row;
        continue;
      }
      ignored.push({ reason: "noise", raw: safeText(row, 400) });
      continue;
    }

    if (pendingNamePrefix) {
      row = mergeWinePrefixWithTableRow(pendingNamePrefix, row);
      pendingNamePrefix = "";
    }

    const continuationRows: string[] = [];
    for (let nextIndex = rowIndex + 1; nextIndex < rows.length; nextIndex += 1) {
      const nextRow = rows[nextIndex];
      if (!looksLikeWineContinuation(nextRow)) break;
      continuationRows.push(nextRow);
      rowIndex = nextIndex;
    }

    const combinedRow = safeText([row, ...continuationRows].join(" "), 1200);
    const item = normalizeWinePricedRow(combinedRow, sectionTitle);

    if (!item) {
      ignored.push({ reason: "noise", raw: safeText(combinedRow, 400) });
      continue;
    }

    pushUniqueItem(items, seen, item);
    if (items.length >= MAX_MENU_LINES) break;
  }

  return { items, notes, ignored };
}

function looksLikeMenuName(value: unknown, sectionTitle: string, price: number | null): boolean {
  const name = safeText(value, 280);
  const normalized = normalizeForSearch(name);
  if (!name || !normalized || !/\p{L}/u.test(name)) return false;

  const words = normalized.split(" ").filter(Boolean);
  if (words.length > 24) return false;

  if (price != null) return true;
  if (hasAnyHint(name, MENU_WORD_HINTS)) return true;

  return [
    "Vini",
    "Bevande",
    "Cocktail e Aperitivi",
    "Dessert",
    "Contorni",
    "Taglieri e Condivisione",
    "Pizzeria",
    "Sushi e Crudi",
    "Buffet",
    "Tapas e Assaggi",
  ].includes(sectionTitle);
}

function titleFromFollowingMenuRow(
  value: unknown,
  options?: RestaurantMenuLineExtractionOptions,
): {
  name: string;
  sectionTitle?: string;
} | null {
  const raw = safeText(repairCompactMenuText(value), 120);
  const normalized = normalizeForSearch(raw);

  if (!raw || !normalized || parseMenuPrice(raw) != null) return null;
  if (ignoredReasonForLine(raw)) return null;

  const directSection = detectSectionTitle(raw, options);
  if (directSection) return null;

  const embeddedSection = findLastSectionHint(raw, options);
  const sectionTitle = embeddedSection?.title;
  const nameSource = embeddedSection
    ? safeText(raw.slice(embeddedSection.index + embeddedSection.length), 90)
    : raw;
  const name = cleanName(nameSource);
  const words = normalizeForSearch(name).split(" ").filter(Boolean);

  if (!name || !/\p{L}/u.test(name)) return null;
  if (name.includes(",") || words.length > 5 || name.length > 60) return null;

  return { name, sectionTitle };
}

function titleFromLeadingMenuDetails(value: unknown): string {
  const raw = safeText(repairCompactMenuText(value), 180);
  if (!raw || parseMenuPrice(raw) != null || !raw.includes(",")) return "";

  const match = raw.match(
    /^(.{2,60}?)\s+(?=(?:pomodoro|mozzarella|bufala|pasta\s+sfoglia)\b)/iu,
  );
  const name = cleanName(match?.[1] || "");
  const words = normalizeForSearch(name).split(" ").filter(Boolean);

  if (!name || !/\p{L}/u.test(name)) return "";
  if (name.includes(",") || words.length > 5 || name.length > 60) return "";

  return name;
}

function looksLikePizzaDetailRow(value: unknown): boolean {
  return /\b(pasta sfoglia|pomodoro|mozzarella|bufala|impasto|pizzeria|pizza|pizze)\b/i.test(
    normalizeForSearch(value),
  );
}

function looksLikeSweetPizzaRow(value: unknown): boolean {
  return /\b(nutella|cioccolato|crema|dolce pizza|pizza dolce)\b/i.test(
    normalizeForSearch(value),
  );
}

function inferSectionFromPricedText(value: unknown, currentSectionTitle: string) {
  const text = normalizeForSearch(value);
  if (!text) return currentSectionTitle;

  const looksLikePizzaIngredients =
    currentSectionTitle === "Pizzeria" &&
    /\b(pomodoro|mozzarella|bufala|gorgonzola|pecorino|ovinfort?h|macomer|capperi|acciughe?|radicchio|pesto|rucola|friarielli|porcini|carciofini|salmone affumicato|tonno affumicato)\b/i.test(
      text,
    );

  if (looksLikePizzaIngredients) {
    return looksLikeSweetPizzaRow(text) ? "Dessert" : "Pizzeria";
  }

  if (/\b(schiacciata|marinara|margherita|napoli|capricciosa|diavola|pizza|pizze|pizzeria)\b/i.test(text)) {
    return looksLikeSweetPizzaRow(text) ? "Dessert" : "Pizzeria";
  }

  if (
    /\b(spaghetti|linguine|fregola|trofie|ravioli|gnocchi|risotto|lasagn|tagliatell|paccheri|orecchiette)\b/i.test(
      text,
    )
  ) {
    return "Primi";
  }

  if (
    /\b(frittura|calamari|tagliata|costata|filetto|pollo|agnello|manzo|cavallo|arrosto|grigliata)\b/i.test(
      text,
    )
  ) {
    return "Secondi";
  }

  if (/\b(tiramisu|tiramisù|panna cotta|cheesecake|dolce|dessert)\b/i.test(text)) {
    return "Dessert";
  }

  if (/\b(integrale|multicereale|sem(p|pl)ici|premium|affumicati|carbon vegetale|mozzarella ad|aggiunt[ae]|impast[io])\b/i.test(text)) {
    return "Impasti e aggiunte";
  }

  if (/\b(servizio|coperto)\b/i.test(text)) {
    return "Servizio e informazioni";
  }

  return currentSectionTitle;
}

function normalizePairedMenuRows(args: {
  detailRow: string;
  titleRow: string;
  currentSectionTitle: string;
  options?: RestaurantMenuLineExtractionOptions;
}): { item: RestaurantMenuLineItem | null; sectionTitle: string } {
  const title = titleFromFollowingMenuRow(args.titleRow, args.options);
  const embeddedSection = findLastSectionHint(args.detailRow, args.options);
  const leadingName = title ? "" : titleFromLeadingMenuDetails(args.titleRow);
  const price = parseMenuPrice(args.detailRow);

  if ((!title && !leadingName) || price == null) {
    return { item: null, sectionTitle: args.currentSectionTitle };
  }

  const name = title?.name || leadingName;
  const normalizedWineName =
    args.options?.documentKind === "wine_list" ? normalizeWineName(name) : name;

  if (
    args.options?.documentKind === "wine_list" &&
    shouldSkipWineSegment(`${args.titleRow} ${args.detailRow}`, normalizedWineName)
  ) {
    return { item: null, sectionTitle: args.currentSectionTitle };
  }

  const pizzaContext =
    args.currentSectionTitle === "Pizzeria" ||
    title?.sectionTitle === "Pizzeria" ||
    looksLikePizzaDetailRow(args.detailRow);
  const sweetPizza = looksLikeSweetPizzaRow(`${name} ${args.detailRow}`);
  const baseSectionTitle = sweetPizza
    ? "Dessert"
    : pizzaContext
      ? "Pizzeria"
      : title?.sectionTitle || embeddedSection?.title || args.currentSectionTitle;
  const sectionTitle =
    args.options?.documentKind === "wine_list"
      ? baseSectionTitle
      : inferSectionFromPricedText(`${name} ${args.detailRow}`, baseSectionTitle);

  if (!looksLikeMenuName(normalizedWineName, sectionTitle, price)) {
    return { item: null, sectionTitle };
  }

  return {
    item: {
      sectionTitle,
      name: normalizedWineName,
      price,
      allergens: collectAllergens(args.detailRow),
      frozen:
        /\*/.test(args.detailRow) ||
        /\bsurgelat[oi]\b|\bcongelat[oi]\b/i.test(args.detailRow),
      raw:
        args.options?.documentKind === "wine_list"
          ? safeText(`${args.titleRow} ${args.detailRow}`, 900)
          : normalizeGeneralPricedRow(
              `${name} - ${cleanMenuDescription(args.detailRow, name)}`,
              sectionTitle,
            )?.raw || safeText(`${args.titleRow} ${args.detailRow}`, 900),
    },
    sectionTitle,
  };
}

function splitIntoCandidateSegments(
  value: unknown,
  options?: RestaurantMenuLineExtractionOptions,
): string[] {
  const line = safeText(repairCompactMenuText(value), 1800);
  if (!line) return [];

  const explicitParts = line
    .split(/\s{2,}|\t+|\s+\|\s+/g)
    .map((part) => safeText(part, 900))
    .filter(Boolean);

  if (explicitParts.length > 1) {
    const rebuilt: string[] = [];
    let pending = "";

    for (const part of explicitParts) {
      const next = pending ? `${pending} ${part}` : part;
      if (parseMenuPrice(next) != null || detectSectionTitle(next, options)) {
        rebuilt.push(next);
        pending = "";
      } else {
        pending = next;
      }
    }

    if (pending) rebuilt.push(pending);
    if (rebuilt.length > 1) return rebuilt;
  }

  const priceMatches = Array.from(
    line.matchAll(
      /\b\d{1,4}(?:[,.]\d{1,2})?(?:\s*(?:€|euro|eur))?\b(?=(?:\s|$|[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]))/giu,
    ),
  ).filter((match) => {
    const raw = match[0] || "";
    const parsed = parseMenuPrice(raw);
    return parsed != null && parsed >= 2 && parsed <= 250;
  });

  if (!priceMatches.length) return [line];

  const output: string[] = [];
  let start = 0;

  for (let index = 0; index < priceMatches.length; index += 1) {
    const match = priceMatches[index];
    const matchIndex = match.index ?? 0;
    const priceEnd = matchIndex + (match[0] || "").length;
    const nextStart = priceMatches[index + 1]?.index ?? line.length;

    let end = priceEnd;
    const tail = line.slice(priceEnd, nextStart);
    const allergenTail = tail.match(
      /^\s*(?:[*]\s*)?(?:[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]\s*)+/u,
    );

    if (allergenTail) end = priceEnd + allergenTail[0].length;

    const segment = safeText(line.slice(start, end), 900);
    if (segment) output.push(segment);

    start = end;
  }

  const rest = safeText(line.slice(start), 900);
  if (rest) output.push(rest);

  return output;
}

function normalizeSegment(
  segment: string,
  currentSectionTitle: string,
  options?: RestaurantMenuLineExtractionOptions,
): { item: RestaurantMenuLineItem | null; sectionTitle: string } {
  if (ignoredReasonForLine(segment)) {
    return { item: null, sectionTitle: currentSectionTitle };
  }

  const directSection = detectSectionTitle(segment, options);
  if (directSection && parseMenuPrice(segment) == null) {
    return { item: null, sectionTitle: directSection };
  }

  let sectionTitle = currentSectionTitle;
  let rawName = segment;
  const embeddedSection = findLastSectionHint(segment, options);

  if (embeddedSection) {
    sectionTitle = embeddedSection.title;
    rawName = safeText(
      segment.slice(embeddedSection.index + embeddedSection.length),
      700,
    );
  }

  const price = parseMenuPrice(segment);

  if (options?.documentKind !== "wine_list") {
    sectionTitle = inferSectionFromPricedText(rawName, sectionTitle);
    const item = normalizeGeneralPricedRow(rawName, sectionTitle);
    return { item, sectionTitle };
  }

  const name =
    options?.documentKind === "wine_list"
      ? normalizeWineName(rawName)
      : cleanName(rawName);

  if (options?.documentKind === "wine_list" && shouldSkipWineSegment(segment, name)) {
    return { item: null, sectionTitle };
  }

  if (!looksLikeMenuName(name, sectionTitle, price)) {
    return { item: null, sectionTitle };
  }

  return {
    item: {
      sectionTitle,
      name,
      price,
      allergens: collectAllergens(segment),
      frozen: /\*/.test(segment) || /\bsurgelat[oi]\b|\bcongelat[oi]\b/i.test(segment),
      raw: safeText(segment, 900),
    },
    sectionTitle,
  };
}

function pushUniqueNote(notes: string[], note: string) {
  const clean = safeText(note, 300);
  if (!clean) return;
  const key = normalizeForSearch(clean);
  if (!key || notes.some((item) => normalizeForSearch(item) === key)) return;
  notes.push(clean);
}

function isPriceOnlyLine(value: unknown) {
  return /^\s*\d{1,3}(?:[,.]\d{1,2})?\s*(?:€|euro|eur)?\s*$/i.test(
    safeText(value, 40),
  );
}

function comparableItemName(value: unknown) {
  return normalizeForSearch(value)
    .replace(/\b(?:docg?|igt|dop|superiore|riserva|brut|rose|rose|rosato|champagne|prosecco|vino|cantina|abbinamento|dettagli)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sameMenuItem(a: RestaurantMenuLineItem, b: RestaurantMenuLineItem) {
  if (normalizeForSearch(a.sectionTitle) !== normalizeForSearch(b.sectionTitle)) return false;

  const aName = comparableItemName(a.name);
  const bName = comparableItemName(b.name);
  if (!aName || !bName) return false;

  const samePrice =
    a.price == null ||
    b.price == null ||
    Math.abs(Number(a.price) - Number(b.price)) < 0.01;

  if (!samePrice) return false;
  if (aName === bName) return true;

  const shorter = aName.length <= bName.length ? aName : bName;
  const longer = aName.length > bName.length ? aName : bName;

  return shorter.length >= 6 && longer.includes(shorter);
}

function pushUniqueItem(
  items: RestaurantMenuLineItem[],
  seen: Set<string>,
  item: RestaurantMenuLineItem,
) {
  const key = `${normalizeForSearch(item.sectionTitle)}|${normalizeForSearch(
    item.name,
  )}`;

  if (seen.has(key)) return false;
  if (items.some((existing) => sameMenuItem(existing, item))) return false;

  seen.add(key);
  items.push(item);
  return true;
}

function allergenLegendRawRows(rows: string[], startIndex: number) {
  const output = [rows[startIndex]];

  for (let index = startIndex + 1; index < rows.length; index += 1) {
    const row = rows[index];
    const normalized = normalizeForSearch(row);
    if (!normalized || parseMenuPrice(row) != null) break;

    const allergenCount = ALLERGEN_WORDS.filter((item) =>
      item.pattern.test(row),
    ).length;
    if (allergenCount < 2 || normalized.length > 160) break;

    output.push(row);
  }

  return output;
}

export function extractRestaurantMenuLineDetailsFromText(
  text: string,
  options: RestaurantMenuLineExtractionOptions = {},
): RestaurantMenuLineExtraction {
  const rows = repairCompactMenuText(String(text || ""))
    .slice(0, MAX_TEXT_CHARS)
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => safeText(line, 1800))
    .filter(Boolean);

  if (options.documentKind === "wine_list") {
    return extractWineListLineDetailsFromRows(rows);
  }

  const items: RestaurantMenuLineItem[] = [];
  const notes: string[] = [];
  const ignored: RestaurantMenuLineExtraction["ignored"] = [];
  const seen = new Set<string>();
  let sectionTitle = options.documentKind === "wine_list" ? "Carta vini" : "Portate";

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex];
    const nextRow = rows[rowIndex + 1];

    if (isCoverChargeLine(row)) {
      const priceFromRow = parseMenuPrice(row);
      const priceFromNext =
        nextRow && isPriceOnlyLine(nextRow) ? parseMenuPrice(nextRow) : null;
      const price = priceFromRow ?? priceFromNext;
      const raw = safeText(
        priceFromNext != null ? `${row} ${nextRow}` : row,
        900,
      );

      pushUniqueItem(items, seen, {
        sectionTitle: "Servizio e informazioni",
        name: "Servizio e coperto",
        price,
        allergens: [],
        frozen: false,
        raw,
      });
      pushUniqueNote(notes, raw);

      if (priceFromNext != null) rowIndex += 1;
      if (items.length >= MAX_MENU_LINES) return { items, notes, ignored };
      continue;
    }

    if (isAllergenLegendLine(row)) {
      const legendRows = allergenLegendRawRows(rows, rowIndex);
      const raw = safeText(legendRows.join(" "), 900);

      pushUniqueItem(items, seen, {
        sectionTitle: "Informazioni allergeni",
        name: "Legenda allergeni",
        price: null,
        allergens: collectAllergens(raw),
        frozen: false,
        raw,
      });
      pushUniqueNote(notes, raw);

      rowIndex += legendRows.length - 1;
      if (items.length >= MAX_MENU_LINES) return { items, notes, ignored };
      continue;
    }

    const ignoredReason = ignoredReasonForLine(row);
    if (ignoredReason) {
      ignored.push({ reason: ignoredReason, raw: safeText(row, 400) });
      if (ignoredReason === "cover_charge") {
        pushUniqueNote(notes, safeText(row, 300));
      }
      continue;
    }

    const rowSection = detectSectionTitle(row, options);
    if (rowSection && parseMenuPrice(row) == null) {
      sectionTitle = rowSection;
      if (rowSection === "Condizioni") pushUniqueNote(notes, safeText(row, 300));
      continue;
    }

    if (nextRow && parseMenuPrice(row) != null) {
      const paired = normalizePairedMenuRows({
        detailRow: row,
        titleRow: nextRow,
        currentSectionTitle: sectionTitle,
        options,
      });

      if (paired.item) {
        sectionTitle = paired.sectionTitle;

        pushUniqueItem(items, seen, paired.item);

        rowIndex += 1;

        if (items.length >= MAX_MENU_LINES) {
          return { items, notes, ignored };
        }

        continue;
      }
    }

    for (const segment of splitIntoCandidateSegments(row, options)) {
      const normalized = normalizeSegment(segment, sectionTitle, options);
      sectionTitle = normalized.sectionTitle;

      if (!normalized.item) continue;

      pushUniqueItem(items, seen, normalized.item);

      if (items.length >= MAX_MENU_LINES) {
        return { items, notes, ignored };
      }
    }
  }

  return { items, notes, ignored };
}

export function extractRestaurantMenuLinesFromText(
  text: string,
): RestaurantMenuLineItem[] {
  return extractRestaurantMenuLineDetailsFromText(text).items;
}
