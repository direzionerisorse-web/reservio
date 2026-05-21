type MenuPreparedActionReply = {
  answer: string;
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

type PreparedActionKind =
  | "change_price"
  | "confirm_allergens"
  | "hide_item"
  | "add_to_card";

const ITEM_SELECT =
  "id,name,category,kind,description_customer,description_internal,allergens_suggested,allergens_confirmed,price_label,price_amount,status,availability_status,updated_at";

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
    hasAny(text, ["prezzo", "costo", "porta a", "metti a"]) &&
    hasAny(text, ["cambia", "modifica", "aggiorna", "metti", "porta"])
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
    hasAny(text, ["aggiungi", "metti", "porta"]) &&
    hasAny(text, ["alla carta", "in carta", "menu pubblico", "carta pubblica"])
  ) {
    return "add_to_card";
  }

  return null;
}

function shouldHandleMenuPreparedAction(message: string) {
  const text = normalizeText(message);
  if (!text) return false;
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
  ]);

  return domain && detectPreparedActionKind(message) !== null;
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
    "menu",
    "carta",
    "pubblica",
    "prezzo",
    "costo",
    "euro",
    "cambia",
    "modifica",
    "aggiorna",
    "metti",
    "porta",
    "aggiungi",
    "allergene",
    "allergeni",
    "conferma",
    "nascondi",
    "togli",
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

  return `Aggiungere ${name} a una carta come copia da controllare.`;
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
    return {
      answer:
        "Ho ricevuto la conferma, ma in questo passaggio non applico ancora modifiche al Menu o all'Archivio. Tengo separati i passaggi: leggere, proporre, confermare, applicare. Per ora la modifica resta preparata e non ho scritto nulla.",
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
          "Ho trovato piu voci possibili e non preparo una modifica sulla voce sbagliata.",
          "",
          ...rows.map((row, index) => `${index + 1}. ${itemLine(row)}`),
          "",
          "Dimmi quale voce intendi, per esempio con il nome completo. Non ho scritto nulla.",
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
    const details = preparedActionDetails({ kind, item, price, allergens });
    const missingRequired =
      (kind === "change_price" && !price) ||
      (kind === "confirm_allergens" && !Object.keys(allergens).length);
    const pendingAction = {
      kind,
      restaurantId,
      itemId: compactText(item.id, 120),
      itemName: compactText(item.name, 120),
      itemCategory: compactText(item.category, 80),
      price,
      allergens,
      requiresConfirmation: true,
      canApplyInThisStep: false,
    };

    return {
      answer: [
        "Ho preparato la modifica, ma non ho scritto nulla.",
        "",
        `Azione: ${actionLabel(kind)}.`,
        `Voce: ${itemLine(item)}.`,
        `Proposta: ${details}`,
        "",
        missingRequired
          ? "Mi manca un dato prima della conferma operativa. Dimmi il valore corretto e preparo la proposta completa."
          : "Per andare avanti serve conferma esplicita. In questo step preparo soltanto: l'applicazione reale resta separata e controllata.",
      ].join("\n"),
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
