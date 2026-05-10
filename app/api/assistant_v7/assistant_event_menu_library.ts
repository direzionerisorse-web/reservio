// app/api/assistant_v7/assistant_event_menu_library.ts
// Lettura controllata della libreria menu eventi del ristorante per Nora.
// Primo livello: elenco, apertura e riepilogo. Le modifiche automatiche arrivano dopo.

import type { AssistantAction } from "./1_core";

type EventMenuLibraryRow = {
  id: string;
  restaurant_id: string;
  name: string | null;
  kind: string | null;
  target: string | null;
  adult_price: number | string | null;
  child_price: number | string | null;
  sample_adults: number | null;
  sample_children: number | null;
  notes: string | null;
  items: unknown;
  status: string | null;
  source: string | null;
  sort_order: number | null;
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

type EventMenuLibraryReply = {
  answer: string;
  action: AssistantAction;
  flowData: Record<string, unknown>;
  meta: Record<string, unknown>;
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

function detectEventMenuLibraryRequest(message: string) {
  const text = normalizeText(message);
  if (!text) {
    return {
      detected: false,
      mode: "none" as const,
      query: "",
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
    };
  }

  const wantsList = hasAny(text, [
    "che menu ho",
    "quali menu ho",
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
  ]);

  if (!wantsOpen && !wantsReview && !wantsUse) {
    return {
      detected: false,
      mode: "none" as const,
      query: "",
    };
  }

  const query = text
    .replace(/\b(apri|aprimi|portami|vai|al|alla|fammi|vedere|mostrami)\b/g, " ")
    .replace(/\b(rivediamo|vediamo|controlliamo|riguardiamo|rivedere)\b/g, " ")
    .replace(/\b(aggiorniamo|modifica|modifichiamo|sistema|sistemiamo)\b/g, " ")
    .replace(/\b(usa|usiamo|parti|partiamo|da|preventivo|con|calcola)\b/g, " ")
    .replace(/\b(menu|evento|eventi|base|basi|libreria|salvati|del|locale)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    detected: true,
    mode: wantsUse ? ("use" as const) : wantsReview ? ("review" as const) : ("open" as const),
    query,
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

  for (const word of queryWords) {
    if (menuName.includes(word)) score += 14;
    else if (target.includes(word)) score += 8;
    else if (notes.includes(word)) score += 4;
  }

  return score;
}

function findBestMenu(args: {
  menus: EventMenuLibraryMenu[];
  query: string;
}): EventMenuLibraryMenu | null {
  const scored = args.menus
    .map((menu) => ({
      menu,
      score: scoreMenuMatch(menu, args.query),
    }))
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  if (!best || best.score < 10) return null;

  return best.menu;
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

function buildMenuListAnswer(menus: EventMenuLibraryMenu[]) {
  if (!menus.length) {
    return [
      "Non trovo ancora menu eventi salvati nella libreria del locale.",
      "",
      "Puoi crearne uno dalla pagina Menu per eventi, poi io potrò leggerlo e aiutarti a usarlo per preventivi, eventi e proposte cliente.",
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
    "Dimmi quale vuoi aprire, rivedere o usare per un preventivo.",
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
    "Scrivimi il nome del menu e lo apriamo.",
  ].join("\n");
}

export async function handleEventMenuLibraryReply(args: {
  message: string;
  db: any | null;
  restaurantId?: string | null;
}): Promise<EventMenuLibraryReply | null> {
  const detected = detectEventMenuLibraryRequest(args.message);
  if (!detected.detected) return null;

  const restaurantId = compactText(args.restaurantId, 120);
  if (!restaurantId) {
    return {
      answer:
        "Per leggere i menu eventi devo prima sapere su quale ristorante stiamo lavorando.",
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
      },
      meta: {
        eventMenuLibrary: {
          detected: true,
          status: "list",
          menuCount: menus.length,
          menus: menus.slice(0, 12).map((menu) => ({
            id: menu.id,
            name: menu.name,
            target: menu.target,
          })),
        },
      },
    };
  }

  const bestMenu = findBestMenu({
    menus,
    query: detected.query,
  });

  if (!bestMenu) {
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
      },
      meta: {
        eventMenuLibrary: {
          detected: true,
          status: "not_found",
          requestedMenuName: detected.query,
          menuCount: menus.length,
          menus: menus.slice(0, 12).map((menu) => ({
            id: menu.id,
            name: menu.name,
            target: menu.target,
          })),
        },
      },
    };
  }

  const nextActionLabel =
    detected.mode === "use"
      ? "Lo apro: da lì possiamo usarlo per il preventivo."
      : detected.mode === "review"
        ? "Lo apro: lo rivediamo e lo aggiorniamo da lì."
        : "Lo apro subito.";

  return {
    answer: [buildMenuShortCard(bestMenu), "", nextActionLabel].join("\n"),
    action: {
      type: "navigate",
      target: buildMenuPageTarget(bestMenu),
    },
    flowData: {
      topic: "event_menu_library",
      eventMenuLibraryStep: 2,
      selectedMenuId: bestMenu.id,
      selectedMenuName: bestMenu.name,
      selectedMenuMode: detected.mode,
    },
    meta: {
      eventMenuLibrary: {
        detected: true,
        status: "matched",
        mode: detected.mode,
        menu: {
          id: bestMenu.id,
          name: bestMenu.name,
          target: bestMenu.target,
          adultPrice: bestMenu.adultPrice,
          childPrice: bestMenu.childPrice,
          items: bestMenu.items,
        },
      },
    },
  };
}