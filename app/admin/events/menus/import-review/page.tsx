"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRestaurantStore } from "@/lib/store";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeEuro,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FileSpreadsheet,
  Layers3,
  ListChecks,
  MessageCircle,
  PenLine,
  Save,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
  UtensilsCrossed,
  Wine,
} from "lucide-react";

type Confidence = "high" | "medium" | "low";

type ReviewAction =
  | "create_separate_menus"
  | "choose_which_to_save"
  | "merge_into_one_menu"
  | "keep_as_price_list"
  | "review_manually"
  | "cancel";

type ReviewCandidate = {
  id: string;
  title: string;
  subtitle: string;
  sourceSheetName: string;
  sourceGroupLabel: string;
  confidence: Confidence;
  rowCount: number;
  adultPrice: number;
  childPrice: number;
  target: string;
  previewItems: string[];
  missingFields: string[];
  warnings: string[];
  recommended: boolean;
  selected: boolean;
};

type ReviewSourceFile = {
  id: string;
  restaurantId: string;
  storageBucket: string;
  storagePath: string;
  originalFileName: string;
  mimeType: string | null;
  sizeBytes: number;
  purpose: string;
  status: string;
  expiresAt: string | null;
};

type ReviewPayload = {
  title: string;
  subtitle: string;
  fileName: string;
  sourceFile?: ReviewSourceFile | null;
  destination?: "event_menus" | "restaurant_menu";
  strategy:
    | "separate_menus"
    | "choose_menus"
    | "single_menu"
    | "price_list_only"
    | "manual_review";
  candidates: ReviewCandidate[];
  warnings: string[];
  actions: ReviewAction[];
  primaryAction: ReviewAction;
};

const STORAGE_KEY = "wepax:event-menu-import-review:v1";

const DEMO_PAYLOAD: ReviewPayload = {
  title: "Revisione file menu",
  subtitle:
    "Qui vedrai i menu trovati nel file prima di salvarli nella libreria eventi.",
  fileName: "Import menu evento.xlsx",
  strategy: "separate_menus",
  primaryAction: "choose_which_to_save",
  actions: [
    "choose_which_to_save",
    "create_separate_menus",
    "merge_into_one_menu",
    "keep_as_price_list",
    "review_manually",
    "cancel",
  ],
  warnings: [
    "Controlla sempre prezzi, bevande, torta e condizioni prima del salvataggio definitivo.",
  ],
  candidates: [
    {
      id: "menu-classico",
      title: "Menu Classico",
      subtitle: "Eventi di famiglia · adulto 55 € · bambino 30 € · 8 righe",
      sourceSheetName: "Pacchetti",
      sourceGroupLabel: "Classico",
      confidence: "high",
      rowCount: 8,
      adultPrice: 55,
      childPrice: 30,
      target: "Eventi di famiglia",
      previewItems: [
        "Antipasto misto della casa",
        "Bis di primi",
        "Secondo con contorno",
        "Torta finale",
      ],
      missingFields: ["acconto/caparra", "validità della proposta"],
      warnings: [],
      recommended: true,
      selected: true,
    },
    {
      id: "menu-premium",
      title: "Menu Premium",
      subtitle: "Eventi speciali · adulto 75 € · bambino 35 € · 10 righe",
      sourceSheetName: "Pacchetti",
      sourceGroupLabel: "Premium",
      confidence: "medium",
      rowCount: 10,
      adultPrice: 75,
      childPrice: 35,
      target: "Eventi speciali / clienti alto valore",
      previewItems: [
        "Entrée di benvenuto",
        "Antipasto servito",
        "Primo signature",
        "Secondo premium",
        "Dessert dedicato",
      ],
      missingFields: ["bevande incluse o escluse"],
      warnings: ["Controllare se le bevande sono comprese oppure a parte."],
      recommended: true,
      selected: true,
    },
    {
      id: "bevande-extra",
      title: "Bevande extra",
      subtitle: "Listino bevande · 12 righe",
      sourceSheetName: "Bevande",
      sourceGroupLabel: "Extra",
      confidence: "low",
      rowCount: 12,
      adultPrice: 0,
      childPrice: 0,
      target: "Listino di supporto",
      previewItems: ["Acqua", "Vino della casa", "Bibite", "Birra"],
      missingFields: ["prezzo adulto", "portate del menu"],
      warnings: [
        "Sembra più un listino di supporto che un menu eventi completo.",
      ],
      recommended: false,
      selected: false,
    },
  ],
};

function safeText(value: unknown, max = 500) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function formatEuro(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "Da confermare";

  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

function normalizeForContext(value: unknown) {
  return safeText(value, 2_000)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function textHasAny(value: unknown, hints: string[]) {
  const text = normalizeForContext(value);
  return hints.some((hint) => {
    const normalizedHint = normalizeForContext(hint);
    return normalizedHint ? text.includes(normalizedHint) : false;
  });
}

function candidateContextText(candidate: ReviewCandidate) {
  return [
    candidate.title,
    candidate.subtitle,
    candidate.target,
    candidate.sourceSheetName,
    candidate.sourceGroupLabel,
    ...candidate.previewItems,
    ...candidate.missingFields,
    ...candidate.warnings,
  ].join(" ");
}

function isLocalMenuCandidate(candidate: ReviewCandidate) {
  return textHasAny(candidateContextText(candidate), [
    "menu a la carte",
    "menu alla carta",
    "à la carte",
    "a la carte",
    "alla carta",
    "carta vini",
    "vini bianchi",
    "vini rossi",
    "cocktail",
    "drink",
    "aperitivi",
    "caffetteria",
    "listino",
    "servizio ristorante",
    "prezzi sulle singole voci",
  ]);
}

function isPriceListCandidate(candidate: ReviewCandidate) {
  return textHasAny(candidateContextText(candidate), [
    "listino",
    "base prezzi",
    "griglia prezzi",
    "prezzi sulle singole voci",
    "bevande extra",
  ]);
}

function isEventCandidate(candidate: ReviewCandidate) {
  return textHasAny(candidateContextText(candidate), [
    "evento",
    "eventi",
    "banchetto",
    "cerimonia",
    "comunione",
    "battesimo",
    "matrimonio",
    "compleanno",
    "cena aziendale",
    "pacchetto",
    "formula",
    "proposta evento",
    "quota unica evento",
    "adulti",
    "bambini",
  ]);
}

function isEventMenuSaveCandidate(candidate: ReviewCandidate) {
  return (
    isEventCandidate(candidate) &&
    !isLocalMenuCandidate(candidate) &&
    !isPriceListCandidate(candidate)
  );
}

function isSingleReviewPayload(payload: ReviewPayload) {
  return payload.strategy === "single_menu" || payload.candidates.length === 1;
}

function isMultiMenuPayload(payload: ReviewPayload) {
  return (
    payload.candidates.length > 1 &&
    (payload.strategy === "separate_menus" || payload.strategy === "choose_menus")
  );
}

function getReviewContext(payload: ReviewPayload) {
  const localCount = payload.candidates.filter(isLocalMenuCandidate).length;
  const priceListCount = payload.candidates.filter(isPriceListCandidate).length;
  const eventCount = payload.candidates.filter(isEventCandidate).length;
  const mostlyLocal =
    payload.destination === "restaurant_menu" ||
    (payload.candidates.length > 0 &&
      localCount >= Math.ceil(payload.candidates.length / 2));
  const mostlyPriceList =
    payload.strategy === "price_list_only" ||
    (payload.candidates.length > 0 &&
      priceListCount >= Math.ceil(payload.candidates.length / 2));

  if (mostlyLocal || mostlyPriceList) {
    return {
      badge: mostlyPriceList ? "Listino da controllare" : "Menu del locale da controllare",
      title: mostlyPriceList ? "Listino da rivedere" : "Carta del locale da rivedere",
      subtitle:
        "Questo file non sembra una proposta eventi completa. Controlla le voci e tienilo separato dai menu eventi.",
      statusTitle: mostlyPriceList ? "Materiale prezzi" : "Menu del locale",
      statusBody:
        "Non forzarlo nei menu eventi se è la carta del locale, una carta vini, cocktail o un listino.",
      saveCopy:
        "Salva nei menu eventi solo ciò che è davvero un pacchetto o una proposta evento.",
      nextMove:
        "Se è una carta del locale, mandala al Menu del Locale. Qui salva solo proposte evento pronte per un preventivo.",
      kind: "local_menu" as const,
    };
  }

  if (isMultiMenuPayload(payload)) {
    return {
      badge: "Revisione multipla",
      title: "Menu e pacchetti da scegliere",
      subtitle:
        "Nora ha trovato più bozze nel file. Seleziona solo quelle che vuoi portare nella libreria eventi.",
      statusTitle: "Più bozze trovate",
      statusBody:
        "Scegli quali menu o pacchetti salvare. I listini di supporto possono restare fuori.",
      saveCopy:
        "I menu selezionati verranno salvati nella libreria eventi solo quando confermi.",
      nextMove:
        "Scegli i pacchetti evento puliti. Lascia fuori listini, carte del locale e materiali non pronti.",
      kind: "multi_event" as const,
    };
  }

  if (isSingleReviewPayload(payload)) {
    return {
      badge: "Menu da controllare",
      title: "Menu da controllare",
      subtitle:
        "Nora ha letto il file. Controlla cosa tenere prima di salvare nella libreria eventi.",
      statusTitle: eventCount > 0 ? "Menu evento" : "Da verificare",
      statusBody:
        "Prima di salvare, controlla portate, prezzi, bevande e condizioni.",
      saveCopy:
        "Il menu selezionato verrà salvato nella libreria eventi solo quando confermi.",
      nextMove:
        "Controlla il menu e salvalo solo se è davvero una proposta evento riutilizzabile.",
      kind: "single_event" as const,
    };
  }

  return {
    badge: "Revisione file",
    title: payload.title,
    subtitle: payload.subtitle,
    statusTitle: "Da controllare",
    statusBody: "Controlla il contenuto prima di salvare.",
    saveCopy:
      "I menu selezionati verranno salvati nella libreria eventi solo quando confermi.",
    nextMove: "Scegli cosa salvare e lascia fuori ciò che non è un menu eventi.",
    kind: "generic" as const,
  };
}

function cleanedCheckItems(candidate: ReviewCandidate) {
  const isLocalMenu = isLocalMenuCandidate(candidate);
  const seen = new Set<string>();
  const output: string[] = [];

  for (const raw of [...candidate.missingFields, ...candidate.warnings]) {
    let item = safeText(raw, 180);
    const normalized = normalizeForContext(item);

    if (isLocalMenu) {
      if (
        normalized === "prezzo adulto" ||
        normalized === "prezzo bambino" ||
        normalized.includes("prezzo adulto da confermare") ||
        normalized.includes("prezzo bambino da confermare")
      ) {
        item = "Prezzi sulle singole voci da controllare";
      }
    }

    const key = normalizeForContext(item);
    if (!item || seen.has(key)) continue;

    seen.add(key);
    output.push(item);
  }

  return output;
}

function readablePreviewItem(value: unknown) {
  const text = safeText(value, 220);
  if (text.length <= 140) return text;

  return `${text.slice(0, 137).trim()}...`;
}

function confidenceLabel(confidence: Confidence) {
  if (confidence === "high") return "Buona lettura";
  if (confidence === "medium") return "Da rivedere";
  return "Incerta";
}

function confidenceClasses(confidence: Confidence) {
  if (confidence === "high") {
    return "border-emerald-300/20 bg-emerald-300/10 text-emerald-100";
  }

  if (confidence === "medium") {
    return "border-amber-300/20 bg-amber-300/10 text-amber-100";
  }

  return "border-rose-300/20 bg-rose-300/10 text-rose-100";
}

function actionLabel(action: ReviewAction) {
  switch (action) {
    case "create_separate_menus":
      return "Crea menu separati";
    case "choose_which_to_save":
      return "Salva selezionati";
    case "merge_into_one_menu":
      return "Unisci in un solo menu";
    case "keep_as_price_list":
      return "Non salvare questo file";
    case "review_manually":
      return "Rivedi manualmente";
    case "cancel":
      return "Annulla";
  }
}

function actionIcon(action: ReviewAction) {
  switch (action) {
    case "create_separate_menus":
      return <SplitSquareHorizontal className="h-4 w-4" />;
    case "choose_which_to_save":
      return <Save className="h-4 w-4" />;
    case "merge_into_one_menu":
      return <Layers3 className="h-4 w-4" />;
    case "keep_as_price_list":
      return <FileSpreadsheet className="h-4 w-4" />;
    case "review_manually":
      return <PenLine className="h-4 w-4" />;
    case "cancel":
      return <Trash2 className="h-4 w-4" />;
  }
}

function buildMenuPayloadFromCandidate(candidate: ReviewCandidate) {
  const items = candidate.previewItems
    .map((item) => safeText(item, 220))
    .filter(Boolean);

  const notes = [
    "Letto dal file e preparato per la revisione menu eventi.",
    `Origine: foglio "${candidate.sourceSheetName}", gruppo "${candidate.sourceGroupLabel}".`,
    candidate.missingFields.length
      ? `Da completare: ${candidate.missingFields.join(", ")}.`
      : "",
    candidate.warnings.length
      ? `Attenzioni: ${candidate.warnings.join(" ")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    name: candidate.title,
    kind: candidate.confidence === "high" ? "standard" : "custom",
    target: candidate.target || "Evento su misura",
    adultPrice: candidate.adultPrice,
    childPrice: candidate.childPrice,
    sampleAdults: 20,
    sampleChildren: candidate.childPrice > 0 ? 5 : 0,
    notes: notes || "Menu importato da file e rivisto dal ristorante.",
    items: items.length ? items : ["Voce menu da completare"],
    source: "nora_import",
    sortOrder: 500,
    status: "active",
  };
}

function normalizeSourceFile(value: unknown): ReviewSourceFile | null {
  if (!value || typeof value !== "object") return null;

  const row = value as Partial<ReviewSourceFile>;
  const id = safeText(row.id, 120);

  if (!id) return null;

  return {
    id,
    restaurantId: safeText(row.restaurantId, 120),
    storageBucket: safeText(row.storageBucket, 80),
    storagePath: safeText(row.storagePath, 600),
    originalFileName: safeText(row.originalFileName, 240),
    mimeType: safeText(row.mimeType, 160) || null,
    sizeBytes: Math.max(0, Number(row.sizeBytes ?? 0)),
    purpose: safeText(row.purpose, 80),
    status: safeText(row.status, 80),
    expiresAt: safeText(row.expiresAt, 80) || null,
  };
}

function normalizePayload(value: unknown): ReviewPayload | null {
  if (!value || typeof value !== "object") return null;

  const raw = value as Partial<ReviewPayload>;
  if (!Array.isArray(raw.candidates)) return null;

  const candidates = raw.candidates
    .map((candidate): ReviewCandidate | null => {
      if (!candidate || typeof candidate !== "object") return null;

      const row = candidate as Partial<ReviewCandidate>;
      const id = safeText(row.id, 120);
      const title = safeText(row.title, 160);

      if (!id || !title) return null;

      const confidence: Confidence =
        row.confidence === "high" || row.confidence === "medium"
          ? row.confidence
          : "low";

      return {
        id,
        title,
        subtitle: safeText(row.subtitle, 220),
        sourceSheetName: safeText(row.sourceSheetName, 120) || "Foglio",
        sourceGroupLabel: safeText(row.sourceGroupLabel, 120) || title,
        confidence,
        rowCount: Math.max(0, Math.round(Number(row.rowCount ?? 0))),
        adultPrice: Math.max(0, Number(row.adultPrice ?? 0)),
        childPrice: Math.max(0, Number(row.childPrice ?? 0)),
        target: safeText(row.target, 160) || "Evento su misura",
        previewItems: Array.isArray(row.previewItems)
          ? row.previewItems.map((item) => safeText(item, 180)).filter(Boolean)
          : [],
        missingFields: Array.isArray(row.missingFields)
          ? row.missingFields
              .map((field) => safeText(field, 120))
              .filter(Boolean)
          : [],
        warnings: Array.isArray(row.warnings)
          ? row.warnings.map((warning) => safeText(warning, 180)).filter(Boolean)
          : [],
        recommended: Boolean(row.recommended),
        selected: Boolean(row.selected),
      };
    })
    .filter((candidate): candidate is ReviewCandidate => candidate !== null)
    .map((candidate) =>
      isEventMenuSaveCandidate(candidate)
        ? candidate
        : { ...candidate, selected: false },
    );

  return {
    title: safeText(raw.title, 160) || "Revisione file menu",
    subtitle:
      safeText(raw.subtitle, 260) ||
      "Controlla il contenuto trovato prima di salvare.",
    fileName: safeText(raw.fileName, 180) || "File importato",
    sourceFile: normalizeSourceFile(
  (raw as Partial<ReviewPayload> & { sourceFile?: unknown }).sourceFile,
),
    destination:
      raw.destination === "restaurant_menu" || raw.destination === "event_menus"
        ? raw.destination
        : undefined,
    strategy: raw.strategy || "manual_review",
    primaryAction: raw.primaryAction || "choose_which_to_save",
    actions: Array.isArray(raw.actions)
      ? raw.actions
      : ["choose_which_to_save"],
    warnings: Array.isArray(raw.warnings)
      ? raw.warnings.map((warning) => safeText(warning, 220)).filter(Boolean)
      : [],
    candidates,
  };
}

function readReviewPayload(): ReviewPayload {
  if (typeof window === "undefined") return DEMO_PAYLOAD;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEMO_PAYLOAD;

    const parsed = JSON.parse(raw) as unknown;
    return normalizePayload(parsed) ?? DEMO_PAYLOAD;
  } catch {
    return DEMO_PAYLOAD;
  }
}

function saveReviewPayload(payload: ReviewPayload) {
  if (typeof window === "undefined") return;

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function CandidateCard({
  candidate,
  reviewKind,
  canSaveAsEvent,
  expanded,
  onToggleExpanded,
  onToggleSelected,
}: {
  candidate: ReviewCandidate;
  reviewKind: ReturnType<typeof getReviewContext>["kind"];
  canSaveAsEvent: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  onToggleSelected: () => void;
}) {
  const isLocalMenu =
    reviewKind === "local_menu" || isLocalMenuCandidate(candidate);
  const isSupportMaterial = !isLocalMenu && !canSaveAsEvent;
  const checkItems = cleanedCheckItems(candidate);
  const previewLimit =
    isLocalMenu || isSupportMaterial ? (expanded ? 36 : 18) : expanded ? 16 : 6;
  const candidateSubtitle = isLocalMenu
    ? `Carta del locale · prezzi sulle singole voci · ${candidate.previewItems.length} voci`
    : isSupportMaterial
      ? `Materiale da tenere fuori · ${candidate.previewItems.length} voci`
    : candidate.subtitle || candidate.target;

  return (
    <article
      className={[
        "overflow-hidden rounded-2xl border transition",
        candidate.selected
          ? "border-cyan-300/30 bg-cyan-300/[0.07] shadow-[0_18px_80px_rgba(34,211,238,0.08)]"
          : "border-white/[0.08] bg-white/[0.035]",
      ].join(" ")}
    >
      <div className="p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={[
                  "rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em]",
                  confidenceClasses(candidate.confidence),
                ].join(" ")}
              >
                {confidenceLabel(candidate.confidence)}
              </span>

              {candidate.recommended ? (
                <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-cyan-100">
                  Consigliato
                </span>
              ) : (
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                  Da valutare
                </span>
              )}
            </div>

            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">
              {candidate.title}
            </h2>

            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
              {candidateSubtitle}
            </p>

            <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-400">
              <span className="rounded-full bg-black/20 px-3 py-1 ring-1 ring-white/[0.06]">
                Foglio: {candidate.sourceSheetName}
              </span>
              <span className="rounded-full bg-black/20 px-3 py-1 ring-1 ring-white/[0.06]">
                Gruppo: {candidate.sourceGroupLabel}
              </span>
              <span className="rounded-full bg-black/20 px-3 py-1 ring-1 ring-white/[0.06]">
                {candidate.rowCount} righe
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            {isLocalMenu || isSupportMaterial ? (
              <span className="inline-flex items-center gap-2 rounded-xl bg-cyan-300/10 px-4 py-2 text-sm font-semibold text-cyan-100 ring-1 ring-cyan-300/20">
                {isLocalMenu ? (
                  <Wine className="h-4 w-4" />
                ) : (
                  <FileSpreadsheet className="h-4 w-4" />
                )}
                {isLocalMenu ? "Tieni separata" : "Tieni fuori"}
              </span>
            ) : (
              <button
                type="button"
                onClick={onToggleSelected}
                className={[
                  "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ring-1 transition",
                  candidate.selected
                    ? "bg-cyan-300/14 text-cyan-100 ring-cyan-300/25 hover:bg-cyan-300/20"
                    : "bg-white/[0.055] text-slate-200 ring-white/[0.09] hover:bg-white/[0.09]",
                ].join(" ")}
              >
                {candidate.selected ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <ListChecks className="h-4 w-4" />
                )}
                {candidate.selected ? "Selezionato" : "Seleziona"}
              </button>
            )}

            <button
              type="button"
              onClick={onToggleExpanded}
              className="inline-flex items-center gap-2 rounded-xl bg-white/[0.055] px-4 py-2 text-sm font-semibold text-slate-200 ring-1 ring-white/[0.09] transition hover:bg-white/[0.09]"
            >
              {expanded ? "Nascondi righe" : "Mostra righe"}
              <ChevronDown
                className={[
                  "h-4 w-4 transition",
                  expanded ? "rotate-180" : "",
                ].join(" ")}
              />
            </button>
          </div>
        </div>

        <div
          className={[
            "mt-5 grid gap-3",
            isLocalMenu || isSupportMaterial ? "md:grid-cols-2" : "md:grid-cols-3",
          ].join(" ")}
        >
          <div className="rounded-xl border border-white/[0.08] bg-black/15 p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              <BadgeEuro className="h-3.5 w-3.5" />
              {isLocalMenu || isSupportMaterial ? "Prezzi voci" : "Adulto"}
            </div>
            <div className="mt-2 text-lg font-semibold text-white">
              {isLocalMenu || isSupportMaterial
                ? "Da controllare prima di usarli"
                : formatEuro(candidate.adultPrice)}
            </div>
          </div>

          {!isLocalMenu && !isSupportMaterial ? (
            <div className="rounded-xl border border-white/[0.08] bg-black/15 p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                <BadgeEuro className="h-3.5 w-3.5" />
                Bambino
              </div>
              <div className="mt-2 text-lg font-semibold text-white">
                {formatEuro(candidate.childPrice)}
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-white/[0.08] bg-black/15 p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              <UtensilsCrossed className="h-3.5 w-3.5" />
              Uso
            </div>
            <div className="mt-2 text-sm font-semibold text-white">
              {candidate.target}
            </div>
          </div>
        </div>

        <div
          className={[
            "mt-5 grid gap-4",
            isLocalMenu ? "" : "lg:grid-cols-[1.2fr_0.8fr]",
          ].join(" ")}
        >
          <div className="rounded-xl border border-white/[0.08] bg-black/15 p-4">
            <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              <ClipboardList className="h-3.5 w-3.5" />
              {isLocalMenu || isSupportMaterial
                ? "Voci lette dal file"
                : "Prime voci trovate"}
            </div>

            {candidate.previewItems.length ? (
              <ul
                className={[
                  "space-y-2 text-slate-300",
                  isLocalMenu ? "text-[15px] leading-6" : "text-sm leading-5",
                ].join(" ")}
              >
                {candidate.previewItems
                  .slice(0, previewLimit)
                  .map((item) => (
                    <li key={`${candidate.id}:${item}`} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-200/80" />
                      <span>{readablePreviewItem(item)}</span>
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">
                Non ho trovato portate chiare in questa lettura.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-black/15 p-4">
            <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              <AlertTriangle className="h-3.5 w-3.5" />
              Da controllare
            </div>

            {checkItems.length ? (
              <ul className="space-y-2 text-sm leading-5 text-slate-300">
                {checkItems.slice(0, expanded ? 14 : 6).map((item) => (
                  <li
                    key={`${candidate.id}:warn:${item}`}
                    className="flex gap-2"
                  >
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-200/80" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">
                Nessun punto critico evidente nella prima lettura.
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function EventMenuImportReviewPage() {
  const restaurantId = useRestaurantStore((s: any) => {
    return (s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null) as string | null;
  });

  const rid = useMemo(() => safeText(restaurantId, 120), [restaurantId]);

  const [payload, setPayload] = useState<ReviewPayload>(DEMO_PAYLOAD);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState("");
  const [saveBusy, setSaveBusy] = useState(false);

  useEffect(() => {
    setPayload(readReviewPayload());
  }, []);

  useEffect(() => {
    saveReviewPayload(payload);
  }, [payload]);

  const selectedCandidates = useMemo(
    () => payload.candidates.filter((candidate) => candidate.selected),
    [payload.candidates],
  );

  const selectedEventCandidates = useMemo(
    () => selectedCandidates.filter(isEventMenuSaveCandidate),
    [selectedCandidates],
  );

  const recommendedCount = useMemo(
    () =>
      payload.candidates.filter(
        (candidate) =>
          candidate.recommended && isEventMenuSaveCandidate(candidate),
      ).length,
    [payload.candidates],
  );

  const reviewContext = useMemo(() => getReviewContext(payload), [payload]);
  const visibleActions = useMemo(() => {
    if (reviewContext.kind !== "local_menu") {
      return payload.actions.filter((action) => action !== "keep_as_price_list");
    }

    const localActions = payload.actions.filter((action) =>
      ["keep_as_price_list", "review_manually", "cancel"].includes(action),
    );

    return localActions.length
      ? localActions
      : (["keep_as_price_list", "review_manually", "cancel"] as ReviewAction[]);
  }, [payload.actions, reviewContext.kind]);
  const payloadWarnings = useMemo(() => {
    if (reviewContext.kind !== "local_menu") return payload.warnings;

    return payload.warnings.filter((warning) => {
      const normalized = normalizeForContext(warning);
      return !normalized.includes("salvataggio definitivo resta manuale");
    });
  }, [payload.warnings, reviewContext.kind]);

  function updateCandidates(
    updater: (candidates: ReviewCandidate[]) => ReviewCandidate[],
  ) {
    setPayload((current) => ({
      ...current,
      candidates: updater(current.candidates),
    }));
  }

  function toggleSelected(id: string) {
    updateCandidates((candidates) =>
      candidates.map((candidate) =>
        candidate.id === id
          ? {
              ...candidate,
              selected: isEventMenuSaveCandidate(candidate)
                ? !candidate.selected
                : false,
            }
          : candidate,
      ),
    );
  }

  function toggleExpanded(id: string) {
    setExpandedIds((current) => {
      const next = new Set(current);

      if (next.has(id)) next.delete(id);
      else next.add(id);

      return next;
    });
  }

  function selectRecommended() {
    updateCandidates((candidates) =>
      candidates.map((candidate) => ({
        ...candidate,
        selected: candidate.recommended && isEventMenuSaveCandidate(candidate),
      })),
    );
    setNotice("Ho selezionato solo le proposte evento consigliate.");
  }

  function selectAll() {
    updateCandidates((candidates) =>
      candidates.map((candidate) => ({
        ...candidate,
        selected: isEventMenuSaveCandidate(candidate),
      })),
    );
    setNotice("Ho selezionato solo le proposte evento salvabili.");
  }

  function clearSelection() {
    updateCandidates((candidates) =>
      candidates.map((candidate) => ({
        ...candidate,
        selected: false,
      })),
    );
    setNotice("Selezione svuotata.");
  }

  async function saveSelectedMenus() {
    if (saveBusy) return;

    if (!rid) {
      setNotice("Seleziona prima il ristorante.");
      return;
    }

    if (!selectedEventCandidates.length) {
      setNotice("Seleziona almeno una proposta evento prima di salvare.");
      return;
    }

    setSaveBusy(true);
    setNotice("");

    try {
      const qp = new URLSearchParams();
      qp.set("restaurantId", rid);

      let savedCount = 0;

      for (const candidate of selectedEventCandidates) {
        const res = await fetch(`/api/admin/events/menus?${qp.toString()}`, {
          method: "POST",
          cache: "no-store",
          headers: {
            "content-type": "application/json",
            "x-restaurant-id": rid,
          },
          body: JSON.stringify(buildMenuPayloadFromCandidate(candidate)),
        });

        const response = (await res.json().catch(() => null)) as
  | { ok?: boolean; error?: string; menu?: { id?: string } | null }
  | null;

        if (!res.ok || response?.ok === false) {
          throw new Error(
            safeText(response?.error) ||
              `Non sono riuscito a salvare "${candidate.title}".`,
          );
        }

        const savedMenuId = safeText(response?.menu?.id, 120);

if (payload.sourceFile?.id && savedMenuId) {
  const attachRes = await fetch("/api/admin/restaurant-files/attach", {
    method: "POST",
    cache: "no-store",
    headers: {
      "content-type": "application/json",
      "x-restaurant-id": rid,
    },
    body: JSON.stringify({
      fileId: payload.sourceFile.id,
      linkedType: "event_menu",
      linkedId: savedMenuId,
    }),
  });

  const attachResponse = (await attachRes.json().catch(() => null)) as
    | { ok?: boolean; error?: string }
    | null;

  if (!attachRes.ok || attachResponse?.ok === false) {
    throw new Error(
      safeText(attachResponse?.error) ||
        `Menu salvato, ma non sono riuscito a collegare il file originale.`,
    );
  }
}

        savedCount += 1;
      }

      if (typeof window !== "undefined") {
        window.localStorage.removeItem(STORAGE_KEY);
      }

      setNotice(
        savedCount === 1
          ? "Menu salvato nella libreria eventi."
          : `${savedCount} menu salvati nella libreria eventi.`,
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Non sono riuscito a salvare i menu selezionati.",
      );
    } finally {
      setSaveBusy(false);
    }
  }

  async function handleAction(action: ReviewAction) {
    switch (action) {
      case "choose_which_to_save":
      case "create_separate_menus":
        await saveSelectedMenus();
        return;
      case "merge_into_one_menu":
        setNotice(
          "Per unirli in un solo menu conviene prima controllare portate e prezzi: questa azione resta in revisione manuale.",
        );
        return;
      case "keep_as_price_list":
        setNotice(
          "Lo tengo come materiale prezzi da rivedere. Non viene salvato come menu eventi.",
        );
        return;
      case "review_manually":
        setNotice(
          "Rivedi le proposte selezionando solo quelle pulite. Quando sono pronte, salvale nella libreria eventi.",
        );
        return;
      case "cancel":
        clearSelection();
        setNotice("Lettura annullata. Non è stato salvato nulla.");
        return;
    }
  }

  if (reviewContext.kind === "local_menu") {
    return (
      <main className="min-h-screen bg-[#05070d] px-4 py-6 text-slate-100 md:px-8">
        <div className="mx-auto max-w-5xl">
          <Link
            href="/admin/events/menus"
            className="inline-flex items-center gap-2 rounded-xl bg-white/[0.055] px-4 py-2 text-sm font-semibold text-slate-200 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09]"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna ai menu eventi
          </Link>

          <section className="mt-5 rounded-3xl border border-white/[0.08] bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.16),transparent_34%),linear-gradient(135deg,rgba(15,23,42,0.98),rgba(2,6,23,0.96))] p-6 shadow-[0_30px_120px_rgba(0,0,0,0.35)] md:p-8">
            <div className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-cyan-100 ring-1 ring-cyan-300/18">
              <Wine className="h-3.5 w-3.5" />
              Carta del locale
            </div>

            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white md:text-5xl">
              Questo file non va nei menu eventi
            </h1>

            <p className="mt-4 max-w-3xl text-base leading-7 text-slate-300">
              Sembra una carta del locale, un listino, una carta vini o un
              menu alla carta. Aprila nel Menu del Locale, modifica le righe e
              tienila separata dalle proposte evento.
            </p>

            <div className="mt-6 rounded-2xl border border-white/[0.08] bg-black/20 p-4">
              <div className="text-sm font-semibold text-white">
                File letto: {payload.fileName}
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                Ho trovato {payload.candidates[0]?.previewItems.length ?? 0} voci.
                Nella pagina giusta puoi correggere parole, prezzi e ordine.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/admin/menu/import-review"
                className="inline-flex items-center gap-2 rounded-2xl bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200"
              >
                <PenLine className="h-4 w-4" />
                Modifica nel Menu del Locale
              </Link>

              <Link
                href="/admin/menu"
                className="inline-flex items-center gap-2 rounded-2xl bg-white/[0.055] px-5 py-3 text-sm font-semibold text-slate-200 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09]"
              >
                <UtensilsCrossed className="h-4 w-4" />
                Vai alle carte del locale
              </Link>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#05070d] px-4 py-6 text-slate-100 md:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/events/menus"
            className="inline-flex items-center gap-2 rounded-xl bg-white/[0.055] px-4 py-2 text-sm font-semibold text-slate-200 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09]"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna ai menu eventi
          </Link>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={selectRecommended}
              disabled={saveBusy}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-300/12 px-4 py-2 text-sm font-semibold text-cyan-100 ring-1 ring-cyan-300/22 transition hover:bg-cyan-300/18 disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Sparkles className="h-4 w-4" />
              Seleziona consigliati
            </button>

            <button
              type="button"
              onClick={selectAll}
              disabled={saveBusy}
              className="inline-flex items-center gap-2 rounded-xl bg-white/[0.055] px-4 py-2 text-sm font-semibold text-slate-200 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-55"
            >
              <ListChecks className="h-4 w-4" />
              Seleziona tutto
            </button>

            <button
              type="button"
              onClick={clearSelection}
              disabled={saveBusy}
              className="inline-flex items-center gap-2 rounded-xl bg-white/[0.055] px-4 py-2 text-sm font-semibold text-slate-200 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Trash2 className="h-4 w-4" />
              Svuota
            </button>
          </div>
        </div>

        <section className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.16),transparent_34%),linear-gradient(135deg,rgba(15,23,42,0.98),rgba(2,6,23,0.96))] p-6 shadow-[0_30px_120px_rgba(0,0,0,0.35)] md:p-8">
          <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-cyan-100 ring-1 ring-cyan-300/18">
                <FileSpreadsheet className="h-3.5 w-3.5" />
                {reviewContext.badge}
              </div>

              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white md:text-5xl">
                {reviewContext.title}
              </h1>

              <p className="mt-4 max-w-3xl text-base leading-7 text-slate-400">
                {reviewContext.subtitle}
              </p>

              <div className="mt-5 flex flex-wrap gap-2 text-xs text-slate-400">
                <span className="rounded-full bg-black/20 px-3 py-1 ring-1 ring-white/[0.06]">
  File: {payload.fileName}
</span>

{payload.sourceFile?.id ? (
  <span className="rounded-full bg-emerald-300/10 px-3 py-1 text-emerald-100 ring-1 ring-emerald-300/18">
    Allegato tracciato
  </span>
) : null}
                <span className="rounded-full bg-black/20 px-3 py-1 ring-1 ring-white/[0.06]">
                  Trovati: {payload.candidates.length}
                </span>
                <span className="rounded-full bg-black/20 px-3 py-1 ring-1 ring-white/[0.06]">
                  Consigliate: {recommendedCount}
                </span>
                <span className="rounded-full bg-black/20 px-3 py-1 ring-1 ring-white/[0.06]">
                  Selezionate: {selectedEventCandidates.length}
                </span>
              </div>
            </div>

            <div className="grid min-w-[260px] gap-3 sm:grid-cols-2 xl:grid-cols-1">
              <div className="rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.07] p-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-cyan-100">
                  <UtensilsCrossed className="h-3.5 w-3.5" />
                  Da salvare
                </div>
                <div className="mt-2 text-3xl font-semibold text-white">
                  {selectedEventCandidates.length}
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {reviewContext.saveCopy}
                </p>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-black/15 p-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  <Wine className="h-3.5 w-3.5" />
                  Stato
                </div>
                <div className="mt-2 text-lg font-semibold text-white">
                  {reviewContext.statusTitle}
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {reviewContext.statusBody}
                </p>
              </div>
            </div>
          </div>

          {payloadWarnings.length ? (
            <div className="mt-6 rounded-2xl border border-amber-300/18 bg-amber-300/[0.08] p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-100" />
                <div>
                  <div className="text-sm font-semibold text-amber-100">
                    Da controllare prima del salvataggio
                  </div>
                  <ul className="mt-2 space-y-1 text-sm leading-6 text-amber-50/80">
                    {payloadWarnings.slice(0, 8).map((warning) => (
                      <li key={warning}>• {warning}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : null}

          {notice ? (
            <div className="mt-6 rounded-2xl border border-cyan-300/18 bg-cyan-300/[0.08] p-4 text-sm leading-6 text-cyan-50">
              {notice}
            </div>
          ) : null}
        </section>

        <section className="mt-6 grid gap-4 xl:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            {payload.candidates.map((candidate) => (
              <CandidateCard
                key={candidate.id}
                candidate={candidate}
                reviewKind={reviewContext.kind}
                canSaveAsEvent={isEventMenuSaveCandidate(candidate)}
                expanded={expandedIds.has(candidate.id)}
                onToggleExpanded={() => toggleExpanded(candidate.id)}
                onToggleSelected={() => toggleSelected(candidate.id)}
              />
            ))}
          </div>

          <aside className="h-fit rounded-3xl border border-white/[0.08] bg-white/[0.035] p-5 xl:sticky xl:top-6">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">
              <MessageCircle className="h-3.5 w-3.5" />
              Prossima mossa
            </div>

            <h2 className="mt-2 text-xl font-semibold text-white">
              Cosa vuoi fare?
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-400">
              {reviewContext.nextMove}
            </p>

            <div className="mt-5 space-y-2">
              {visibleActions.map((action) => (
                <button
                  key={action}
                  type="button"
                  onClick={() => {
                    void handleAction(action);
                  }}
                  disabled={saveBusy}
                  className={[
                    "flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-sm font-semibold ring-1 transition disabled:cursor-not-allowed disabled:opacity-55",
                    action === "cancel"
                      ? "bg-rose-300/10 text-rose-100 ring-rose-300/20 hover:bg-rose-300/15"
                      : action === payload.primaryAction
                        ? "bg-cyan-300/12 text-cyan-100 ring-cyan-300/22 hover:bg-cyan-300/18"
                        : "bg-white/[0.055] text-slate-200 ring-white/[0.08] hover:bg-white/[0.09]",
                  ].join(" ")}
                >
                  <span className="inline-flex items-center gap-2">
                    {actionIcon(action)}
                    {saveBusy &&
                    (action === "choose_which_to_save" ||
                      action === "create_separate_menus")
                      ? "Salvataggio..."
                      : actionLabel(action)}
                  </span>

                  {action === payload.primaryAction ? (
                    <span className="rounded-full bg-cyan-300/12 px-2 py-0.5 text-[10px] uppercase tracking-[0.08em] text-cyan-100">
                      Consigliata
                    </span>
                  ) : null}
                </button>
              ))}
            </div>

            <div className="mt-5 rounded-2xl border border-white/[0.08] bg-black/15 p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                <ClipboardList className="h-3.5 w-3.5" />
                Selezionate
              </div>

              {selectedEventCandidates.length ? (
                <ul className="mt-3 space-y-2 text-sm text-slate-300">
                  {selectedEventCandidates.slice(0, 8).map((candidate) => (
                    <li key={`selected:${candidate.id}`} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-200/80" />
                      <span>{candidate.title}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-500">
                  Nessuna proposta evento selezionata.
                </p>
              )}
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}
