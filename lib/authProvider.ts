import { supabase } from "./supabaseClient";
import type { User } from "./store";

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
