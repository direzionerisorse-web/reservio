import { randomBytes } from "crypto";

import {
  normalizeRestaurantMenuDbRow,
  normalizeRestaurantMenuDraft,
  restaurantMenuSafeText,
  type RestaurantMenuDbRow,
  type RestaurantMenuDraft,
  type RestaurantMenuItem,
  type RestaurantMenuSection,
} from "@/lib/restaurant-menu/restaurant-menu-normalize";

export type RestaurantMenuPublicationBlocker = string;
export type RestaurantMenuPublicationWarning = string;

export type RestaurantMenuPublicationCheck = {
  canPublish: boolean;
  blockers: RestaurantMenuPublicationBlocker[];
  warnings: RestaurantMenuPublicationWarning[];
};

export type RestaurantMenuPublicationPatch = {
  publication_status?: "draft" | "ready" | "published" | "paused" | "archived";
  public_slug?: string;
  public_token?: string;
  published_at?: string | null;
  unpublished_at?: string | null;
  last_publication_check_at?: string;
  publication_warnings?: string[];
  publication_blockers?: string[];
  public_version?: number;
};

const DEFAULT_MENU_NOTE_WARNING = "Aggiungi una nota pubblica se vuoi guidare meglio il cliente.";
const PLACEHOLDER_ITEM_NAME = "voce da completare";
const PRIVATE_IMAGE_MARKERS = [
  "restaurant-files",
  "storage/v1/object",
  "signed",
  "source_file",
  "source-file",
  "private",
];

function uniqueMessages(messages: string[]) {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const message of messages) {
    const text = restaurantMenuSafeText(message, 220);
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }

  return out;
}

function asDraft(menu: RestaurantMenuDraft | RestaurantMenuDbRow): RestaurantMenuDraft {
  const maybeDbRow = menu as RestaurantMenuDbRow;

  if (
    "restaurant_id" in maybeDbRow ||
    "publication_status" in maybeDbRow ||
    "source_file_id" in maybeDbRow
  ) {
    return normalizeRestaurantMenuDbRow(maybeDbRow);
  }

  return normalizeRestaurantMenuDraft(menu) ?? normalizeRestaurantMenuDbRow({});
}

function hasReadableItemName(item: RestaurantMenuItem) {
  const name = restaurantMenuSafeText(item.name, 180);
  return Boolean(name) && name.toLowerCase() !== PLACEHOLDER_ITEM_NAME;
}

function hasPrivateImageReference(item: RestaurantMenuItem) {
  const image = restaurantMenuSafeText(item.image, 800).toLowerCase();
  if (!image) return false;

  return PRIVATE_IMAGE_MARKERS.some((marker) => image.includes(marker));
}

function sectionHasReadableTitle(section: RestaurantMenuSection) {
  return Boolean(restaurantMenuSafeText(section.title, 140));
}

function isInformationalSection(section: RestaurantMenuSection) {
  const title = restaurantMenuSafeText(section.title, 140)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  return [
    "impasti e aggiunte",
    "servizio e informazioni",
    "informazioni allergeni",
    "condizioni",
  ].includes(title);
}

function buildWarningSummary(menu: RestaurantMenuDraft, sections: RestaurantMenuSection[]) {
  const warnings: string[] = [];

  if (!restaurantMenuSafeText(menu.note, 800)) {
    warnings.push(DEFAULT_MENU_NOTE_WARNING);
  }

  let missingAllergens = 0;
  let missingPhotos = 0;
  let missingDescriptions = 0;
  let missingPrices = 0;

  for (const section of sections) {
    const informational = isInformationalSection(section);

    for (const item of section.items) {
      if (!hasReadableItemName(item)) continue;
      if (!informational && !item.allergens.length) missingAllergens += 1;
      if (!restaurantMenuSafeText(item.image, 800)) missingPhotos += 1;
      if (!informational && !restaurantMenuSafeText(item.note, 500)) missingDescriptions += 1;
      if (!informational && !restaurantMenuSafeText(item.price, 80)) missingPrices += 1;
    }
  }

  if (missingAllergens > 0) {
    warnings.push(
      `Allergeni da controllare: ${missingAllergens} ${
        missingAllergens === 1 ? "voce non ha" : "voci non hanno"
      } allergeni indicati.`,
    );
  }

  if (missingPhotos > 0) {
    warnings.push(
      `Foto mancanti: ${missingPhotos} ${missingPhotos === 1 ? "voce non ha" : "voci non hanno"} foto.`,
    );
  }

  if (missingDescriptions > 0) {
    warnings.push(
      `Descrizioni da completare: ${missingDescriptions} ${
        missingDescriptions === 1 ? "voce non ha" : "voci non hanno"
      } descrizione.`,
    );
  }

  if (missingPrices > 0) {
    warnings.push(
      `Prezzi da controllare: ${missingPrices} ${
        missingPrices === 1 ? "voce non ha" : "voci non hanno"
      } prezzo indicato.`,
    );
  }

  return warnings;
}

export function buildRestaurantMenuPublicationCheck(
  menuInput: RestaurantMenuDraft | RestaurantMenuDbRow,
): RestaurantMenuPublicationCheck {
  const menu = asDraft(menuInput);
  const blockers: string[] = [];
  const sections = Array.isArray(menu.sections) ? menu.sections : [];

  if (!restaurantMenuSafeText(menu.id, 120)) {
    blockers.push("Carta non selezionata.");
  }

  if (!restaurantMenuSafeText(menu.restaurantId, 120)) {
    blockers.push("Ristorante non selezionato.");
  }

  if (!restaurantMenuSafeText(menu.name, 160)) {
    blockers.push("Inserisci il nome della carta.");
  }

  if (menu.status === "archived" || menu.publicationStatus === "archived") {
    blockers.push("Questa carta è archiviata e non può essere pubblicata.");
  }

  if (!sections.length) {
    blockers.push("Completa almeno una sezione prima di pubblicare.");
  }

  let readableSections = 0;
  let readableItems = 0;

  for (const section of sections) {
    const readableTitle = sectionHasReadableTitle(section);
    const readableSectionItems = section.items.filter(hasReadableItemName);

    if (!readableTitle) {
      blockers.push("Completa il nome di tutte le sezioni prima di pubblicare.");
    }

    if (!readableSectionItems.length) {
      blockers.push("Ogni sezione pubblicata deve avere almeno una voce leggibile.");
    }

    if (readableTitle && readableSectionItems.length) {
      readableSections += 1;
      readableItems += readableSectionItems.length;
    }

    for (const item of section.items) {
      if (!hasReadableItemName(item)) {
        blockers.push("Completa il nome di tutte le voci prima di pubblicare.");
      }

      if (hasPrivateImageReference(item)) {
        blockers.push("Rimuovi i riferimenti a file privati prima di pubblicare.");
      }
    }
  }

  if (sections.length && readableSections < 1) {
    blockers.push("Completa almeno una sezione e una voce prima di pubblicare.");
  }

  if (sections.length && readableItems < 1) {
    blockers.push("Completa almeno una voce prima di pubblicare.");
  }

  const warnings = buildWarningSummary(menu, sections);

  return {
    canPublish: blockers.length === 0,
    blockers: uniqueMessages(blockers),
    warnings: uniqueMessages(warnings),
  };
}

export function buildRestaurantMenuPublicSlug(menu: Pick<RestaurantMenuDraft, "id" | "name">) {
  const base =
    restaurantMenuSafeText(menu.name, 160)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "menu";

  const suffix = restaurantMenuSafeText(menu.id, 120).replace(/[^a-zA-Z0-9]/g, "").slice(0, 8);

  return suffix ? `${base}-${suffix}` : base;
}

export function generateRestaurantMenuPublicToken() {
  return randomBytes(18)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function buildPublicationCheckPatch(
  check: RestaurantMenuPublicationCheck,
  nowIso = new Date().toISOString(),
): RestaurantMenuPublicationPatch {
  return {
    last_publication_check_at: nowIso,
    publication_warnings: check.warnings,
    publication_blockers: check.blockers,
  };
}

export function buildReadyPublicationPatch(
  check: RestaurantMenuPublicationCheck,
  nowIso = new Date().toISOString(),
): RestaurantMenuPublicationPatch {
  return {
    ...buildPublicationCheckPatch(check, nowIso),
    publication_status: "ready",
  };
}

export function buildPublishPublicationPatch(args: {
  check: RestaurantMenuPublicationCheck;
  publicSlug: string;
  publicToken: string;
  nowIso?: string;
}): RestaurantMenuPublicationPatch {
  const nowIso = args.nowIso ?? new Date().toISOString();
  const publicSlug = restaurantMenuSafeText(args.publicSlug, 160);
  const publicToken = restaurantMenuSafeText(args.publicToken, 220);

  if (!args.check.canPublish) {
    throw new Error("Completa almeno una sezione e una voce prima di pubblicare.");
  }

  if (!publicSlug || !publicToken) {
    throw new Error("Link pubblico non pronto.");
  }

  return {
    publication_status: "published",
    published_at: nowIso,
    unpublished_at: null,
    last_publication_check_at: nowIso,
    publication_warnings: args.check.warnings,
    publication_blockers: [],
    public_slug: publicSlug,
    public_token: publicToken,
  };
}

export function buildPausePublicationPatch(
  nowIso = new Date().toISOString(),
): RestaurantMenuPublicationPatch {
  return {
    publication_status: "paused",
    unpublished_at: nowIso,
  };
}

export function buildRegenerateTokenPatch(args: {
  currentVersion: unknown;
  publicToken?: string;
}): RestaurantMenuPublicationPatch {
  const currentVersion = Number(args.currentVersion);
  const nextVersion = Number.isFinite(currentVersion) ? Math.max(1, Math.round(currentVersion)) + 1 : 2;

  return {
    public_token: restaurantMenuSafeText(args.publicToken, 220) || generateRestaurantMenuPublicToken(),
    public_version: nextVersion,
  };
}
