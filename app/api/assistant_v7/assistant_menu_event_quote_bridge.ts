import type { AssistantAction } from "./1_core";

type MenuEventQuoteBridgeReply = {
  answer: string;
  action: AssistantAction;
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

const ITEM_SELECT =
  "id,name,category,kind,description_customer,description_internal,price_label,price_amount,status,availability_status,updated_at";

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
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, signals: string[]) {
  return signals.some((signal) => text.includes(normalizeText(signal)));
}

function shouldHandleMenuEventQuoteBridge(message: string) {
  const text = normalizeText(message);
  if (!text) return false;

  const localMenuSignal = hasAny(text, [
    "archivio piatti",
    "archivio menu",
    "archivio voci",
    "menu del locale",
    "carta del locale",
    "carta pubblica",
    "piatti in archivio",
    "voci in archivio",
  ]);
  const eventQuoteSignal = hasAny(text, [
    "preventivo",
    "preventivi",
    "evento",
    "menu evento",
    "proposta evento",
    "cerimonia",
    "banchetto",
    "festa",
  ]);
  const prepareSignal = hasAny(text, [
    "prepara",
    "usa",
    "parti",
    "base",
    "crea proposta",
    "bozza",
    "porta",
    "metti",
  ]);

  return localMenuSignal && eventQuoteSignal && prepareSignal;
}

function searchHint(message: string) {
  const text = normalizeText(message);
  const ignored = new Set([
    "archivio",
    "piatti",
    "voci",
    "menu",
    "locale",
    "carta",
    "pubblica",
    "preventivo",
    "preventivi",
    "evento",
    "proposta",
    "cerimonia",
    "banchetto",
    "festa",
    "prepara",
    "parti",
    "base",
    "crea",
    "bozza",
    "usa",
    "usare",
    "metti",
    "porta",
    "per",
    "con",
    "da",
  ]);

  return text
    .split(" ")
    .filter((word) => word.length >= 3 && !ignored.has(word))
    .slice(0, 4)
    .join(" ");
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

function itemLabel(row: Record<string, unknown>) {
  const name = compactText(row.name, 120) || "Voce da controllare";
  const category = compactText(row.category, 80);
  const price = priceLabel(row);
  return [name, category, price].filter(Boolean).join(" - ");
}

function builderTarget(items: Record<string, unknown>[], hint: string) {
  const qp = new URLSearchParams();
  qp.set("mode", "custom");
  qp.set("menuName", hint ? `Proposta evento da ${hint}` : "Proposta evento da Archivio piatti");
  qp.set(
    "menuNotes",
    [
      "Base preparata da Archivio piatti/Menu del Locale.",
      "Controllare quantita, prezzo, servizio, allergeni e condizioni prima di inviare al cliente.",
      "Nessuna voce e stata salvata automaticamente nei Menu Eventi.",
    ].join(" "),
  );
  qp.set("items", items.map(itemLabel).join("\n"));
  return `/admin/events/menus/builder?${qp.toString()}`;
}

export async function handleMenuEventQuoteBridgeReply(args: {
  message: string;
  db: any | null;
  restaurantId?: string | null;
}): Promise<MenuEventQuoteBridgeReply | null> {
  if (!shouldHandleMenuEventQuoteBridge(args.message)) return null;

  const restaurantId = compactText(args.restaurantId, 120);
  if (!restaurantId) {
    return {
      answer:
        "Posso preparare una base per preventivo o menu evento solo quando il ristorante è selezionato.",
      action: { type: "none" },
      flowData: {
        topic: "menu_event_quote_bridge",
        operatingContextDomain: "menu",
        operatingContextStep: 1,
      },
      meta: {
        menuEventQuoteBridge: {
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
        "Non preparo una base evento se non riesco a leggere l'Archivio in modo sicuro. Meglio fermarsi che portare voci sbagliate in un preventivo.",
      action: { type: "none" },
      flowData: {
        topic: "menu_event_quote_bridge",
        operatingContextDomain: "menu",
        operatingContextStep: 1,
      },
      meta: {
        menuEventQuoteBridge: {
          attempted: true,
          ok: false,
          reason: "missing_db",
        },
      },
    };
  }

  const hint = searchHint(args.message);

  try {
    let query = args.db
      .from("restaurant_menu_items")
      .select(ITEM_SELECT)
      .eq("restaurant_id", restaurantId)
      .neq("status", "archived")
      .order("updated_at", { ascending: false })
      .limit(18);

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
          "Non ho trovato voci sicure in Archivio per preparare la base evento.",
          hint ? `Ricerca usata: "${hint}".` : "Mi manca una categoria o un nome da cercare.",
          "",
          "Dimmi quali voci o quale categoria vuoi usare, per esempio Pizze, Dessert o Bollicine.",
        ].join("\n"),
        action: { type: "none" },
        flowData: {
          topic: "menu_event_quote_bridge",
          operatingContextDomain: "menu",
          operatingContextStep: 2,
        },
        meta: {
          menuEventQuoteBridge: {
            attempted: true,
            ok: false,
            reason: "items_not_found",
            hint,
          },
        },
      };
    }

    const target = builderTarget(rows, hint);
    const preview = rows.slice(0, 8).map((row) => `- ${itemLabel(row)}`);

    return {
      answer: [
        "Ho preparato una base per preventivo/menu evento partendo dall'Archivio piatti.",
        "",
        ...preview,
        rows.length > preview.length ? `- altre ${rows.length - preview.length} voci da controllare nel builder` : "",
        "",
        "La apro nel builder Eventi come bozza da lavorare: non ho salvato nulla nei Menu Eventi, non ho creato preventivi e non ho collegato live la carta del locale.",
      ]
        .filter(Boolean)
        .join("\n"),
      action: {
        type: "navigate",
        target,
      },
      flowData: {
        topic: "menu_event_quote_bridge",
        operatingContextDomain: "menu",
        operatingContextStep: 3,
        menuEventQuoteBridge: {
          hint,
          itemCount: rows.length,
          builderTarget: target,
          source: "restaurant_menu_items",
          writeApplied: false,
        },
      },
      meta: {
        menuEventQuoteBridge: {
          attempted: true,
          ok: true,
          applied: false,
          itemCount: rows.length,
          hint,
        },
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "menu_event_quote_bridge_failed";
    console.warn("[nora menu event quote bridge] read failed", message);

    return {
      answer:
        "Non riesco a preparare la base evento in modo sicuro adesso. Non ho salvato nulla e non ho creato preventivi.",
      action: { type: "none" },
      flowData: {
        topic: "menu_event_quote_bridge",
        operatingContextDomain: "menu",
        operatingContextStep: 1,
      },
      meta: {
        menuEventQuoteBridge: {
          attempted: true,
          ok: false,
          reason: "read_failed",
        },
      },
    };
  }
}
