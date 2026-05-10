import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type EventMenuRow = {
  id: string;
  restaurant_id: string;
  name: string | null;
  kind: string | null;
  target: string | null;
  adult_price: number | string | null;
  child_price: number | string | null;
  sample_adults: number | null;
  sample_children: number | null;
  notes: string | null;
  items: unknown;
  status: string | null;
  source: string | null;
  sort_order: number | null;
  created_at: string | null;
  updated_at: string | null;
};

function safeText(value: unknown, max = 500) {
  return String(value ?? "")
    .trim()
    .slice(0, Math.max(0, max));
}

function safeNumber(value: unknown, fallback = 0) {
  const raw = safeText(value).replace(",", ".");
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function safeInteger(value: unknown, fallback = 0) {
  return Math.max(0, Math.round(safeNumber(value, fallback)));
}

function makeSupabaseAdmin() {
  const url =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "";

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE ||
    "";

  if (!url || !key) {
    throw new Error("Menu eventi non disponibili.");
  }

  return createClient(url, key, {
    auth: { persistSession: false },
    global: {
      headers: {
        "X-Client-Info": "wepax-admin-event-menus",
      },
    },
  });
}

function readRestaurantId(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  return safeText(
    searchParams.get("restaurantId") ||
      searchParams.get("restaurant_id") ||
      req.headers.get("x-restaurant-id") ||
      req.headers.get("x-tenant-id") ||
      "",
    120,
  );
}

function normalizeItems(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => safeText(item, 220))
      .filter(Boolean)
      .slice(0, 80);
  }

  if (typeof value === "string") {
    return value
      .split(/\r?\n/)
      .map((item) => safeText(item, 220))
      .filter(Boolean)
      .slice(0, 80);
  }

  return [];
}

function normalizeMenu(row: EventMenuRow) {
  return {
    id: safeText(row.id, 120),
    restaurantId: safeText(row.restaurant_id, 120),
    name: safeText(row.name, 180),
    kind: row.kind === "standard" ? "standard" : "custom",
    target: safeText(row.target, 220),
    adultPrice: safeNumber(row.adult_price),
    childPrice: safeNumber(row.child_price),
    sampleAdults: safeInteger(row.sample_adults),
    sampleChildren: safeInteger(row.sample_children),
    notes: safeText(row.notes, 1200),
    items: normalizeItems(row.items),
    status: row.status === "archived" ? "archived" : "active",
    source: safeText(row.source, 80) || "admin",
    sortOrder: safeInteger(row.sort_order, 100),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildPayload(args: {
  restaurantId: string;
  body: Record<string, unknown>;
}) {
  const name = safeText(args.body.name, 180);
  if (!name) {
    throw new Error("Inserisci il nome del menu.");
  }

  const items = normalizeItems(args.body.items ?? args.body.itemsText);
  if (!items.length) {
    throw new Error("Inserisci almeno una portata.");
  }

  const kind = safeText(args.body.kind, 40);
  const status = safeText(args.body.status, 40);

  return {
    restaurant_id: args.restaurantId,
    name,
    kind: kind === "standard" ? "standard" : "custom",
    target: safeText(args.body.target, 220) || "Evento su misura",
    adult_price: safeNumber(args.body.adultPrice ?? args.body.adult_price),
    child_price: safeNumber(args.body.childPrice ?? args.body.child_price),
    sample_adults: safeInteger(
      args.body.sampleAdults ?? args.body.sample_adults,
      20,
    ),
    sample_children: safeInteger(
      args.body.sampleChildren ?? args.body.sample_children,
      0,
    ),
    notes:
      safeText(args.body.notes, 1200) ||
      "Proposta personalizzata del ristorante.",
    items,
    status: status === "archived" ? "archived" : "active",
    source: safeText(args.body.source, 80) || "admin",
    sort_order: safeInteger(args.body.sortOrder ?? args.body.sort_order, 100),
  };
}

export async function GET(req: NextRequest) {
  const restaurantId = readRestaurantId(req);

  if (!restaurantId) {
    return NextResponse.json(
      {
        ok: false,
        error: "Ristorante non selezionato.",
        menus: [],
      },
      { status: 400 },
    );
  }

  try {
    const supabase = makeSupabaseAdmin();

    const { data, error } = await supabase
      .from("restaurant_event_menus")
      .select(
        "id,restaurant_id,name,kind,target,adult_price,child_price,sample_adults,sample_children,notes,items,status,source,sort_order,created_at,updated_at",
      )
      .eq("restaurant_id", restaurantId)
      .eq("status", "active")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message || "Menu eventi non leggibili.",
          menus: [],
        },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        menus: (data || []).map((row) =>
          normalizeMenu(row as unknown as EventMenuRow),
        ),
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Menu eventi non disponibili.";

    return NextResponse.json(
      {
        ok: false,
        error: message,
        menus: [],
      },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const restaurantId = readRestaurantId(req);

  if (!restaurantId) {
    return NextResponse.json(
      {
        ok: false,
        error: "Ristorante non selezionato.",
        menu: null,
      },
      { status: 400 },
    );
  }

  try {
    const body = (await req.json().catch(() => null)) as
      | Record<string, unknown>
      | null;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Dati menu non validi.",
          menu: null,
        },
        { status: 400 },
      );
    }

    const payload = buildPayload({
      restaurantId,
      body,
    });

    const supabase = makeSupabaseAdmin();

    const { data, error } = await supabase
      .from("restaurant_event_menus")
      .insert(payload)
      .select(
        "id,restaurant_id,name,kind,target,adult_price,child_price,sample_adults,sample_children,notes,items,status,source,sort_order,created_at,updated_at",
      )
      .single();

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message || "Menu non salvato.",
          menu: null,
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      menu: normalizeMenu(data as unknown as EventMenuRow),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Menu non salvato.";

    return NextResponse.json(
      {
        ok: false,
        error: message,
        menu: null,
      },
      { status: 500 },
    );
  }
}