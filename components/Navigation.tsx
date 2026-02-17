"use client";

import Link from "next/link";
import { useRestaurantStore } from "@/lib/store";
import { t } from "@/lib/locales";
import { useRouter } from "next/navigation";

export default function Navigation() {
  const { language, setLanguage, user, setUser } = useRestaurantStore();
  const router = useRouter();

  const languages = [
    { code: "it", label: "IT" },
    { code: "en", label: "EN" },
    { code: "fr", label: "FR" },
    { code: "de", label: "DE" },
    { code: "es", label: "ES" },
  ];

  const handleLogout = () => {
    // Cancella i cookies
    document.cookie = "auth-token=; path=/; max-age=0";
    document.cookie = "user-role=; path=/; max-age=0";

    // Cancella lo store
    setUser(null);

    // Redirect a home
    router.push("/");
  };

  return (
    <nav className="bg-slate-900 text-white shadow-lg sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-xl hover:text-teal-400 transition-colors"
          >
            <span className="text-2xl">🍽️</span>
            <span>WePax</span>
          </Link>

          {/* Menu Items */}
          <div className="hidden md:flex items-center gap-8">
            <Link
              href="/"
              className="hover:text-teal-400 transition-colors font-medium"
            >
              {t(language, "nav.reservations")}
            </Link>
            <Link
              href="/menu"
              className="hover:text-teal-400 transition-colors font-medium"
            >
              {t(language, "nav.menu")}
            </Link>
            <Link
              href="/loyalty"
              className="hover:text-teal-400 transition-colors font-medium"
            >
              {t(language, "nav.loyalty")}
            </Link>
            <Link
              href="/events"
              className="hover:text-teal-400 transition-colors font-medium"
            >
              {t(language, "nav.events")}
            </Link>
          </div>

          {/* Right Section: Language + User */}
          <div className="flex items-center gap-4">
            {/* Language Selector */}
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as any)}
              className="bg-slate-800 text-white px-3 py-2 rounded-lg border border-slate-700 hover:border-teal-400 focus:border-teal-400 focus:outline-none transition-colors cursor-pointer font-medium"
            >
              {languages.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>

            {/* User Section */}
            {user ? (
              <div className="flex items-center gap-3">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-semibold">{user.name}</p>
                  <p className="text-xs text-slate-400">{user.email}</p>
                </div>
                <button
                  onClick={handleLogout}
                  className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-semibold transition-colors"
                >
                  {language === "it" ? "Esci" : "Logout"}
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-lg font-semibold transition-colors"
              >
                {language === "it" ? "Accedi" : "Login"}
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
