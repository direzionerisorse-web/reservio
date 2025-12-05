import { NextRequest, NextResponse } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // 🔥 Bypass totale per il CRON (serve per i jobs server-to-server)
  if (pathname.startsWith("/api/cron")) {
    return NextResponse.next()
  }

  // Protected routes - richiedono autenticazione
  const protectedRoutes = ['/reservations', '/loyalty', '/profile', '/admin']
  
  // Check if the route is protected
  const isProtectedRoute = protectedRoutes.some(route => pathname.startsWith(route))

  if (isProtectedRoute) {
    // Leggi il token di autenticazione dal cookie
    const token = request.cookies.get('auth-token')?.value

    if (!token) {
      // Redirect a login se non autenticato
      const loginUrl = new URL('/login', request.url)
      loginUrl.searchParams.set('redirect', pathname)
      return NextResponse.redirect(loginUrl)
    }

    try {
      return NextResponse.next()
    } catch {
      const loginUrl = new URL('/login', request.url)
      return NextResponse.redirect(loginUrl)
    }
  }

  // Admin routes - richiedono ruolo admin
  const adminRoutes = ['/admin']
  const isAdminRoute = adminRoutes.some(route => pathname.startsWith(route))

  if (isAdminRoute) {
    const userRole = request.cookies.get('user-role')?.value

    if (userRole !== 'admin') {
      return NextResponse.redirect(new URL('/', request.url))
    }
  }

  // API routes - rate limiting (opzionale)
  if (pathname.startsWith('/api/')) {
    return NextResponse.next()
  }

  return NextResponse.next()
}

// Configura quali percorsi il middleware deve verificare
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|public).*)',
  ],
}
