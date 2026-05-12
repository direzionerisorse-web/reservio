"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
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

type EventMenuImportDraft = {
  name?: string;
  target?: string;
  adultPrice?: number;
  childPrice?: number;
  missingFields?: string[];
  warnings?: string[];
  items?: string[];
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

function ImportResultCard({ result }: { result: EventMenuImportApiResponse }) {
  const review = result.review ?? {};
  const draft = result.draft ?? null;
  const classification = result.classification ?? {};
  const warnings = [
    ...(result.parsed?.warnings ?? []),
    ...(review.warnings ?? []),
    ...(draft?.warnings ?? []),
  ].filter(Boolean);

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

      {Array.isArray(draft?.missingFields) && draft.missingFields.length ? (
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
    </div>
  );
}

export function EventMenuImportUploader({
  restaurantId,
}: EventMenuImportUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<EventMenuImportApiResponse | null>(null);

  async function uploadFile() {
    if (!restaurantId || busy) return;

    if (!selectedFile) {
      setError("Scegli prima un file menu, listino o preventivo.");
      return;
    }

    setBusy(true);
    setError("");
    setResult(null);

    try {
      const qp = new URLSearchParams();
      qp.set("restaurantId", restaurantId);

      const formData = new FormData();
      formData.set("file", selectedFile);
      formData.set("tone", "balanced");

      const res = await fetch(
        `/api/admin/events/menus/import?${qp.toString()}`,
        {
          method: "POST",
          body: formData,
          headers: {
            "x-restaurant-id": restaurantId,
          },
          cache: "no-store",
        },
      );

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
    <section className="rounded-lg border border-cyan-300/14 bg-cyan-300/[0.045] p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-cyan-100 ring-1 ring-cyan-300/18">
            <UploadCloud className="h-3.5 w-3.5" />
            Importa da file
          </div>

          <h2 className="mt-3 text-xl font-semibold tracking-tight text-slate-50">
            Leggi un menu, un listino o un preventivo
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-400">
            Carica PDF, Word, Excel o TXT. Il file viene solo letto e preparato:
            non salvo nulla nella libreria finché non confermi.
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

      {result ? <ImportResultCard result={result} /> : null}
    </section>
  );
}