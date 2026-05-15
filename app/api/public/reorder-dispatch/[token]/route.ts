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

function deliveryAudience(meta: Record<string, unknown>, departmentName?: string | null) {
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

  return departmentName || null;
}

type ReplyItem = {
  label: string;
  qty?: string;
  category?: string;
};

function normalizeReplyItems(input: unknown): ReplyItem[] {
  if (!Array.isArray(input)) return [];

  const out: ReplyItem[] = [];
  for (const raw of input) {
    if (!isPlainObject(raw)) continue;

    const label =
      asNonEmptyString(raw.label) ||
      asNonEmptyString(raw.name) ||
      asNonEmptyString(raw.item) ||
      asNonEmptyString(raw.title);

    const qty =
      asNonEmptyString(raw.qty) ||
      asNonEmptyString(raw.quantity) ||
      asNonEmptyString(raw.value);
    const category =
      asNonEmptyString(raw.category) ||
      asNonEmptyString(raw.group) ||
      asNonEmptyString(raw.section);

    if (!label) continue;

    out.push({
      label: safeStr(label, 120),
      ...(qty ? { qty: safeStr(qty, 120) } : {}),
      ...(category ? { category: safeStr(category, 80) } : {}),
    });

    if (out.length >= 50) break;
  }

  return out;
}

function reorderTitle(meta: Record<string, unknown>) {
  const dispatch = normalizeMeta(meta.dispatch);

  return (
    asNonEmptyString(dispatch.title) ||
    asNonEmptyString(dispatch.type_label) ||
    "Modulo riordino reparto"
  );
}

function reorderMessage(meta: Record<string, unknown>) {
  const dispatch = normalizeMeta(meta.dispatch);

  return (
    asNonEmptyString(dispatch.message) ||
    "Compila qui sotto quello che serve acquistare o reintegrare per il reparto."
  );
}

function makePublicResponse(params: {
  delivery: any;
  departmentName?: string | null;
}) {
  const delivery = params.delivery ?? {};
  const meta = normalizeMeta(delivery.meta);
  const dispatch = normalizeMeta(meta.dispatch);

  return {
    ok: true,
    reorder: {
      id: asNonEmptyString(delivery.id),
      title: reorderTitle(meta),
      message: reorderMessage(meta),
      department_name:
        asNonEmptyString(dispatch.department_name) ||
        params.departmentName ||
        null,
      recipient_name: asNonEmptyString(dispatch.recipient_name),
      expiry_hours: dispatch.expiry_hours ?? null,
    },
    delivery: {
      id: asNonEmptyString(delivery.id),
      status: asNonEmptyString(delivery.status) || "draft",
      phone: asNonEmptyString(delivery.phone),
      opened_at: asNonEmptyString(delivery.opened_at),
      sent_at: asNonEmptyString(delivery.sent_at),
      dispatch_token_expires_at: asNonEmptyString(delivery.dispatch_token_expires_at),
      audience_label: deliveryAudience(meta, params.departmentName),
      meta,
    },
  };
}

async function loadDelivery(
  admin: any,
  dispatchToken: string,
): Promise<
  | {
      ok: true;
      delivery: any;
      departmentName: string | null;
    }
  | {
      ok: false;
      response: NextResponse;
    }
> {
  const { data, error: deliveryErr } = await admin
    .from("ops_reorder_deliveries")
    .select(
      "id,restaurant_id,department_id,phone,status,opened_at,sent_at,meta,dispatch_token_expires_at",
    )
    .eq("dispatch_token", dispatchToken)
    .maybeSingle();

  const delivery: any = data ?? null;

  if (deliveryErr) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Errore lettura link riordino." },
        { status: 500 },
      ),
    };
  }

  if (!delivery || !delivery.restaurant_id || !delivery.department_id) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Link non valido o scaduto." },
        { status: 404 },
      ),
    };
  }

  const expiresAt = asNonEmptyString(delivery.dispatch_token_expires_at);
  if (isExpired(expiresAt)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Link non valido o scaduto." },
        { status: 410 },
      ),
    };
  }

  const { data: departmentData, error: departmentErr } = await admin
    .from("ops_departments")
    .select("id,name,restaurant_id,is_active")
    .eq("id", String(delivery.department_id))
    .eq("restaurant_id", String(delivery.restaurant_id))
    .maybeSingle();

  if (departmentErr) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Errore lettura reparto." },
        { status: 500 },
      ),
    };
  }

  if (!departmentData) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Reparto non disponibile." },
        { status: 404 },
      ),
    };
  }

  return {
    ok: true,
    delivery,
    departmentName: asNonEmptyString(departmentData.name),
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
      global: { headers: { "X-Client-Info": "wepax-public-reorder-dispatch" } },
    });

    const loaded = await loadDelivery(admin, dispatchToken);
    if (!loaded.ok) return loaded.response;

    const { delivery, departmentName } = loaded;

    const currentStatus = safeStr(delivery?.status, 40) || "draft";
    const currentOpenedAt = asNonEmptyString(delivery?.opened_at);

    if (!currentOpenedAt || currentStatus === "draft") {
      const patch: Record<string, unknown> = {};
      if (!currentOpenedAt) patch.opened_at = new Date().toISOString();
      if (currentStatus === "draft") patch.status = "opened";

      if (Object.keys(patch).length > 0) {
        await admin
          .from("ops_reorder_deliveries")
          .update(patch)
          .eq("id", String(delivery?.id));
      }

      const refreshed = {
        ...delivery,
        ...patch,
      };

      return NextResponse.json(
        makePublicResponse({ delivery: refreshed, departmentName }),
      );
    }

    return NextResponse.json(makePublicResponse({ delivery, departmentName }));
  } catch {
    return NextResponse.json(
      { ok: false, error: "Errore imprevisto." },
      { status: 500 },
    );
  }
}

export async function POST(
  req: NextRequest,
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
      global: { headers: { "X-Client-Info": "wepax-public-reorder-dispatch" } },
    });

    const loaded = await loadDelivery(admin, dispatchToken);
    if (!loaded.ok) return loaded.response;

    const { delivery, departmentName } = loaded;

    const body = await req.json().catch(() => null);
    const senderName = safeStr(body?.sender_name, 120);
    const notes = safeStr(body?.notes, 4000);
    const summary = safeStr(body?.summary, 500);
    const items = normalizeReplyItems(body?.items);

    if (!senderName && !notes && !summary && items.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "Inserisci almeno un nome, una nota o un articolo.",
        },
        { status: 400 },
      );
    }

    const currentMeta = normalizeMeta(delivery?.meta);
    const nowIso = new Date().toISOString();

    const nextMeta = {
      ...currentMeta,
      reply: {
        submitted_at: nowIso,
        sender_name: senderName || null,
        notes: notes || null,
        items,
        summary: summary || null,
        source: "reorder_public_dispatch",
      },
    };

    const patch = {
      status: "submitted",
      submitted_at: nowIso,
      meta: nextMeta,
    };

    const { error: updateErr } = await admin
      .from("ops_reorder_deliveries")
      .update(patch)
      .eq("id", String(delivery?.id));

    if (updateErr) {
      return NextResponse.json(
        { ok: false, error: "Errore salvataggio risposta reparto." },
        { status: 500 },
      );
    }

    const refreshed = {
      ...delivery,
      ...patch,
    };

    const response = makePublicResponse({
      delivery: refreshed,
      departmentName,
    });

    return NextResponse.json({
      ...response,
      saved: true,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Errore imprevisto." },
      { status: 500 },
    );
  }
}
