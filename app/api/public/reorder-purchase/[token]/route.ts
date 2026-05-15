import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type JsonRecord = Record<string, unknown>;

function json(status: number, body: JsonRecord) {
  return NextResponse.json(body, { status });
}

function mustEnv(name: string) {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : "";
}

function safeStr(value: unknown, max = 500) {
  const s = typeof value === "string" ? value.trim() : "";
  return s.slice(0, max);
}

function isPlainObject(value: unknown): value is JsonRecord {
  if (!value || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isExpired(iso: string | null) {
  if (!iso) return false;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) && ms < Date.now();
}

function todayDateOnly() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function loadSheet(token: string) {
  const supabaseUrl = mustEnv("NEXT_PUBLIC_SUPABASE_URL") || mustEnv("SUPABASE_URL");
  const serviceRoleKey = mustEnv("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    return { ok: false as const, response: json(500, { ok: false, error: "Configurazione mancante." }) };
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "X-Client-Info": "wepax-public-reorder-purchase" } },
  });

  const { data, error } = await (admin as any)
    .from("ops_reorder_purchase_sheets")
    .select("id,restaurant_id,service_date,status,public_token_expires_at,meta,updated_at")
    .eq("public_token", token)
    .maybeSingle();

  if (error) {
    return { ok: false as const, response: json(500, { ok: false, error: "Errore lettura foglio." }) };
  }

  if (!data || safeStr(data.status) !== "active") {
    return { ok: false as const, response: json(404, { ok: false, error: "Link non valido." }) };
  }

  if (isExpired(safeStr(data.public_token_expires_at) || null)) {
    return { ok: false as const, response: json(410, { ok: false, error: "Link scaduto." }) };
  }

  if (safeStr(data.service_date) !== todayDateOnly()) {
    return {
      ok: false as const,
      response: json(410, { ok: false, error: "Foglio non più disponibile." }),
    };
  }

  return { ok: true as const, admin, sheet: data };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const loaded = await loadSheet(safeStr(token, 200));
  if (!loaded.ok) return loaded.response;

  return json(200, {
    ok: true,
    sheet: {
      id: loaded.sheet.id,
      service_date: loaded.sheet.service_date,
      meta: isPlainObject(loaded.sheet.meta) ? loaded.sheet.meta : {},
      updated_at: loaded.sheet.updated_at,
    },
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const loaded = await loadSheet(safeStr(token, 200));
  if (!loaded.ok) return loaded.response;

  let body: JsonRecord;
  try {
    body = (await req.json()) as JsonRecord;
  } catch {
    return json(400, { ok: false, error: "Payload non valido." });
  }

  const itemId = safeStr(body.itemId, 220);
  if (!itemId) return json(400, { ok: false, error: "Articolo mancante." });

  const meta = isPlainObject(loaded.sheet.meta) ? loaded.sheet.meta : {};
  const items: unknown[] = Array.isArray(meta.items) ? meta.items : [];
  const exists = items.some(
    (item: unknown) => isPlainObject(item) && safeStr(item.id, 220) === itemId,
  );
  if (!exists) return json(404, { ok: false, error: "Articolo non trovato." });

  const previousChecklist = isPlainObject(meta.checklist) ? meta.checklist : {};
  const previousItem = isPlainObject(previousChecklist[itemId]) ? previousChecklist[itemId] : {};
  const checked = typeof body.checked === "boolean" ? body.checked : previousItem.checked === true;
  const note = safeStr(body.note, 300);
  const nextMeta = {
    ...meta,
    checklist: {
      ...previousChecklist,
      [itemId]: {
        checked,
        note,
        updated_at: new Date().toISOString(),
      },
    },
  };

  const { data, error } = await (loaded.admin as any)
    .from("ops_reorder_purchase_sheets")
    .update({ meta: nextMeta })
    .eq("id", loaded.sheet.id)
    .select("id,service_date,meta,updated_at")
    .single();

  if (error) {
    return json(500, { ok: false, error: "Non sono riuscito a salvare la spunta." });
  }

  return json(200, {
    ok: true,
    sheet: {
      id: data.id,
      service_date: data.service_date,
      meta: data.meta,
      updated_at: data.updated_at,
    },
  });
}
