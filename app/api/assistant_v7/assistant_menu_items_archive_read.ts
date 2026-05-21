type MenuItemsArchiveReadReply = {
  answer: string;
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

const ITEM_SELECT =
  "id,name,category,kind,description_customer,description_internal,allergens_suggested,allergens_confirmed,price_label,price_amount,status,availability_status,updated_at";

function compactText(value: unknown, max = 500) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 800)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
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

function allergenCount(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return 0;

  return Object.values(value as Record<string, unknown>).filter((enabled) => enabled === true).length;
}

function shouldHandleMenuItemsArchiveRead(message: string) {
  const text = normalizeText(message);
  if (!text) return false;

  const archiveSignals = [
    "archivio piatti",
    "archivio menu",
    "archivio voci",
    "voci menu",
    "piatti in archivio",
    "cosa ho in archivio",
    "quali piatti",
    "quali voci",
    "piatti senza prezzo",
    "voci senza prezzo",
    "allergeni da confermare",
  ];

  const readSignals = [
    "leggi",
    "mostra",
    "cerca",
    "controlla",
    "dimmi",
    "quali",
    "elenca",
    "trova",
    "senza prezzo",
    "allergeni",
    "da controllare",
  ];

  return hasAny(text, archiveSignals) && hasAny(text, readSignals);
}

function statusLabel(value: unknown) {
  switch (compactText(value, 40)) {
    case "ready":
      return "pronte";
    case "published":
      return "pubblicate";
    case "hidden":
      return "nascoste";
    case "archived":
      return "archiviate";
    default:
      return "da controllare";
  }
}

function itemLine(row: Record<string, unknown>) {
  const name = compactText(row.name, 120) || "Voce senza nome";
  const category = compactText(row.category, 80) || "senza categoria";
  const price = priceLabel(row) || "prezzo da controllare";
  const status = statusLabel(row.status);
  const confirmed = allergenCount(row.allergens_confirmed);
  const suggested = allergenCount(row.allergens_suggested);
  const allergenText = confirmed
    ? `${confirmed} allergeni confermati`
    : suggested
      ? `${suggested} suggeriti, da confermare`
      : "allergeni da controllare";

  return `- ${name} (${category}) - ${price}; ${status}; ${allergenText}.`;
}

function searchHint(message: string) {
  const text = normalizeText(message);
  const words = text
    .split(" ")
    .filter((word) => word.length >= 4)
    .filter(
      (word) =>
        ![
          "archivio",
          "piatti",
          "voci",
          "menu",
          "quali",
          "cerca",
          "trova",
          "controlla",
          "allergeni",
          "prezzo",
          "prezzi",
          "senza",
          "confermare",
        ].includes(word),
    );

  return words.slice(0, 3).join(" ");
}

export async function handleMenuItemsArchiveReadReply(args: {
  message: string;
  db: any | null;
  restaurantId?: string | null;
}): Promise<MenuItemsArchiveReadReply | null> {
  if (!shouldHandleMenuItemsArchiveRead(args.message)) return null;

  const restaurantId = compactText(args.restaurantId, 120);
  if (!restaurantId) {
    return {
      answer:
        "Posso leggere l'Archivio piatti solo quando il ristorante è selezionato. Seleziona il locale e poi richiedimi l'elenco o i controlli.",
      flowData: {
        topic: "operating_context",
        operatingContextDomain: "menu",
        operatingContextStep: 1,
        menuKind: "restaurant_card",
      },
      meta: {
        menuItemsArchiveRead: {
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
        "Non riesco a leggere l'Archivio piatti in modo sicuro adesso. Meglio non inventare voci se il DB non risponde.",
      flowData: {
        topic: "operating_context",
        operatingContextDomain: "menu",
        operatingContextStep: 1,
        menuKind: "restaurant_card",
      },
      meta: {
        menuItemsArchiveRead: {
          attempted: true,
          ok: false,
          reason: "missing_db",
        },
      },
    };
  }

  const text = normalizeText(args.message);
  const hint = searchHint(args.message);
  const wantsMissingPrice = text.includes("senza prezzo") || text.includes("prezzo mancante");
  const wantsAllergens = text.includes("allergeni");
  const wantsReview = text.includes("da controllare") || text.includes("controlla");

  try {
    let query = args.db
      .from("restaurant_menu_items")
      .select(ITEM_SELECT)
      .eq("restaurant_id", restaurantId)
      .neq("status", "archived")
      .order("updated_at", { ascending: false })
      .limit(40);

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

    if (wantsReview) {
      query = query.eq("status", "to_review");
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
    const filtered = rows.filter((row) => {
      if (wantsMissingPrice && priceLabel(row)) return false;
      if (wantsAllergens && allergenCount(row.allergens_confirmed) > 0) return false;
      return true;
    });

    const total = rows.length;
    const missingPrice = rows.filter((row) => !priceLabel(row)).length;
    const missingConfirmedAllergens = rows.filter(
      (row) => allergenCount(row.allergens_confirmed) === 0,
    ).length;
    const toReview = rows.filter((row) => compactText(row.status, 40) === "to_review").length;
    const sample = filtered.slice(0, 10);

    const intro = hint
      ? `Ho letto l'Archivio piatti cercando "${hint}".`
      : "Ho letto l'Archivio piatti del locale.";

    const lines = sample.length
      ? sample.map(itemLine)
      : ["- Nessuna voce trovata con questi filtri."];

    return {
      answer: [
        intro,
        "",
        `Risultato: ${filtered.length} voci mostrate su ${total} lette.`,
        `Da controllare: ${toReview}. Senza prezzo: ${missingPrice}. Allergeni da confermare: ${missingConfirmedAllergens}.`,
        "",
        ...lines,
        "",
        "Posso leggere e indicarti cosa sistemare, ma non cambio prezzi, allergeni o visibilità senza conferma operativa.",
      ].join("\n"),
      flowData: {
        topic: "operating_context",
        operatingContextDomain: "menu",
        operatingContextStep: 2,
        menuKind: "restaurant_card",
        menuArchiveRead: {
          hint,
          shown: sample.length,
          total,
          missingPrice,
          missingConfirmedAllergens,
          toReview,
        },
      },
      meta: {
        menuItemsArchiveRead: {
          attempted: true,
          ok: true,
          shown: sample.length,
          total,
          missingPrice,
          missingConfirmedAllergens,
          toReview,
        },
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "archive_read_failed";
    console.warn("[nora menu items archive] read failed", message);

    return {
      answer:
        "Non riesco a leggere l'Archivio piatti in modo sicuro adesso. Meglio non inventare voci se il DB non risponde.",
      flowData: {
        topic: "operating_context",
        operatingContextDomain: "menu",
        operatingContextStep: 1,
        menuKind: "restaurant_card",
      },
      meta: {
        menuItemsArchiveRead: {
          attempted: true,
          ok: false,
          reason: "read_failed",
        },
      },
    };
  }
}
