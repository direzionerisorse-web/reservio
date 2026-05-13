"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  FileText,
  GlassWater,
  PenLine,
  Printer,
  Save,
  Send,
  UtensilsCrossed,
  Wine,
} from "lucide-react";

type MenuKind =
  | "food"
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
  warnings?: string[];
};

type MenuDraft = {
  name: string;
  kind: MenuKind;
  logoText: string;
  note: string;
  items: string[];
  sourceFileName: string;
  savedAt: string | null;
};

const IMPORT_STORAGE_KEY = "wepax:event-menu-import-review:v1";
const DRAFT_STORAGE_KEY = "wepax:restaurant-menu-draft:v1";

const KIND_OPTIONS: Array<{ value: MenuKind; label: string; icon: typeof UtensilsCrossed }> = [
  { value: "food", label: "Carta del locale", icon: UtensilsCrossed },
  { value: "wine", label: "Carta vini", icon: Wine },
  { value: "cocktail", label: "Cocktail", icon: GlassWater },
  { value: "beverage", label: "Bevande", icon: GlassWater },
  { value: "dessert", label: "Dessert", icon: FileText },
  { value: "price_list", label: "Listino", icon: ClipboardList },
  { value: "custom", label: "Personalizzato", icon: PenLine },
];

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

  if (text.includes("carta vini") || text.includes("wine")) return "wine";
  if (text.includes("cocktail") || text.includes("aperitivo")) return "cocktail";
  if (text.includes("caffetteria") || text.includes("bevande")) return "beverage";
  if (text.includes("dessert") || text.includes("dolci")) return "dessert";
  if (text.includes("listino") || text.includes("prezzi")) return "price_list";

  return "food";
}

function readImportPayload(): ImportReviewPayload | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(IMPORT_STORAGE_KEY);
    if (!raw) return null;

    return JSON.parse(raw) as ImportReviewPayload;
  } catch {
    return null;
  }
}

function readSavedDraft(): MenuDraft | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;

    return JSON.parse(raw) as MenuDraft;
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
  const items = (candidate?.previewItems ?? [])
    .map((item) => safeText(item, 220))
    .filter(Boolean);

  return {
    name:
      safeText(candidate?.title, 120) ||
      safeText(payload?.fileName, 120).replace(/\.[^.]+$/, "") ||
      "Nuova carta",
    kind: inferMenuKind(sourceText),
    logoText: "",
    note: "Bozza preparata da Nora. Controlla voci, prezzi e ordine prima di usarla.",
    items: items.length ? items : ["Nuova voce da completare"],
    sourceFileName: safeText(payload?.fileName, 180),
    savedAt: null,
  };
}

function kindLabel(kind: MenuKind) {
  return KIND_OPTIONS.find((item) => item.value === kind)?.label ?? "Carta";
}

export default function RestaurantMenuImportReviewPage() {
  const [draft, setDraft] = useState<MenuDraft>(() => buildDraftFromPayload(null));
  const [notice, setNotice] = useState("");
  const [manualMode, setManualMode] = useState(false);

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

  const rowsText = useMemo(() => draft.items.join("\n"), [draft.items]);

  function updateDraft(patch: Partial<MenuDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function updateRows(value: string) {
    updateDraft({
      items: value
        .split("\n")
        .map((item) => safeText(item, 220))
        .filter(Boolean),
    });
  }

  function saveLocalDraft() {
    const nextDraft = {
      ...draft,
      savedAt: new Date().toISOString(),
    };

    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(nextDraft));
    setDraft(nextDraft);
    setNotice("Bozza salvata su questo dispositivo. Non è ancora nel database del locale.");
  }

  function printDraft() {
    window.print();
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(20,184,166,0.24),transparent_30%),radial-gradient(circle_at_top_right,rgba(245,158,11,0.14),transparent_26%),#06110f] px-4 py-6 text-slate-100 md:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/admin/menu"
            className="inline-flex items-center gap-2 rounded-xl bg-white/[0.055] px-4 py-2 text-sm font-semibold text-slate-200 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09]"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna al menu
          </Link>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={saveLocalDraft}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200"
            >
              <Save className="h-4 w-4" />
              Salva bozza qui
            </button>
            <button
              type="button"
              onClick={printDraft}
              className="inline-flex items-center gap-2 rounded-xl bg-white/[0.055] px-4 py-2 text-sm font-semibold text-slate-200 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09]"
            >
              <Printer className="h-4 w-4" />
              Stampa
            </button>
          </div>
        </div>

        <section className="overflow-hidden rounded-3xl border border-teal-200/20 bg-[linear-gradient(135deg,rgba(8,47,73,0.95),rgba(20,83,45,0.88),rgba(69,26,3,0.75))] p-6 shadow-[0_30px_120px_rgba(0,0,0,0.35)] md:p-8 print:border-0 print:bg-white print:p-0 print:text-slate-950 print:shadow-none">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-cyan-100 ring-1 ring-cyan-300/18 print:hidden">
                <UtensilsCrossed className="h-3.5 w-3.5" />
                {manualMode ? "Nuova carta" : "Revisione carta"}
              </div>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white md:text-5xl print:text-4xl print:text-slate-950">
                {draft.name}
              </h1>
              <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-300 md:text-base print:text-slate-700">
                {kindLabel(draft.kind)} separata dai menu eventi. Controlla il
                contenuto prima di inviarla o stamparla.
              </p>
            </div>

            {draft.logoText ? (
              <div className="rounded-3xl border border-cyan-300/20 bg-cyan-300/[0.08] px-6 py-4 text-right print:border-slate-300 print:bg-white">
                <div className="text-xs uppercase tracking-[0.14em] text-cyan-100 print:text-slate-500">
                  Locale
                </div>
                <div className="mt-1 text-xl font-semibold text-white print:text-slate-950">
                  {draft.logoText}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {notice ? (
          <div className="mt-5 rounded-2xl border border-cyan-300/18 bg-cyan-300/[0.08] p-4 text-sm leading-6 text-cyan-50 print:hidden">
            {notice}
          </div>
        ) : null}

        <section className="mt-6 space-y-4 print:block">
          <section className="print:hidden">
            <div className="rounded-3xl border border-teal-200/15 bg-teal-50/[0.055] p-5">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">
                <PenLine className="h-3.5 w-3.5" />
                Dati carta
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <label className="block text-sm font-semibold text-slate-200">
                  Nome carta
                  <input
                    value={draft.name}
                    onChange={(event) => updateDraft({ name: event.target.value })}
                    className="mt-2 w-full rounded-2xl border border-white/[0.08] bg-black/20 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-300/35"
                  />
                </label>

                <label className="block text-sm font-semibold text-slate-200">
                  Intestazione
                  <input
                    value={draft.logoText}
                    onChange={(event) =>
                      updateDraft({ logoText: event.target.value })
                    }
                    placeholder="Nome locale o intestazione"
                    className="mt-2 w-full rounded-2xl border border-white/[0.08] bg-black/20 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-300/35"
                  />
                </label>
              </div>

              <div className="mt-4">
                <div className="text-sm font-semibold text-slate-200">
                  Tipo carta
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {KIND_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const active = draft.kind === option.value;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => updateDraft({ kind: option.value })}
                        className={[
                          "inline-flex items-center gap-2 rounded-2xl px-3 py-3 text-left text-xs font-semibold ring-1 transition",
                          active
                            ? "bg-amber-300/18 text-amber-50 ring-amber-200/35"
                            : "bg-white/[0.055] text-slate-200 ring-white/[0.09] hover:bg-teal-300/10",
                        ].join(" ")}
                      >
                        <Icon className="h-4 w-4" />
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="mt-4 block text-sm font-semibold text-slate-200">
                Note
                <textarea
                  value={draft.note}
                  onChange={(event) => updateDraft({ note: event.target.value })}
                  rows={4}
                  className="mt-2 w-full resize-none rounded-2xl border border-white/[0.08] bg-black/20 px-4 py-3 text-sm leading-6 text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-300/35"
                />
              </label>
            </div>

            <div className="mt-4 rounded-2xl border border-amber-200/20 bg-amber-300/[0.10] p-4 text-sm leading-6 text-amber-50">
              <Send className="mb-3 h-4 w-4" />
              Ora puoi correggere la carta e stamparla. Il salvataggio nel
              database del locale arriva nello step dedicato.
            </div>
          </section>

          <section className="rounded-3xl border border-teal-200/15 bg-slate-950/70 p-5 shadow-[0_20px_80px_rgba(0,0,0,0.28)] print:border-0 print:bg-white print:p-0">
            <div className="flex items-center justify-between gap-3 print:hidden">
              <div>
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">
                  <ClipboardList className="h-3.5 w-3.5" />
                  Modifica carta
                </div>
                <h2 className="mt-2 text-2xl font-semibold text-white">
                  Una voce per riga
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  Cambia parole, prezzi e ordine direttamente qui. Cancella le
                  righe che non vuoi tenere.
                </p>
              </div>
              {draft.savedAt ? (
                <span className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-xs font-semibold text-cyan-100 ring-1 ring-cyan-300/18">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Bozza salvata
                </span>
              ) : null}
            </div>

            <textarea
              value={rowsText}
              onChange={(event) => updateRows(event.target.value)}
              rows={24}
              placeholder={"Antipasti\nInsalata di polpo 14,00 €\nSauté di cozze 12,00 €"}
              className="mt-4 w-full resize-y rounded-2xl border border-teal-200/15 bg-[#07130f] px-4 py-3 text-base leading-8 text-teal-50 outline-none transition placeholder:text-slate-500 focus:border-amber-200/50 print:hidden"
            />

            <div className="hidden print:block">
              <h2 className="text-2xl font-semibold text-slate-950">
                {kindLabel(draft.kind)}
              </h2>
              {draft.note ? (
                <p className="mt-3 text-sm leading-6 text-slate-700">
                  {draft.note}
                </p>
              ) : null}
              <ul className="mt-6 space-y-3 text-base leading-7 text-slate-950">
                {draft.items.map((item) => (
                  <li
                    key={item}
                    className="border-b border-slate-200 pb-2"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}
