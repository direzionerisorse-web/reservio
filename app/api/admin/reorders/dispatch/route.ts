import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

type JsonRecord = Record<string, unknown>;

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function safeStr(value: unknown, max = 500): string {
  const s = typeof value === "string" ? value.trim() : "";
  return s.slice(0, max);
}

function makeDispatchToken(): string {
  return `${randomBytes(12).toString("hex")}${randomBytes(12).toString("hex")}`;
}

function buildDispatchUrl(origin: string, token: string): string {
  return `${origin}/rd/${encodeURIComponent(token)}`;
}

function json(status: number, body: JsonRecord) {
  return NextResponse.json(body, { status });
}

export async function POST(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return json(500, {
      ok: false,
      error: "Configurazione Supabase incompleta.",
    });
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
    error: userError,
  } = await userClient.auth.getUser();

  if (userError || !user) {
    return json(401, {
      ok: false,
      error: "Sessione non valida.",
    });
  }

  let body: JsonRecord;
  try {
    body = (await req.json()) as JsonRecord;
  } catch {
    return json(400, {
      ok: false,
      error: "Payload non valido.",
    });
  }

  const departmentId = safeStr(body.departmentId, 120);
  const staffId = safeStr(body.staffId, 120);
  const phone = safeStr(body.phone, 60) || null;
  const expiryHoursRaw = Number(body.dispatchExpiryHours);
  const dispatchExpiryHours =
    Number.isFinite(expiryHoursRaw) && expiryHoursRaw > 0
      ? Math.min(168, Math.max(1, Math.floor(expiryHoursRaw)))
      : 72;

  if (!departmentId) {
    return json(400, {
      ok: false,
      error: "departmentId obbligatorio.",
    });
  }

  if (!staffId) {
    return json(400, {
      ok: false,
      error: "staffId obbligatorio.",
    });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "X-Client-Info": "wepax-admin-reorders-dispatch" } },
  });

  const { data: departmentRow, error: departmentError } = await admin
    .from("ops_departments")
    .select("id,restaurant_id,name,is_active")
    .eq("id", departmentId)
    .maybeSingle();

  if (departmentError) {
    return json(500, {
      ok: false,
      error: "Errore nel caricamento reparto.",
      details: departmentError.message,
    });
  }

  if (!departmentRow) {
    return json(404, {
      ok: false,
      error: "Reparto non trovato.",
    });
  }

  if (departmentRow.is_active === false) {
    return json(400, {
      ok: false,
      error: "Il reparto selezionato non è attivo.",
    });
  }

  const restaurantId = asString(departmentRow.restaurant_id);
  if (!restaurantId) {
    return json(400, {
      ok: false,
      error: "restaurant_id reparto non valido.",
    });
  }

  const { data: membershipRow, error: membershipError } = await admin
    .from("restaurant_members")
    .select("restaurant_id,auth_user_id")
    .eq("restaurant_id", restaurantId)
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    return json(500, {
      ok: false,
      error: "Errore nella verifica accesso.",
      details: membershipError.message,
    });
  }

  if (!membershipRow) {
    return json(403, {
      ok: false,
      error: "Accesso negato per questo ristorante.",
    });
  }

  const { data: staffRow, error: staffError } = await admin
    .from("staff_people")
    .select("id,restaurant_id,department_id,full_name,phone")
    .eq("id", staffId)
    .maybeSingle();

  if (staffError) {
    return json(500, {
      ok: false,
      error: "Errore nel caricamento persona.",
      details: staffError.message,
    });
  }

  if (!staffRow) {
    return json(404, {
      ok: false,
      error: "Persona non trovata.",
    });
  }

  if (asString(staffRow.restaurant_id) !== restaurantId) {
    return json(400, {
      ok: false,
      error: "La persona selezionata non appartiene a questo ristorante.",
    });
  }

  if (asString(staffRow.department_id) !== departmentId) {
    return json(400, {
      ok: false,
      error: "La persona selezionata non appartiene al reparto scelto.",
    });
  }

  const dispatchToken = makeDispatchToken();
  const now = new Date();
  const dispatchTokenExpiresAt = new Date(
    now.getTime() + dispatchExpiryHours * 60 * 60 * 1000
  ).toISOString();

  const requestId = `reorder_dispatch|${restaurantId}|${departmentId}|${staffId}|${now.toISOString()}`;
  const origin = req.nextUrl.origin;
  const dispatchUrl = buildDispatchUrl(origin, dispatchToken);

  const payload = {
    restaurant_id: restaurantId,
    department_id: departmentId,
    staff_id: staffId,
    phone: phone || asString(staffRow.phone),
    status: "sent_manual",
    dispatch_token: dispatchToken,
    dispatch_token_expires_at: dispatchTokenExpiresAt,
    sent_at: now.toISOString(),
    request_id: requestId,
    actor_user_id: user.id,
    meta: {
      dispatch: {
        type: "reorder",
        url: dispatchUrl,
        expiry_hours: dispatchExpiryHours,
        department_name: asString(departmentRow.name),
        recipient_name: asString(staffRow.full_name),
      },
    },
  };

  const { data: inserted, error: insertError } = await admin
    .from("ops_reorder_deliveries")
    .insert(payload)
    .select(
      "id,restaurant_id,department_id,staff_id,phone,status,dispatch_token,dispatch_token_expires_at,sent_at,meta,created_at,updated_at"
    )
    .single();

  if (insertError) {
    return json(500, {
      ok: false,
      error: "Errore durante la creazione del link riordino.",
      details: insertError.message,
    });
  }

  return json(200, {
    ok: true,
    delivery: {
      ...inserted,
      dispatch_url: dispatchUrl,
    },
  });
}