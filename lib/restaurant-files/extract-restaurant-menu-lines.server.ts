export type RestaurantMenuLineItem = {
  sectionTitle: string;
  name: string;
  price: number | null;
  allergens: string[];
  frozen: boolean;
  raw: string;
};

const MAX_TEXT_CHARS = 80_000;
const MAX_MENU_LINES = 240;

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
    hints: ["antipasti di mare", "antipasti di terra", "antipasti", "antipasto"],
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
    hints: ["frutta e dessert della casa", "dessert", "dolci", "dolce"],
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
    hints: ["pizzeria", "pizze", "pizza"],
  },
  {
    title: "Menu Bambini",
    hints: ["menu bambini", "menù bambini", "bambini", "bimbi"],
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

function parseMenuPrice(value: unknown): number | null {
  const raw = safeText(value, 80);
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
    normalized.includes("codice fiscale")
  );
}

function isCoverChargeLine(value: unknown): boolean {
  const normalized = normalizeForSearch(value);
  return (
    /\bcoperto\b/.test(normalized) ||
    normalized.includes("servizio e coperto") ||
    normalized.includes("servizio incluso")
  );
}

function detectSectionTitle(value: unknown): string | null {
  const normalized = normalizeForSearch(repairCompactMenuText(value));
  if (!normalized) return null;

  for (const section of SECTION_HINTS) {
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

function findLastSectionHint(value: unknown): {
  title: string;
  index: number;
  length: number;
} | null {
  const text = safeText(repairCompactMenuText(value), 900);
  if (!text) return null;

  let best: { title: string; index: number; length: number } | null = null;

  for (const section of SECTION_HINTS) {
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

  for (const char of Array.from(raw)) {
    const mapped = ALLERGEN_EMOJI_MAP[char];
    if (mapped) allergens.add(mapped);
  }

  for (const item of ALLERGEN_WORDS) {
    if (item.pattern.test(raw)) allergens.add(item.label);
  }

  return Array.from(allergens);
}

function cleanName(value: unknown): string {
  return safeText(repairCompactMenuText(value), 280)
    .replace(/^[•\-–—·|/\\]+\s*/g, "")
    .replace(/^[🍴📋]\s*/gu, "")
    .replace(/\s+\*+$/g, "")
    .replace(/\s*(?:[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]\s*)+$/gu, "")
    .replace(/\b\d{1,4}(?:[,.]\d{1,2})?\s*(?:€|euro|eur)?\s*$/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function splitIntoCandidateSegments(value: unknown): string[] {
  const line = safeText(repairCompactMenuText(value), 1800);
  if (!line) return [];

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
): { item: RestaurantMenuLineItem | null; sectionTitle: string } {
  if (isNoiseLine(segment) || isCoverChargeLine(segment)) {
    return { item: null, sectionTitle: currentSectionTitle };
  }

  const directSection = detectSectionTitle(segment);
  if (directSection && parseMenuPrice(segment) == null) {
    return { item: null, sectionTitle: directSection };
  }

  let sectionTitle = currentSectionTitle;
  let rawName = segment;
  const embeddedSection = findLastSectionHint(segment);

  if (embeddedSection) {
    sectionTitle = embeddedSection.title;
    rawName = safeText(
      segment.slice(embeddedSection.index + embeddedSection.length),
      700,
    );
  }

  const price = parseMenuPrice(segment);
  const name = cleanName(rawName);

  if (!name || name.length < 2 || !/\p{L}/u.test(name)) {
    return { item: null, sectionTitle };
  }

  if (price == null && name.split(" ").length < 2) {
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

export function extractRestaurantMenuLinesFromText(
  text: string,
): RestaurantMenuLineItem[] {
  const rows = repairCompactMenuText(String(text || ""))
    .slice(0, MAX_TEXT_CHARS)
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => safeText(line, 1800))
    .filter(Boolean);

  const items: RestaurantMenuLineItem[] = [];
  const seen = new Set<string>();
  let sectionTitle = "Portate";

  for (const row of rows) {
    if (isNoiseLine(row)) continue;

    const rowSection = detectSectionTitle(row);
    if (rowSection && parseMenuPrice(row) == null) {
      sectionTitle = rowSection;
      continue;
    }

    for (const segment of splitIntoCandidateSegments(row)) {
      const normalized = normalizeSegment(segment, sectionTitle);
      sectionTitle = normalized.sectionTitle;

      if (!normalized.item) continue;

      const key = `${normalizeForSearch(normalized.item.sectionTitle)}|${normalizeForSearch(
        normalized.item.name,
      )}`;

      if (seen.has(key)) continue;

      seen.add(key);
      items.push(normalized.item);

      if (items.length >= MAX_MENU_LINES) return items;
    }
  }

  return items;
}
