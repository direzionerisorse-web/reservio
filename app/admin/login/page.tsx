// app/admin/login/page.tsx
"use client";

import { useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";

const ADMIN_DASH_CANONICAL = "/admin/admin-dashboard";
const ADMIN_DASH_LEGACY = "/admin-dashboard";

function canonicalizeRedirectPath(to: string) {
  const t = (to || "").trim();
  if (!t) return t;

  // Legacy dashboard -> canonical dashboard (including subpaths)
  if (t === ADMIN_DASH_LEGACY) return ADMIN_DASH_CANONICAL;
  if (t.startsWith(ADMIN_DASH_LEGACY + "/")) {
    return ADMIN_DASH_CANONICAL + t.slice(ADMIN_DASH_LEGACY.length);
  }

  return t;
}

function safeInternalRedirect(to: string, fallback = "/admin") {
  const raw = (to || "").trim();
  if (!raw) return fallback;

  // Only allow internal absolute paths:
  // - must start with single "/"
  // - must NOT start with "//" (protocol-relative)
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;

  // Block obvious scheme injections even if malformed
  const lower = raw.toLowerCase();
  if (lower.startsWith("/\\") || lower.includes("javascript:")) return fallback;

  return raw;
}

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[2]) : null;
}

function deleteCookie(name: string) {
  if (typeof document === "undefined") return;
  // Expire immediately
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const redirect = useMemo(() => {
    const redirectRaw = searchParams.get("redirect") || "/admin";
    const redirectSafe = safeInternalRedirect(redirectRaw, "/admin");
    return canonicalizeRedirectPath(redirectSafe);
  }, [searchParams]);

  useEffect(() => {
    // ✅ Production hardening:
    // If legacy cookies/localStorage contain "-" (invalid UUID), clear them to avoid 400/403 storms.
    try {
      const badValues = new Set(["-", "null", "undefined", ""]);

      const c1 = getCookie("active-restaurant-id");
      const c2 = getCookie("restaurant_id");
      const c3 = getCookie("restaurant-id");
      const c4 = getCookie("tenantId");
      const c5 = getCookie("restaurantId");

      const cookiesToCheck = [
        ["active-restaurant-id", c1],
        ["restaurant_id", c2],
        ["restaurant-id", c3],
        ["tenantId", c4],
        ["restaurantId", c5],
      ] as const;

      for (const [k, v] of cookiesToCheck) {
        const vv = (v || "").trim();
        if (badValues.has(vv)) deleteCookie(k);
      }

      // localStorage compat cleanup
      const lsKeys = [
        "wepax_restaurant_id",
        "restaurantId",
        "tenantId",
        "restaurant_id",
        "active-restaurant-id",
      ];
      for (const k of lsKeys) {
        const v = (localStorage.getItem(k) || "").trim();
        if (badValues.has(v)) localStorage.removeItem(k);
      }
    } catch {
      // ignore
    }

    // ✅ Canonical behavior:
    // /admin/login is legacy; the real login is /login (pageInner).
    const target = `/login?redirect=${encodeURIComponent(redirect)}`;
    router.replace(target);
  }, [redirect, router]);

  return (
    <main className="min-h-screen bg-[#05070b] flex items-center justify-center px-6">
      <div className="rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-white/80 font-extrabold">
        Reindirizzamento al login…
      </div>
    </main>
  );
}
