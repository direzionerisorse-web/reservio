import { NextRequest, NextResponse } from "next/server";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ✅ Bypass STATIC ASSETS (public/)
  // (Next serve /public/* direttamente su /)
  if (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/brand/") ||
    pathname === "/favicon.ico" ||
    pathname.match(/\.(?:svg|png|jpg|jpeg|webp|gif|ico|css|js|map|txt)$/i)
  ) {
    return NextResponse.next();
  }

  // 🔥 Bypass CRON
  if (pathname.startsWith("/api/cron")) {
    return NextResponse.next();
  }

  // 🔥 Bypass DEMO MODE
  const isDemo = req.cookies.get("demo-mode")?.value === "true";
  if (isDemo) {
    return NextResponse.next();
  }

  // Rotte protette
  const protectedRoutes = ["/reservations", "/loyalty", "/profile", "/admin"];

  const isProtected = protectedRoutes.some((route) => pathname.startsWith(route));

  if (isProtected) {
    const token = req.cookies.get("auth-token")?.value;

    if (!token) {
      const redirect = new URL("/login", req.url);
      redirect.searchParams.set("redirect", pathname);
      return NextResponse.redirect(redirect);
    }
  }

  // Admin vero
  if (pathname.startsWith("/admin")) {
    const role = req.cookies.get("user-role")?.value;
    if (role !== "admin") {
      return NextResponse.redirect(new URL("/", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // ✅ escludi asset e brand dalla middleware
    "/((?!_next/static|_next/image|favicon.ico|brand/|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico|css|js|map|txt)$).*)",
  ],
};
