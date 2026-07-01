import { NextResponse } from "next/server";

import {
  getCurrentMobileAdminContext,
  isMobileAdminAccessError,
} from "@/lib/mobile/mobile-admin-context.server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type MemoryRow = {
  id: string;
  title: string | null;
  summary: string | null;
  details: string | null;
  kind: string | null;
  category: string | null;
  source: string | null;
  visibility: string | null;
  scope: string | null;
  confidence: number | null;
  importance: number | null;
  entity_type: string | null;
  entity_label: string | null;
  service_date: string | null;
  event_time: string | null;
  created_at: string | null;
  updated_at: string | null;
};

type DocRow = {
  id: number;
  title: string | null;
  section: string | null;
  tags: string[] | null;
  updated_at: string | null;
  created_at: string | null;
  meta: unknown;
};

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

function safeText(value: unknown, max = 300) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function safeDate(value: unknown) {
  const raw = safeText(value, 40);
  if (!raw) return null;
  const time = new Date(raw).getTime();
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function normalizeMemoryKind(kind: unknown) {
  const raw = safeText(kind, 80).toLowerCase();
  if (!raw) return "Altro";
  if (raw.includes("style") || raw.includes("voice")) return "Tono e stile";
  if (raw.includes("local") || raw.includes("procedure")) {
    return "Regole del locale";
  }
  if (raw.includes("forbidden")) return "Frasi da evitare";
  if (raw.includes("conversation") || raw.includes("turn")) return "Filo recente";
  if (raw.includes("reminder")) return "Promemoria operativi";
  if (raw.includes("event")) return "Eventi e preventivi";
  if (raw.includes("menu")) return "Menu";
  return raw.replace(/_/g, " ");
}

function normalizeSource(source: unknown) {
  const raw = safeText(source, 80);
  if (!raw) return "Nora";
  if (raw.includes("nora")) return "Nora";
  if (raw.includes("director")) return "Director";
  if (raw.includes("file")) return "File";
  if (raw.includes("haccp")) return "HACCP";
  return raw;
}

function normalizeMemory(row: MemoryRow) {
  const title =
    safeText(row.title, 160) ||
    safeText(row.entity_label, 160) ||
    "Traccia senza titolo";
  const summary = safeText(row.summary || row.details, 420);
  const kind = normalizeMemoryKind(row.kind);
  const confidence =
    typeof row.confidence === "number" && Number.isFinite(row.confidence)
      ? Math.max(0, Math.min(1, row.confidence))
      : null;
  const importance =
    typeof row.importance === "number" && Number.isFinite(row.importance)
      ? row.importance
      : null;

  return {
    id: row.id,
    type: "memory" as const,
    title,
    summary,
    kind,
    category: safeText(row.category, 80) || kind,
    source: normalizeSource(row.source),
    scope: safeText(row.scope, 80) || "restaurant",
    visibility: safeText(row.visibility, 80) || "ops",
    confidence,
    importance,
    entityType: safeText(row.entity_type, 80),
    entityLabel: safeText(row.entity_label, 140),
    serviceDate: safeText(row.service_date, 40),
    eventTime: safeDate(row.event_time),
    createdAt: safeDate(row.created_at),
    updatedAt: safeDate(row.updated_at),
  };
}

function readMetaString(meta: unknown, keys: string[]) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return "";
  const record = meta as Record<string, unknown>;
  for (const key of keys) {
    const value = safeText(record[key], 180);
    if (value) return value;
  }
  return "";
}

function normalizeDoc(row: DocRow) {
  const title =
    readMetaString(row.meta, ["display_title", "chapter_title"]) ||
    safeText(row.title, 180) ||
    safeText(row.section, 180) ||
    "Documento interno";
  const section =
    readMetaString(row.meta, ["section_key", "chapter_id"]) ||
    safeText(row.section, 120) ||
    "Manuale";

  return {
    id: String(row.id),
    type: "doc" as const,
    title,
    summary: section,
    kind: "Manuale interno",
    category: "Manuale",
    source: "AI Docs",
    tags: Array.isArray(row.tags)
      ? row.tags.map((tag) => safeText(tag, 40)).filter(Boolean).slice(0, 8)
      : [],
    createdAt: safeDate(row.created_at),
    updatedAt: safeDate(row.updated_at),
  };
}

export async function GET() {
  try {
    const context = await getCurrentMobileAdminContext();
    const admin = supabaseAdmin();

    if (!admin) {
      return jsonNoStore(
        { ok: false, error: "Dati conoscenza non disponibili." },
        500,
      );
    }

    const [memoryResult, docsResult] = await Promise.all([
      admin
        .from("ops_memory_items")
        .select(
          "id,title,summary,details,kind,category,source,visibility,scope,confidence,importance,entity_type,entity_label,service_date,event_time,created_at,updated_at",
        )
        .eq("restaurant_id", context.restaurantId)
        .order("updated_at", { ascending: false })
        .limit(80),
      admin
        .from("ai_docs")
        .select("id,title,section,tags,meta,created_at,updated_at")
        .eq("restaurant_id", context.restaurantId)
        .eq("is_active", true)
        .order("updated_at", { ascending: false })
        .limit(40),
    ]);

    if (memoryResult.error) {
      return jsonNoStore(
        { ok: false, error: "Memoria Nora non leggibile." },
        500,
      );
    }

    if (docsResult.error) {
      return jsonNoStore(
        { ok: false, error: "Manuale interno non leggibile." },
        500,
      );
    }

    const memories = ((memoryResult.data ?? []) as MemoryRow[]).map(
      normalizeMemory,
    );
    const docs = ((docsResult.data ?? []) as DocRow[]).map(normalizeDoc);

    const knowledge = [...memories, ...docs].sort((a, b) => {
      const at = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const bt = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return bt - at;
    });

    const categories = Array.from(
      new Set(knowledge.map((item) => item.category).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, "it"));

    return jsonNoStore({
      ok: true,
      restaurantId: context.restaurantId,
      summary: {
        total: knowledge.length,
        memories: memories.length,
        docs: docs.length,
        readOnly: true,
      },
      categories,
      items: knowledge,
      notes: [
        "Questa pagina legge solo fonti gia disponibili per Nora.",
        "Non modifica memorie, documenti, standard o dati del ristorante.",
        "Le regole sensibili restano da confermare nelle superfici governate.",
      ],
    });
  } catch (error) {
    if (isMobileAdminAccessError(error)) {
      return jsonNoStore({ ok: false, error: error.message }, error.status);
    }

    return jsonNoStore(
      { ok: false, error: "Knowledge page non disponibile." },
      500,
    );
  }
}
