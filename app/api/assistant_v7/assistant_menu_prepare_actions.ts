import { enqueueScheduledAction } from "@/lib/ops-scheduled-actions.server";

type MenuPreparedActionReply = {
  answer: string;
  action?: { type: "none" } | { type: "navigate"; target: string };
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

type PreparedActionKind =
  | "change_price"
  | "confirm_allergens"
  | "hide_item"
  | "add_to_card"
  | "set_availability"
  | "create_archive_item";

const ITEM_SELECT =
  "id,name,category,kind,description_customer,description_internal,allergens_suggested,allergens_confirmed,price_label,price_amount,status,availability_status,updated_at";

const AVAILABILITY_LABELS: Record<string, string> = {
  available: "Disponibile",
  unavailable: "Non disponibile",
  sold_out: "Terminata",
  seasonal: "Stagionale",
};

const ALLERGEN_LABELS: Record<string, string> = {
  gluten: "Glutine",
  crustaceans: "Crostacei",
  eggs: "Uova",
  fish: "Pesce",
  peanuts: "Arachidi",
  soybeans: "Soia",
  milk: "Latte",
  nuts: "Frutta a guscio",
  celery: "Sedano",
  mustard: "Senape",
  sesame: "Sesamo",
  sulphites: "Solfiti",
  lupin: "Lupini",
  molluscs: "Molluschi",
};

const ALLERGEN_ALIASES: Array<[string, string[]]> = [
  ["gluten", ["glutine", "farina", "pane", "pasta", "pizza"]],
  ["crustaceans", ["crostacei", "gamberi", "gambero", "scampi", "aragosta"]],
  ["eggs", ["uova", "uovo"]],
  ["fish", ["pesce", "tonno", "salmone", "acciughe", "acciuga"]],
  ["peanuts", ["arachidi", "arachide"]],
  ["soybeans", ["soia"]],
  ["milk", ["latte", "latticini", "mozzarella", "formaggio", "burro"]],
  ["nuts", ["frutta a guscio", "noci", "mandorle", "nocciole", "pistacchi"]],
  ["celery", ["sedano"]],
  ["mustard", ["senape"]],
  ["sesame", ["sesamo"]],
  ["sulphites", ["solfiti", "solfito", "sulphites"]],
  ["lupin", ["lupini", "lupino"]],
  ["molluscs", ["molluschi", "cozze", "vongole", "calamari", "polpo"]],
];

function compactText(value: unknown, max = 500) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 1000)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s,.€]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, signals: string[]) {
  return signals.some((signal) => text.includes(normalizeText(signal)));
}

function priceLabel(row: Record<string, unknown>) {
  const label = compactText(row.price_label, 80);
  if (label) return label;

  const amount = Number(row.price_amount);
  if (!Number.isFinite(amount)) return "";

  return `${amount.toLocaleString("it-IT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} euro`;
}

function detectPreparedActionKind(message: string): PreparedActionKind | null {
  const text = normalizeText(message);
  if (!text) return null;

  if (
    (hasAny(text, ["prezzo", "costo", "costa", "porta a", "metti a"]) ||
      extractPrice(message)) &&
    hasAny(text, [
      "cambia",
      "modifica",
      "aggiorna",
      "metti",
      "porta",
      "aumenta",
      "abbassa",
      "costa",
    ])
  ) {
    return "change_price";
  }

  if (
    hasAny(text, ["allergene", "allergeni", "contiene", "conferma allergeni"]) &&
    hasAny(text, ["aggiungi", "metti", "conferma", "segna"])
  ) {
    return "confirm_allergens";
  }

  if (hasAny(text, ["nascondi", "togli dalla carta", "non mostrare", "disattiva"])) {
    return "hide_item";
  }

  if (
    hasAny(text, [
      "terminata",
      "terminato",
      "esaurita",
      "esaurito",
      "non disponibile",
      "disponibile",
      "riattiva",
      "rimetti",
      "stagionale",
    ])
  ) {
    return "set_availability";
  }

  if (
    hasAny(text, ["aggiungi", "metti", "porta"]) &&
    hasAny(text, ["alla carta", "in carta", "menu pubblico", "carta pubblica"])
  ) {
    return "add_to_card";
  }

  if (
    hasAny(text, ["crea", "aggiungi", "inserisci", "metti"]) &&
    hasAny(text, ["archivio", "piatto", "bevanda", "vino", "cocktail", "dolce", "voce"])
  ) {
    return "create_archive_item";
  }

  return null;
}

function shouldHandleMenuPreparedAction(message: string) {
  const text = normalizeText(message);
  if (!text) return false;
  const kind = detectPreparedActionKind(message);
  const domain = hasAny(text, [
    "archivio",
    "piatto",
    "piatti",
    "voce",
    "voci",
    "menu",
    "carta",
    "vino",
    "cocktail",
    "bevanda",
    "bevande",
    "dolce",
    "dessert",
  ]);

  if (domain && kind !== null) return true;

  if (kind === "change_price" || kind === "set_availability" || kind === "hide_item") {
    const hint = searchHint(message);
    return hint.length >= 3;
  }

  return false;
}

function extractPrice(message: string) {
  const text = compactText(message, 300);
  const match = text.match(/(?:€\s*)?(\d{1,4}(?:[,.]\d{1,2})?)\s*(?:€|euro)?/iu);
  if (!match) return "";
  return `${match[1].replace(".", ",")} euro`;
}

function extractAllergens(message: string) {
  const text = normalizeText(message);
  const out: Record<string, true> = {};

  for (const [code, aliases] of ALLERGEN_ALIASES) {
    if (aliases.some((alias) => text.includes(normalizeText(alias)))) {
      out[code] = true;
    }
  }

  return out;
}

function searchHint(message: string) {
  const text = normalizeText(message);
  const ignored = new Set([
    "archivio",
    "piatto",
    "piatti",
    "voce",
    "voci",
    "nuova",
    "nuovo",
    "una",
    "uno",
    "del",
    "della",
    "crea",
    "creami",
    "inserisci",
    "menu",
    "carta",
    "pubblica",
    "bevanda",
    "bevande",
    "vino",
    "cocktail",
    "dolce",
    "prezzo",
    "costo",
    "costa",
    "euro",
    "cambia",
    "modifica",
    "aggiorna",
    "metti",
    "porta",
    "aumenta",
    "abbassa",
    "segna",
    "aggiungi",
    "allergene",
    "allergeni",
    "conferma",
    "segna",
    "nascondi",
    "togli",
    "terminata",
    "terminato",
    "esaurita",
    "esaurito",
    "disponibile",
    "riattiva",
    "rimetti",
    "stagionale",
    "abbiamo",
    "solo",
    "rimaste",
    "rimasti",
    "fino",
    "domani",
    "oggi",
    "stasera",
    "servizio",
    "dalla",
    "alla",
    "nella",
    "contiene",
  ]);
  const words = text
    .split(" ")
    .map((word) => word.replace(/^\d+[,.]?\d*$/, ""))
    .filter((word) => word.length >= 3 && !ignored.has(word));

  return words.slice(0, 4).join(" ");
}

function actionLabel(kind: PreparedActionKind) {
  switch (kind) {
    case "change_price":
      return "Cambio prezzo";
    case "confirm_allergens":
      return "Allergeni da confermare";
    case "hide_item":
      return "Nascondi voce";
    case "add_to_card":
      return "Aggiungi alla carta";
    case "set_availability":
      return "Disponibilità";
    case "create_archive_item":
      return "Nuova voce archivio";
  }
}

function itemLine(row: Record<string, unknown>) {
  const name = compactText(row.name, 120) || "Voce senza nome";
  const category = compactText(row.category, 80) || "senza categoria";
  const price = priceLabel(row) || "prezzo da controllare";
  return `${name} (${category}) - ${price}`;
}

function preparedActionDetails(args: {
  kind: PreparedActionKind;
  item: Record<string, unknown>;
  price: string;
  allergens: Record<string, true>;
  availability: string;
}) {
  const name = compactText(args.item.name, 120) || "voce selezionata";

  if (args.kind === "change_price") {
    return args.price
      ? `Portare il prezzo di ${name} a ${args.price}.`
      : `Cambiare il prezzo di ${name}, ma manca il nuovo prezzo.`;
  }

  if (args.kind === "confirm_allergens") {
    const labels = Object.keys(args.allergens).map((code) => ALLERGEN_LABELS[code] || code);
    return labels.length
      ? `Confermare per ${name}: ${labels.join(", ")}.`
      : `Preparare il controllo allergeni per ${name}, ma non ho capito quali allergeni confermare.`;
  }

  if (args.kind === "hide_item") {
    return `Preparare ${name} come voce nascosta/non disponibile.`;
  }

  if (args.kind === "set_availability") {
    const label = AVAILABILITY_LABELS[args.availability] || "disponibilita' da controllare";
    return `Portare ${name} a: ${label}.`;
  }

  return `Aggiungere ${name} a una carta come copia da controllare.`;
}

function inferArchiveItemKind(message: string) {
  const text = normalizeText(message);
  if (hasAny(text, ["vino", "bottiglia", "cantina"])) return "wine";
  if (hasAny(text, ["cocktail", "drink miscelato"])) return "cocktail";
  if (hasAny(text, ["bevanda", "bibita", "birra", "acqua", "coca", "cola"])) return "drink";
  if (hasAny(text, ["dolce", "dessert"])) return "dessert";
  return "dish";
}

function inferArchiveCategory(message: string, kind: string) {
  const text = normalizeText(message);
  if (hasAny(text, ["pizza", "pizze", "pizzeria"])) return "Pizze";
  if (kind === "wine") return "Vini";
  if (kind === "cocktail") return "Cocktail";
  if (kind === "drink") return "Bevande";
  if (kind === "dessert") return "Dessert";
  return "Piatti";
}

function buildCreateArchiveItemAction(args: {
  message: string;
  restaurantId: string;
  name: string;
  price: string;
  allergens: Record<string, true>;
}) {
  const kind = inferArchiveItemKind(args.message);
  const category = inferArchiveCategory(args.message, kind);
  const description = compactText(args.message, 800);

  return {
    kind: "create_archive_item",
    restaurantId: args.restaurantId,
    itemName: args.name,
    itemCategory: category,
    itemKind: kind,
    price: args.price,
    allergens: args.allergens,
    description,
    requiresConfirmation: true,
    canApplyInThisStep: true,
  };
}

function archiveItemsTarget(params: Record<string, string>) {
  const qp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const cleaned = compactText(value, 300);
    if (cleaned) qp.set(key, cleaned);
  }
  const query = qp.toString();
  return query ? `/admin/menu/items?${query}` : "/admin/menu/items";
}

function menuReviewTarget(params: Record<string, string>) {
  const qp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const cleaned = compactText(value, 300);
    if (cleaned) qp.set(key, cleaned);
  }
  const query = qp.toString();
  return query ? `/admin/menu/import-review?${query}` : "/admin/menu/import-review";
}

function priceAmountFromLabel(value: string) {
  const text = compactText(value, 80).replace(/\./g, "").replace(",", ".");
  const match = text.match(/\d+(?:\.\d{1,2})?/);
  if (!match) return null;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

function extractAvailability(message: string) {
  const text = normalizeText(message);
  if (hasAny(text, ["riattiva", "rimetti", "torna disponibile", "disponibile di nuovo"])) {
    return "available";
  }
  if (hasAny(text, ["terminata", "terminato", "esaurita", "esaurito", "finite", "finiti"])) {
    return "sold_out";
  }
  if (hasAny(text, ["non disponibile", "non mostrar", "togli dalla carta"])) {
    return "unavailable";
  }
  if (hasAny(text, ["stagionale", "di stagione"])) {
    return "seasonal";
  }
  if (hasAny(text, ["disponibile"])) {
    return "available";
  }
  return "";
}

function extractTemporaryWindow(message: string) {
  const text = normalizeText(message);
  const hoursMatch = text.match(/\b(?:per|x)\s*(\d{1,2})\s*ore\b/u);
  if (hoursMatch) return `per ${hoursMatch[1]} ore`;
  if (hasAny(text, ["fino a domani", "per domani"])) return "fino a domani";
  if (hasAny(text, ["oggi"])) return "fino a domani";
  if (hasAny(text, ["per stasera", "stasera", "questo servizio", "per il servizio"])) {
    return "per questo servizio";
  }
  return "";
}

function extractTemporaryRestoreAt(message: string) {
  const text = normalizeText(message);
  const hoursMatch = text.match(/\b(?:per|x)\s*(\d{1,2})\s*ore\b/u);
  if (hoursMatch) {
    const hours = Math.max(1, Math.min(72, Number(hoursMatch[1])));
    return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
  }

  if (
    hasAny(text, [
      "fino a domani",
      "per domani",
      "oggi",
      "per stasera",
      "stasera",
      "questo servizio",
      "per il servizio",
    ])
  ) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(6, 0, 0, 0);
    return d.toISOString();
  }

  return "";
}

function actionPatch(action: Record<string, unknown>) {
  const kind = compactText(action.kind, 60);
  if (kind === "change_price") {
    const price = compactText(action.price, 80);
    if (!price) return null;
    return {
      price_label: price,
      price_amount: priceAmountFromLabel(price),
    };
  }

  if (kind === "confirm_allergens") {
    const allergens =
      action.allergens && typeof action.allergens === "object" && !Array.isArray(action.allergens)
        ? (action.allergens as Record<string, unknown>)
        : {};
    if (!Object.keys(allergens).length) return null;
    return {
      allergens_confirmed: allergens,
      allergens_reviewed_at: new Date().toISOString(),
    };
  }

  if (kind === "hide_item") {
    return {
      status: "hidden",
      availability_status: "unavailable",
    };
  }

  if (kind === "set_availability") {
    const availability = compactText(action.availability, 40);
    if (!AVAILABILITY_LABELS[availability]) return null;
    return {
      availability_status: availability,
      status: availability === "available" || availability === "seasonal" ? "ready" : "hidden",
    };
  }

  return null;
}

function createArchiveItemRow(action: Record<string, unknown>) {
  const name = compactText(action.itemName, 180);
  if (!name) return null;
  const price = compactText(action.price, 80);
  const allergens =
    action.allergens && typeof action.allergens === "object" && !Array.isArray(action.allergens)
      ? (action.allergens as Record<string, unknown>)
      : {};

  return {
    name,
    category: compactText(action.itemCategory, 140) || "Piatti",
    kind: compactText(action.itemKind, 40) || "dish",
    description_customer: compactText(action.description, 800),
    description_internal: "",
    ingredients: [],
    allergens_suggested: allergens,
    allergens_confirmed: {},
    price_label: price,
    price_amount: priceAmountFromLabel(price),
    currency: "EUR",
    photo_mode: "none",
    status: "to_review",
    availability_status: "available",
    meta: {
      source: "nora_confirmed_create",
    },
  };
}

function auditActionForField(field: string) {
  if (field === "price_label" || field === "price_amount") return "price_change";
  if (field === "allergens_confirmed") return "allergens_change";
  if (field === "status" || field === "availability_status") return "visibility_change";
  return "update";
}

async function applyPreparedAction(args: {
  db: any | null;
  restaurantId: string;
  action: Record<string, unknown>;
}) {
  if (!args.db) throw new Error("missing_db");

  const itemId = compactText(args.action.itemId, 120);
  const restaurantId = compactText(args.restaurantId, 120);
  const patch = actionPatch(args.action);
  if (!itemId || !restaurantId || !patch) throw new Error("invalid_action");

  const { data: before, error: beforeError } = await args.db
    .from("restaurant_menu_items")
    .select(ITEM_SELECT)
    .eq("id", itemId)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();

  if (beforeError || !before) throw new Error(beforeError?.message || "item_not_found");

  const { data, error } = await args.db
    .from("restaurant_menu_items")
    .update(patch)
    .eq("id", itemId)
    .eq("restaurant_id", restaurantId)
    .select(ITEM_SELECT)
    .maybeSingle();

  if (error || !data) throw new Error(error?.message || "item_not_updated");

  const auditRows = Object.entries(patch).map(([field, after]) => ({
    restaurant_id: restaurantId,
    item_id: itemId,
    action: auditActionForField(field),
    field_name: field,
    before_value:
      (before as Record<string, unknown>)[field] == null
        ? null
        : JSON.parse(JSON.stringify((before as Record<string, unknown>)[field])),
    after_value: after == null ? null : JSON.parse(JSON.stringify(after)),
    reason: "Modifica confermata da Nora",
    source: "nora",
    created_by: null,
    meta: {
      menu_action_kind: compactText(args.action.kind, 60),
    },
  }));

  if (auditRows.length) {
    await args.db.from("restaurant_menu_item_audit_logs").insert(auditRows);
  }

  const result = data as Record<string, unknown>;
  const temporaryRestoreAt = compactText(args.action.temporaryRestoreAt, 80);
  const temporaryWindow = compactText(args.action.temporaryWindow, 80);

  if (temporaryRestoreAt && Object.keys(patch).length) {
    const restore: Record<string, unknown> = {};
    for (const field of Object.keys(patch)) {
      restore[field] = (before as Record<string, unknown>)[field] ?? null;
    }

    try {
      const scheduled = await enqueueScheduledAction({
        db: args.db,
        action: {
          restaurantId,
          actionType: "menu.restore_item_fields.v1",
          runAt: temporaryRestoreAt,
          payload: {
            itemId,
            restore,
            reason: temporaryWindow
              ? `Ripristino automatico dopo modifica temporanea ${temporaryWindow}`
              : "Ripristino automatico dopo modifica temporanea",
          },
          sourceModule: "nora",
          sourceEntityType: "restaurant_menu_item",
          sourceEntityId: itemId,
          idempotencyKey: `menu-restore:${restaurantId}:${itemId}:${temporaryRestoreAt}:${Object.keys(patch).sort().join(",")}`,
        },
      });
      result.__scheduledRestoreAt = temporaryRestoreAt;
      result.__scheduledRestoreId = compactText(scheduled?.id, 120);
    } catch (error) {
      result.__scheduledRestoreError = error instanceof Error ? error.message : String(error);
    }
  }

  return result;
}

async function createArchiveItemFromPreparedAction(args: {
  db: any | null;
  restaurantId: string;
  action: Record<string, unknown>;
}) {
  if (!args.db) throw new Error("missing_db");

  const restaurantId = compactText(args.restaurantId, 120);
  const row = createArchiveItemRow(args.action);
  if (!restaurantId || !row) throw new Error("invalid_create_action");

  const insertRow = {
    restaurant_id: restaurantId,
    ...row,
    created_by: null,
    updated_by: null,
  };

  const { data, error } = await args.db
    .from("restaurant_menu_items")
    .insert(insertRow)
    .select(ITEM_SELECT)
    .maybeSingle();

  if (error || !data) throw new Error(error?.message || "item_not_created");

  await args.db.from("restaurant_menu_item_audit_logs").insert([
    {
      restaurant_id: restaurantId,
      item_id: compactText((data as Record<string, unknown>).id, 120),
      action: "create",
      field_name: "restaurant_menu_items",
      before_value: null,
      after_value: JSON.parse(JSON.stringify(insertRow)),
      reason: "Voce creata da Nora dopo conferma",
      source: "nora",
      created_by: null,
      meta: {
        menu_action_kind: "create_archive_item",
      },
    },
  ]);

  return data as Record<string, unknown>;
}

export async function handleMenuPrepareActionReply(args: {
  message: string;
  db: any | null;
  restaurantId?: string | null;
  activeFlowData?: Record<string, unknown> | null;
}): Promise<MenuPreparedActionReply | null> {
  const text = normalizeText(args.message);
  const pending =
    args.activeFlowData &&
    typeof args.activeFlowData === "object" &&
    (args.activeFlowData as Record<string, unknown>).menuPreparedAction;

  if (
    pending &&
    hasAny(text, ["si", "sì", "confermo", "ok", "procedi", "va bene", "applica"])
  ) {
    const action = (args.activeFlowData as Record<string, unknown>).menuPreparedAction;
    const actionRecord =
      action && typeof action === "object" && !Array.isArray(action)
        ? (action as Record<string, unknown>)
        : null;
    const kind = compactText(actionRecord?.kind, 60);
    const canApply = [
      "change_price",
      "confirm_allergens",
      "hide_item",
      "set_availability",
      "create_archive_item",
    ].includes(kind);

    if (actionRecord && canApply) {
      try {
        const effectiveRestaurantId = compactText(
          actionRecord.restaurantId || args.restaurantId,
          120,
        );
        const updated =
          kind === "create_archive_item"
            ? await createArchiveItemFromPreparedAction({
                db: args.db,
                restaurantId: effectiveRestaurantId,
                action: actionRecord,
              })
            : await applyPreparedAction({
                db: args.db,
                restaurantId: effectiveRestaurantId,
                action: actionRecord,
              });
        const name = compactText(updated.name, 120) || compactText(actionRecord.itemName, 120);
        const updatedId = compactText(updated.id || actionRecord.itemId, 120);
        const shouldOpenCardReview =
          kind === "create_archive_item" &&
          compactText(actionRecord.nextSuggestedAction, 80) === "add_to_card";
        const availability = compactText(updated.availability_status, 40);
        const availabilityLine = availability
          ? `Disponibilita': ${AVAILABILITY_LABELS[availability] || availability}.`
          : "";
        const scheduledRestoreAt = compactText(updated.__scheduledRestoreAt, 80);
        const scheduledRestoreError = compactText(updated.__scheduledRestoreError, 240);

        return {
          answer: [
            "Fatto.",
            "",
            `Voce: ${name}.`,
            priceLabel(updated) ? `Prezzo: ${priceLabel(updated)}.` : "",
            availabilityLine,
            "",
            shouldOpenCardReview
              ? "Ho creato la voce in Archivio e ti apro la carta con la voce gia' dentro. Se e' una bozza interna la salvo gia'; non pubblico nulla."
              : kind === "create_archive_item"
              ? "Ti porto sulla scheda appena creata. Da li puoi controllarla o usarla in carta."
              : "Modifica applicata in Archivio. Se la voce e' collegata alla carta pubblica, prezzo e disponibilita' sono aggiornati; non ho pubblicato nuove carte.",
            scheduledRestoreAt
              ? `Ripristino programmato: ${scheduledRestoreAt}.`
              : scheduledRestoreError
              ? `Nota: modifica applicata, ma non sono riuscita a programmare il ripristino automatico (${scheduledRestoreError}).`
              : compactText(actionRecord.temporaryWindow, 80)
              ? "Nota: modifica temporanea applicata senza ripristino automatico."
              : "",
          ]
            .filter(Boolean)
            .join("\n"),
          action: updatedId
            ? {
                type: "navigate",
                target: shouldOpenCardReview
                  ? menuReviewTarget({
                      destination: "public-card",
                      archiveItemId: updatedId,
                      autoSaveDraft: "1",
                    })
                  : archiveItemsTarget({ edit: updatedId }),
              }
            : { type: "navigate", target: "/admin/menu/items" },
          flowData: {
            ...(args.activeFlowData || {}),
            topic: "operating_context",
            operatingContextDomain: "menu",
            operatingContextStep: 4,
            menuPreparedActionApplied: true,
          },
          meta: {
            menuPrepareAction: {
              attempted: true,
              ok: true,
              confirmationReceived: true,
              applied: true,
              kind,
              itemId: compactText(actionRecord.itemId, 120),
            },
          },
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : "apply_failed";
        console.warn("[nora menu prepare action] apply failed", message);

        return {
          answer:
            "Ho ricevuto la conferma, ma non sono riuscita ad applicare la modifica in modo sicuro. Non ho cambiato il Menu.",
          flowData: {
            ...(args.activeFlowData || {}),
            topic: "operating_context",
            operatingContextDomain: "menu",
            operatingContextStep: 3,
          },
          meta: {
            menuPrepareAction: {
              attempted: true,
              ok: false,
              confirmationReceived: true,
              applied: false,
              reason: "apply_failed",
            },
          },
        };
      }
    }

    return {
      answer:
        "Ho ricevuto la conferma, ma questa azione richiede ancora un passaggio guidato nella pagina Menu. Non ho scritto nulla.",
      flowData: {
        ...(args.activeFlowData || {}),
        topic: "operating_context",
        operatingContextDomain: "menu",
        operatingContextStep: 3,
        menuPreparedActionConfirmedButNotApplied: true,
      },
      meta: {
        menuPrepareAction: {
          attempted: true,
          ok: true,
          confirmationReceived: true,
          applied: false,
        },
      },
    };
  }

  if (!shouldHandleMenuPreparedAction(args.message)) return null;

  const kind = detectPreparedActionKind(args.message);
  if (!kind) return null;

  const restaurantId = compactText(args.restaurantId, 120);
  if (!restaurantId) {
    return {
      answer:
        "Posso preparare modifiche al Menu solo quando il ristorante è selezionato. Seleziona il locale e poi dimmi di nuovo cosa vuoi cambiare.",
      flowData: {
        topic: "operating_context",
        operatingContextDomain: "menu",
        operatingContextStep: 1,
        menuKind: "restaurant_card",
      },
      meta: {
        menuPrepareAction: {
          attempted: true,
          ok: false,
          reason: "missing_restaurant_id",
        },
      },
    };
  }

  if (!args.db) {
    return {
      answer:
        "Non preparo modifiche al Menu se non riesco a leggere l'Archivio in modo sicuro. Meglio fermarsi che toccare la voce sbagliata.",
      flowData: {
        topic: "operating_context",
        operatingContextDomain: "menu",
        operatingContextStep: 1,
        menuKind: "restaurant_card",
      },
      meta: {
        menuPrepareAction: {
          attempted: true,
          ok: false,
          reason: "missing_db",
        },
      },
    };
  }

  const hint = searchHint(args.message);
  const price = extractPrice(args.message);
  const allergens = extractAllergens(args.message);
  const availability = extractAvailability(args.message);
  const temporaryWindow = extractTemporaryWindow(args.message);
  const temporaryRestoreAt = extractTemporaryRestoreAt(args.message);

  if (kind === "create_archive_item") {
    const name = hint;
    if (!name) {
      return {
        answer:
          "Posso creare una voce in Archivio, ma mi serve il nome preciso. Dimmi per esempio: aggiungi Coca Cola a 3 euro in Archivio.",
        flowData: {
          topic: "operating_context",
          operatingContextDomain: "menu",
          operatingContextStep: 2,
          menuKind: "restaurant_card",
        },
        meta: {
          menuPrepareAction: {
            attempted: true,
            ok: false,
            reason: "missing_create_name",
            kind,
          },
        },
      };
    }

    const pendingAction = buildCreateArchiveItemAction({
      message: args.message,
      restaurantId,
      name,
      price,
      allergens,
    });

    return {
      answer: [
        "Apro la nuova scheda in Archivio.",
        "",
        `Nome: ${pendingAction.itemName}.`,
        `Categoria: ${pendingAction.itemCategory}.`,
        pendingAction.price ? `Prezzo: ${pendingAction.price}.` : "Prezzo: da controllare.",
        "",
        "Controlla i dati. Se confermi, la creo come voce da controllare.",
      ].join("\n"),
      action: {
        type: "navigate",
        target: archiveItemsTarget({
          create: "1",
          name: pendingAction.itemName,
          category: pendingAction.itemCategory,
          kind: pendingAction.itemKind,
          price: pendingAction.price,
        }),
      },
      flowData: {
        topic: "operating_context",
        operatingContextDomain: "menu",
        operatingContextStep: 3,
        menuKind: "restaurant_card",
        menuPreparedAction: pendingAction,
      },
      meta: {
        menuPrepareAction: {
          attempted: true,
          ok: true,
          applied: false,
          kind,
          missingRequired: false,
        },
      },
    };
  }

  try {
    let query = args.db
      .from("restaurant_menu_items")
      .select(ITEM_SELECT)
      .eq("restaurant_id", restaurantId)
      .neq("status", "archived")
      .order("updated_at", { ascending: false })
      .limit(5);

    if (hint) {
      query = query.or(
        [
          `name.ilike.%${hint}%`,
          `category.ilike.%${hint}%`,
          `description_customer.ilike.%${hint}%`,
          `description_internal.ilike.%${hint}%`,
        ].join(","),
      );
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
    if (!rows.length) {
      if (kind === "add_to_card" && hint) {
        const pendingAction = buildCreateArchiveItemAction({
          message: args.message,
          restaurantId,
          name: hint,
          price,
          allergens,
        });

        return {
          answer: [
            "Non la trovo in Archivio.",
            "",
            `Voce cercata: ${hint}.`,
            "",
            "Ti apro la nuova scheda gia' compilata. Se confermi, la creo e poi ti apro la carta con la voce gia' dentro da controllare e salvare.",
          ].join("\n"),
          action: {
            type: "navigate",
            target: archiveItemsTarget({
              create: "1",
              name: pendingAction.itemName,
              category: pendingAction.itemCategory,
              kind: pendingAction.itemKind,
              price: pendingAction.price,
            }),
          },
          flowData: {
            topic: "operating_context",
            operatingContextDomain: "menu",
            operatingContextStep: 3,
            menuKind: "restaurant_card",
            menuPreparedAction: {
              ...pendingAction,
              nextSuggestedAction: "add_to_card",
            },
          },
          meta: {
            menuPrepareAction: {
              attempted: true,
              ok: true,
              applied: false,
              reason: "item_not_found_prepare_create_first",
              kind,
              nextKind: "create_archive_item",
              hint,
            },
          },
        };
      }

      return {
        answer: [
          "Posso preparare la modifica, ma non ho trovato una voce sicura in Archivio.",
          "",
          `Azione richiesta: ${actionLabel(kind)}.`,
          hint ? `Ricerca usata: "${hint}".` : "Mi manca il nome della voce.",
          "",
          "Dimmi il nome preciso della voce, cosi preparo la proposta senza scrivere nulla.",
        ].join("\n"),
        flowData: {
          topic: "operating_context",
          operatingContextDomain: "menu",
          operatingContextStep: 2,
          menuKind: "restaurant_card",
        },
        meta: {
          menuPrepareAction: {
            attempted: true,
            ok: false,
            reason: "item_not_found",
            kind,
            hint,
          },
        },
      };
    }

    if (rows.length > 1) {
      return {
        answer: [
          "Ho trovato piu voci possibili.",
          "",
          ...rows.map((row, index) => `${index + 1}. ${itemLine(row)}`),
          "",
          "Dimmi quale devo usare, anche solo con il numero. Non tocco nulla finche non e' chiaro.",
        ].join("\n"),
        flowData: {
          topic: "operating_context",
          operatingContextDomain: "menu",
          operatingContextStep: 2,
          menuKind: "restaurant_card",
          menuPrepareActionCandidates: rows.map((row) => ({
            id: compactText(row.id, 120),
            name: compactText(row.name, 120),
            category: compactText(row.category, 80),
          })),
        },
        meta: {
          menuPrepareAction: {
            attempted: true,
            ok: false,
            reason: "ambiguous_item",
            kind,
            hint,
            candidates: rows.length,
          },
        },
      };
    }

    const item = rows[0];
    if (kind === "add_to_card") {
      const itemId = compactText(item.id, 120);
      return {
        answer: [
          "Trovata. Ti apro la carta con la voce gia' inserita.",
          "",
          `Voce: ${itemLine(item)}.`,
          "",
          "Se e' una bozza interna la salvo gia'. Se la carta e' pubblicata, controlla e usa Salva bozza: non pubblico nulla.",
        ].join("\n"),
        action: {
          type: "navigate",
          target: menuReviewTarget({
            destination: "public-card",
            archiveItemId: itemId,
            autoSaveDraft: "1",
          }),
        },
        flowData: {
          topic: "operating_context",
          operatingContextDomain: "menu",
          operatingContextStep: 4,
          menuKind: "restaurant_card",
          menuPreparedAction: {
            kind,
            restaurantId,
            itemId,
            itemName: compactText(item.name, 120),
            itemCategory: compactText(item.category, 80),
            appliedAsDraftSnapshot: true,
          },
        },
        meta: {
          menuPrepareAction: {
            attempted: true,
            ok: true,
            applied: false,
            kind,
            itemId,
            openedReview: true,
          },
        },
      };
    }

    const details = preparedActionDetails({ kind, item, price, allergens, availability });
    const missingRequired =
      (kind === "change_price" && !price) ||
      (kind === "confirm_allergens" && !Object.keys(allergens).length) ||
      (kind === "set_availability" && !availability);
    const pendingAction = {
      kind,
      restaurantId,
      itemId: compactText(item.id, 120),
      itemName: compactText(item.name, 120),
      itemCategory: compactText(item.category, 80),
      price,
      allergens,
      availability,
      temporaryWindow,
      temporaryRestoreAt,
      requiresConfirmation: true,
      canApplyInThisStep:
        kind === "change_price" ||
        kind === "confirm_allergens" ||
        kind === "hide_item" ||
        kind === "set_availability",
    };

    return {
      answer: [
        "Ti apro la scheda da controllare.",
        "",
        `Azione: ${actionLabel(kind)}.`,
        `Voce: ${itemLine(item)}.`,
        `Proposta: ${details}`,
        temporaryWindow
          ? kind === "change_price"
            ? temporaryRestoreAt
              ? `Nota: applico il prezzo adesso e preparo il ripristino automatico ${temporaryWindow}.`
              : `Nota: applico il prezzo adesso, ma non ho una scadenza sicura per il ripristino automatico.`
            : temporaryRestoreAt
            ? `Nota: applico lo stato adesso e preparo il ripristino automatico ${temporaryWindow}.`
            : `Nota: applico lo stato adesso, ma non ho una scadenza sicura per il ripristino automatico.`
          : "",
        "",
        missingRequired
          ? "Mi manca un dato prima della conferma operativa. Dimmi il valore corretto e preparo la proposta completa."
          : "Se confermi, applico subito la modifica.",
      ].join("\n"),
      action: {
        type: "navigate",
        target: archiveItemsTarget({ edit: pendingAction.itemId }),
      },
      flowData: {
        topic: "operating_context",
        operatingContextDomain: "menu",
        operatingContextStep: 3,
        menuKind: "restaurant_card",
        menuPreparedAction: pendingAction,
      },
      meta: {
        menuPrepareAction: {
          attempted: true,
          ok: true,
          applied: false,
          kind,
          itemId: pendingAction.itemId,
          missingRequired,
        },
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "menu_prepare_action_failed";
    console.warn("[nora menu prepare action] read failed", message);

    return {
      answer:
        "Non riesco a preparare questa modifica in modo sicuro adesso. Meglio non rischiare di lavorare sulla voce sbagliata.",
      flowData: {
        topic: "operating_context",
        operatingContextDomain: "menu",
        operatingContextStep: 1,
        menuKind: "restaurant_card",
      },
      meta: {
        menuPrepareAction: {
          attempted: true,
          ok: false,
          reason: "read_failed",
        },
      },
    };
  }
}
