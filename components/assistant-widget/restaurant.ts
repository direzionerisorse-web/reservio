export type RestaurantMetaRow = {
  name: string;
  slug: string;
};

export type RestaurantStoreSnapshot = {
  id: string | null;
  name: string | null;
  slug: string | null;
};

const RESTAURANT_NAME_STORAGE_KEYS = [
  "active-restaurant-name",
  "restaurant_name",
  "restaurantName",
  "activeRestaurantName",
  "selectedRestaurantName",
  "wepax_restaurant_name",
  "wepax:restaurantName",
  "restaurantDisplayName",
  "activeRestaurantLabel",
  "selectedRestaurantLabel",
] as const;

const RESTAURANT_SLUG_STORAGE_KEYS = [
  "active-restaurant-slug",
  "restaurant_slug",
  "restaurantSlug",
  "activeRestaurantSlug",
  "selectedRestaurantSlug",
  "wepax_restaurant_slug",
  "wepax:restaurantSlug",
] as const;

const RESTAURANT_ID_STORAGE_KEYS = [
  "wepax_restaurant_id",
  "restaurantId",
  "tenantId",
  "restaurant_id",
  "active-restaurant-id",
] as const;

function normalizeRestaurantText(input: string) {
  return String(input || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function safeStr(x: unknown, fallback = "") {
  const s = String(x ?? "").trim();
  return s || fallback;
}

function getNestedValue(obj: unknown, path: string[]) {
  let cur: any = obj;
  for (const key of path) {
    if (!cur || typeof cur !== "object") return "";
    cur = cur[key];
  }
  return safeStr(cur, "");
}

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[2]) : null;
}

function setCookie(name: string, value: string, days = 30) {
  if (typeof document === "undefined") return;
  const v = encodeURIComponent(value);
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${name}=${v}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
}

function getLocalStorageValue(...keys: string[]) {
  if (typeof window === "undefined") return "";
  try {
    for (const key of keys) {
      const value = String(localStorage.getItem(key) || "").trim();
      if (value) return value;
    }
  } catch {
    //
  }
  return "";
}

function getSessionStorageValue(...keys: string[]) {
  if (typeof window === "undefined") return "";
  try {
    for (const key of keys) {
      const value = String(sessionStorage.getItem(key) || "").trim();
      if (value) return value;
    }
  } catch {
    //
  }
  return "";
}

function getStructuredStorageRestaurantValue(
  kind: "name" | "slug" | "id",
  keys: string[],
) {
  if (typeof window === "undefined") return "";

  const nestedCandidates =
    kind === "name"
      ? [
          ["name"],
          ["restaurantName"],
          ["selectedRestaurantName"],
          ["restaurantDisplayName"],
          ["display_name"],
          ["displayName"],
          ["label"],
          ["title"],
          ["restaurant", "name"],
          ["restaurant", "restaurantName"],
          ["restaurant", "display_name"],
          ["restaurant", "displayName"],
          ["selectedRestaurant", "name"],
          ["selectedRestaurant", "restaurantName"],
          ["selectedRestaurant", "display_name"],
          ["selectedRestaurant", "displayName"],
          ["currentRestaurant", "name"],
          ["currentRestaurant", "restaurantName"],
          ["currentRestaurant", "display_name"],
          ["currentRestaurant", "displayName"],
          ["tenant", "restaurant_name"],
          ["tenant", "restaurantName"],
          ["tenant", "display_name"],
          ["tenant", "displayName"],
        ]
      : kind === "slug"
        ? [
            ["slug"],
            ["restaurantSlug"],
            ["selectedRestaurantSlug"],
            ["code"],
            ["handle"],
            ["restaurant", "slug"],
            ["restaurant", "restaurantSlug"],
            ["selectedRestaurant", "slug"],
            ["selectedRestaurant", "restaurantSlug"],
            ["currentRestaurant", "slug"],
            ["currentRestaurant", "restaurantSlug"],
            ["tenant", "restaurant_slug"],
            ["tenant", "restaurantSlug"],
          ]
        : [
            ["id"],
            ["restaurantId"],
            ["selectedRestaurantId"],
            ["tenantId"],
            ["restaurant", "id"],
            ["selectedRestaurant", "id"],
            ["currentRestaurant", "id"],
            ["tenant", "id"],
          ];

  const sources = [localStorage, sessionStorage];

  for (const source of sources) {
    try {
      for (const key of keys) {
        const raw = String(source.getItem(key) || "").trim();
        if (!raw) continue;

        try {
          const parsed = JSON.parse(raw);
          if (typeof parsed === "string") {
            const value = safeStr(parsed, "");
            if (value) return value;
          }

          if (parsed && typeof parsed === "object") {
            for (const candidatePath of nestedCandidates) {
              const value = getNestedValue(parsed, candidatePath);
              if (value) return value;
            }
          }
        } catch {
          //
        }
      }
    } catch {
      //
    }
  }

  return "";
}

function prettifyRestaurantLabel(input: string) {
  return String(input || "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function isGenericRestaurantLabel(input: string) {
  const normalized = normalizeRestaurantText(input);
  if (!normalized) return true;

  const genericLabels = [
    "wepax",
    "we pax",
    "wepax restaurant",
    "we pax restaurant",
    "reservio",
    "restaurant",
    "ristorante",
    "restaurant app",
    "ristorante app",
    "app ristorante",
    "nome ristorante",
    "restaurant name",
    "tenant",
    "default",
    "demo",
    "test",
    "my restaurant",
    "your restaurant",
    "wepax reservio",
    "assistant wepax",
    "nora",
    "config",
    "config operativo",
    "configurazione",
    "staff",
    "settings",
    "dashboard",
    "home",
    "modulo attivo",
    "pagina attiva",
    "locale selezionato",
    "ristorante selezionato",
    "seleziona un ristorante",
    "centro di controllo",
    "controllo",
    "manuale",
    "direttore",
    "eventi",
    "prenotazioni",
    "nuova prenotazione",
    "gestione tavoli",
    "calendario",
    "analisi",
    "check in",
    "checkin",
    "locale pronto",
  ];

  if (genericLabels.includes(normalized)) return true;
  if (normalized.startsWith("wepax ")) return true;
  if (normalized.startsWith("reservio ")) return true;
  if (normalized.startsWith("locale ")) return true;
  if (normalized.startsWith("modulo ")) return true;
  if (normalized.startsWith("pagina ")) return true;
  if (normalized.includes("restaurant") && normalized.split(" ").length <= 3) {
    return true;
  }

  return false;
}

function sanitizeRestaurantNameCandidate(input: string) {
  const raw = safeStr(input, "");
  if (!raw) return "";

  const cleaned = raw
    .replace(/^["']+|["']+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "";

  const lower = cleaned.toLowerCase();
  const blocked = new Set([
    "null",
    "undefined",
    "nan",
    "restaurant",
    "ristorante",
    "default",
    "demo",
    "test",
    "config",
    "staff",
    "settings",
    "dashboard",
    "locale selezionato",
    "seleziona un ristorante",
    "centro di controllo",
    "locale pronto",
  ]);

  if (blocked.has(lower)) return "";
  if (cleaned.length < 2) return "";
  if (isGenericRestaurantLabel(cleaned)) return "";

  return prettifyRestaurantLabel(cleaned);
}

function sanitizeRestaurantSlugCandidate(input: string) {
  const raw = safeStr(input, "");
  if (!raw) return "";

  const cleaned = raw
    .replace(/^["']+|["']+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\/+|\/+$/g, "");

  if (!cleaned) return "";

  const lower = cleaned.toLowerCase();
  const blocked = new Set([
    "null",
    "undefined",
    "nan",
    "restaurant",
    "ristorante",
    "default",
    "demo",
    "test",
    "wepax",
    "reservio",
    "admin",
    "config",
    "staff",
    "settings",
    "dashboard",
    "cockpit-live",
    "service",
    "start",
    "end",
    "events",
    "docs",
    "tables",
    "calendar",
    "analytics",
    "director",
  ]);

  if (blocked.has(lower)) return "";
  if (cleaned.length < 2) return "";

  return prettifyRestaurantLabel(cleaned);
}

function uniqueNonEmpty(values: Array<string | null | undefined>) {
  return Array.from(
    new Set(
      values
        .map((v) => safeStr(v, ""))
        .filter(Boolean),
    ),
  );
}

function pickBestRestaurantCandidate(
  values: Array<string | null | undefined>,
  options?: {
    allowGeneric?: boolean;
  },
) {
  const allowGeneric = Boolean(options?.allowGeneric);

  const candidates = uniqueNonEmpty(values)
    .map((candidate) => {
      const cleaned = candidate
        .replace(/^["']+|["']+$/g, "")
        .replace(/\s+/g, " ")
        .trim();

      if (!cleaned) return null;

      const generic = isGenericRestaurantLabel(cleaned);
      if (generic && !allowGeneric) return null;

      const pretty = prettifyRestaurantLabel(cleaned);
      const words = pretty.split(/\s+/).filter(Boolean);

      let score = 0;
      if (!generic) score += 120;
      if (words.length === 1) score += 24;
      if (words.length >= 2 && words.length <= 3) score += 14;
      if (
        !/\b(wepax|reservio|restaurant|ristorante|app|tenant|demo|test|config|staff|settings|dashboard|manuale|eventi|direttore|controllo)\b/i.test(
          pretty,
        )
      ) {
        score += 24;
      }
      if (/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9'’ -]{1,40}$/.test(pretty)) score += 14;
      if (pretty.length >= 4 && pretty.length <= 22) score += 12;
      if (/^[a-z0-9-]+$/i.test(cleaned) && cleaned.includes("-")) score -= 4;

      return {
        raw: cleaned,
        value: pretty,
        generic,
        score,
      };
    })
    .filter(Boolean) as Array<{
    raw: string;
    value: string;
    generic: boolean;
    score: number;
  }>;

  if (!candidates.length) return "";

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.value || "";
}

function resolveRestaurantDisplayName({
  storeName,
  storeSlug,
  authoritativeName,
  authoritativeSlug,
}: {
  storeName?: string | null;
  storeSlug?: string | null;
  authoritativeName?: string | null;
  authoritativeSlug?: string | null;
}) {
  const strongNameCandidates = [
    authoritativeName,
    storeName,
    getCookie("active-restaurant-name"),
    getCookie("restaurant_name"),
    getCookie("restaurantName"),
    getCookie("activeRestaurantName"),
    getCookie("selectedRestaurantName"),
    getCookie("restaurantDisplayName"),
    getCookie("activeRestaurantLabel"),
    getCookie("selectedRestaurantLabel"),
    getLocalStorageValue(...RESTAURANT_NAME_STORAGE_KEYS),
    getSessionStorageValue(...RESTAURANT_NAME_STORAGE_KEYS),
    getStructuredStorageRestaurantValue("name", [
      "selectedRestaurant",
      "currentRestaurant",
      "restaurant",
      "wepax:restaurant",
      "wepax_restaurant",
      "restaurantContext",
      "activeRestaurant",
      "tenant",
      "tenantContext",
      "app:selectedRestaurant",
      "app:restaurant",
      "wpx:restaurant",
      "wpx:tenant",
      "wepaxTenant",
      "restaurantStore",
    ]),
  ];

  const pickedName = pickBestRestaurantCandidate(
    strongNameCandidates.map((candidate) =>
      sanitizeRestaurantNameCandidate(String(candidate || "")),
    ),
  );
  if (pickedName) return pickedName;

  const strongSlugCandidates = [
    authoritativeSlug,
    storeSlug,
    getCookie("active-restaurant-slug"),
    getCookie("restaurant_slug"),
    getCookie("restaurantSlug"),
    getCookie("activeRestaurantSlug"),
    getCookie("selectedRestaurantSlug"),
    getLocalStorageValue(...RESTAURANT_SLUG_STORAGE_KEYS),
    getSessionStorageValue(...RESTAURANT_SLUG_STORAGE_KEYS),
    getStructuredStorageRestaurantValue("slug", [
      "selectedRestaurant",
      "currentRestaurant",
      "restaurant",
      "wepax:restaurant",
      "wepax_restaurant",
      "restaurantContext",
      "activeRestaurant",
      "tenant",
      "tenantContext",
      "app:selectedRestaurant",
      "app:restaurant",
      "wpx:restaurant",
      "wpx:tenant",
      "wepaxTenant",
      "restaurantStore",
    ]),
  ];

  const slugResolved = pickBestRestaurantCandidate(
    strongSlugCandidates.map((candidate) =>
      sanitizeRestaurantSlugCandidate(String(candidate || "")),
    ),
  );
  if (slugResolved) return slugResolved;

  return "";
}

function pickStoreSnapshot(s: any): RestaurantStoreSnapshot {
  const idCandidates = [
    s?.restaurantId,
    s?.restaurant_id,
    s?.selectedRestaurantId,
    s?.selectedRestaurant?.id,
    s?.selectedRestaurant?.restaurant_id,
    s?.restaurant?.id,
    s?.currentRestaurant?.id,
    s?.activeRestaurant?.id,
    s?.tenant?.id,
    s?.tenantId,
  ];

  const nameCandidates = [
    s?.restaurantName,
    s?.restaurant_name,
    s?.restaurantDisplayName,
    s?.selectedRestaurantName,
    s?.selectedRestaurant?.name,
    s?.selectedRestaurant?.restaurantName,
    s?.selectedRestaurant?.restaurant_name,
    s?.selectedRestaurant?.display_name,
    s?.selectedRestaurant?.displayName,
    s?.restaurant?.name,
    s?.restaurant?.restaurantName,
    s?.restaurant?.restaurant_name,
    s?.restaurant?.display_name,
    s?.restaurant?.displayName,
    s?.currentRestaurant?.name,
    s?.currentRestaurant?.restaurantName,
    s?.currentRestaurant?.restaurant_name,
    s?.currentRestaurant?.display_name,
    s?.currentRestaurant?.displayName,
    s?.activeRestaurant?.name,
    s?.activeRestaurant?.restaurantName,
    s?.activeRestaurant?.display_name,
    s?.activeRestaurant?.displayName,
    s?.tenant?.restaurant_name,
    s?.tenant?.restaurantName,
    s?.tenant?.display_name,
    s?.tenant?.displayName,
    s?.tenant?.name,
  ];

  const slugCandidates = [
    s?.restaurantSlug,
    s?.restaurant_slug,
    s?.selectedRestaurantSlug,
    s?.selectedRestaurant?.slug,
    s?.selectedRestaurant?.restaurantSlug,
    s?.restaurant?.slug,
    s?.restaurant?.restaurantSlug,
    s?.currentRestaurant?.slug,
    s?.currentRestaurant?.restaurantSlug,
    s?.activeRestaurant?.slug,
    s?.activeRestaurant?.restaurantSlug,
    s?.tenant?.restaurant_slug,
    s?.tenant?.restaurantSlug,
    s?.tenant?.slug,
  ];

  const pickFirst = (values: any[]) => {
    for (const value of values) {
      const str = safeStr(value, "");
      if (str) return str;
    }
    return null;
  };

  return {
    id: pickFirst(idCandidates),
    name: pickFirst(nameCandidates),
    slug: pickFirst(slugCandidates),
  };
}

export {
  RESTAURANT_ID_STORAGE_KEYS,
  RESTAURANT_NAME_STORAGE_KEYS,
  RESTAURANT_SLUG_STORAGE_KEYS,
  getCookie,
  getLocalStorageValue,
  getSessionStorageValue,
  getStructuredStorageRestaurantValue,
  getNestedValue,
  isGenericRestaurantLabel,
  pickBestRestaurantCandidate,
  pickStoreSnapshot,
  prettifyRestaurantLabel,
  resolveRestaurantDisplayName,
  safeStr,
  sanitizeRestaurantNameCandidate,
  sanitizeRestaurantSlugCandidate,
  setCookie,
  uniqueNonEmpty,
};