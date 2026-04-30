// app/api/join/accept/route.ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

type InviteRole = "owner" | "admin" | "manager" | "staff";

type InviteRow = {
  id: string;
  restaurant_id: string;
  full_name: string | null;
  email: string | null;
  role: string | null;
  phone: string | null;
  telegram_chat_id: string | null;
  token: string;
  status: string | null;
  expires_at: string | null;
  accepted_at: string | null;
  accepted_auth_user_id: string | null;
};

function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "cache-control": "no-store",
    },
  });
}

function safeStr(value: unknown, max = 500) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function cleanEmail(value: unknown) {
  return safeStr(value, 320).toLowerCase();
}

function normalizeRole(value: unknown): InviteRole {
  const role = safeStr(value, 40).toLowerCase();

  if (
    role === "owner" ||
    role === "admin" ||
    role === "manager" ||
    role === "staff"
  ) {
    return role;
  }

  return "staff";
}

function parseCookieSessionValue(raw: string | undefined): string {
  if (!raw) return "";

  const candidates = [raw];

  try {
    candidates.push(decodeURIComponent(raw));
  } catch {
    // no-op
  }

  for (const candidate of candidates) {
    const value = candidate.trim();
    if (!value) continue;

    if (value.startsWith("eyJ")) return value;

    try {
      const parsed = JSON.parse(value);

      if (typeof parsed?.access_token === "string") {
        return parsed.access_token.trim();
      }

      if (typeof parsed?.currentSession?.access_token === "string") {
        return parsed.currentSession.access_token.trim();
      }

      if (typeof parsed?.session?.access_token === "string") {
        return parsed.session.access_token.trim();
      }

      if (Array.isArray(parsed) && typeof parsed[0] === "string") {
        return parsed[0].trim();
      }
    } catch {
      // no-op
    }
  }

  return "";
}

function extractAccessToken(req: NextRequest) {
  const auth = req.headers.get("authorization") || "";
  const bearer = auth.toLowerCase().startsWith("bearer ")
    ? auth.slice(7).trim()
    : "";

  if (bearer) return bearer;

  const directAuthToken = parseCookieSessionValue(
    req.cookies.get("auth-token")?.value,
  );
  if (directAuthToken) return directAuthToken;

  const directSupabaseToken = parseCookieSessionValue(
    req.cookies.get("sb-access-token")?.value,
  );
  if (directSupabaseToken) return directSupabaseToken;

  const authCookie = req
    .cookies
    .getAll()
    .find((cookie) => /^sb-.*-auth-token$/i.test(cookie.name));

  return parseCookieSessionValue(authCookie?.value);
}

function isExpired(expiresAt: string | null) {
  if (!expiresAt) return false;

  const expires = new Date(expiresAt).getTime();
  if (!Number.isFinite(expires)) return false;

  return expires < Date.now();
}

function getUserDisplayName(user: any, invite: InviteRow) {
  const metaName = safeStr(
    user?.user_metadata?.full_name ||
      user?.user_metadata?.name ||
      user?.user_metadata?.display_name,
    160,
  );

  return (
    safeStr(invite.full_name, 160) ||
    metaName ||
    cleanEmail(user?.email) ||
    "Membro"
  );
}

export async function POST(req: NextRequest) {
  try {
    const sb = supabaseAdmin();

    if (!sb) {
      return json({ ok: false, error: "Configurazione mancante." }, 500);
    }

    const body = await req.json().catch(() => null);
    const token = safeStr(body?.token, 260);

    if (!token || token.length < 16) {
      return json({ ok: false, error: "Invito non valido." }, 400);
    }

    const { data: invite, error: inviteError } = await sb
      .from("restaurant_member_invites")
      .select(
        "id,restaurant_id,full_name,email,role,phone,telegram_chat_id,token,status,expires_at,accepted_at,accepted_auth_user_id",
      )
      .eq("token", token)
      .maybeSingle();

    if (inviteError) throw inviteError;

    if (!invite) {
      return json({ ok: false, error: "Invito non trovato." }, 404);
    }

    const inviteRow = invite as InviteRow;
    const status = safeStr(inviteRow.status, 40).toLowerCase();

    if (status === "revoked") {
      return json({ ok: false, error: "Questo invito è stato revocato." }, 410);
    }

    if (status === "expired" || isExpired(inviteRow.expires_at)) {
      await sb
        .from("restaurant_member_invites")
        .update({ status: "expired" })
        .eq("id", inviteRow.id);

      return json({ ok: false, error: "Questo invito è scaduto." }, 410);
    }

    const accessToken = extractAccessToken(req);

    if (!accessToken) {
      return json(
        {
          ok: false,
          needsLogin: true,
          error: "Accedi con la tua email per accettare l’invito.",
        },
        401,
      );
    }

    const { data: userData, error: userError } =
      await sb.auth.getUser(accessToken);

    if (userError || !userData?.user?.id) {
      return json(
        {
          ok: false,
          needsLogin: true,
          error: "Sessione non valida. Accedi di nuovo e riapri il link.",
        },
        401,
      );
    }

    const user = userData.user;
    const userEmail = cleanEmail(user.email);
    const invitedEmail = cleanEmail(inviteRow.email);

    if (invitedEmail && userEmail && invitedEmail !== userEmail) {
      return json(
        {
          ok: false,
          error:
            "Questo invito è collegato a un’altra email. Accedi con l’email invitata.",
        },
        403,
      );
    }

    if (!userEmail && invitedEmail) {
      return json(
        {
          ok: false,
          error:
            "Non riesco a verificare l’email dell’account. Accedi di nuovo e riprova.",
        },
        403,
      );
    }

    const role = normalizeRole(inviteRow.role);
    const fullName = getUserDisplayName(user, inviteRow);

    const memberPayload = {
      restaurant_id: inviteRow.restaurant_id,
      auth_user_id: user.id,
      user_id: user.id,
      role,
      email: userEmail || invitedEmail || null,
      full_name: fullName,
      phone: safeStr(inviteRow.phone, 80) || null,
      telegram_chat_id: safeStr(inviteRow.telegram_chat_id, 120) || null,
    };

    const { data: existingMember, error: existingError } = await sb
      .from("restaurant_members")
      .select("id")
      .eq("restaurant_id", inviteRow.restaurant_id)
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (existingError) throw existingError;

    let memberId = "";

    if (existingMember?.id) {
      const { data: updatedMember, error: updateMemberError } = await sb
        .from("restaurant_members")
        .update(memberPayload)
        .eq("id", existingMember.id)
        .select("id")
        .single();

      if (updateMemberError) throw updateMemberError;
      memberId = String(updatedMember?.id || existingMember.id);
    } else {
      const { data: insertedMember, error: insertMemberError } = await sb
        .from("restaurant_members")
        .insert(memberPayload)
        .select("id")
        .single();

      if (insertMemberError) throw insertMemberError;
      memberId = String(insertedMember?.id || "");
    }

    const { error: acceptError } = await sb
      .from("restaurant_member_invites")
      .update({
        status: "accepted",
        accepted_at: new Date().toISOString(),
        accepted_auth_user_id: user.id,
      })
      .eq("id", inviteRow.id);

    if (acceptError) throw acceptError;

    return json({
      ok: true,
      member_id: memberId,
      restaurant_id: inviteRow.restaurant_id,
      role,
      dashboard_url: "/admin/admin-dashboard",
    });
  } catch (err: any) {
    console.error("POST /api/join/accept error:", err);

    return json(
      {
        ok: false,
        error: err?.message || "Non riesco ad accettare l’invito.",
      },
      500,
    );
  }
}