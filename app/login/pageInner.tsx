// app/login/pageInner.tsx
"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { mapRoleToAppRole } from "@/lib/auth/role-permissions";
import { useRestaurantStore } from "@/lib/store";

const bg1 = "/brand/wepax-director-ai-new-logo.png";

type AppRole = "admin" | "manager" | "staff" | "customer";

type Lang = "it" | "en" | "es" | "fr" | "de" | "pt-BR";

const LANG_OPTIONS: Array<{ code: Lang; label: string }> = [
  { code: "it", label: "🇮🇹 Italiano" },
  { code: "en", label: "🇬🇧 English" },
  { code: "es", label: "🇪🇸 Español" },
  { code: "fr", label: "🇫🇷 Français" },
  { code: "de", label: "🇩🇪 Deutsch" },
  { code: "pt-BR", label: "🇧🇷 Português (BR)" },
];

const I18N = {
  it: {
    home: "Home WePax",
    login: "Accedi",
    signup: "Registrati",
    subtitleLogin: "Entra nel pannello operativo",
    subtitleSignup: "Crea il tuo account",
    email: "Email",
    password: "Password",
    phEmail: "nome@azienda.com",
    phPass: "Almeno 6 caratteri",
    loading: "Accesso…",
    loading2: "Registrazione…",
    switchToSignup: "Registrati",
    switchToLogin: "Accedi",
    errFill: "Compila tutti i campi",
    errPass: "Password almeno 6 caratteri",
    errEmail: "Email non valida",
    errAuth: "Errore durante l'accesso",
    errNoRestaurant:
      "Account valido, ma nessun ristorante associato. Contatta l’amministratore.",
    signupCheckEmail:
      "Registrazione avviata. Controlla la mail (anche spam) e conferma, poi fai login.",
  },
  en: {
    home: "Back to home",
    login: "Login",
    signup: "Sign up",
    subtitleLogin: "Enter the operations panel",
    subtitleSignup: "Create your account",
    email: "Email",
    password: "Password",
    phEmail: "name@company.com",
    phPass: "At least 6 characters",
    loading: "Signing in…",
    loading2: "Signing up…",
    switchToSignup: "Sign up",
    switchToLogin: "Sign in",
    noAccount: "Don't have an account?",
    haveAccount: "Already have an account?",
    errFill: "Fill all fields",
    errPass: "Password at least 6 characters",
    errEmail: "Invalid email",
    errAuth: "Error during login",
    errNoRestaurant:
      "Account is valid, but no restaurant is linked. Contact the admin.",
    signupCheckEmail:
      "Signup started. Check your email (spam too) and confirm, then login.",
  },
} as const;

type RestaurantJoin = {
  id: string;
  name: string;
  slug: string;
  default_language: string | null;
  timezone: string | null;
};

type MembershipRow = {
  role: string;
  restaurant: RestaurantJoin | null;
};

function extractAuthErrorMessage(err: any): string {
  if (!err) return "Unknown error";
  if (typeof err === "string") return err;
  if (typeof err?.message === "string" && err.message.trim())
    return err.message;
  if (
    typeof err?.error_description === "string" &&
    err.error_description.trim()
  )
    return err.error_description;
  if (typeof err?.error === "string" && err.error.trim()) return err.error;
  if (typeof err?.cause?.message === "string" && err.cause.message.trim())
    return err.cause.message;
  try {
    const s = JSON.stringify(err);
    if (s && s !== "{}" && s !== "null") return s;
  } catch {}
  return "Unknown error";
}

function isRecord(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x);
}

function asArray(x: unknown): unknown[] {
  return Array.isArray(x) ? x : [];
}

function asString(x: unknown): string | null {
  return typeof x === "string" ? x : null;
}

function normalizeRestaurantJoin(raw: unknown): RestaurantJoin | null {
  if (!isRecord(raw)) return null;

  const id = asString(raw.id);
  const name = asString(raw.name);
  const slug = asString(raw.slug);

  if (!id || !name || !slug) return null;

  const default_language = asString(raw.default_language);
  const timezone = asString(raw.timezone);

  return {
    id,
    name,
    slug,
    default_language: default_language ?? null,
    timezone: timezone ?? null,
  };
}

function normalizeMembershipRow(raw: unknown): MembershipRow | null {
  if (!isRecord(raw)) return null;

  const role = asString(raw.role);
  if (!role) return null;

  const restaurant = normalizeRestaurantJoin(raw.restaurant);

  return {
    role,
    restaurant,
  };
}

function normalizeLang(raw: unknown): Lang | undefined {
  const s = asString(raw);
  if (!s) return undefined;
  const trimmed = s.trim();
  const hit = LANG_OPTIONS.find((x) => x.code === trimmed);
  return hit ? hit.code : undefined;
}

function normalizeRedirect(value: string | null | undefined, fallback: string) {
  const raw = String(value || "").trim();

  if (!raw) return fallback;
  if (!raw.startsWith("/")) return fallback;
  if (raw.startsWith("//")) return fallback;
  if (raw.includes("\\") || raw.includes("\n") || raw.includes("\r")) {
    return fallback;
  }

  return raw;
}

export default function LoginInner({
  redirect = "/admin",
}: {
  redirect?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const safeRedirect = useMemo(() => {
    return normalizeRedirect(searchParams.get("redirect"), redirect);
  }, [redirect, searchParams]);

  const isInviteRedirect = useMemo(() => {
    return safeRedirect === "/join" || safeRedirect.startsWith("/join?");
  }, [safeRedirect]);

  const supabase = useMemo(() => supabaseBrowser(), []);

  const store = useRestaurantStore() as unknown;
  const storeRec = isRecord(store) ? store : null;

  const setUser =
    typeof storeRec?.setUser === "function"
      ? (storeRec.setUser as (u: any) => void)
      : undefined;

  const storeLang = normalizeLang(storeRec?.language) ?? "it";
  const setLanguage =
    typeof storeRec?.setLanguage === "function"
      ? (storeRec.setLanguage as (l: Lang) => void)
      : undefined;

  const [lang, setLang] = useState<Lang>(storeLang);
  const t = useMemo(() => {
    return lang === "en" ? I18N.en : I18N.it;
  }, [lang]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isLogin, setIsLogin] = useState(true);

  const bgUrl = bg1;

  const applyLang = (l: Lang) => {
    setLang(l);
    if (typeof setLanguage === "function") setLanguage(l);
  };

  const setCookies = (args: {
    authToken: string;
    role: AppRole;
    restaurantId?: string;
  }) => {
    document.cookie = `auth-token=${args.authToken}; path=/; max-age=${
      7 * 24 * 60 * 60
    }; SameSite=Lax`;
    document.cookie = `user-role=${args.role}; path=/; max-age=${
      7 * 24 * 60 * 60
    }; SameSite=Lax`;
    if (args.restaurantId) {
      document.cookie = `active-restaurant-id=${args.restaurantId}; path=/; max-age=${
        7 * 24 * 60 * 60
      }; SameSite=Lax`;
    }
  };

  const fetchMemberships = async (
    authUserId: string,
  ): Promise<MembershipRow[]> => {
    const { data, error: memErr } = await supabase
      .from("restaurant_members")
      .select(
        "role, restaurant:restaurant_id(id,name,slug,default_language,timezone)",
      )
      .eq("auth_user_id", authUserId);

    if (memErr) throw memErr;

    const out: MembershipRow[] = [];
    for (const item of asArray(data)) {
      const m = normalizeMembershipRow(item);
      if (m) out.push(m);
    }
    return out;
  };

  const setActiveRestaurant = async (
    authUserId: string,
    restaurantId: string,
  ) => {
    const { error: rpcErr } = await supabase.rpc("set_active_restaurant", {
      p_restaurant_id: restaurantId,
    });
    if (!rpcErr) return;

    const { error: upErr } = await supabase.from("user_settings").upsert({
      auth_user_id: authUserId,
      active_restaurant_id: restaurantId,
    });

    if (upErr) {
      console.warn("Fallback user_settings failed:", upErr.message);
    }
  };

  const continueInviteFlow = async (
    authUserId: string,
    authEmail: string | null,
    accessToken: string,
  ) => {
    if (!accessToken) {
      throw new Error("Authenticated session unavailable");
    }

    setCookies({
      authToken: accessToken,
      role: "customer",
    });

    if (typeof setUser === "function") {
      setUser({
        id: authUserId,
        email: authEmail || "",
        name: (authEmail || "user").split("@")[0],
        restaurant_id: "",
        role: "customer",
      });
    }

    router.push(safeRedirect);
    router.refresh();
  };

  const afterAuth = async (
    authUserId: string,
    authEmail: string | null,
    accessToken: string,
  ) => {
    if (isInviteRedirect) {
      await continueInviteFlow(authUserId, authEmail, accessToken);
      return;
    }

    const memberships = await fetchMemberships(authUserId);

    if (memberships.length > 1) {
      router.push(
        `/admin/select-restaurant?redirect=${encodeURIComponent(safeRedirect)}`,
      );
      return;
    }

    if (memberships.length === 1 && memberships[0]?.restaurant?.id) {
      const m = memberships[0];
      const r = m.restaurant!;
      const appRole = mapRoleToAppRole(m.role);

      await setActiveRestaurant(authUserId, r.id);

      if (!accessToken) {
        throw new Error("Authenticated session unavailable");
      }

      setCookies({
        authToken: accessToken,
        role: appRole,
        restaurantId: r.id,
      });

      if (typeof setUser === "function") {
        setUser({
          id: authUserId,
          email: authEmail || "",
          name: (authEmail || "user").split("@")[0],
          restaurant_id: r.id,
          role: appRole,
        });
      }

      const dl = normalizeLang(r.default_language);
      if (dl) applyLang(dl);

      router.push(safeRedirect);
      router.refresh();
      return;
    }

    setError(t.errNoRestaurant);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (!email || !password) {
        setError(t.errFill);
        return;
      }
      if (password.length < 6) {
        setError(t.errPass);
        return;
      }
      if (!email.includes("@")) {
        setError(t.errEmail);
        return;
      }

      let authUser: { id: string; email?: string | null } | null = null;
      let authAccessToken = "";

      if (isLogin) {
        const { data, error: signErr } = await supabase.auth.signInWithPassword(
          { email, password },
        );
        if (signErr) throw signErr;

        authUser = data?.user ?? data?.session?.user ?? null;
        authAccessToken = data?.session?.access_token || "";
      } else {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
        });
        if (signUpErr) throw signUpErr;

        authUser = data?.user ?? data?.session?.user ?? null;
        authAccessToken = data?.session?.access_token || "";

        if (!data?.session && !authUser?.id) {
          setError(t.signupCheckEmail);
          return;
        }
      }

      if (!authUser?.id) {
        const { data: s } = await supabase.auth.getSession();
        const u = s?.session?.user;
        if (u?.id) authUser = { id: u.id, email: u.email };
        authAccessToken = s?.session?.access_token || "";
      }

      if (!authUser?.id) {
        throw new Error("Auth user not available (no session/user returned)");
      }

      await afterAuth(authUser.id, authUser.email || null, authAccessToken);
    } catch (err: any) {
      const msg = extractAuthErrorMessage(err);
      console.error("AUTH ERROR:", msg, err);
      setError(msg || t.errAuth);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden text-white">
      <div
        aria-hidden="true"
        className="fixed inset-0"
        style={{
          backgroundImage: `url(${bgUrl})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          backgroundColor: "#05070b",
        }}
      />
      <div aria-hidden="true" className="fixed inset-0 bg-black/70" />

      <div className="relative z-20 max-w-6xl mx-auto px-4 pt-4">
        <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl border border-white/10 bg-white/5 overflow-hidden grid place-items-center">
              <div
                className="h-10 w-10 rounded-xl"
                style={{
                  backgroundImage: `url(${bgUrl})`,
                  backgroundRepeat: "no-repeat",
                  backgroundPosition: "50% 48%",
                  backgroundSize: "260%",
                  boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.18)",
                }}
              />
            </div>
            <div className="font-extrabold tracking-[0.18em] text-white/95">
              WEPAX
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={lang}
              onChange={(e) => applyLang(e.target.value as Lang)}
              className="px-3 py-2 rounded-xl bg-black/60 border border-white/10 text-white text-sm font-semibold outline-none"
              aria-label="Lingua"
            >
              {LANG_OPTIONS.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => (window.location.href = "https://wepax.it")}
              className="px-4 py-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 transition font-extrabold"
            >
              {t.home}
            </button>
          </div>
        </div>
      </div>

      <main className="relative z-10 min-h-[calc(100vh-88px)] flex items-center justify-center px-6 py-14">
        <div className="w-full max-w-[460px]">
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/45 backdrop-blur-2xl shadow-[0_24px_80px_rgba(0,0,0,0.55)] p-6">
            <div
              aria-hidden="true"
              className="absolute inset-0 grid place-items-center pointer-events-none"
            >
              <div
                className="opacity-[0.10] w-[420px] max-w-[92%] aspect-square"
                style={{
                  backgroundImage: `url(${bgUrl})`,
                  backgroundRepeat: "no-repeat",
                  backgroundPosition: "50% 52%",
                  backgroundSize: "220%",
                  filter: "grayscale(10%) contrast(1.08)",
                }}
              />
            </div>

            <div className="relative z-10 flex items-center gap-4 mb-4">
              <div className="h-[76px] w-[76px] rounded-2xl border border-white/10 bg-white/5 overflow-hidden grid place-items-center">
                <div
                  className="h-[62px] w-[62px] rounded-2xl"
                  style={{
                    backgroundImage: `url(${bgUrl})`,
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "50% 48%",
                    backgroundSize: "280%",
                    boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.18)",
                  }}
                />
              </div>

              <div>
                <h1 className="m-0 text-[22px] font-black text-white/95">
                  {isLogin ? t.login : t.signup}
                </h1>
                <p className="mt-1 text-[13px] text-white/65">
                  {isLogin ? t.subtitleLogin : t.subtitleSignup}
                </p>
              </div>
            </div>

            {error ? (
              <div className="relative z-10 mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-white/90">
                {error}
              </div>
            ) : null}

            <form
              onSubmit={handleSubmit}
              className="relative z-10 mt-4 grid gap-3"
            >
              <div className="grid gap-1">
                <label
                  htmlFor="email"
                  className="text-[12px] font-extrabold text-white/75"
                >
                  {t.email}
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.phEmail}
                  disabled={loading}
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-3 text-white/90 outline-none focus:border-white/20"
                />
              </div>

              <div className="grid gap-1">
                <label
                  htmlFor="password"
                  className="text-[12px] font-extrabold text-white/75"
                >
                  {t.password}
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.phPass}
                  disabled={loading}
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-3 text-white/90 outline-none focus:border-white/20"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-1 w-full rounded-xl px-4 py-3 font-black text-white shadow-lg bg-emerald-500/90 hover:bg-emerald-400/95 disabled:opacity-60 disabled:cursor-not-allowed transition"
              >
                {loading
                  ? isLogin
                    ? t.loading
                    : t.loading2
                  : isLogin
                    ? t.login
                    : t.signup}
              </button>
            </form>

            <div className="relative z-10 mt-4 flex items-center justify-between gap-3">
              <p className="m-0 text-[12px] text-white/60 font-semibold">
                {isLogin ? "Non hai un account?" : "Hai già un account?"}
              </p>
              <button
                type="button"
                className="text-[12px] font-black text-white/90 underline underline-offset-4 hover:text-white"
                onClick={() => setIsLogin(!isLogin)}
              >
                {isLogin ? t.switchToSignup : t.switchToLogin}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
