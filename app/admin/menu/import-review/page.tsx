"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  Eye,
  FileText,
  GlassWater,
  Mail,
  MessageCircle,
  PenLine,
  Plus,
  Printer,
  Save,
  Star,
  Trash2,
  UtensilsCrossed,
  Wine,
} from "lucide-react";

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
};

type ImportReviewPayload = {
  title?: string;
  subtitle?: string;
  fileName?: string;
  candidates?: ReviewCandidate[];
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
};

type MenuSection = {
  id: string;
  title: string;
  items: MenuItem[];
};

type MenuDraft = {
  name: string;
  kind: MenuKind;
  logoText: string;
  logoImage: string;
  season: string;
  note: string;
  sections: MenuSection[];
  sourceFileName: string;
  savedAt: string | null;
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

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function isSectionTitle(value: string) {
  const text = safeText(value, 120);
  const normalized = normalizeForSearch(text);
  if (!text || text.length > 70) return false;
  if (/[€]|[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]/u.test(text)) return false;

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
  const name = raw
    .replace(/[🐙🥔🍋🦪🌾🐟🍊🦑🦐🦞🥛🥚🌰🍏🍇🌱]/gu, "")
    .replace(/€\s*\d{1,4}(?:[,.]\d{1,2})?/g, "")
    .replace(/\b\d{1,4}(?:[,.]\d{1,2})?\s*€\b/g, "")
    .replace(/\b\d{1,4}(?:[,.]\d{1,2})?\b(?=\s*$)/g, "")
    .replace(/\s+\*+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  return {
    id: uid("item"),
    name: name || "Voce da completare",
    price,
    allergens,
    note: raw.includes("*") ? "Possibile prodotto surgelato" : "",
    producer: "",
    vintage: "",
    region: "",
    tags: [],
  };
}

function buildSectionsFromRows(rows: string[]): MenuSection[] {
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
      current = { id: uid("section"), title: "Portate", items: [] };
      sections.push(current);
    }

    current.items.push(parseMenuLine(row));
  }

  return sections.length
    ? sections
    : [{ id: uid("section"), title: "Portate", items: [parseMenuLine("Nuova voce")] }];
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
  const sections = Array.isArray(raw.sections)
    ? raw.sections
    : buildSectionsFromRows(Array.isArray(raw.items) ? raw.items : []);

  return {
    name: safeText(raw.name, 140) || "Nuova carta",
    kind: KIND_OPTIONS.some((item) => item.value === raw.kind) ? raw.kind! : "food",
    logoText: safeText(raw.logoText, 160),
    logoImage: safeText(raw.logoImage, 500_000),
    season: safeText(raw.season, 120),
    note: safeText(raw.note, 500),
    sections,
    sourceFileName: safeText(raw.sourceFileName, 180),
    savedAt: safeText(raw.savedAt, 80) || null,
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

  return {
    name:
      safeText(candidate?.title, 120) ||
      safeText(payload?.fileName, 120).replace(/\.[^.]+$/, "") ||
      "Nuova carta",
    kind: inferMenuKind(sourceText),
    logoText: "",
    logoImage: "",
    season: "",
    note: "Controlla voci, prezzi e allergeni prima di usare questa carta.",
    sections: buildSectionsFromRows(rows),
    sourceFileName: safeText(payload?.fileName, 180),
    savedAt: null,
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
  "rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-sm text-stone-950 placeholder:text-stone-500 outline-none shadow-inner focus:border-stone-500";
const FIELD_STRONG_CLASS =
  "rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-sm font-semibold text-stone-950 placeholder:text-stone-500 outline-none shadow-inner focus:border-stone-500";

export default function RestaurantMenuImportReviewPage() {
  const [draft, setDraft] = useState<MenuDraft>(() => buildDraftFromPayload(null));
  const [notice, setNotice] = useState("");
  const [manualMode, setManualMode] = useState(false);
  const [view, setView] = useState<"editor" | "preview">("editor");
  const [addSectionId, setAddSectionId] = useState<string | null>(null);
  const [newItem, setNewItem] = useState<Omit<MenuItem, "id">>(EMPTY_ITEM);

  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const savedDraft = readSavedDraft();
    const importPayload = readImportPayload();
    const nextManualMode = search.get("mode") === "manual";

    setManualMode(nextManualMode);
    setDraft(
      savedDraft && !importPayload
        ? savedDraft
        : buildDraftFromPayload(nextManualMode ? null : importPayload),
    );
  }, []);

  const itemCount = useMemo(
    () => draft.sections.reduce((total, section) => total + section.items.length, 0),
    [draft.sections],
  );
  const extraFields = extraFieldsForKind(draft.kind);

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

  function updateSection(sectionId: string, title: string) {
    updateDraft({
      sections: draft.sections.map((section) =>
        section.id === sectionId ? { ...section, title } : section,
      ),
    });
  }

  function addSection() {
    updateDraft({
      sections: [
        ...draft.sections,
        { id: uid("section"), title: "Nuova sezione", items: [] },
      ],
    });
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

  function updateItemExtraField(
    sectionId: string,
    itemId: string,
    key: ExtraFieldKey,
    value: string,
  ) {
    if (key === "producer") {
      updateItem(sectionId, itemId, { producer: value });
      return;
    }

    if (key === "vintage") {
      updateItem(sectionId, itemId, { vintage: value });
      return;
    }

    updateItem(sectionId, itemId, { region: value });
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
    setNewItem(EMPTY_ITEM);
  }

  function closeAddItem() {
    setAddSectionId(null);
    setNewItem(EMPTY_ITEM);
  }

  function addItemFromModal() {
    if (!addSectionId) return;

    const cleanName = safeText(newItem.name, 180);
    if (!cleanName) {
      setNotice("Scrivi almeno il nome della voce.");
      return;
    }

    updateDraft({
      sections: draft.sections.map((section) =>
        section.id === addSectionId
          ? {
              ...section,
              items: [
                ...section.items,
                {
                  ...newItem,
                  id: uid("item"),
                  name: cleanName,
                  price: safeText(newItem.price, 40),
                  note: safeText(newItem.note, 260),
                  producer: safeText(newItem.producer, 120),
                  vintage: safeText(newItem.vintage, 40),
                  region: safeText(newItem.region, 120),
                  tags: newItem.tags.map((tag) => safeText(tag, 40)).filter(Boolean),
                },
              ],
            }
          : section,
      ),
    });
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

  function toggleAllergen(sectionId: string, item: MenuItem, icon: string) {
    const next = item.allergens.includes(icon)
      ? item.allergens.filter((value) => value !== icon)
      : [...item.allergens, icon];
    updateItem(sectionId, item.id, { allergens: next });
  }

  function saveLocalDraft() {
    const nextDraft = { ...draft, savedAt: new Date().toISOString() };
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(nextDraft));
    setDraft(nextDraft);
    setNotice("Bozza salvata su questo dispositivo. Il salvataggio nel database arriva nello step dedicato.");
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

  const whatsappText = encodeURIComponent(
    `${draft.name}\n${draft.sections
      .map((section) =>
        [section.title, ...section.items.map((item) => `${item.name} ${item.price ? `${item.price} €` : ""}`)].join("\n"),
      )
      .join("\n\n")}`,
  );
  const mailSubject = encodeURIComponent(draft.name);
  const mailBody = whatsappText;

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(120,113,108,0.22),transparent_30%),linear-gradient(135deg,#e7e4de,#c9c3b8)] px-4 py-6 text-stone-950 md:px-8 print:bg-white">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/admin/menu"
            className="inline-flex items-center gap-2 rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-800 ring-1 ring-stone-300 transition hover:bg-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna al menu
          </Link>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setView(view === "editor" ? "preview" : "editor")}
              className="inline-flex items-center gap-2 rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-800 ring-1 ring-stone-300 transition hover:bg-white"
            >
              <Eye className="h-4 w-4" />
              {view === "editor" ? "Anteprima" : "Modifica"}
            </button>
            <button
              type="button"
              onClick={saveLocalDraft}
              className="inline-flex items-center gap-2 rounded-lg bg-stone-800 px-4 py-2 text-sm font-semibold text-stone-50 transition hover:bg-stone-700"
            >
              <Save className="h-4 w-4" />
              Salva bozza
            </button>
            <button
              type="button"
              onClick={cancelDraft}
              className="inline-flex items-center gap-2 rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" />
              Annulla
            </button>
            <button
              type="button"
              onClick={printDraft}
              className="inline-flex items-center gap-2 rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-800 ring-1 ring-stone-300 transition hover:bg-white"
            >
              <Printer className="h-4 w-4" />
              Stampa
            </button>
            <a
              href={`https://wa.me/?text=${whatsappText}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </a>
            <a
              href={`mailto:?subject=${mailSubject}&body=${mailBody}`}
              className="inline-flex items-center gap-2 rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-800 ring-1 ring-stone-300 transition hover:bg-white"
            >
              <Mail className="h-4 w-4" />
              Email
            </a>
          </div>
        </div>

        <section className="rounded-2xl bg-[linear-gradient(135deg,#11100e,#3d3933,#8b8173)] p-7 text-stone-50 shadow-sm ring-1 ring-stone-300/30 print:bg-white print:p-0 print:text-slate-950 print:shadow-none">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/14 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em]">
                <UtensilsCrossed className="h-3.5 w-3.5" />
                {manualMode ? "Nuova carta" : "Carta letta da Nora"}
              </div>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight md:text-5xl">
                {draft.name}
              </h1>
              <p className="mt-3 text-sm leading-6 text-white/78">
                {kindLabel(draft.kind)} · {itemCount} voci · controlla prezzi e allergeni.
              </p>
            </div>
            <div className="rounded-2xl bg-stone-50/10 px-5 py-4 text-right ring-1 ring-stone-100/20 print:bg-white print:ring-slate-200">
              <div className="text-xs uppercase tracking-[0.14em] text-white/60 print:text-slate-500">
                Intestazione
              </div>
              {draft.logoImage ? (
                <Image
                  src={draft.logoImage}
                  alt={draft.logoText || "Logo locale"}
                  width={160}
                  height={64}
                  unoptimized
                  className="ml-auto mt-2 max-h-16 max-w-40 rounded-lg object-contain"
                />
              ) : (
                <div className="mt-1 text-xl font-semibold">
                  {draft.logoText || "Logo / nome locale"}
                </div>
              )}
            </div>
          </div>
        </section>

        {notice ? (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900 print:hidden">
            {notice}
          </div>
        ) : null}

        {view === "editor" ? (
          <section className="mt-5 grid gap-5 lg:grid-cols-[260px_1fr] print:hidden">
            <aside className="h-fit rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <div className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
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
                      onClick={() => updateDraft({ kind: option.value })}
                      className={[
                        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition",
                        active
                          ? `bg-gradient-to-r ${option.tone} text-white`
                          : "bg-stone-100 text-stone-800 hover:bg-stone-200",
                      ].join(" ")}
                    >
                      <Icon className="h-4 w-4" />
                      {option.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={addSection}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-indigo-300 bg-indigo-50 px-3 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
              >
                <Plus className="h-4 w-4" />
                Aggiungi sezione
              </button>
            </aside>

            <div className="space-y-4">
              <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                <div className="grid gap-4 md:grid-cols-3">
                  <label className="text-sm font-semibold text-stone-700">
                    Nome carta
                    <input
                      value={draft.name}
                      onChange={(event) => updateDraft({ name: event.target.value })}
                      className={`mt-2 w-full ${FIELD_CLASS}`}
                    />
                  </label>
                  <label className="text-sm font-semibold text-stone-700">
                    Logo / locale
                    <input
                      value={draft.logoText}
                      onChange={(event) => updateDraft({ logoText: event.target.value })}
                      className={`mt-2 w-full ${FIELD_CLASS}`}
                    />
                  </label>
                  <label className="text-sm font-semibold text-stone-700">
                    Data / stagione
                    <input
                      value={draft.season}
                      onChange={(event) => updateDraft({ season: event.target.value })}
                      placeholder="Settembre 2025"
                      className={`mt-2 w-full ${FIELD_CLASS}`}
                    />
                  </label>
                </div>
                <label className="mt-4 block text-sm font-semibold text-stone-700">
                  Note visibili
                  <input
                    value={draft.note}
                    onChange={(event) => updateDraft({ note: event.target.value })}
                    className={`mt-2 w-full ${FIELD_CLASS}`}
                  />
                </label>
                <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-3">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <div className="text-sm font-semibold text-stone-800">
                        Logo da stampare
                      </div>
                      <div className="mt-1 text-xs text-stone-500">
                        Carica il logo del locale, oppure lascia solo il nome.
                      </div>
                    </div>
                    <label className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-stone-800 px-4 py-2 text-sm font-semibold text-stone-50 hover:bg-stone-700">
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
                    <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-white p-3 ring-1 ring-stone-200">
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
                        className="rounded-lg bg-stone-100 px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-200"
                      >
                        Rimuovi
                      </button>
                    </div>
                  ) : null}
                </div>
              </section>

              {draft.sections.map((section) => (
                <section
                  key={section.id}
                  className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <input
                      value={section.title}
                      onChange={(event) => updateSection(section.id, event.target.value)}
                      className={`min-w-[220px] flex-1 text-base ${FIELD_STRONG_CLASS}`}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openAddItem(section.id)}
                        className="inline-flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Plus className="h-4 w-4" />
                        Voce
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSection(section.id)}
                        className="inline-flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 space-y-3">
                    {section.items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-stone-300 bg-stone-100/70 p-3"
                      >
                        <div className="grid gap-3 md:grid-cols-[1fr_100px_auto]">
                          <input
                            value={item.name}
                            onChange={(event) =>
                              updateItem(section.id, item.id, { name: event.target.value })
                            }
                            className={FIELD_STRONG_CLASS}
                          />
                          <input
                            value={item.price}
                            onChange={(event) =>
                              updateItem(section.id, item.id, { price: event.target.value })
                            }
                            placeholder="€"
                            className={FIELD_STRONG_CLASS}
                          />
                          <button
                            type="button"
                            onClick={() => removeItem(section.id, item.id)}
                            className="rounded-lg bg-stone-100 px-3 py-2 text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <input
                          value={item.note}
                          onChange={(event) =>
                            updateItem(section.id, item.id, { note: event.target.value })
                          }
                          placeholder="Descrizione o nota"
                          className={`mt-2 w-full ${FIELD_CLASS}`}
                        />
                        <div
                          className={[
                            "mt-2 grid gap-2",
                            extraFields.length ? "md:grid-cols-4" : "md:grid-cols-1",
                          ].join(" ")}
                        >
                          {extraFields.map(([key, label]) => (
                            <input
                              key={`${item.id}:${key}`}
                              value={item[key]}
                              onChange={(event) =>
                                updateItemExtraField(section.id, item.id, key, event.target.value)
                              }
                              placeholder={label}
                              className={FIELD_CLASS}
                            />
                          ))}
                          <input
                            value={item.tags.join(", ")}
                            onChange={(event) =>
                              updateItem(section.id, item.id, {
                                tags: event.target.value
                                  .split(",")
                                  .map((tag) => safeText(tag, 40))
                                  .filter(Boolean),
                              })
                            }
                            placeholder="Tag"
                            className={FIELD_CLASS}
                          />
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {ALLERGENS.map((allergen) => {
                            const active = item.allergens.includes(allergen.icon);

                            return (
                              <button
                                key={`${item.id}:${allergen.icon}`}
                                type="button"
                                title={allergen.label}
                                onClick={() => toggleAllergen(section.id, item, allergen.icon)}
                                className={[
                                  "rounded-full px-2.5 py-1 text-sm ring-1 transition",
                                  active
                                    ? "bg-amber-100 text-amber-900 ring-amber-300"
                                    : "bg-white text-slate-400 ring-slate-200 hover:bg-slate-100",
                                ].join(" ")}
                              >
                                {allergen.icon}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </section>
        ) : (
          <section className="mx-auto mt-6 max-w-3xl rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200 print:mt-8 print:ring-0 print:shadow-none">
            <div className="rounded-2xl bg-gradient-to-br from-indigo-700 to-violet-700 p-7 text-white print:bg-white print:p-0 print:text-slate-950">
              <div className="text-xs uppercase tracking-[0.14em] opacity-70">
                {draft.logoText || "Ristorante"} {draft.season ? `· ${draft.season}` : ""}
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
              <h2 className="mt-2 text-3xl font-semibold">{draft.name}</h2>
              <p className="mt-2 text-sm opacity-80">{kindLabel(draft.kind)}</p>
              {draft.note ? <p className="mt-4 text-sm opacity-70">{draft.note}</p> : null}
            </div>

            <div className="mt-6 space-y-7">
              {draft.sections.map((section) => (
                <div key={`preview:${section.id}`}>
                  <h3 className="border-b border-slate-200 pb-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                    {section.title}
                  </h3>
                  <div className="mt-2 divide-y divide-slate-100">
                    {section.items.map((item) => (
                      <div
                        key={`preview:${item.id}`}
                        className="flex gap-4 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-slate-950">{item.name}</div>
                          {item.note ? (
                            <div className="mt-1 text-sm text-slate-500">{item.note}</div>
                          ) : null}
                          {(extraFields.length ? [item.producer, item.vintage, item.region] : [])
                            .filter(Boolean)
                            .length ? (
                            <div className="mt-1 text-xs font-medium uppercase tracking-[0.08em] text-slate-400">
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
                                  className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs text-indigo-700 ring-1 ring-indigo-100"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          ) : null}
                          {item.allergens.length ? (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {item.allergens.map((icon) => (
                                <span
                                  key={`${item.id}:preview:${icon}`}
                                  title={allergenLabel(icon)}
                                  className="rounded-full bg-amber-50 px-2 py-0.5 text-sm text-amber-900 ring-1 ring-amber-200"
                                >
                                  {icon}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                        <div className="whitespace-nowrap font-semibold text-indigo-700">
                          {item.price ? `${item.price} €` : ""}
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
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 print:hidden">
            <div className="w-full max-w-xl rounded-2xl bg-[#efebe4] p-6 shadow-2xl ring-1 ring-stone-300">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-stone-950">
                    Nuova voce
                  </h2>
                  <p className="mt-1 text-sm text-stone-600">
                    Aggiungi piatti, vini, cocktail o una voce personalizzata.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeAddItem}
                  className="rounded-lg bg-stone-200 px-3 py-2 text-sm font-semibold text-stone-800 hover:bg-stone-300"
                >
                  Chiudi
                </button>
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-[1fr_140px]">
                <label className="text-sm font-semibold text-stone-700">
                  Nome voce
                  <input
                    value={newItem.name}
                    onChange={(event) =>
                      setNewItem((current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }
                    placeholder="Es. Fregola allo scoglio"
                    className={`mt-2 w-full ${FIELD_CLASS}`}
                  />
                </label>
                <label className="text-sm font-semibold text-stone-700">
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

              <label className="mt-4 block text-sm font-semibold text-stone-700">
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

              {extraFields.length ? (
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  {extraFields.map(([key, label, placeholder]) => (
                    <label key={`modal:${key}`} className="text-sm font-semibold text-stone-700">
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

              <label className="mt-4 block text-sm font-semibold text-stone-700">
                Tag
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
                  placeholder="Pesce, Piccante, Vegano, Senza glutine"
                  className={`mt-2 w-full ${FIELD_CLASS}`}
                />
              </label>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {ALLERGENS.map((allergen) => {
                  const active = newItem.allergens.includes(allergen.icon);

                  return (
                    <button
                      key={`modal:${allergen.icon}`}
                      type="button"
                      title={allergen.label}
                      onClick={() =>
                        setNewItem((current) => ({
                          ...current,
                          allergens: active
                            ? current.allergens.filter((icon) => icon !== allergen.icon)
                            : [...current.allergens, allergen.icon],
                        }))
                      }
                      className={[
                        "rounded-full px-2.5 py-1 text-sm ring-1 transition",
                        active
                          ? "bg-amber-100 text-amber-900 ring-amber-300"
                          : "bg-stone-100 text-stone-500 ring-stone-300 hover:bg-stone-200",
                      ].join(" ")}
                    >
                      {allergen.icon}
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeAddItem}
                  className="rounded-lg bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-800 ring-1 ring-stone-300 hover:bg-stone-200"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  onClick={addItemFromModal}
                  className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-semibold text-stone-50 hover:bg-stone-700"
                >
                  Aggiungi
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
