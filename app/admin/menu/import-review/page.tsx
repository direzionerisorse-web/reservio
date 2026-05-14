"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  Eye,
  FileText,
  GlassWater,
  PenLine,
  Plus,
  Printer,
  Save,
  Star,
  Trash2,
  UtensilsCrossed,
  Wine,
} from "lucide-react";
import {
  groupReorderCandidates,
  inferReorderCandidatesFromMenu,
} from "@/lib/reorders/menu-reorder-candidates";
import { useRestaurantStore } from "@/lib/store";

type MenuKind =
  | "food"
  | "tasting"
  | "daily"
  | "wine"
  | "cocktail"
  | "beverage"
  | "dessert"
  | "price_list"
  | "custom";

type ReviewCandidate = {
  title?: string;
  subtitle?: string;
  target?: string;
  previewItems?: string[];
  missingFields?: string[];
  warnings?: string[];
};

type ImportReviewPayload = {
  title?: string;
  subtitle?: string;
  fileName?: string;
  candidates?: ReviewCandidate[];
  sourceFile?: {
    id?: string;
    originalFileName?: string;
  } | null;
};

type MenuItem = {
  id: string;
  name: string;
  price: string;
  allergens: string[];
  note: string;
  producer: string;
  vintage: string;
  region: string;
  tags: string[];
  image: string;
};

type MenuSection = {
  id: string;
  title: string;
  items: MenuItem[];
};

type MenuDraft = {
  id?: string;
  name: string;
  kind: MenuKind;
  logoText: string;
  logoImage: string;
  season: string;
  note: string;
  sections: MenuSection[];
  sourceFileName: string;
  sourceFileId: string;
  savedAt: string | null;
  importFindings: string[];
  importWarnings: string[];
};

const IMPORT_STORAGE_KEY = "wepax:event-menu-import-review:v1";
const DRAFT_STORAGE_KEY = "wepax:restaurant-menu-draft:v1";

const ALLERGENS = [
  { icon: "🌾", label: "Glutine" },
  { icon: "🦐", label: "Crostacei" },
  { icon: "🥚", label: "Uova" },
  { icon: "🐟", label: "Pesce" },
  { icon: "🥜", label: "Arachidi" },
  { icon: "🫘", label: "Soia" },
  { icon: "🥛", label: "Latte" },
  { icon: "🌰", label: "Frutta a guscio" },
  { icon: "🥬", label: "Sedano" },
  { icon: "🟡", label: "Senape" },
  { icon: "🌱", label: "Sesamo" },
  { icon: "🧂", label: "Solfiti" },
  { icon: "🐚", label: "Molluschi" },
  { icon: "🫛", label: "Lupini" },
  { icon: "🍊", label: "Agrumi" },
  { icon: "🍏", label: "Mele" },
  { icon: "🍇", label: "Vino o derivati" },
];

const KIND_OPTIONS: Array<{
  value: MenuKind;
  label: string;
  icon: typeof UtensilsCrossed;
  tone: string;
}> = [
  { value: "food", label: "Del locale", icon: UtensilsCrossed, tone: "from-teal-500 to-emerald-500" },
  { value: "tasting", label: "Degustazione", icon: Star, tone: "from-amber-500 to-orange-500" },
  { value: "daily", label: "Del giorno", icon: CalendarDays, tone: "from-sky-500 to-cyan-500" },
  { value: "wine", label: "Carta vini", icon: Wine, tone: "from-rose-500 to-fuchsia-500" },
  { value: "cocktail", label: "Cocktail", icon: GlassWater, tone: "from-violet-500 to-indigo-500" },
  { value: "beverage", label: "Bevande", icon: GlassWater, tone: "from-blue-500 to-teal-500" },
  { value: "dessert", label: "Dessert", icon: FileText, tone: "from-pink-500 to-amber-500" },
  { value: "price_list", label: "Listino", icon: ClipboardList, tone: "from-slate-500 to-zinc-500" },
  { value: "custom", label: "Personalizzato", icon: PenLine, tone: "from-lime-500 to-teal-500" },
];

const EMPTY_ITEM: Omit<MenuItem, "id"> = {
  name: "",
  price: "",
  allergens: [],
  note: "",
  producer: "",
  vintage: "",
  region: "",
  tags: [],
  image: "",
};

function safeText(value: unknown, max = 500) {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeForSearch(value: unknown) {
  return safeText(value, 2_000)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function inferMenuKind(value: unknown): MenuKind {
  const text = normalizeForSearch(value);

  if (text.includes("degustazione")) return "tasting";
  if (text.includes("giorno")) return "daily";
  if (text.includes("carta vini") || text.includes("vini")) return "wine";
  if (text.includes("cocktail") || text.includes("aperitivo")) return "cocktail";
  if (text.includes("caffetteria") || text.includes("bevande")) return "beverage";
  if (text.includes("dessert") || text.includes("dolci")) return "dessert";
  if (text.includes("listino")) return "price_list";

  return "food";
}

function menuKindFromParam(value: unknown): MenuKind | null {
  const raw = safeText(value, 40);
  return KIND_OPTIONS.some((item) => item.value === raw) ? (raw as MenuKind) : null;
}

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function sectionLabelForKind(kind: MenuKind) {
  if (kind === "wine") return "Tipologia vini";
  if (kind === "cocktail") return "Famiglia cocktail";
  if (kind === "beverage") return "Famiglia bevande";
  if (kind === "tasting") return "Portata";
  if (kind === "daily") return "Categoria del giorno";
  if (kind === "dessert") return "Categoria dolci";
  if (kind === "price_list") return "Categoria listino";
  return "Categoria";
}

function defaultSectionTitle(kind: MenuKind) {
  if (kind === "wine") return "Vini bianchi";
  if (kind === "cocktail") return "Cocktail signature";
  if (kind === "beverage") return "Bevande analcoliche";
  if (kind === "tasting") return "Portata 1";
  if (kind === "daily") return "Proposte del giorno";
  if (kind === "dessert") return "Dolci";
  if (kind === "price_list") return "Listino";
  return "Antipasti";
}

function itemLabelForKind(kind: MenuKind) {
  if (kind === "wine") return "vino";
  if (kind === "cocktail") return "cocktail";
  if (kind === "beverage") return "bevanda";
  if (kind === "dessert") return "dolce";
  if (kind === "tasting") return "portata";
  if (kind === "daily") return "proposta";
  if (kind === "price_list") return "voce listino";
  return "voce";
}

function newItemTitleForKind(kind: MenuKind) {
  if (kind === "wine") return "Nuovo vino";
  if (kind === "cocktail") return "Nuovo cocktail";
  if (kind === "beverage") return "Nuova bevanda";
  if (kind === "dessert") return "Nuovo dolce";
  if (kind === "tasting") return "Nuova portata";
  if (kind === "daily") return "Nuova proposta";
  if (kind === "price_list") return "Nuova voce listino";
  return "Nuova voce";
}

function displayItemName(name: string) {
  return safeText(name, 180).replace(/^Nuovo voce$/i, "Nuova voce");
}

function replaceableSectionTitle(section: MenuSection, previousKind: MenuKind) {
  const normalizedTitle = normalizeForSearch(section.title);
  const normalizedDefaults = KIND_OPTIONS.map((option) =>
    normalizeForSearch(defaultSectionTitle(option.value)),
  );
  const genericTitles = [
    "",
    "categoria",
    "nuova categoria",
    "nuova sezione",
    "portate",
    "sezione",
  ];

  return (
    genericTitles.includes(normalizedTitle) ||
    normalizedTitle === normalizeForSearch(defaultSectionTitle(previousKind)) ||
    (section.items.length === 0 && normalizedDefaults.includes(normalizedTitle))
  );
}

function itemPlaceholderForKind(kind: MenuKind) {
  if (kind === "wine") return "Es. Vermentino di Gallura";
  if (kind === "cocktail") return "Es. Negroni della casa";
  if (kind === "beverage") return "Es. Tonica mediterranea";
  if (kind === "dessert") return "Es. Seadas al miele";
  if (kind === "tasting") return "Es. Amuse-bouche";
  return "Es. Fregola allo scoglio";
}

function isSectionTitle(value: string) {
  const text = safeText(value, 120);
  const normalized = normalizeForSearch(text);
  if (!text || text.length > 70) return false;
  if (/[€]|[🐙🥔🍋🦪🐚🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱🥜🫘🥬🟡🧂🫛]/u.test(text)) return false;

  return (
    text === text.toUpperCase() ||
    [
      "antipasti",
      "primi",
      "secondi",
      "contorni",
      "dessert",
      "vini",
      "vini bianchi",
      "vini rossi",
      "le carni",
      "cucina di mare",
      "cucina di terra",
    ].some((hint) => normalized.includes(hint))
  );
}

function parseMenuLine(value: string): MenuItem {
  const raw = safeText(value, 260);
  const allergens = Array.from(
    new Set(
      Array.from(
        raw.matchAll(/[🐙🥔🍋🦪🐚🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱🥜🫘🥬🟡🧂🫛]/gu),
        (match) => match[0],
      ),
    ),
  );
  const priceMatch =
    raw.match(/€\s*(\d{1,4}(?:[,.]\d{1,2})?)/) ||
    raw.match(/\b(\d{1,4}(?:[,.]\d{1,2})?)\s*€\b/) ||
    raw.match(/\b(\d{1,4}(?:[,.]\d{1,2})?)\b(?=\s*(?:[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]|$))/u);
  const price = priceMatch?.[1]?.replace(".", ",") ?? "";
  const withoutPriceAndAllergens = raw
    .replace(/[🐙🥔🍋🦪🐚🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱🥜🫘🥬🟡🧂🫛]/gu, "")
    .replace(/€\s*\d{1,4}(?:[,.]\d{1,2})?/g, "")
    .replace(/\b\d{1,4}(?:[,.]\d{1,2})?\s*€\b/g, "")
    .replace(/\b\d{1,4}(?:[,.]\d{1,2})?\b(?=\s*$)/g, "")
    .replace(/\s+\*+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  const nameParts = withoutPriceAndAllergens
    .split(/\s+[–—-]\s+|\s+·\s+/)
    .map((part) => safeText(part, 180))
    .filter(Boolean);
  const name = nameParts[0] || withoutPriceAndAllergens;
  const noteFromLine = nameParts.slice(1).join(" · ");

  return {
    id: uid("item"),
    name: name || "Voce da completare",
    price,
    allergens,
    note:
      noteFromLine ||
      (raw.includes("*") ? "Possibile prodotto surgelato" : ""),
    producer: "",
    vintage: "",
    region: "",
    tags: [],
    image: "",
  };
}

function buildSectionsFromRows(rows: string[], kind: MenuKind = "food"): MenuSection[] {
  const sections: MenuSection[] = [];
  let current: MenuSection | null = null;

  for (const row of rows.map((item) => safeText(item, 260)).filter(Boolean)) {
    if (isSectionTitle(row)) {
      current = {
        id: uid("section"),
        title: row.replace(/[🍴📋]/gu, "").trim(),
        items: [],
      };
      sections.push(current);
      continue;
    }

    if (!current) {
      current = { id: uid("section"), title: defaultSectionTitle(kind), items: [] };
      sections.push(current);
    }

    current.items.push(parseMenuLine(row));
  }

  return sections.length
    ? sections
    : [
        {
          id: uid("section"),
          title: defaultSectionTitle(kind),
          items: [parseMenuLine(newItemTitleForKind(kind))],
        },
      ];
}

function readImportPayload(): ImportReviewPayload | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(IMPORT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ImportReviewPayload) : null;
  } catch {
    return null;
  }
}

function normalizeDraft(value: unknown): MenuDraft | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<MenuDraft> & { items?: string[] };
  const kind = KIND_OPTIONS.some((item) => item.value === raw.kind) ? raw.kind! : "food";
  const sections = Array.isArray(raw.sections)
    ? raw.sections
    : buildSectionsFromRows(Array.isArray(raw.items) ? raw.items : [], kind);

  return {
    id: safeText(raw.id, 120) || undefined,
    name: safeText(raw.name, 140) || "Nuova carta",
    kind,
    logoText: safeText(raw.logoText, 160),
    logoImage: safeText(raw.logoImage, 500_000),
    season: safeText(raw.season, 120),
    note: safeText(raw.note, 500),
    sections,
    sourceFileName: safeText(raw.sourceFileName, 180),
    sourceFileId: safeText(raw.sourceFileId, 120),
    savedAt: safeText(raw.savedAt, 80) || null,
    importFindings: Array.isArray(raw.importFindings)
      ? raw.importFindings.map((item) => safeText(item, 180)).filter(Boolean)
      : [],
    importWarnings: Array.isArray(raw.importWarnings)
      ? raw.importWarnings.map((item) => safeText(item, 180)).filter(Boolean)
      : [],
  };
}

function readSavedDraft(): MenuDraft | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    return raw ? normalizeDraft(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function buildDraftFromPayload(payload: ImportReviewPayload | null): MenuDraft {
  const candidate = payload?.candidates?.[0] ?? null;
  const sourceText = [
    payload?.title,
    payload?.subtitle,
    payload?.fileName,
    candidate?.title,
    candidate?.subtitle,
    candidate?.target,
  ].join(" ");
  const rows = (candidate?.previewItems ?? [])
    .map((item) => safeText(item, 260))
    .filter(Boolean);
  const importFindings = [
    candidate?.subtitle,
    rows.length ? `${rows.length} voci lette` : "",
  ]
    .map((item) => safeText(item, 180))
    .filter(Boolean);
  const importWarnings = [
    ...(candidate?.missingFields ?? []),
    ...(candidate?.warnings ?? []),
  ]
    .map((item) => safeText(item, 180))
    .filter(Boolean);

  const kind = inferMenuKind(sourceText);

  return {
    name:
      safeText(candidate?.title, 120) ||
      safeText(payload?.fileName, 120).replace(/\.[^.]+$/, "") ||
      "Nuova carta",
    kind,
    logoText: "",
    logoImage: "",
    season: "",
    note: "Controlla voci, prezzi e allergeni prima di usare questa carta.",
    sections: buildSectionsFromRows(rows, kind),
    sourceFileName:
      safeText(payload?.sourceFile?.originalFileName, 180) ||
      safeText(payload?.fileName, 180),
    sourceFileId: safeText(payload?.sourceFile?.id, 120),
    savedAt: null,
    importFindings,
    importWarnings,
  };
}

function kindLabel(kind: MenuKind) {
  return KIND_OPTIONS.find((item) => item.value === kind)?.label ?? "Carta";
}

function allergenLabel(icon: string) {
  return ALLERGENS.find((item) => item.icon === icon)?.label ?? icon;
}

type ExtraFieldKey = "producer" | "vintage" | "region";

function extraFieldsForKind(kind: MenuKind) {
  if (kind === "wine") {
    return [
      ["producer", "Cantina", "Es. Argiolas"],
      ["vintage", "Annata", "2021"],
      ["region", "Regione", "Sardegna"],
    ] satisfies Array<readonly [ExtraFieldKey, string, string]>;
  }

  if (kind === "cocktail" || kind === "beverage") {
    return [
      ["producer", "Base", "Es. Gin"],
      ["vintage", "Gradazione", "12%"],
      ["region", "Stile", "Sour"],
    ] satisfies Array<readonly [ExtraFieldKey, string, string]>;
  }

  return [] satisfies Array<readonly [ExtraFieldKey, string, string]>;
}

const FIELD_CLASS =
  "min-w-0 rounded-lg border border-stone-600 bg-[#2b2a27] px-3 py-2 text-sm text-stone-50 placeholder:text-stone-400 outline-none shadow-inner focus:border-stone-300";
const FIELD_STRONG_CLASS =
  "min-w-0 rounded-lg border border-stone-600 bg-[#2b2a27] px-3 py-2 text-sm font-semibold text-stone-50 placeholder:text-stone-400 outline-none shadow-inner focus:border-stone-300";

export default function RestaurantMenuImportReviewPage() {
  const restaurantId = useRestaurantStore((s: any) => {
    return String(
      s?.restaurantId ||
        s?.restaurant_id ||
        s?.selectedRestaurantId ||
        s?.selectedRestaurant?.id ||
        "",
    ).trim();
  });
  const [draft, setDraft] = useState<MenuDraft>(() => buildDraftFromPayload(null));
  const [notice, setNotice] = useState("");
  const [saveBusy, setSaveBusy] = useState(false);
  const [view, setView] = useState<"editor" | "preview">("editor");
  const [addSectionId, setAddSectionId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<{ sectionId: string; itemId: string } | null>(
    null,
  );
  const [newItem, setNewItem] = useState<Omit<MenuItem, "id">>(EMPTY_ITEM);
  const [showSectionForm, setShowSectionForm] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState("");

  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const savedDraft = readSavedDraft();
    const importPayload = readImportPayload();
    const nextManualMode = search.get("mode") === "manual";
    const forceSavedDraft = search.get("saved") === "1" || Boolean(search.get("menuId"));
    const requestedKind = menuKindFromParam(search.get("kind"));

    const nextDraft =
      savedDraft && (forceSavedDraft || !importPayload)
        ? savedDraft
        : buildDraftFromPayload(nextManualMode ? null : importPayload);

    if (requestedKind) {
      setDraft({
        ...nextDraft,
        kind: requestedKind,
        sections: nextDraft.sections.map((section) =>
          replaceableSectionTitle(section, nextDraft.kind)
            ? { ...section, title: defaultSectionTitle(requestedKind) }
            : section,
        ),
      });
      return;
    }

    setDraft(nextDraft);
  }, []);

  const extraFields = extraFieldsForKind(draft.kind);
  const itemLabel = itemLabelForKind(draft.kind);
  const sectionLabel = sectionLabelForKind(draft.kind);
  const addSectionLabel = `Aggiungi ${sectionLabel.toLowerCase()}`;
  const coverLine = ["Carta in bozza", kindLabel(draft.kind), draft.season]
    .filter(Boolean)
    .join(" · ");
  const totalItems = draft.sections.reduce((sum, section) => sum + section.items.length, 0);
  const reorderCandidateGroups = groupReorderCandidates(
    inferReorderCandidatesFromMenu({
      kind: draft.kind,
      sections: draft.sections,
    }),
  );
  const reviewSteps = [
    {
      icon: FileText,
      title: "File letto",
      text: draft.sourceFileName || "Carta creata a mano",
      active: Boolean(draft.sourceFileName),
    },
    {
      icon: ClipboardList,
      title: "Controllo carta",
      text: `${draft.sections.length} sezioni · ${totalItems} elementi`,
      active: true,
    },
    {
      icon: Save,
      title: "Bozza salvata",
      text: draft.savedAt ? "Modifiche salvate" : "Da salvare",
      active: Boolean(draft.savedAt),
    },
    {
      icon: Printer,
      title: "Pronta per PDF",
      text: "Stampa o salva PDF",
      active: totalItems > 0,
    },
  ];

  function updateDraft(patch: Partial<MenuDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function uploadLogo(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice("Carica un'immagine per il logo.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      updateDraft({ logoImage: result });
    };
    reader.readAsDataURL(file);
  }

  function uploadItemImage(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice("Carica una foto del piatto o della voce.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      setNewItem((current) => ({ ...current, image: result }));
    };
    reader.readAsDataURL(file);
  }

  function changeKind(kind: MenuKind) {
    updateDraft({
      kind,
      sections: draft.sections.map((section) =>
        replaceableSectionTitle(section, draft.kind)
          ? { ...section, title: defaultSectionTitle(kind) }
          : section,
      ),
    });
  }

  function updateSection(sectionId: string, title: string) {
    updateDraft({
      sections: draft.sections.map((section) =>
        section.id === sectionId ? { ...section, title } : section,
      ),
    });
  }

  function addSection() {
    const title = safeText(newSectionTitle, 120) || defaultSectionTitle(draft.kind);
    updateDraft({
      sections: [
        ...draft.sections,
        { id: uid("section"), title, items: [] },
      ],
    });
    setNewSectionTitle("");
    setShowSectionForm(false);
  }

  function removeSection(sectionId: string) {
    updateDraft({
      sections: draft.sections.filter((section) => section.id !== sectionId),
    });
  }

  function updateItem(sectionId: string, itemId: string, patch: Partial<MenuItem>) {
    updateDraft({
      sections: draft.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              items: section.items.map((item) =>
                item.id === itemId ? { ...item, ...patch } : item,
              ),
            }
          : section,
      ),
    });
  }

  function updateNewItemExtraField(key: ExtraFieldKey, value: string) {
    setNewItem((current) => {
      if (key === "producer") return { ...current, producer: value };
      if (key === "vintage") return { ...current, vintage: value };
      return { ...current, region: value };
    });
  }

  function openAddItem(sectionId: string) {
    setAddSectionId(sectionId);
    setEditingItem(null);
    setNewItem(EMPTY_ITEM);
  }

  function openEditItem(sectionId: string, item: MenuItem) {
    setAddSectionId(sectionId);
    setEditingItem({ sectionId, itemId: item.id });
    setNewItem({
      name: item.name,
      price: item.price,
      allergens: item.allergens,
      note: item.note,
      producer: item.producer,
      vintage: item.vintage,
      region: item.region,
      tags: item.tags,
      image: item.image ?? "",
    });
  }

  function openCandidateItem(label: string) {
    const needle = normalizeForSearch(label);
    if (!needle) return;

    for (const section of draft.sections) {
      const item = section.items.find((entry) => {
        const name = normalizeForSearch(entry.name);
        return name === needle || name.includes(needle) || needle.includes(name);
      });

      if (item) {
        openEditItem(section.id, item);
        return;
      }
    }
  }

  function closeAddItem() {
    setAddSectionId(null);
    setEditingItem(null);
    setNewItem(EMPTY_ITEM);
  }

  function addItemFromModal() {
    if (!addSectionId) return;

    const cleanName = safeText(newItem.name, 180);
    if (!cleanName) {
      setNotice("Scrivi almeno il nome.");
      return;
    }

    const cleanedItem: Omit<MenuItem, "id"> = {
      ...newItem,
      name: cleanName,
      price: safeText(newItem.price, 40),
      note: safeText(newItem.note, 260),
      producer: safeText(newItem.producer, 120),
      vintage: safeText(newItem.vintage, 40),
      region: safeText(newItem.region, 120),
      tags: newItem.tags.map((tag) => safeText(tag, 40)).filter(Boolean),
      image: safeText(newItem.image, 500_000),
    };

    if (editingItem) {
      updateItem(editingItem.sectionId, editingItem.itemId, cleanedItem);
    } else {
      updateDraft({
        sections: draft.sections.map((section) =>
          section.id === addSectionId
            ? {
                ...section,
                items: [...section.items, { ...cleanedItem, id: uid("item") }],
              }
            : section,
        ),
      });
    }
    closeAddItem();
  }

  function removeItem(sectionId: string, itemId: string) {
    updateDraft({
      sections: draft.sections.map((section) =>
        section.id === sectionId
          ? { ...section, items: section.items.filter((item) => item.id !== itemId) }
          : section,
      ),
    });
  }

  function toggleNewItemAllergen(icon: string) {
    const label = allergenLabel(icon);
    setNewItem((current) => {
      const active = current.allergens.includes(icon);
      return {
        ...current,
        allergens: active
          ? current.allergens.filter((value) => value !== icon)
          : [...current.allergens, icon],
        tags: active
          ? current.tags.filter((tag) => normalizeForSearch(tag) !== normalizeForSearch(label))
          : Array.from(new Set([...current.tags, label])),
      };
    });
  }

  async function saveLocalDraft() {
    if (saveBusy) return;
    if (!restaurantId) {
      setNotice("Seleziona il ristorante prima di salvare.");
      return;
    }

    const nextDraft = { ...draft, savedAt: new Date().toISOString() };
    setSaveBusy(true);
    setNotice("");

    try {
      const res = await fetch("/api/admin/menu", {
        method: "POST",
        cache: "no-store",
        headers: {
          "content-type": "application/json",
          "x-restaurant-id": restaurantId,
        },
        body: JSON.stringify(nextDraft),
      });

      const payload = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string; menu?: Partial<MenuDraft> | null }
        | null;

      if (!res.ok || payload?.ok === false || !payload?.menu?.id) {
        throw new Error(payload?.error || "Bozza non salvata.");
      }

      const savedDraft = {
        ...nextDraft,
        id: payload.menu.id,
        savedAt: String(payload.menu.savedAt || nextDraft.savedAt),
      };

      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(savedDraft));
      setDraft(savedDraft);
      setNotice(
        nextDraft.sourceFileId
          ? "Bozza salvata nel database e file collegato alla carta."
          : "Bozza salvata nel database.",
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Bozza non salvata.");
    } finally {
      setSaveBusy(false);
    }
  }

  function cancelDraft() {
    if (!window.confirm("Annullare questa bozza?")) return;
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    setDraft(buildDraftFromPayload(readImportPayload()));
    setNotice("Bozza annullata. Non ho salvato modifiche.");
  }

  function printDraft() {
    window.print();
  }

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#11110f] px-3 py-5 text-stone-100 sm:px-4 md:px-6 print:bg-white print:text-slate-950">
      <div className="mx-auto w-full max-w-[1440px]">
        <div className="mb-5 flex flex-col gap-3 print:hidden xl:flex-row xl:items-start xl:justify-between">
          <Link
            href="/admin/menu"
            className="inline-flex items-center gap-2 rounded-xl bg-[#2c2b28] px-4 py-3 text-sm font-semibold text-stone-100 ring-1 ring-stone-600 transition hover:bg-[#36342f]"
          >
            <ArrowLeft className="h-4 w-4" />
            Menu
          </Link>

          <div className="grid w-full gap-2 md:grid-cols-3 xl:w-auto xl:min-w-[760px]">
            <div className="rounded-2xl bg-[#191917] p-2 ring-1 ring-stone-700">
              <div className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                Revisione
              </div>
              <button
                type="button"
                onClick={() => setView(view === "editor" ? "preview" : "editor")}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2c2b28] px-4 py-3 text-sm font-semibold text-stone-100 ring-1 ring-stone-600 transition hover:bg-[#36342f]"
              >
                <Eye className="h-4 w-4" />
                {view === "editor" ? "Anteprima" : "Modifica"}
              </button>
            </div>

            <div className="rounded-2xl bg-[#191917] p-2 ring-1 ring-stone-700">
              <div className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                Salvataggio
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={saveLocalDraft}
                  disabled={saveBusy}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5b4cf0] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#6b5cff] disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {saveBusy ? "Salvo..." : "Salva"}
                </button>
                <button
                  type="button"
                  onClick={cancelDraft}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2c2b28] px-4 py-3 text-sm font-semibold text-rose-200 ring-1 ring-rose-900/60 transition hover:bg-[#3a2b2e]"
                >
                  <Trash2 className="h-4 w-4" />
                  Annulla
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#191917] p-2 ring-1 ring-stone-700">
              <div className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                PDF e stampa
              </div>
              <div className="grid gap-2">
                <button
                  type="button"
                  onClick={printDraft}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2c2b28] px-3 py-3 text-sm font-semibold text-stone-100 ring-1 ring-stone-600 transition hover:bg-[#36342f]"
                >
                  <Printer className="h-4 w-4" />
                  Stampa o salva PDF
                </button>
                <p className="px-2 text-xs leading-5 text-stone-400">
                  Per inviarlo al cliente, salva la carta in PDF dal pannello di stampa.
                </p>
              </div>
            </div>
          </div>
        </div>

        <section className="w-full rounded-2xl bg-[#19182a] p-5 text-stone-50 shadow-sm ring-1 ring-[#343149] md:p-7 print:bg-white print:p-0 print:text-slate-950 print:shadow-none">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-200">
                <UtensilsCrossed className="h-3.5 w-3.5" />
                {kindLabel(draft.kind)}
              </div>
              <h1 className="mt-4 break-words text-3xl font-semibold tracking-tight md:text-5xl">
                {draft.name}
              </h1>
              <p className="mt-3 text-sm leading-6 text-white/78">
                {coverLine}
              </p>
            </div>
            {draft.logoImage ? (
              <div className="rounded-2xl bg-stone-50/10 px-5 py-4 text-right ring-1 ring-stone-100/20 print:bg-white print:ring-slate-200">
                <Image
                  src={draft.logoImage}
                  alt={draft.logoText || "Logo locale"}
                  width={160}
                  height={64}
                  unoptimized
                  className="ml-auto max-h-16 max-w-40 rounded-lg object-contain"
                />
              </div>
            ) : null}
          </div>
        </section>

        <section className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4 print:hidden">
          {reviewSteps.map((step, index) => {
            const Icon = step.icon;

            return (
              <div
                key={step.title}
                className={[
                  "rounded-2xl p-4 ring-1 transition",
                  step.active
                    ? "bg-[#20201d] ring-stone-600"
                    : "bg-[#171715] ring-stone-800",
                ].join(" ")}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={[
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                      step.active
                        ? "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/30"
                        : "bg-stone-800 text-stone-500",
                    ].join(" ")}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span
                    className={[
                      "rounded-full px-2.5 py-1 text-xs font-semibold",
                      step.active
                        ? "bg-stone-50 text-stone-950"
                        : "bg-stone-800 text-stone-400",
                    ].join(" ")}
                  >
                    {index + 1}
                  </span>
                </div>
                <h2 className="mt-4 text-sm font-semibold text-stone-50">{step.title}</h2>
                <p className="mt-1 min-h-10 text-sm leading-5 text-stone-300">{step.text}</p>
              </div>
            );
          })}
        </section>

        {notice ? (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900 print:hidden">
            {notice}
          </div>
        ) : null}

        {view === "editor" ? (
          <section className="mt-5 grid min-w-0 gap-5 xl:grid-cols-[280px_minmax(0,1fr)] print:hidden">
            <aside className="min-w-0 rounded-2xl bg-[#2d2d2a] p-4 shadow-sm ring-1 ring-stone-700 xl:sticky xl:top-4 xl:h-fit">
              <div className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-400">
                Tipo carta
              </div>
              <div className="mt-3 space-y-2">
                {KIND_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const active = draft.kind === option.value;

                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => changeKind(option.value)}
                      className={[
                        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition",
                        active
                          ? `bg-gradient-to-r ${option.tone} text-white`
                          : "bg-[#242421] text-stone-100 ring-1 ring-stone-700 hover:bg-[#34332f]",
                      ].join(" ")}
                    >
                      <Icon className="h-4 w-4" />
                      {option.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-8 text-xs font-semibold uppercase tracking-[0.12em] text-stone-400">
                Sezioni
              </div>
              <div className="mt-3 space-y-2">
                {draft.sections.map((section) => (
                  <button
                    key={`nav:${section.id}`}
                    type="button"
                    onClick={() =>
                      document.getElementById(`menu-section-${section.id}`)?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      })
                    }
                    className="flex w-full items-center justify-between gap-3 rounded-xl bg-[#242421] px-3 py-2.5 text-left text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#34332f]"
                  >
                    <span className="truncate">{section.title}</span>
                    <span className="text-xs text-stone-400">{section.items.length}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowSectionForm(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#191917] px-3 py-3 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 transition hover:bg-[#252420]"
                >
                  <Plus className="h-4 w-4" />
                  {addSectionLabel}
                </button>
              </div>
            </aside>

            <div className="min-w-0 space-y-4">
              <section className="overflow-hidden rounded-2xl bg-[#2d2d2a] shadow-sm ring-1 ring-stone-700">
                <div className="flex items-center gap-3 border-b border-stone-700 px-5 py-4">
                  <FileText className="h-4 w-4 text-stone-300" />
                  <h2 className="text-base font-semibold text-stone-50">Dati carta</h2>
                </div>
                <div className="p-4 md:p-5">
                  <div className="grid min-w-0 gap-4 md:grid-cols-3">
                    <label className="min-w-0 text-sm font-semibold text-stone-300">
                      Nome carta
                      <input
                        value={draft.name}
                        onChange={(event) => updateDraft({ name: event.target.value })}
                        className={`mt-2 w-full ${FIELD_CLASS}`}
                      />
                    </label>
                    <label className="min-w-0 text-sm font-semibold text-stone-300">
                      Nome locale
                      <input
                        value={draft.logoText}
                        onChange={(event) => updateDraft({ logoText: event.target.value })}
                        className={`mt-2 w-full ${FIELD_CLASS}`}
                      />
                    </label>
                    <label className="min-w-0 text-sm font-semibold text-stone-300">
                      Stagione
                      <input
                        value={draft.season}
                        onChange={(event) => updateDraft({ season: event.target.value })}
                        placeholder="Settembre 2025"
                        className={`mt-2 w-full ${FIELD_CLASS}`}
                      />
                    </label>
                  </div>
                  <label className="mt-4 block text-sm font-semibold text-stone-300">
                    Nota in carta
                    <input
                      value={draft.note}
                      onChange={(event) => updateDraft({ note: event.target.value })}
                      className={`mt-2 w-full ${FIELD_CLASS}`}
                    />
                  </label>
                  <div className="mt-4 rounded-xl border border-stone-700 bg-[#242421] p-3">
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div>
                        <div className="text-sm font-semibold text-stone-100">
                          Logo
                        </div>
                        <div className="mt-1 text-xs text-stone-400">
                          Carica il logo del locale per anteprima e stampa.
                        </div>
                      </div>
                      <label className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-white">
                        Scegli immagine
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(event) => uploadLogo(event.target.files?.[0] ?? null)}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    {draft.logoImage ? (
                      <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-[#1f1f1d] p-3 ring-1 ring-stone-700">
                        <Image
                          src={draft.logoImage}
                          alt={draft.logoText || "Logo locale"}
                          width={144}
                          height={56}
                          unoptimized
                          className="max-h-14 max-w-36 rounded-md object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => updateDraft({ logoImage: "" })}
                          className="rounded-lg bg-[#2d2d2a] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#393833]"
                        >
                          Rimuovi
                        </button>
                      </div>
                    ) : null}
                  </div>
                  {draft.sourceFileName ? (
                    <div className="mt-4 rounded-xl border border-cyan-300/20 bg-cyan-300/[0.06] p-3 text-sm leading-6 text-cyan-50">
                      File letto: {draft.sourceFileName}
                    </div>
                  ) : null}
                  {(draft.importFindings.length || draft.importWarnings.length) ? (
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {draft.importFindings.length ? (
                        <div className="rounded-xl border border-emerald-300/18 bg-emerald-300/[0.055] p-3">
                          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-100">
                            Cosa ha letto Nora
                          </div>
                          <ul className="mt-2 space-y-1.5 text-sm leading-5 text-stone-200">
                            {draft.importFindings.slice(0, 5).map((item) => (
                              <li key={item} className="flex gap-2">
                                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-200" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {draft.importWarnings.length ? (
                        <div className="rounded-xl border border-amber-300/18 bg-amber-300/[0.055] p-3">
                          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-100">
                            Da controllare
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {draft.importWarnings.slice(0, 6).map((item) => (
                              <span
                                key={item}
                                className="rounded-full bg-amber-200/10 px-2.5 py-1 text-xs text-amber-50 ring-1 ring-amber-200/15"
                              >
                                {item}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="mt-4 rounded-xl border border-stone-700 bg-[#242421] p-3">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="text-sm font-semibold text-stone-100">
                          Possibili articoli per riordino
                        </div>
                        <div className="mt-1 text-xs leading-5 text-stone-400">
                          Solo articoli chiari: piatti e portate restano fuori.
                        </div>
                      </div>
                      <span className="mt-2 inline-flex w-fit rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-950 sm:mt-0">
                        {reorderCandidateGroups.reduce(
                          (sum, group) => sum + group.items.length,
                          0,
                        )}
                      </span>
                    </div>
                    {reorderCandidateGroups.length ? (
                      <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                        {reorderCandidateGroups.map((group) => (
                          <div
                            key={group.key}
                            className="rounded-lg border border-stone-700 bg-[#1f1f1d] p-3"
                          >
                            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-300">
                              {group.label}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {group.items.slice(0, 8).map((item) => (
                                <button
                                  type="button"
                                  key={`${group.key}:${item.itemLabel}`}
                                  title={item.itemSource}
                                  onClick={() => openCandidateItem(item.itemLabel)}
                                  className="rounded-full bg-stone-100/8 px-2.5 py-1 text-left text-xs font-semibold text-stone-100 ring-1 ring-stone-600 transition hover:bg-stone-100/15"
                                >
                                  {item.itemLabel}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-3 rounded-lg border border-dashed border-stone-700 px-3 py-4 text-sm text-stone-400">
                        Nessun articolo sicuro da proporre ai riordini.
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {draft.sections.map((section, sectionIndex) => (
                <section
                  key={section.id}
                  id={`menu-section-${section.id}`}
                  className="overflow-hidden rounded-2xl bg-[#2d2d2a] shadow-sm ring-1 ring-stone-700 scroll-mt-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-700 px-4 py-4 md:px-5">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#6657f1] text-sm font-semibold text-white">
                        {sectionIndex + 1}
                      </div>
                      <input
                        value={section.title}
                        onChange={(event) => updateSection(section.id, event.target.value)}
                        className={`min-w-0 flex-1 text-base ${FIELD_STRONG_CLASS}`}
                        aria-label={sectionLabel}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openAddItem(section.id)}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#34332f]"
                      >
                        <Plus className="h-4 w-4" />
                        {itemLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSection(section.id)}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#3a2b2e] px-3 py-2 text-sm font-semibold text-rose-200 ring-1 ring-rose-900/60 hover:bg-[#4a3035]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 p-4 md:p-5">
                    {section.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-stone-700 bg-[#30302d] p-4 md:flex-nowrap"
                      >
                        {item.image ? (
                          <Image
                            src={item.image}
                            alt={item.name}
                            width={48}
                            height={48}
                            unoptimized
                            className="h-12 w-12 rounded-lg object-cover"
                          />
                        ) : null}
                        <button
                          type="button"
                          onClick={() => openEditItem(section.id, item)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <span className="block truncate text-sm font-semibold text-stone-50">
                            {displayItemName(item.name)}
                          </span>
                          {item.note || item.tags.length || item.allergens.length ? (
                            <span className="mt-1 block truncate text-xs text-stone-400">
                              {[
                                item.note,
                                ...item.tags.slice(0, 3),
                                ...item.allergens.slice(0, 4).map((icon) => allergenLabel(icon)),
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          ) : null}
                        </button>
                        {item.allergens.length ? (
                          <div className="flex max-w-full flex-wrap gap-1.5 md:max-w-48">
                            {item.allergens.slice(0, 4).map((icon) => (
                              <span
                                key={`${item.id}:editor:${icon}`}
                                title={allergenLabel(icon)}
                                className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-300"
                              >
                                {allergenLabel(icon)}
                              </span>
                            ))}
                          </div>
                        ) : null}
                        <div className="whitespace-nowrap text-sm font-semibold text-[#7d6cff]">
                          {item.price ? `${item.price} €` : "Prezzo"}
                        </div>
                        <div className="ml-auto flex shrink-0 gap-2">
                          <button
                            type="button"
                            onClick={() => openEditItem(section.id, item)}
                            className="rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#34332f]"
                          >
                            Modifica
                          </button>
                          <button
                            type="button"
                            onClick={() => removeItem(section.id, item.id)}
                            className="rounded-lg bg-[#3a2b2e] px-3 py-2 text-rose-200 ring-1 ring-rose-900/60 hover:bg-[#4a3035]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => openAddItem(section.id)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-stone-700 bg-[#242421] px-3 py-4 text-sm font-semibold text-stone-100 transition hover:bg-[#34332f]"
                    >
                      <Plus className="h-4 w-4" />
                      Aggiungi {itemLabel}
                    </button>
                  </div>
                </section>
              ))}
              {showSectionForm ? (
                <section className="rounded-2xl bg-[#151512] p-5 shadow-sm ring-1 ring-stone-700">
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      value={newSectionTitle}
                      onChange={(event) => setNewSectionTitle(event.target.value)}
                      placeholder={`${sectionLabel}: ${defaultSectionTitle(draft.kind)}`}
                      className={`min-w-0 flex-1 ${FIELD_STRONG_CLASS}`}
                    />
                    <button
                      type="button"
                      onClick={addSection}
                      className="rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-white"
                    >
                      Aggiungi
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSectionForm(false);
                        setNewSectionTitle("");
                      }}
                      className="rounded-lg bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#34332f]"
                    >
                      Annulla
                    </button>
                  </div>
                </section>
              ) : null}
            </div>
          </section>
        ) : (
          <section className="mx-auto mt-6 max-w-5xl rounded-2xl bg-[#f4efe7] p-4 shadow-sm ring-1 ring-stone-300 sm:p-6 lg:p-8 print:mt-8 print:ring-0 print:shadow-none">
            <div className="rounded-2xl bg-[linear-gradient(135deg,#171512,#4f493f,#9b9285)] p-6 text-stone-50 sm:p-8 print:bg-white print:p-0 print:text-slate-950">
              <div className="text-xs uppercase tracking-[0.14em] opacity-70">
                {draft.logoText || "Locale"} {draft.season ? `· ${draft.season}` : ""}
              </div>
              {draft.logoImage ? (
                <Image
                  src={draft.logoImage}
                  alt={draft.logoText || "Logo locale"}
                  width={176}
                  height={80}
                  unoptimized
                  className="mb-4 max-h-20 max-w-44 rounded-lg object-contain"
                />
              ) : null}
              <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                {draft.name}
              </h2>
              <p className="mt-2 text-sm font-medium opacity-80">{kindLabel(draft.kind)}</p>
              {draft.note ? (
                <p className="mt-4 max-w-3xl text-sm leading-6 opacity-75">
                  {draft.note}
                </p>
              ) : null}
            </div>

            <div className="mt-6 space-y-5">
              {draft.sections.map((section) => (
                <div
                  key={`preview:${section.id}`}
                  className="overflow-hidden rounded-2xl border border-stone-200 bg-[#fbf8f2] shadow-sm"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-stone-200 bg-stone-100/70 px-4 py-3">
                    <h3 className="text-sm font-bold uppercase tracking-[0.14em] text-stone-700">
                      {section.title}
                    </h3>
                    <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-stone-500 ring-1 ring-stone-200">
                      {section.items.length}
                    </span>
                  </div>
                  <div className="divide-y divide-stone-200">
                    {section.items.map((item, itemIndex) => (
                      <div
                        key={`preview:${item.id}`}
                        className="flex gap-4 px-4 py-4"
                      >
                        {draft.kind === "tasting" ? (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-900 text-sm font-semibold text-stone-50">
                            {itemIndex + 1}
                          </div>
                        ) : null}
                        {item.image ? (
                          <Image
                            src={item.image}
                            alt={item.name}
                            width={64}
                            height={64}
                            unoptimized
                            className="h-16 w-16 shrink-0 rounded-xl object-cover"
                          />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <div className="flex gap-3">
                            <div className="min-w-0 flex-1 text-base font-semibold leading-6 text-slate-950">
                              {item.name}
                            </div>
                            <div className="shrink-0 whitespace-nowrap text-base font-bold text-stone-900">
                              {item.price ? `${item.price} €` : ""}
                            </div>
                          </div>
                          {item.note ? (
                            <div className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
                              {item.note}
                            </div>
                          ) : null}
                          {(extraFields.length ? [item.producer, item.vintage, item.region] : [])
                            .filter(Boolean)
                            .length ? (
                            <div className="mt-2 text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                              {[item.producer, item.vintage, item.region]
                                .filter(Boolean)
                                .join(" · ")}
                            </div>
                          ) : null}
                          {item.tags.length ? (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {item.tags.map((tag) => (
                                <span
                                  key={`${item.id}:tag:${tag}`}
                                  className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-700 ring-1 ring-stone-300"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          ) : null}
                          {item.allergens.length ? (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {item.allergens.map((icon) => (
                                <span
                                  key={`${item.id}:preview:${icon}`}
                                  title={allergenLabel(icon)}
                                  className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-200"
                                >
                                  <span>{icon}</span>
                                  <span>{allergenLabel(icon)}</span>
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {addSectionId ? (
          <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 px-3 py-4 print:hidden sm:px-4 md:py-8">
            <div className="flex max-h-[calc(100vh-2rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-[#2d2d2a] shadow-2xl ring-1 ring-stone-700 md:max-h-[calc(100vh-4rem)]">
              <div className="flex shrink-0 items-start justify-between gap-4 border-b border-stone-700 px-4 py-4 sm:px-6">
                <div>
                  <h2 className="text-xl font-semibold text-stone-50">
                    {editingItem ? `Modifica ${itemLabel}` : newItemTitleForKind(draft.kind)}
                  </h2>
                  <p className="mt-1 text-sm text-stone-400">
                    Modifica nome, prezzo, note e allergeni senza appesantire la lista.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeAddItem}
                  className="rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#34332f]"
                >
                  Chiudi
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
              <div className="grid gap-4 md:grid-cols-[1fr_140px]">
                <label className="text-sm font-semibold text-stone-300">
                  Nome {itemLabel}
                  <input
                    value={newItem.name}
                    onChange={(event) =>
                      setNewItem((current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }
                    placeholder={itemPlaceholderForKind(draft.kind)}
                    className={`mt-2 w-full ${FIELD_CLASS}`}
                  />
                </label>
                <label className="text-sm font-semibold text-stone-300">
                  Prezzo
                  <input
                    value={newItem.price}
                    onChange={(event) =>
                      setNewItem((current) => ({
                        ...current,
                        price: event.target.value,
                      }))
                    }
                    placeholder="18,00"
                    className={`mt-2 w-full ${FIELD_CLASS}`}
                  />
                </label>
              </div>

              <label className="mt-4 block text-sm font-semibold text-stone-300">
                Descrizione
                <textarea
                  value={newItem.note}
                  onChange={(event) =>
                    setNewItem((current) => ({
                      ...current,
                      note: event.target.value,
                    }))
                  }
                  rows={3}
                  placeholder="Ingredienti, provenienza, note di abbinamento..."
                  className={`mt-2 w-full resize-none ${FIELD_CLASS}`}
                />
              </label>

              <div className="mt-4 rounded-xl border border-stone-700 bg-[#242421] p-3">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <div className="text-sm font-semibold text-stone-100">
                      Foto
                    </div>
                    <div className="mt-1 text-xs text-stone-400">
                      Facoltativa, utile per stampa e invio al cliente.
                    </div>
                  </div>
                  <label className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-white">
                    Scegli foto
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(event) => uploadItemImage(event.target.files?.[0] ?? null)}
                      className="sr-only"
                    />
                  </label>
                </div>
                {newItem.image ? (
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-[#30302d] p-3 ring-1 ring-stone-700">
                    <Image
                      src={newItem.image}
                      alt={newItem.name || itemLabel}
                      width={96}
                      height={72}
                      unoptimized
                      className="h-[72px] w-24 rounded-md object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setNewItem((current) => ({ ...current, image: "" }))}
                      className="rounded-lg bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#34332f]"
                    >
                      Rimuovi
                    </button>
                  </div>
                ) : null}
              </div>

              {extraFields.length ? (
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  {extraFields.map(([key, label, placeholder]) => (
                    <label key={`modal:${key}`} className="text-sm font-semibold text-stone-300">
                      {label}
                      <input
                        value={newItem[key]}
                        onChange={(event) => updateNewItemExtraField(key, event.target.value)}
                        placeholder={placeholder}
                        className={`mt-2 w-full ${FIELD_CLASS}`}
                      />
                    </label>
                  ))}
                </div>
              ) : null}

              <label className="mt-4 block text-sm font-semibold text-stone-300">
                Caratteristiche
                <input
                  value={newItem.tags.join(", ")}
                  onChange={(event) =>
                    setNewItem((current) => ({
                      ...current,
                      tags: event.target.value
                        .split(",")
                        .map((tag) => safeText(tag, 40))
                        .filter(Boolean),
                    }))
                  }
                  placeholder="Pesce, piccante, vegano, senza glutine..."
                  className={`mt-2 w-full ${FIELD_CLASS}`}
                />
              </label>

              <div className="mt-4 grid grid-cols-4 gap-2">
                {ALLERGENS.map((allergen) => {
                  const active = newItem.allergens.includes(allergen.icon);

                  return (
                    <button
                      key={`modal:${allergen.icon}`}
                      type="button"
                      title={allergen.label}
                      aria-label={allergen.label}
                      onClick={() => toggleNewItemAllergen(allergen.icon)}
                      className={[
                        "flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-center ring-1 transition",
                        active
                          ? "bg-amber-100 text-amber-950 ring-amber-300"
                          : "bg-[#242421] text-stone-300 ring-stone-700 hover:bg-[#34332f]",
                      ].join(" ")}
                    >
                      <span className="text-lg leading-none">{allergen.icon}</span>
                      <span className="max-w-full truncate text-[11px] font-semibold leading-tight">
                        {allergen.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              </div>

              <div className="flex shrink-0 justify-end gap-2 border-t border-stone-700 bg-[#2d2d2a] px-4 py-4 sm:px-6">
                <button
                  type="button"
                  onClick={closeAddItem}
                  className="rounded-lg bg-[#242421] px-4 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#34332f]"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  onClick={addItemFromModal}
                  className="rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-white"
                >
                  {editingItem ? "Salva modifiche" : "Aggiungi"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
