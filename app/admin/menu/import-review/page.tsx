"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  ClipboardList,
  FileText,
  GlassWater,
  PenLine,
  Plus,
  Search,
  Star,
  Trash2,
  UtensilsCrossed,
  Wine,
} from "lucide-react";
import {
  normalizeRestaurantMenuDraft,
  normalizeRestaurantMenuSections,
  type RestaurantMenuDraft as MenuDraft,
  type RestaurantMenuItem as MenuItem,
  type RestaurantMenuKind as MenuKind,
  type RestaurantMenuSection as MenuSection,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";
import type {
  RestaurantMenuAllergenCode,
  RestaurantMenuArchiveItem,
} from "@/lib/restaurant-menu/restaurant-menu-items-normalize";
import { useRestaurantStore } from "@/lib/store";
import { MenuImportBottomBar } from "./_components/MenuImportBottomBar";
import { MenuImportItemRow } from "./_components/MenuImportItemRow";
import { MenuImportNoraSummary } from "./_components/MenuImportNoraSummary";
import { MenuImportSidebar } from "./_components/MenuImportSidebar";
import { MenuImportStepBar } from "./_components/MenuImportStepBar";

type ReviewCandidate = {
  id?: string;
  title?: string;
  subtitle?: string;
  target?: string;
  previewItems?: string[];
  missingFields?: string[];
  warnings?: string[];
};

type ImportReviewPayload = {
  title?: string;
  subtitle?: string;
  fileName?: string;
  candidates?: ReviewCandidate[];
  recoveryRows?: string[];
  sourceFile?: { id?: string; originalFileName?: string } | null;
};

const IMPORT_STORAGE_KEY = "wepax:restaurant-menu-import-review:v1";
const LEGACY_IMPORT_STORAGE_KEY = "wepax:event-menu-import-review:v1";
const DRAFT_STORAGE_KEY = "wepax:restaurant-menu-draft:v1";

const ALLERGENS = [
  { icon: "🌾", label: "Glutine" },
  { icon: "🦐", label: "Crostacei" },
  { icon: "🥚", label: "Uova" },
  { icon: "🐟", label: "Pesce" },
  { icon: "🥜", label: "Arachidi" },
  { icon: "🫘", label: "Soia" },
  { icon: "🥛", label: "Latte" },
  { icon: "🌰", label: "Frutta a guscio" },
  { icon: "🥬", label: "Sedano" },
  { icon: "🟡", label: "Senape" },
  { icon: "🌱", label: "Sesamo" },
  { icon: "🧂", label: "Solfiti" },
  { icon: "🐚", label: "Molluschi" },
  { icon: "🫛", label: "Lupini" },
  { icon: "🍊", label: "Agrumi" },
  { icon: "🍏", label: "Mele" },
  { icon: "🍇", label: "Vino o derivati" },
];

const ARCHIVE_ALLERGEN_ICONS: Record<RestaurantMenuAllergenCode, string> = {
  gluten: "🌾",
  crustaceans: "🦐",
  eggs: "🥚",
  fish: "🐟",
  peanuts: "🥜",
  soybeans: "🫘",
  milk: "🥛",
  nuts: "🌰",
  celery: "🥬",
  mustard: "🟡",
  sesame: "🌱",
  sulphites: "🧂",
  lupin: "🫛",
  molluscs: "🐚",
};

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
  "La Tunella",
  "Damilano",
  "Casanova di Neri",
  "Cusumano",
  "Surrau",
  "Sedilesu",
  "Siddura",
  "Capichera",
  "Korem",
  "Contini",
  "Piper Heidsieck",
  "Masciarelli",
  "Castello di Volpaia",
  "Sardus Pater",
  "Masone Mannu",
  "Tondini",
];

const KIND_OPTIONS: Array<{ value: MenuKind; label: string; icon: typeof UtensilsCrossed }> = [
  { value: "food", label: "Carta principale", icon: UtensilsCrossed },
  { value: "tasting", label: "Menu degustazione", icon: Star },
  { value: "daily", label: "Menu del giorno", icon: CalendarDays },
  { value: "wine", label: "Carta vini", icon: Wine },
  { value: "cocktail", label: "Cocktail", icon: GlassWater },
  { value: "beverage", label: "Bevande", icon: GlassWater },
  { value: "dessert", label: "Dessert", icon: FileText },
  { value: "price_list", label: "Listino", icon: ClipboardList },
  { value: "custom", label: "Sezione personalizzata", icon: PenLine },
];

const EMPTY_ITEM: Omit<MenuItem, "id"> = {
  name: "",
  price: "",
  allergens: [],
  note: "",
  producer: "",
  vintage: "",
  region: "",
  tags: [],
  image: "",
};

const FIELD_CLASS =
  "min-w-0 rounded-lg border border-stone-700 bg-[#22221f] px-3 py-2 text-sm text-stone-50 placeholder:text-stone-500 outline-none focus:border-stone-300";
const FIELD_STRONG_CLASS =
  "min-w-0 rounded-lg border border-stone-700 bg-[#22221f] px-3 py-2 text-sm font-semibold text-stone-50 placeholder:text-stone-500 outline-none focus:border-stone-300";

function safeText(value: unknown, max = 500) {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeForSearch(value: unknown) {
  return safeText(value, 2_000)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function inferMenuKind(value: unknown): MenuKind {
  const text = normalizeForSearch(value);
  if (text.includes("degustazione")) return "tasting";
  if (text.includes("giorno")) return "daily";
  if (text.includes("carta vini") || text.includes("vini")) return "wine";
  if (text.includes("cocktail") || text.includes("aperitivo")) return "cocktail";
  if (text.includes("caffetteria") || text.includes("bevande")) return "beverage";
  if (text.includes("dessert") || text.includes("dolci")) return "dessert";
  if (text.includes("listino")) return "price_list";
  return "food";
}

function menuKindFromParam(value: unknown): MenuKind | null {
  const raw = safeText(value, 40);
  return KIND_OPTIONS.some((item) => item.value === raw) ? (raw as MenuKind) : null;
}

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function sectionLabelForKind(kind: MenuKind) {
  if (kind === "wine") return "Tipologia vini";
  if (kind === "cocktail") return "Famiglia cocktail";
  if (kind === "beverage") return "Famiglia bevande";
  if (kind === "tasting") return "Portata";
  if (kind === "daily") return "Categoria del giorno";
  if (kind === "dessert") return "Categoria dolci";
  if (kind === "price_list") return "Categoria listino";
  return "Categoria";
}

function defaultSectionTitle(kind: MenuKind) {
  if (kind === "wine") return "Vini bianchi";
  if (kind === "cocktail") return "Cocktail signature";
  if (kind === "beverage") return "Bevande analcoliche";
  if (kind === "tasting") return "Portata 1";
  if (kind === "daily") return "Proposte del giorno";
  if (kind === "dessert") return "Dolci";
  if (kind === "price_list") return "Listino";
  return "Antipasti";
}

function itemLabelForKind(kind: MenuKind) {
  if (kind === "wine") return "vino";
  if (kind === "cocktail") return "cocktail";
  if (kind === "beverage") return "bevanda";
  if (kind === "dessert") return "dolce";
  if (kind === "tasting") return "portata";
  if (kind === "daily") return "proposta";
  if (kind === "price_list") return "voce listino";
  return "voce";
}

function newItemTitleForKind(kind: MenuKind) {
  if (kind === "wine") return "Nuovo vino";
  if (kind === "cocktail") return "Nuovo cocktail";
  if (kind === "beverage") return "Nuova bevanda";
  if (kind === "dessert") return "Nuovo dolce";
  if (kind === "tasting") return "Nuova portata";
  if (kind === "daily") return "Nuova proposta";
  if (kind === "price_list") return "Nuova voce listino";
  return "Nuova voce";
}

function replaceableSectionTitle(section: MenuSection, previousKind: MenuKind) {
  const normalizedTitle = normalizeForSearch(section.title);
  const normalizedDefaults = KIND_OPTIONS.map((option) =>
    normalizeForSearch(defaultSectionTitle(option.value)),
  );
  const genericTitles = ["", "categoria", "nuova categoria", "nuova sezione", "portate", "sezione"];
  return (
    genericTitles.includes(normalizedTitle) ||
    normalizedTitle === normalizeForSearch(defaultSectionTitle(previousKind)) ||
    (section.items.length === 0 && normalizedDefaults.includes(normalizedTitle))
  );
}

function itemPlaceholderForKind(kind: MenuKind) {
  if (kind === "wine") return "Es. Vermentino di Gallura";
  if (kind === "cocktail") return "Es. Negroni della casa";
  if (kind === "beverage") return "Es. Tonica mediterranea";
  if (kind === "dessert") return "Es. Seadas al miele";
  if (kind === "tasting") return "Es. Amuse-bouche";
  return "Es. Fregola allo scoglio";
}

function itemDescriptionLabelForKind(kind: MenuKind) {
  return kind === "wine" ? "Uvaggio o descrizione" : "Descrizione";
}

function itemDescriptionPlaceholderForKind(kind: MenuKind) {
  return kind === "wine"
    ? "Es. Vermentino, note di freschezza, denominazione..."
    : "Ingredienti, provenienza, note di abbinamento...";
}

function itemTagsLabelForKind(kind: MenuKind) {
  return kind === "wine" ? "Abbinamento" : "Caratteristiche";
}

function itemTagsPlaceholderForKind(kind: MenuKind) {
  return kind === "wine"
    ? "Es. Aperitivo, pesce, formaggi delicati..."
    : "Pesce, piccante, vegano, senza glutine...";
}

function isSectionTitle(value: string) {
  const text = safeText(value, 120);
  const normalized = normalizeForSearch(text);
  if (!text || text.length > 70) return false;
  if (/[€]|[🐙🥔🍋🦪🐚🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱🥜🫘🥬🟡🧂🫛]/u.test(text)) return false;
  return (
    text === text.toUpperCase() ||
    ["antipasti", "primi", "secondi", "contorni", "dessert", "vini", "vini bianchi", "vini rossi", "le carni", "cucina di mare", "cucina di terra"].some((hint) => normalized.includes(hint))
  );
}

function cleanWinePairing(value: unknown) {
  return safeText(value, 220)
    .replace(/[€]+/g, "")
    .replace(/^[\s,;:·–—.-]+|[\s,;:·–—.-]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function cleanWineName(value: unknown) {
  return cleanWinePairing(value)
    .replace(/\b(?:docg?\s*(?:superiore|riserva)?|igt|dop)\b\s*$/iu, "")
    .replace(/\b(?:ottimo|ottima|perfetto|perfetta|indicato|indicata|ideale)\b.*$/iu, "")
    .replace(/\b(?:si\s+abbina|si\s+sposa|da\s+abbinare|in\s+abbinamento|in\s+accompagnamento)\b.*$/iu, "")
    .replace(/\s*[-–—]?\s*\bCantina:\s*$/iu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function wineNameBeforeLabels(value: unknown) {
  const raw = safeText(value, 320);
  const marker = raw.search(
    /\s[-–—]\s*(?:Cantina|Uvaggio\/zona|Dettagli|Abbinamento):|\b(?:Cantina|Uvaggio\/zona|Dettagli|Abbinamento):|\bAbbinamento\s+Cantina\b/iu,
  );
  return marker >= 0 ? cleanWineName(raw.slice(0, marker)) : "";
}

function parseWineTextParts(value: unknown) {
  const raw = safeText(value, 320);
  const explicitName = wineNameBeforeLabels(raw);
  const explicitProducer = raw.match(/\bCantina:\s*([^;]+)/iu)?.[1] || "";
  const explicitDetails =
    raw.match(/\b(?:Uvaggio\/zona|Dettagli):\s*([^;]+)/iu)?.[1] || "";
  const vintageMatch = raw.match(/\b(19\d{2}|20\d{2})\b/u);
  const vintage = vintageMatch?.[1] || "";
  const pairingMatch = raw.match(
    /\b(?:abbinamento:|dall['’]?\s*aperitivo|per\s+i\s+palati|ottimo|ottima|perfetto|perfetta|indicato|indicata|ideale|si\s+abbina|si\s+sposa|da\s+abbinare|in\s+abbinamento|in\s+accompagnamento)\b[\s\S]*$/iu,
  );
  const pairing = cleanWinePairing((pairingMatch?.[0] || "").replace(/^abbinamento:\s*/iu, ""));
  const beforePairingRaw = cleanWinePairing(
    (pairingMatch?.index != null ? raw.slice(0, pairingMatch.index) : raw).replace(
      /\b(19\d{2}|20\d{2})\b/u,
      "",
    ),
  );
  const beforePairing = cleanWinePairing(
    beforePairingRaw
      .replace(/\s*[-–—]?\s*\bCantina:\s*[^;]+;?/giu, " ")
      .replace(/\s*;?\s*\b(?:Uvaggio\/zona|Dettagli):\s*[^;]+/giu, " "),
  );
  const producerMatch = WINE_PRODUCER_HINTS.map((producer) => {
    const match = beforePairingRaw.match(
      new RegExp(`\\b${producer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "iu"),
    );
    return match && match.index != null
      ? { producer, index: match.index, length: match[0].length }
      : null;
  })
    .filter((match): match is { producer: string; index: number; length: number } => Boolean(match))
    .sort((a, b) => a.index - b.index)[0];

  const name = explicitName || (producerMatch
    ? cleanWineName(beforePairing.slice(0, producerMatch.index))
    : cleanWineName(beforePairing));
  const producer = cleanWinePairing(explicitProducer || producerMatch?.producer || "");
  const description = cleanWinePairing(explicitDetails);

  return {
    name: name || beforePairing,
    producer,
    vintage,
    description,
    pairing,
  };
}

function parseMenuLine(value: string, kind: MenuKind = "food"): MenuItem {
  const raw = safeText(value, 700);
  const allergens = Array.from(
    new Set(
      Array.from(
        raw.matchAll(/[🐙🥔🍋🦪🐚🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱🥜🫘🥬🟡🧂🫛]/gu),
        (match) => match[0],
      ),
    ),
  );
  const priceMatch =
    raw.match(/€\s*(\d{1,4}(?:[,.]\d{1,2})?)/) ||
    raw.match(/\b(\d{1,4}(?:[,.]\d{1,2})?)\s*€/u) ||
    raw.match(/\b(\d{1,4}(?:[,.]\d{1,2})?)\b(?=\s*(?:[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]|$))/u);
  const price = priceMatch?.[1]?.replace(".", ",") ?? "";
  const withoutPriceAndAllergens = raw
    .replace(/[🐙🥔🍋🦪🐚🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱🥜🫘🥬🟡🧂🫛]/gu, "")
    .replace(/€\s*\d{1,4}(?:[,.]\d{1,2})?/g, "")
    .replace(/\b\d{1,4}(?:[,.]\d{1,2})?\s*€/gu, "")
    .replace(/\b\d{1,4}(?:[,.]\d{1,2})?\b(?=\s*$)/g, "")
    .replace(/\s+\*+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  const nameParts = withoutPriceAndAllergens
    .split(/\s+[–—-]\s+|\s+·\s+/)
    .map((part) => safeText(part, 180))
    .filter(Boolean);
  const inferredAllergens = allergenIconsFromText(withoutPriceAndAllergens);
  const wineParts = kind === "wine" ? parseWineTextParts(withoutPriceAndAllergens) : null;
  const winePairingTag = wineParts?.pairing ? `Abbinamento: ${wineParts.pairing}` : "";
  const itemNote =
    kind === "wine"
      ? safeText(wineParts?.description, 260)
      : safeText(wineParts?.description, 260) ||
        nameParts.slice(1).join(" · ") ||
        (raw.includes("*") ? "Possibile prodotto surgelato" : "");

  return {
    id: uid("item"),
    name:
      safeText(wineParts?.name, 180) ||
      nameParts[0] ||
      withoutPriceAndAllergens ||
      "Voce da completare",
    price,
    allergens: Array.from(new Set([...allergens, ...inferredAllergens])),
    note: itemNote,
    producer: safeText(wineParts?.producer, 120),
    vintage: safeText(wineParts?.vintage, 40),
    region: "",
    tags: winePairingTag ? [winePairingTag] : [],
    image: "",
  };
}

function buildSectionsFromRows(rows: string[], kind: MenuKind = "food"): MenuSection[] {
  const sections: MenuSection[] = [];
  let current: MenuSection | null = null;
  for (const row of rows.map((item) => safeText(item, 700)).filter(Boolean)) {
    if (isSectionTitle(row)) {
      current = { id: uid("section"), title: row.replace(/[🍴📋]/gu, "").trim(), items: [] };
      sections.push(current);
      continue;
    }
    if (!current) {
      current = { id: uid("section"), title: defaultSectionTitle(kind), items: [] };
      sections.push(current);
    }
    current.items.push(parseMenuLine(row, kind));
  }
  return sections.length
    ? sections
    : [{ id: uid("section"), title: defaultSectionTitle(kind), items: [parseMenuLine(newItemTitleForKind(kind), kind)] }];
}

function buildSectionsFromCandidates(
  candidates: ReviewCandidate[],
  kind: MenuKind = "food",
): MenuSection[] {
  const sections = candidates
    .map((candidate) => {
      const rows = (candidate.previewItems ?? [])
        .map((item) => safeText(item, 700))
        .filter(Boolean);

      if (!rows.length) return null;

      return {
        id: uid("section"),
        title: safeText(candidate.title, 120) || defaultSectionTitle(kind),
        items: rows.map((row) => parseMenuLine(row, kind)),
      } satisfies MenuSection;
    })
    .filter((section): section is MenuSection => Boolean(section));

  if (sections.length) return sections;

  return buildSectionsFromRows([], kind);
}

function readImportPayload(): ImportReviewPayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      window.localStorage.getItem(IMPORT_STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_IMPORT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ImportReviewPayload) : null;
  } catch {
    return null;
  }
}

function normalizeDraft(value: unknown): MenuDraft | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<MenuDraft> & { items?: string[] };
  const kind = KIND_OPTIONS.some((item) => item.value === raw.kind) ? raw.kind! : "food";
  const sections = Array.isArray(raw.sections)
    ? normalizeRestaurantMenuSections(raw.sections)
    : buildSectionsFromRows(Array.isArray(raw.items) ? raw.items : [], kind);
  return normalizeRestaurantMenuDraft({ ...raw, kind, sections, note: safeText(raw.note, 500) });
}

function readSavedDraft(): MenuDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    return raw ? normalizeDraft(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function buildDraftFromPayload(payload: ImportReviewPayload | null): MenuDraft {
  const candidates = payload?.candidates ?? [];
  const firstCandidate = candidates[0] ?? null;
  const sourceText = [
    payload?.title,
    payload?.subtitle,
    payload?.fileName,
    ...candidates.flatMap((candidate) => [
      candidate.title,
      candidate.subtitle,
      candidate.target,
    ]),
  ].join(" ");
  const rowsCount = candidates.reduce(
    (total, candidate) => total + (candidate.previewItems?.length ?? 0),
    0,
  );
  const importFindings = [
    candidates.length ? `${candidates.length} sezioni lette` : "",
    rowsCount ? `${rowsCount} voci lette` : "",
  ]
    .map((item) => safeText(item, 180))
    .filter(Boolean);
  const importWarnings = candidates
    .flatMap((candidate) => [
      ...(candidate.missingFields ?? []),
      ...(candidate.warnings ?? []),
    ])
    .map((item) => safeText(item, 180))
    .filter(Boolean);
  const kind = inferMenuKind(sourceText);
  return {
    name:
      safeText(payload?.title, 120) ||
      safeText(payload?.fileName, 120).replace(/\.[^.]+$/, "") ||
      safeText(firstCandidate?.title, 120) ||
      "Nuova carta",
    kind,
    logoText: "",
    logoImage: "",
    season: "",
    note: "Controlla voci, prezzi e allergeni prima di usare questa carta.",
    sections: buildSectionsFromCandidates(candidates, kind),
    sourceFileName: safeText(payload?.sourceFile?.originalFileName, 180) || safeText(payload?.fileName, 180),
    sourceFileId: safeText(payload?.sourceFile?.id, 120) || null,
    status: "draft",
    publicationStatus: "draft",
    publicSlug: "",
    publicToken: "",
    publishedAt: null,
    unpublishedAt: null,
    lastPublicationCheckAt: null,
    publicationWarnings: [],
    publicationBlockers: [],
    publicVersion: 1,
    source: "admin",
    savedAt: null,
    importFindings,
    importWarnings,
  };
}

function kindLabel(kind: MenuKind) {
  return KIND_OPTIONS.find((item) => item.value === kind)?.label ?? "Carta";
}

function allergenLabel(icon: string) {
  return ALLERGENS.find((item) => item.icon === icon)?.label ?? icon;
}

function allergenIconsFromText(value: unknown) {
  const text = normalizeForSearch(value);
  const icons = new Set<string>();

  if (
    /\b(pasta sfoglia|farina|impasto|pizza|focaccia|pinsa|pane|panino|glutine)\b/i.test(
      text,
    )
  ) {
    icons.add("🌾");
  }

  if (
    /\b(mozzarella|bufala|gorgonzola|provolone|grana|parmigiano|pecorino|ovinforth|ovinfort|casizolu|formaggio|ricotta|panna|latte)\b/i.test(
      text,
    )
  ) {
    icons.add("🥛");
  }

  if (/\b(uovo|uova)\b/i.test(text)) icons.add("🥚");
  if (/\b(acciughe?|tonno|salmone|spada|bottarga|pesce)\b/i.test(text)) {
    icons.add("🐟");
  }
  if (/\b(gamberetti?|granchio|crostace[io])\b/i.test(text)) icons.add("🦐");
  if (/\b(frutti di mare|riccio|mollusch[io])\b/i.test(text)) icons.add("🐚");
  if (/\b(noci|frutta a guscio|frutta secca)\b/i.test(text)) icons.add("🌰");

  return Array.from(icons);
}

function archiveItemPrice(item: RestaurantMenuArchiveItem) {
  if (item.priceLabel) return safeText(item.priceLabel.replace(/[€]/g, ""), 40);
  if (typeof item.priceAmount === "number") {
    return item.priceAmount.toLocaleString("it-IT", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  return "";
}

function archiveItemAllergenIcons(item: RestaurantMenuArchiveItem) {
  return Object.entries(item.allergensConfirmed)
    .filter(([, enabled]) => enabled)
    .map(([key]) => ARCHIVE_ALLERGEN_ICONS[key as RestaurantMenuAllergenCode])
    .filter(Boolean);
}

function archiveItemToMenuItem(item: RestaurantMenuArchiveItem): MenuItem {
  const looksLikeWineCategory = /\b(vini|bollicine|bianchi|rossi|rosati|cantina)\b/i.test(
    item.category,
  );
  const internalParts = item.descriptionInternal
    .split("·")
    .map((part) => safeText(part, 120))
    .filter(Boolean);
  const wineParts =
    item.kind === "wine" || looksLikeWineCategory
      ? parseWineTextParts(
          [item.name, item.descriptionCustomer, item.descriptionInternal]
            .filter(Boolean)
            .join(" "),
        )
      : null;
  const note =
    safeText(wineParts?.description, 260) ||
    safeText(item.descriptionCustomer, 260) ||
    safeText(item.ingredients.join(", "), 260) ||
    safeText(item.descriptionInternal, 260);
  const tags = [
    item.kind === "wine" ? "Vino" : "",
    wineParts?.pairing ? `Abbinamento: ${wineParts.pairing}` : "",
    item.kind === "cocktail" ? "Cocktail" : "",
    item.kind === "drink" ? "Bevanda" : "",
    item.kind === "dessert" ? "Dessert" : "",
    item.status === "to_review" ? "Da controllare" : "",
  ];

  return {
    id: uid("item"),
    name: safeText(wineParts?.name, 180) || item.name,
    price: archiveItemPrice(item),
    allergens: archiveItemAllergenIcons(item),
    note,
    producer: safeText(wineParts?.producer, 120) || internalParts[0] || "",
    vintage: safeText(wineParts?.vintage, 40) || internalParts[1] || "",
    region: internalParts[2] || safeText(item.category, 120),
    tags: tags.map((tag) => safeText(tag, 40)).filter(Boolean),
    image: "",
  };
}

function normalizeRecoveryRows(payload: ImportReviewPayload | null): string[] {
  const seen = new Set<string>();
  const rows = Array.isArray(payload?.recoveryRows) ? payload.recoveryRows : [];
  const output: string[] = [];

  for (const row of rows) {
    const text = safeText(row, 260);
    const key = normalizeForSearch(text);
    if (!text || !key || seen.has(key)) continue;
    seen.add(key);
    output.push(text);
    if (output.length >= 40) break;
  }

  return output;
}

function recoveryRowKey(value: unknown) {
  return normalizeForSearch(value).slice(0, 140);
}

function recoveryRowDisplay(value: unknown) {
  const text = safeText(value, 260);
  const parts = text
    .split("|")
    .map((part) => safeText(part, 90))
    .filter(Boolean);

  return safeText((parts.length >= 2 ? parts.join(" - ") : text).replace(/\s{2,}/g, " "), 260);
}

function normalizedSectionKey(value: unknown) {
  const text = normalizeForSearch(value);
  if (["pizza", "pizze", "pizzeria"].includes(text)) return "pizze";
  if (["dolce", "dolci", "dessert"].includes(text)) return "dessert";
  if (["taglieri", "taglieri condivisione", "taglieri e condivisione"].includes(text)) {
    return "taglieri";
  }
  return text;
}

function suggestedRecoverySectionId(row: string, sections: MenuSection[]) {
  const text = normalizeForSearch(row);
  const wanted = (() => {
    const hasSardinianWhiteProducer =
      /\b(sella\s+mosca|capichera|contini|argiolas|surrau|mogoro|masone\s+mannu|tondini)\b/i.test(text);
    const hasSardinianRedProducer =
      /\b(santadi|cherchi|sedilesu|surrau|argiolas|mogoro|sardus\s+pater)\b/i.test(text);
    const hasSardinianWhiteGrape =
      /\b(vermentino|torbato|nasco|vernaccia|semidano|souvignon|sauvignon)\b/i.test(text);
    const hasSardinianRedGrape =
      /\b(cannonau|carignano|bovale|monica|cagnulari)\b/i.test(text);
    const hasSparklingSignal =
      /\b(champagne|brut|prosecco|valdobbiadene|cuvee|cuv[eè]e|cartizze|spumante|ros[eè])\b/i.test(text);

    if (hasSardinianRedGrape || (hasSardinianRedProducer && /\b(rosso|rossi|riserva|barricato|carni|arrosti)\b/i.test(text))) {
      return "rossi di sardegna";
    }
    if (hasSardinianWhiteGrape || hasSardinianWhiteProducer) {
      return hasSardinianWhiteProducer || text.includes("sardegna")
        ? "bianchi di sardegna"
        : "bianchi nazionali";
    }
    if (hasSparklingSignal) {
      return "bollicine";
    }
    if (/\b(rosso|rossi|barbera|dolcetto|montalcino|amarone|nero d avola|cusumano|damilano|casanova)\b/i.test(text)) {
      return "rossi nazionali";
    }
    if (/\b(chardonnay|gewurztraminer|gewürztraminer|sauvignon|trebbiano|arneis|friuli|alto adige|abruzzo)\b/i.test(text)) {
      return "bianchi nazionali";
    }
    if (/\b(pizza|margherita|marinara|mozzarella|pomodoro|pizzeria)\b/i.test(text)) return "pizze";
    if (/\b(cocktail|gin|vodka|spritz|negroni)\b/i.test(text)) return "cocktail";
    if (/\b(birra|bevanda|acqua|bibita|cola|succo)\b/i.test(text)) return "bevande";
    if (/\b(dolce|dessert|tiramisu|torta|gelato)\b/i.test(text)) return "dessert";
    return "";
  })();
  if (!wanted) return "";
  const wantedKey = normalizedSectionKey(wanted);
  return sections.find((section) => normalizedSectionKey(section.title) === wantedKey)?.id || "";
}

function isInformationalSectionTitle(value: unknown) {
  return [
    "impasti e aggiunte",
    "servizio e informazioni",
    "informazioni allergeni",
    "condizioni",
  ].includes(normalizeForSearch(value));
}

function uniqueTexts(values: string[], max = 40) {
  const seen = new Set<string>();
  const output: string[] = [];

  for (const value of values) {
    const item = safeText(value, 180);
    const key = normalizeForSearch(item);
    if (!item || seen.has(key)) continue;
    seen.add(key);
    output.push(item);
    if (output.length >= max) break;
  }

  return output;
}

function mergeImportedDraftIntoMenu(base: MenuDraft, imported: MenuDraft): MenuDraft {
  const sections = base.sections.map((section) => ({
    ...section,
    items: section.items.map((item) => ({ ...item })),
  }));
  let addedItems = 0;

  for (const importedSection of imported.sections) {
    const importedItems = importedSection.items.map((item) => ({ ...item }));
    if (!importedItems.length) continue;
    addedItems += importedItems.length;

    const importedKey = normalizedSectionKey(importedSection.title);
    const existingIndex = sections.findIndex(
      (section) => normalizedSectionKey(section.title) === importedKey,
    );

    if (existingIndex >= 0) {
      sections[existingIndex] = {
        ...sections[existingIndex],
        items: [...sections[existingIndex].items, ...importedItems],
      };
      continue;
    }

    sections.push({
      ...importedSection,
      items: importedItems,
    });
  }

  return {
    ...base,
    sections,
    sourceFileName: imported.sourceFileName || base.sourceFileName,
    sourceFileId: imported.sourceFileId || base.sourceFileId,
    savedAt: null,
    importFindings: uniqueTexts([
      addedItems ? `${addedItems} voci importate da controllare` : "",
      ...imported.importFindings,
      ...base.importFindings,
    ]),
    importWarnings: uniqueTexts([
      ...imported.importWarnings,
      ...base.importWarnings,
    ]),
  };
}

function pickPrimaryMenu(menus: MenuDraft[]) {
  return (
    menus.find((menu) => menu.publicationStatus === "published") ||
    menus.find((menu) => menu.kind === "food") ||
    menus[0] ||
    null
  );
}

function addArchiveItemToDraftSnapshot(draft: MenuDraft, item: RestaurantMenuArchiveItem) {
  const menuItem = archiveItemToMenuItem(item);
  const sectionTitle = safeText(item.category, 120) || defaultSectionTitle(draft.kind);
  const sectionKey = normalizedSectionKey(sectionTitle);
  const existingIndex = draft.sections.findIndex(
    (section) => normalizedSectionKey(section.title) === sectionKey,
  );

  const sections =
    existingIndex >= 0
      ? draft.sections.map((section, index) =>
          index === existingIndex
            ? { ...section, items: [...section.items, menuItem] }
            : section,
        )
      : [
          ...draft.sections,
          {
            id: uid("section"),
            title: sectionTitle,
            items: [menuItem],
          },
        ];

  return {
    ...draft,
    sections,
    importFindings: uniqueTexts([
      `${item.name || "Voce"} aggiunta da Archivio piatti`,
      ...draft.importFindings,
    ]),
  };
}

type ExtraFieldKey = "producer" | "vintage" | "region";

function extraFieldsForKind(kind: MenuKind) {
  if (kind === "wine") {
    return [
      ["producer", "Cantina", "Es. Argiolas"],
      ["vintage", "Annata", "2021"],
      ["region", "Regione", "Sardegna"],
    ] satisfies Array<readonly [ExtraFieldKey, string, string]>;
  }
  if (kind === "cocktail" || kind === "beverage") {
    return [
      ["producer", "Base", "Es. Gin"],
      ["vintage", "Gradazione", "12%"],
      ["region", "Stile", "Sour"],
    ] satisfies Array<readonly [ExtraFieldKey, string, string]>;
  }
  return [] satisfies Array<readonly [ExtraFieldKey, string, string]>;
}

export default function RestaurantMenuImportReviewPage() {
  const restaurantId = useRestaurantStore((s: any) => {
    return String(
      s?.restaurantId ||
        s?.restaurant_id ||
        s?.selectedRestaurantId ||
        s?.selectedRestaurant?.id ||
        "",
    ).trim();
  });
  const [draft, setDraft] = useState<MenuDraft>(() => buildDraftFromPayload(null));
  const [recoveryRows, setRecoveryRows] = useState<string[]>(() =>
    normalizeRecoveryRows(readImportPayload()),
  );
  const [recoveryTargets, setRecoveryTargets] = useState<Record<string, string>>({});
  const [showRecoveryRows, setShowRecoveryRows] = useState(false);
  const [notice, setNotice] = useState("");
  const [saveBusy, setSaveBusy] = useState(false);
  const [view, setView] = useState<"editor" | "preview">("editor");
  const [addSectionId, setAddSectionId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<{ sectionId: string; itemId: string } | null>(null);
  const [newItem, setNewItem] = useState<Omit<MenuItem, "id">>(EMPTY_ITEM);
  const [showSectionForm, setShowSectionForm] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [publishBusy, setPublishBusy] = useState(false);
  const [publishMessage, setPublishMessage] = useState("");
  const [archiveItems, setArchiveItems] = useState<RestaurantMenuArchiveItem[]>([]);
  const [archiveQuery, setArchiveQuery] = useState("");
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveError, setArchiveError] = useState("");
  const [showArchiveSectionPicker, setShowArchiveSectionPicker] = useState(false);
  const [archiveSectionItems, setArchiveSectionItems] = useState<RestaurantMenuArchiveItem[]>([]);
  const [archiveSectionQuery, setArchiveSectionQuery] = useState("");
  const [archiveSectionLoading, setArchiveSectionLoading] = useState(false);
  const [archiveSectionError, setArchiveSectionError] = useState("");

  const saveDraftToServer = useCallback(
    async (nextDraft: MenuDraft, successMessage: string) => {
      if (!restaurantId) {
        setNotice("Seleziona il ristorante prima di salvare.");
        return null;
      }

      setSaveBusy(true);
      setNotice("");

      try {
        const draftToSave = { ...nextDraft, savedAt: new Date().toISOString() };
        const existingMenuId = safeText(draftToSave.id, 120);
        const endpoint = existingMenuId ? `/api/admin/menu/${encodeURIComponent(existingMenuId)}` : "/api/admin/menu";
        const res = await fetch(endpoint, {
          method: existingMenuId ? "PATCH" : "POST",
          cache: "no-store",
          headers: { "content-type": "application/json", "x-restaurant-id": restaurantId },
          body: JSON.stringify(draftToSave),
        });
        const payload = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; menu?: Partial<MenuDraft> | null } | null;
        if (!res.ok || payload?.ok === false || !payload?.menu?.id) throw new Error(payload?.error || "Carta non salvata.");
        const savedDraft = normalizeRestaurantMenuDraft({ ...draftToSave, ...payload.menu, id: payload.menu.id, savedAt: payload.menu.savedAt || draftToSave.savedAt });
        if (!savedDraft) throw new Error("Carta salvata, ma non leggibile.");
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(savedDraft));
        setDraft(savedDraft);
        setNotice(successMessage);
        return savedDraft;
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Carta non salvata.");
        return null;
      } finally {
        setSaveBusy(false);
      }
    },
    [restaurantId],
  );

  const runPublicationCheckForDraft = useCallback(
    async (nextDraft: MenuDraft, leadMessage: string) => {
      if (!restaurantId || !nextDraft.id) return null;

      try {
        const res = await fetch(
          `/api/admin/menu/${encodeURIComponent(nextDraft.id)}/publication/check`,
          {
            method: "POST",
            cache: "no-store",
            headers: { "x-restaurant-id": restaurantId },
          },
        );
        const payload = (await res.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
          menu?: unknown;
          canPublish?: boolean;
          blockers?: string[];
          warnings?: string[];
        } | null;

        if (!res.ok || payload?.ok === false || !payload?.menu) {
          throw new Error(payload?.error || "Controllo pubblicazione non riuscito.");
        }

        const checkedDraft = normalizeRestaurantMenuDraft(payload.menu);
        if (!checkedDraft?.id) throw new Error("Controllo fatto, ma carta non leggibile.");

        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(checkedDraft));
        setDraft(checkedDraft);

        const blockers = Array.isArray(payload.blockers) ? payload.blockers.length : 0;
        const warnings = Array.isArray(payload.warnings) ? payload.warnings.length : 0;
        const statusLine = payload.canPublish
          ? "La carta puo essere preparata per la pubblicazione."
          : blockers
            ? `${blockers} punti da sistemare prima del cliente.`
            : `${warnings} controlli consigliati prima del cliente.`;
        setPublishMessage(`${leadMessage} ${statusLine}`);
        return checkedDraft;
      } catch (error) {
        setPublishMessage(
          error instanceof Error ? error.message : "Controllo pubblicazione non riuscito.",
        );
        return null;
      }
    },
    [restaurantId],
  );

  useEffect(() => {
    let cancelled = false;
    const search = new URLSearchParams(window.location.search);
    const menuId = safeText(search.get("menuId"), 120);
    const destination = safeText(search.get("destination"), 40);
    const savedDraft = readSavedDraft();
    const importPayload = readImportPayload();
    setRecoveryRows(normalizeRecoveryRows(importPayload));
    setRecoveryTargets({});
    setShowRecoveryRows(false);
    const nextManualMode = search.get("mode") === "manual";
    const forceSavedDraft = search.get("saved") === "1" || Boolean(menuId);
    const shouldOpenSectionBuilder =
      search.get("addSection") === "1" ||
      search.get("addBlock") === "1" ||
      search.get("intent") === "add-section";
    const archiveItemId = safeText(search.get("archiveItemId"), 120);
    const shouldAutoSaveNoraDraft = search.get("autoSaveDraft") === "1";
    const requestedKind = menuKindFromParam(search.get("kind"));
    const importedDraft = buildDraftFromPayload(nextManualMode ? null : importPayload);

    async function loadRequestedArchiveItem() {
      if (!archiveItemId || !restaurantId) return null;

      try {
        const res = await fetch(`/api/admin/menu/items/${archiveItemId}`, {
          cache: "no-store",
          headers: { "x-restaurant-id": restaurantId },
        });
        const payload = (await res.json().catch(() => null)) as {
          ok?: boolean;
          item?: RestaurantMenuArchiveItem | null;
        } | null;

        if (!res.ok || payload?.ok === false || !payload?.item) return null;
        return payload.item;
      } catch {
        return null;
      }
    }

    function openRequestedSectionBuilder() {
      if (!shouldOpenSectionBuilder || cancelled) return;
      setShowArchiveSectionPicker(true);
      setNotice("Scegli un blocco dall'archivio o crea una sezione vuota per completare questa carta.");
    }

    async function maybeSavePreparedDraft(nextDraft: MenuDraft, archiveItem: RestaurantMenuArchiveItem | null) {
      if (!archiveItem || !shouldAutoSaveNoraDraft || cancelled) return false;
      if (nextDraft.publicationStatus === "published" || nextDraft.status === "archived") return false;

      const savedDraft = await saveDraftToServer(
        nextDraft,
        `${archiveItem.name} e' gia' nella bozza salvata. Controlla la riga, poi puoi preparare la pubblicazione.`,
      );
      if (savedDraft) {
        await runPublicationCheckForDraft(
          savedDraft,
          `${archiveItem.name} e' gia' nella bozza salvata.`,
        );
      }
      return Boolean(savedDraft);
    }

    function applyRequestedKind(nextDraft: MenuDraft) {
      if (!requestedKind) return nextDraft;

      return {
        ...nextDraft,
        kind: requestedKind,
        sections: nextDraft.sections.map((section) =>
          replaceableSectionTitle(section, nextDraft.kind)
            ? { ...section, title: defaultSectionTitle(requestedKind) }
            : section,
        ),
      };
    }

    async function loadMenuById(id: string) {
      if (!restaurantId || !id) return null;
      const res = await fetch(`/api/admin/menu/${encodeURIComponent(id)}`, {
        method: "GET",
        cache: "no-store",
        headers: { "x-restaurant-id": restaurantId },
      });
      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        menu?: unknown;
      } | null;
      if (!res.ok || payload?.ok === false || !payload?.menu) return null;
      return normalizeRestaurantMenuDraft(payload.menu);
    }

    async function loadPrimaryMenu() {
      if (!restaurantId) return null;
      const res = await fetch("/api/admin/menu", {
        method: "GET",
        cache: "no-store",
        headers: { "x-restaurant-id": restaurantId },
      });
      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        menus?: unknown[];
      } | null;
      if (!res.ok || payload?.ok === false || !Array.isArray(payload?.menus)) return null;
      return pickPrimaryMenu(
        payload.menus
          .map((menu) => normalizeRestaurantMenuDraft(menu))
          .filter((menu): menu is MenuDraft => Boolean(menu)),
      );
    }

    async function prepareDraft() {
      if (destination === "public-card" && (importPayload || archiveItemId)) {
        const targetMenu =
          (menuId ? await loadMenuById(menuId) : null) ||
          (savedDraft?.id ? savedDraft : null) ||
          (await loadPrimaryMenu());

        if (cancelled) return;

        if (targetMenu?.id) {
          let nextDraft = applyRequestedKind(
            importPayload ? mergeImportedDraftIntoMenu(targetMenu, importedDraft) : targetMenu,
          );
          const archiveItem = await loadRequestedArchiveItem();
          if (archiveItem) {
            nextDraft = addArchiveItemToDraftSnapshot(nextDraft, archiveItem);
          }
          const saved = await maybeSavePreparedDraft(nextDraft, archiveItem);
          if (!saved) {
            setDraft(nextDraft);
            setNotice(
              archiveItem
                ? `${archiveItem.name} e' gia' nella carta. Controlla la riga, poi usa Salva bozza.`
                : "Ho aggiunto le voci lette alla carta esistente. Controllale prima di salvare.",
            );
          }
          openRequestedSectionBuilder();
          return;
        }

        let nextDraft = applyRequestedKind(importedDraft);
        const archiveItem = await loadRequestedArchiveItem();
        if (archiveItem) {
          nextDraft = addArchiveItemToDraftSnapshot(nextDraft, archiveItem);
        }
        const saved = await maybeSavePreparedDraft(nextDraft, archiveItem);
        if (!saved) {
          setDraft(nextDraft);
          setNotice("Non ho trovato una carta pubblica da aggiornare: ho preparato una nuova bozza.");
        }
        openRequestedSectionBuilder();
        return;
      }

      if (menuId && !importPayload) {
        const menu = await loadMenuById(menuId);
        if (cancelled) return;
        let nextDraft = applyRequestedKind(menu || savedDraft || importedDraft);
        const archiveItem = await loadRequestedArchiveItem();
        if (archiveItem) {
          nextDraft = addArchiveItemToDraftSnapshot(nextDraft, archiveItem);
        }
        const saved = await maybeSavePreparedDraft(nextDraft, archiveItem);
        if (!saved) {
          setDraft(nextDraft);
        }
        if (archiveItem && !saved) {
          setNotice(`${archiveItem.name} e' gia' nella carta. Controlla la riga, poi usa Salva bozza.`);
        }
        openRequestedSectionBuilder();
        return;
      }

      let nextDraft =
        savedDraft && (forceSavedDraft || !importPayload)
          ? savedDraft
          : importedDraft;

      const archiveItem = await loadRequestedArchiveItem();
      if (archiveItem) {
        nextDraft = addArchiveItemToDraftSnapshot(applyRequestedKind(nextDraft), archiveItem);
      } else {
        nextDraft = applyRequestedKind(nextDraft);
      }

      if (!cancelled) {
        const saved = await maybeSavePreparedDraft(nextDraft, archiveItem);
        if (!saved) {
          setDraft(nextDraft);
        }
        if (archiveItem && !saved) {
          setNotice(`${archiveItem.name} e' gia' nella carta. Controlla la riga, poi usa Salva bozza.`);
        } else if (archiveItemId && !archiveItem) {
          setNotice("Non sono riuscito ad aprire la voce dall'Archivio. Puoi cercarla da Voce singola.");
        }
      }
      openRequestedSectionBuilder();
    }

    void prepareDraft();

    return () => {
      cancelled = true;
    };
  }, [restaurantId, saveDraftToServer, runPublicationCheckForDraft]);

  useEffect(() => {
    if (!restaurantId || !addSectionId || editingItem) {
      setArchiveItems([]);
      setArchiveError("");
      setArchiveLoading(false);
      return;
    }

    let alive = true;
    const timer = window.setTimeout(() => {
      const qp = new URLSearchParams();
      qp.set("restaurantId", restaurantId);
      qp.set("limit", "10");
      if (archiveQuery.trim()) qp.set("q", archiveQuery.trim());

      async function loadArchiveItems() {
        setArchiveLoading(true);
        setArchiveError("");

        try {
          const res = await fetch(`/api/admin/menu/items?${qp.toString()}`, {
            cache: "no-store",
            headers: { "x-restaurant-id": restaurantId },
          });
          const payload = (await res.json().catch(() => null)) as {
            ok?: boolean;
            error?: string;
            items?: RestaurantMenuArchiveItem[];
          } | null;

          if (!res.ok || payload?.ok === false) {
            throw new Error(payload?.error || "Archivio piatti non leggibile.");
          }

          if (!alive) return;
          setArchiveItems(Array.isArray(payload?.items) ? payload.items : []);
        } catch (error) {
          if (!alive) return;
          setArchiveItems([]);
          setArchiveError(error instanceof Error ? error.message : "Archivio piatti non leggibile.");
        } finally {
          if (alive) setArchiveLoading(false);
        }
      }

      void loadArchiveItems();
    }, 180);

    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [restaurantId, addSectionId, editingItem, archiveQuery]);

  useEffect(() => {
    if (!restaurantId || !showArchiveSectionPicker) {
      setArchiveSectionItems([]);
      setArchiveSectionError("");
      setArchiveSectionLoading(false);
      return;
    }

    let alive = true;
    const timer = window.setTimeout(() => {
      const qp = new URLSearchParams();
      qp.set("restaurantId", restaurantId);
      qp.set("limit", "200");
      if (archiveSectionQuery.trim()) qp.set("q", archiveSectionQuery.trim());

      async function loadArchiveSections() {
        setArchiveSectionLoading(true);
        setArchiveSectionError("");

        try {
          const res = await fetch(`/api/admin/menu/items?${qp.toString()}`, {
            cache: "no-store",
            headers: { "x-restaurant-id": restaurantId },
          });
          const payload = (await res.json().catch(() => null)) as {
            ok?: boolean;
            error?: string;
            items?: RestaurantMenuArchiveItem[];
          } | null;

          if (!res.ok || payload?.ok === false) {
            throw new Error(payload?.error || "Archivio piatti non leggibile.");
          }

          if (!alive) return;
          setArchiveSectionItems(Array.isArray(payload?.items) ? payload.items : []);
        } catch (error) {
          if (!alive) return;
          setArchiveSectionItems([]);
          setArchiveSectionError(error instanceof Error ? error.message : "Archivio piatti non leggibile.");
        } finally {
          if (alive) setArchiveSectionLoading(false);
        }
      }

      void loadArchiveSections();
    }, 180);

    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [restaurantId, showArchiveSectionPicker, archiveSectionQuery]);

  const extraFields = extraFieldsForKind(draft.kind);
  const itemLabel = itemLabelForKind(draft.kind);
  const sectionLabel = sectionLabelForKind(draft.kind);
  const totalItems = draft.sections.reduce((sum, section) => sum + section.items.length, 0);
  const missingPriceCount = draft.sections.reduce(
    (sum, section) =>
      isInformationalSectionTitle(section.title)
        ? sum
        : sum + section.items.filter((item) => !item.price).length,
    0,
  );
  const missingAllergensCount = draft.sections.reduce(
    (sum, section) =>
      isInformationalSectionTitle(section.title)
        ? sum
        : sum + section.items.filter((item) => !item.allergens.length).length,
    0,
  );
  const hasSavedDraft = Boolean(draft.savedAt);
  const guide =
    totalItems === 0
      ? {
          title: "Costruisci la carta",
          text: "Aggiungi un blocco intero dall'archivio, per esempio Pizze, Cocktail, Vini o Dessert. Puoi anche partire da una sezione vuota.",
          primary: "Aggiungi blocco dall'archivio",
        }
      : missingPriceCount > 0
        ? {
            title: "Controlla i prezzi",
            text: `${missingPriceCount} ${missingPriceCount === 1 ? "voce non ha" : "voci non hanno"} ancora il prezzo. Sistemali prima di preparare la pubblicazione.`,
            primary: "Vai alle sezioni",
          }
        : missingAllergensCount > 0
          ? {
              title: "Controlla allergeni e descrizioni",
              text: `${missingAllergensCount} ${missingAllergensCount === 1 ? "voce va controllata" : "voci vanno controllate"} sugli allergeni. Le puoi salvare, ma non considerarle definitive senza revisione.`,
              primary: hasSavedDraft ? "Prepara pubblicazione" : "Salva bozza",
            }
          : hasSavedDraft
            ? {
                title: "Carta pronta per il passaggio finale",
                text: "La bozza è salvata. Puoi vedere l'anteprima o preparare la pubblicazione quando hai finito i controlli.",
                primary: "Anteprima",
              }
            : {
                title: "Salva la bozza",
                text: "Le voci ci sono e i prezzi principali sono presenti. Salva la bozza prima di preparare la pubblicazione.",
                primary: "Salva bozza",
              };
  const guideChecks = [
    {
      label: totalItems ? `${totalItems} ${totalItems === 1 ? "voce" : "voci"}` : "Nessuna voce",
      done: totalItems > 0,
    },
    {
      label: missingPriceCount ? `${missingPriceCount} senza prezzo` : "Prezzi presenti",
      done: totalItems > 0 && missingPriceCount === 0,
    },
    {
      label: missingAllergensCount ? "Allergeni da controllare" : "Allergeni controllati",
      done: totalItems > 0 && missingAllergensCount === 0,
    },
    {
      label: hasSavedDraft ? "Bozza salvata" : "Da salvare",
      done: hasSavedDraft,
    },
  ];
  const canPreparePublication = Boolean(draft.id && totalItems > 0 && !publishBusy && !saveBusy);
  const reviewSteps = [
    { title: "Leggi file", text: draft.sourceFileName || "Carta creata a mano", active: Boolean(draft.sourceFileName) },
    { title: "Controlla", text: `${draft.sections.length} sezioni · ${totalItems} voci`, active: true },
    { title: "Salva", text: draft.savedAt ? "Modifiche salvate" : "Da salvare", active: Boolean(draft.savedAt) },
    { title: "Pubblica", text: "Pronta per il passaggio finale", active: totalItems > 0 && missingPriceCount === 0 },
  ];
  const archiveSectionGroups = Array.from(
    archiveSectionItems.reduce((groups, item) => {
      const title = safeText(item.category, 120) || "Archivio";
      const current = groups.get(title) ?? [];
      current.push(item);
      groups.set(title, current);
      return groups;
    }, new Map<string, RestaurantMenuArchiveItem[]>()),
  ).sort(([a], [b]) => a.localeCompare(b, "it"));

  function updateDraft(patch: Partial<MenuDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function uploadLogo(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice("Carica un'immagine per il logo.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => updateDraft({ logoImage: typeof reader.result === "string" ? reader.result : "" });
    reader.readAsDataURL(file);
  }

  function uploadItemImage(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice("Carica una foto del piatto o della voce.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setNewItem((current) => ({ ...current, image: typeof reader.result === "string" ? reader.result : "" }));
    reader.readAsDataURL(file);
  }

  function changeKind(kind: MenuKind) {
    updateDraft({
      kind,
      sections: draft.sections.map((section) =>
        replaceableSectionTitle(section, draft.kind)
          ? { ...section, title: defaultSectionTitle(kind) }
          : section,
      ),
    });
  }

  function updateSection(sectionId: string, title: string) {
    updateDraft({ sections: draft.sections.map((section) => (section.id === sectionId ? { ...section, title } : section)) });
  }

  function addSection() {
    const title = safeText(newSectionTitle, 120) || defaultSectionTitle(draft.kind);
    updateDraft({ sections: [...draft.sections, { id: uid("section"), title, items: [] }] });
    setNewSectionTitle("");
    setShowSectionForm(false);
  }

  function closeArchiveSectionPicker() {
    setShowArchiveSectionPicker(false);
    setArchiveSectionQuery("");
    setArchiveSectionError("");
  }

  function addArchiveSectionToDraft(sectionTitle: string, items: RestaurantMenuArchiveItem[]) {
    const menuItems = items.slice(0, 120).map((item) => archiveItemToMenuItem(item));
    if (!menuItems.length) {
      setNotice("Non ci sono voci utilizzabili in questa sezione.");
      return;
    }

    const sectionKey = normalizedSectionKey(sectionTitle);
    const existingIndex = draft.sections.findIndex(
      (section) => normalizedSectionKey(section.title) === sectionKey,
    );
    const nextSections =
      existingIndex >= 0
        ? draft.sections.map((section, index) =>
            index === existingIndex
              ? { ...section, items: [...section.items, ...menuItems] }
              : section,
          )
        : [
            ...draft.sections,
            {
              id: uid("section"),
              title: sectionTitle,
              items: menuItems,
            },
          ];

    updateDraft({
      sections: nextSections,
      importFindings: uniqueTexts([
        `${menuItems.length} voci aggiunte da ${sectionTitle}`,
        ...draft.importFindings,
      ]),
    });
    setNotice(`${sectionTitle}: ${menuItems.length} voci aggiunte alla carta. Controlla prezzi, descrizioni e allergeni prima di salvare.`);
    closeArchiveSectionPicker();
  }

  function removeSection(sectionId: string) {
    updateDraft({ sections: draft.sections.filter((section) => section.id !== sectionId) });
  }

  function updateItem(sectionId: string, itemId: string, patch: Partial<MenuItem>) {
    updateDraft({
      sections: draft.sections.map((section) =>
        section.id === sectionId
          ? { ...section, items: section.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)) }
          : section,
      ),
    });
  }

  function updateNewItemExtraField(key: ExtraFieldKey, value: string) {
    setNewItem((current) => ({ ...current, [key]: value }));
  }

  function openAddItem(sectionId: string) {
    setAddSectionId(sectionId);
    setEditingItem(null);
    setNewItem(EMPTY_ITEM);
  }

  function openEditItem(sectionId: string, item: MenuItem) {
    setAddSectionId(sectionId);
    setEditingItem({ sectionId, itemId: item.id });
    setNewItem({ ...item, image: item.image ?? "" });
  }

  function closeAddItem() {
    setAddSectionId(null);
    setEditingItem(null);
    setNewItem(EMPTY_ITEM);
    setArchiveQuery("");
    setArchiveError("");
  }

  function addItemFromModal() {
    if (!addSectionId) return;
    const cleanName = safeText(newItem.name, 180);
    if (!cleanName) {
      setNotice("Scrivi almeno il nome.");
      return;
    }
    const cleanedItem: Omit<MenuItem, "id"> = {
      ...newItem,
      name: cleanName,
      price: safeText(newItem.price, 40),
      note: safeText(newItem.note, 260),
      producer: safeText(newItem.producer, 120),
      vintage: safeText(newItem.vintage, 40),
      region: safeText(newItem.region, 120),
      tags: newItem.tags.map((tag) => safeText(tag, draft.kind === "wine" ? 120 : 40)).filter(Boolean),
      image: safeText(newItem.image, 500_000),
    };
    if (editingItem) {
      updateItem(editingItem.sectionId, editingItem.itemId, cleanedItem);
    } else {
      updateDraft({
        sections: draft.sections.map((section) =>
          section.id === addSectionId
            ? { ...section, items: [...section.items, { ...cleanedItem, id: uid("item") }] }
            : section,
        ),
      });
    }
    closeAddItem();
  }

  function addArchiveItemToSection(item: RestaurantMenuArchiveItem) {
    if (!addSectionId) return;

    const menuItem = archiveItemToMenuItem(item);
    updateDraft({
      sections: draft.sections.map((section) =>
        section.id === addSectionId
          ? { ...section, items: [...section.items, menuItem] }
          : section,
      ),
    });
    setNotice(`${item.name} aggiunto alla carta. Controlla prezzo, descrizione e allergeni prima di salvare.`);
    closeAddItem();
  }

  function targetSectionIdForRecovery(row: string) {
    const key = recoveryRowKey(row);
    return (
      recoveryTargets[key] ||
      suggestedRecoverySectionId(row, draft.sections) ||
      draft.sections[0]?.id ||
      ""
    );
  }

  function addRecoveryRow(row: string) {
    const clean = safeText(row, 260);
    if (!clean) return;

    const item = parseMenuLine(recoveryRowDisplay(clean), draft.kind);
    const targetSectionId = targetSectionIdForRecovery(clean);
    const nextItem = { ...item, id: uid("item") };
    const nextSections = targetSectionId
      ? draft.sections.map((section) =>
          section.id === targetSectionId
            ? { ...section, items: [...section.items, nextItem] }
            : section,
        )
      : [
          ...draft.sections,
          {
            id: uid("section"),
            title: defaultSectionTitle(draft.kind),
            items: [nextItem],
          },
        ];

    updateDraft({
      sections: nextSections,
      importFindings: uniqueTexts([`Voce recuperata: ${nextItem.name}`, ...draft.importFindings]),
    });
    setRecoveryRows((rows) =>
      rows.filter((candidate) => recoveryRowKey(candidate) !== recoveryRowKey(clean)),
    );
    setNotice(`${nextItem.name} aggiunta alla carta. Controlla prezzo, descrizione e allergeni.`);
  }

  function ignoreRecoveryRow(row: string) {
    const key = recoveryRowKey(row);
    setRecoveryRows((rows) => rows.filter((candidate) => recoveryRowKey(candidate) !== key));
  }

  function removeItem(sectionId: string, itemId: string) {
    updateDraft({
      sections: draft.sections.map((section) =>
        section.id === sectionId
          ? { ...section, items: section.items.filter((item) => item.id !== itemId) }
          : section,
      ),
    });
  }

  function toggleNewItemAllergen(icon: string) {
    const label = allergenLabel(icon);
    setNewItem((current) => {
      const active = current.allergens.includes(icon);
      return {
        ...current,
        allergens: active ? current.allergens.filter((value) => value !== icon) : [...current.allergens, icon],
        tags: active
          ? current.tags.filter((tag) => normalizeForSearch(tag) !== normalizeForSearch(label))
          : Array.from(new Set([...current.tags, label])),
      };
    });
  }

  async function saveLocalDraft() {
    if (saveBusy) return;
    await saveDraftToServer(
      draft,
      draft.sourceFileId ? "Carta salvata e file originale collegato." : "Carta salvata.",
    );
  }

  function publicationActionForDraft() {
    if (draft.publicationStatus === "ready" || draft.publicationStatus === "paused") {
      return "publish";
    }

    return "ready";
  }

  function publicationActionLabelForDraft() {
    if (draft.publicationStatus === "ready" || draft.publicationStatus === "paused") {
      return "Pubblica carta";
    }

    return "Prepara pubblicazione";
  }

  function publicationMessageForDraft(nextDraft: MenuDraft) {
    if (nextDraft.publicationStatus === "published") {
      return "Carta pubblicata. I clienti la vedono dal QR e dal link pubblico.";
    }
    if (nextDraft.publicationStatus === "ready" || nextDraft.publicationStatus === "paused") {
      return "Carta pronta: puoi pubblicarla quando vuoi renderla visibile ai clienti.";
    }

    return "Carta salvata. Puoi preparare la pubblicazione dopo l'ultimo controllo.";
  }

  async function runPublicationAction() {
    if (publishBusy) return;
    if (!draft.id) {
      setPublishMessage("Salva la bozza prima di preparare la pubblicazione.");
      return;
    }
    if (!restaurantId) {
      setPublishMessage("Seleziona il ristorante prima di continuare.");
      return;
    }

    setPublishBusy(true);
    setPublishMessage("");

    try {
      const res = await fetch(
        `/api/admin/menu/${encodeURIComponent(draft.id)}/publication/${publicationActionForDraft()}`,
        {
          method: "POST",
          cache: "no-store",
          headers: { "x-restaurant-id": restaurantId },
        },
      );
      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        menu?: unknown;
      } | null;

      if (!res.ok || payload?.ok === false || !payload?.menu) {
        throw new Error(payload?.error || "Prima di pubblicare controlla i punti evidenziati nella carta.");
      }

      const updatedDraft = normalizeRestaurantMenuDraft(payload.menu);
      if (!updatedDraft?.id) {
        throw new Error("Carta aggiornata, ma non leggibile.");
      }

      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(updatedDraft));
      setDraft(updatedDraft);
      setPublishMessage(publicationMessageForDraft(updatedDraft));
    } catch (error) {
      setPublishMessage(
        error instanceof Error
          ? error.message
          : "Prima di pubblicare controlla i punti evidenziati nella carta.",
      );
    } finally {
      setPublishBusy(false);
    }
  }

  function cancelDraft() {
    if (!window.confirm("Ricominciare questa revisione?")) return;
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    const importPayload = readImportPayload();
    setDraft(buildDraftFromPayload(importPayload));
    setRecoveryRows(normalizeRecoveryRows(importPayload));
    setRecoveryTargets({});
    setShowRecoveryRows(false);
    setNotice("Revisione ricominciata. Non ho salvato modifiche.");
  }

  function printDraft() {
    window.print();
  }

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#0b0c0a] px-3 py-5 text-stone-100 sm:px-4 md:px-6 print:bg-white print:text-slate-950">
      <div className="mx-auto w-full max-w-[1440px]">
        <header className="mb-5 flex flex-col gap-4 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/admin/menu" className="inline-flex items-center rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]">
              ← Le mie carte
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/menu#importa-file"
                className="inline-flex rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
              >
                Carica file
              </Link>
              <Link
                href="/admin/menu/items"
                className="inline-flex rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
              >
                Archivio piatti
              </Link>
              <div className="text-sm text-stone-400">{draft.savedAt ? "Carta salvata" : "Carta da salvare"}</div>
            </div>
          </div>
          <section className="rounded-2xl border border-stone-800 bg-[#151512] p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                  {draft.sourceFileName ? "Importa carta da file" : "Modifica carta"}
                </div>
                <h1 className="mt-1 break-words text-3xl font-semibold tracking-tight text-stone-50 md:text-4xl">{draft.name}</h1>
                <p className="mt-2 text-sm leading-6 text-stone-400">Controlla sezioni, prezzi, allergeni e descrizioni prima di salvare.</p>
              </div>
              <div className="rounded-xl bg-[#22221f] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700">
                {kindLabel(draft.kind)} · {totalItems} voci
              </div>
            </div>
          </section>
          <MenuImportStepBar steps={reviewSteps} />
        </header>

        {notice ? <div className="mb-4 rounded-xl border border-emerald-400/24 bg-emerald-400/[0.08] p-4 text-sm leading-6 text-emerald-50 print:hidden">{notice}</div> : null}

        {view === "editor" ? (
          <section className="grid min-w-0 gap-5 xl:grid-cols-[280px_minmax(0,1fr)] print:hidden">
            <MenuImportSidebar
              sections={draft.sections.map((section) => ({ id: section.id, title: section.title, count: section.items.length }))}
              onAddSection={() => setShowSectionForm(true)}
              onAddArchiveBlock={() => setShowArchiveSectionPicker(true)}
            />
            <div className="min-w-0 space-y-4">
              <section className="rounded-2xl border border-stone-800 bg-[#151512] p-4">
                <div className="grid min-w-0 gap-4 md:grid-cols-3">
                  <label className="min-w-0 text-sm font-semibold text-stone-300">Nome carta<input value={draft.name} onChange={(event) => updateDraft({ name: event.target.value })} className={`mt-2 w-full ${FIELD_CLASS}`} /></label>
                  <label className="min-w-0 text-sm font-semibold text-stone-300">Nome locale<input value={draft.logoText} onChange={(event) => updateDraft({ logoText: event.target.value })} className={`mt-2 w-full ${FIELD_CLASS}`} /></label>
                  <label className="min-w-0 text-sm font-semibold text-stone-300">Stagione<input value={draft.season} onChange={(event) => updateDraft({ season: event.target.value })} placeholder="Estate 2026" className={`mt-2 w-full ${FIELD_CLASS}`} /></label>
                </div>
                <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_260px]">
                  <label className="block text-sm font-semibold text-stone-300">Nota in carta<input value={draft.note} onChange={(event) => updateDraft({ note: event.target.value })} className={`mt-2 w-full ${FIELD_CLASS}`} /></label>
                  <div className="rounded-xl border border-stone-800 bg-[#1c1c19] p-3">
                    <div className="text-sm font-semibold text-stone-100">Logo</div>
                    <div className="mt-2 flex items-center justify-between gap-3">
                      {draft.logoImage ? <Image src={draft.logoImage} alt={draft.logoText || "Logo locale"} width={110} height={46} unoptimized className="max-h-12 max-w-28 rounded-md object-contain" /> : <span className="text-xs text-stone-500">Nessun logo</span>}
                      <label className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-stone-100 px-3 py-2 text-sm font-semibold text-stone-950 hover:bg-white">Scegli<input type="file" accept="image/*" onChange={(event) => uploadLogo(event.target.files?.[0] ?? null)} className="sr-only" /></label>
                    </div>
                    {draft.logoImage ? <button type="button" onClick={() => updateDraft({ logoImage: "" })} className="mt-2 text-xs font-semibold text-stone-400 underline decoration-stone-600 underline-offset-4 hover:text-stone-100">Rimuovi logo</button> : null}
                  </div>
                </div>
                <div className="mt-4 rounded-2xl border border-indigo-300/20 bg-indigo-300/[0.07] p-4">
                  <div className="text-sm font-bold text-indigo-50">Cosa stai aggiungendo?</div>
                  <p className="mt-1 text-sm leading-6 text-indigo-50/80">
                    Scegli se queste voci fanno parte della carta principale o di una sezione specifica.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {KIND_OPTIONS.map((option) => {
                      const Icon = option.icon;
                      const active = draft.kind === option.value;
                      return (
                        <button key={option.value} type="button" onClick={() => changeKind(option.value)} className={["inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition", active ? "bg-indigo-200 text-indigo-950 ring-indigo-100" : "bg-[#242421] text-stone-300 ring-stone-700 hover:bg-[#302f2b]"].join(" ")}>
                          <Icon className="h-3.5 w-3.5" />{option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.06] p-4">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="text-sm font-bold text-emerald-50">Guida rapida</div>
                    <h2 className="mt-1 text-lg font-semibold text-emerald-50">{guide.title}</h2>
                    <p className="mt-1 max-w-3xl text-sm leading-6 text-emerald-50/75">{guide.text}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {guideChecks.map((item) => (
                        <span
                          key={item.label}
                          className={[
                            "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1",
                            item.done
                              ? "bg-emerald-300/10 text-emerald-50 ring-emerald-300/20"
                              : "bg-amber-300/10 text-amber-50 ring-amber-300/20",
                          ].join(" ")}
                        >
                          {item.label}
                        </span>
                      ))}
                    </div>
                    {publishMessage ? (
                      <div className="mt-3 rounded-xl border border-emerald-300/18 bg-black/10 px-3 py-2 text-sm leading-6 text-emerald-50">
                        {publishMessage}
                      </div>
                    ) : null}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:w-[520px]">
                    <button
                      type="button"
                      onClick={() => setShowArchiveSectionPicker(true)}
                      className="rounded-xl bg-emerald-300 p-3 text-left text-emerald-950 hover:bg-emerald-200"
                    >
                      <span className="inline-flex items-center gap-2 text-sm font-black">
                        <Plus className="h-4 w-4" />
                        Aggiungi blocco pronto
                      </span>
                      <span className="mt-1 block text-xs font-semibold leading-5 text-emerald-950/75">
                        Una categoria intera dall'archivio.
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={saveLocalDraft}
                      disabled={saveBusy || totalItems === 0}
                      className="rounded-xl bg-stone-100 p-3 text-left text-stone-950 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span className="block text-sm font-black">
                        {saveBusy ? "Salvo..." : draft.publicationStatus === "published" ? "Salva modifiche" : "Salva bozza"}
                      </span>
                      <span className="mt-1 block text-xs font-semibold leading-5 text-stone-700">
                        Tiene la carta in lavorazione.
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={runPublicationAction}
                      disabled={!canPreparePublication}
                      className="rounded-xl bg-[#d8f6d0] p-3 text-left text-emerald-950 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span className="block text-sm font-black">
                        {publishBusy ? "Aggiorno..." : publicationActionLabelForDraft()}
                      </span>
                      <span className="mt-1 block text-xs font-semibold leading-5 text-emerald-950/75">
                        {draft.id ? "Controlla cosa manca prima del cliente." : "Prima salva la bozza."}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSectionForm(true)}
                      className="rounded-xl bg-[#242421] p-3 text-left text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
                    >
                      <span className="inline-flex items-center gap-2 text-sm font-bold">
                        <Plus className="h-4 w-4" />
                        Nuova sezione vuota
                      </span>
                      <span className="mt-1 block text-xs font-semibold leading-5 text-stone-400">
                        Da usare quando il blocco non esiste.
                      </span>
                    </button>
                    {guide.primary === "Anteprima" ? (
                      <button
                        type="button"
                        onClick={() => setView("preview")}
                        className="rounded-xl bg-[#242421] p-3 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
                      >
                        Anteprima
                      </button>
                    ) : null}
                  </div>
                </div>
              </section>

              <MenuImportNoraSummary findings={draft.importFindings} warnings={[...draft.importWarnings, ...(missingPriceCount ? [`${missingPriceCount} voci senza prezzo`] : [])]} totalItems={totalItems} />

              {draft.sections.map((section, sectionIndex) => (
                <section key={section.id} id={`menu-section-${section.id}`} className="scroll-mt-6 rounded-2xl border border-stone-800 bg-[#151512] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-4">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-sm font-semibold text-stone-950">{sectionIndex + 1}</div>
                      <input value={section.title} onChange={(event) => updateSection(section.id, event.target.value)} className={`min-w-0 flex-1 text-base ${FIELD_STRONG_CLASS}`} aria-label={sectionLabel} />
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => openAddItem(section.id)} className="inline-flex items-center gap-2 rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"><Plus className="h-4 w-4" />Voce singola</button>
                      <button type="button" onClick={() => removeSection(section.id)} className="inline-flex items-center gap-2 rounded-lg bg-rose-400/10 px-3 py-2 text-sm font-semibold text-rose-200 ring-1 ring-rose-400/20 hover:bg-rose-400/16" aria-label="Rimuovi sezione"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                  <div className="mt-4 space-y-2">
                    {section.items.map((item) => (
                      <MenuImportItemRow key={item.id} item={item} kind={draft.kind} informational={isInformationalSectionTitle(section.title)} allergenLabel={allergenLabel} onEdit={() => openEditItem(section.id, item)} onRemove={() => removeItem(section.id, item.id)} />
                    ))}
                    <button type="button" onClick={() => openAddItem(section.id)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-700 bg-[#1c1c19] px-3 py-4 text-sm font-semibold text-stone-100 transition hover:bg-[#242421]"><Plus className="h-4 w-4" />Aggiungi voce singola</button>
                  </div>
                </section>
              ))}

              {recoveryRows.length ? (
                <section className="rounded-2xl border border-amber-300/25 bg-amber-300/[0.055] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-amber-50">Righe dubbie tenute fuori</div>
                      <p className="mt-1 max-w-2xl text-sm leading-6 text-amber-50/75">
                        La carta sopra resta il lavoro principale. Apri queste righe solo se noti che manca qualcosa.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-amber-200 px-3 py-1 text-xs font-bold text-amber-950">
                        {recoveryRows.length} da valutare
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowRecoveryRows((current) => !current)}
                        className="rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
                      >
                        {showRecoveryRows ? "Nascondi righe dubbie" : "Mostra righe dubbie"}
                      </button>
                    </div>
                  </div>
                  {showRecoveryRows ? (
                  <div className="mt-4 space-y-2">
                    {recoveryRows.slice(0, 12).map((row) => {
                      const key = recoveryRowKey(row);
                      const selectedSectionId = targetSectionIdForRecovery(row);
                      const displayRow = recoveryRowDisplay(row);
                      return (
                        <div key={key} className="flex flex-col gap-3 rounded-xl border border-amber-300/18 bg-[#1c1a12] p-3 md:flex-row md:items-center">
                          <div className="min-w-0 flex-1 text-sm font-semibold leading-6 text-amber-50">
                            {displayRow}
                          </div>
                          {draft.sections.length ? (
                            <select
                              value={selectedSectionId}
                              onChange={(event) =>
                                setRecoveryTargets((current) => ({
                                  ...current,
                                  [key]: event.target.value,
                                }))
                              }
                              className="min-w-0 rounded-lg border border-amber-300/20 bg-[#12120f] px-3 py-2 text-sm font-semibold text-amber-50 outline-none"
                              aria-label="Sezione di destinazione"
                            >
                              {draft.sections.map((section) => (
                                <option key={section.id} value={section.id}>
                                  {section.title}
                                </option>
                              ))}
                            </select>
                          ) : null}
                          <div className="flex shrink-0 flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => addRecoveryRow(row)}
                              className="rounded-lg bg-amber-200 px-3 py-2 text-sm font-bold text-amber-950 hover:bg-amber-100"
                            >
                              Aggiungi
                            </button>
                            <button
                              type="button"
                              onClick={() => ignoreRecoveryRow(row)}
                              className="rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
                            >
                              Ignora
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  ) : null}
                </section>
              ) : null}

              {showSectionForm ? (
                <section className="rounded-2xl border border-stone-800 bg-[#151512] p-4">
                  <label className="block text-sm font-semibold text-stone-300">Nome sezione</label>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <input value={newSectionTitle} onChange={(event) => setNewSectionTitle(event.target.value)} placeholder="Esempio: Pizze, Cocktail, Menu del giorno" className={`min-w-0 flex-1 ${FIELD_STRONG_CLASS}`} />
                    <button type="button" onClick={addSection} className="rounded-lg bg-sky-300 px-4 py-2 text-sm font-bold text-sky-950 hover:bg-sky-200">Aggiungi sezione</button>
                    <button type="button" onClick={() => { setShowSectionForm(false); setNewSectionTitle(""); }} className="rounded-lg bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]">Annulla</button>
                  </div>
                </section>
              ) : null}
            </div>
          </section>
        ) : (
          <section className="mx-auto mt-6 max-w-5xl rounded-2xl bg-[#f4efe7] p-4 shadow-sm ring-1 ring-stone-300 sm:p-6 lg:p-8 print:mt-8 print:ring-0 print:shadow-none">
            <div className="rounded-2xl bg-[linear-gradient(135deg,#171512,#4f493f,#9b9285)] p-6 text-stone-50 sm:p-8 print:bg-white print:p-0 print:text-slate-950">
              <div className="text-xs uppercase tracking-[0.14em] opacity-70">{draft.logoText || "Locale"} {draft.season ? `· ${draft.season}` : ""}</div>
              {draft.logoImage ? <Image src={draft.logoImage} alt={draft.logoText || "Logo locale"} width={176} height={80} unoptimized className="mb-4 max-h-20 max-w-44 rounded-lg object-contain" /> : null}
              <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{draft.name}</h2>
              <p className="mt-2 text-sm font-medium opacity-80">{kindLabel(draft.kind)}</p>
              {draft.note ? <p className="mt-4 max-w-3xl text-sm leading-6 opacity-75">{draft.note}</p> : null}
            </div>
            <div className="mt-6 space-y-5">
              {draft.sections.map((section) => (
                <div key={`preview:${section.id}`} className="overflow-hidden rounded-2xl border border-stone-200 bg-[#fbf8f2] shadow-sm">
                  <div className="flex items-center justify-between gap-3 border-b border-stone-200 bg-stone-100/70 px-4 py-3">
                    <h3 className="text-sm font-bold uppercase tracking-[0.14em] text-stone-700">{section.title}</h3>
                    <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-stone-500 ring-1 ring-stone-200">{section.items.length}</span>
                  </div>
                  <div className="divide-y divide-stone-200">
                    {section.items.map((item, itemIndex) => (
                      <div key={`preview:${item.id}`} className="flex gap-4 px-4 py-4">
                        {draft.kind === "tasting" ? <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-900 text-sm font-semibold text-stone-50">{itemIndex + 1}</div> : null}
                        {item.image ? <Image src={item.image} alt={item.name} width={64} height={64} unoptimized className="h-16 w-16 shrink-0 rounded-xl object-cover" /> : null}
                        <div className="min-w-0 flex-1">
                          <div className="flex gap-3"><div className="min-w-0 flex-1 text-base font-semibold leading-6 text-slate-950">{item.name}</div><div className="shrink-0 whitespace-nowrap text-base font-bold text-stone-900">{item.price ? `${item.price} €` : ""}</div></div>
                          {item.note ? <div className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{item.note}</div> : null}
                          {(extraFields.length ? [item.producer, item.vintage, item.region] : []).filter(Boolean).length ? <div className="mt-2 text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{[item.producer, item.vintage, item.region].filter(Boolean).join(" · ")}</div> : null}
                          {item.tags.length ? <div className="mt-2 flex flex-wrap gap-1.5">{item.tags.map((tag) => <span key={`${item.id}:tag:${tag}`} className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-700 ring-1 ring-stone-300">{tag}</span>)}</div> : null}
                          {item.allergens.length ? <div className="mt-3 flex flex-wrap gap-1.5">{item.allergens.map((icon) => <span key={`${item.id}:preview:${icon}`} title={allergenLabel(icon)} className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-200"><span>{icon}</span><span>{allergenLabel(icon)}</span></span>)}</div> : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <MenuImportBottomBar
          view={view}
          saveBusy={saveBusy}
          publishBusy={publishBusy}
          publishMessage={publishMessage}
          publishActionLabel={publicationActionLabelForDraft()}
          canRunPublishAction={canPreparePublication}
          showPublishAction={draft.publicationStatus !== "published"}
          showBackToMenus={draft.publicationStatus === "published"}
          onToggleView={() => setView(view === "editor" ? "preview" : "editor")}
          onSave={saveLocalDraft}
          onCancel={cancelDraft}
          onPrint={printDraft}
          onPublishAction={runPublicationAction}
        />

        {showArchiveSectionPicker ? (
          <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 px-3 py-4 print:hidden sm:px-4 md:py-8">
            <div className="flex max-h-[calc(100vh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-[#171714] shadow-2xl ring-1 ring-stone-700 md:max-h-[calc(100vh-4rem)]">
              <div className="flex shrink-0 items-start justify-between gap-4 border-b border-stone-800 px-4 py-4 sm:px-6">
                <div>
                  <h2 className="text-xl font-semibold text-stone-50">Scegli un blocco da aggiungere</h2>
                  <p className="mt-1 text-sm leading-6 text-stone-400">
                    Scegli una categoria gia salvata, per esempio Pizze, Cocktail, Dessert o Vini. La aggiungo tutta alla carta come bozza da controllare.
                  </p>
                </div>
                <button type="button" onClick={closeArchiveSectionPicker} className="rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]">Chiudi</button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
                <label className="flex items-center gap-2 rounded-xl border border-emerald-300/20 bg-[#101d15] px-3 py-2 text-sm text-emerald-50">
                  <Search className="h-4 w-4 shrink-0 text-emerald-200" />
                  <input
                    value={archiveSectionQuery}
                    onChange={(event) => setArchiveSectionQuery(event.target.value)}
                    placeholder="Cerca categoria, piatto, vino, cocktail..."
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-emerald-100/40"
                  />
                </label>

                {archiveSectionLoading ? (
                  <div className="mt-4 rounded-xl border border-emerald-300/15 bg-emerald-300/[0.06] px-4 py-5 text-sm text-emerald-50/80">
                    Leggo le sezioni salvate...
                  </div>
                ) : archiveSectionError ? (
                  <div className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-5 text-sm text-rose-50">
                    {archiveSectionError}
                  </div>
                ) : archiveSectionGroups.length ? (
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {archiveSectionGroups.map(([title, items]) => {
                      const previewItems = items.slice(0, 4);
                      const missingPrice = items.filter((item) => !archiveItemPrice(item)).length;
                      return (
                        <article key={`archive-section:${title}`} className="rounded-2xl border border-stone-800 bg-[#1c1c19] p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-xs font-bold uppercase tracking-[0.12em] text-emerald-200/70">
                                Blocco archivio
                              </div>
                              <h3 className="mt-1 truncate text-base font-semibold text-stone-50">{title}</h3>
                              <p className="mt-1 text-xs text-stone-400">
                                {items.length} {items.length === 1 ? "voce" : "voci"}{missingPrice ? ` · ${missingPrice} senza prezzo` : ""}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => addArchiveSectionToDraft(title, items)}
                              className="shrink-0 rounded-lg bg-emerald-300 px-3 py-2 text-sm font-bold text-emerald-950 hover:bg-emerald-200"
                            >
                              Aggiungi
                            </button>
                          </div>
                          <ul className="mt-3 space-y-1.5 text-xs leading-5 text-stone-400">
                            {previewItems.map((item) => (
                              <li key={`archive-section:${title}:${item.id}`} className="truncate">
                                {item.name || "Voce da completare"}{archiveItemPrice(item) ? ` · ${archiveItemPrice(item)} €` : ""}
                              </li>
                            ))}
                          </ul>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl border border-dashed border-stone-700 bg-[#1c1c19] px-4 py-5 text-sm leading-6 text-stone-400">
                    Nessuna sezione trovata in archivio. Prima salva o ricostruisci l'archivio dalle carte.
                  </div>
                )}
              </div>
              <div className="flex shrink-0 justify-end border-t border-stone-800 bg-[#171714] px-4 py-4 sm:px-6">
                <button type="button" onClick={closeArchiveSectionPicker} className="rounded-lg bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]">Annulla</button>
              </div>
            </div>
          </div>
        ) : null}

        {addSectionId ? (
          <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 px-3 py-4 print:hidden sm:px-4 md:py-8">
            <div className="flex max-h-[calc(100vh-2rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-[#171714] shadow-2xl ring-1 ring-stone-700 md:max-h-[calc(100vh-4rem)]">
              <div className="flex shrink-0 items-start justify-between gap-4 border-b border-stone-800 px-4 py-4 sm:px-6">
                <div><h2 className="text-xl font-semibold text-stone-50">{editingItem ? `Modifica ${itemLabel}` : newItemTitleForKind(draft.kind)}</h2><p className="mt-1 text-sm text-stone-400">Cerca una voce gia salvata oppure compila i campi sotto.</p></div>
                <button type="button" onClick={closeAddItem} className="rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]">Chiudi</button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
                {!editingItem ? (
                  <section className="mb-5 rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.06] p-4">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div>
                        <div className="text-sm font-bold text-emerald-50">Prima scelta: usa l'archivio</div>
                        <p className="mt-1 text-xs leading-5 text-emerald-50/75">
                          Cerca una voce gia letta o salvata, premi `Aggiungi`, poi controlla prezzo, descrizione e allergeni nella carta.
                        </p>
                      </div>
                      <Link
                        href="/admin/menu/items"
                        className="inline-flex shrink-0 rounded-lg bg-[#193326] px-3 py-2 text-xs font-semibold text-emerald-50 ring-1 ring-emerald-300/25 hover:bg-[#234431]"
                      >
                        Apri archivio
                      </Link>
                    </div>
                    <label className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-300/20 bg-[#101d15] px-3 py-2 text-sm text-emerald-50">
                      <Search className="h-4 w-4 shrink-0 text-emerald-200" />
                      <input
                        value={archiveQuery}
                        onChange={(event) => setArchiveQuery(event.target.value)}
                        placeholder="Cerca piatto, vino, bevanda..."
                        className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-emerald-100/40"
                      />
                    </label>
                    <div className="mt-3 rounded-xl border border-emerald-300/15 bg-black/10 px-3 py-3 text-xs leading-5 text-emerald-50/72">
                      Se non trovi la voce, scorri sotto e creala a mano. L'archivio serve per riusare piatti, vini, bevande e cocktail senza riscriverli ogni volta.
                    </div>
                    <div className="mt-3 space-y-2">
                      {archiveLoading ? (
                        <div className="rounded-xl border border-emerald-300/15 bg-black/10 px-3 py-3 text-sm text-emerald-50/75">
                          Cerco nell'archivio...
                        </div>
                      ) : archiveError ? (
                        <div className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-3 text-sm text-rose-50">
                          {archiveError}
                        </div>
                      ) : archiveItems.length ? (
                        archiveItems.map((item) => {
                          const normalizedArchiveItem = archiveItemToMenuItem(item);
                          const price = archiveItemPrice(item);
                          const description =
                            normalizedArchiveItem.note ||
                            item.descriptionCustomer ||
                            item.ingredients.join(", ") ||
                            item.descriptionInternal;
                          const allergens = archiveItemAllergenIcons(item);

                          return (
                            <div
                              key={`archive:${item.id}`}
                              className="flex flex-col gap-3 rounded-xl border border-emerald-300/15 bg-[#151f18] px-3 py-3 md:flex-row md:items-center md:justify-between"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <div className="truncate text-sm font-semibold text-stone-50">
                                    {normalizedArchiveItem.name || item.name}
                                  </div>
                                  {price ? (
                                    <span className="rounded-full bg-stone-950/40 px-2 py-0.5 text-xs font-semibold text-stone-100">
                                      {price} €
                                    </span>
                                  ) : null}
                                  {item.status === "to_review" ? (
                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-950">
                                      Da controllare
                                    </span>
                                  ) : null}
                                </div>
                                <div className="mt-1 text-xs leading-5 text-stone-400">
                                  {[
                                    item.category,
                                    normalizedArchiveItem.producer,
                                    normalizedArchiveItem.vintage,
                                    safeText(description, 120),
                                  ].filter(Boolean).join(" · ") ||
                                    "Voce salvata in archivio"}
                                </div>
                                {allergens.length ? (
                                  <div className="mt-2 flex flex-wrap gap-1">
                                    {allergens.map((icon) => (
                                      <span
                                        key={`archive:${item.id}:${icon}`}
                                        className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-950"
                                      >
                                        {icon}
                                      </span>
                                    ))}
                                  </div>
                                ) : null}
                              </div>
                              <button
                                type="button"
                                onClick={() => addArchiveItemToSection(item)}
                                className="inline-flex shrink-0 justify-center rounded-lg bg-emerald-300 px-3 py-2 text-sm font-bold text-emerald-950 hover:bg-emerald-200"
                              >
                                Aggiungi
                              </button>
                            </div>
                          );
                        })
                      ) : (
                        <div className="rounded-xl border border-emerald-300/15 bg-black/10 px-3 py-3 text-sm text-emerald-50/75">
                          Nessuna voce trovata. Puoi crearla qui sotto.
                        </div>
                      )}
                    </div>
                  </section>
                ) : null}
                <div className="grid gap-4 md:grid-cols-[1fr_140px]">
                  <label className="text-sm font-semibold text-stone-300">Nome {itemLabel}<input value={newItem.name} onChange={(event) => setNewItem((current) => ({ ...current, name: event.target.value }))} placeholder={itemPlaceholderForKind(draft.kind)} className={`mt-2 w-full ${FIELD_CLASS}`} /></label>
                  <label className="text-sm font-semibold text-stone-300">Prezzo<input value={newItem.price} onChange={(event) => setNewItem((current) => ({ ...current, price: event.target.value }))} placeholder="18,00" className={`mt-2 w-full ${FIELD_CLASS}`} /></label>
                </div>
                <label className="mt-4 block text-sm font-semibold text-stone-300">{itemDescriptionLabelForKind(draft.kind)}<textarea value={newItem.note} onChange={(event) => setNewItem((current) => ({ ...current, note: event.target.value }))} rows={3} placeholder={itemDescriptionPlaceholderForKind(draft.kind)} className={`mt-2 w-full resize-none ${FIELD_CLASS}`} /></label>
                <div className="mt-4 rounded-xl border border-stone-800 bg-[#242421] p-3">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"><div><div className="text-sm font-semibold text-stone-100">Foto</div><div className="mt-1 text-xs text-stone-400">Facoltativa, utile per stampa e condivisione.</div></div><label className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-white">Scegli foto<input type="file" accept="image/*" onChange={(event) => uploadItemImage(event.target.files?.[0] ?? null)} className="sr-only" /></label></div>
                  {newItem.image ? <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-[#30302d] p-3 ring-1 ring-stone-700"><Image src={newItem.image} alt={newItem.name || itemLabel} width={96} height={72} unoptimized className="h-[72px] w-24 rounded-md object-cover" /><button type="button" onClick={() => setNewItem((current) => ({ ...current, image: "" }))} className="rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]">Rimuovi</button></div> : null}
                </div>
                {extraFields.length ? <div className="mt-4 grid gap-3 md:grid-cols-3">{extraFields.map(([key, label, placeholder]) => <label key={`modal:${key}`} className="text-sm font-semibold text-stone-300">{label}<input value={newItem[key]} onChange={(event) => updateNewItemExtraField(key, event.target.value)} placeholder={placeholder} className={`mt-2 w-full ${FIELD_CLASS}`} /></label>)}</div> : null}
                <label className="mt-4 block text-sm font-semibold text-stone-300">{itemTagsLabelForKind(draft.kind)}<input value={newItem.tags.join(", ")} onChange={(event) => setNewItem((current) => ({ ...current, tags: event.target.value.split(",").map((tag) => safeText(tag, 80)).filter(Boolean) }))} placeholder={itemTagsPlaceholderForKind(draft.kind)} className={`mt-2 w-full ${FIELD_CLASS}`} /></label>
                <div className="mt-4 grid grid-cols-4 gap-2">{ALLERGENS.map((allergen) => { const active = newItem.allergens.includes(allergen.icon); return <button key={`modal:${allergen.icon}`} type="button" title={allergen.label} aria-label={allergen.label} onClick={() => toggleNewItemAllergen(allergen.icon)} className={["flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-center ring-1 transition", active ? "bg-amber-100 text-amber-950 ring-amber-300" : "bg-[#242421] text-stone-300 ring-stone-700 hover:bg-[#302f2b]"].join(" ")}><span className="text-lg leading-none">{allergen.icon}</span><span className="max-w-full truncate text-[11px] font-semibold leading-tight">{allergen.label}</span></button>; })}</div>
              </div>
              <div className="flex shrink-0 justify-end gap-2 border-t border-stone-800 bg-[#171714] px-4 py-4 sm:px-6"><button type="button" onClick={closeAddItem} className="rounded-lg bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]">Annulla</button><button type="button" onClick={addItemFromModal} className="rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-white">{editingItem ? "Salva modifiche" : "Aggiungi"}</button></div>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
