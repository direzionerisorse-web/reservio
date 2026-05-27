import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

import { buildEventMenuImportReview } from "@/lib/restaurant-files/build-event-menu-import-review.server";
import { classifyRestaurantDocument } from "@/lib/restaurant-files/classify-restaurant-document.server";
import { extractEventMenuDraft } from "@/lib/restaurant-files/extract-event-menu-draft.server";
import { extractRestaurantMenuLineDetailsFromText } from "@/lib/restaurant-files/extract-restaurant-menu-lines.server";
import { normalizeRestaurantExcel } from "@/lib/restaurant-files/normalize-restaurant-excel.server";
import { parseRestaurantFile } from "@/lib/restaurant-files/parse-restaurant-file.server";
import { recordEventMenuOperationalMemory } from "@/lib/restaurant-files/event-menu-operational-memory.server";
import { splitExcelEventMenus } from "@/lib/restaurant-files/split-excel-event-menus.server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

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

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const BUCKET = "restaurant-files";
const REVIEW_STORAGE_KEY = "wepax:restaurant-menu-import-review:v1";

function safeText(value: unknown, max = 500) {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .replace(/\s+/g, " ")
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

function canImportRestaurantMenus(role: string) {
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

  if (!canImportRestaurantMenus(role)) {
    throw new MenuImportAccessError(403, "Non puoi importare le carte del locale.");
  }

  return {
    restaurantId,
    userId: user.id,
    role,
  };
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

function isUploadFile(value: FormDataEntryValue | null): value is File {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as File).arrayBuffer === "function" &&
    typeof (value as File).name === "string"
  );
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

  return `${args.restaurantId}/restaurant_menu_import/${args.fileId}/${finalName}`;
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
}): Promise<StoredImportFile> {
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
      purpose: "price_list",
      status: "temporary",
      source: "nora_import",
      notes: "File caricato per import Menu del Locale.",
      uploaded_by: args.access.userId,
      meta: {
        role: args.access.role,
        uploadedFrom: "admin_restaurant_menu_import",
        intendedLinkedType: "restaurant_menu",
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

function buildCandidateId(value: unknown, index: number) {
  const base = safeFileName(value || `carta-${index + 1}`).toLowerCase();
  return `${base || "carta"}-${index + 1}`;
}

function comparableImportText(value: unknown) {
  return safeText(value, 260)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function draftItemText(value: unknown) {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const item = value as Record<string, unknown>;
    return safeText(item.name || item.title || item.raw || item.text, 260);
  }
  return safeText(value, 260);
}

function draftItemDuplicateKeys(items: unknown[]) {
  const keys = new Set<string>();

  for (const item of items) {
    const text = draftItemText(item);
    const mainName = safeText(text.split(";")[0]?.split(" - ")[0], 120);
    const key = comparableImportText(mainName);
    const words = key.split(" ").filter(Boolean);

    if (key.length >= 6 && words.length <= 8) {
      keys.add(key);
    }
  }

  return keys;
}

function looksAlreadyImported(row: string, itemKeys: Set<string>) {
  const comparableRow = comparableImportText(row);
  if (!comparableRow) return false;

  for (const key of itemKeys) {
    if (comparableRow.includes(key)) return true;
  }

  return false;
}

function buildRestaurantReviewPayload(args: {
  parsedFile: Awaited<ReturnType<typeof parseRestaurantFile>>;
  draft: NonNullable<ReturnType<typeof extractEventMenuDraft>["draft"]>;
  sourceFile: StoredImportFile;
  warnings: string[];
}) {
  const sections = args.draft.sections.length
    ? args.draft.sections
    : [
        {
          title: args.draft.name || "Carta importata",
          items: args.draft.items,
        },
      ];
  const importedItemKeys = draftItemDuplicateKeys(sections.flatMap((section) => section.items));
  const recoveryRows = extractRestaurantMenuLineDetailsFromText(args.parsedFile.text, {
    documentKind: args.draft.sourceKind,
  }).ignored
    .filter((item) => item.reason === "noise")
    .map((item) => safeText(item.raw, 260))
    .filter((row) => /\p{L}/u.test(row) && /€|\b\d{1,4}(?:[,.]\d{1,2})?\b/u.test(row))
    .filter((row) => !looksAlreadyImported(row, importedItemKeys))
    .slice(0, 30);
  const candidates = sections.slice(0, 24).map((section, index) => ({
    id: buildCandidateId(section.title, index),
    title: safeText(section.title, 180) || safeText(args.draft.name, 180) || "Carta importata",
    subtitle: [
      "Carta del locale",
      args.draft.sourceKind === "wine_list" ? "carta vini" : "",
      args.draft.sourceKind === "beverage_list" ? "bevande e bar" : "",
      `${section.items.length} voci`,
    ]
      .filter(Boolean)
      .join(" · "),
    sourceSheetName: "",
    sourceGroupLabel: safeText(section.title, 140) || "Carta",
    confidence: "medium" as const,
    rowCount: section.items.length,
    adultPrice: 0,
    childPrice: 0,
    target: "Menu del Locale",
    previewItems: section.items.map((item) => safeText(item, 220)).filter(Boolean).slice(0, 36),
    missingFields: args.draft.missingFields
      .map((item) => safeText(item, 140))
      .filter(Boolean)
      .slice(0, 12),
    warnings: args.draft.warnings
      .map((item) => safeText(item, 220))
      .filter(Boolean)
      .slice(0, 12),
    recommended: index === 0,
    selected: false,
  }));

  return {
    title: safeText(args.draft.name, 180) || "Carta del locale da controllare",
    subtitle: "Controlla voci, prezzi e tipo carta prima di salvare nel Menu del Locale.",
    fileName: safeText(args.parsedFile.fileName, 220) || "File importato",
    strategy: "review_manually",
    destination: "restaurant_menu",
    candidates,
    recoveryRows,
    warnings: args.warnings.map((item) => safeText(item, 220)).filter(Boolean).slice(0, 12),
    actions: ["review_manually", "keep_as_price_list", "cancel"],
    primaryAction: "review_manually",
    source: "restaurant_menu_import",
    createdAt: new Date().toISOString(),
    sourceFile: args.sourceFile,
  };
}

function buildReviewInstruction(payload: unknown) {
  return {
    href: "/admin/menu/import-review",
    localStorageKey: REVIEW_STORAGE_KEY,
    localStorageValue: JSON.stringify(payload),
  };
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
          error: "Carica un file carta o listino.",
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
    const draftClassification =
      parsedFile.ok && classification.kind === "unknown"
        ? ({
            ...classification,
            kind: "generic_restaurant_doc" as const,
            warnings: [
              ...classification.warnings,
              "File da controllare prima di usarlo nel Menu del Locale.",
            ],
          })
        : classification;
    const draftResult = extractEventMenuDraft({
      parsedFile,
      classification: draftClassification,
      excelResult,
    });
    const review = buildEventMenuImportReview({
      parsedFile,
      classification: draftClassification,
      draftResult,
      excelResult,
      tone,
    });
    const splitResult =
      isExcel && excelResult
        ? splitExcelEventMenus({
            excelResult,
            fileName: parsedFile.fileName,
          })
        : null;
    const reviewPagePayload = draftResult.draft
      ? buildRestaurantReviewPayload({
          parsedFile,
          draft: draftResult.draft,
          sourceFile: storedFile,
          warnings: [
            ...parsedFile.warnings,
            ...classification.warnings,
            ...draftResult.warnings,
            ...(excelResult?.warnings ?? []),
          ],
        })
      : null;
    const reviewInstruction = reviewPagePayload
      ? buildReviewInstruction(reviewPagePayload)
      : null;
    const operationalMemory = await recordEventMenuOperationalMemory({
      db: supabaseAdmin(),
      restaurantId: access.restaurantId,
      kind: "restaurant_menu_imported",
      title: `Carta del locale importata: ${safeText(parsedFile.fileName || file.name, 160)}`,
      summary: review.summary || safeText(parsedFile.text, 420) || null,
      details: review.operationalAdvice || null,
      entityType: "restaurant_file",
      entityId: storedFile.id,
      entityLabel: storedFile.originalFileName,
      source: "restaurant_menu_import",
      dedupParts: [
        storedFile.id,
        draftResult.draft?.sourceKind || classification.kind,
        review.ok ? "ready" : "needs_review",
      ],
      evidence: {
        importReady: review.ok && Boolean(reviewPagePayload),
        destination: "restaurant_menu",
        classificationKind: classification.kind,
        draftKind: draftResult.draft?.sourceKind || null,
        missingFields: draftResult.draft?.missingFields?.slice(0, 12) || [],
        warnings: [
          ...parsedFile.warnings,
          ...classification.warnings,
          ...draftResult.warnings,
          ...(excelResult?.warnings ?? []),
        ].slice(0, 12),
      },
      importance: review.ok ? 3 : 2,
      confidence: review.ok ? 0.72 : 0.52,
    });
    const status = parsedFile.ok ? 200 : 422;

    return NextResponse.json(
      {
        ok: parsedFile.ok,
        importReady: review.ok && Boolean(reviewPagePayload),
        saved: false,
        message: parsedFile.ok
          ? "File letto. Controlla la carta prima di salvarla."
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
        operationalMemory,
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
        reviewPage: reviewInstruction
          ? {
              href: reviewInstruction.href,
              payload: reviewPagePayload,
              instruction: reviewInstruction,
              choiceCard: null,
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
    return importErrorResponse(error, "Import Menu del Locale non disponibile.");
  }
}
