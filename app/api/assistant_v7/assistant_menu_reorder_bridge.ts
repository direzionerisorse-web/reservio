import type { AssistantAction } from "./1_core";

type MenuReorderBridgeReply = {
  answer: string;
  action: AssistantAction;
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

const CANDIDATE_SELECT =
  "id,department_key,department_label,item_label,item_source,confidence,reason,status,source_file_name,restaurant_menu_id,created_at";

const ITEM_SELECT =
  "id,name,category,ingredients,description_customer,description_internal,status,availability_status,updated_at";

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

function shouldHandleMenuReorderBridge(message: string) {
  const text = normalizeText(message);
  if (!text) return false;

  const menuSignal = hasAny(text, [
    "menu del locale",
    "carta del locale",
    "carta pubblica",
    "archivio piatti",
    "archivio menu",
    "piatti in archivio",
    "voci in archivio",
    "dalla carta",
    "dal menu",
  ]);
  const reorderSignal = hasAny(text, [
    "riordino",
    "riordini",
    "lista spesa",
    "spesa",
    "ingredienti",
    "materie prime",
    "listino",
    "listini",
    "fornitore",
    "fornitori",
    "acquisti",
    "magazzino",
  ]);
  const prepareSignal = hasAny(text, [
    "prepara",
    "controlla",
    "fammi",
    "mostra",
    "dimmi",
    "usa",
    "collega",
    "porta",
    "cosa manca",
  ]);

  return menuSignal && reorderSignal && prepareSignal;
}

function searchHint(message: string) {
  const ignored = new Set([
    "menu",
    "locale",
    "carta",
    "pubblica",
    "archivio",
    "piatti",
    "voci",
    "riordino",
    "riordini",
    "lista",
    "spesa",
    "ingredienti",
    "materie",
    "prime",
    "listino",
    "listini",
    "fornitore",
    "fornitori",
    "acquisti",
    "magazzino",
    "prepara",
    "controlla",
    "fammi",
    "mostra",
    "dimmi",
    "collega",
    "porta",
    "dalla",
    "dal",
  ]);

  return normalizeText(message)
    .split(" ")
    .filter((word) => word.length >= 3 && !ignored.has(word))
    .slice(0, 4)
    .join(" ");
}

function matchesHint(row: Record<string, unknown>, hint: string) {
  if (!hint) return true;
  const haystack = normalizeText(
    [
      row.item_label,
      row.item_source,
      row.department_label,
      row.source_file_name,
      row.name,
      row.category,
      row.description_customer,
      row.description_internal,
      Array.isArray(row.ingredients) ? row.ingredients.join(" ") : "",
    ].join(" "),
  );

  return hint.split(" ").every((word) => haystack.includes(word));
}

function candidateLine(row: Record<string, unknown>) {
  const label = compactText(row.item_label, 120) || "Articolo da controllare";
  const department = compactText(row.department_label, 80) || "Da assegnare";
  const status = compactText(row.status, 40) === "confirmed" ? "confermato" : "da confermare";
  const source = compactText(row.item_source || row.source_file_name, 120);
  return `- ${label} (${department}) - ${status}${source ? `; fonte: ${source}` : ""}.`;
}

function itemIngredientLine(row: Record<string, unknown>) {
  const name = compactText(row.name, 120) || "Voce da controllare";
  const category = compactText(row.category, 80) || "senza categoria";
  const ingredients = Array.isArray(row.ingredients)
    ? row.ingredients.map((item) => compactText(item, 80)).filter(Boolean)
    : [];

  if (!ingredients.length) {
    return `- ${name} (${category}) - ingredienti non compilati.`;
  }

  return `- ${name} (${category}) - ${ingredients.slice(0, 8).join(", ")}.`;
}

function groupCount(rows: Record<string, unknown>[]) {
  const groups = new Map<string, number>();

  rows.forEach((row) => {
    const label = compactText(row.department_label, 80) || "Da assegnare";
    groups.set(label, (groups.get(label) || 0) + 1);
  });

  return Array.from(groups.entries())
    .map(([label, count]) => `${label}: ${count}`)
    .join("; ");
}

async function loadArchiveIngredientRows(args: {
  db: any;
  restaurantId: string;
  hint: string;
}) {
  let query = args.db
    .from("restaurant_menu_items")
    .select(ITEM_SELECT)
    .eq("restaurant_id", args.restaurantId)
    .neq("status", "archived")
    .order("updated_at", { ascending: false })
    .limit(24);

  if (args.hint) {
    query = query.or(
      [
        `name.ilike.%${args.hint}%`,
        `category.ilike.%${args.hint}%`,
        `description_customer.ilike.%${args.hint}%`,
        `description_internal.ilike.%${args.hint}%`,
      ].join(","),
    );
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  return rows.filter((row) => matchesHint(row, args.hint));
}

export async function handleMenuReorderBridgeReply(args: {
  message: string;
  db: any | null;
  restaurantId?: string | null;
  activeFlowData?: Record<string, unknown> | null;
}): Promise<MenuReorderBridgeReply | null> {
  const text = normalizeText(args.message);
  const pending =
    args.activeFlowData &&
    typeof args.activeFlowData === "object" &&
    (args.activeFlowData as Record<string, unknown>).menuReorderBridge;

  if (
    pending &&
    hasAny(text, ["si", "sì", "confermo", "ok", "procedi", "va bene", "applica"])
  ) {
    return {
      answer:
        "Conferma ricevuta. Per i riordini pero' il passaggio operativo resta in Riordini: io preparo la lettura, poi il ristorante conferma articoli, quantita' e reparto prima di creare l'ordine.",
      action: { type: "navigate", target: "/admin/reorders" },
      flowData: {
        ...(args.activeFlowData || {}),
        operatingContextStep: 4,
      },
      meta: {
        menuReorderBridge: {
          attempted: true,
          ok: true,
          applied: false,
          confirmationReceived: true,
        },
      },
    };
  }

  if (!shouldHandleMenuReorderBridge(args.message)) return null;

  const restaurantId = compactText(args.restaurantId, 120);
  if (!restaurantId) {
    return {
      answer:
        "Posso collegare menu e riordini solo quando il ristorante e' selezionato. Seleziona il locale e poi preparo il controllo.",
      action: { type: "none" },
      flowData: {
        topic: "menu_reorder_bridge",
        operatingContextDomain: "menu",
        operatingContextStep: 1,
      },
      meta: {
        menuReorderBridge: {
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
        "Non collego menu e riordini se non riesco a leggere i dati in modo sicuro. Non ho preparato ordini e non ho scritto nulla.",
      action: { type: "none" },
      flowData: {
        topic: "menu_reorder_bridge",
        operatingContextDomain: "menu",
        operatingContextStep: 1,
      },
      meta: {
        menuReorderBridge: {
          attempted: true,
          ok: false,
          reason: "missing_db",
        },
      },
    };
  }

  const hint = searchHint(args.message);

  try {
    const { data, error } = await args.db
      .from("restaurant_reorder_item_candidates")
      .select(CANDIDATE_SELECT)
      .eq("restaurant_id", restaurantId)
      .in("status", ["candidate", "confirmed"])
      .order("created_at", { ascending: false })
      .limit(80);

    if (error) throw new Error(error.message);

    const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
    const candidates = rows.filter((row) => matchesHint(row, hint)).slice(0, 20);
    const archiveRows = await loadArchiveIngredientRows({
      db: args.db,
      restaurantId,
      hint,
    });
    const ingredientPreview = archiveRows.slice(0, 8);

    if (!candidates.length && !ingredientPreview.length) {
      return {
        answer: [
          "Non trovo ancora articoli sicuri da menu/listini per preparare il controllo riordino.",
          hint ? `Ricerca usata: "${hint}".` : "Mi manca una carta, una categoria o una voce precisa.",
          "",
          "Quando salvi una carta o completi gli ingredienti nell'Archivio piatti, li porto in Riordini come candidati da confermare. Non creo ordini automatici.",
        ].join("\n"),
        action: { type: "navigate", target: "/admin/reorders" },
        flowData: {
          topic: "menu_reorder_bridge",
          operatingContextDomain: "menu",
          operatingContextStep: 2,
          menuReorderBridge: {
            hint,
            candidateCount: 0,
            archiveItemCount: 0,
            writeApplied: false,
          },
        },
        meta: {
          menuReorderBridge: {
            attempted: true,
            ok: false,
            reason: "items_not_found",
            hint,
          },
        },
      };
    }

    const candidateLines = candidates.slice(0, 10).map(candidateLine);
    const ingredientLines = ingredientPreview.map(itemIngredientLine);
    const summary = candidates.length ? groupCount(candidates) : "";

    return {
      answer: [
        "Ho preparato il controllo riordino partendo da menu, listini e Archivio piatti.",
        "",
        candidates.length
          ? `Articoli gia' pronti in Riordini: ${candidates.length}${summary ? ` (${summary})` : ""}.`
          : "Non ci sono ancora articoli gia' pronti in Riordini per questo filtro.",
        ...candidateLines,
        candidates.length > candidateLines.length
          ? `- altri ${candidates.length - candidateLines.length} articoli da controllare in Riordini.`
          : "",
        ingredientLines.length
          ? "Ingredienti letti dall'Archivio piatti, utili per completare il controllo:"
          : "",
        ...ingredientLines,
        "",
        "Apro Riordini: li' il ristorante conferma articolo, quantita' e reparto prima di inserirli in una lista. Non ho creato ordini e non ho inviato nulla ai fornitori.",
      ]
        .filter(Boolean)
        .join("\n"),
      action: { type: "navigate", target: "/admin/reorders" },
      flowData: {
        topic: "menu_reorder_bridge",
        operatingContextDomain: "menu",
        operatingContextStep: 3,
        menuReorderBridge: {
          hint,
          candidateCount: candidates.length,
          archiveItemCount: ingredientPreview.length,
          source: "restaurant_reorder_item_candidates",
          archiveSource: "restaurant_menu_items",
          writeApplied: false,
        },
      },
      meta: {
        menuReorderBridge: {
          attempted: true,
          ok: true,
          applied: false,
          candidateCount: candidates.length,
          archiveItemCount: ingredientPreview.length,
          hint,
        },
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "menu_reorder_bridge_failed";
    console.warn("[nora menu reorder bridge] read failed", message);

    return {
      answer:
        "Non riesco a preparare il controllo riordino in modo sicuro adesso. Non ho creato ordini, non ho aggiornato listini e non ho scritto nulla.",
      action: { type: "none" },
      flowData: {
        topic: "menu_reorder_bridge",
        operatingContextDomain: "menu",
        operatingContextStep: 1,
      },
      meta: {
        menuReorderBridge: {
          attempted: true,
          ok: false,
          reason: "read_failed",
        },
      },
    };
  }
}
