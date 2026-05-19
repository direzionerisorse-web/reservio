"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Save,
  UploadCloud,
} from "lucide-react";

type EventMenuImportReview = {
  ok?: boolean;
  answer?: string;
  summary?: string;
  found?: string[];
  missing?: string[];
  warnings?: string[];
  operationalAdvice?: string;
  error?: string;
};

type EventMenuImportClassification = {
  kind?: string;
  confidence?: "high" | "medium" | "low";
  reason?: string;
  suggestedUse?: string;
};

type EventMenuImportSourceFile = {
  id?: string;
  restaurantId?: string;
  storageBucket?: string;
  storagePath?: string;
  originalFileName?: string;
  mimeType?: string | null;
  sizeBytes?: number;
  purpose?: string;
  status?: string;
  expiresAt?: string | null;
};

type EventMenuImportDraft = {
  name?: string;
  target?: string;
  adultPrice?: number;
  childPrice?: number;
  missingFields?: string[];
  warnings?: string[];
  items?: string[];
  sections?: Array<{
    title?: string;
    items?: string[];
  }>;
};

type EventMenuReviewPageInstruction = {
  href?: string;
  localStorageKey?: string;
  localStorageValue?: string;
};

type EventMenuImportApiResponse = {
  ok?: boolean;
  importReady?: boolean;
  saved?: boolean;
  message?: string;
  error?: string;
sourceFile?: EventMenuImportSourceFile | null;
  parsed?: {
    fileName?: string;
    mimeType?: string;
    textLength?: number;
    pages?: number | null;
    sheets?: Array<{
      name?: string;
      rows?: number;
      textLength?: number;
    }>;
    warnings?: string[];
    error?: string | null;
  };
  classification?: EventMenuImportClassification;
  draft?: EventMenuImportDraft | null;
  review?: EventMenuImportReview;
  choiceCard?: unknown;
  choiceMeta?: unknown;
  split?: {
    ok?: boolean;
    strategy?: string;
    title?: string;
    subtitle?: string;
    candidatesCount?: number;
    warnings?: string[];
    answer?: string;
    error?: string | null;
    ui?: {
      groupsCount?: number;
      recommendedCount?: number;
    };
  } | null;
  reviewPage?: {
    payload?: unknown;
    instruction?: EventMenuReviewPageInstruction | null;
    choiceCard?: unknown;
  } | null;
};

type EventMenuImportUploaderProps = {
  restaurantId: string;
  context?: "event" | "restaurant";
};

type RestaurantMenuImportDestination = "public-card" | "new-card" | "draft-only";

type RestaurantMenuReadablePreviewSection = {
  title: string;
  items: string[];
};

type RestaurantMenuReviewCandidate = {
  title?: string;
  previewItems?: unknown[];
  missingFields?: unknown[];
  warnings?: unknown[];
};

type RestaurantMenuReviewPayload = {
  candidates?: RestaurantMenuReviewCandidate[];
  warnings?: unknown[];
};

function safeText(value: unknown) {
  return String(value || "").trim();
}

function formatEuro(value: unknown) {
  const n = Number(value);

  if (!Number.isFinite(n) || n <= 0) return "da confermare";

  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: n % 1 === 0 ? 0 : 2,
  }).format(n);
}

function kindLabel(kind: unknown) {
  switch (kind) {
    case "event_menu":
      return "Menu eventi";
    case "event_quote":
      return "Preventivo evento";
    case "wine_list":
      return "Carta vini";
    case "beverage_list":
      return "Listino bevande";
    case "price_list":
      return "Listino prezzi";
    case "excel_price_grid":
      return "Griglia Excel";
    case "generic_restaurant_doc":
      return "Documento operativo";
    case "unknown":
    default:
      return "Documento da controllare";
  }
}

function confidenceLabel(value: unknown) {
  if (value === "high") return "alta";
  if (value === "medium") return "media";
  if (value === "low") return "bassa";
  return "da verificare";
}

function readRestaurantReviewPayload(value: unknown): RestaurantMenuReviewPayload | null {
  if (!value || typeof value !== "object") return null;
  const payload = value as RestaurantMenuReviewPayload;
  return Array.isArray(payload.candidates) || Array.isArray(payload.warnings)
    ? payload
    : null;
}

function uniquePreviewItems(values: unknown[], max = 14) {
  const seen = new Set<string>();
  const output: string[] = [];

  for (const value of values) {
    const item = readableRestaurantPreviewItem(value);
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    output.push(item);
    if (output.length >= max) break;
  }

  return output;
}

function readableRestaurantPreviewItem(value: unknown) {
  return safeText(value)
    .slice(0, 260)
    .replace(/\s*[-–—]\s*Cantina:\s*/giu, " - ")
    .replace(/\s*;\s*(?:Uvaggio\/zona|Dettagli):\s*/giu, " - ")
    .replace(/\s*;\s*Abbinamento:\s*/giu, " - ")
    .replace(/\bAbbinamento:\s*/giu, "")
    .replace(/\bCantina:\s*/giu, "")
    .replace(/\b(?:Uvaggio\/zona|Dettagli):\s*/giu, "")
    .replace(/\s*;\s*/g, " - ")
    .replace(/\s+-\s+-\s+/g, " - ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function buildRestaurantReadablePreview(
  result: EventMenuImportApiResponse,
): {
  sections: RestaurantMenuReadablePreviewSection[];
  missing: string[];
  warnings: string[];
  shouldShowCheckNote: boolean;
} {
  const draft = result.draft ?? null;
  const payload = readRestaurantReviewPayload(result.reviewPage?.payload);
  const sectionsFromDraft = Array.isArray(draft?.sections)
    ? draft.sections
        .map((section) => ({
          title: safeText(section.title) || "Voci lette",
          items: uniquePreviewItems(section.items ?? [], 8),
        }))
        .filter((section) => section.items.length > 0)
        .slice(0, 4)
    : [];

  const sectionsFromPayload =
    !sectionsFromDraft.length && Array.isArray(payload?.candidates)
      ? payload.candidates
          .map((candidate) => ({
            title: safeText(candidate.title) || "Voci lette",
            items: uniquePreviewItems(candidate.previewItems ?? [], 8),
          }))
          .filter((section) => section.items.length > 0)
          .slice(0, 4)
      : [];

  const fallbackItems =
    !sectionsFromDraft.length && !sectionsFromPayload.length
      ? uniquePreviewItems(draft?.items ?? [], 12)
      : [];

  const sections = sectionsFromDraft.length
    ? sectionsFromDraft
    : sectionsFromPayload.length
      ? sectionsFromPayload
      : fallbackItems.length
        ? [{ title: "Voci lette", items: fallbackItems }]
        : [];

  const candidateMissing =
    payload?.candidates?.flatMap((candidate) => candidate.missingFields ?? []) ?? [];
  const candidateWarnings =
    payload?.candidates?.flatMap((candidate) => candidate.warnings ?? []) ?? [];
  const missing = uniquePreviewItems(
    [...(draft?.missingFields ?? []), ...candidateMissing],
    6,
  );
  const warnings = uniquePreviewItems(
    [
      ...(draft?.warnings ?? []),
      ...(result.review?.warnings ?? []),
      ...(payload?.warnings ?? []),
      ...candidateWarnings,
    ],
    6,
  );
  const shouldShowCheckNote =
    result.classification?.confidence === "low" ||
    missing.length > 0 ||
    warnings.length > 0;

  return { sections, missing, warnings, shouldShowCheckNote };
}

function RestaurantMenuImportDestinationCard({
  fileName,
  preview,
  instruction,
  onOpenReview,
  onKeepDraft,
  onDiscard,
}: {
  fileName: string;
  preview: ReturnType<typeof buildRestaurantReadablePreview>;
  instruction: EventMenuReviewPageInstruction;
  onOpenReview: (destination: RestaurantMenuImportDestination) => void;
  onKeepDraft: () => void;
  onDiscard: () => void;
}) {
  const canOpenReview = Boolean(
    instruction.href && instruction.localStorageKey && instruction.localStorageValue,
  );

  return (
    <div className="mt-4 rounded-xl border border-emerald-300/18 bg-emerald-300/[0.055] p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-emerald-100 ring-1 ring-emerald-300/20">
            <CheckCircle2 className="h-3.5 w-3.5" />
            File letto
          </div>

          <h3 className="mt-3 text-lg font-semibold text-slate-50">
            {fileName || "File importato"}
          </h3>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
            {preview.sections.length
              ? "Ho trovato queste voci da controllare."
              : "Non ho trovato voci menu leggibili. Prova con un PDF più pulito, un Excel o una foto più nitida."}
          </p>
        </div>
      </div>

      {preview.sections.length ? (
        <div className="mt-4 rounded-xl border border-white/[0.08] bg-black/18 p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm font-semibold text-slate-100">
              Prime voci lette
            </div>
            {preview.shouldShowCheckNote ? (
              <div className="inline-flex w-fit rounded-full bg-amber-300/10 px-2.5 py-1 text-xs font-semibold text-amber-100 ring-1 ring-amber-300/16">
                Da ricontrollare
              </div>
            ) : null}
          </div>

          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {preview.sections.map((section) => (
              <div
                key={`${section.title}:${section.items.slice(0, 2).join("|")}`}
                className="rounded-lg border border-white/[0.07] bg-white/[0.025] p-3"
              >
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  {section.title}
                </div>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
                  {section.items.slice(0, 6).map((item, index) => (
                    <li key={`${item}:${index}`} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-200/80" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {preview.missing.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {preview.missing.slice(0, 5).map((field) => (
                <span
                  key={field}
                  className="rounded-full bg-amber-200/10 px-2.5 py-1 text-xs text-amber-50 ring-1 ring-amber-200/15"
                >
                  {field}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <button
          type="button"
          disabled={!canOpenReview}
          onClick={() => onOpenReview("public-card")}
          className="rounded-xl border border-emerald-300/18 bg-black/18 p-4 text-left transition hover:bg-emerald-300/[0.08] disabled:cursor-not-allowed disabled:opacity-55"
        >
          <div className="text-sm font-semibold text-emerald-100">
            Aggiungi alla carta pubblica
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-400">
            Apri revisione per controllare le voci e prepararle per la carta.
          </p>
        </button>

        <button
          type="button"
          disabled={!canOpenReview}
          onClick={() => onOpenReview("new-card")}
          className="rounded-xl border border-cyan-300/18 bg-black/18 p-4 text-left transition hover:bg-cyan-300/[0.08] disabled:cursor-not-allowed disabled:opacity-55"
        >
          <div className="text-sm font-semibold text-cyan-100">
            Crea una nuova carta
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-400">
            Apri revisione e salvala come nuova carta.
          </p>
        </button>

        <div className="rounded-xl border border-amber-300/18 bg-black/18 p-4">
          <div className="text-sm font-semibold text-amber-100">
            Tieni solo come bozza
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-400">
            Tengo questa lettura pronta per la revisione. Puoi aprirla ora
            oppure scartarla.
          </p>

          <button
            type="button"
            disabled={!canOpenReview}
            onClick={onKeepDraft}
            className="mt-3 inline-flex rounded-lg bg-amber-300/12 px-3 py-2 text-xs font-semibold text-amber-100 ring-1 ring-amber-300/22 transition hover:bg-amber-300/18 disabled:cursor-not-allowed disabled:opacity-55"
          >
            Apri revisione
          </button>
        </div>

        <div className="rounded-xl border border-rose-300/18 bg-black/18 p-4">
          <div className="text-sm font-semibold text-rose-100">
            Scarta file
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-400">
            Elimina questa lettura dalla schermata e scegli un altro file.
          </p>

          <button
            type="button"
            onClick={onDiscard}
            className="mt-3 inline-flex rounded-lg bg-rose-300/12 px-3 py-2 text-xs font-semibold text-rose-100 ring-1 ring-rose-300/22 transition hover:bg-rose-300/18"
          >
            Scarta file
          </button>
        </div>
      </div>

      {!canOpenReview ? (
        <div className="mt-4 rounded-lg border border-amber-300/16 bg-amber-300/[0.055] p-3 text-sm text-amber-50">
          Ho letto il file, ma la revisione non e ancora pronta. Prova con un PDF piu pulito, un Excel o una foto piu nitida.
        </div>
      ) : null}
    </div>
  );
}

function ImportResultCard({
  result,
  restaurantId,
  allowEventSave,
  onSaved,
}: {
  result: EventMenuImportApiResponse;
  restaurantId: string;
  allowEventSave: boolean;
  onSaved: () => void;
}) {
  const review = result.review ?? {};
  const draft = result.draft ?? null;
  const classification = result.classification ?? {};
  const sourceFile = result.sourceFile ?? null;
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveNotice, setSaveNotice] = useState("");
  const warnings = [
    ...(result.parsed?.warnings ?? []),
    ...(review.warnings ?? []),
    ...(draft?.warnings ?? []),
  ].filter(Boolean);
  const found = Array.isArray(review.found)
    ? review.found.map((item) => safeText(item)).filter(Boolean)
    : [];
  const missing = Array.isArray(review.missing)
    ? review.missing.map((item) => safeText(item)).filter(Boolean)
    : [];

  async function attachSourceFileToMenu(menuId: string) {
    const fileId = safeText(sourceFile?.id);

    if (!fileId || !menuId) return;

    const attachRes = await fetch("/api/admin/restaurant-files/attach", {
      method: "POST",
      cache: "no-store",
      headers: {
        "content-type": "application/json",
        "x-restaurant-id": restaurantId,
      },
      body: JSON.stringify({
        fileId,
        linkedType: "event_menu",
        linkedId: menuId,
      }),
    });

    const attachPayload = (await attachRes.json().catch(() => null)) as
      | { ok?: boolean; error?: string }
      | null;

    if (!attachRes.ok || attachPayload?.ok === false) {
      throw new Error(
        safeText(attachPayload?.error) ||
          "Menu salvato, ma non sono riuscito a collegare il file originale.",
      );
    }
  }

  async function saveDraftToLibrary() {
    if (saveBusy) return;

    if (!restaurantId) {
      setSaveNotice("Seleziona prima il ristorante.");
      return;
    }

    if (!draft) {
      setSaveNotice("Non c’è una bozza menu da salvare.");
      return;
    }

    const items = Array.isArray(draft.items)
      ? draft.items.map((item) => safeText(item)).filter(Boolean)
      : [];

    if (!items.length) {
      setSaveNotice("Prima di salvare serve almeno una portata chiara.");
      return;
    }

    setSaveBusy(true);
    setSaveNotice("");

    try {
      const qp = new URLSearchParams();
      qp.set("restaurantId", restaurantId);

      const res = await fetch(`/api/admin/events/menus?${qp.toString()}`, {
        method: "POST",
        cache: "no-store",
        headers: {
          "content-type": "application/json",
          "x-restaurant-id": restaurantId,
        },
        body: JSON.stringify({
          name: safeText(draft.name) || "Menu importato da file",
          kind: "custom",
          target: safeText(draft.target) || "Evento su misura",
          adultPrice: Number(draft.adultPrice ?? 0) || 0,
          childPrice: Number(draft.childPrice ?? 0) || 0,
          sampleAdults: 20,
          sampleChildren: Number(draft.childPrice ?? 0) > 0 ? 5 : 0,
          notes:
            safeText(review.operationalAdvice) ||
            "Menu importato da file e rivisto dal ristorante.",
          items,
          source: "nora_import",
          sortOrder: 500,
          status: "active",
        }),
      });

      const payload = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string; menu?: { id?: string } | null }
        | null;

      if (!res.ok || payload?.ok === false) {
        throw new Error(
          safeText(payload?.error) || "Non sono riuscito a salvare il menu.",
        );
      }

      const savedMenuId = safeText(payload?.menu?.id);

      if (savedMenuId) {
        await attachSourceFileToMenu(savedMenuId);
      }

      setSaveNotice("Menu salvato nella libreria eventi.");
      onSaved();
    } catch (error) {
      setSaveNotice(
        error instanceof Error
          ? error.message
          : "Non sono riuscito a salvare il menu.",
      );
    } finally {
      setSaveBusy(false);
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-white/[0.08] bg-black/15 p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-emerald-100 ring-1 ring-emerald-300/20">
            <CheckCircle2 className="h-3.5 w-3.5" />
            File letto
          </div>

          <h3 className="mt-3 text-lg font-semibold text-slate-50">
            {safeText(result.parsed?.fileName) || "File importato"}
          </h3>

          <p className="mt-2 text-sm leading-6 text-slate-400">
            {safeText(review.summary) ||
              safeText(result.message) ||
              "Ho letto il file. Controlla la bozza prima di salvare."}
          </p>
        </div>

        <div className="rounded-lg border border-cyan-300/14 bg-cyan-300/[0.055] px-3 py-2 text-xs text-cyan-100">
          {kindLabel(classification.kind)} · affidabilità{" "}
          {confidenceLabel(classification.confidence)}
        </div>
      </div>

      {draft ? (
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] p-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Bozza
            </div>
            <div className="mt-1 text-sm font-semibold text-slate-100">
              {safeText(draft.name) || "Menu da file"}
            </div>
          </div>

          <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] p-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Prezzo adulto
            </div>
            <div className="mt-1 text-sm font-semibold text-slate-100">
              {formatEuro(draft.adultPrice)}
            </div>
          </div>

          <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] p-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              Prezzo bambino
            </div>
            <div className="mt-1 text-sm font-semibold text-slate-100">
              {formatEuro(draft.childPrice)}
            </div>
          </div>
        </div>
      ) : null}

      {(found.length || missing.length) ? (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {found.length ? (
            <div className="rounded-lg border border-emerald-300/16 bg-emerald-300/[0.045] p-3">
              <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-emerald-100">
                Cosa ho capito
              </div>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
                {found.slice(0, 6).map((item, index) => (
                  <li key={`${item}:${index}`} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-200/80" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {missing.length ? (
            <div className="rounded-lg border border-amber-300/16 bg-amber-300/[0.055] p-3">
              <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-amber-100">
                Da controllare
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {missing.slice(0, 8).map((field) => (
                  <span
                    key={field}
                    className="rounded-full bg-amber-200/10 px-2.5 py-1 text-xs text-amber-50 ring-1 ring-amber-200/15"
                  >
                    {field}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {Array.isArray(draft?.items) && draft.items.length ? (
        <div className="mt-4 rounded-lg border border-white/[0.07] bg-white/[0.025] p-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
            Prime portate lette
          </div>

          <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
            {draft.items.slice(0, 8).map((item, index) => (
              <li key={`${item}:${index}`} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-200/80" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {!missing.length && Array.isArray(draft?.missingFields) && draft.missingFields.length ? (
        <div className="mt-4 rounded-lg border border-amber-300/16 bg-amber-300/[0.055] p-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-amber-100">
            Da completare prima di salvare
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            {draft.missingFields.slice(0, 10).map((field) => (
              <span
                key={field}
                className="rounded-full bg-amber-200/10 px-2.5 py-1 text-xs text-amber-50 ring-1 ring-amber-200/15"
              >
                {field}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {warnings.length ? (
        <div className="mt-4 rounded-lg border border-white/[0.07] bg-white/[0.025] p-3">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
            <AlertTriangle className="h-3.5 w-3.5" />
            Attenzioni
          </div>

          <ul className="mt-2 space-y-1.5 text-sm text-slate-400">
            {warnings.slice(0, 8).map((warning, index) => (
              <li key={`${warning}:${index}`}>- {warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {safeText(review.operationalAdvice) ? (
        <div className="mt-4 rounded-lg border border-cyan-300/14 bg-cyan-300/[0.045] p-3 text-sm leading-6 text-cyan-50">
          <span className="font-semibold">Consiglio: </span>
          {review.operationalAdvice}
        </div>
      ) : null}
      {draft && allowEventSave ? (
        <div className="mt-4 flex flex-col gap-3 rounded-lg border border-emerald-300/16 bg-emerald-300/[0.055] p-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-sm font-semibold text-emerald-100">
              Vuoi salvarlo nella libreria eventi?
            </div>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Lo salvi come menu riutilizzabile per preventivi e prossimi eventi.
              Il file originale viene collegato al menu salvato.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              void saveDraftToLibrary();
            }}
            disabled={saveBusy}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-300/12 px-4 py-2 text-sm font-semibold text-emerald-100 ring-1 ring-emerald-300/22 transition hover:bg-emerald-300/18 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {saveBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saveBusy ? "Salvataggio..." : "Salva nella libreria eventi"}
          </button>
        </div>
      ) : null}

      {saveNotice ? (
        <div className="mt-3 rounded-lg border border-white/[0.07] bg-white/[0.025] p-3 text-sm text-slate-300">
          {saveNotice}
        </div>
      ) : null}
    </div>
  );
}

export function EventMenuImportUploader({
  restaurantId,
  context = "event",
}: EventMenuImportUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<EventMenuImportApiResponse | null>(null);
  const [restaurantReviewInstruction, setRestaurantReviewInstruction] =
    useState<EventMenuReviewPageInstruction | null>(null);
  const restaurantContext = context === "restaurant";

    function resetImportState() {
    setSelectedFile(null);
    setResult(null);
    setRestaurantReviewInstruction(null);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  function saveReviewInstruction(instruction: EventMenuReviewPageInstruction) {
    if (
      !instruction.href ||
      !instruction.localStorageKey ||
      !instruction.localStorageValue
    ) {
      setError("Revisione non pronta. Riprova a leggere il file.");
      return false;
    }

    window.localStorage.setItem(
      instruction.localStorageKey,
      instruction.localStorageValue,
    );

    return true;
  }

  function openRestaurantReview(destination: RestaurantMenuImportDestination) {
  const instruction = restaurantReviewInstruction;

  if (!instruction || !saveReviewInstruction(instruction)) return;

  const reviewHref = instruction.href;

  if (!reviewHref) {
    setError("Revisione non pronta. Riprova a leggere il file.");
    return;
  }

  const href = new URL(reviewHref, window.location.origin);
  href.searchParams.set("destination", destination);

  window.location.href = `${href.pathname}${href.search}`;
}

  async function uploadFile() {
    if (!restaurantId || busy) return;

    if (!selectedFile) {
      setError("Scegli prima un file menu, listino o preventivo.");
      return;
    }

    setBusy(true);
    setError("");
    setResult(null);
    setRestaurantReviewInstruction(null);

    try {
      const qp = new URLSearchParams();
      qp.set("restaurantId", restaurantId);

      const formData = new FormData();
      formData.set("file", selectedFile);
      formData.set("tone", "balanced");

      const endpoint = restaurantContext
        ? "/api/admin/menu/import"
        : "/api/admin/events/menus/import";
      const res = await fetch(`${endpoint}?${qp.toString()}`, {
        method: "POST",
        body: formData,
        headers: {
          "x-restaurant-id": restaurantId,
        },
        cache: "no-store",
      });

      const payload = (await res.json().catch(() => null)) as
        | EventMenuImportApiResponse
        | null;

      if (!payload) {
        throw new Error("Non riesco a leggere la risposta dell’import.");
      }

      if (!res.ok || payload.ok === false) {
        throw new Error(
          safeText(payload.error) ||
            safeText(payload.message) ||
            "Non riesco a leggere bene questo file.",
        );
      }

      const instruction = payload.reviewPage?.instruction;

      if (
        instruction?.href &&
        instruction.localStorageKey &&
        instruction.localStorageValue
      ) {
        if (restaurantContext) {
          setRestaurantReviewInstruction(instruction);
          setResult(payload);
          return;
        }

        window.localStorage.setItem(
          instruction.localStorageKey,
          instruction.localStorageValue,
        );

        window.location.href = instruction.href;
        return;
      }

      setResult(payload);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Import non riuscito.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-stone-700 bg-[#151512] p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-cyan-100 ring-1 ring-cyan-300/18">
            <UploadCloud className="h-3.5 w-3.5" />
            {restaurantContext ? "Leggi carta" : "Importa da file"}
          </div>

          <h2 className="mt-3 text-xl font-semibold tracking-tight text-slate-50">
            {restaurantContext
              ? "Da file a bozza da rivedere"
              : "Leggi un menu, un listino o un preventivo"}
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-400">
            {restaurantContext
              ? "Carica PDF, Word, Excel o TXT. Nora legge il file e apre una bozza: controlli, correggi e poi decidi cosa usare."
              : "Carica PDF, Word, Excel o TXT. Il file viene solo letto e preparato: non salvo nulla nella libreria finché non confermi."}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,text/plain,text/markdown"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setSelectedFile(file);
              setError("");
              setResult(null);
              setRestaurantReviewInstruction(null);
            }}
          />

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy || !restaurantId}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-white/[0.055] px-4 py-2 text-sm font-semibold text-slate-100 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <FileText className="h-4 w-4" />
            Scegli file
          </button>

          <button
            type="button"
            onClick={uploadFile}
            disabled={busy || !restaurantId || !selectedFile}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-300/12 px-4 py-2 text-sm font-semibold text-cyan-100 ring-1 ring-cyan-300/22 transition hover:bg-cyan-300/18 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ExternalLink className="h-4 w-4" />
            )}
                        {busy ? "Lettura..." : "Leggi file"}
          </button>
        </div>
      </div>

      {selectedFile ? (
        <div className="mt-4 rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2 text-sm text-slate-300">
          File scelto:{" "}
          <span className="font-semibold text-slate-100">
            {selectedFile.name}
          </span>
        </div>
      ) : null}

      {!restaurantId ? (
        <div className="mt-4 rounded-lg border border-amber-300/16 bg-amber-300/[0.055] p-3 text-sm text-amber-50">
          Seleziona prima il ristorante.
        </div>
      ) : null}

      {error ? (
        <div className="mt-4 rounded-lg border border-rose-300/16 bg-rose-300/[0.06] p-3 text-sm text-rose-100">
          {error}
        </div>
      ) : null}

      {restaurantContext && result ? (
        <RestaurantMenuImportDestinationCard
          fileName={safeText(result.parsed?.fileName) || safeText(selectedFile?.name)}
          preview={buildRestaurantReadablePreview(result)}
          instruction={
            restaurantReviewInstruction ||
            result.reviewPage?.instruction ||
            {}
          }
          onOpenReview={openRestaurantReview}
          onKeepDraft={() => openRestaurantReview("draft-only")}
          onDiscard={resetImportState}
        />
      ) : result ? (
        <ImportResultCard
          result={result}
          restaurantId={restaurantId}
          allowEventSave={!restaurantContext}
          onSaved={resetImportState}
        />
      ) : null}
    </section>
  );
}
