import { NextRequest, NextResponse } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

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

    // Opzionale: valida il token (in produzione faresti una verifica più robusta)
    try {
      // Qui potresti decodificare e validare il JWT token
      // Per ora, se il cookie esiste, consideriamo l'utente autenticato
      return NextResponse.next()
    } catch (error) {
      // Token non valido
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
      // Redirect a home se non admin
      return NextResponse.redirect(new URL('/', request.url))
    }
  }

  // API routes - rate limiting (opzionale)
  if (pathname.startsWith('/api/')) {
    // Puoi aggiungere logica di rate limiting qui
    // Per ora, permetti tutto
    return NextResponse.next()
  }

  return NextResponse.next()
}

// Configura quali percorsi il middleware deve verificare
export const config = {
  matcher: [
    /*
     * Escludi:
     * - _next/static (file statici)
     * - _next/image (file di ottimizzazione immagini)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|public).*)',
  ],
}
