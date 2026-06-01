import "server-only";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { supabaseServer } from "@/lib/supabase/server";

type RestaurantMemberRow = {
  restaurant_id: string;
  role: string | null;
};

export type MobileAdminContext = {
  restaurantId: string;
  userId: string;
  role: string;
};

class MobileAdminAccessError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "MobileAdminAccessError";
    this.status = status;
  }
}

function safeRole(value: unknown) {
  return String(value ?? "").trim().toLowerCase();
}

function canReadMobileOperations(role: unknown) {
  return ["owner", "admin", "manager", "staff"].includes(safeRole(role));
}

export function isMobileAdminAccessError(
  error: unknown,
): error is MobileAdminAccessError {
  return error instanceof MobileAdminAccessError;
}

export async function getCurrentMobileAdminContext(): Promise<MobileAdminContext> {
  const supabase = await supabaseServer();
  if (!supabase) {
    throw new MobileAdminAccessError(
      500,
      "Accesso al ristorante non disponibile.",
    );
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user?.id) {
    throw new MobileAdminAccessError(401, "Sessione non valida.");
  }

  const admin = supabaseAdmin();
  if (!admin) {
    throw new MobileAdminAccessError(
      500,
      "Dati operativi non disponibili.",
    );
  }

  const { data: settings } = await admin
    .from("user_settings")
    .select("active_restaurant_id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  const activeRestaurantId =
    typeof settings?.active_restaurant_id === "string"
      ? settings.active_restaurant_id
      : null;

  const { data: memberships, error: membershipError } = await admin
    .from("restaurant_members")
    .select("restaurant_id,role")
    .or(`auth_user_id.eq.${user.id},user_id.eq.${user.id}`)
    .order("created_at", { ascending: true })
    .limit(10);

  if (membershipError) {
    throw new MobileAdminAccessError(
      403,
      "Accesso al ristorante non verificato.",
    );
  }

  const rows = ((memberships ?? []) as RestaurantMemberRow[]).filter((row) =>
    canReadMobileOperations(row.role),
  );

  if (!rows.length) {
    throw new MobileAdminAccessError(403, "Non hai accesso a questo ristorante.");
  }

  const selected = activeRestaurantId
    ? rows.find((row) => row.restaurant_id === activeRestaurantId)
    : rows.length === 1
      ? rows[0]
      : null;

  if (!selected) {
    throw new MobileAdminAccessError(
      409,
      "Seleziona un ristorante prima di aprire il lavoro da telefono.",
    );
  }

  return {
    restaurantId: selected.restaurant_id,
    userId: user.id,
    role: safeRole(selected.role),
  };
}
