// components/assistant-widget/AssistantWidgetFileAttachButton.tsx
"use client";

import { useRef, useState } from "react";
import { Loader2, Plus, X } from "lucide-react";

import { useRestaurantStore } from "@/lib/store";

export type NoraFileImportResult = {
  fileName: string;
  message: string;
  status: "success" | "warning" | "error";
  reviewHref?: string;
  sourceFileId?: string;
};

type Props = {
  onImportResultAction?: (result: NoraFileImportResult) => void;
};

type RestaurantStoreShape = {
  restaurantId?: string | null;
  restaurant_id?: string | null;
  selectedRestaurantId?: string | null;
  selectedRestaurant?: {
    id?: string | null;
  } | null;
};

type ImportResponse = {
  ok?: boolean;
  error?: string;
  parsed?: {
    summary?: string | null;
    fileName?: string | null;
  } | null;
  classification?: {
    type?: string | null;
    label?: string | null;
    confidence?: number | null;
  } | null;
  draft?: {
    name?: string | null;
    title?: string | null;
    items?: string[] | null;
    courses?: unknown[] | null;
    adultPrice?: number | string | null;
    childPrice?: number | string | null;
  } | null;
  review?: {
    warnings?: string[] | null;
    missingFields?: string[] | null;
    advice?: string | null;
  } | null;
  reviewPage?: {
    href?: string | null;
    url?: string | null;
    instruction?: string | null;
    payload?: unknown;
  } | null;
  sourceFile?: {
    id?: string | null;
    originalFileName?: string | null;
    status?: string | null;
  } | null;
};

type AttachState = {
  status: "idle" | "success" | "warning" | "error";
  message: string;
  actionHref?: string;
  actionLabel?: string;
};

const ACCEPTED_FILE_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "text/csv",
  "text/plain",
  "text/markdown",
].join(",");

const ACCEPTED_FILE_EXTENSIONS = ".pdf,.docx,.xls,.xlsx,.csv,.txt,.md";

function safeText(value: unknown, max = 500) {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .trim()
    .slice(0, Math.max(0, max));
}

function getRestaurantIdFromStore(state: RestaurantStoreShape) {
  return safeText(
    state?.restaurantId ||
      state?.restaurant_id ||
      state?.selectedRestaurantId ||
      state?.selectedRestaurant?.id ||
      "",
    120,
  );
}

function readList(values: unknown, maxItems = 3) {
  if (!Array.isArray(values)) return [];

  return values
    .map((item) => safeText(item, 160))
    .filter(Boolean)
    .slice(0, maxItems);
}

function buildControlAdvice(payload: ImportResponse) {
  const missingFields = readList(payload.review?.missingFields, 4);
  const warnings = readList(payload.review?.warnings, 3);
  const advice = safeText(payload.review?.advice, 180);

  if (missingFields.length) {
    return `Prima di salvare controlla questi punti: ${missingFields.join(", ")}.`;
  }

  if (warnings.length) {
    return `Prima di salvare controlla: ${warnings.join("; ")}.`;
  }

  if (advice) {
    return advice;
  }

  return "Prima di salvare controlla portate, prezzi, nome menu e note.";
}

function buildSuccessMessage(payload: ImportResponse, fileName: string) {
  const importedName =
    safeText(payload.draft?.name, 140) ||
    safeText(payload.draft?.title, 140) ||
    safeText(payload.parsed?.fileName, 140) ||
    fileName;

  const classification =
    safeText(payload.classification?.label, 120) ||
    safeText(payload.classification?.type, 120);

  const hasReviewPage = Boolean(
    safeText(payload.reviewPage?.href || payload.reviewPage?.url, 260),
  );

  const controlAdvice = buildControlAdvice(payload);

  if (hasReviewPage) {
    return `Ho letto “${fileName}”. È un file strutturato, quindi ho preparato una revisione grande. ${controlAdvice}`;
  }

  if (classification) {
    return `Ho letto “${fileName}”. L’ho riconosciuto come ${classification} e ho preparato una bozza: ${importedName}. ${controlAdvice}`;
  }

  return `Ho letto “${fileName}” e ho preparato una bozza. ${controlAdvice}`;
}

function getReviewHref(payload: ImportResponse) {
  return safeText(payload.reviewPage?.href || payload.reviewPage?.url, 260);
}

export function AssistantWidgetFileAttachButton({
  onImportResultAction,
}: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const restaurantId = useRestaurantStore(getRestaurantIdFromStore);

  const [uploading, setUploading] = useState(false);
  const [state, setState] = useState<AttachState>({
    status: "idle",
    message: "",
  });

  function resetFileInput() {
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  function closeMessage() {
    setState({
      status: "idle",
      message: "",
    });
  }

  function openPicker() {
    if (uploading) return;
    closeMessage();
    inputRef.current?.click();
  }

  function publishResult(result: NoraFileImportResult) {
    onImportResultAction?.(result);
  }

  async function handleFile(file: File) {
    const rid = safeText(restaurantId, 120);

    if (!rid) {
      const message = "Seleziona un ristorante prima di allegare un file.";

      setState({
        status: "error",
        message,
      });
      publishResult({
        fileName: file?.name || "File",
        message,
        status: "error",
      });
      resetFileInput();
      return;
    }

    if (!file || !file.size) {
      const message = "Il file è vuoto. Carica un documento valido.";

      setState({
        status: "error",
        message,
      });
      publishResult({
        fileName: file?.name || "File",
        message,
        status: "error",
      });
      resetFileInput();
      return;
    }

    setUploading(true);
    closeMessage();

    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("restaurantId", rid);
      formData.set("source", "nora_widget_upload");
      formData.set("purpose", "event_menu_import");

      const res = await fetch(
        `/api/admin/events/menus/import?restaurantId=${encodeURIComponent(
          rid,
        )}`,
        {
          method: "POST",
          headers: {
            "x-restaurant-id": rid,
          },
          body: formData,
        },
      );

      const payload = (await res.json().catch(() => null)) as
        | ImportResponse
        | null;

      if (!res.ok || payload?.ok === false) {
        throw new Error(
          safeText(payload?.error) || "Non sono riuscita a leggere il file.",
        );
      }

      const reviewHref = payload ? getReviewHref(payload) : "";
      const message = buildSuccessMessage(payload || {}, file.name);
      const status = reviewHref ? "warning" : "success";
      const sourceFileId = safeText(payload?.sourceFile?.id, 120);

      setState({
        status,
        message,
        actionHref: reviewHref || undefined,
        actionLabel: reviewHref ? "Apri revisione" : undefined,
      });

      publishResult({
        fileName: file.name,
        message,
        status,
        reviewHref: reviewHref || undefined,
        sourceFileId: sourceFileId || undefined,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Non sono riuscita a leggere il file.";

      setState({
        status: "error",
        message,
      });

      publishResult({
        fileName: file.name,
        message,
        status: "error",
      });
    } finally {
      setUploading(false);
      resetFileInput();
    }
  }

  const stateClassName =
    state.status === "error"
      ? "border-rose-300/24 bg-rose-300/[0.12] text-rose-50"
      : state.status === "warning"
        ? "border-amber-300/24 bg-amber-300/[0.12] text-amber-50"
        : "border-emerald-300/22 bg-emerald-300/[0.12] text-emerald-50";

  return (
    <div className="shrink-0">
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept={`${ACCEPTED_FILE_TYPES},${ACCEPTED_FILE_EXTENSIONS}`}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />

      <button
        type="button"
        onClick={openPicker}
        disabled={uploading}
        className={[
          "inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full border transition-all",
          uploading
            ? "cursor-wait border-[#d9c2a4]/22 bg-[#d9c2a4]/[0.12] text-[#fff2df]"
            : "border-[#f0dfc5]/16 bg-white/[0.055] text-[#fff2df] hover:border-[#f0dfc5]/30 hover:bg-white/[0.08] hover:text-white",
        ].join(" ")}
        aria-label="Aggiungi file"
        title="Aggiungi file"
      >
        {uploading ? (
          <Loader2 className="h-[17px] w-[17px] animate-spin" />
        ) : (
          <Plus className="h-[24px] w-[24px] stroke-[2.8]" />
        )}
      </button>

      {state.message ? (
        <div
          className={[
            "absolute inset-x-4 bottom-[96px] z-20 rounded-2xl border px-3 py-2.5 text-[12px] leading-5 shadow-[0_18px_42px_rgba(0,0,0,0.24)]",
            stateClassName,
          ].join(" ")}
        >
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">{state.message}</div>

            <button
              type="button"
              onClick={closeMessage}
              className="mt-0.5 shrink-0 rounded-full p-1 text-current/70 hover:bg-white/10 hover:text-white"
              aria-label="Chiudi messaggio allegato"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {state.actionHref ? (
            <a
              href={state.actionHref}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/15"
            >
              {state.actionLabel || "Apri"}
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}