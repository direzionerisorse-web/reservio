// app/api/admin/service-orders/sync/route.ts
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

type JsonObject = Record<string, unknown>;

type InsertedIdRow = {
  id?: unknown;
};

type MembershipRow = {
  user_id?: unknown;
  restaurant_id?: unknown;
  role?: unknown;
};

type PostgrestLikeError = {
  code?: unknown;
  message?: unknown;
};

function mustEnv(name: string) {
  const v = process.env[name];
  return v && String(v).trim() ? String(v).trim() : null;
}

function getSupabaseUrl() {
  return (
    mustEnv("SUPABASE_URL") ||
    mustEnv("NEXT_PUBLIC_SUPABASE_URL") ||
    mustEnv("NEXT_PUBLIC_SUPABASE_PROJECT_URL")
  );
}

function getAnonKey() {
  return mustEnv("SUPABASE_ANON_KEY") || mustEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
}

function getServiceRoleKey() {
  return mustEnv("SUPABASE_SERVICE_ROLE_KEY");
}

function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  const raw = String(cookieHeader || "");
  if (!raw) return out;

  const parts = raw
    .split(";")
    .map((p) => p.trim())
    .filter(Boolean);

  for (const p of parts) {
    const idx = p.indexOf("=");
    if (idx <= 0) continue;
    const k = p.slice(0, idx).trim();
    const v = p.slice(idx + 1).trim();
    if (!k) continue;
    out[k] = v;
  }
  return out;
}

function safeDecodeURIComponent(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function extractBearerToken(req: NextRequest): string {
  const auth = req.headers.get("authorization");
  if (auth && /^Bearer\s+/i.test(auth)) {
    const t = auth.replace(/^Bearer\s+/i, "").trim();
    if (t) return t;
  }

  const cookies = parseCookieHeader(req.headers.get("cookie"));
  const direct = cookies["sb-access-token"];
  if (direct) return safeDecodeURIComponent(direct);

  const authTokenCookieKey = Object.keys(cookies).find((k) => /^sb-.*-auth-token$/i.test(k));
  if (authTokenCookieKey) {
    const raw = cookies[authTokenCookieKey];
    try {
      const decoded = safeDecodeURIComponent(raw);
      const obj = JSON.parse(decoded) as JsonObject;
      const t =
        (typeof obj.access_token === "string" ? obj.access_token : "") ||
        (typeof (obj.currentSession as JsonObject | undefined)?.access_token === "string"
          ? String((obj.currentSession as JsonObject).access_token)
          : "") ||
        (typeof (obj.session as JsonObject | undefined)?.access_token === "string"
          ? String((obj.session as JsonObject).access_token)
          : "");
      if (t && typeof t === "string") return t.trim();
    } catch {
      // ignore
    }
  }

  return "";
}

function safeStr(v: unknown, max = 1600) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  return s.length > max ? s.slice(0, max) : s;
}

function isValidUuid(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

function isISODate(v: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function clampInt(n: unknown) {
  const x =
    typeof n === "number" && Number.isFinite(n)
      ? n
      : parseInt(String(n || "0"), 10);
  if (!Number.isFinite(x)) return 0;
  return Math.max(0, Math.floor(x));
}

function normalizeRequestId(raw: unknown) {
  const s = safeStr(raw, 160);
  if (!s) return "";
  return s.replace(/\s+/g, " ").trim();
}

function getRequestId(req: NextRequest, body: SyncPayload | null): string {
  const h1 = req.headers.get("x-request-id");
  const h2 = req.headers.get("x-idempotency-key");
  const h3 = req.headers.get("idempotency-key");
  const fromHeader = normalizeRequestId(h1 || h2 || h3);

  const fromBody = normalizeRequestId(body?.request_id);

  const picked = fromHeader || fromBody;
  if (picked) return picked;

  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
}

function devIdempoHashShort(raw: string) {
  const s = safeStr(raw, 256);
  if (!s) return "";
  return crypto.createHash("sha256").update(s, "utf8").digest("hex").slice(0, 12);
}

function devIdempoBump(params: {
  endpoint: string;
  restaurant_id: string;
  request_id?: string | null;
  deduped: boolean;
  hit_type?: "normal" | "idempotent" | "dedupe";
}) {
  if (process.env.NODE_ENV === "production") return;

  const endpoint = safeStr(params.endpoint, 80) || "unknown";
  const restaurant_id = safeStr(params.restaurant_id, 80) || "unknown";
  const rid_hash = params.request_id ? devIdempoHashShort(params.request_id) : "";
  const deduped = !!params.deduped;
  const hit_type = params.hit_type || (deduped ? "idempotent" : "normal");

  try {
    type IdempoCounters = {
      hits: number;
      dedupes: number;
      byEndpoint: Record<string, { hits: number; dedupes: number }>;
    };

    const g = globalThis as typeof globalThis & {
      __WEPAX_IDEMPO__?: IdempoCounters;
    };

    if (!g.__WEPAX_IDEMPO__) {
      g.__WEPAX_IDEMPO__ = {
        hits: 0,
        dedupes: 0,
        byEndpoint: {},
      };
    }

    g.__WEPAX_IDEMPO__.hits = clampInt(g.__WEPAX_IDEMPO__.hits) + 1;
    if (deduped) g.__WEPAX_IDEMPO__.dedupes = clampInt(g.__WEPAX_IDEMPO__.dedupes) + 1;

    const cur = g.__WEPAX_IDEMPO__.byEndpoint?.[endpoint] || { hits: 0, dedupes: 0 };
    cur.hits = clampInt(cur.hits) + 1;
    if (deduped) cur.dedupes = clampInt(cur.dedupes) + 1;
    g.__WEPAX_IDEMPO__.byEndpoint[endpoint] = cur;

    console.debug("[idempo]", {
      endpoint,
      restaurant_id,
      rid_hash: rid_hash || null,
      deduped,
      hit_type,
      counters: {
        hits: g.__WEPAX_IDEMPO__.hits,
        dedupes: g.__WEPAX_IDEMPO__.dedupes,
        endpoint_hits: cur.hits,
        endpoint_dedupes: cur.dedupes,
      },
    });
  } catch {
    // must never break endpoint
  }
}

type SyncPayload = {
  restaurant_id: string;
  service_date: string;
  request_id?: string;
  event_type?: string;
  event_time?: string;
  location?: string;
  adults?: number;
  children?: number;
  contact_name?: string;
  contact_phone?: string;
  menu?: string;
  drinks?: string;
  dept_tasks?: Record<string, string>;
  recommendations?: string;
  internal_notes?: string;
};

function fmtDateIT(iso: string) {
  const [y, m, d] = iso.split("-").map((v) => parseInt(v, 10));
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function normalizeTimeHHMM(v: string | undefined | null) {
  const s = String(v || "").trim();
  if (!s) return "";
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return s;
  const hh = String(m[1]).padStart(2, "0");
  const mm = String(m[2]).padStart(2, "0");
  return `${hh}:${mm}`;
}

function buildOrderTitle(p: SyncPayload) {
  const who = safeStr(p.contact_name, 80) || "Cliente";
  const type = safeStr(p.event_type, 60);
  if (type) return safeStr(`Evento: ${type} · ${who}`, 80);
  return safeStr(`Ordine di servizio · ${who}`, 80);
}

function buildOrderMessage(p: SyncPayload) {
  const dateLabel = fmtDateIT(p.service_date);
  const time = normalizeTimeHHMM(p.event_time);
  const place = safeStr(p.location, 120) || "—";
  const type = safeStr(p.event_type, 120) || "—";

  const adults = clampInt(p.adults);
  const children = clampInt(p.children);
  const total = adults + children;

  const refName = safeStr(p.contact_name, 120);
  const refPhone = safeStr(p.contact_phone, 40);

  const lines: string[] = [];
  lines.push(`ORDINE DI SERVIZIO · ${p.service_date}`);
  lines.push(dateLabel);
  lines.push("");

  lines.push(`Evento: ${type}`);
  if (time) lines.push(`Ora: ${time}`);
  lines.push(`Luogo: ${place}`);
  lines.push(`Persone: ${total} (adulti ${adults}${children ? ` + bimbi ${children}` : ""})`);
  lines.push("");

  if (refName || refPhone) {
    lines.push(`Referente: ${refName || "—"}${refPhone ? ` · ${refPhone}` : ""}`);
    lines.push("");
  }

  if (safeStr(p.menu, 5000)) {
    lines.push("MENU");
    lines.push(safeStr(p.menu, 5000));
    lines.push("");
  }

  if (safeStr(p.drinks, 5000)) {
    lines.push("BEVANDE");
    lines.push(safeStr(p.drinks, 5000));
    lines.push("");
  }

  const tasks = p.dept_tasks && typeof p.dept_tasks === "object" ? p.dept_tasks : null;
  if (tasks) {
    const entries = Object.entries(tasks).filter(([, v]) => safeStr(v, 2000));
    if (entries.length) {
      lines.push("ISTRUZIONI PER REPARTI");
      for (const [deptId, txt] of entries.slice(0, 12)) {
        lines.push("");
        lines.push(`• Reparto ${deptId}`);
        lines.push(safeStr(txt, 2000));
      }
      lines.push("");
    }
  }

  const rec = safeStr(p.recommendations, 4000);
  const notes = safeStr(p.internal_notes, 4000);
  if (rec || notes) {
    lines.push("NOTE INTERNE");
    if (rec) {
      lines.push("");
      lines.push("Raccomandazioni:");
      lines.push(rec);
    }
    if (notes) {
      lines.push("");
      lines.push("Note:");
      lines.push(notes);
    }
  }

  return lines.join("\n").trim();
}

function getPostgrestCode(error: unknown) {
  const code = (error as PostgrestLikeError | null)?.code;
  return typeof code === "string" ? code : "";
}

function getPostgrestMessage(error: unknown, fallback: string) {
  const message = (error as PostgrestLikeError | null)?.message;
  return typeof message === "string" && message.trim() ? message : fallback;
}

export async function POST(req: NextRequest) {
  try {
    const bodyRaw = (await req.json().catch(() => null)) as unknown;
    const body = bodyRaw && typeof bodyRaw === "object" ? (bodyRaw as SyncPayload) : null;

    const restaurantId = String(body?.restaurant_id || "").trim();
    const serviceDate = String(body?.service_date || "").trim();

    if (!restaurantId || !isValidUuid(restaurantId)) {
      return NextResponse.json(
        { ok: false, error: "Ristorante mancante o non valido." },
        { status: 400 },
      );
    }
    if (!serviceDate || !isISODate(serviceDate)) {
      return NextResponse.json({ ok: false, error: "Data non valida." }, { status: 400 });
    }

    const url = getSupabaseUrl();
    const anonKey = getAnonKey();
    const serviceKey = getServiceRoleKey();
    if (!url || !anonKey || !serviceKey) {
      return NextResponse.json(
        { ok: false, error: "Configurazione server incompleta." },
        { status: 500 },
      );
    }

    const token = extractBearerToken(req);
    if (!token) {
      return NextResponse.json({ ok: false, error: "Accesso non autorizzato." }, { status: 401 });
    }

    const authClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: userData, error: userErr } = await authClient.auth.getUser();
    const user = userData?.user ?? null;
    if (userErr || !user?.id) {
      return NextResponse.json({ ok: false, error: "Accesso non autorizzato." }, { status: 401 });
    }

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "X-Client-Info": "wepax-admin-service-orders-sync" } },
    });

    const { data: mem, error: memErr } = await admin
      .from("restaurant_members")
      .select("user_id,restaurant_id,role")
      .eq("restaurant_id", restaurantId)
      .eq("user_id", user.id)
      .maybeSingle();

    const memUserId =
      mem && typeof (mem as MembershipRow).user_id === "string"
        ? String((mem as MembershipRow).user_id)
        : "";

    if (memErr || !memUserId) {
      return NextResponse.json(
        { ok: false, error: "Permesso negato per questo ristorante." },
        { status: 403 },
      );
    }

    const requestId = getRequestId(req, body);

    if (requestId) {
      const { data: byReq, error: byReqErr } = await admin
        .from("ops_service_orders")
        .select("id")
        .eq("restaurant_id", restaurantId)
        .eq("request_id", requestId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (byReqErr) {
        devIdempoBump({
          endpoint: "admin/service-orders/sync",
          restaurant_id: restaurantId,
          request_id: requestId,
          deduped: false,
          hit_type: "normal",
        });
        return NextResponse.json(
          { ok: false, error: "Errore verifica idempotenza ordine." },
          { status: 500 },
        );
      }

      const byReqId =
        byReq && typeof (byReq as InsertedIdRow).id === "string"
          ? String((byReq as InsertedIdRow).id)
          : "";

      if (byReqId) {
        devIdempoBump({
          endpoint: "admin/service-orders/sync",
          restaurant_id: restaurantId,
          request_id: requestId,
          deduped: true,
          hit_type: "idempotent",
        });
        return NextResponse.json({
          ok: true,
          order_id: byReqId,
          order: { id: byReqId },
          idempotent: true,
        });
      }
    }

    const adults = clampInt(body?.adults);
    const children = clampInt(body?.children);
    const total = adults + children;

    const time = normalizeTimeHHMM(body?.event_time);

    const targets = {
      kind: "staff_service_order_v2",
      source: "staff_service_orders",
      service_date: serviceDate,
      event_type: safeStr(body?.event_type, 140) || null,
      event_time: time || null,
      location: safeStr(body?.location, 140) || null,
      guests_total: total,
      guests_adults: adults,
      guests_children: children,
      contact: {
        full_name: safeStr(body?.contact_name, 120) || null,
        phone: safeStr(body?.contact_phone, 40) || null,
      },
    };

    const now = new Date().toISOString();
    const title = buildOrderTitle({
      ...body,
      restaurant_id: restaurantId,
      service_date: serviceDate,
      adults,
      children,
    });
    const message = buildOrderMessage({
      ...body,
      restaurant_id: restaurantId,
      service_date: serviceDate,
      adults,
      children,
      event_time: time,
    });

    const dedupTargets = {
      kind: "staff_service_order_v2",
      source: "staff_service_orders",
    };

    const { data: existing, error: exErr } = await admin
      .from("ops_service_orders")
      .select("id,created_at")
      .eq("restaurant_id", restaurantId)
      .eq("service_date", serviceDate)
      .contains("targets", dedupTargets)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (exErr) {
      devIdempoBump({
        endpoint: "admin/service-orders/sync",
        restaurant_id: restaurantId,
        request_id: requestId || null,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json(
        { ok: false, error: "Errore ricerca ordine esistente." },
        { status: 500 },
      );
    }

    const existingId =
      existing && typeof (existing as InsertedIdRow).id === "string"
        ? String((existing as InsertedIdRow).id)
        : "";

    if (existingId) {
      const { data: updated, error: upErr } = await admin
        .from("ops_service_orders")
        .update({
          title,
          message,
          targets,
          request_id: requestId || null,
          actor_user_id: user.id,
          updated_at: now,
        })
        .eq("restaurant_id", restaurantId)
        .eq("id", existingId)
        .select("id")
        .maybeSingle();

      if (upErr) {
        devIdempoBump({
          endpoint: "admin/service-orders/sync",
          restaurant_id: restaurantId,
          request_id: requestId || null,
          deduped: false,
          hit_type: "normal",
        });
        return NextResponse.json(
          { ok: false, error: getPostgrestMessage(upErr, "Errore aggiornamento ordine.") },
          { status: 500 },
        );
      }

      const updatedId =
        updated && typeof (updated as InsertedIdRow).id === "string"
          ? String((updated as InsertedIdRow).id)
          : existingId;

      devIdempoBump({
        endpoint: "admin/service-orders/sync",
        restaurant_id: restaurantId,
        request_id: requestId || null,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json({
        ok: true,
        order_id: updatedId,
        order: { id: updatedId },
      });
    }

    const { data: inserted, error: insErr } = await admin
      .from("ops_service_orders")
      .insert({
        restaurant_id: restaurantId,
        service_date: serviceDate,
        status: "open",
        title,
        message,
        targets,
        request_id: requestId || null,
        actor_user_id: user.id,
        created_by_auth_user_id: user.id,
        created_at: now,
        updated_at: now,
      })
      .select("id")
      .maybeSingle();

    if (insErr) {
      const code = getPostgrestCode(insErr);
      const msg = getPostgrestMessage(insErr, "");

      if (requestId && (code === "23505" || /duplicate key/i.test(msg))) {
        const { data: again, error: againErr } = await admin
          .from("ops_service_orders")
          .select("id")
          .eq("restaurant_id", restaurantId)
          .eq("request_id", requestId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!againErr) {
          const againId =
            again && typeof (again as InsertedIdRow).id === "string"
              ? String((again as InsertedIdRow).id)
              : null;
          if (againId) {
            devIdempoBump({
              endpoint: "admin/service-orders/sync",
              restaurant_id: restaurantId,
              request_id: requestId,
              deduped: true,
              hit_type: "dedupe",
            });
            return NextResponse.json({
              ok: true,
              order_id: againId,
              order: { id: againId },
              idempotent: true,
            });
          }
        }
      }

      devIdempoBump({
        endpoint: "admin/service-orders/sync",
        restaurant_id: restaurantId,
        request_id: requestId || null,
        deduped: false,
        hit_type: "normal",
      });
      return NextResponse.json(
        { ok: false, error: getPostgrestMessage(insErr, "Errore creazione ordine.") },
        { status: 500 },
      );
    }

    const insertedId =
      inserted && typeof (inserted as InsertedIdRow).id === "string"
        ? String((inserted as InsertedIdRow).id)
        : null;

    devIdempoBump({
      endpoint: "admin/service-orders/sync",
      restaurant_id: restaurantId,
      request_id: requestId || null,
      deduped: false,
      hit_type: "normal",
    });

    return NextResponse.json({
      ok: true,
      order_id: insertedId,
      order: insertedId ? { id: insertedId } : null,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Errore imprevisto." }, { status: 500 });
  }
}