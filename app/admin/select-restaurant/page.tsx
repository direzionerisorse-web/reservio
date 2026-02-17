// app/admin/select-restaurant/page.tsx
"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

type RestaurantPick = {
  id: string;
  name: string;
  slug: string;
  default_language?: string | null;
  timezone?: string | null;
  role: string;
};

function mapMembershipRoleToAppRole(
  role: string,
): "admin" | "manager" | "staff" | "customer" {
  if (role === "owner") return "admin";
  if (role === "admin") return "admin";
  if (role === "manager") return "manager";
  if (role === "staff") return "staff";
  return "customer";
}

type MembershipRow = {
  role: string;
  restaurant: {
    id: string;
    name: string;
    slug: string;
    default_language: string | null;
    timezone: string | null;
  } | null;
};

function setCookie(name: string, value: string, maxAgeSeconds: number) {
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax${secure}`;
}

function SelectRestaurantInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const redirect = sp.get("redirect") || "/admin";

  const setUser = useRestaurantStore((s: any) => s.setUser);
  const setRestaurantId = useRestaurantStore(
    (s: any) =>
      (s as any).setRestaurantId as ((id: string | null) => void) | undefined,
  );
  const language = useRestaurantStore(
    (s: any) => (s.language || "it") as string,
  );

  const [items, setItems] = useState<RestaurantPick[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string>("");

  const title = useMemo(
    () => (language === "it" ? "Seleziona ristorante" : "Select restaurant"),
    [language],
  );

  useEffect(() => {
    let mounted = true;

    const run = async () => {
      try {
        setLoading(true);
        setError("");

        const { data: auth } = await supabase.auth.getUser();
        const u = auth?.user;
        if (!u?.id) {
          router.replace(
            `/login?redirect=${encodeURIComponent("/admin/select-restaurant")}`,
          );
          return;
        }

        // 1) Leggo i ristoranti a cui l'utente è associato (membership)
        const { data, error: memErr } = await supabase
          .from("restaurant_members")
          // alias singolare "restaurant" => niente errore TS
          .select(
            "role, restaurant:restaurant_id(id,name,slug,default_language,timezone)",
          )
          .eq("auth_user_id", u.id);

        if (memErr) throw memErr;

        const rows = (data || []) as unknown as MembershipRow[];

        const mapped: RestaurantPick[] = rows
          .filter((m) => m?.restaurant?.id)
          .map((m) => ({
            id: m.restaurant!.id,
            name: m.restaurant!.name,
            slug: m.restaurant!.slug,
            default_language: m.restaurant!.default_language ?? null,
            timezone: m.restaurant!.timezone ?? null,
            role: m.role,
          }));

        if (!mounted) return;
        setItems(mapped);
      } catch (err: any) {
        console.error(err);
        if (!mounted) return;
        setError(
          language === "it"
            ? "Errore caricamento ristoranti"
            : "Error loading restaurants",
        );
      } finally {
        if (!mounted) return;
        setLoading(false);
      }
    };

    run();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choose = async (r: RestaurantPick) => {
    setBusyId(r.id);
    setError("");

    try {
      const { data: auth } = await supabase.auth.getUser();
      const u = auth?.user;
      if (!u?.id) throw new Error("No auth user");

      // 2) Salvo il ristorante attivo lato DB:
      // - prima provo RPC (se l'hai creata)
      // - se non esiste/errore, fallback su user_settings
      const { error: rpcErr } = await supabase.rpc("set_active_restaurant", {
        p_restaurant_id: r.id,
      });
      if (rpcErr) {
        const { error: upErr } = await supabase.from("user_settings").upsert({
          auth_user_id: u.id,
          active_restaurant_id: r.id,
        });
        if (upErr) throw upErr;
      }

      // 3) Salvo lato client (cookie + store) per far filtrare TUTTE le pagine multi-tenant
      const appRole = mapMembershipRoleToAppRole(r.role);
      const ttl = 7 * 24 * 60 * 60;

      setCookie("auth-token", u.id, ttl); // Nota: qui è solo “segnaposto”, l’autentico auth è Supabase session
      setCookie("user-role", appRole, ttl);
      setCookie("active-restaurant-id", r.id, ttl);

      // store user
      setUser({
        id: u.id,
        email: u.email || "",
        name: (u.email || "user").split("@")[0],
        restaurant_id: r.id,
        role: appRole,
      });

      // store restaurantId (se esiste nello store)
      if (typeof setRestaurantId === "function") {
        setRestaurantId(r.id);
      }

      router.replace(redirect);
    } catch (err: any) {
      console.error(err);
      setError(
        language === "it"
          ? "Errore selezione ristorante"
          : "Error selecting restaurant",
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="rs-page">
      <div className="rs-card">
        <h1 className="rs-h1">{title}</h1>
        <p className="rs-p">
          {language === "it"
            ? "Hai accesso a più ristoranti: scegli quale vuoi gestire."
            : "You have access to multiple restaurants: choose one to manage."}
        </p>

        {error ? <div className="rs-err">{error}</div> : null}

        {loading ? (
          <div className="rs-loading">
            {language === "it" ? "Caricamento…" : "Loading…"}
          </div>
        ) : items.length === 0 ? (
          <div className="rs-loading">
            {language === "it"
              ? "Nessun ristorante disponibile per questo account."
              : "No restaurants available for this account."}
          </div>
        ) : (
          <div className="rs-list">
            {items.map((r) => (
              <button
                key={r.id}
                className="rs-item"
                onClick={() => choose(r)}
                disabled={busyId !== null}
                title={r.slug}
              >
                <div className="rs-item-left">
                  <div className="rs-name">{r.name}</div>
                  <div className="rs-meta">
                    <span>/r/{r.slug}</span>
                    <span className="rs-dot">•</span>
                    <span>{r.role}</span>
                  </div>
                </div>
                <div className="rs-action">
                  {busyId === r.id
                    ? language === "it"
                      ? "Imposto…"
                      : "Setting…"
                    : "→"}
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="rs-footer">
          <a className="rs-back" href="/login">
            ← {language === "it" ? "Torna al login" : "Back to login"}
          </a>
        </div>
      </div>

      <style jsx>{`
        .rs-page {
          min-height: 100vh;
          display: grid;
          place-items: center;
          padding: 28px;
          background: #05070b;
          color: rgba(255, 255, 255, 0.92);
        }
        .rs-card {
          width: 100%;
          max-width: 720px;
          border-radius: 18px;
          padding: 22px;
          background: rgba(10, 12, 18, 0.82);
          border: 1px solid rgba(255, 255, 255, 0.12);
          box-shadow: 0 24px 80px rgba(0, 0, 0, 0.55);
        }
        .rs-h1 {
          margin: 0;
          font-size: 22px;
          font-weight: 900;
        }
        .rs-p {
          margin: 8px 0 0 0;
          color: rgba(255, 255, 255, 0.7);
          font-size: 13px;
        }
        .rs-err {
          margin-top: 12px;
          padding: 10px 12px;
          border-radius: 12px;
          background: rgba(255, 70, 70, 0.12);
          border: 1px solid rgba(255, 70, 70, 0.25);
          font-size: 12px;
        }
        .rs-loading {
          margin-top: 14px;
          color: rgba(255, 255, 255, 0.7);
          font-size: 13px;
        }
        .rs-list {
          margin-top: 14px;
          display: grid;
          gap: 10px;
        }
        .rs-item {
          width: 100%;
          text-align: left;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 14px 14px;
          border-radius: 14px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(3, 5, 10, 0.72);
          color: rgba(255, 255, 255, 0.92);
          cursor: pointer;
        }
        .rs-item:hover {
          background: rgba(255, 255, 255, 0.06);
        }
        .rs-item:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }
        .rs-name {
          font-weight: 900;
          letter-spacing: 0.2px;
        }
        .rs-meta {
          margin-top: 4px;
          font-size: 12px;
          color: rgba(255, 255, 255, 0.62);
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .rs-dot {
          opacity: 0.6;
        }
        .rs-action {
          font-weight: 900;
          opacity: 0.85;
        }
        .rs-footer {
          margin-top: 14px;
          display: flex;
          justify-content: flex-start;
        }
        .rs-back {
          color: rgba(255, 255, 255, 0.72);
          font-size: 12px;
          font-weight: 800;
          text-decoration: none;
        }
        .rs-back:hover {
          color: rgba(255, 255, 255, 0.92);
        }
      `}</style>
    </main>
  );
}

export default function SelectRestaurantPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#05070b] text-white/80">
          Caricamento…
        </div>
      }
    >
      <SelectRestaurantInner />
    </Suspense>
  );
}
