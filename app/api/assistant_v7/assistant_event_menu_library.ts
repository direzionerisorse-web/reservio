// app/api/assistant_v7/assistant_event_menu_library.ts
// Lettura controllata della libreria menu eventi del ristorante per Nora.
// Primo livello: elenco, apertura, riepilogo e creazione base menu dalla chat.

import type { AssistantAction } from "./1_core";
import { recordEventMenuOperationalMemory } from "@/lib/restaurant-files/event-menu-operational-memory.server";

type EventMenuLibraryRow = {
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

type EventMenuLibraryMenu = {
  id: string;
  name: string;
  kind: "standard" | "custom";
  target: string;
  adultPrice: number;
  childPrice: number;
  sampleAdults: number;
  sampleChildren: number;
  notes: string;
  items: string[];
  source: string;
  sortOrder: number;
  updatedAt: string | null;
};

type EventMenuLibraryUseIntent = {
  adults: number | null;
  children: number | null;
  total: number | null;
  hasGuestSignal: boolean;
};

type EventMenuLibraryMatch =
  | {
      status: "matched";
      menu: EventMenuLibraryMenu;
      candidates: EventMenuLibraryMenu[];
      topScore: number;
    }
  | {
      status: "ambiguous";
      menu: null;
      candidates: EventMenuLibraryMenu[];
      topScore: number;
    }
  | {
      status: "not_found";
      menu: null;
      candidates: EventMenuLibraryMenu[];
      topScore: number;
    };

type EventMenuLibraryReply = {
  answer: string;
  action: AssistantAction;
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
};

type EventMenuCreateDraft = {
  detected: boolean;
  name: string;
  target: string;
  adultPrice: number;
  childPrice: number;
  sampleAdults: number;
  sampleChildren: number;
  notes: string;
  items: string[];
};

function compactText(value: unknown, max = 500) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 500)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function safeNumber(value: unknown, fallback = 0) {
  const raw = compactText(value).replace(",", ".");
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function safeInteger(value: unknown, fallback = 0) {
  return Math.max(0, Math.round(safeNumber(value, fallback)));
}

function formatEuro(value: number) {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value);
}

function hasAny(text: string, signals: string[]) {
  return signals.some((signal) => {
    const normalizedSignal = normalizeText(signal);
    return normalizedSignal ? text.includes(normalizedSignal) : false;
  });
}

function normalizeItems(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => compactText(item, 220))
      .filter(Boolean)
      .slice(0, 80);
  }

  if (typeof value === "string") {
    return value
      .split(/\r?\n/)
      .map((item) => compactText(item, 220))
      .filter(Boolean)
      .slice(0, 80);
  }

  return [];
}

function normalizeMenu(row: EventMenuLibraryRow): EventMenuLibraryMenu | null {
  const id = compactText(row.id, 120);
  const name = compactText(row.name, 180);

  if (!id || !name) return null;

  return {
    id,
    name,
    kind: row.kind === "standard" ? "standard" : "custom",
    target: compactText(row.target, 220) || "Evento su misura",
    adultPrice: safeNumber(row.adult_price),
    childPrice: safeNumber(row.child_price),
    sampleAdults: safeInteger(row.sample_adults),
    sampleChildren: safeInteger(row.sample_children),
    notes: compactText(row.notes, 1200),
    items: normalizeItems(row.items),
    source: compactText(row.source, 80) || "admin",
    sortOrder: safeInteger(row.sort_order, 100),
    updatedAt: row.updated_at,
  };
}

function readGuestUseIntent(message: string): EventMenuLibraryUseIntent {
  const raw = compactText(message, 1000);
  const text = normalizeText(raw);

  const adultsMatch =
    raw.match(/(\d{1,4})\s*(?:adulti|adulto)\b/i) ||
    raw.match(/\b(?:adulti|adulto)\D{0,12}(\d{1,4})\b/i);

  const childrenMatch =
    raw.match(/(\d{1,4})\s*(?:bambini|bambino|bimbi|bimbo)\b/i) ||
    raw.match(/\b(?:bambini|bambino|bimbi|bimbo)\D{0,12}(\d{1,4})\b/i);

  const explicitTotalMatch =
    raw.match(/(\d{1,4})\s*(?:persone|persona|pax|ospiti|coperti)\b/i) ||
    raw.match(/\b(?:persone|persona|pax|ospiti|coperti)\D{0,12}(\d{1,4})\b/i);

  const adults = adultsMatch ? safeInteger(adultsMatch[1], 0) : null;
  const children = childrenMatch ? safeInteger(childrenMatch[1], 0) : null;

  const totalFromAdultsChildren =
    adults != null || children != null ? (adults || 0) + (children || 0) : null;

  const explicitTotal = explicitTotalMatch
    ? safeInteger(explicitTotalMatch[1], 0)
    : null;

  const total =
    totalFromAdultsChildren != null && totalFromAdultsChildren > 0
      ? totalFromAdultsChildren
      : explicitTotal != null && explicitTotal > 0
        ? explicitTotal
        : null;

  const hasGuestSignal =
    total != null ||
    adults != null ||
    children != null ||
    hasAny(text, ["persone", "persona", "pax", "ospiti", "coperti", "adulti", "bambini"]);

  if (adults != null || children != null) {
    return {
      adults: adults || 0,
      children: children || 0,
      total,
      hasGuestSignal,
    };
  }

  if (explicitTotal != null && explicitTotal > 0) {
    return {
      adults: explicitTotal,
      children: 0,
      total: explicitTotal,
      hasGuestSignal,
    };
  }

  return {
    adults: null,
    children: null,
    total: null,
    hasGuestSignal,
  };
}

function buildMenuBuilderTarget(args: {
  menu: EventMenuLibraryMenu;
  useIntent?: EventMenuLibraryUseIntent | null;
}) {
  const qp = new URLSearchParams();
  const adults =
    args.useIntent?.adults != null
      ? args.useIntent.adults
      : args.menu.sampleAdults;
  const children =
    args.useIntent?.children != null
      ? args.useIntent.children
      : args.menu.sampleChildren;

  qp.set("template", args.menu.id);
  qp.set("mode", "custom");
  qp.set("adultPrice", String(args.menu.adultPrice));
  qp.set("childPrice", String(args.menu.childPrice));
  qp.set("adults", String(Math.max(0, adults)));
  qp.set("children", String(Math.max(0, children)));
  qp.set("menuName", args.menu.name);
  qp.set("menuNotes", args.menu.notes);
  qp.set("items", args.menu.items.join("\n"));

  return `/admin/events/menus/builder?${qp.toString()}`;
}

function buildMenuTargetForMode(args: {
  menu: EventMenuLibraryMenu;
  mode: "open" | "review" | "use" | "created";
  useIntent?: EventMenuLibraryUseIntent | null;
}) {
  if (args.mode === "use") {
    return buildMenuBuilderTarget({
      menu: args.menu,
      useIntent: args.useIntent ?? null,
    });
  }

  return buildMenuPageTarget(args.menu);
}

function detectEventMenuCreateRequest(message: string): EventMenuCreateDraft {
  const raw = compactText(message, 1200);
  const text = normalizeText(raw);

  const wantsCreate =
    hasAny(text, [
      "crea menu",
      "creami menu",
      "creami un menu",
      "crea un menu",
      "salva menu",
      "salva un menu",
      "salvami un menu",
      "nuovo menu",
      "nuova base menu",
      "aggiungi menu",
      "aggiungi un menu",
    ]) &&
    hasAny(text, [
      "menu",
      "menu evento",
      "menu eventi",
      "battesimo",
      "comunione",
      "cresima",
      "compleanno",
      "azienda",
      "aziendale",
      "degustazione",
    ]);

  if (!wantsCreate) {
    return {
      detected: false,
      name: "",
      target: "",
      adultPrice: 0,
      childPrice: 0,
      sampleAdults: 20,
      sampleChildren: 0,
      notes: "",
      items: [],
    };
  }

  const nameMatch =
    raw.match(/(?:chiamato|nome|titolo)\s+["“]?([^"”]+?)["”]?(?:\s+(?:da|con|per|adulto|adulti|bambino|bambini|prezzo)|$)/i) ||
    raw.match(/(?:creami|crea|salva|salvami|aggiungi)\s+(?:un\s+)?menu\s+(.+?)(?:\s+(?:da|con|per|adulto|adulti|bambino|bambini|prezzo)|$)/i);

  let name = compactText(nameMatch?.[1], 180);

  if (!name) {
    if (text.includes("battesimo")) name = "Menu Battesimo";
    else if (text.includes("comunione")) name = "Menu Comunione";
    else if (text.includes("cresima")) name = "Menu Cresima";
    else if (text.includes("compleanno")) name = "Menu Compleanno";
    else if (text.includes("azienda") || text.includes("aziendale")) {
      name = "Menu Aziendale";
    } else if (text.includes("degustazione")) {
      name = "Menu Degustazione";
    }
  }

  name = name
    .replace(/\b(menu|evento|eventi|nuovo|nuova|base)\b\s*$/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  if (name && !/^menu\b/i.test(name)) {
    name = `Menu ${name}`;
  }

  const adultPriceMatch =
    raw.match(/(?:adulto|adulti|prezzo adulto|prezzo adulti)\D{0,12}(\d{1,4}(?:[,.]\d{1,2})?)/i) ||
    raw.match(/(\d{1,4}(?:[,.]\d{1,2})?)\s*(?:euro|€)?\s*(?:adulto|adulti)/i);

  const childPriceMatch =
    raw.match(/(?:bambino|bambini|prezzo bambino|prezzo bambini)\D{0,12}(\d{1,4}(?:[,.]\d{1,2})?)/i) ||
    raw.match(/(\d{1,4}(?:[,.]\d{1,2})?)\s*(?:euro|€)?\s*(?:bambino|bambini)/i);

  const adultPrice = adultPriceMatch ? safeNumber(adultPriceMatch[1]) : 0;
  const childPrice = childPriceMatch ? safeNumber(childPriceMatch[1]) : 0;

  const guestIntent = readGuestUseIntent(raw);
  const sampleAdults = guestIntent.adults ?? 20;
  const sampleChildren = guestIntent.children ?? 0;

  const afterCon = raw.match(/\bcon\s+(.+)$/i)?.[1] || "";
  const items = afterCon
    .split(/,|;|\+|\be\b/gi)
    .map((item) => compactText(item, 180))
    .filter((item) => {
      const normalized = normalizeText(item);
      if (!normalized) return false;
      return !hasAny(normalized, [
        "adulto",
        "adulti",
        "bambino",
        "bambini",
        "euro",
        "prezzo",
      ]);
    })
    .slice(0, 12);

  const target =
    text.includes("battesimo") ||
    text.includes("comunione") ||
    text.includes("cresima")
      ? "Eventi di famiglia"
      : text.includes("compleanno")
        ? "Compleanni / feste private"
        : text.includes("azienda") || text.includes("aziendale")
          ? "Cene aziendali / gruppi business"
          : text.includes("degustazione") || text.includes("premium")
            ? "Eventi speciali / clienti alto valore"
            : "Evento su misura";

  const defaultItems =
    items.length > 0
      ? items
      : [
          "Antipasto da definire",
          "Primo da definire",
          "Secondo da definire",
          "Dessert / torta da definire",
        ];

  const notes =
    adultPrice > 0 || childPrice > 0
      ? "Base menu creata da Nora, pronta da rivedere e completare."
      : "Base menu creata da Nora. Prezzi e dettagli da completare prima dell’invio al cliente.";

  return {
    detected: true,
    name,
    target,
    adultPrice,
    childPrice,
    sampleAdults,
    sampleChildren,
    notes,
    items: defaultItems,
  };
}

async function createEventMenuFromDraft(args: {
  db: any | null;
  restaurantId?: string | null;
  draft: EventMenuCreateDraft;
}): Promise<EventMenuLibraryMenu | null> {
  const restaurantId = compactText(args.restaurantId, 120);
  if (!args.db || !restaurantId || !args.draft.name) return null;

  const payload = {
    restaurant_id: restaurantId,
    name: args.draft.name,
    kind: "custom",
    target: args.draft.target || "Evento su misura",
    adult_price: args.draft.adultPrice,
    child_price: args.draft.childPrice,
    sample_adults: args.draft.sampleAdults,
    sample_children: args.draft.sampleChildren,
    notes: args.draft.notes,
    items: args.draft.items,
    status: "active",
    source: "nora",
    sort_order: 500,
  };

  const { data, error } = await args.db
    .from("restaurant_event_menus")
    .insert(payload)
    .select(
      "id,restaurant_id,name,kind,target,adult_price,child_price,sample_adults,sample_children,notes,items,status,source,sort_order,created_at,updated_at",
    )
    .single();

  if (error) {
    console.warn("[nora event menu library] create failed", error.message);
    return null;
  }

  return normalizeMenu(data as unknown as EventMenuLibraryRow);
}

function detectEventMenuLibraryRequest(message: string) {
  const text = normalizeText(message);
  if (!text) {
    return {
      detected: false,
      mode: "none" as const,
      query: "",
      useIntent: readGuestUseIntent(message),
    };
  }

  const hasMenuScope = hasAny(text, [
    "menu",
    "menu evento",
    "menu eventi",
    "base menu",
    "basi menu",
    "libreria menu",
    "menu salvati",
    "menu del locale",
    "battesimo",
    "comunione",
    "cresima",
    "azienda",
    "aziendale",
    "degustazione",
  ]);

  if (!hasMenuScope) {
    return {
      detected: false,
      mode: "none" as const,
      query: "",
      useIntent: readGuestUseIntent(message),
    };
  }

  const wantsList = hasAny(text, [
    "che menu ho",
    "che menu eventi ho",
    "quali menu ho",
    "quali menu eventi ho",
    "fammi vedere i menu",
    "mostrami i menu",
    "lista menu",
    "elenco menu",
    "menu salvati",
    "menu disponibili",
    "basi menu",
    "libreria menu",
  ]);

  if (wantsList) {
    return {
      detected: true,
      mode: "list" as const,
      query: "",
      useIntent: readGuestUseIntent(message),
    };
  }

  const wantsOpen = hasAny(text, [
    "apri",
    "aprimi",
    "portami",
    "vai al",
    "vai alla",
    "fammi vedere",
    "mostrami",
  ]);

  const wantsReview = hasAny(text, [
    "rivediamo",
    "vediamo",
    "controlliamo",
    "riguardiamo",
    "rivedere",
    "aggiorniamo",
    "modifica",
    "modifichiamo",
    "sistema",
    "sistemiamo",
  ]);

  const wantsUse = hasAny(text, [
    "usa",
    "usiamo",
    "parti da",
    "partiamo da",
    "preventivo con",
    "calcola con",
    "per persone",
    "per persona",
    "per pax",
    "per ospiti",
    "per coperti",
  ]);

  if (!wantsOpen && !wantsReview && !wantsUse) {
    return {
      detected: false,
      mode: "none" as const,
      query: "",
      useIntent: readGuestUseIntent(message),
    };
  }

  const query = text
    .replace(
      /\b(apri|aprimi|portami|vai|al|alla|fammi|vedere|mostrami)\b/g,
      " ",
    )
    .replace(
      /\b(rivediamo|vediamo|controlliamo|riguardiamo|rivedere)\b/g,
      " ",
    )
    .replace(
      /\b(aggiorniamo|modifica|modifichiamo|sistema|sistemiamo)\b/g,
      " ",
    )
    .replace(
      /\b(usa|usiamo|parti|partiamo|da|preventivo|con|calcola|per|persone|persona|pax|ospiti|coperti|adulti|adulto|bambini|bambino|bimbi|bimbo)\b/g,
      " ",
    )
    .replace(/\b\d{1,4}\b/g, " ")
    .replace(
      /\b(menu|evento|eventi|base|basi|libreria|salvati|del|locale)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();

  return {
    detected: true,
    mode: wantsUse
      ? ("use" as const)
      : wantsReview
        ? ("review" as const)
        : ("open" as const),
    query,
    useIntent: readGuestUseIntent(message),
  };
}

async function readEventMenuLibrary(args: {
  db: any | null;
  restaurantId?: string | null;
}): Promise<EventMenuLibraryMenu[]> {
  const restaurantId = compactText(args.restaurantId, 120);
  if (!args.db || !restaurantId) return [];

  const { data, error } = await args.db
    .from("restaurant_event_menus")
    .select(
      "id,restaurant_id,name,kind,target,adult_price,child_price,sample_adults,sample_children,notes,items,status,source,sort_order,created_at,updated_at",
    )
    .eq("restaurant_id", restaurantId)
    .eq("status", "active")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.warn("[nora event menu library] read failed", error.message);
    return [];
  }

  return (Array.isArray(data) ? data : [])
    .map((row) => normalizeMenu(row as unknown as EventMenuLibraryRow))
    .filter(
      (menu: EventMenuLibraryMenu | null): menu is EventMenuLibraryMenu =>
        menu !== null,
    );
}

function scoreMenuMatch(menu: EventMenuLibraryMenu, query: string) {
  const normalizedQuery = normalizeText(query);
  const menuName = normalizeText(menu.name);
  const target = normalizeText(menu.target);
  const notes = normalizeText(menu.notes);
  const haystack = `${menuName} ${target} ${notes}`;

  if (!normalizedQuery) return 0;

  let score = 0;

  if (menuName === normalizedQuery) score += 100;
  if (menuName.includes(normalizedQuery)) score += 60;
  if (haystack.includes(normalizedQuery)) score += 30;

  const queryWords = normalizedQuery
    .split(" ")
    .map((word) => word.trim())
    .filter((word) => word.length >= 3);

  const haystackWords = haystack
    .split(" ")
    .map((word) => word.trim())
    .filter((word) => word.length >= 3);

  for (const word of queryWords) {
    if (menuName.includes(word)) score += 14;
    else if (target.includes(word)) score += 8;
    else if (notes.includes(word)) score += 4;

    const fuzzyHit = haystackWords.some((candidate) => {
      if (candidate === word) return true;
      if (candidate.includes(word) || word.includes(candidate)) return true;

      const min = Math.min(candidate.length, word.length);
      if (min < 5) return false;

      let same = 0;
      for (let i = 0; i < min; i += 1) {
        if (candidate[i] === word[i]) same += 1;
      }

      return same >= min - 1;
    });

    if (fuzzyHit) score += 7;
  }

  return score;
}

function readEventMenuCandidatesFromFlow(
  flowData?: Record<string, unknown> | null,
): EventMenuLibraryMenu[] {
  const raw = flowData?.eventMenuCandidates;

  if (!Array.isArray(raw)) return [];

  return raw
    .map((item): EventMenuLibraryMenu | null => {
      if (!item || typeof item !== "object") return null;

      const row = item as Partial<EventMenuLibraryMenu>;
      const id = compactText(row.id, 120);
      const name = compactText(row.name, 180);

      if (!id || !name) return null;

      const kind: EventMenuLibraryMenu["kind"] =
        row.kind === "standard" ? "standard" : "custom";

      return {
        id,
        name,
        kind,
        target: compactText(row.target, 220) || "Evento su misura",
        adultPrice: safeNumber(row.adultPrice),
        childPrice: safeNumber(row.childPrice),
        sampleAdults: safeInteger(row.sampleAdults),
        sampleChildren: safeInteger(row.sampleChildren),
        notes: compactText(row.notes, 1200),
        items: Array.isArray(row.items)
          ? row.items.map((item) => compactText(item, 220)).filter(Boolean)
          : [],
        source: compactText(row.source, 80) || "admin",
        sortOrder: safeInteger(row.sortOrder, 100),
        updatedAt: row.updatedAt ?? null,
      };
    })
    .filter((menu): menu is EventMenuLibraryMenu => menu !== null)
    .slice(0, 12);
}

function menuToFlowCandidate(menu: EventMenuLibraryMenu) {
  return {
    id: menu.id,
    name: menu.name,
    kind: menu.kind,
    target: menu.target,
    adultPrice: menu.adultPrice,
    childPrice: menu.childPrice,
    sampleAdults: menu.sampleAdults,
    sampleChildren: menu.sampleChildren,
    notes: menu.notes,
    items: menu.items,
    source: menu.source,
    sortOrder: menu.sortOrder,
    updatedAt: menu.updatedAt,
  };
}

function menuToMeta(
  menu: EventMenuLibraryMenu,
  useIntent?: EventMenuLibraryUseIntent | null,
) {
  const adults =
    useIntent?.adults != null ? useIntent.adults : menu.sampleAdults;
  const children =
    useIntent?.children != null ? useIntent.children : menu.sampleChildren;
  const total =
    useIntent?.total != null ? useIntent.total : adults + children;

  return {
    id: menu.id,
    name: menu.name,
    kind: menu.kind,
    target: menu.target,
    adultPrice: menu.adultPrice,
    childPrice: menu.childPrice,
    sampleAdults: menu.sampleAdults,
    sampleChildren: menu.sampleChildren,
    notes: menu.notes,
    items: menu.items,
    source: menu.source,
    sortOrder: menu.sortOrder,
    updatedAt: menu.updatedAt,
    useAdults: adults,
    useChildren: children,
    useTotal: total,
    useHasGuestSignal: useIntent?.hasGuestSignal === true,
    builderTarget: buildMenuBuilderTarget({
      menu,
      useIntent: useIntent ?? null,
    }),
  };
}

function intentToFlow(intent?: EventMenuLibraryUseIntent | null) {
  if (!intent) return null;
  return {
    adults: intent.adults,
    children: intent.children,
    total: intent.total,
    hasGuestSignal: intent.hasGuestSignal,
  };
}

function readUseIntentFromFlow(
  flowData?: Record<string, unknown> | null,
): EventMenuLibraryUseIntent | null {
  const raw = flowData?.selectedMenuUseIntent;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

  const record = raw as Record<string, unknown>;
  const adults =
    record.adults == null ? null : safeInteger(record.adults, 0);
  const children =
    record.children == null ? null : safeInteger(record.children, 0);
  const total =
    record.total == null ? null : safeInteger(record.total, 0);

  return {
    adults,
    children,
    total,
    hasGuestSignal: record.hasGuestSignal === true,
  };
}

function buildEventMenuQuoteDraft(args: {
  menu: EventMenuLibraryMenu;
  useIntent: EventMenuLibraryUseIntent;
  builderTarget: string;
}) {
  const adults = args.useIntent.adults ?? args.menu.sampleAdults;
  const children = args.useIntent.children ?? args.menu.sampleChildren;
  const total = args.useIntent.total ?? adults + children;

  return {
    source: "restaurant_event_menus",
    mode: "event_menu_quote_draft",
    menuId: args.menu.id,
    menuName: args.menu.name,
    target: args.menu.target,
    builderTarget: args.builderTarget,
    adults,
    children,
    total,
    adultPrice: args.menu.adultPrice,
    childPrice: args.menu.childPrice,
    itemCount: args.menu.items.length,
    writeApplied: false,
    externalSendApplied: false,
    saveRequiresConfirmation: true,
    requiresConfirmation: [
      "prezzo finale",
      "disponibilita data",
      "allergeni/menu cliente",
      "invio al cliente",
      "salvataggio preventivo definitivo",
    ],
    safeguards: [
      "bozza builder preparata da menu eventi salvato",
      "nessun preventivo ufficiale creato",
      "nessun messaggio cliente inviato",
      "prezzi e allergeni da confermare",
    ],
  };
}

function detectNumericMenuChoice(message: string): number | null {
  const raw = compactText(message, 20);
  if (!/^\d{1,2}$/.test(raw)) return null;

  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 ? n : null;
}

function findMenuMatch(args: {
  menus: EventMenuLibraryMenu[];
  query: string;
}): EventMenuLibraryMatch {
  const scored = args.menus
    .map((menu) => ({
      menu,
      score: scoreMenuMatch(menu, args.query),
    }))
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  if (!best || best.score < 7) {
    return {
      status: "not_found",
      menu: null,
      candidates: scored.slice(0, 8).map((item) => item.menu),
      topScore: best?.score ?? 0,
    };
  }

  const tied = scored
    .filter((item) => item.score === best.score)
    .map((item) => item.menu);

  if (tied.length > 1) {
    return {
      status: "ambiguous",
      menu: null,
      candidates: tied.slice(0, 8),
      topScore: best.score,
    };
  }

  return {
    status: "matched",
    menu: best.menu,
    candidates: scored.slice(0, 8).map((item) => item.menu),
    topScore: best.score,
  };
}

function buildMenuPageTarget(menu?: EventMenuLibraryMenu | null) {
  const qp = new URLSearchParams();
  if (menu?.id) qp.set("menuId", menu.id);
  return `/admin/events/menus${qp.toString() ? `?${qp.toString()}` : ""}`;
}

function buildMenuShortCard(menu: EventMenuLibraryMenu) {
  const lines = [
    `Ho trovato **${menu.name}**.`,
    "",
    `**Adatto per:** ${menu.target}`,
    `**Prezzo adulto:** ${formatEuro(menu.adultPrice)}`,
    `**Prezzo bambino:** ${
      menu.childPrice > 0 ? formatEuro(menu.childPrice) : "non previsto"
    }`,
    "",
    "**Portate principali:**",
    ...menu.items.slice(0, 6).map((item) => `- ${item}`),
  ];

  if (menu.notes) {
    lines.push("", `**Nota:** ${menu.notes}`);
  }

  return lines.join("\n");
}

function buildMenuUseAnswer(args: {
  menu: EventMenuLibraryMenu;
  useIntent: EventMenuLibraryUseIntent;
}) {
  const adults = args.useIntent.adults ?? args.menu.sampleAdults;
  const children = args.useIntent.children ?? args.menu.sampleChildren;
  const total = args.useIntent.total ?? adults + children;

  const guestLine = args.useIntent.hasGuestSignal
    ? [
        `Lo preparo per **${total} persone**.`,
        "",
        children > 0
          ? `Ho impostato **${adults} adulti** e **${children} bambini**.`
          : `Non mi hai diviso adulti e bambini, quindi parto da **${adults} adulti** e **0 bambini**: puoi correggere subito nel preventivo.`,
      ]
    : [
        "Lo preparo nel builder preventivo con i valori di esempio del menu.",
        "",
        "Puoi correggere adulti, bambini e prezzi appena si apre la scheda.",
      ];

  return [
    buildMenuShortCard(args.menu),
    "",
    ...guestLine,
    "",
    "Lo apro come bozza nel builder Eventi: non creo un preventivo ufficiale, non invio nulla al cliente e non considero definitivi prezzo, disponibilita o allergeni finche non li confermi.",
  ].join("\n");
}

function buildMenuCreatedAnswer(menu: EventMenuLibraryMenu) {
  return [
    `Ho creato **${menu.name}** nella libreria menu eventi.`,
    "",
    "Te lo metto in scheda qui sotto: da lì puoi aprirlo, rivederlo o usarlo per un preventivo.",
  ].join("\n");
}

function buildMenuListAnswer(menus: EventMenuLibraryMenu[]) {
  if (!menus.length) {
    return [
      "Non trovo ancora menu eventi salvati nella libreria del locale.",
      "",
      "Puoi crearne uno dalla pagina Menu per eventi, oppure chiedermi di creare una nuova base dalla chat.",
    ].join("\n");
  }

  return [
    `Ho trovato ${menus.length} menu nella libreria eventi del locale:`,
    "",
    ...menus.slice(0, 12).map((menu, index) => {
      const label = menu.kind === "standard" ? "pronto" : "su misura";
      return `${index + 1}. **${menu.name}** · ${label} · adulto ${formatEuro(
        menu.adultPrice,
      )}${menu.childPrice > 0 ? ` · bambino ${formatEuro(menu.childPrice)}` : ""}`;
    }),
    "",
    "Puoi aprirli dai pulsanti qui sotto, oppure scrivermi quale vuoi rivedere o usare per un preventivo.",
  ].join("\n");
}

function buildNoMatchAnswer(args: {
  query: string;
  menus: EventMenuLibraryMenu[];
}) {
  const available = args.menus.slice(0, 8);

  if (!available.length) {
    return buildMenuListAnswer(args.menus);
  }

  return [
    args.query
      ? `Non ho trovato un menu con quel nome: **${args.query}**.`
      : "Non ho capito quale menu vuoi aprire.",
    "",
    "Questi sono quelli disponibili:",
    "",
    ...available.map((menu, index) => `${index + 1}. **${menu.name}**`),
    "",
    "Puoi scrivermi il nome del menu oppure scegliere il numero.",
  ].join("\n");
}

function buildAmbiguousMenuAnswer(args: {
  query: string;
  candidates: EventMenuLibraryMenu[];
}) {
  return [
    args.query
      ? `Ho trovato piu menu compatibili con **${args.query}**.`
      : "Ho trovato piu menu compatibili.",
    "Per non preparare il preventivo sulla base sbagliata, scegli quale usare.",
    "",
    ...args.candidates.slice(0, 8).map((menu, index) => {
      const price = menu.adultPrice > 0 ? ` · adulto ${formatEuro(menu.adultPrice)}` : "";
      return `${index + 1}. **${menu.name}** · ${menu.target}${price}`;
    }),
    "",
    "Rispondimi con il numero del menu giusto.",
  ].join("\n");
}

export async function handleEventMenuLibraryReply(args: {
  message: string;
  activeFlowData?: Record<string, unknown> | null;
  db: any | null;
  restaurantId?: string | null;
}): Promise<EventMenuLibraryReply | null> {
  const numericChoice = detectNumericMenuChoice(args.message);
  const previousCandidates = readEventMenuCandidatesFromFlow(args.activeFlowData);
  const isPreviousEventMenuFlow =
    String(args.activeFlowData?.topic || "") === "event_menu_library";

  const createDraft = detectEventMenuCreateRequest(args.message);
  const detected = detectEventMenuLibraryRequest(args.message);

  if (
    !createDraft.detected &&
    !detected.detected &&
    !(isPreviousEventMenuFlow && numericChoice != null)
  ) {
    return null;
  }

  const restaurantId = compactText(args.restaurantId, 120);

  if (!restaurantId) {
    return {
      answer:
        "Per lavorare sui menu eventi devo prima sapere su quale ristorante stiamo lavorando.",
      action: { type: "none" },
      flowData: {
        topic: "event_menu_library",
        eventMenuLibraryStep: 1,
      },
      meta: {
        eventMenuLibrary: {
          detected: true,
          status: "missing_restaurant",
        },
      },
    };
  }

  if (createDraft.detected) {
    if (!createDraft.name) {
      return {
        answer:
          "Va bene, lo creo. Mi serve solo il nome del menu, così non lo salvo in modo generico.",
        action: { type: "none" },
        flowData: {
          topic: "event_menu_library",
          eventMenuLibraryStep: 1,
          pendingCreateMenu: createDraft,
        },
        meta: {
          eventMenuLibrary: {
            detected: true,
            status: "create_missing_name",
          },
        },
      };
    }

    const createdMenu = await createEventMenuFromDraft({
      db: args.db,
      restaurantId,
      draft: createDraft,
    });

    if (!createdMenu) {
      return {
        answer:
          "Ho capito il menu, ma non riesco a salvarlo in modo sicuro adesso. Meglio non dirti che è stato creato se non posso verificarlo.",
        action: { type: "none" },
        flowData: {
          topic: "event_menu_library",
          eventMenuLibraryStep: 1,
          pendingCreateMenu: createDraft,
        },
        meta: {
          eventMenuLibrary: {
            detected: true,
            status: "create_failed",
            requestedMenuName: createDraft.name,
          },
        },
      };
    }

    return {
      answer: buildMenuCreatedAnswer(createdMenu),
      action: {
        type: "navigate",
        target: buildMenuPageTarget(createdMenu),
      },
      flowData: {
        topic: "event_menu_library",
        eventMenuLibraryStep: 2,
        selectedMenuId: createdMenu.id,
        selectedMenuName: createdMenu.name,
        selectedMenuMode: "created",
        eventMenuCandidates: [createdMenu].map(menuToFlowCandidate),
      },
      meta: {
        eventMenuLibrary: {
          detected: true,
          status: "created",
          mode: "created",
          menu: menuToMeta(createdMenu),
          menus: [createdMenu].map((menu) => menuToMeta(menu)),
        },
      },
    };
  }

  if (isPreviousEventMenuFlow && numericChoice != null) {
    const chosen = previousCandidates[numericChoice - 1];

    if (!chosen) {
      return {
        answer:
          "Non trovo quel numero nell’elenco. Scegli uno dei menu mostrati oppure scrivimi il nome.",
        action: { type: "none" },
        flowData: {
          ...(args.activeFlowData || {}),
          topic: "event_menu_library",
          eventMenuLibraryStep: 1,
        },
        meta: {
          eventMenuLibrary: {
            detected: true,
            status: "invalid_choice",
            choice: numericChoice,
            menus: previousCandidates.map((menu) => menuToMeta(menu)),
          },
        },
      };
    }

    const previousMode = compactText(args.activeFlowData?.selectedMenuMode, 40);
    const mode: "open" | "review" | "use" =
      previousMode === "use" || previousMode === "review"
        ? previousMode
        : "open";
    const useIntent =
      mode === "use"
        ? readUseIntentFromFlow(args.activeFlowData) ??
          readGuestUseIntent(args.message)
        : readGuestUseIntent(args.message);
    const target = buildMenuTargetForMode({
      menu: chosen,
      mode,
      useIntent,
    });
    const eventMenuQuoteDraft =
      mode === "use"
        ? buildEventMenuQuoteDraft({
            menu: chosen,
            useIntent,
            builderTarget: target,
          })
        : null;
    const quoteMemory =
      mode === "use"
        ? await recordEventMenuOperationalMemory({
            db: args.db,
            restaurantId,
            kind: "event_menu_used_for_quote",
            title: `Menu usato per bozza preventivo: ${chosen.name}`,
            summary: `${chosen.name} aperto nel builder Eventi come bozza preventivo.`,
            details:
              "Prezzo finale, disponibilita, allergeni, menu cliente e invio restano da confermare.",
            entityType: "restaurant_event_menu",
            entityId: chosen.id,
            entityLabel: chosen.name,
            source: "nora_event_menu_library",
            dedupParts: [chosen.id, target, useIntent.total],
            evidence: {
              builderTarget: target,
              adults: useIntent.adults,
              children: useIntent.children,
              total: useIntent.total,
              hasGuestSignal: useIntent.hasGuestSignal,
            },
            importance: 3,
            confidence: 0.74,
          })
        : null;

    return {
      answer:
        mode === "use"
          ? buildMenuUseAnswer({ menu: chosen, useIntent })
          : [
              buildMenuShortCard(chosen),
              "",
              "Lo apro subito. Da qui possiamo rivederlo o usarlo per un preventivo.",
            ].join("\n"),
      action: {
        type: "navigate",
        target,
      },
      flowData: {
        topic: "event_menu_library",
        eventMenuLibraryStep: 2,
        selectedMenuId: chosen.id,
        selectedMenuName: chosen.name,
        selectedMenuMode: mode,
        selectedMenuUseIntent: intentToFlow(useIntent),
        builderTarget: mode === "use" ? target : undefined,
        eventMenuQuoteDraft,
        eventMenuCandidates: previousCandidates.map(menuToFlowCandidate),
      },
      meta: {
        eventMenuLibrary: {
          detected: true,
          status: "matched_by_choice",
          choice: numericChoice,
          mode,
          menu: menuToMeta(chosen, mode === "use" ? useIntent : null),
          eventMenuQuoteDraft,
          operationalMemory: quoteMemory,
          menus: previousCandidates.map((menu) => menuToMeta(menu)),
        },
      },
    };
  }

  const menus = await readEventMenuLibrary({
    db: args.db,
    restaurantId,
  });

  if (detected.mode === "list") {
    return {
      answer: buildMenuListAnswer(menus),
      action: { type: "navigate", target: buildMenuPageTarget() },
      flowData: {
        topic: "event_menu_library",
        eventMenuLibraryStep: 1,
        availableMenuCount: menus.length,
        eventMenuCandidates: menus.slice(0, 12).map(menuToFlowCandidate),
      },
      meta: {
        eventMenuLibrary: {
          detected: true,
          status: "list",
          menuCount: menus.length,
          menus: menus.slice(0, 12).map((menu) => menuToMeta(menu)),
        },
      },
    };
  }

  const match = findMenuMatch({
    menus,
    query: detected.query,
  });

  if (match.status === "ambiguous") {
    return {
      answer: buildAmbiguousMenuAnswer({
        query: detected.query,
        candidates: match.candidates,
      }),
      action: { type: "none" },
      flowData: {
        topic: "event_menu_library",
        eventMenuLibraryStep: 1,
        requestedMenuName: detected.query,
        availableMenuCount: menus.length,
        selectedMenuMode: detected.mode,
        selectedMenuUseIntent: intentToFlow(detected.useIntent),
        eventMenuCandidates: match.candidates.map(menuToFlowCandidate),
      },
      meta: {
        eventMenuLibrary: {
          detected: true,
          status: "ambiguous",
          requestedMenuName: detected.query,
          mode: detected.mode,
          topScore: match.topScore,
          menuCount: menus.length,
          menus: match.candidates.map((menu) => menuToMeta(menu)),
        },
      },
    };
  }

  if (match.status === "not_found") {
    return {
      answer: buildNoMatchAnswer({
        query: detected.query,
        menus,
      }),
      action: { type: "navigate", target: buildMenuPageTarget() },
      flowData: {
        topic: "event_menu_library",
        eventMenuLibraryStep: 1,
        requestedMenuName: detected.query,
        availableMenuCount: menus.length,
        selectedMenuMode: detected.mode,
        selectedMenuUseIntent: intentToFlow(detected.useIntent),
        eventMenuCandidates: menus.slice(0, 12).map(menuToFlowCandidate),
      },
      meta: {
        eventMenuLibrary: {
          detected: true,
          status: "not_found",
          requestedMenuName: detected.query,
          menuCount: menus.length,
          topScore: match.topScore,
          menus: menus.slice(0, 12).map((menu) => menuToMeta(menu)),
        },
      },
    };
  }

  const bestMenu = match.menu;

  const selectedMode: "open" | "review" | "use" =
    detected.mode === "use" || detected.mode === "review"
      ? detected.mode
      : "open";

  const target = buildMenuTargetForMode({
    menu: bestMenu,
    mode: selectedMode,
    useIntent: detected.useIntent,
  });
  const eventMenuQuoteDraft =
    selectedMode === "use"
      ? buildEventMenuQuoteDraft({
          menu: bestMenu,
          useIntent: detected.useIntent,
          builderTarget: target,
        })
      : null;
  const quoteMemory =
    selectedMode === "use"
      ? await recordEventMenuOperationalMemory({
          db: args.db,
          restaurantId,
          kind: "event_menu_used_for_quote",
          title: `Menu usato per bozza preventivo: ${bestMenu.name}`,
          summary: `${bestMenu.name} aperto nel builder Eventi come bozza preventivo.`,
          details:
            "Prezzo finale, disponibilita, allergeni, menu cliente e invio restano da confermare.",
          entityType: "restaurant_event_menu",
          entityId: bestMenu.id,
          entityLabel: bestMenu.name,
          source: "nora_event_menu_library",
          dedupParts: [bestMenu.id, target, detected.useIntent.total],
          evidence: {
            builderTarget: target,
            adults: detected.useIntent.adults,
            children: detected.useIntent.children,
            total: detected.useIntent.total,
            hasGuestSignal: detected.useIntent.hasGuestSignal,
          },
          importance: 3,
          confidence: 0.74,
        })
      : null;

  const nextActionLabel =
    detected.mode === "use"
      ? "Lo apro nel preventivo."
      : detected.mode === "review"
        ? "Lo apro: lo rivediamo e lo aggiorniamo da lì."
        : "Lo apro subito.";

  return {
    answer:
      selectedMode === "use"
        ? buildMenuUseAnswer({
            menu: bestMenu,
            useIntent: detected.useIntent,
          })
        : [buildMenuShortCard(bestMenu), "", nextActionLabel].join("\n"),
    action: {
      type: "navigate",
      target,
    },
    flowData: {
      topic: "event_menu_library",
      eventMenuLibraryStep: 2,
      selectedMenuId: bestMenu.id,
      selectedMenuName: bestMenu.name,
      selectedMenuMode: selectedMode,
      selectedMenuUseIntent: intentToFlow(detected.useIntent),
      builderTarget: selectedMode === "use" ? target : undefined,
      eventMenuQuoteDraft,
      eventMenuCandidates: menus.slice(0, 12).map(menuToFlowCandidate),
    },
    meta: {
      eventMenuLibrary: {
        detected: true,
        status: "matched",
        mode: selectedMode,
        menu: menuToMeta(
          bestMenu,
          selectedMode === "use" ? detected.useIntent : null,
        ),
        eventMenuQuoteDraft,
        operationalMemory: quoteMemory,
        menus: menus.slice(0, 12).map((menu) => menuToMeta(menu)),
      },
    },
  };
}
