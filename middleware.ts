import { NextRequest, NextResponse } from "next/server";

function hasAnyAuthCookie(req: NextRequest) {
  const direct = req.cookies.get("auth-token")?.value;
  if (direct && direct.length > 20) return true;

  // Supabase (cookie auth helpers): sb-<projectref>-auth-token
  const all = req.cookies.getAll();
  const sb = all.find(
    (c) => c.name.startsWith("sb-") && c.name.endsWith("-auth-token"),
  );
  if (sb?.value && sb.value.length > 20) return true;

  // fallback opzionali
  const alt =
    req.cookies.get("access-token")?.value ||
    req.cookies.get("sb-access-token")?.value;
  if (alt && alt.length > 20) return true;

  return false;
}

export function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  // Static / Next internals
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/robots") ||
    pathname.match(/\.(?:svg|png|jpg|jpeg|webp|gif|ico|css|js|map|txt)$/i)
  ) {
    return NextResponse.next();
  }

  // 🔥 Bypass CRON
  if (pathname.startsWith("/api/cron")) {
    return NextResponse.next();
  }

  // Demo bypass
  const isDemo = req.cookies.get("demo-mode")?.value === "true";
  if (isDemo) {
    return NextResponse.next();
  }

  // Non proteggere le pagine di auth
  if (
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/register" ||
    pathname.startsWith("/reset-password")
  ) {
    return NextResponse.next();
  }

  // Protezione admin
  if (pathname.startsWith("/admin")) {
    const okToken = hasAnyAuthCookie(req);

    if (!okToken) {
      const redirect = new URL("/login", req.url);
      redirect.searchParams.set(
        "redirect",
        req.nextUrl.pathname + req.nextUrl.search,
      );
      return NextResponse.redirect(redirect);
    }

    // Role gate (solo se presente)
    const role = req.cookies.get("user-role")?.value;
    if (role && role !== "admin") {
      return NextResponse.redirect(new URL("/", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  // evita di far girare middleware su asset statici inutilmente
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
