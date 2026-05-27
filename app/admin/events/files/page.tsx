// app/admin/events/files/page.tsx
"use client";

import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileType,
  FolderOpen,
  Link2,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";

import { useRestaurantStore } from "@/lib/store";

type RestaurantFilesApiResponse = {
  ok?: boolean;
  files?: RestaurantFile[];
  count?: number;
  error?: string;
};

type RestaurantFileDownloadResponse = {
  ok?: boolean;
  url?: string | null;
  expiresIn?: number;
  file?: {
    id?: string;
    originalFileName?: string;
    mimeType?: string | null;
    status?: string;
  } | null;
  error?: string;
};

type RestaurantFileCleanupItem = {
  id: string;
  restaurantId?: string | null;
  originalFileName: string;
  action: "would_delete" | "deleted" | "failed";
  error: string | null;
};

type RestaurantFileCleanupResponse = {
  ok?: boolean;
  dryRun?: boolean;
  found?: number;
  deleted?: number;
  failed?: number;
  items?: RestaurantFileCleanupItem[];
  error?: string;
};

type RestaurantFileStatus = "temporary" | "attached" | "archived" | "deleted";

type RestaurantFile = {
  id: string;
  restaurantId: string;
  storageBucket: string;
  storagePath: string;
  originalFileName: string;
  mimeType: string | null;
  sizeBytes: number;
  purpose: string;
  status: RestaurantFileStatus | string;
  linkedType: string | null;
  linkedId: string | null;
  source: string;
  notes: string;
  meta: unknown;
  uploadedBy: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  expiresAt: string | null;
  deletedAt: string | null;
};

type FileStatusFilter =
  | "all"
  | "temporary"
  | "attached"
  | "archived"
  | "deleted";

type RestaurantStoreShape = {
  restaurantId?: string | null;
  restaurant_id?: string | null;
  selectedRestaurantId?: string | null;
  selectedRestaurant?: {
    id?: string | null;
  } | null;
};

const STATUS_FILTERS: {
  key: FileStatusFilter;
  label: string;
  helper: string;
}[] = [
  {
    key: "all",
    label: "Tutti",
    helper: "Allegati attivi",
  },
  {
    key: "temporary",
    label: "Temporanei",
    helper: "Da collegare",
  },
  {
    key: "attached",
    label: "Collegati",
    helper: "Già agganciati",
  },
  {
    key: "archived",
    label: "Archiviati",
    helper: "Conservati",
  },
  {
    key: "deleted",
    label: "Eliminati",
    helper: "Solo registro",
  },
];

function safeText(value: unknown, max = 500) {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .trim()
    .slice(0, Math.max(0, max));
}

function formatDateTime(value: string | null) {
  if (!value) return "Non indicata";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Non indicata";

  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatFileSize(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "Peso non indicato";

  const units = ["B", "KB", "MB", "GB"];
  let size = value;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size = size / 1024;
    unitIndex += 1;
  }

  const rounded = size >= 10 ? Math.round(size) : Math.round(size * 10) / 10;

  return `${rounded.toLocaleString("it-IT")} ${units[unitIndex]}`;
}

function statusLabel(status: string) {
  switch (status) {
    case "temporary":
      return "Da collegare";
    case "attached":
      return "Collegato";
    case "archived":
      return "Archiviato";
    case "deleted":
      return "Eliminato";
    default:
      return "Da verificare";
  }
}

function statusClassName(status: string) {
  switch (status) {
    case "temporary":
      return "bg-amber-300/10 text-amber-100 ring-amber-300/20";
    case "attached":
      return "bg-emerald-300/10 text-emerald-100 ring-emerald-300/20";
    case "archived":
      return "bg-slate-300/10 text-slate-200 ring-slate-300/15";
    case "deleted":
      return "bg-rose-300/10 text-rose-100 ring-rose-300/20";
    default:
      return "bg-white/[0.055] text-slate-200 ring-white/10";
  }
}

function purposeLabel(purpose: string) {
  switch (purpose) {
    case "event_menu_import":
      return "Import menu eventi";
    case "event_menu_source":
      return "Origine menu evento";
    case "event_quote_source":
      return "Origine preventivo";
    case "event_attachment":
      return "Allegato evento";
    case "customer_attachment":
      return "Allegato cliente";
    case "operational_document":
      return "Documento operativo";
    case "price_list":
      return "Listino prezzi";
    case "wine_list":
      return "Carta vini";
    case "beverage_list":
      return "Lista bevande";
    case "other":
      return "Altro";
    default:
      return "Documento ristorante";
  }
}

function linkedTypeLabel(linkedType: string | null) {
  switch (linkedType) {
    case "event_menu":
      return "Menu evento";
    case "event_inquiry":
      return "Richiesta evento";
    case "event_quote":
      return "Preventivo";
    case "reservation":
      return "Prenotazione";
    case "customer":
      return "Cliente";
    case "operational_doc":
      return "Documento operativo";
    default:
      return "";
  }
}

function mimeLabel(file: RestaurantFile) {
  const mime = safeText(file.mimeType).toLowerCase();
  const name = safeText(file.originalFileName).toLowerCase();

  if (mime.includes("pdf") || name.endsWith(".pdf")) return "PDF";
  if (mime.includes("word") || name.endsWith(".docx")) return "Word";
  if (
    mime.includes("spreadsheet") ||
    mime.includes("excel") ||
    name.endsWith(".xlsx") ||
    name.endsWith(".xls")
  ) {
    return "Excel";
  }
  if (mime.includes("csv") || name.endsWith(".csv")) return "CSV";
  if (mime.includes("image") || /\.(png|jpg|jpeg|webp)$/i.test(name)) {
    return "Immagine";
  }
  if (mime.includes("text") || name.endsWith(".txt") || name.endsWith(".md")) {
    return "Testo";
  }

  return "File";
}

function fileIcon(file: RestaurantFile) {
  const label = mimeLabel(file);

  if (label === "PDF" || label === "Word" || label === "Testo") {
    return <FileText className="h-5 w-5" />;
  }

  if (label === "Excel" || label === "CSV") {
    return <FileSpreadsheet className="h-5 w-5" />;
  }

  if (label === "Immagine") {
    return <FileImage className="h-5 w-5" />;
  }

  if (file.status === "archived") {
    return <FileArchive className="h-5 w-5" />;
  }

  return <FileType className="h-5 w-5" />;
}

function isExpiringSoon(file: RestaurantFile) {
  if (file.status !== "temporary" || !file.expiresAt) return false;

  const expires = new Date(file.expiresAt).getTime();
  if (Number.isNaN(expires)) return false;

  const diffMs = expires - Date.now();
  const threeDaysMs = 3 * 24 * 60 * 60 * 1000;

  return diffMs > 0 && diffMs <= threeDaysMs;
}

function isExpired(file: RestaurantFile) {
  if (file.status !== "temporary" || !file.expiresAt) return false;

  const expires = new Date(file.expiresAt).getTime();
  if (Number.isNaN(expires)) return false;

  return expires <= Date.now();
}

function buildLinkedLabel(file: RestaurantFile) {
  const type = linkedTypeLabel(file.linkedType);

  if (!type || !file.linkedId) {
    return "Non collegato";
  }

  return type;
}

function canOpenFile(file: RestaurantFile) {
  return file.status !== "deleted" && !file.deletedAt;
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.075] bg-white/[0.035] p-4">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
        {icon}
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold text-slate-50">{value}</div>
    </div>
  );
}

function EmptyState({
  title,
  text,
  loading,
}: {
  title: string;
  text: string;
  loading?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.075] bg-white/[0.025] p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-300/10 text-cyan-100 ring-1 ring-cyan-300/20">
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <FolderOpen className="h-5 w-5" />
        )}
      </div>
      <h2 className="mt-4 text-lg font-semibold text-slate-50">{title}</h2>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-400">
        {text}
      </p>
    </div>
  );
}

function FileCard({
  file,
  opening,
  onOpenFile,
}: {
  file: RestaurantFile;
  opening: boolean;
  onOpenFile: (file: RestaurantFile) => void;
}) {
  const expired = isExpired(file);
  const expiringSoon = isExpiringSoon(file);
  const linkedLabel = buildLinkedLabel(file);
  const openAllowed = canOpenFile(file);

  return (
    <article className="rounded-2xl border border-white/[0.075] bg-white/[0.03] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.22)] transition hover:border-white/15 hover:bg-white/[0.045]">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-300/10 text-cyan-100 ring-1 ring-cyan-300/20">
            {fileIcon(file)}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="max-w-full truncate text-base font-semibold text-slate-50">
                {file.originalFileName || "File senza nome"}
              </h2>
              <span
                className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ring-1 ${statusClassName(
                  file.status,
                )}`}
              >
                {statusLabel(file.status)}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
              <span>{mimeLabel(file)}</span>
              <span>{formatFileSize(file.sizeBytes)}</span>
              <span>{purposeLabel(file.purpose)}</span>
            </div>

            {file.notes ? (
              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
                {file.notes}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpenFile(file)}
                disabled={!openAllowed || opening}
                className={[
                  "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold ring-1 transition",
                  openAllowed
                    ? "bg-cyan-300/12 text-cyan-100 ring-cyan-300/24 hover:bg-cyan-300/18"
                    : "cursor-not-allowed bg-white/[0.035] text-slate-500 ring-white/[0.06]",
                  opening ? "cursor-wait opacity-75" : "",
                ].join(" ")}
              >
                {opening ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ExternalLink className="h-4 w-4" />
                )}
                {opening ? "Apro file..." : "Apri file"}
              </button>

              {!openAllowed ? (
                <span className="inline-flex items-center rounded-2xl bg-rose-300/10 px-3 py-2 text-xs font-medium text-rose-100 ring-1 ring-rose-300/18">
                  File non più disponibile
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="grid gap-2 text-sm text-slate-300 sm:grid-cols-2 lg:min-w-[360px]">
          <div className="rounded-xl border border-white/[0.06] bg-black/10 p-3">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              <CalendarClock className="h-3.5 w-3.5" />
              Caricato
            </div>
            <div className="mt-1 text-slate-200">
              {formatDateTime(file.createdAt)}
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-black/10 p-3">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              <Link2 className="h-3.5 w-3.5" />
              Collegamento
            </div>
            <div className="mt-1 text-slate-200">{linkedLabel}</div>
          </div>

          <div
            className={[
              "rounded-xl border p-3 sm:col-span-2",
              expired
                ? "border-rose-300/20 bg-rose-300/[0.06]"
                : expiringSoon
                  ? "border-amber-300/20 bg-amber-300/[0.06]"
                  : "border-white/[0.06] bg-black/10",
            ].join(" ")}
          >
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              <Clock3 className="h-3.5 w-3.5" />
              Scadenza temporaneo
            </div>
            <div className="mt-1 text-slate-200">
              {file.status === "temporary"
                ? formatDateTime(file.expiresAt)
                : "Non prevista"}
            </div>

            {expired ? (
              <div className="mt-2 text-xs font-medium text-rose-100">
                Temporaneo scaduto. Potrà essere pulito dal prossimo passaggio.
              </div>
            ) : null}

            {!expired && expiringSoon ? (
              <div className="mt-2 text-xs font-medium text-amber-100">
                Scade a breve. Meglio collegarlo o pulirlo.
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function EventFilesPage() {
  const restaurantId = useRestaurantStore((state: RestaurantStoreShape) => {
    return (
      state?.restaurantId ||
      state?.restaurant_id ||
      state?.selectedRestaurantId ||
      state?.selectedRestaurant?.id ||
      null
    );
  });

  const rid = useMemo(() => safeText(restaurantId, 120), [restaurantId]);

  const [files, setFiles] = useState<RestaurantFile[]>([]);
  const [count, setCount] = useState(0);
  const [statusFilter, setStatusFilter] = useState<FileStatusFilter>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [openingFileId, setOpeningFileId] = useState("");
  const [cleanupLoading, setCleanupLoading] = useState<"dry" | "run" | "">("");
  const [cleanupResult, setCleanupResult] =
    useState<RestaurantFileCleanupResponse | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const visibleFiles = useMemo(() => files, [files]);

  const temporaryCount = useMemo(
    () => files.filter((file) => file.status === "temporary").length,
    [files],
  );

  const attachedCount = useMemo(
    () => files.filter((file) => file.status === "attached").length,
    [files],
  );

  const expiredTemporaryCount = useMemo(
    () => files.filter((file) => isExpired(file)).length,
    [files],
  );

  async function loadFiles() {
    if (!rid) {
      setFiles([]);
      setCount(0);
      setError("");
      setNotice("Seleziona un ristorante per vedere gli allegati.");
      return;
    }

    setLoading(true);
    setError("");
    setNotice("");

    try {
      const qp = new URLSearchParams();
      qp.set("restaurantId", rid);
      qp.set("limit", "120");

      if (statusFilter !== "all") {
        qp.set("status", statusFilter);
      }

      const cleanSearch = safeText(search, 120);
      if (cleanSearch) {
        qp.set("search", cleanSearch);
      }

      const res = await fetch(`/api/admin/restaurant-files?${qp.toString()}`, {
        method: "GET",
        cache: "no-store",
        headers: {
          "x-restaurant-id": rid,
        },
      });

      const payload = (await res.json().catch(() => null)) as
        | RestaurantFilesApiResponse
        | null;

      if (!res.ok || payload?.ok === false) {
        throw new Error(
          safeText(payload?.error) || "Allegati non disponibili.",
        );
      }

      const nextFiles = Array.isArray(payload?.files) ? payload.files : [];

      setFiles(nextFiles);
      setCount(Number(payload?.count ?? nextFiles.length) || 0);

      if (!nextFiles.length) {
        setNotice("Non ci sono allegati per questo filtro.");
      }
    } catch (err) {
      setFiles([]);
      setCount(0);
      setError(
        err instanceof Error
          ? err.message
          : "Non riesco a leggere gli allegati.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function openFile(file: RestaurantFile) {
    if (!rid || openingFileId) return;

    if (!canOpenFile(file)) {
      setError("Questo file non è più disponibile.");
      setNotice("");
      return;
    }

    setOpeningFileId(file.id);
    setError("");
    setNotice("");

    try {
      const qp = new URLSearchParams();
      qp.set("restaurantId", rid);
      qp.set("fileId", file.id);

      const res = await fetch(
        `/api/admin/restaurant-files/download?${qp.toString()}`,
        {
          method: "GET",
          cache: "no-store",
          headers: {
            "x-restaurant-id": rid,
          },
        },
      );

      const payload = (await res.json().catch(() => null)) as
        | RestaurantFileDownloadResponse
        | null;

      if (!res.ok || payload?.ok === false || !payload?.url) {
        throw new Error(
          safeText(payload?.error) || "Non riesco ad aprire questo file.",
        );
      }

      window.open(payload.url, "_blank", "noopener,noreferrer");
      setNotice("File aperto in una nuova scheda.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Apertura file non riuscita.",
      );
      setNotice("");
    } finally {
      setOpeningFileId("");
    }
  }

  async function runCleanup(dryRun: boolean) {
    if (!rid || cleanupLoading) return;

    setCleanupLoading(dryRun ? "dry" : "run");
    setCleanupResult(null);
    setError("");
    setNotice("");

    try {
      const res = await fetch("/api/admin/restaurant-files/cleanup", {
        method: "POST",
        cache: "no-store",
        headers: {
          "content-type": "application/json",
          "x-restaurant-id": rid,
        },
        body: JSON.stringify({
          restaurantId: rid,
          limit: 80,
          dryRun,
        }),
      });

      const payload = (await res.json().catch(() => null)) as
        | RestaurantFileCleanupResponse
        | null;

      if (!res.ok) {
        throw new Error(
          safeText(payload?.error) || "Pulizia file non disponibile.",
        );
      }

      setCleanupResult(payload);

      if (dryRun) {
        setNotice(
          Number(payload?.found || 0) > 0
            ? `Trovati ${payload?.found} file temporanei scaduti.`
            : "Non ci sono file temporanei scaduti da pulire.",
        );
      } else {
        setNotice(
          `Pulizia completata: ${payload?.deleted || 0} file eliminati, ${
            payload?.failed || 0
          } non riusciti.`,
        );
        await loadFiles();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Pulizia file non riuscita.",
      );
      setNotice("");
    } finally {
      setCleanupLoading("");
    }
  }

  useEffect(() => {
    void loadFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rid, statusFilter]);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void loadFiles();
  }

  return (
    <main className="min-h-screen bg-[#070b12] text-slate-100">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="rounded-3xl border border-white/[0.075] bg-[radial-gradient(circle_at_top_left,rgba(103,232,249,0.14),transparent_34%),linear-gradient(135deg,rgba(15,23,42,0.96),rgba(2,6,23,0.96))] p-5 shadow-[0_20px_80px_rgba(0,0,0,0.35)]">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <Link
                href="/admin/events"
                className="inline-flex items-center gap-2 rounded-full bg-white/[0.055] px-3 py-1.5 text-xs font-semibold text-slate-300 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Torna agli eventi
              </Link>

              <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-cyan-100 ring-1 ring-cyan-300/20">
                <FolderOpen className="h-3.5 w-3.5" />
                Allegati eventi
              </div>

              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Libreria allegati
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
                Qui trovi i file caricati per menu eventi, preventivi, listini e
                documenti operativi. Puoi aprire il file originale con accesso
                sicuro, senza rendere pubblico l’archivio.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:w-[520px]">
              <StatCard
                label="Allegati"
                value={String(count)}
                icon={<FolderOpen className="h-3.5 w-3.5" />}
              />
              <StatCard
                label="Collegati"
                value={String(attachedCount)}
                icon={<CheckCircle2 className="h-3.5 w-3.5" />}
              />
              <StatCard
                label="Da pulire"
                value={String(expiredTemporaryCount)}
                icon={<Trash2 className="h-3.5 w-3.5" />}
              />
            </div>
          </div>
        </header>

        <section className="rounded-3xl border border-white/[0.075] bg-white/[0.03] p-4">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap gap-2">
              {STATUS_FILTERS.map((filter) => {
                const active = statusFilter === filter.key;

                return (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={() => setStatusFilter(filter.key)}
                    className={[
                      "rounded-2xl px-4 py-3 text-left ring-1 transition",
                      active
                        ? "bg-cyan-300/12 text-cyan-50 ring-cyan-300/25"
                        : "bg-white/[0.035] text-slate-300 ring-white/[0.075] hover:bg-white/[0.06]",
                    ].join(" ")}
                  >
                    <div className="text-sm font-semibold">{filter.label}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {filter.helper}
                    </div>
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="flex w-full flex-col gap-2 sm:flex-row xl:max-w-xl"
            >
              <label className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Cerca per nome, note o utilizzo"
                  className="w-full rounded-2xl border border-white/10 bg-black/15 py-3 pl-10 pr-4 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-300/35"
                />
              </label>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-cyan-300/12 px-4 py-3 text-sm font-semibold text-cyan-100 ring-1 ring-cyan-300/24 transition hover:bg-cyan-300/18 disabled:cursor-not-allowed disabled:opacity-55"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Cerca
              </button>

              <button
                type="button"
                onClick={() => void loadFiles()}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white/[0.055] px-4 py-3 text-sm font-semibold text-slate-200 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-55"
              >
                <RefreshCw
                  className={["h-4 w-4", loading ? "animate-spin" : ""].join(
                    " ",
                  )}
                />
                Aggiorna
              </button>
            </form>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-white/[0.06] bg-black/10 p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                <Clock3 className="h-3.5 w-3.5" />
                Temporanei
              </div>
              <div className="mt-2 text-xl font-semibold text-slate-50">
                {temporaryCount}
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                File letti ma non ancora collegati a un menu, evento o
                preventivo.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.06] bg-black/10 p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5" />
                Collegati
              </div>
              <div className="mt-2 text-xl font-semibold text-slate-50">
                {attachedCount}
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Allegati già agganciati a una voce operativa del ristorante.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.06] bg-black/10 p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                <UtensilsCrossed className="h-3.5 w-3.5" />
                Menu e preventivi
              </div>
              <div className="mt-2 text-xl font-semibold text-slate-50">
                {
                  files.filter((file) =>
                    [
                      "event_menu_import",
                      "event_menu_source",
                      "event_quote_source",
                    ].includes(file.purpose),
                  ).length
                }
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                File collegati al lavoro su menu eventi e preventivi.
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-white/[0.06] bg-black/10 p-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  <Trash2 className="h-3.5 w-3.5" />
                  Pulizia temporanei
                </div>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
                  Controlla i file temporanei scaduti e, se serve, elimina solo
                  quelli non collegati. I file collegati, archiviati o già
                  eliminati non vengono toccati.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => void runCleanup(true)}
                  disabled={!rid || Boolean(cleanupLoading)}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white/[0.055] px-4 py-3 text-sm font-semibold text-slate-200 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {cleanupLoading === "dry" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  Controlla scaduti
                </button>

                <button
                  type="button"
                  onClick={() => void runCleanup(false)}
                  disabled={!rid || Boolean(cleanupLoading)}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-300/12 px-4 py-3 text-sm font-semibold text-rose-100 ring-1 ring-rose-300/24 transition hover:bg-rose-300/18 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {cleanupLoading === "run" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                  Pulisci scaduti
                </button>
              </div>
            </div>

            {cleanupResult ? (
              <div className="mt-4 rounded-2xl border border-white/[0.06] bg-white/[0.03] p-4">
                <div className="grid gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                      Trovati
                    </div>
                    <div className="mt-1 text-lg font-semibold text-slate-50">
                      {cleanupResult.found || 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                      Eliminati
                    </div>
                    <div className="mt-1 text-lg font-semibold text-emerald-100">
                      {cleanupResult.deleted || 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                      Non riusciti
                    </div>
                    <div className="mt-1 text-lg font-semibold text-rose-100">
                      {cleanupResult.failed || 0}
                    </div>
                  </div>
                </div>

                {cleanupResult.items?.length ? (
                  <div className="mt-4 space-y-2">
                    {cleanupResult.items.slice(0, 8).map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col gap-1 rounded-xl border border-white/[0.05] bg-black/10 px-3 py-2 text-xs text-slate-300 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <span className="truncate">
                          {item.originalFileName || item.id}
                        </span>
                        <span
                          className={
                            item.action === "failed"
                              ? "font-medium text-rose-100"
                              : item.action === "deleted"
                                ? "font-medium text-emerald-100"
                                : "font-medium text-slate-400"
                          }
                        >
                          {item.action === "would_delete"
                            ? "Da eliminare"
                            : item.action === "deleted"
                              ? "Eliminato"
                              : item.error || "Non riuscito"}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>

        {error ? (
          <section className="rounded-2xl border border-rose-300/18 bg-rose-300/[0.06] p-4 text-sm text-rose-100">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <div className="font-semibold">Operazione non riuscita</div>
                <div className="mt-1 text-rose-100/80">{error}</div>
              </div>
            </div>
          </section>
        ) : null}

        {notice && !error ? (
          <section className="rounded-2xl border border-white/[0.075] bg-white/[0.035] p-4 text-sm text-slate-300">
            {notice}
          </section>
        ) : null}

        {loading && !visibleFiles.length ? (
          <EmptyState
            loading
            title="Sto leggendo gli allegati"
            text="Controllo i file collegati al ristorante e preparo la lista."
          />
        ) : null}

        {!loading && !visibleFiles.length && !error ? (
          <EmptyState
            title="Nessun allegato trovato"
            text="Quando importerai menu, preventivi, listini o documenti operativi, li vedrai qui in ordine cronologico."
          />
        ) : null}

        {visibleFiles.length ? (
          <section className="space-y-3">
            {visibleFiles.map((file) => (
              <FileCard
                key={file.id}
                file={file}
                opening={openingFileId === file.id}
                onOpenFile={openFile}
              />
            ))}
          </section>
        ) : null}

        <section className="rounded-3xl border border-cyan-300/12 bg-cyan-300/[0.045] p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-cyan-100 ring-1 ring-cyan-300/20">
                <Archive className="h-3.5 w-3.5" />
                Archivio protetto
              </div>
              <h2 className="mt-3 text-xl font-semibold text-slate-50">
                File originali sempre tracciati
              </h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
                Ogni apertura passa da un collegamento sicuro e temporaneo. Il
                file resta nell’archivio privato del ristorante e non diventa un
                documento pubblico.
              </p>
            </div>

            <Link
              href="/admin/events/menus"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white/[0.055] px-4 py-3 text-sm font-semibold text-slate-100 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09]"
            >
              <FileText className="h-4 w-4" />
              Vai ai menu eventi
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
