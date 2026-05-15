export const RESTAURANT_MENU_KINDS = [
  "food",
  "tasting",
  "daily",
  "wine",
  "cocktail",
  "beverage",
  "dessert",
  "price_list",
  "custom",
] as const;

export const RESTAURANT_MENU_STATUSES = ["draft", "published", "archived"] as const;
export const RESTAURANT_MENU_PUBLICATION_STATUSES = [
  "draft",
  "ready",
  "published",
  "paused",
  "archived",
] as const;

export type RestaurantMenuKind = (typeof RESTAURANT_MENU_KINDS)[number];
export type RestaurantMenuStatus = (typeof RESTAURANT_MENU_STATUSES)[number];
export type RestaurantMenuPublicationStatus =
  (typeof RESTAURANT_MENU_PUBLICATION_STATUSES)[number];

export type RestaurantMenuItem = {
  id: string;
  name: string;
  price: string;
  allergens: string[];
  note: string;
  producer: string;
  vintage: string;
  region: string;
  tags: string[];
  image: string;
};

export type RestaurantMenuSection = {
  id: string;
  title: string;
  items: RestaurantMenuItem[];
};

export type RestaurantMenuDraft = {
  id?: string;
  restaurantId?: string;
  name: string;
  kind: RestaurantMenuKind;
  logoText: string;
  logoImage: string;
  season: string;
  note: string;
  sections: RestaurantMenuSection[];
  sourceFileName: string;
  sourceFileId: string | null;
  status: RestaurantMenuStatus;
  publicationStatus: RestaurantMenuPublicationStatus;
  publicSlug: string;
  publicToken: string;
  publishedAt: string | null;
  unpublishedAt: string | null;
  lastPublicationCheckAt: string | null;
  publicationWarnings: string[];
  publicationBlockers: string[];
  publicVersion: number;
  source: string;
  savedAt: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  importFindings: string[];
  importWarnings: string[];
};

export type RestaurantMenuDbRow = {
  id?: unknown;
  restaurant_id?: unknown;
  name?: unknown;
  kind?: unknown;
  logo_text?: unknown;
  logo_image?: unknown;
  season?: unknown;
  note?: unknown;
  sections?: unknown;
  source_file_name?: unknown;
  source_file_id?: unknown;
  status?: unknown;
  publication_status?: unknown;
  public_slug?: unknown;
  public_token?: unknown;
  published_at?: unknown;
  unpublished_at?: unknown;
  last_publication_check_at?: unknown;
  publication_warnings?: unknown;
  publication_blockers?: unknown;
  public_version?: unknown;
  source?: unknown;
  created_at?: unknown;
  updated_at?: unknown;
};

const KIND_SET = new Set<string>(RESTAURANT_MENU_KINDS);
const STATUS_SET = new Set<string>(RESTAURANT_MENU_STATUSES);
const PUBLICATION_STATUS_SET = new Set<string>(RESTAURANT_MENU_PUBLICATION_STATUSES);
const MAX_SECTIONS = 80;
const MAX_ITEMS_PER_SECTION = 240;
const MAX_ALLERGENS = 32;
const MAX_TAGS = 40;

export function restaurantMenuSafeText(value: unknown, max = 500) {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

export function normalizeRestaurantMenuKind(value: unknown): RestaurantMenuKind {
  const raw = restaurantMenuSafeText(value, 40);
  return KIND_SET.has(raw) ? (raw as RestaurantMenuKind) : "food";
}

export function normalizeRestaurantMenuStatus(value: unknown): RestaurantMenuStatus {
  const raw = restaurantMenuSafeText(value, 40);
  return STATUS_SET.has(raw) ? (raw as RestaurantMenuStatus) : "draft";
}

export function normalizeRestaurantMenuPublicationStatus(
  value: unknown,
): RestaurantMenuPublicationStatus {
  const raw = restaurantMenuSafeText(value, 40);
  return PUBLICATION_STATUS_SET.has(raw)
    ? (raw as RestaurantMenuPublicationStatus)
    : "draft";
}

function safeInteger(value: unknown, fallback: number, min: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.round(parsed));
}

function firstText(values: unknown[], max: number) {
  for (const value of values) {
    const text = restaurantMenuSafeText(value, max);
    if (text) return text;
  }

  return "";
}

function normalizeStringList(value: unknown, maxItems: number, maxText: number) {
  const source = Array.isArray(value) ? value : [];
  const seen = new Set<string>();
  const out: string[] = [];

  for (const item of source) {
    const text = restaurantMenuSafeText(item, maxText);
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    out.push(text);
    if (out.length >= maxItems) break;
  }

  return out;
}

export function normalizeRestaurantMenuItem(
  value: unknown,
  fallbackId: string,
): RestaurantMenuItem | null {
  const raw =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : { name: value };
  const name = firstText([raw.name, raw.title, raw.label, raw.item, raw.description], 180);
  const note = firstText([raw.note, raw.notes, raw.description], 500);
  const price = firstText([raw.price, raw.amount, raw.priceLabel, raw.price_label], 80);
  const producer = firstText([raw.producer, raw.cantina, raw.base], 120);
  const vintage = firstText([raw.vintage, raw.annata, raw.year], 60);
  const region = firstText([raw.region, raw.regione, raw.style], 120);
  const image = firstText([raw.image, raw.imageUrl, raw.image_url], 500_000);

  if (!name && !note && !price) return null;

  return {
    id: restaurantMenuSafeText(raw.id, 120) || fallbackId,
    name: name || "Voce da completare",
    price,
    allergens: normalizeStringList(raw.allergens, MAX_ALLERGENS, 80),
    note,
    producer,
    vintage,
    region,
    tags: normalizeStringList(raw.tags, MAX_TAGS, 80),
    image,
  };
}

export function normalizeRestaurantMenuSections(value: unknown): RestaurantMenuSection[] {
  const source = Array.isArray(value) ? value : [];
  const sections: RestaurantMenuSection[] = [];

  for (const [sectionIndex, entry] of source.entries()) {
    if (sections.length >= MAX_SECTIONS) break;

    const raw: Record<string, unknown> =
      entry && typeof entry === "object" && !Array.isArray(entry)
        ? (entry as Record<string, unknown>)
        : { title: entry };
    const fallbackSectionId = `section-${sectionIndex + 1}`;
    const rawTitle = firstText([raw.title, raw.name, raw.label, raw.section], 140);
    const rawItems = Array.isArray(raw.items)
      ? raw.items
      : Array.isArray(raw.rows)
        ? raw.rows
        : [];
    if (!rawTitle && !rawItems.length) continue;
    const title = rawTitle || `Sezione ${sectionIndex + 1}`;
    const items: RestaurantMenuItem[] = [];

    for (const [itemIndex, item] of rawItems.entries()) {
      if (items.length >= MAX_ITEMS_PER_SECTION) break;
      const normalized = normalizeRestaurantMenuItem(
        item,
        `${fallbackSectionId}-item-${itemIndex + 1}`,
      );
      if (normalized) items.push(normalized);
    }

    if (!title && !items.length) continue;

    sections.push({
      id: restaurantMenuSafeText(raw.id, 120) || fallbackSectionId,
      title,
      items,
    });
  }

  return sections;
}

export function normalizeRestaurantMenuDraft(value: unknown): RestaurantMenuDraft | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const raw = value as Record<string, unknown>;
  const sourceFileId = firstText([raw.sourceFileId, raw.source_file_id], 120);
  const updatedAt = firstText([raw.updatedAt, raw.updated_at], 80) || null;
  const savedAt = firstText([raw.savedAt, raw.saved_at, updatedAt], 80) || null;
  const name = firstText([raw.name, raw.title], 160) || "Nuova carta";
  const status = normalizeRestaurantMenuStatus(raw.status);
  const publicationStatus =
    status === "archived"
      ? "archived"
      : normalizeRestaurantMenuPublicationStatus(
          raw.publicationStatus ?? raw.publication_status,
        );

  return {
    id: firstText([raw.id], 120) || undefined,
    restaurantId: firstText([raw.restaurantId, raw.restaurant_id], 120) || undefined,
    name,
    kind: normalizeRestaurantMenuKind(raw.kind),
    logoText: firstText([raw.logoText, raw.logo_text], 160),
    logoImage: firstText([raw.logoImage, raw.logo_image], 500_000),
    season: firstText([raw.season], 120),
    note: firstText([raw.note, raw.notes], 800),
    sections: normalizeRestaurantMenuSections(raw.sections),
    sourceFileName: firstText([raw.sourceFileName, raw.source_file_name], 180),
    sourceFileId: sourceFileId || null,
    status,
    publicationStatus,
    publicSlug: firstText([raw.publicSlug, raw.public_slug], 160),
    publicToken: firstText([raw.publicToken, raw.public_token], 220),
    publishedAt: firstText([raw.publishedAt, raw.published_at], 80) || null,
    unpublishedAt: firstText([raw.unpublishedAt, raw.unpublished_at], 80) || null,
    lastPublicationCheckAt:
      firstText(
        [raw.lastPublicationCheckAt, raw.last_publication_check_at],
        80,
      ) || null,
    publicationWarnings: normalizeStringList(
      raw.publicationWarnings ?? raw.publication_warnings,
      40,
      220,
    ),
    publicationBlockers: normalizeStringList(
      raw.publicationBlockers ?? raw.publication_blockers,
      40,
      220,
    ),
    publicVersion: safeInteger(
      raw.publicVersion ?? raw.public_version,
      1,
      1,
    ),
    source: firstText([raw.source], 80) || "admin",
    savedAt,
    createdAt: firstText([raw.createdAt, raw.created_at], 80) || null,
    updatedAt,
    importFindings: normalizeStringList(raw.importFindings, 40, 180),
    importWarnings: normalizeStringList(raw.importWarnings, 40, 180),
  };
}

export function normalizeRestaurantMenuDbRow(row: RestaurantMenuDbRow): RestaurantMenuDraft {
  const normalized = normalizeRestaurantMenuDraft({
    id: row.id,
    restaurantId: row.restaurant_id,
    name: row.name,
    kind: row.kind,
    logoText: row.logo_text,
    logoImage: row.logo_image,
    season: row.season,
    note: row.note,
    sections: row.sections,
    sourceFileName: row.source_file_name,
    sourceFileId: row.source_file_id,
    status: row.status,
    publicationStatus: row.publication_status,
    publicSlug: row.public_slug,
    publicToken: row.public_token,
    publishedAt: row.published_at,
    unpublishedAt: row.unpublished_at,
    lastPublicationCheckAt: row.last_publication_check_at,
    publicationWarnings: row.publication_warnings,
    publicationBlockers: row.publication_blockers,
    publicVersion: row.public_version,
    source: row.source,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    savedAt: row.updated_at,
  });

  return normalized ?? {
    name: "Nuova carta",
    kind: "food",
    logoText: "",
    logoImage: "",
    season: "",
    note: "",
    sections: [],
    sourceFileName: "",
    sourceFileId: null,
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
    createdAt: null,
    updatedAt: null,
    importFindings: [],
    importWarnings: [],
  };
}

export function normalizeRestaurantMenuDraftList(value: unknown): RestaurantMenuDraft[] {
  const source = Array.isArray(value) ? value : [];

  return source
    .map((item) => normalizeRestaurantMenuDraft(item))
    .filter((item): item is RestaurantMenuDraft => Boolean(item));
}
