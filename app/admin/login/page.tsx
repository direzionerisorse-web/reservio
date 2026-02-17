"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Navigation from "@/components/Navigation";
import { useRestaurantStore } from "@/lib/store";
import { supabase } from "@/lib/supabaseClient";
import Link from "next/link";

export default function AdminLoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser, language } = useRestaurantStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isLogin] = useState(true);

  const redirect = searchParams.get("redirect") || "/admin";

  // mock/demo login
  const handleDemo = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const mockUser = {
      id: `admin_${Date.now()}`,
      email: email || "demo@admin.local",
      name: email ? email.split("@")[0] : "DemoAdmin",
      role: "admin" as const,
      restaurant_id: "-", // Demo ID, puoi mettere un valore reale se disponibile
    };
    setUser(mockUser);
    document.cookie = `auth-token=${mockUser.id}; path=/; max-age=${7 * 24 * 60 * 60}`;
    document.cookie = `user-role=${mockUser.role}; path=/; max-age=${7 * 24 * 60 * 60}`;
    document.cookie = `restaurant-id=${mockUser.restaurant_id}; path=/; max-age=${7 * 24 * 60 * 60}`;
    router.push("/admin-dashboard");
  };

  // login reale supabase
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (!email || !password) {
        setError(
          language === "it" ? "Compila tutti i campi" : "Fill all fields",
        );
        setLoading(false);
        return;
      }
      if (password.length < 6) {
        setError(
          language === "it"
            ? "Password almeno 6 caratteri"
            : "Password at least 6 characters",
        );
        setLoading(false);
        return;
      }
      if (!email.includes("@")) {
        setError(language === "it" ? "Email non valida" : "Invalid email");
        setLoading(false);
        return;
      }
      // SUPABASE AUTH (opzionale, solo per admin in produzione)
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });
      if (loginError) {
        setError(
          language === "it"
            ? "Credenziali errate o incomplete."
            : "Invalid credentials.",
        );
        setLoading(false);
        return;
      }
      // Costruzione oggetto admin user, con restaurant_id fixato (metti valore reale se disponibile)
      const adminUser = {
        id: data.user?.id || `admin_${Date.now()}`,
        email,
        name: email.split("@")[0],
        role: "admin" as const,
        restaurant_id: "-", // Demo/se non disponibile
      };
      setUser(adminUser);
      document.cookie = `auth-token=${adminUser.id}; path=/; max-age=${7 * 24 * 60 * 60}`;
      document.cookie = `user-role=${adminUser.role}; path=/; max-age=${7 * 24 * 60 * 60}`;
      document.cookie = `restaurant-id=${adminUser.restaurant_id}; path=/; max-age=${7 * 24 * 60 * 60}`;
      router.push(redirect);
    } catch (err) {
      setError(
        language === "it" ? "Errore durante l'accesso" : "Error during login",
      );
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-gradient-to-br from-slate-100 to-slate-300 py-12 flex items-center justify-center">
        <div className="max-w-md w-full mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-lg shadow-xl p-8">
            <div className="text-center mb-8">
              <div className="text-4xl mb-4">🍳</div>
              <h1 className="text-3xl font-bold text-slate-900 mb-2">
                {isLogin
                  ? language === "it"
                    ? "Accedi come Ristoratore"
                    : "Login as Admin"
                  : language === "it"
                    ? "Registrati"
                    : "Sign Up"}
              </h1>
              <p className="text-slate-600">
                {isLogin
                  ? language === "it"
                    ? "Accedi al pannello amministratore"
                    : "Sign in to admin panel"
                  : language === "it"
                    ? "Crea nuovo profilo admin"
                    : "Create new admin profile"}
              </p>
            </div>

            {error && (
              <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-800 text-sm font-medium">{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-slate-900 mb-2"
                >
                  {language === "it" ? "Email" : "Email"}
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    language === "it" ? "tuo@email.com" : "your@email.com"
                  }
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-transparent"
                  disabled={loading}
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-slate-900 mb-2"
                >
                  {language === "it" ? "Password" : "Password"}
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    language === "it"
                      ? "Almeno 6 caratteri"
                      : "At least 6 characters"
                  }
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-transparent"
                  disabled={loading}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-teal-600 hover:bg-teal-700 disabled:bg-slate-400 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
              >
                {loading
                  ? language === "it"
                    ? "Caricamento..."
                    : "Loading..."
                  : isLogin
                    ? language === "it"
                      ? "Accedi"
                      : "Sign In"
                    : language === "it"
                      ? "Registrati"
                      : "Sign Up"}
              </button>
            </form>

            <div className="mt-6 text-center">
              <button
                onClick={handleDemo}
                className="py-2 px-4 rounded-lg bg-primary-500 hover:bg-primary-700 text-white font-bold transition-colors"
                type="button"
              >
                {language === "it" ? "Accedi in DEMO MODE" : "Access DEMO MODE"}
              </button>
            </div>

            <div className="text-center mt-6">
              <Link
                href="/"
                className="text-slate-600 hover:text-slate-900 font-medium"
              >
                ← {language === "it" ? "Home" : "Back to home"}
              </Link>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
