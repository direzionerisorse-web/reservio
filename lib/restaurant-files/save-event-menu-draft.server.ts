import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExtractedEventMenuDraft } from "./extract-event-menu-draft.server";
import { recordEventMenuOperationalMemory } from "./event-menu-operational-memory.server";

export type SavedEventMenuRow = {
  id: string;
  restaurant_id: string;
  name: string | null;
  kind: string | null;
  target: string | null;
  adult_price: number | string | null;
  child_price: number | string | null;
  sample_adults: number | string | null;
  sample_children: number | string | null;
  notes: string | null;
  items: unknown;
  status: string | null;
  source: string | null;
  sort_order: number | string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type SavedEventMenu = {
  id: string;
  restaurantId: string;
  name: string;
  kind: "standard" | "custom";
  target: string;
  adultPrice: number;
  childPrice: number;
  sampleAdults: number;
  sampleChildren: number;
  notes: string;
  items: string[];
  status: "active" | "archived";
  source: string;
  sortOrder: number;
  createdAt: string | null;
  updatedAt: string | null;
};

export type SaveEventMenuDraftResult = {
  ok: boolean;
  menu: SavedEventMenu | null;
  warnings: string[];
  error?: string;
};

type SaveEventMenuDraftInput = {
  db: SupabaseClient;
  restaurantId: string;
  draft: ExtractedEventMenuDraft;
  source?: "nora_import" | "admin" | "event_builder";
  sortOrder?: number;
};

const MAX_ITEMS = 120;
const MAX_NOTES_CHARS = 1_500;

function safeText(value: unknown, max = 500): string {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function safeNumber(value: unknown, fallback = 0): number {
  const raw = safeText(value, 80).replace(",", ".");
  const numberValue = Number(raw);

  if (!Number.isFinite(numberValue) || numberValue < 0) return fallback;

  return Math.round(numberValue * 100) / 100;
}

function safeInteger(value: unknown, fallback = 0): number {
  const numberValue = safeNumber(value, fallback);

  if (!Number.isFinite(numberValue) || numberValue < 0) return fallback;

  return Math.round(numberValue);
}

function uniqueItems(items: string[], maxItems = MAX_ITEMS): string[] {
  const seen = new Set<string>();
  const output: string[] = [];

  for (const item of items) {
    const value = safeText(item, 240);
    const key = value.toLowerCase();

    if (!value || seen.has(key)) continue;

    seen.add(key);
    output.push(value);

    if (output.length >= maxItems) break;
  }

  return output;
}

function collectItemsFromDraft(draft: ExtractedEventMenuDraft): string[] {
  const fromSections = draft.sections.flatMap((section) =>
    section.items.map((item) =>
      safeText(
        section.title ? `${section.title}: ${item}` : item,
        240,
      ),
    ),
  );

  return uniqueItems([...draft.items, ...fromSections], MAX_ITEMS);
}

function normalizeNotes(draft: ExtractedEventMenuDraft): string {
  const blocks: string[] = [];

  const baseNotes = safeText(draft.notes, 1_000);
  if (baseNotes) blocks.push(baseNotes);

  if (draft.missingFields.length) {
    blocks.push(
      `Da completare: ${draft.missingFields
        .map((field) => safeText(field, 80))
        .filter(Boolean)
        .slice(0, 12)
        .join(", ")}.`,
    );
  }

  if (draft.warnings.length) {
    blocks.push(
      `Da controllare: ${draft.warnings
        .map((warning) => safeText(warning, 140))
        .filter(Boolean)
        .slice(0, 8)
        .join(" · ")}.`,
    );
  }

  if (draft.sourceFileName) {
    blocks.push(`Importato da file: ${safeText(draft.sourceFileName, 180)}.`);
  }

  return blocks.join("\n").slice(0, MAX_NOTES_CHARS).trim();
}

function validateDraftForSave(args: {
  restaurantId: string;
  draft: ExtractedEventMenuDraft;
}) {
  const warnings: string[] = [];
  const restaurantId = safeText(args.restaurantId, 120);
  const name = safeText(args.draft.name, 180);
  const items = collectItemsFromDraft(args.draft);

  if (!restaurantId) {
    return {
      ok: false,
      warnings,
      error: "Ristorante non selezionato.",
    };
  }

  if (!name) {
    return {
      ok: false,
      warnings,
      error: "Inserisci il nome del menu prima di salvarlo.",
    };
  }

  if (!items.length) {
    return {
      ok: false,
      warnings,
      error: "Inserisci almeno una portata prima di salvare il menu.",
    };
  }

  if (args.draft.adultPrice <= 0) {
    warnings.push("Prezzo adulto non presente: il menu verrà salvato con prezzo adulto a 0.");
  }

  if (args.draft.childPrice <= 0) {
    warnings.push("Prezzo bambino non presente: il menu verrà salvato con prezzo bambino a 0.");
  }

  if (args.draft.missingFields.length) {
    warnings.push(
      `La bozza ha ancora punti da completare: ${args.draft.missingFields
        .slice(0, 6)
        .join(", ")}.`,
    );
  }

  return {
    ok: true,
    warnings,
    error: "",
  };
}

function buildInsertPayload(args: SaveEventMenuDraftInput) {
  const draft = args.draft;
  const items = collectItemsFromDraft(draft);
  const source = args.source ?? "nora_import";

  return {
    restaurant_id: safeText(args.restaurantId, 120),
    name: safeText(draft.name, 180),
    kind: draft.kind === "standard" ? "standard" : "custom",
    target: safeText(draft.target, 220) || "Evento su misura",
    adult_price: safeNumber(draft.adultPrice),
    child_price: safeNumber(draft.childPrice),
    sample_adults: safeInteger(draft.sampleAdults, 20),
    sample_children: safeInteger(draft.sampleChildren, 0),
    notes:
      normalizeNotes(draft) ||
      "Menu importato da Nora, da rivedere prima dell’invio al cliente.",
    items,
    status: "active",
    source,
    sort_order: safeInteger(args.sortOrder, 500),
  };
}

function normalizeItems(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => safeText(item, 240))
      .filter(Boolean)
      .slice(0, MAX_ITEMS);
  }

  if (typeof value === "string") {
    return value
      .split(/\r?\n/)
      .map((item) => safeText(item, 240))
      .filter(Boolean)
      .slice(0, MAX_ITEMS);
  }

  return [];
}

function normalizeSavedMenu(row: SavedEventMenuRow): SavedEventMenu {
  return {
    id: safeText(row.id, 120),
    restaurantId: safeText(row.restaurant_id, 120),
    name: safeText(row.name, 180),
    kind: row.kind === "standard" ? "standard" : "custom",
    target: safeText(row.target, 220) || "Evento su misura",
    adultPrice: safeNumber(row.adult_price),
    childPrice: safeNumber(row.child_price),
    sampleAdults: safeInteger(row.sample_adults, 20),
    sampleChildren: safeInteger(row.sample_children, 0),
    notes: safeText(row.notes, MAX_NOTES_CHARS),
    items: normalizeItems(row.items),
    status: row.status === "archived" ? "archived" : "active",
    source: safeText(row.source, 80) || "nora_import",
    sortOrder: safeInteger(row.sort_order, 500),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function saveEventMenuDraftToLibrary(
  input: SaveEventMenuDraftInput,
): Promise<SaveEventMenuDraftResult> {
  const validation = validateDraftForSave({
    restaurantId: input.restaurantId,
    draft: input.draft,
  });

  if (!validation.ok) {
    return {
      ok: false,
      menu: null,
      warnings: validation.warnings,
      error: validation.error || "Menu non salvato.",
    };
  }

  const payload = buildInsertPayload(input);

  const { data, error } = await input.db
    .from("restaurant_event_menus")
    .insert(payload)
    .select(
      "id,restaurant_id,name,kind,target,adult_price,child_price,sample_adults,sample_children,notes,items,status,source,sort_order,created_at,updated_at",
    )
    .single();

  if (error) {
    return {
      ok: false,
      menu: null,
      warnings: validation.warnings,
      error: error.message || "Menu non salvato.",
    };
  }

  const menu = normalizeSavedMenu(data as unknown as SavedEventMenuRow);
  await recordEventMenuOperationalMemory({
    db: input.db,
    restaurantId: input.restaurantId,
    kind: "event_menu_saved",
    title: `Menu eventi salvato: ${menu.name}`,
    summary: `${menu.items.length} portata/e salvate per ${menu.target}.`,
    details: menu.notes || null,
    entityType: "restaurant_event_menu",
    entityId: menu.id,
    entityLabel: menu.name,
    source: input.source || "nora_import",
    dedupParts: [menu.id, menu.updatedAt || menu.createdAt || menu.name],
    evidence: {
      menuId: menu.id,
      source: menu.source,
      itemCount: menu.items.length,
      adultPrice: menu.adultPrice,
      childPrice: menu.childPrice,
      warnings: validation.warnings.slice(0, 8),
    },
    importance: validation.warnings.length ? 3 : 2,
    confidence: 0.78,
  });

  return {
    ok: true,
    menu,
    warnings: validation.warnings,
  };
}

export function buildSavedEventMenuAnswer(result: SaveEventMenuDraftResult): string {
  if (!result.ok || !result.menu) {
    return result.error || "Menu non salvato.";
  }

  const lines = [
    `Menu salvato nella libreria eventi: **${result.menu.name}**.`,
    "",
    "Lo trovi tra i menu del locale e puoi usarlo per i prossimi preventivi.",
  ];

  if (result.warnings.length) {
    lines.push(
      "",
      "Da ricordare:",
      ...result.warnings.slice(0, 6).map((warning) => `- ${warning}`),
    );
  }

  lines.push(
    "",
    "Vuoi aprirlo ora, usarlo per un preventivo o preparare una versione cliente?",
  );

  return lines.join("\n").trim();
}
