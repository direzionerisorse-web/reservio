import { NextRequest, NextResponse } from "next/server";

// --- Rate limit basico anti-flood ---
const rateLimitMap = new Map<string, { count: number; last: number }>();
const RATE_LIMIT = 25; // 25 richieste ogni 30 secondi
const RATE_WINDOW = 30 * 1000;

// --- Allowed origins (CORS security) ---
const ALLOWED_ORIGINS = [
  "https://solstitium.vercel.app",
  "https://www.solstitium.vercel.app",
  "http://localhost:3000",
];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ===========================
  // 🔥 SECURITY HEADERS
  // ===========================
  const res = NextResponse.next();
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-XSS-Protection", "1; mode=block");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  // ===========================
  // 🔥 CORS PROTEZIONE
  // ===========================
  const origin = req.headers.get("origin");
  if (origin && !ALLOWED_ORIGINS.includes(origin)) {
    res.headers.set("Access-Control-Allow-Origin", "false");
  } else if (origin) {
    res.headers.set("Access-Control-Allow-Origin", origin);
  }

  // ===========================
  // 🔥 RATE LIMIT API
  // ===========================
  if (pathname.startsWith("/api")) {
    const ip =
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
  req.headers.get("x-real-ip") ||
  req.headers.get("cf-connecting-ip") ||
  "unknown";

    const now = Date.now();

    const entry = rateLimitMap.get(ip) || { count: 0, last: now };

    if (now - entry.last < RATE_WINDOW) {
      entry.count++;
      if (entry.count > RATE_LIMIT) {
        return new NextResponse(
          JSON.stringify({ error: "Too many requests, slow down." }),
          { status: 429 }
        );
      }
    } else {
      entry.count = 1;
    }

    entry.last = now;
    rateLimitMap.set(ip, entry);
  }

  // ===========================
  // 🔥 IGNORA CRON
  // ===========================
  if (pathname.startsWith("/api/cron")) {
    return res;
  }

  // ===========================
  // 🔥 ROTTE PROTETTE LOGIN
  // ===========================
  const protectedRoutes = ["/reservations", "/loyalty", "/profile", "/admin"];
  const isProtected = protectedRoutes.some((route) =>
    pathname.startsWith(route)
  );

  if (isProtected) {
    const token = req.cookies.get("auth-token")?.value;

    if (!token) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // ===========================
  // 🔥 ADMIN ONLY
  // ===========================
  if (pathname.startsWith("/admin")) {
    const role = req.cookies.get("user-role")?.value;
    if (role !== "admin") {
      return NextResponse.redirect(new URL("/", req.url));
    }
  }

  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|public).*)",
  ],
};
