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

  // ✅ Questo middleware ora gira SOLO su /admin (vedi matcher sotto).
  // Qui quindi teniamo solo logica admin.

  // Demo bypass
  const isDemo = req.cookies.get("demo-mode")?.value === "true";
  if (isDemo) return NextResponse.next();

  // Non proteggere le pagine di auth (in caso entrino in /admin per future route)
  if (pathname === "/login" || pathname.startsWith("/login/")) {
    return NextResponse.next();
  }

  // Protezione admin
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

  return NextResponse.next();
}

export const config = {
  // 🔥 Limitato a /admin/* così un crash Edge non abbatte tutto il sito.
  matcher: ["/admin/:path*"],
};