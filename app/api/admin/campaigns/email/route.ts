import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

type Body = {
  restaurantId?: string;
  subject?: string;
  message?: string;
  onlyConsented?: boolean;
  tags?: string[];
};

const isUuid = (v?: string) =>
  !!v &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

const normalizeEmail = (e: string) => e.trim().toLowerCase();
const looksLikeEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

function chunk<T>(arr: T[], size: number) {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function getSupabaseBase() {
  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    "";
  const anon =
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  return { url, anon, service };
}

async function sendResendEmail(args: {
  apiKey: string;
  from: string;
  to: string;
  subject: string;
  html: string;
}) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${args.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: args.from,
      to: args.to,
      subject: args.subject,
      html: args.html,
    }),
  });

  if (!r.ok) {
    throw new Error("provider_error");
  }
}

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice("Bearer ".length).trim()
      : "";

    if (!token)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await req.json().catch(() => ({}))) as Body;

    const restaurantId = (body.restaurantId || "").trim();
    const subject = (body.subject || "").trim();
    const message = (body.message || "").trim();
    const onlyConsented = body.onlyConsented !== false; // default true
    const tags = Array.isArray(body.tags)
      ? body.tags
          .map(String)
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    if (!isUuid(restaurantId)) {
      return NextResponse.json(
        { error: "Invalid restaurantId" },
        { status: 400 },
      );
    }
    if (!subject || !message) {
      return NextResponse.json(
        { error: "Missing subject/message" },
        { status: 400 },
      );
    }

    const {
      url: SUPABASE_URL,
      anon: SUPABASE_ANON_KEY,
      service: SUPABASE_SERVICE_ROLE_KEY,
    } = getSupabaseBase();
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
      // CI/build-safe + prod-safe: non è un errore applicativo, è config mancante
      return NextResponse.json(
        { error: "Supabase not configured" },
        { status: 503 },
      );
    }

    // 1) Token -> auth.uid()
    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userErr } =
      await authClient.auth.getUser(token);
    const userId = userData?.user?.id;
    if (userErr || !userId)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // 2) Service role client (membership enforced in code)
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 3) Membership + role check
    const allowedRoles = ["owner", "admin", "manager", "marketing"] as const;

    const { data: member, error: memberErr } = await admin
      .from("restaurant_members")
      .select("role")
      .eq("restaurant_id", restaurantId)
      .eq("user_id", userId)
      .maybeSingle();

    if (
      memberErr ||
      !member?.role ||
      !allowedRoles.includes(member.role as any)
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // 4) Restaurant name (no hardcode)
    const { data: rest } = await admin
      .from("restaurants")
      .select("name")
      .eq("id", restaurantId)
      .maybeSingle();

    const restaurantName = (rest?.name || "").trim() || "Il tuo ristorante";

    // 5) Load customers (only what we need)
    let q = admin
      .from("customers")
      .select("id,email,marketing_consent,tags")
      .eq("restaurant_id", restaurantId);

    if (onlyConsented) q = q.eq("marketing_consent", true);
    if (tags.length) q = q.overlaps("tags", tags);

    const { data: customers, error: cErr } = await q.limit(5000);
    if (cErr)
      return NextResponse.json(
        { error: "Cannot load customers" },
        { status: 500 },
      );

    const targets = (customers || [])
      .map((c: any) => ({
        id: c.id as string,
        email: c.email ? normalizeEmail(String(c.email)) : "",
      }))
      .filter((c) => c.email && looksLikeEmail(c.email));

    // 6) Create campaign log
    const { data: campRow, error: campErr } = await admin
      .from("email_campaigns")
      .insert({
        restaurant_id: restaurantId,
        created_by: userId,
        subject,
        message,
        only_consented: onlyConsented,
        tags: tags.length ? tags : null,
      })
      .select("id")
      .maybeSingle();

    if (campErr) {
      return NextResponse.json(
        { error: "Cannot create campaign" },
        { status: 500 },
      );
    }

    const campaignId = campRow?.id || null;

    // 7) Send (provider)
    const RESEND_API_KEY = (process.env.RESEND_API_KEY || "").trim();
    const RESEND_FROM = (process.env.RESEND_FROM || "").trim();
    if (!RESEND_API_KEY || !RESEND_FROM) {
      return NextResponse.json(
        { error: "Email provider not configured" },
        { status: 503 },
      );
    }

    const safeMessage = message.replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const html = `
      <div style="font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Arial">
        <div style="white-space:pre-wrap;line-height:1.45">${safeMessage}</div>
        <hr style="margin:16px 0;border:none;border-top:1px solid #e5e7eb" />
        <div style="font-size:12px;color:#6b7280">${restaurantName}</div>
      </div>
    `;

    let sent = 0;
    let failed = 0;

    // invio in micro-batch per evitare rate limit/spike
    const batches = chunk(targets, 5);

    for (const batch of batches) {
      await Promise.all(
        batch.map(async (t) => {
          try {
            await sendResendEmail({
              apiKey: RESEND_API_KEY,
              from: RESEND_FROM,
              to: t.email,
              subject,
              html,
            });
            sent++;

            if (campaignId) {
              await admin.from("email_campaign_recipients").insert({
                campaign_id: campaignId,
                restaurant_id: restaurantId,
                customer_id: t.id,
                email: t.email,
                status: "sent",
                error: null,
              });
            }
          } catch {
            failed++;

            if (campaignId) {
              await admin.from("email_campaign_recipients").insert({
                campaign_id: campaignId,
                restaurant_id: restaurantId,
                customer_id: t.id,
                email: t.email,
                status: "failed",
                error: "provider_error",
              });
            }
          }
        }),
      );
    }

    if (campaignId) {
      await admin
        .from("email_campaigns")
        .update({ sent_count: sent, failed_count: failed })
        .eq("id", campaignId);
    }

    return NextResponse.json({ sent, failed });
  } catch (e) {
    console.error("campaigns/email error:", e);
    return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
  }
}
