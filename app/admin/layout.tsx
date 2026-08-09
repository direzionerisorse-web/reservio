"use client";

import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";

import AdminSidebar from "@/components/AdminSidebar";
import AuthTokenSync from "@/components/AuthTokenSync";
import { RestaurantProvider } from "@/lib/context/RestaurantContext";
import { useRestaurantStore } from "@/lib/store";
import { supabaseBrowser } from "@/lib/supabase/browser";

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(
    new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"),
  );
  return m ? decodeURIComponent(m[1]) : null;
}

function hasCookie(name: string): boolean {
  if (typeof document === "undefined") return false;
  return new RegExp("(?:^|;\\s*)" + name + "=").test(document.cookie);
}

// supporta sia cookie custom "auth-token" sia quello Supabase "sb-<ref>-auth-token"
function hasAnyAuthCookie(): boolean {
  if (typeof document === "undefined") return false;
  if (hasCookie("auth-token")) return true;
  return /(?:^|;\s*)sb-[^=]+-auth-token=/.test(document.cookie);
}

const BOOT_MESSAGES = [
  "Accendo i motori…",
  "Controllo accesso…",
  "Preparo la giornata…",
  "Quasi pronto.",
] as const;

function AdminShellSkeleton({ message }: { message: string }) {
  return (
    <div className="h-screen w-full overflow-hidden bg-slate-950 text-white">
      <style>{`
        :root { --admin-sidebar-w: 256px; }

        /* Premium shimmer (no libs) */
        .wp-skel {
          position: relative;
          overflow: hidden;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .wp-skel::after {
          content: "";
          position: absolute;
          inset: -40% -60%;
          transform: translateX(-35%);
          background: linear-gradient(
            90deg,
            transparent 0%,
            rgba(255,255,255,0.07) 30%,
            rgba(255,255,255,0.14) 50%,
            rgba(255,255,255,0.07) 70%,
            transparent 100%
          );
          animation: wp-shimmer 1.35s linear infinite;
        }
        @keyframes wp-shimmer {
          0% { transform: translateX(-35%); }
          100% { transform: translateX(35%); }
        }
        .wp-pulse {
          animation: wp-pulse 1.6s ease-in-out infinite;
        }
        @keyframes wp-pulse {
          0%, 100% { opacity: 0.75; }
          50% { opacity: 1; }
        }

        /* Reduced motion friendly */
        @media (prefers-reduced-motion: reduce) {
          .wp-skel::after { animation: none !important; }
          .wp-pulse { animation: none !important; }
        }
      `}</style>

      <aside
        className="admin-shell-sidebar fixed left-0 top-0 h-screen border-r border-white/10 bg-black/40"
        style={{ width: "var(--admin-sidebar-w)" }}
      >
        <div className="flex h-full flex-col px-4 py-5">
          <div className="flex items-center gap-3">
            <div className="wp-skel h-9 w-9 rounded-xl border-0" />
            <div className="space-y-2">
              <div className="wp-skel h-3 w-28 rounded-lg border-0" />
              <div className="wp-skel h-3 w-16 rounded-lg border-0" />
            </div>
          </div>

          <div className="mt-6 space-y-2">
            <div className="wp-skel h-8 rounded-xl border-0" />
            <div className="wp-skel h-8 rounded-xl border-0" />
            <div className="wp-skel h-8 rounded-xl border-0" />
            <div className="wp-skel h-8 rounded-xl border-0" />
          </div>

          <div className="mt-auto space-y-2">
            <div className="wp-skel h-8 rounded-xl border-0" />
            <div className="wp-skel h-8 rounded-xl border-0" />
          </div>
        </div>
      </aside>

      <main
        className="admin-shell-main h-screen overflow-y-auto px-6 py-10 transition-[padding-left] duration-300"
        style={{ paddingLeft: "var(--admin-sidebar-w)" }}
      >
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="wp-skel h-8 w-72 rounded-2xl border-0" />
          <div className="wp-skel h-4 w-[28rem] max-w-full rounded-xl border-0" />

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="wp-skel h-20 rounded-2xl border border-white/10" />
            <div className="wp-skel h-20 rounded-2xl border border-white/10" />
            <div className="wp-skel h-20 rounded-2xl border border-white/10" />
            <div className="wp-skel h-20 rounded-2xl border border-white/10" />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="wp-skel lg:col-span-2 h-56 rounded-2xl border border-white/10" />
            <div className="wp-skel h-56 rounded-2xl border border-white/10" />
          </div>

          <div className="text-xs text-white/60 wp-pulse">{message}</div>
        </div>
      </main>
    </div>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isPreviewRoute =
    pathname === "/preview" ||
    pathname.startsWith("/preview/") ||
    (typeof window !== "undefined" &&
      (window.location.pathname === "/preview" ||
        window.location.pathname.startsWith("/preview/")));
  const supabase = useMemo(
    () => (isPreviewRoute ? null : supabaseBrowser()),
    [isPreviewRoute],
  );

  const isMobileShellRoute =
    pathname === "/admin/mobile" || pathname.startsWith("/admin/mobile/");

  const user = useRestaurantStore((s: any) => s.user);
  const setUser = useRestaurantStore((s: any) => s.setUser);
  const setRestaurantId = useRestaurantStore(
    (s: any) => (s as any).setRestaurantId,
  );

  const restaurantIdFromStore = useRestaurantStore((s: any) => {
    return (s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null) as string | null;
  });

  const restaurantId = useMemo(() => {
    return (
      restaurantIdFromStore ||
      getCookie("active-restaurant-id") ||
      getCookie("restaurant_id") ||
      null
    );
  }, [restaurantIdFromStore]);

  const [ready, setReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // 2050 “Director boot”: messaggi profani, zero gergo
  const [bootStep, setBootStep] = useState(0);
  const bootMessage =
    BOOT_MESSAGES[Math.min(bootStep, BOOT_MESSAGES.length - 1)] ||
    BOOT_MESSAGES[0];

  // --- PATCH: evitare rerun auth-check quando lo store "user" cambia (es. AuthTokenSync)
  const userRef = useRef<any>(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Dedupe/TTL per evitare raffiche in DEV (StrictMode/HMR) o loop indiretti
  const authInflightRef = useRef<Promise<void> | null>(null);
  const lastAuthCheckAtRef = useRef<number>(0);
  const lastAuthResultRef = useRef<boolean | null>(null);

  // AUTH CHECK (ma niente redirect “aggressivo” se hai già cookie auth)
  useEffect(() => {
    let mounted = true;

    // progress microcopy (best-effort)
    let stepAlive = true;
    setBootStep(0);
    const stepTimer = window.setInterval(() => {
      if (!stepAlive) return;
      setBootStep((s) => (s + 1 < BOOT_MESSAGES.length ? s + 1 : s));
    }, 650);

    const run = async () => {
      if (isPreviewRoute) {
        const previewRestaurantId = "solstitium-preview";
        document.cookie = `active-restaurant-id=${previewRestaurantId}; Path=/; SameSite=Lax`;
        setRestaurantId?.(previewRestaurantId);
        setUser?.({
          id: "solstitium-preview-user",
          email: "preview@solstitium.local",
          name: "Solstitium preview",
          restaurant_id: previewRestaurantId,
          role: "admin",
        });
        lastAuthResultRef.current = true;
        if (mounted) {
          setIsAuthenticated(true);
          setReady(true);
        }
        return;
      }

      // 1) TTL: se per qualsiasi motivo questo effect viene richiamato di nuovo a breve, non risparare
      const now = Date.now();
      if (
        now - lastAuthCheckAtRef.current < 10_000 &&
        lastAuthResultRef.current !== null
      ) {
        if (mounted) {
          setIsAuthenticated(lastAuthResultRef.current);
          setReady(true);
        }
        return;
      }

      // 2) Inflight dedupe: se già in corso, aspetta quello
      if (authInflightRef.current) {
        try {
          await authInflightRef.current;
        } finally {
          if (mounted) {
            setIsAuthenticated(lastAuthResultRef.current === true);
            setReady(true);
          }
        }
        return;
      }

      const p = (async () => {
        lastAuthCheckAtRef.current = Date.now();

        try {
          const hasCookieAuth = hasAnyAuthCookie();
          if (!supabase) throw new Error("Supabase client non disponibile");
          const sb = supabase;

          // ✅ Enterprise-safe: identità autentica dal server Supabase Auth
          const { data: userData, error: userErr } = await sb.auth.getUser();
          const authedUser = userData?.user ?? null;

          // token: best-effort (serve a cose tipo edge call/client sync), ma NON usare dati user dalla session
          const { data: sessData } = await sb.auth.getSession();
          const session: Session | null = sessData?.session ?? null;

          const authed = !!authedUser?.id || hasCookieAuth;
          lastAuthResultRef.current = authed;

          if (!mounted) return;
          setIsAuthenticated(authed);

          // idrata store user se ho utente autenticato e non c'è già user
          if (authedUser?.id && !userRef.current) {
            const role = (getCookie("user-role") || "staff") as any;
            const activeRid =
              getCookie("active-restaurant-id") ||
              getCookie("restaurant_id") ||
              null;

            setUser?.({
              id: authedUser.id,
              email: authedUser.email || "",
              name: ((authedUser.email || "user").split("@")[0] ||
                "user") as string,
              restaurant_id: activeRid,
              role,
              // opzionale: utile se qualche parte del client lo legge (token-only)
              access_token: session?.access_token || null,
            });
          }

          // allinea restaurantId nello store se posso
          const activeRid =
            getCookie("active-restaurant-id") ||
            getCookie("restaurant_id") ||
            null;
          if (activeRid && typeof setRestaurantId === "function")
            setRestaurantId(activeRid);

          // redirect a /login SOLO se non ho user autenticato E non ho cookie auth
          if (!authed) {
            const next = encodeURIComponent(
              window.location.pathname + window.location.search,
            );
            router.replace(`/login?redirect=${next}`);
          }

          // se getUser fallisce ma ho cookie auth, non blocco duro (UX)
          if (userErr && hasCookieAuth) {
            // best-effort: log silenzioso
            console.debug?.(
              "AdminLayout getUser warning (cookie-auth present):",
              userErr?.message || userErr,
            );
          }

          setReady(true);
        } catch (e) {
          console.error("AdminLayout auth check error:", e);

          // stesso criterio: redirect SOLO se non ho cookie auth
          const hasCookieAuth = hasAnyAuthCookie();
          lastAuthResultRef.current = hasCookieAuth;

          if (!mounted) return;
          setIsAuthenticated(hasCookieAuth);

          if (!hasCookieAuth) {
            const next = encodeURIComponent(
              window.location.pathname + window.location.search,
            );
            router.replace(`/login?redirect=${next}`);
          }

          setReady(true);
        }
      })();

      authInflightRef.current = p;
      try {
        await p;
      } finally {
        authInflightRef.current = null;
      }
    };

    run();
    return () => {
      mounted = false;
      stepAlive = false;
      window.clearInterval(stepTimer);
    };
    // PATCH: rimuovo `user` dalle deps per evitare rerun periodici (es. token sync)
  }, [isPreviewRoute, router, supabase, setUser, setRestaurantId]);

  // TENANT GATE: vai a select-restaurant solo quando sono “authed” e manca restaurantId
  useEffect(() => {
    if (isPreviewRoute) return;
    if (!ready) return;
    if (!isAuthenticated) return;

    const path = window.location.pathname;
    if (path === "/admin/select-restaurant") return;

    if (!restaurantId) {
      const next = encodeURIComponent(
        window.location.pathname + window.location.search,
      );
      router.replace(`/admin/select-restaurant?redirect=${next}`);
    }
  }, [isPreviewRoute, ready, isAuthenticated, restaurantId, router]);

  if (!ready) {
    return <AdminShellSkeleton message={bootMessage} />;
  }

  // se non autenticato, qui in pratica sarai già finito su /login
  if (!isAuthenticated) return null;

  return (
    <RestaurantProvider>
      <>
        {!isPreviewRoute ? <AuthTokenSync /> : null}

        <style>{`
          :root { --admin-sidebar-w: 256px; }

          @media print {
            .admin-shell-sidebar { display: none !important; }
            .admin-shell-main {
              padding-left: 0 !important;
              margin: 0 !important;
              padding: 0 !important;
              width: 100% !important;
              max-width: 100% !important;
              overflow: visible !important;
            }
            body, html {
              margin: 0;
              padding: 0;
              width: 100%;
              height: 100%;
              background: #ffffff !important;
            }
          }
        `}</style>

        <div className="h-screen w-full overflow-hidden bg-slate-950 text-white">
          {!isMobileShellRoute ? (
            <div className="admin-shell-sidebar">
              <AdminSidebar />
            </div>
          ) : null}

          <main
            id="admin-content"
            className={
              isMobileShellRoute
                ? "admin-shell-main h-screen overflow-y-auto px-3 py-4"
                : "admin-shell-main h-screen overflow-y-auto px-6 py-10 transition-[padding-left] duration-300"
            }
            style={
              isMobileShellRoute
                ? undefined
                : { paddingLeft: "var(--admin-sidebar-w)" }
            }
          >
            {children}
          </main>
        </div>
      </>
    </RestaurantProvider>
  );
}
