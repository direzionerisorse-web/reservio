// app/api/public/service-order-dispatch/[token]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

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

function getServiceRoleKey() {
  return mustEnv("SUPABASE_SERVICE_ROLE_KEY");
}

function safeStr(v: unknown, max = 400) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  return s.length > max ? s.slice(0, max) : s;
}

function asNonEmptyString(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s : null;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== "object") return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function normalizeMeta(v: unknown): Record<string, unknown> {
  return isPlainObject(v) ? v : {};
}

function isExpired(iso: string | null) {
  if (!iso) return false;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return false;
  return ms < Date.now();
}

function deliveryAudience(meta: Record<string, unknown>) {
  const candidateKeys = [
    "department_name",
    "dept_name",
    "department",
    "section",
    "recipient_name",
    "recipient_label",
    "staff_name",
    "target_name",
  ];

  for (const key of candidateKeys) {
    const val = asNonEmptyString(meta[key]);
    if (val) return val;
  }

  const dispatch = normalizeMeta(meta.dispatch);
  for (const key of ["department_name", "recipient_name", "label", "title"]) {
    const val = asNonEmptyString(dispatch[key]);
    if (val) return val;
  }

  return null;
}

function makePublicResponse(params: {
  order: any;
  delivery: any;
}) {
  const order = params.order ?? {};
  const delivery = params.delivery ?? {};
  const meta = normalizeMeta(delivery.meta);

  return {
    ok: true,
    order: {
      id: asNonEmptyString(order.id),
      service_date: asNonEmptyString(order.service_date),
      title: asNonEmptyString(order.title) || "Ordine di servizio",
      message: typeof order.message === "string" ? order.message : "",
      attachment_name: asNonEmptyString(order.attachment_name),
      attachment_mime: asNonEmptyString(order.attachment_mime),
    },
    delivery: {
      id: asNonEmptyString(delivery.id),
      status: asNonEmptyString(delivery.status) || "draft",
      phone: asNonEmptyString(delivery.phone),
      opened_at: asNonEmptyString(delivery.opened_at),
      sent_at: asNonEmptyString(delivery.sent_at),
      dispatch_token_expires_at: asNonEmptyString(delivery.dispatch_token_expires_at),
      audience_label: deliveryAudience(meta),
      meta,
    },
  };
}

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await ctx.params;
    const dispatchToken = safeStr(token, 200);

    if (!dispatchToken || dispatchToken.length < 16) {
      return NextResponse.json(
        { ok: false, error: "Link non valido o scaduto." },
        { status: 404 },
      );
    }

    const url = getSupabaseUrl();
    const serviceKey = getServiceRoleKey();

    if (!url || !serviceKey) {
      return NextResponse.json(
        { ok: false, error: "Configurazione server incompleta." },
        { status: 500 },
      );
    }

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "X-Client-Info": "wepax-public-service-order-dispatch" } },
    });

    const { data: delivery, error: deliveryErr } = await admin
      .from("ops_service_order_deliveries")
      .select(
        "id,order_id,restaurant_id,phone,status,opened_at,sent_at,meta,dispatch_token_expires_at",
      )
      .eq("dispatch_token", dispatchToken)
      .maybeSingle();

    if (deliveryErr) {
      return NextResponse.json(
        { ok: false, error: "Errore lettura link reparto." },
        { status: 500 },
      );
    }

    if (!delivery || !delivery.order_id || !delivery.restaurant_id) {
      return NextResponse.json(
        { ok: false, error: "Link non valido o scaduto." },
        { status: 404 },
      );
    }

    const expiresAt = asNonEmptyString((delivery as any).dispatch_token_expires_at);
    if (isExpired(expiresAt)) {
      return NextResponse.json(
        { ok: false, error: "Link non valido o scaduto." },
        { status: 410 },
      );
    }

    const { data: order, error: orderErr } = await admin
      .from("ops_service_orders")
      .select("id,restaurant_id,service_date,title,message,attachment_name,attachment_mime")
      .eq("id", String((delivery as any).order_id))
      .eq("restaurant_id", String((delivery as any).restaurant_id))
      .maybeSingle();

    if (orderErr) {
      return NextResponse.json(
        { ok: false, error: "Errore lettura ordine." },
        { status: 500 },
      );
    }

    if (!order) {
      return NextResponse.json(
        { ok: false, error: "Ordine non disponibile." },
        { status: 404 },
      );
    }

    const currentStatus = safeStr((delivery as any).status, 40) || "draft";
    const currentOpenedAt = asNonEmptyString((delivery as any).opened_at);

    if (!currentOpenedAt || currentStatus === "draft") {
      const patch: Record<string, unknown> = {};
      if (!currentOpenedAt) patch.opened_at = new Date().toISOString();
      if (currentStatus === "draft") patch.status = "opened";

      if (Object.keys(patch).length > 0) {
        await admin
          .from("ops_service_order_deliveries")
          .update(patch)
          .eq("id", String((delivery as any).id));
      }

      const refreshed = {
        ...delivery,
        ...patch,
      };

      return NextResponse.json(makePublicResponse({ order, delivery: refreshed }));
    }

    return NextResponse.json(makePublicResponse({ order, delivery }));
  } catch {
    return NextResponse.json(
      { ok: false, error: "Errore imprevisto." },
      { status: 500 },
    );
  }
}