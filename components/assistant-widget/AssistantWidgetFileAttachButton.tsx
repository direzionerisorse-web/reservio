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
  destination?: "event_menus" | "restaurant_menu" | "unknown";
  classificationLabel?: string;
  actionLabel?: string;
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
    sourceKind?: string | null;
    target?: string | null;
    notes?: string | null;
    items?: string[] | null;
    sections?: Array<{
      title?: string | null;
      items?: string[] | null;
    }> | null;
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
    instruction?: { href?: string | null } | string | null;
    payload?: unknown;
  } | null;
  sourceFile?: {
    id?: string | null;
    restaurantId?: string | null;
    storageBucket?: string | null;
    storagePath?: string | null;
    originalFileName?: string | null;
    mimeType?: string | null;
    sizeBytes?: number | string | null;
    purpose?: string | null;
    status?: string | null;
    expiresAt?: string | null;
  } | null;
};

type AttachState = {
  status: "idle" | "success" | "warning" | "error";
  message: string;
  actionHref?: string;
  actionLabel?: string;
};

type ReviewCandidate = {
  id: string;
  title: string;
  subtitle: string;
  sourceSheetName: string;
  sourceGroupLabel: string;
  confidence: "high" | "medium" | "low";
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
const REVIEW_STORAGE_KEY = "wepax:event-menu-import-review:v1";
const RESTAURANT_MENU_REVIEW_STORAGE_KEY = "wepax:restaurant-menu-import-review:v1";
const REVIEW_PAGE_HREF = "/admin/events/menus/import-review";
const MENU_REVIEW_PAGE_HREF = "/admin/menu/import-review";

function safeText(value: unknown, max = 500) {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function safeNumber(value: unknown, fallback = 0) {
  const parsed = Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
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
    .filter((item) => {
      const lower = item.toLowerCase();
      return (
        !lower.includes("image of type") &&
        !lower.includes("unlikely to display")
      );
    })
    .slice(0, maxItems);
}

function normalizeForSearch(value: unknown) {
  return safeText(value, 800)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isLocalMenuImport(payload: ImportResponse) {
  const text = normalizeForSearch(
    [
      payload.classification?.type,
      payload.classification?.label,
      payload.draft?.sourceKind,
      payload.draft?.target,
      payload.draft?.notes,
      payload.review?.advice,
      ...(Array.isArray(payload.review?.missingFields)
        ? payload.review?.missingFields || []
        : []),
    ].join(" "),
  );

  return (
    text.includes("menu del locale") ||
    text.includes("a la carte") ||
    text.includes("alla carta") ||
    text.includes("servizio ristorante") ||
    text.includes("carta vini") ||
    text.includes("listino")
  );
}

function localMenuMissingFields(values: unknown) {
  return readList(values, 8).filter((item) => {
    const normalized = normalizeForSearch(item);
    return (
      !normalized.includes("prezzo adulto") &&
      !normalized.includes("prezzo bambino")
    );
  });
}

function readDraftItems(payload: ImportResponse) {
  const sections = Array.isArray(payload.draft?.sections)
    ? payload.draft.sections
    : [];
  const sectionItems = sections.flatMap((section) => {
    const title = safeText(section?.title, 120);
    const items = Array.isArray(section?.items)
      ? section.items.map((item) => safeText(item, 220)).filter(Boolean)
      : [];

    if (!items.length) return [];

    return [title.toUpperCase(), ...items].filter(Boolean);
  });

  if (sectionItems.length) return sectionItems.slice(0, 160);

  const items = Array.isArray(payload.draft?.items)
    ? payload.draft.items.map((item) => safeText(item, 180)).filter(Boolean)
    : [];

  if (items.length) return items.slice(0, 120);

  const courses = Array.isArray(payload.draft?.courses)
    ? payload.draft.courses
    : [];

  const courseItems = courses
    .map((course) => {
      if (typeof course === "string") return safeText(course, 180);

      if (course && typeof course === "object") {
        const row = course as Record<string, unknown>;
        return (
          safeText(row.name, 180) ||
          safeText(row.title, 180) ||
          safeText(row.label, 180) ||
          safeText(row.description, 180)
        );
      }

      return "";
    })
    .filter(Boolean);

  if (courseItems.length) return courseItems.slice(0, 120);

  return ["Voce menu da controllare"];
}

function buildControlAdvice(payload: ImportResponse) {
  const isLocalMenu = isLocalMenuImport(payload);
  const missingFields = isLocalMenu
    ? localMenuMissingFields(payload.review?.missingFields)
    : readList(payload.review?.missingFields, 4);
  const warnings = readList(payload.review?.warnings, 3);
  const advice = safeText(payload.review?.advice, 180);

  if (isLocalMenu) {
    if (warnings.length) {
      return `Da controllare: ${warnings.join("; ")}.`;
    }

    if (missingFields.length) {
      return `Da controllare: ${missingFields.join(", ")}.`;
    }

    return "Sembra la carta del locale: controlla sezioni, voci e prezzi prima di usarla.";
  }

  if (missingFields.length) {
    return `Da controllare: ${missingFields.join(", ")}.`;
  }

  if (warnings.length) {
    return `Da controllare: ${warnings.join("; ")}.`;
  }

  if (advice) {
    return advice;
  }

  return "Controlla portate, prezzi, nome menu e note.";
}

function getDraftTitle(payload: ImportResponse, fileName: string) {
  return (
    safeText(payload.draft?.name, 140) ||
    safeText(payload.draft?.title, 140) ||
    safeText(payload.parsed?.fileName, 140) ||
    fileName.replace(/\.[^.]+$/, "") ||
    "Bozza menu"
  );
}

function getReviewHref(payload: ImportResponse) {
  const instruction = payload.reviewPage?.instruction;
  const instructionHref =
    instruction && typeof instruction === "object" ? instruction.href : "";

  return safeText(
    payload.reviewPage?.href || payload.reviewPage?.url || instructionHref,
    260,
  );
}

function getReviewDestination(payload: ImportResponse) {
  const reviewPayload = payload.reviewPage?.payload;

  if (reviewPayload && typeof reviewPayload === "object") {
    const destination = safeText(
      (reviewPayload as { destination?: unknown }).destination,
      80,
    );

    if (destination === "restaurant_menu" || destination === "event_menus") {
      return destination;
    }
  }

  return isLocalMenuImport(payload) ? "restaurant_menu" : "event_menus";
}

function getSourceFile(payload: ImportResponse) {
  const sourceFile = payload.sourceFile;
  const id = safeText(sourceFile?.id, 120);

  if (!id) return null;

  return {
    id,
    restaurantId: safeText(sourceFile?.restaurantId, 120),
    storageBucket: safeText(sourceFile?.storageBucket, 80),
    storagePath: safeText(sourceFile?.storagePath, 600),
    originalFileName: safeText(sourceFile?.originalFileName, 240),
    mimeType: safeText(sourceFile?.mimeType, 160) || null,
    sizeBytes: safeNumber(sourceFile?.sizeBytes),
    purpose: safeText(sourceFile?.purpose, 80),
    status: safeText(sourceFile?.status, 80),
    expiresAt: safeText(sourceFile?.expiresAt, 80) || null,
  };
}

function buildSingleDraftReviewPayload(payload: ImportResponse, fileName: string) {
  const title = getDraftTitle(payload, fileName);
  const previewItems = readDraftItems(payload);
  const isLocalMenu = isLocalMenuImport(payload);
  const missingFields = isLocalMenu
    ? localMenuMissingFields(payload.review?.missingFields)
    : readList(payload.review?.missingFields, 8);
  const warnings = readList(payload.review?.warnings, 8);
  const adultPrice = safeNumber(payload.draft?.adultPrice);
  const childPrice = safeNumber(payload.draft?.childPrice);
  const hasUsefulPrice = adultPrice > 0 || childPrice > 0;
  const hasUsefulItems =
    previewItems.length > 0 &&
    previewItems.some((item) => item !== "Voce menu da controllare");

  const confidence: ReviewCandidate["confidence"] =
    hasUsefulItems && hasUsefulPrice && !missingFields.length
      ? "high"
      : hasUsefulItems
        ? "medium"
        : "low";

  const candidate: ReviewCandidate = {
    id: `nora-import-${Date.now()}`,
    title,
    subtitle: isLocalMenu
      ? [
          "Carta del locale",
          "prezzi sulle singole voci",
          `${previewItems.length} voci`,
        ]
          .filter(Boolean)
          .join(" · ")
      : [
          safeText(payload.classification?.label || payload.classification?.type, 80) ||
            "Menu eventi",
          adultPrice > 0 ? `adulto ${adultPrice} €` : "prezzo adulto da controllare",
          childPrice > 0 ? `bambino ${childPrice} €` : "",
          `${previewItems.length} voci`,
        ]
          .filter(Boolean)
          .join(" · "),
    sourceSheetName: "File allegato a Nora",
    sourceGroupLabel: title,
    confidence,
    rowCount: previewItems.length,
    adultPrice,
    childPrice,
    target: isLocalMenu
      ? "Menu à la carte / servizio ristorante"
      : safeText(payload.draft?.target, 160) || "Evento su misura",
    previewItems,
    missingFields,
    warnings,
    recommended: isLocalMenu ? true : confidence !== "low",
    selected: isLocalMenu ? false : confidence !== "low",
  };

  return {
    title: isLocalMenu
      ? "Carta del locale da controllare"
      : "Controllo bozza menu",
    subtitle: isLocalMenu
      ? "Questa non sembra una proposta eventi completa. Controlla voci e prezzi, poi tienila separata dai menu eventi."
      : "Nora ha letto il file. Controlla portate, prezzi, nome menu e note prima di salvare.",
    fileName,
    sourceFile: getSourceFile(payload),
    strategy: "single_menu",
    destination: isLocalMenu ? "restaurant_menu" : "event_menus",
    primaryAction: isLocalMenu ? "keep_as_price_list" : "choose_which_to_save",
    actions: isLocalMenu
      ? ["keep_as_price_list", "review_manually", "cancel"]
      : [
          "choose_which_to_save",
          "review_manually",
          "keep_as_price_list",
          "cancel",
        ],
    warnings: isLocalMenu
      ? [
          buildControlAdvice(payload),
          "Non verrà salvata nei menu eventi finché non scegli tu cosa farne.",
        ]
      : [
          buildControlAdvice(payload),
          "Il salvataggio definitivo resta manuale: scegli cosa tenere e poi salva.",
        ],
    candidates: [candidate],
  };
}

function persistReviewPayload(payload: ImportResponse, fileName: string) {
  if (typeof window === "undefined") return "";

  const existingHref = getReviewHref(payload);
  const destination = getReviewDestination(payload);
  const isRestaurantMenu = destination === "restaurant_menu";
  const fallbackHref = isRestaurantMenu ? MENU_REVIEW_PAGE_HREF : REVIEW_PAGE_HREF;
  const storageKey = isRestaurantMenu
    ? RESTAURANT_MENU_REVIEW_STORAGE_KEY
    : REVIEW_STORAGE_KEY;

  if (payload.reviewPage?.payload) {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify(payload.reviewPage.payload),
    );

    return existingHref || fallbackHref;
  }

  const reviewPayload = buildSingleDraftReviewPayload(payload, fileName);
  window.localStorage.setItem(storageKey, JSON.stringify(reviewPayload));

  return fallbackHref;
}

function buildSuccessMessage(payload: ImportResponse, fileName: string) {
  const isLocalMenu = isLocalMenuImport(payload);
  const advice = buildControlAdvice(payload);

  if (isLocalMenu) {
    return `Ho letto “${fileName}”. Sembra la carta del locale, non un menu eventi. Apri la revisione e controlliamo sezioni, voci e prezzi.`;
  }

  return `Ho letto “${fileName}”. ${advice}`;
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

  const hasChatBridge = typeof onImportResultAction === "function";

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

  function setInlineState(nextState: AttachState) {
    if (!hasChatBridge) {
      setState(nextState);
    }
  }

  async function handleFile(file: File) {
    const rid = safeText(restaurantId, 120);

    if (!rid) {
      const message = "Seleziona un ristorante prima di allegare un file.";

      setInlineState({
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

      setInlineState({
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

      const cleanPayload = payload || {};
      const reviewHref = persistReviewPayload(cleanPayload, file.name);
      const message = buildSuccessMessage(cleanPayload, file.name);
      const sourceFileId = safeText(cleanPayload.sourceFile?.id, 120);
      const isLocalMenu = getReviewDestination(cleanPayload) === "restaurant_menu";
      const status: NoraFileImportResult["status"] = "warning";

      setInlineState({
        status,
        message,
        actionHref: reviewHref || undefined,
        actionLabel: isLocalMenu ? "Controlla carta" : "Controlla bozza",
      });

      publishResult({
        fileName: file.name,
        message,
        status,
        reviewHref: reviewHref || undefined,
        sourceFileId: sourceFileId || undefined,
        destination: isLocalMenu ? "restaurant_menu" : "event_menus",
        classificationLabel: safeText(cleanPayload.classification?.label, 120),
        actionLabel: isLocalMenu ? "Controlla carta" : "Controlla bozza",
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Non sono riuscita a leggere il file.";

      setInlineState({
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
              {state.actionLabel || "Controlla bozza"}
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
