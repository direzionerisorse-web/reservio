// app/api/admin/event-inquiries/[id]/route.ts
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

type InquiryStatusUI = "new" | "contacted" | "confirmed" | "cancelled" | "closed";

function isAllowedStatus(v: any): v is InquiryStatusUI {
  return (
    v === "new" ||
    v === "contacted" ||
    v === "confirmed" ||
    v === "cancelled" ||
    v === "closed"
  );
}

function safeStr(v: any, max = 140) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  return s.length > max ? s.slice(0, max) : s;
}

function fmtDateOnly(dateISO?: string | null) {
  if (!dateISO) return "—";
  const d = new Date(dateISO);
  if (Number.isNaN(d.getTime())) return String(dateISO);
  return d.toLocaleDateString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function fmtTimeHHMM(timeLike?: string | null) {
  const s = String(timeLike || "").trim();
  if (!s) return "—";
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return s;
  const hh = String(m[1]).padStart(2, "0");
  const mm = String(m[2]).padStart(2, "0");
  return `${hh}:${mm}`;
}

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
  return (
    mustEnv("SUPABASE_ANON_KEY") || mustEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY")
  );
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

function extractBearerToken(req: NextRequest): string {
  // 1) Authorization: Bearer <token>
  const auth = req.headers.get("authorization");
  if (auth && /^Bearer\s+/i.test(auth)) {
    const t = auth.replace(/^Bearer\s+/i, "").trim();
    if (t) return t;
  }

  // 2) Cookie: sb-access-token=<token>
  const cookies = parseCookieHeader(req.headers.get("cookie"));
  const direct = cookies["sb-access-token"];
  if (direct) return decodeURIComponent(direct);

  // 2.5) Cookie: auth-token=<token> (WePAX browser auth cookie)
  const authed = cookies["auth-token"];
  if (authed) return decodeURIComponent(authed);

  // 3) Cookie: sb-<projectref>-auth-token=<urlencoded json>
  const authTokenCookieKey = Object.keys(cookies).find((k) =>
    /^sb-.*-auth-token$/i.test(k),
  );
  if (authTokenCookieKey) {
    const raw = cookies[authTokenCookieKey];
    try {
      const decoded = decodeURIComponent(raw);
      const obj = JSON.parse(decoded);
      const t =
        obj?.access_token ||
        obj?.currentSession?.access_token ||
        obj?.session?.access_token ||
        "";
      if (t && typeof t === "string") return t.trim();
    } catch {
      // ignore
    }
  }

  return "";
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * NOTE TS:
 * - Qui evitiamo di tipizzare "admin" in modo stretto per non incappare in inferenze schema=never.
 * - Safety a runtime: token -> getUser -> membership gate -> service role.
 */
async function ensureEventServiceOrder(args: {
  admin: any; // Supabase client (service role) - intentionally loose typed
  restaurantId: string;
  createdByAuthUserId: string;
  inquiryId: string;
  eventId: string | null;
  fullName: string;
  phone: string;
  email: string;
  preferredDate: string | null;
  preferredTime: string | null;
  pax: number;
  messageFromCustomer: string;
}) {
  const {
    admin,
    restaurantId,
    createdByAuthUserId,
    inquiryId,
    eventId,
    fullName,
    phone,
    email,
    preferredDate,
    preferredTime,
    pax,
    messageFromCustomer,
  } = args;

  const serviceDate = (preferredDate && String(preferredDate)) || todayISO();

  const targets = {
    kind: "event_inquiry_confirmed",
    source: "event_inquiries",
    inquiry_id: inquiryId,
    event_id: eventId,
    preferred_date: preferredDate,
    preferred_time: preferredTime,
    guests_total: Math.max(0, Number(pax) || 0),
    contact: {
      full_name: safeStr(fullName, 120) || null,
      phone: safeStr(phone, 40) || null,
      email: safeStr(email, 140) || null,
    },
  };

  // Dedup soft: se esiste già un ordine agganciato alla inquiry, riusalo
  const { data: existing, error: exErr } = await admin
    .from("ops_service_orders")
    .select("id,created_at")
    .eq("restaurant_id", restaurantId)
    .contains(
      "targets",
      { inquiry_id: inquiryId, source: "event_inquiries" } as any,
    )
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!exErr && (existing as any)?.id) {
    return { id: String((existing as any).id), created: false as const };
  }

  const when = `${fmtDateOnly(preferredDate)} ${fmtTimeHHMM(preferredTime)}`;
  const who = safeStr(fullName || "Cliente", 80) || "Cliente";
  const title = safeStr(`Evento confermato: ${who}`, 80) || "Evento confermato";

  const messageParts: string[] = [];
  messageParts.push(`CLIENTE: ${who}`);
  messageParts.push(`DATA/ORA: ${when}`);
  messageParts.push(`PERSONE: ${Math.max(0, Number(pax) || 0)}`);
  if (phone) messageParts.push(`TELEFONO: ${safeStr(phone, 40)}`);
  if (email) messageParts.push(`EMAIL: ${safeStr(email, 140)}`);
  if (messageFromCustomer) {
    messageParts.push("");
    messageParts.push("NOTE CLIENTE:");
    messageParts.push(safeStr(messageFromCustomer, 1200));
  }

  const now = new Date().toISOString();

  const { data: inserted, error: insErr } = await admin
    .from("ops_service_orders")
    .insert({
      restaurant_id: restaurantId,
      service_date: serviceDate,
      title,
      message: messageParts.join("\n"),
      targets: targets as any,
      created_by_auth_user_id: createdByAuthUserId,
      created_at: now,
      updated_at: now,
    })
    .select("id")
    .maybeSingle();

  if (insErr) {
    return { id: null as any, created: false as const, error: insErr };
  }

  return {
    id: (inserted as any)?.id ? String((inserted as any).id) : null,
    created: true as const,
  };
}

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await ctx.params;
    const inquiryId = String(id || "").trim();
    if (!inquiryId) {
      return NextResponse.json(
        { ok: false, error: "Richiesta non valida." },
        { status: 400 },
      );
    }

    const body = await req.json().catch(() => null);
    const restaurantId = String(body?.restaurant_id || "").trim();
    const nextStatus = body?.status;

    if (!restaurantId) {
      return NextResponse.json(
        { ok: false, error: "Ristorante mancante." },
        { status: 400 },
      );
    }
    if (!isAllowedStatus(nextStatus)) {
      return NextResponse.json(
        { ok: false, error: "Stato non valido." },
        { status: 400 },
      );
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

    // Auth (fail-closed): token da header o cookie
    const token = extractBearerToken(req);
    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Accesso non autorizzato." },
        { status: 401 },
      );
    }

    const authClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: userData, error: userErr } = await authClient.auth.getUser();
    const user = userData?.user ?? null;

    if (userErr || !user?.id) {
      return NextResponse.json(
        { ok: false, error: "Accesso non autorizzato." },
        { status: 401 },
      );
    }

    // Membership gate (tenant-first) con service role
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "X-Client-Info": "wepax-admin-events-route" } },
    });

    const { data: mem, error: memErr } = await admin
      .from("restaurant_members")
      .select("user_id,restaurant_id,role")
      .eq("restaurant_id", restaurantId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (memErr || !(mem as any)?.user_id) {
      return NextResponse.json(
        { ok: false, error: "Permesso negato per questo ristorante." },
        { status: 403 },
      );
    }

    const now = new Date().toISOString();

    const { data: current, error: curErr } = await admin
      .from("event_inquiries")
      .select(
        "id,restaurant_id,event_id,full_name,phone,email,adults,children,guests_total,preferred_date,preferred_time,message,status,source,created_at,updated_at,meta",
      )
      .eq("id", inquiryId)
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (curErr) {
      return NextResponse.json(
        { ok: false, error: "Errore lettura richiesta." },
        { status: 500 },
      );
    }
    if (!(current as any)?.id) {
      return NextResponse.json(
        { ok: false, error: "Richiesta non trovata." },
        { status: 404 },
      );
    }

    const { data: updated, error: upErr } = await admin
      .from("event_inquiries")
      .update({ status: nextStatus, updated_at: now })
      .eq("id", inquiryId)
      .eq("restaurant_id", restaurantId)
      .select(
        "id,restaurant_id,event_id,full_name,phone,email,adults,children,guests_total,preferred_date,preferred_time,message,status,source,created_at,updated_at,meta",
      )
      .maybeSingle();

    if (upErr) {
      return NextResponse.json(
        { ok: false, error: "Errore aggiornamento stato." },
        { status: 500 },
      );
    }

    let serviceOrderId: string | null = null;

    // confirmed -> crea Ordine di Servizio + Director Card (best-effort)
    if (nextStatus === "confirmed") {
      const pax =
        Number((current as any)?.guests_total ?? 0) ||
        (Number((current as any)?.adults ?? 0) || 0) +
          (Number((current as any)?.children ?? 0) || 0);

      try {
        const so = await ensureEventServiceOrder({
          admin,
          restaurantId,
          createdByAuthUserId: user.id,
          inquiryId,
          eventId: (current as any)?.event_id
            ? String((current as any).event_id)
            : null,
          fullName:
            safeStr((current as any)?.full_name || "Cliente", 120) || "Cliente",
          phone: safeStr((current as any)?.phone, 40),
          email: safeStr((current as any)?.email, 140),
          preferredDate: (current as any)?.preferred_date
            ? String((current as any).preferred_date)
            : null,
          preferredTime: (current as any)?.preferred_time
            ? String((current as any).preferred_time)
            : null,
          pax: Math.max(0, Number(pax) || 0),
          messageFromCustomer: safeStr((current as any)?.message, 1600),
        });

        if (so?.id) serviceOrderId = String(so.id);
      } catch {
        // best-effort
      }

      const who =
        safeStr((current as any)?.full_name || "Cliente", 80) || "Cliente";
      const when = `${fmtDateOnly(
        (current as any)?.preferred_date,
      )} ${fmtTimeHHMM((current as any)?.preferred_time)}`;

      const dedupKey = `card:inquiry:confirmed:${inquiryId}`;
      const relatedDate =
        ((current as any)?.preferred_date &&
          String((current as any).preferred_date)) ||
        now.slice(0, 10);

      try {
        await admin.from("ops_director_cards").upsert(
          {
            restaurant_id: restaurantId,
            dedup_key: dedupKey,

            status: "open",
            priority: 60,
            category: "ops",
            related_date: relatedDate,

            title: "Preventivo confermato",
            summary: `${who} ha confermato il preventivo. Data: ${when}. Persone: ${Math.max(
              0,
              Number(pax) || 0,
            )}.`,
            reason: "Conferma cliente: utile finalizzare dettagli e organizzazione.",

            evidence_json: [
              {
                kind: "entity",
                source: "event_inquiries",
                query_ref: "inquiry_confirmed",
                window: { date: relatedDate },
                value: {
                  inquiry_id: inquiryId,
                  event_id: (current as any)?.event_id ?? null,
                  service_order_id: serviceOrderId,
                  full_name: safeStr((current as any)?.full_name, 120) || null,
                  phone: safeStr((current as any)?.phone, 40) || null,
                  email: safeStr((current as any)?.email, 120) || null,
                  preferred_date: (current as any)?.preferred_date ?? null,
                  preferred_time: (current as any)?.preferred_time ?? null,
                  guests_total: Math.max(0, Number(pax) || 0),
                },
              },
            ] as any,

            cta_json: {
              type: "open_view",
              label: serviceOrderId
                ? "Apri ordine di servizio"
                : "Apri richieste preventivo",
              href: serviceOrderId
                ? `/admin/service-orders/${serviceOrderId}`
                : "/admin/events/inquiries",
            } as any,

            tags: ["events", "preventivi", "director2030"],
            payload_json: {
              inquiry_id: inquiryId,
              event_id: (current as any)?.event_id ?? null,
              service_order_id: serviceOrderId,
              preferred_date: (current as any)?.preferred_date ?? null,
              preferred_time: (current as any)?.preferred_time ?? null,
              guests_total: Math.max(0, Number(pax) || 0),
            } as any,
          } as any,
          { onConflict: "restaurant_id,dedup_key" } as any,
        );
      } catch {
        // best-effort
      }
    }

    return NextResponse.json({
      ok: true,
      inquiry: (updated as any) ?? (current as any),
      service_order_id: serviceOrderId,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Errore imprevisto." },
      { status: 500 },
    );
  }
}