import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { runReservationPostInsert } from "@/lib/reservations/post-insert.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type SyncKind = "reservation" | "event";
type SyncAction = "created" | "updated" | "cancelled";

type SyncBody = {
  kind?: string;
  type?: string;
  source_id?: string;
  sourceId?: string;
  source_ids?: unknown[];
  sourceIds?: unknown[];
  action?: string;
  dryRun?: boolean;
  dry_run?: boolean;
  table?: string;
  record?: Record<string, unknown> | null;
  old_record?: Record<string, unknown> | null;
  oldRecord?: Record<string, unknown> | null;
};

const RESERVATION_TABLE = "prenotazioni";
const EVENT_TABLE = "eventos";
const SOURCE_NAME = "solstitium_import";
const MAX_BATCH_SOURCE_IDS = 25;

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

function notFound() {
  return jsonNoStore({ ok: false, error: "Not found" }, 404);
}

function cleanText(value: unknown, max = 500) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function toInt(value: unknown, fallback = 0) {
  if (value === null || value === undefined || value === "") return fallback;
  const n = Number(String(value).replace(",", "."));
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : fallback;
}

function parsePaxValue(value: unknown) {
  const text = cleanText(value, 80);
  if (!text) return 0;
  if (text.includes("+")) {
    return text.split("+").reduce((sum, part) => sum + toInt(part, 0), 0);
  }
  return toInt(text, 0);
}

function pick(row: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = row[key];
    if (value !== null && value !== undefined && cleanText(value)) return value;
  }
  return "";
}

function normalizeDate(value: unknown) {
  const text = cleanText(value, 40);
  if (!text) return null;
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const it = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (it) {
    const year = it[3].length === 2 ? `20${it[3]}` : it[3];
    return `${year.padStart(4, "0")}-${it[2].padStart(2, "0")}-${it[1].padStart(2, "0")}`;
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

function normalizeTime(value: unknown, withSeconds = false) {
  const text = cleanText(value, 20);
  const match = text.match(/(\d{1,2})[:.](\d{2})/);
  if (!match) return null;
  const out = `${Math.min(23, toInt(match[1])).toString().padStart(2, "0")}:${Math.min(59, toInt(match[2])).toString().padStart(2, "0")}`;
  return withSeconds ? `${out}:00` : out;
}

function normalizePhone(value: unknown) {
  const text = cleanText(value, 80);
  if (!text) return null;
  const plus = text.startsWith("+") ? "+" : "";
  const digits = text.replace(/[^\d]/g, "");
  if (!digits) return null;
  if (plus) return `+${digits}`;
  if (digits.startsWith("39") && digits.length >= 11) return `+${digits}`;
  if (digits.length >= 8) return `+39${digits}`;
  return digits;
}

function normalizeArea(value: unknown) {
  const text = cleanText(value, 80);
  const low = text.toLowerCase();
  if (!low) return "";
  if (low.includes("rist")) return "RISTORANTE";
  if (low.includes("bimbi") || low === "ab" || low.includes("a.b")) return "AREA BIMBI";
  if (low.includes("chiosco")) return "CHIOSCO";
  if (low.includes("bouvette")) return "Bouvette";
  if (low.includes("fronte bar")) return "FRONTE BAR";
  if (low.includes("bar")) return "BAR";
  if (low.includes("piazz")) return "BAR PIAZZA";
  return text;
}

function compactLookupText(value: unknown) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

function normalizeReservationStatus(value: unknown) {
  const text = cleanText(value, 80).toLowerCase();
  if (!text) return "confirmed";
  if (/(annull|cancel|cancell|no.?show)/.test(text)) return "cancelled";
  if (/(attesa|wait)/.test(text)) return "waiting_list";
  if (/(prevent|richiest|pending)/.test(text)) return "pending";
  if (/(arriv|check|seated)/.test(text)) return "arriving";
  if (/(complet|closed|finito)/.test(text)) return "completed";
  if (/(conferm|confirm)/.test(text)) return "confirmed";
  return "confirmed";
}

function normalizeInquiryStatus(row: Record<string, unknown>) {
  const text = cleanText(pick(row, ["stato", "status"]), 80).toLowerCase();
  if (/(annull|cancel|cancell)/.test(text)) return "cancelled";
  if (/(conferm|confirm)/.test(text) || row.confermato === true) return "confirmed";
  if (/(chius|closed|complet)/.test(text)) return "closed";
  return "new";
}

function bearerToken(req: NextRequest) {
  const authorization = req.headers.get("authorization") || req.headers.get("Authorization") || "";
  return (authorization.match(/^Bearer\s+(.+)$/i)?.[1] || "").trim();
}

function isAuthorized(req: NextRequest) {
  const expected = (process.env.SOLSTITIUM_SYNC_SECRET || "").trim();
  if (!expected) return false;
  const headerSecret = (req.headers.get("x-solstitium-sync-secret") || "").trim();
  return bearerToken(req) === expected || headerSecret === expected;
}

function sourceClient() {
  const url = (process.env.SOLSTITIUM_SUPABASE_URL || "").trim();
  const key = (
    process.env.SOLSTITIUM_SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SOLSTITIUM_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function targetRestaurantId() {
  return (process.env.SOLSTITIUM_WEPAX_RESTAURANT_ID || "").trim();
}

async function fetchSourceRow(kind: SyncKind, sourceId: string) {
  const source = sourceClient();
  if (!source) {
    return { row: null, error: "source_not_configured" };
  }

  const table = kind === "event" ? EVENT_TABLE : RESERVATION_TABLE;
  const { data, error } = await source.from(table).select("*").eq("id", sourceId).maybeSingle();
  if (error) return { row: null, error: error.message };
  return { row: (data || null) as Record<string, unknown> | null, error: "" };
}

async function findArea(
  db: NonNullable<ReturnType<typeof supabaseAdmin>>,
  restaurantId: string,
  area: string,
) {
  if (!area) return null;
  const wanted = compactLookupText(area);
  const { data } = await db
    .from("restaurant_areas")
    .select("id,name")
    .eq("restaurant_id", restaurantId)
    .order("name");

  const rows = Array.isArray(data) ? data : [];
  const direct = rows.find((row: any) => compactLookupText(row?.name) === wanted);
  if (direct?.id) return { id: String(direct.id), name: cleanText(direct.name, 120) };

  const alias = rows.find((row: any) => {
    const key = compactLookupText(row?.name);
    if (!key || !wanted) return false;
    if (key.includes(wanted) || wanted.includes(key)) return true;
    if (wanted === "ab" && key.includes("areabimbi")) return true;
    if (wanted.includes("bimbi") && key.includes("areabimbi")) return true;
    if (wanted.includes("bambini") && key.includes("areabimbi")) return true;
    if (wanted.includes("rist") && key.includes("ristorante")) return true;
    if (wanted.includes("frontebar") && key.includes("frontebar")) return true;
    return false;
  });

  return alias?.id ? { id: String(alias.id), name: cleanText(alias.name, 120) } : null;
}

async function findImportedRecord(
  db: NonNullable<ReturnType<typeof supabaseAdmin>>,
  table: "reservations" | "event_inquiries",
  restaurantId: string,
  sourceId: string,
) {
  const { data, error } = await db
    .from(table)
    .select("id,status,source,meta")
    .eq("restaurant_id", restaurantId)
    .eq("source", SOURCE_NAME)
    .eq("meta->>source_id", sourceId)
    .maybeSingle();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data as { id: string; status?: string; source?: string; meta?: Record<string, unknown> } | null;
}

async function findReservationFallbackMatch(
  db: NonNullable<ReturnType<typeof supabaseAdmin>>,
  restaurantId: string,
  payload: Record<string, unknown>,
) {
  const date = cleanText(payload.date, 20);
  const time = cleanText(payload.time, 20);
  const name = cleanText(payload.name, 140);
  const pax = toInt(payload.pax, 0);
  if (!date || !time || !name || !pax) return null;

  const { data, error } = await db
    .from("reservations")
    .select("id,status,source,meta")
    .eq("restaurant_id", restaurantId)
    .eq("date", date)
    .eq("time", time)
    .eq("name", name)
    .eq("pax", pax)
    .neq("status", "cancelled")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`reservations fallback lookup: ${error.message}`);
  return data as { id: string; status?: string; source?: string; meta?: Record<string, unknown> } | null;
}

function mergeSyncMeta(payload: Record<string, unknown>, existing: { source?: string; meta?: Record<string, unknown> } | null) {
  const currentMeta = existing?.meta && typeof existing.meta === "object" ? existing.meta : {};
  const nextMeta = payload.meta && typeof payload.meta === "object" ? payload.meta as Record<string, unknown> : {};
  return {
    ...payload,
    meta: {
      ...currentMeta,
      ...nextMeta,
      previous_wepax_source: existing?.source && existing.source !== SOURCE_NAME ? existing.source : currentMeta.previous_wepax_source || null,
    },
  };
}

function mapReservationPayload(
  row: Record<string, unknown>,
  restaurantId: string,
  sourceId: string,
  action: SyncAction,
  areaMatch: { id: string; name: string } | null,
) {
  const adults = toInt(pick(row, ["adulti", "adults", "guests_adults"]));
  const children = toInt(pick(row, ["bambini", "children", "guests_children"]));
  const pax =
    toInt(pick(row, ["pax_calcolati", "totale_pax", "persone", "totale"])) ||
    adults + children ||
    parsePaxValue(pick(row, ["pax"])) ||
    1;
  const operationalAdults = adults > 0 ? adults : children > 0 ? 0 : pax;
  const operationalChildren = children > 0 ? children : 0;
  const area = normalizeArea(pick(row, ["area", "area_assegnata", "area_evento"]));
  const menu = cleanText(pick(row, ["menu", "menu_selezionato"]), 300);
  const seggiolini = toInt(pick(row, ["seggiolini"]), 0);
  const notes = [
    pick(row, ["note", "notes"]),
    pick(row, ["note_operative"]),
    menu ? `Menu: ${menu}` : "",
    seggiolini ? `Seggiolini: ${seggiolini}` : "",
  ].filter(Boolean);

  const status = action === "cancelled" ? "cancelled" : normalizeReservationStatus(pick(row, ["stato", "status"]));
  const importedQrUrl = cleanText(pick(row, ["qr_url"]), 500);
  const importedQrImageUrl = cleanText(pick(row, ["qr_image_url"]), 500);

  return {
    restaurant_id: restaurantId,
    date: normalizeDate(pick(row, ["data", "date", "data_prenotazione"])),
    time: normalizeTime(pick(row, ["ora", "time", "orario", "ora_inizio"])),
    name: cleanText(pick(row, ["nome", "cliente", "name", "full_name"]), 140) || "Cliente",
    phone: normalizePhone(pick(row, ["telefono", "phone", "cellulare"])) || "",
    pax,
    adults: operationalAdults,
    children: operationalChildren,
    guests_adults: operationalAdults,
    guests_children: operationalChildren,
    area: areaMatch?.id || area || null,
    area_id: areaMatch?.id || null,
    table_number: toInt(pick(row, ["tavolo", "table_number", "numero_tavolo"]), 0) || null,
    status,
    source: SOURCE_NAME,
    reservation_kind: "service",
    booking_mode: "service",
    notes: cleanText(notes.join(" | "), 1000) || null,
    special_requests: cleanText(pick(row, ["intolleranze", "variazioni_intolleranze"]), 500) || null,
    ...(importedQrUrl ? { qr_url: importedQrUrl } : {}),
    ...(importedQrImageUrl ? { qr_image_url: importedQrImageUrl } : {}),
    updated_at: new Date().toISOString(),
    meta: {
      imported_from: "solstitium",
      source_table: RESERVATION_TABLE,
      source_id: sourceId,
      raw_status: pick(row, ["stato", "status"]) || null,
      raw_area: pick(row, ["area", "area_assegnata", "area_evento"]) || null,
      resolved_area_name: areaMatch?.name || null,
      menu: menu || null,
      seggiolini: seggiolini || null,
      last_sync_action: action,
      last_synced_at: new Date().toISOString(),
    },
  };
}

function mapEventPayload(row: Record<string, unknown>, restaurantId: string, sourceId: string, action: SyncAction) {
  const adults = toInt(pick(row, ["adulti", "adults"]));
  const children = toInt(pick(row, ["bambini", "children"]));
  const eventType = cleanText(pick(row, ["tipo_evento", "event_type", "tipo"]), 120);
  const area = cleanText(pick(row, ["area_assegnata", "area", "area_evento"]), 120);
  const menu = cleanText(pick(row, ["menu_selezionato", "menu"]), 200);
  const staff = cleanText(pick(row, ["personale", "staff"]), 200);
  const notes = cleanText(pick(row, ["note", "notes"]), 700);
  const intolerances = cleanText(pick(row, ["variazioni_intolleranze", "intolleranze"]), 500);
  const price = pick(row, ["prezzo_totale"]);
  const deposit = pick(row, ["acconto"]);
  const message = [
    eventType ? `Tipo: ${eventType}` : "",
    area ? `Area: ${area}` : "",
    menu ? `Menu: ${menu}` : "",
    staff ? `Personale: ${staff}` : "",
    price !== "" ? `Totale: ${price}` : "",
    deposit !== "" ? `Acconto: ${deposit}` : "",
    intolerances ? `Intolleranze/variazioni: ${intolerances}` : "",
    notes ? `Note: ${notes}` : "",
  ].filter(Boolean).join(" | ");

  return {
    restaurant_id: restaurantId,
    full_name: cleanText(pick(row, ["nome", "cliente", "name"]), 140) || "Evento Solstitium",
    phone: normalizePhone(pick(row, ["telefono", "phone", "cellulare"])) || "",
    email: cleanText(pick(row, ["email"]), 180) || null,
    adults,
    children,
    preferred_date: normalizeDate(pick(row, ["data", "date", "data_evento"])),
    preferred_time: normalizeTime(pick(row, ["ora_inizio", "time", "orario"]), true),
    message: message || null,
    status: action === "cancelled" ? "cancelled" : normalizeInquiryStatus(row),
    source: SOURCE_NAME,
    dedupe_key: `solstitium:eventos:${sourceId}`,
    updated_at: new Date().toISOString(),
    meta: {
      imported_from: "solstitium",
      source_table: EVENT_TABLE,
      source_id: sourceId,
      raw_status: pick(row, ["stato", "status"]) || null,
      raw_area: area || null,
      raw_event_type: eventType || null,
      raw_menu: menu || null,
      raw_staff: staff || null,
      raw_price: price === "" ? null : price,
      raw_deposit: deposit === "" ? null : deposit,
      last_sync_action: action,
      last_synced_at: new Date().toISOString(),
    },
  };
}

function validateReservationPayload(payload: Record<string, unknown>) {
  const missing = [];
  if (!payload.date) missing.push("date");
  if (!payload.time) missing.push("time");
  if (!payload.name || payload.name === "Cliente") missing.push("name");
  return missing;
}

function validateEventPayload(payload: Record<string, unknown>) {
  const missing = [];
  if (!payload.preferred_date) missing.push("preferred_date");
  return missing;
}

async function syncReservation(
  db: NonNullable<ReturnType<typeof supabaseAdmin>>,
  restaurantId: string,
  sourceId: string,
  action: SyncAction,
  dryRun: boolean,
) {
  const existing = await findImportedRecord(db, "reservations", restaurantId, sourceId);
  const { row, error } = await fetchSourceRow("reservation", sourceId);

  if (!row && action === "cancelled" && existing) {
    if (!dryRun) {
      await db
        .from("reservations")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", existing.id)
        .eq("restaurant_id", restaurantId);
    }
    return { operation: "cancelled_existing", existing_id: existing.id, dryRun };
  }
  if (!row) return { operation: "skipped", error: error || "source_not_found", dryRun };

  const area = normalizeArea(pick(row, ["area", "area_assegnata", "area_evento"]));
  const areaMatch = await findArea(db, restaurantId, area);
  const rawPayload = mapReservationPayload(row, restaurantId, sourceId, action, areaMatch);
  const missing = validateReservationPayload(rawPayload);
  if (missing.length) return { operation: "blocked", missing, dryRun };

  const fallback = existing ? null : await findReservationFallbackMatch(db, restaurantId, rawPayload);
  const target = existing || fallback;
  const payload = mergeSyncMeta(rawPayload, target);

  if (dryRun) {
    return {
      operation: target ? (fallback ? "would_link_update" : "would_update") : "would_insert",
      existing_id: target?.id || null,
      payload,
    };
  }
  if (target) {
    const { error: updateError } = await db
      .from("reservations")
      .update(payload)
      .eq("id", target.id)
      .eq("restaurant_id", restaurantId);
    if (updateError) throw new Error(`reservations update: ${updateError.message}`);
    await runReservationPostInsert({
      sb: db,
      reservationId: target.id,
      restaurantId,
    });
    return { operation: fallback ? "linked_updated" : "updated", id: target.id };
  }

  const { data, error: insertError } = await db.from("reservations").insert(payload).select("id").single();
  if (insertError) throw new Error(`reservations insert: ${insertError.message}`);
  if (data?.id) {
    await runReservationPostInsert({
      sb: db,
      reservationId: String(data.id),
      restaurantId,
    });
  }
  return { operation: "inserted", id: data?.id || null };
}

async function syncEvent(
  db: NonNullable<ReturnType<typeof supabaseAdmin>>,
  restaurantId: string,
  sourceId: string,
  action: SyncAction,
  dryRun: boolean,
) {
  const existing = await findImportedRecord(db, "event_inquiries", restaurantId, sourceId);
  const { row, error } = await fetchSourceRow("event", sourceId);

  if (!row && action === "cancelled" && existing) {
    if (!dryRun) {
      await db
        .from("event_inquiries")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", existing.id)
        .eq("restaurant_id", restaurantId);
    }
    return { operation: "cancelled_existing", existing_id: existing.id, dryRun };
  }
  if (!row) return { operation: "skipped", error: error || "source_not_found", dryRun };

  const payload = mapEventPayload(row, restaurantId, sourceId, action);
  const missing = validateEventPayload(payload);
  if (missing.length) return { operation: "blocked", missing, dryRun };

  if (dryRun) return { operation: existing ? "would_update" : "would_insert", existing_id: existing?.id || null, payload };
  if (existing) {
    const { error: updateError } = await db
      .from("event_inquiries")
      .update(payload)
      .eq("id", existing.id)
      .eq("restaurant_id", restaurantId);
    if (updateError) throw new Error(`event_inquiries update: ${updateError.message}`);
    return { operation: "updated", id: existing.id };
  }

  const { data, error: insertError } = await db.from("event_inquiries").insert(payload).select("id").single();
  if (insertError) throw new Error(`event_inquiries insert: ${insertError.message}`);
  return { operation: "inserted", id: data?.id || null };
}

function normalizeWebhookTable(value: unknown): SyncKind | "" {
  const table = cleanText(value, 80).toLowerCase();
  if (table === RESERVATION_TABLE) return "reservation";
  if (table === EVENT_TABLE) return "event";
  return "";
}

function normalizeWebhookAction(body: SyncBody): SyncAction {
  const actionText = cleanText(body.action || body.type || "updated", 40).toLowerCase();
  if (actionText === "insert" || actionText === "created") return "created";
  if (actionText === "delete" || actionText === "deleted" || actionText === "cancelled") return "cancelled";
  const row = body.record || body.old_record || body.oldRecord || null;
  const rawStatus = cleanText(row?.stato || row?.status, 80).toLowerCase();
  if (/(annull|cancel|cancell)/.test(rawStatus)) return "cancelled";
  return "updated";
}

function normalizeBody(body: SyncBody) {
  const webhookKind = normalizeWebhookTable(body.table);
  const row = body.record || body.old_record || body.oldRecord || null;
  const kind = (webhookKind || cleanText(body.kind || body.type, 40)) as SyncKind;
  const sourceId = cleanText(body.source_id || body.sourceId || row?.id, 120);
  const rawSourceIds = body.source_ids ?? body.sourceIds;
  const sourceIdsInvalid =
    rawSourceIds !== undefined && !Array.isArray(rawSourceIds);
  const sourceIdsTooMany =
    Array.isArray(rawSourceIds) && rawSourceIds.length > MAX_BATCH_SOURCE_IDS;
  const sourceIds = Array.from(
    new Set(
      (Array.isArray(rawSourceIds) ? rawSourceIds : [])
        .map((value) => cleanText(value, 120))
        .filter(Boolean),
    ),
  );
  const action = normalizeWebhookAction(body);
  const dryRun = body.dryRun === true || body.dry_run === true;
  return {
    kind,
    sourceId,
    sourceIds,
    sourceIdsInvalid,
    sourceIdsTooMany,
    action,
    dryRun,
  };
}

export async function GET() {
  return notFound();
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) return notFound();

  const db = supabaseAdmin();
  const restaurantId = targetRestaurantId();
  const sourceDb = sourceClient();
  if (!db || !restaurantId || !sourceDb) {
    return jsonNoStore(
      {
        ok: false,
        error: "sync_not_configured",
        missing: {
          targetDb: !db,
          restaurantId: !restaurantId,
          sourceDb: !sourceDb,
        },
      },
      503,
    );
  }

  let body: SyncBody;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonNoStore({ ok: false, error: "invalid_json_body" }, 400);
    }
    body = parsed as SyncBody;
  } catch {
    return jsonNoStore({ ok: false, error: "invalid_json" }, 400);
  }

  const {
    kind,
    sourceId,
    sourceIds,
    sourceIdsInvalid,
    sourceIdsTooMany,
    action,
    dryRun,
  } = normalizeBody(body);
  if (kind !== "reservation" && kind !== "event") {
    return jsonNoStore({ ok: false, error: "invalid_kind" }, 400);
  }
  if (sourceIdsInvalid) {
    return jsonNoStore({ ok: false, error: "source_ids_must_be_array" }, 400);
  }
  if (sourceIdsTooMany) {
    return jsonNoStore(
      {
        ok: false,
        error: "source_ids_batch_too_large",
        max_source_ids: MAX_BATCH_SOURCE_IDS,
      },
      413,
    );
  }
  if (!sourceId && !sourceIds.length) {
    return jsonNoStore({ ok: false, error: "missing_source_id" }, 400);
  }

  try {
    if (sourceIds.length) {
      const results: Array<Record<string, unknown>> = [];
      for (const id of sourceIds) {
        try {
          const result =
            kind === "event"
              ? await syncEvent(db, restaurantId, id, action, dryRun)
              : await syncReservation(db, restaurantId, id, action, dryRun);
          results.push({ source_id: id, ok: true, ...result });
        } catch (error) {
          results.push({
            source_id: id,
            ok: false,
            operation: "failed",
            error: error instanceof Error ? error.message : "sync_failed",
          });
        }
      }

      const count = (operations: string[]) =>
        results.filter((result) => operations.includes(String(result.operation))).length;
      const summary = {
        inserted: count(["inserted", "would_insert"]),
        already_present: count([
          "updated",
          "linked_updated",
          "would_update",
          "would_link_update",
        ]),
        skipped: count(["skipped", "blocked"]),
        failed: results.filter((result) => result.ok === false).length,
      };

      return jsonNoStore(
        {
          ok: summary.failed === 0,
          kind,
          action,
          dry_run: dryRun,
          summary,
          results,
        },
        summary.failed === 0 ? 200 : 207,
      );
    }

    const result =
      kind === "event"
        ? await syncEvent(db, restaurantId, sourceId, action, dryRun)
        : await syncReservation(db, restaurantId, sourceId, action, dryRun);
    return jsonNoStore({ ok: true, kind, source_id: sourceId, action, ...result });
  } catch (error) {
    return jsonNoStore(
      {
        ok: false,
        kind,
        source_id: sourceId,
        action,
        error: error instanceof Error ? error.message : "sync_failed",
      },
      500,
    );
  }
}
