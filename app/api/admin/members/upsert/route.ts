// app/api/admin/members/upsert/route.ts

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type MemberRole = "owner" | "admin" | "manager" | "staff";

type RequestBody = {
  restaurant_id?: string;
  restaurantId?: string;
  full_name?: string;
  fullName?: string;
  email?: string;
  role?: string;
  phone?: string;
  telegram_chat_id?: string;
  telegramChatId?: string;
};

const ALLOWED_ROLES: MemberRole[] = ["owner", "admin", "manager", "staff"];

function json(status: number, payload: Record<string, unknown>) {
  return NextResponse.json(payload, { status });
}

function cleanText(value: unknown, max = 500) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  return text.length > max ? text.slice(0, max) : text;
}

function normalizeRole(value: unknown): MemberRole {
  const role = cleanText(value, 40).toLowerCase();

  if (role === "proprietario") return "owner";
  if (role === "direttore") return "manager";
  if (role === "responsabile") return "manager";
  if (role === "staff") return "staff";
  if (role === "admin") return "admin";
  if (role === "manager") return "manager";
  if (role === "owner") return "owner";

  return "staff";
}

function isAllowedRole(value: string): value is MemberRole {
  return ALLOWED_ROLES.includes(value as MemberRole);
}

function getBearerToken(req: NextRequest) {
  const header = req.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || "";
}

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Configurazione Supabase server mancante.");
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const sb = getSupabaseAdmin();
    const token = getBearerToken(req);

    if (!token) {
      return json(401, {
        ok: false,
        error: "Sessione non valida. Ricarica la pagina e riprova.",
      });
    }

    const {
      data: authData,
      error: authError,
    } = await sb.auth.getUser(token);

    const callerUserId = authData?.user?.id || "";

    if (authError || !callerUserId) {
      return json(401, {
        ok: false,
        error: "Utente non riconosciuto. Accedi di nuovo e riprova.",
      });
    }

    const body = (await req.json().catch(() => null)) as RequestBody | null;

    const restaurantId = cleanText(body?.restaurant_id || body?.restaurantId, 120);
    const fullName = cleanText(body?.full_name || body?.fullName, 180);
    const email = cleanText(body?.email, 260).toLowerCase();
    const phone = cleanText(body?.phone, 80) || null;
    const telegramChatId =
      cleanText(body?.telegram_chat_id || body?.telegramChatId, 120) || null;
    const role = normalizeRole(body?.role);

    if (!restaurantId) {
      return json(400, {
        ok: false,
        error: "Ristorante mancante.",
      });
    }

    if (!fullName && !email) {
      return json(400, {
        ok: false,
        error: "Inserisci almeno nome o email.",
      });
    }

    if (!isAllowedRole(role)) {
      return json(400, {
        ok: false,
        error: "Ruolo non valido.",
      });
    }

    const { data: callerMember, error: callerError } = await sb
      .from("restaurant_members")
      .select("id, role")
      .eq("restaurant_id", restaurantId)
      .or(`user_id.eq.${callerUserId},auth_user_id.eq.${callerUserId}`)
      .maybeSingle();

    if (callerError || !callerMember?.id) {
      return json(403, {
        ok: false,
        error: "Non risulti membro di questo ristorante.",
      });
    }

    const callerRole = cleanText(callerMember.role, 40).toLowerCase();

    if (!["owner", "admin"].includes(callerRole)) {
      return json(403, {
        ok: false,
        error: "Solo proprietario o admin possono modificare il team.",
      });
    }

    const { data: usersPage, error: usersError } =
      email
        ? await sb.auth.admin.listUsers({
            page: 1,
            perPage: 1000,
          })
        : { data: null, error: null };

    if (usersError) {
      return json(500, {
        ok: false,
        error: "Lettura utenti non riuscita.",
      });
    }

    const targetUser =
      usersPage?.users?.find(
        (user) => cleanText(user.email, 260).toLowerCase() === email,
      ) || null;

    if (!targetUser?.id) {
      return json(404, {
        ok: false,
        error:
          "Utente non registrato. Usa il flusso invito oppure fai registrare prima la persona.",
      });
    }

    const targetUserId = targetUser.id;

    const { data: existingMember, error: existingError } = await sb
      .from("restaurant_members")
      .select("id")
      .eq("restaurant_id", restaurantId)
      .or(`user_id.eq.${targetUserId},auth_user_id.eq.${targetUserId}`)
      .maybeSingle();

    if (existingError) {
      return json(500, {
        ok: false,
        error: "Controllo membro non riuscito.",
      });
    }

    const payload = {
      restaurant_id: restaurantId,
      user_id: targetUserId,
      auth_user_id: targetUserId,
      full_name: fullName || targetUser.email || "Membro team",
      email: email || targetUser.email || null,
      role,
      phone,
      telegram_chat_id: telegramChatId,
    };

    if (existingMember?.id) {
      const { data, error } = await sb
        .from("restaurant_members")
        .update({
          full_name: payload.full_name,
          email: payload.email,
          role: payload.role,
          phone: payload.phone,
          telegram_chat_id: payload.telegram_chat_id,
        })
        .eq("id", existingMember.id)
        .eq("restaurant_id", restaurantId)
        .select(
          "id, restaurant_id, user_id, auth_user_id, full_name, email, role, phone, telegram_chat_id, created_at",
        )
        .maybeSingle();

      if (error || !data) {
        return json(500, {
          ok: false,
          error: error?.message || "Aggiornamento membro non riuscito.",
        });
      }

      return json(200, {
        ok: true,
        member: data,
      });
    }

    const { data, error } = await sb
      .from("restaurant_members")
      .insert(payload)
      .select(
        "id, restaurant_id, user_id, auth_user_id, full_name, email, role, phone, telegram_chat_id, created_at",
      )
      .maybeSingle();

    if (error || !data) {
      return json(500, {
        ok: false,
        error: error?.message || "Creazione membro non riuscita.",
      });
    }

    return json(200, {
      ok: true,
      member: data,
    });
  } catch (error) {
    return json(500, {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Operazione team non riuscita.",
    });
  }
}