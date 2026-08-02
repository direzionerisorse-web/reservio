import { supabaseAdmin } from "@/lib/supabaseAdmin";

export type RestaurantRequestAuthorization =
  | {
      ok: true;
      database: NonNullable<ReturnType<typeof supabaseAdmin>>;
      userId: string;
      role: string;
    }
  | { ok: false; status: number; error: string };

export async function authorizeRestaurantRequest(
  request: Request,
  restaurantId: string,
): Promise<RestaurantRequestAuthorization> {
  const database = supabaseAdmin();
  if (!database) return { ok: false, status: 503, error: "Servizio dati non configurato" };

  const token = (request.headers.get("authorization") || "")
    .replace(/^Bearer\s+/i, "")
    .trim();
  if (!token) return { ok: false, status: 401, error: "Sessione richiesta" };

  const { data: auth, error: authError } = await database.auth.getUser(token);
  if (authError || !auth.user) {
    return { ok: false, status: 401, error: "Sessione non valida" };
  }

  const membership = await database
    .from("restaurant_members")
    .select("role")
    .eq("restaurant_id", restaurantId)
    .or(`auth_user_id.eq.${auth.user.id},user_id.eq.${auth.user.id}`)
    .limit(1)
    .maybeSingle();
  if (membership.error) {
    console.error("restaurant request membership failed", { code: membership.error.code });
    return { ok: false, status: 500, error: "Verifica accesso non disponibile" };
  }
  if (!membership.data) return { ok: false, status: 403, error: "Accesso negato" };

  return {
    ok: true,
    database,
    userId: auth.user.id,
    role: String(membership.data.role || ""),
  };
}
