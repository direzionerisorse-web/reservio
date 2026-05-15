import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

type JsonRecord = Record<string, unknown>;

function json(status: number, body: JsonRecord) {
  return NextResponse.json(body, { status });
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

function makePublicToken() {
  return `${randomBytes(16).toString("hex")}${randomBytes(16).toString("hex")}`;
}

function todayDateOnly() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function cleanItems(input: unknown) {
  if (!Array.isArray(input)) return [];

  return input
    .map((raw) => {
      if (!isPlainObject(raw)) return null;
      const id = safeStr(raw.id, 180);
      const category = safeStr(raw.category, 120);
      const categoryLabel = safeStr(raw.categoryLabel, 120) || category;
      const categoryIcon = safeStr(raw.categoryIcon, 8);
      const article = safeStr(raw.article, 180);
      const qty = safeStr(raw.qty, 80);
      const departments = Array.isArray(raw.departments)
        ? raw.departments.map((item) => safeStr(item, 80)).filter(Boolean).slice(0, 12)
        : [];

      if (!id || !category || !article) return null;

      return {
        id,
        category,
        categoryLabel,
        categoryIcon,
        article,
        qty,
        departments,
      };
    })
    .filter(Boolean)
    .slice(0, 300);
}

export async function POST(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return json(500, { ok: false, error: "Configurazione Supabase incompleta." });
  }

  const cookieStore = await cookies();
  const userClient = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(nextCookies) {
        for (const cookie of nextCookies) {
          try {
            cookieStore.set(cookie.name, cookie.value, cookie.options);
          } catch {
            // route handler safe no-op
          }
        }
      },
    },
  });

  const {
    data: { user },
  } = await userClient.auth.getUser();

  if (!user) {
    return json(401, { ok: false, error: "Sessione non valida." });
  }

  let body: JsonRecord;
  try {
    body = (await req.json()) as JsonRecord;
  } catch {
    return json(400, { ok: false, error: "Payload non valido." });
  }

  const restaurantId = safeStr(body.restaurantId, 120);
  if (!restaurantId) {
    return json(400, { ok: false, error: "Ristorante mancante." });
  }

  const items = cleanItems(body.items);
  if (!items.length) {
    return json(400, { ok: false, error: "Nessun articolo da inserire nel foglio." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "X-Client-Info": "wepax-reorder-purchase-sheet" } },
  });

  const { data: membershipRow, error: membershipError } = await admin
    .from("restaurant_members")
    .select("restaurant_id,auth_user_id")
    .eq("restaurant_id", restaurantId)
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    return json(500, { ok: false, error: "Errore verifica accesso." });
  }

  if (!membershipRow) {
    return json(403, { ok: false, error: "Accesso negato per questo ristorante." });
  }

  const serviceDate = todayDateOnly();
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const token = makePublicToken();

  const { data: existing } = await (admin as any)
    .from("ops_reorder_purchase_sheets")
    .select("id,public_token,meta")
    .eq("restaurant_id", restaurantId)
    .eq("service_date", serviceDate)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const previousMeta = isPlainObject(existing?.meta) ? existing.meta : {};
  const checklist = isPlainObject(previousMeta.checklist) ? previousMeta.checklist : {};
  const meta = {
    source: "reorder_purchase_sheet",
    generated_at: now,
    service_date: serviceDate,
    items,
    checklist,
  };

  const payload = {
    restaurant_id: restaurantId,
    service_date: serviceDate,
    status: "active",
    public_token: safeStr(existing?.public_token, 200) || token,
    public_token_expires_at: expiresAt,
    created_by: user.id,
    meta,
  };

  const query = existing?.id
    ? (admin as any)
        .from("ops_reorder_purchase_sheets")
        .update(payload)
        .eq("id", existing.id)
        .select("id,public_token,public_token_expires_at,service_date,meta,updated_at")
        .single()
    : (admin as any)
        .from("ops_reorder_purchase_sheets")
        .insert(payload)
        .select("id,public_token,public_token_expires_at,service_date,meta,updated_at")
        .single();

  const { data, error } = await query;

  if (error || !data?.public_token) {
    return json(500, { ok: false, error: "Non sono riuscito a creare il link spunta." });
  }

  const publicUrl = `${req.nextUrl.origin}/ra/${encodeURIComponent(String(data.public_token))}`;

  return json(200, {
    ok: true,
    sheet: {
      id: data.id,
      service_date: data.service_date,
      public_token: data.public_token,
      public_token_expires_at: data.public_token_expires_at,
      public_url: publicUrl,
      meta: data.meta,
      updated_at: data.updated_at,
    },
  });
}
