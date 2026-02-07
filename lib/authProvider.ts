import { supabase } from "./supabaseClient";
import type { User } from "./store";

/**
 * Demo session utilities (client-side only).
 * Nota: il "demo-user" vive in sessionStorage e non tocca Supabase.
 */

// Salva una sessione demo nel browser
export const setDemoSession = (email: string): void => {
  if (typeof window !== "undefined") {
    const demoUser: User = {
      id: `demo_${Date.now()}`,
      email,
      name: email.split("@")[0],
      restaurant_id: undefined,
      role: "customer",
    };

    window.sessionStorage.setItem("demo-user", JSON.stringify(demoUser));
  }
};

// Recupera la sessione demo
export const getDemoSession = (): User | null => {
  if (typeof window === "undefined") return null;

  const demo = window.sessionStorage.getItem("demo-user");
  return demo ? (JSON.parse(demo) as User) : null;
};

export const clearDemoSession = (): void => {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem("demo-user");
};

/**
 * Restituisce l'utente "attivo":
 * - se esiste una sessione Supabase valida -> user Supabase (normalizzato in `User`)
 * - altrimenti -> demo session (se presente)
 *
 * Questo rende l'import `supabase` realmente usato e utile al flusso auth.
 */
export async function getActiveUser(): Promise<User | null> {
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      // Se Supabase risponde con errore, fallback a demo
      return getDemoSession();
    }

    const u = data?.user;
    if (!u) return getDemoSession();

    const email = (u.email || "").trim();
    const nameFromMeta =
      (u.user_metadata?.name as string | undefined) ||
      (u.user_metadata?.full_name as string | undefined) ||
      "";

    const restaurantIdFromMeta =
      (u.user_metadata?.restaurant_id as string | undefined) ||
      (u.app_metadata?.restaurant_id as string | undefined);

    const roleFromMeta =
      (u.user_metadata?.role as string | undefined) ||
      (u.app_metadata?.role as string | undefined) ||
      "customer";

    // Se esiste utente Supabase, la demo è "stale": la puliamo per evitare conflitti UI.
    clearDemoSession();

    const normalized: User = {
      id: u.id,
      email,
      name: nameFromMeta || (email ? email.split("@")[0] : "user"),
      restaurant_id: restaurantIdFromMeta,
      role: roleFromMeta as any,
    };

    return normalized;
  } catch {
    return getDemoSession();
  }
}
