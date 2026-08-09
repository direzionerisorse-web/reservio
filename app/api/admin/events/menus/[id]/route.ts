import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type RouteContext = {
  params: Promise<{
    id?: string;
  }>;
};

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
        "X-Client-Info": "wepax-admin-event-menu-detail",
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

async function resolveRestaurantId(req: NextRequest) {
  const fromRequest = readRestaurantId(req);
  if (fromRequest) return fromRequest;

  const cookieStore = await cookies();

  return safeText(
    cookieStore.get("restaurant_id")?.value ||
      cookieStore.get("wepax_restaurant_id")?.value ||
      "",
    120,
  );
}

function createSupabaseServer() {
  const cookieStorePromise = cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
    {
      cookies: {
        get: async (name: string) => {
          const cookieStore = await cookieStorePromise;
          return cookieStore.get(name)?.value;
        },
        set: async (name: string, value: string, options: CookieOptions) => {
          const cookieStore = await cookieStorePromise;
          try {
            cookieStore.set({ name, value, ...options });
          } catch {
            // Route handler safe no-op.
          }
        },
        remove: async (name: string, options: CookieOptions) => {
          const cookieStore = await cookieStorePromise;
          try {
            cookieStore.set({ name, value: "", ...options, maxAge: 0 });
          } catch {
            // Route handler safe no-op.
          }
        },
      },
    },
  );
}

type MenuAccessMode = "read" | "write";

type MenuAccess = {
  restaurantId: string;
  userId: string;
  role: string;
};

class MenuAccessError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "MenuAccessError";
    this.status = status;
  }
}

function canManageEventMenus(role: string) {
  return role === "owner" || role === "admin" || role === "manager";
}

async function assertMenuAccess(
  req: NextRequest,
  mode: MenuAccessMode,
): Promise<MenuAccess> {
  const restaurantId = await resolveRestaurantId(req);

  if (!restaurantId) {
    throw new MenuAccessError(400, "Ristorante non selezionato.");
  }

  const supabase = createSupabaseServer();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user?.id) {
    throw new MenuAccessError(401, "Sessione non valida.");
  }

  const { data, error } = await supabase
    .from("restaurant_members")
    .select("id,role,auth_user_id,user_id")
    .eq("restaurant_id", restaurantId)
    .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
    .maybeSingle();

  if (error || !data) {
    throw new MenuAccessError(403, "Non hai accesso a questo ristorante.");
  }

  const role = safeText(data.role, 40);

  if (mode === "write" && !canManageEventMenus(role)) {
    throw new MenuAccessError(403, "Non puoi modificare i menu eventi.");
  }

  return {
    restaurantId,
    userId: user.id,
    role,
  };
}

function menuErrorResponse(
  error: unknown,
  fallback: string,
  extra: Record<string, unknown>,
) {
  const isAccessError = error instanceof MenuAccessError;
  const message = error instanceof Error ? error.message : fallback;

  return NextResponse.json(
    {
      ok: false,
      error: message,
      ...extra,
    },
    { status: isAccessError ? error.status : 500 },
  );
}

function normalizeItems(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "string") return safeText(item, 220);
        if (!item || typeof item !== "object" || Array.isArray(item)) return "";
        const row = item as Record<string, unknown>;
        return safeText(
          row.name ?? row.title ?? row.label ?? row.text ?? row.description,
          220,
        );
      })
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

function buildPatch(args: {
  body: Record<string, unknown>;
  existing: EventMenuRow;
}) {
  const patch: Record<string, unknown> = {};

  if ("name" in args.body) {
    const name = safeText(args.body.name, 180);
    if (!name) throw new Error("Inserisci il nome del menu.");
    patch.name = name;
  }

  if ("kind" in args.body) {
    patch.kind =
      safeText(args.body.kind, 40) === "standard" ? "standard" : "custom";
  }

  if ("target" in args.body) {
    patch.target = safeText(args.body.target, 220) || "Evento su misura";
  }

  if ("adultPrice" in args.body || "adult_price" in args.body) {
    patch.adult_price = safeNumber(
      args.body.adultPrice ?? args.body.adult_price,
    );
  }

  if ("childPrice" in args.body || "child_price" in args.body) {
    patch.child_price = safeNumber(
      args.body.childPrice ?? args.body.child_price,
    );
  }

  if ("sampleAdults" in args.body || "sample_adults" in args.body) {
    patch.sample_adults = safeInteger(
      args.body.sampleAdults ?? args.body.sample_adults,
      Number(args.existing.sample_adults ?? 0),
    );
  }

  if ("sampleChildren" in args.body || "sample_children" in args.body) {
    patch.sample_children = safeInteger(
      args.body.sampleChildren ?? args.body.sample_children,
      Number(args.existing.sample_children ?? 0),
    );
  }

  if ("notes" in args.body) {
    patch.notes =
      safeText(args.body.notes, 1200) ||
      "Proposta personalizzata del ristorante.";
  }

  if ("items" in args.body || "itemsText" in args.body) {
    const items = normalizeItems(args.body.items ?? args.body.itemsText);
    if (!items.length) throw new Error("Inserisci almeno una portata.");
    patch.items = items;
  }

  if ("status" in args.body) {
    patch.status =
      safeText(args.body.status, 40) === "archived" ? "archived" : "active";
  }

  if ("sortOrder" in args.body || "sort_order" in args.body) {
    patch.sort_order = safeInteger(
      args.body.sortOrder ?? args.body.sort_order,
      Number(args.existing.sort_order ?? 100),
    );
  }

  if ("source" in args.body) {
    patch.source = safeText(args.body.source, 80) || "admin";
  }

  return patch;
}

async function getRouteParams(context: RouteContext) {
  const params = await context.params;
  return {
    id: safeText(params?.id, 120),
  };
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { restaurantId } = await assertMenuAccess(req, "read");
    const { id } = await getRouteParams(context);

    if (!id) {
      return NextResponse.json(
        {
          ok: false,
          error: "Menu non selezionato.",
          menu: null,
        },
        { status: 400 },
      );
    }

    const supabase = makeSupabaseAdmin();

    const { data, error } = await supabase
      .from("restaurant_event_menus")
      .select(
        "id,restaurant_id,name,kind,target,adult_price,child_price,sample_adults,sample_children,notes,items,status,source,sort_order,created_at,updated_at",
      )
      .eq("id", id)
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message || "Menu non leggibile.",
          menu: null,
        },
        { status: 500 },
      );
    }

    if (!data) {
      return NextResponse.json(
        {
          ok: false,
          error: "Menu non trovato.",
          menu: null,
        },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        menu: normalizeMenu(data as unknown as EventMenuRow),
      },
      {
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return menuErrorResponse(error, "Menu non disponibile.", {
      menu: null,
    });
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const { restaurantId } = await assertMenuAccess(req, "write");
    const { id } = await getRouteParams(context);

    if (!id) {
      return NextResponse.json(
        {
          ok: false,
          error: "Menu non selezionato.",
          menu: null,
        },
        { status: 400 },
      );
    }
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

    const supabase = makeSupabaseAdmin();

    const existingResult = await supabase
      .from("restaurant_event_menus")
      .select(
        "id,restaurant_id,name,kind,target,adult_price,child_price,sample_adults,sample_children,notes,items,status,source,sort_order,created_at,updated_at",
      )
      .eq("id", id)
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (existingResult.error) {
      return NextResponse.json(
        {
          ok: false,
          error: existingResult.error.message || "Menu non leggibile.",
          menu: null,
        },
        { status: 500 },
      );
    }

    if (!existingResult.data) {
      return NextResponse.json(
        {
          ok: false,
          error: "Menu non trovato.",
          menu: null,
        },
        { status: 404 },
      );
    }

    const existingMenu = existingResult.data as unknown as EventMenuRow;

    const patch = buildPatch({
      body,
      existing: existingMenu,
    });

    if (!Object.keys(patch).length) {
      return NextResponse.json({
        ok: true,
        menu: normalizeMenu(existingMenu),
      });
    }

    const { data, error } = await supabase
      .from("restaurant_event_menus")
      .update(patch)
      .eq("id", id)
      .eq("restaurant_id", restaurantId)
      .select(
        "id,restaurant_id,name,kind,target,adult_price,child_price,sample_adults,sample_children,notes,items,status,source,sort_order,created_at,updated_at",
      )
      .single();

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message || "Menu non aggiornato.",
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
    return menuErrorResponse(error, "Menu non aggiornato.", {
      menu: null,
    });
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const { restaurantId } = await assertMenuAccess(req, "write");
    const { id } = await getRouteParams(context);

    if (!id) {
      return NextResponse.json(
        {
          ok: false,
          error: "Menu non selezionato.",
        },
        { status: 400 },
      );
    }

    const supabase = makeSupabaseAdmin();

    const existingResult = await supabase
      .from("restaurant_event_menus")
      .select("id,restaurant_id,status")
      .eq("id", id)
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (existingResult.error) {
      return NextResponse.json(
        {
          ok: false,
          error: existingResult.error.message || "Menu non leggibile.",
        },
        { status: 500 },
      );
    }

    if (!existingResult.data) {
      return NextResponse.json(
        {
          ok: false,
          error: "Menu non trovato.",
        },
        { status: 404 },
      );
    }

    const { error } = await supabase
      .from("restaurant_event_menus")
      .update({
        status: "archived",
      })
      .eq("id", id)
      .eq("restaurant_id", restaurantId);

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message || "Menu non eliminato.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
    });
  } catch (error) {
    return menuErrorResponse(error, "Menu non eliminato.", {});
  }
}
