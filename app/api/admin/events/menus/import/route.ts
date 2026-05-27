import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

import { buildEventMenuImportReview } from "@/lib/restaurant-files/build-event-menu-import-review.server";
import { buildEventMenuReviewPagePayload } from "@/lib/restaurant-files/build-event-menu-review-page-payload.server";
import { classifyRestaurantDocument } from "@/lib/restaurant-files/classify-restaurant-document.server";
import { extractEventMenuDraft } from "@/lib/restaurant-files/extract-event-menu-draft.server";
import { normalizeRestaurantExcel } from "@/lib/restaurant-files/normalize-restaurant-excel.server";
import { parseRestaurantFile } from "@/lib/restaurant-files/parse-restaurant-file.server";
import { splitExcelEventMenus } from "@/lib/restaurant-files/split-excel-event-menus.server";
import { recordEventMenuOperationalMemory } from "@/lib/restaurant-files/event-menu-operational-memory.server";

import { buildEventMenuImportMeta } from "@/app/api/assistant_v7/assistant_event_menu_import_choice_cards";
import { buildEventMenuReviewPageChoiceMeta } from "@/app/api/assistant_v7/assistant_event_menu_review_page_choice_card";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type MenuImportAccess = {
  restaurantId: string;
  userId: string;
  role: string;
};

class MenuImportAccessError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "MenuImportAccessError";
    this.status = status;
  }
}

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const BUCKET = "restaurant-files";

type StoredImportFile = {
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

type RestaurantFileRow = {
  id: string;
  restaurant_id: string;
  storage_bucket: string;
  storage_path: string;
  original_file_name: string;
  mime_type: string | null;
  size_bytes: number | string | null;
  purpose: string;
  status: string;
  expires_at: string | null;
};

function safeText(value: unknown, max = 500) {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .trim()
    .slice(0, Math.max(0, max));
}

function readRestaurantId(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  return safeText(
    searchParams.get("restaurantId") ||
      searchParams.get("restaurant_id") ||
      req.headers.get("x-restaurant-id") ||
      req.headers.get("x-tenant-id") ||
      "",
    120,
  );
}

async function resolveRestaurantId(req: NextRequest) {
  const fromRequest = readRestaurantId(req);
  if (fromRequest) return fromRequest;

  const cookieStore = await cookies();

  return safeText(
    cookieStore.get("restaurant_id")?.value ||
      cookieStore.get("wepax_restaurant_id")?.value ||
      "",
    120,
  );
}

function createSupabaseServer() {
  const cookieStorePromise = cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
    {
      cookies: {
        get: async (name: string) => {
          const cookieStore = await cookieStorePromise;
          return cookieStore.get(name)?.value;
        },
        set: async (name: string, value: string, options: CookieOptions) => {
          const cookieStore = await cookieStorePromise;

          try {
            cookieStore.set({ name, value, ...options });
          } catch {
            // Route handler safe no-op.
          }
        },
        remove: async (name: string, options: CookieOptions) => {
          const cookieStore = await cookieStorePromise;

          try {
            cookieStore.set({ name, value: "", ...options, maxAge: 0 });
          } catch {
            // Route handler safe no-op.
          }
        },
      },
    },
  );
}

function canImportEventMenus(role: string) {
  return role === "owner" || role === "admin" || role === "manager";
}

async function assertMenuImportAccess(req: NextRequest): Promise<MenuImportAccess> {
  const restaurantId = await resolveRestaurantId(req);

  if (!restaurantId) {
    throw new MenuImportAccessError(400, "Ristorante non selezionato.");
  }

  const supabase = createSupabaseServer();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user?.id) {
    throw new MenuImportAccessError(401, "Sessione non valida.");
  }

  const { data, error } = await supabase
    .from("restaurant_members")
    .select("id,role,auth_user_id,user_id")
    .eq("restaurant_id", restaurantId)
    .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
    .maybeSingle();

  if (error || !data) {
    throw new MenuImportAccessError(403, "Non hai accesso a questo ristorante.");
  }

  const role = safeText(data.role, 40);

  if (!canImportEventMenus(role)) {
    throw new MenuImportAccessError(403, "Non puoi importare menu eventi.");
  }

  return {
    restaurantId,
    userId: user.id,
    role,
  };
}

function isUploadFile(value: FormDataEntryValue | null): value is File {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as File).arrayBuffer === "function" &&
    typeof (value as File).name === "string"
  );
}

function importErrorResponse(
  error: unknown,
  fallback: string,
  extra: Record<string, unknown> = {},
) {
  const isAccessError = error instanceof MenuImportAccessError;
  const message = error instanceof Error ? error.message : fallback;

  return NextResponse.json(
    {
      ok: false,
      error: message,
      ...extra,
    },
    { status: isAccessError ? error.status : 500 },
  );
}

function summarizeParsedFile(parsedFile: Awaited<ReturnType<typeof parseRestaurantFile>>) {
  return {
    ok: parsedFile.ok,
    fileName: parsedFile.fileName,
    mimeType: parsedFile.mimeType,
    textLength: parsedFile.text.length,
    pages: parsedFile.pages ?? null,
    sheets:
      parsedFile.sheets?.map((sheet) => ({
        name: sheet.name,
        rows: sheet.rows.length,
        textLength: sheet.text.length,
      })) ?? [],
    warnings: parsedFile.warnings,
    error: parsedFile.error ?? null,
  };
}

function summarizeExcelResult(
  excelResult: ReturnType<typeof normalizeRestaurantExcel> | null,
) {
  if (!excelResult) return null;

  return {
    ok: excelResult.ok,
    fileName: excelResult.fileName,
    candidates: excelResult.candidates.map((candidate) => ({
      sheetName: candidate.sheetName,
      probableKind: candidate.probableKind,
      confidence: candidate.confidence,
      rows: candidate.rows.length,
      headers: candidate.headers,
      warnings: candidate.warnings,
      signals: candidate.signals,
    })),
    warnings: excelResult.warnings,
    error: excelResult.error ?? null,
  };
}

function shouldBuildLargeReviewPage(args: {
  isExcel: boolean;
  splitResult: ReturnType<typeof splitExcelEventMenus> | null;
}) {
  if (!args.isExcel || !args.splitResult) return false;

  if (args.splitResult.candidates.length > 1) return true;
  if (args.splitResult.ui.groupsCount > 1) return true;
  if (args.splitResult.ui.recommendedCount > 1) return true;
  if (args.splitResult.strategy === "separate_menus") return true;
  if (args.splitResult.strategy === "choose_menus") return true;

  return false;
}

function safeFileName(value: unknown) {
  const raw = safeText(value, 180) || "file";

  return (
    raw
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 160) || "file"
  );
}

function extensionOf(fileName: string) {
  const dot = fileName.lastIndexOf(".");
  if (dot < 0) return "";
  return fileName.slice(dot + 1).toLowerCase().trim();
}

function buildImportStoragePath(args: {
  restaurantId: string;
  fileId: string;
  fileName: string;
}) {
  const cleanName = safeFileName(args.fileName);
  const ext = extensionOf(cleanName);
  const finalName = ext ? cleanName : `${cleanName}.bin`;

  return `${args.restaurantId}/event_menu_import/${args.fileId}/${finalName}`;
}

function normalizeStoredImportFile(row: RestaurantFileRow): StoredImportFile {
  return {
    id: safeText(row.id, 120),
    restaurantId: safeText(row.restaurant_id, 120),
    storageBucket: safeText(row.storage_bucket, 80),
    storagePath: safeText(row.storage_path, 600),
    originalFileName: safeText(row.original_file_name, 240),
    mimeType: safeText(row.mime_type, 160) || null,
    sizeBytes: Number(row.size_bytes ?? 0) || 0,
    purpose: safeText(row.purpose, 80),
    status: safeText(row.status, 80),
    expiresAt: row.expires_at,
  };
}

async function storeTemporaryImportFile(args: {
  access: MenuImportAccess;
  file: File;
  buffer: Buffer;
}): Promise<StoredImportFile | null> {
  const supabase = supabaseAdmin();

  if (!supabase) {
    throw new Error("Archivio file non disponibile.");
  }

  const fileId = crypto.randomUUID();
  const storagePath = buildImportStoragePath({
    restaurantId: args.access.restaurantId,
    fileId,
    fileName: args.file.name,
  });

  const mimeType = safeText(args.file.type, 160) || "application/octet-stream";

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, args.buffer, {
      contentType: mimeType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message || "File non archiviato.");
  }

  const { data, error: insertError } = await supabase
    .from("restaurant_files")
    .insert({
      id: fileId,
      restaurant_id: args.access.restaurantId,
      storage_bucket: BUCKET,
      storage_path: storagePath,
      original_file_name: safeText(args.file.name, 240) || "file",
      mime_type: mimeType,
      size_bytes: args.file.size,
      purpose: "event_menu_import",
      status: "temporary",
      source: "nora_import",
      notes: "File caricato per import menu eventi.",
      uploaded_by: args.access.userId,
      meta: {
        role: args.access.role,
        uploadedFrom: "admin_event_menu_import",
      },
    })
    .select(
      "id,restaurant_id,storage_bucket,storage_path,original_file_name,mime_type,size_bytes,purpose,status,expires_at",
    )
    .single();

  if (insertError || !data) {
    await supabase.storage.from(BUCKET).remove([storagePath]);
    throw new Error(insertError?.message || "File archiviato ma non registrato.");
  }

  return normalizeStoredImportFile(data as unknown as RestaurantFileRow);
}

function normalizeTone(value: unknown): "balanced" | "premium" | "practical" {
  const tone = safeText(value, 40);

  if (tone === "premium" || tone === "practical") return tone;

  return "balanced";
}

function normalizeForDestination(value: unknown) {
  return safeText(value, 1600)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getReviewDestination(args: {
  classification: ReturnType<typeof classifyRestaurantDocument>;
  draft: ReturnType<typeof extractEventMenuDraft>["draft"];
  review: ReturnType<typeof buildEventMenuImportReview>;
}): "event_menus" | "restaurant_menu" {
  const text = normalizeForDestination(
    [
      args.classification.kind,
      args.classification.suggestedUse,
      args.draft?.sourceKind,
      args.draft?.target,
      args.draft?.notes,
      args.review.operationalAdvice,
      ...args.review.missing,
    ].join(" "),
  );

  return text.includes("menu del locale") ||
    text.includes("a la carte") ||
    text.includes("alla carta") ||
    text.includes("servizio ristorante") ||
    text.includes("carta vini") ||
    text.includes("listino")
    ? "restaurant_menu"
    : "event_menus";
}

export async function POST(req: NextRequest) {
  try {
    const access = await assertMenuImportAccess(req);

    const formData = await req.formData().catch(() => null);

    if (!formData) {
      return NextResponse.json(
        {
          ok: false,
          error: "Caricamento non leggibile.",
        },
        { status: 400 },
      );
    }

    const file = formData.get("file");

    if (!isUploadFile(file)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Carica un file menu, listino o preventivo.",
        },
        { status: 400 },
      );
    }

    if (!file.size) {
      return NextResponse.json(
        {
          ok: false,
          error: "Il file è vuoto.",
        },
        { status: 400 },
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          error: "Il file è troppo grande. Carica un file più leggero.",
          warnings: ["Per questa lettura iniziale il limite è 8 MB."],
        },
        { status: 413 },
      );
    }

    const tone = normalizeTone(formData.get("tone"));
    const inquiryId = safeText(formData.get("inquiryId"), 120) || null;

   const buffer = Buffer.from(await file.arrayBuffer());

const storedFile = await storeTemporaryImportFile({
  access,
  file,
  buffer,
});

const parsedFile = await parseRestaurantFile({
      buffer,
      fileName: file.name,
      mimeType: file.type,
    });

    const isExcel = Boolean(parsedFile.sheets?.length);

    const excelResult = isExcel ? normalizeRestaurantExcel(parsedFile) : null;

    const classification = classifyRestaurantDocument({
      parsedFile,
      excelResult,
    });

    const draftResult = extractEventMenuDraft({
      parsedFile,
      classification,
      excelResult,
    });

    const review = buildEventMenuImportReview({
      parsedFile,
      classification,
      draftResult,
      excelResult,
      tone,
    });

    const memoryDb = supabaseAdmin();
    const importMemory = await recordEventMenuOperationalMemory({
      db: memoryDb,
      restaurantId: access.restaurantId,
      kind:
        getReviewDestination({ classification, draft: draftResult.draft, review }) ===
        "restaurant_menu"
          ? "restaurant_menu_imported"
          : "event_menu_imported",
      title: draftResult.draft?.name
        ? `Menu importato: ${draftResult.draft.name}`
        : `File menu importato: ${parsedFile.fileName}`,
      summary: review.summary || safeText(parsedFile.text, 420) || null,
      details: review.operationalAdvice || null,
      entityType: "restaurant_file",
      entityId: storedFile?.id || null,
      entityLabel: parsedFile.fileName,
      source: "event_menu_import",
      dedupParts: [
        parsedFile.fileName,
        classification.kind,
        draftResult.draft?.name,
      ],
      evidence: {
        classificationKind: classification.kind,
        classificationConfidence: classification.confidence,
        importReady: review.ok,
        sourceFileId: storedFile?.id || null,
        sourceFileName: parsedFile.fileName,
        destination: getReviewDestination({
          classification,
          draft: draftResult.draft,
          review,
        }),
      },
      importance: review.ok ? 3 : 2,
      confidence: review.ok ? 0.74 : 0.52,
    });

    const missingMemory =
      draftResult.draft?.missingFields.length
        ? await recordEventMenuOperationalMemory({
            db: memoryDb,
            restaurantId: access.restaurantId,
            kind: "event_menu_missing_fields",
            title: `Punti da completare: ${draftResult.draft.name}`,
            summary: draftResult.draft.missingFields.slice(0, 8).join(", "),
            details: draftResult.draft.warnings.slice(0, 8).join(" · ") || null,
            entityType: "restaurant_file",
            entityId: storedFile?.id || null,
            entityLabel: draftResult.draft.name,
            source: "event_menu_import",
            dedupParts: [
              parsedFile.fileName,
              draftResult.draft.name,
              draftResult.draft.missingFields.join("|"),
            ],
            evidence: {
              sourceFileId: storedFile?.id || null,
              sourceFileName: parsedFile.fileName,
              missingFields: draftResult.draft.missingFields.slice(0, 12),
            },
            importance: 3,
            confidence: 0.68,
          })
        : null;

    const importChoice = buildEventMenuImportMeta({
      review,
      draft: draftResult.draft,
      inquiryId,
    });

    const splitResult =
      isExcel && excelResult
        ? splitExcelEventMenus({
            excelResult,
            fileName: parsedFile.fileName,
          })
        : null;

    const excelMemory =
      splitResult?.ok && splitResult.candidates.length > 0
        ? await recordEventMenuOperationalMemory({
            db: memoryDb,
            restaurantId: access.restaurantId,
            kind: "event_menu_excel_imported",
            title: `Excel menu eventi importato: ${parsedFile.fileName}`,
            summary: `${splitResult.candidates.length} base/i menu candidate rilevate.`,
            details: splitResult.answer || null,
            entityType: "restaurant_file",
            entityId: storedFile?.id || null,
            entityLabel: parsedFile.fileName,
            source: "event_menu_import",
            dedupParts: [parsedFile.fileName, splitResult.strategy],
            evidence: {
              sourceFileId: storedFile?.id || null,
              sourceFileName: parsedFile.fileName,
              strategy: splitResult.strategy,
              candidateCount: splitResult.candidates.length,
            },
            importance: 3,
            confidence: 0.7,
          })
        : null;

    const shouldOpenLargeReview = shouldBuildLargeReviewPage({
      isExcel,
      splitResult,
    });

    const reviewPagePayloadBase =
      shouldOpenLargeReview && splitResult
        ? buildEventMenuReviewPagePayload({
            splitResult,
            fileName: parsedFile.fileName,
            preselect: "recommended",
          })
        : null;

    const reviewPagePayload = reviewPagePayloadBase
      ? {
          ...reviewPagePayloadBase,
          sourceFile: storedFile,
        }
      : null;

    const reviewPageChoice = reviewPagePayload
      ? buildEventMenuReviewPageChoiceMeta({
          payload: reviewPagePayload,
          splitResult,
        })
      : null;

    const status = parsedFile.ok ? 200 : 422;

    return NextResponse.json(
      {
        ok: parsedFile.ok,
        importReady: review.ok,
        saved: false,
        message: parsedFile.ok
          ? "File letto. Controlla la bozza prima di salvare."
          : review.error || parsedFile.error || "File non leggibile.",
        access: {
          restaurantId: access.restaurantId,
          userId: access.userId,
          role: access.role,
        },
        sourceFile: storedFile,
        parsed: summarizeParsedFile(parsedFile),
        excel: summarizeExcelResult(excelResult),
        classification,
        draft: draftResult.draft,
        draftResult: {
          ok: draftResult.ok,
          warnings: draftResult.warnings,
          error: draftResult.error ?? null,
        },
        review,
        choiceCard: importChoice.assistantChoiceCard,
        choiceMeta: importChoice.eventMenuImport,
        operationalMemory: {
          import: importMemory,
          missingFields: missingMemory,
          excel: excelMemory,
        },
        split: splitResult
          ? {
              ok: splitResult.ok,
              strategy: splitResult.strategy,
              title: splitResult.title,
              subtitle: splitResult.subtitle,
              candidatesCount: splitResult.candidates.length,
              actions: splitResult.actions,
              warnings: splitResult.warnings,
              answer: splitResult.answer,
              error: splitResult.error ?? null,
              ui: splitResult.ui,
            }
          : null,
        reviewPage: reviewPagePayload
          ? {
              href: reviewPageChoice?.eventMenuReviewPage?.href ?? null,
              payload: reviewPagePayload,
              instruction: reviewPageChoice?.eventMenuReviewPage ?? null,
              choiceCard: reviewPageChoice?.assistantChoiceCard ?? null,
            }
          : null,
      },
      {
        status,
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return importErrorResponse(error, "Import menu eventi non disponibile.");
  }
}
