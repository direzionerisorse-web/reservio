'use client'

import type { ReactNode } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Session } from '@supabase/supabase-js'

import AdminSidebar from '@/components/AdminSidebar'
import AuthTokenSync from '@/components/AuthTokenSync'
import { RestaurantProvider } from '@/lib/context/RestaurantContext'
import { useRestaurantStore } from '@/lib/store'
import { supabaseBrowser } from '@/lib/supabase/browser'

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'))
  return m ? decodeURIComponent(m[1]) : null
}

function hasCookie(name: string): boolean {
  if (typeof document === 'undefined') return false
  return new RegExp('(?:^|;\\s*)' + name + '=').test(document.cookie)
}

// supporta sia cookie custom "auth-token" sia quello Supabase "sb-<ref>-auth-token"
function hasAnyAuthCookie(): boolean {
  if (typeof document === 'undefined') return false
  if (hasCookie('auth-token')) return true
  return /(?:^|;\s*)sb-[^=]+-auth-token=/.test(document.cookie)
}

function AdminShellSkeleton() {
  return (
    <div className="h-screen w-full overflow-hidden bg-slate-950 text-white">
      <style>{`
        :root { --admin-sidebar-w: 256px; }
      `}</style>

      <aside
        className="admin-shell-sidebar fixed left-0 top-0 h-screen border-r border-white/10 bg-black/40"
        style={{ width: 'var(--admin-sidebar-w)' }}
      >
        <div className="flex h-full flex-col px-4 py-5">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-white/10 animate-pulse" />
            <div className="space-y-2">
              <div className="h-3 w-28 rounded-lg bg-white/10 animate-pulse" />
              <div className="h-3 w-16 rounded-lg bg-white/5 animate-pulse" />
            </div>
          </div>

          <div className="mt-6 space-y-2">
            <div className="h-8 rounded-xl bg-white/5 animate-pulse" />
            <div className="h-8 rounded-xl bg-white/5 animate-pulse" />
            <div className="h-8 rounded-xl bg-white/5 animate-pulse" />
            <div className="h-8 rounded-xl bg-white/5 animate-pulse" />
          </div>

          <div className="mt-auto space-y-2">
            <div className="h-8 rounded-xl bg-white/5 animate-pulse" />
            <div className="h-8 rounded-xl bg-white/5 animate-pulse" />
          </div>
        </div>
      </aside>

      <main
        className="admin-shell-main h-screen overflow-y-auto px-6 py-10 transition-[padding-left] duration-300"
        style={{ paddingLeft: 'var(--admin-sidebar-w)' }}
      >
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="h-8 w-72 rounded-2xl bg-white/10 animate-pulse" />
          <div className="h-4 w-[28rem] max-w-full rounded-xl bg-white/5 animate-pulse" />
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="h-20 rounded-2xl border border-white/10 bg-white/5 animate-pulse" />
            <div className="h-20 rounded-2xl border border-white/10 bg-white/5 animate-pulse" />
            <div className="h-20 rounded-2xl border border-white/10 bg-white/5 animate-pulse" />
            <div className="h-20 rounded-2xl border border-white/10 bg-white/5 animate-pulse" />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2 h-56 rounded-2xl border border-white/10 bg-white/5 animate-pulse" />
            <div className="h-56 rounded-2xl border border-white/10 bg-white/5 animate-pulse" />
          </div>
          <div className="text-xs text-white/50">Allineamento sessione…</div>
        </div>
      </main>
    </div>
  )
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter()
  const supabase = useMemo(() => supabaseBrowser(), [])

  const user = useRestaurantStore((s: any) => s.user)
  const setUser = useRestaurantStore((s: any) => s.setUser)
  const setRestaurantId = useRestaurantStore((s: any) => (s as any).setRestaurantId)

  const restaurantIdFromStore = useRestaurantStore((s: any) => {
    return (
      s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null
    ) as string | null
  })

  const restaurantId = useMemo(() => {
    return (
      restaurantIdFromStore ||
      getCookie('active-restaurant-id') ||
      getCookie('restaurant_id') ||
      null
    )
  }, [restaurantIdFromStore])

  const [ready, setReady] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  // AUTH CHECK (ma niente redirect “aggressivo” se hai già cookie auth)
  useEffect(() => {
    let mounted = true

    const run = async () => {
      try {
        const hasCookieAuth = hasAnyAuthCookie()

        const sb = supabase
        const { data } = sb ? await sb.auth.getSession() : ({ data: null } as any)
        const session: Session | null = data?.session ?? null

        const authed = !!session?.user?.id || hasCookieAuth

        if (!mounted) return
        setIsAuthenticated(authed)

        if (session?.user?.id && !user) {
          const role = (getCookie('user-role') || 'staff') as any
          const activeRid =
            getCookie('active-restaurant-id') || getCookie('restaurant_id') || null

          setUser?.({
            id: session.user.id,
            email: session.user.email || '',
            name: (session.user.email || 'user').split('@')[0],
            restaurant_id: activeRid,
            role,
          })
        }

        const activeRid = getCookie('active-restaurant-id') || getCookie('restaurant_id') || null
        if (activeRid && typeof setRestaurantId === 'function') setRestaurantId(activeRid)

        if (!authed) {
          const next = encodeURIComponent(window.location.pathname + window.location.search)
          router.replace(`/login?redirect=${next}`)
        }

        setReady(true)
      } catch (e) {
        console.error('AdminLayout auth check error:', e)
        if (!mounted) return

        const hasCookieAuth = hasAnyAuthCookie()
        setIsAuthenticated(hasCookieAuth)

        if (!hasCookieAuth) {
          const next = encodeURIComponent(window.location.pathname + window.location.search)
          router.replace(`/login?redirect=${next}`)
        }

        setReady(true)
      }
    }

    run()
    return () => {
      mounted = false
    }
  }, [router, supabase, user, setUser, setRestaurantId])

  // TENANT GATE: vai a select-restaurant solo quando sono “authed” e manca restaurantId
  useEffect(() => {
    if (!ready) return
    if (!isAuthenticated) return

    const path = window.location.pathname
    if (path === '/admin/select-restaurant') return

    if (!restaurantId) {
      const next = encodeURIComponent(window.location.pathname + window.location.search)
      router.replace(`/admin/select-restaurant?redirect=${next}`)
    }
  }, [ready, isAuthenticated, restaurantId, router])

  if (!ready) {
    return <AdminShellSkeleton />
  }

  if (!isAuthenticated) return null

  return (
    <RestaurantProvider>
      <>
        <AuthTokenSync />

        <style>{`
          :root { --admin-sidebar-w: 256px; }

          @media print {
            .admin-shell-sidebar { display: none !important; }
            .admin-shell-main {
              padding-left: 0 !important;
              margin: 0 !important;
              padding: 0 !important;
              width: 100% !important;
              max-width: 100% !important;
              overflow: visible !important;
            }
            body, html {
              margin: 0;
              padding: 0;
              width: 100%;
              height: 100%;
              background: #ffffff !important;
            }
          }
        `}</style>

        <div className="h-screen w-full overflow-hidden bg-slate-950 text-white">
          <div className="admin-shell-sidebar">
            <AdminSidebar />
          </div>

          <main
            id="admin-content"
            className="admin-shell-main h-screen overflow-y-auto px-6 py-10 transition-[padding-left] duration-300"
            style={{ paddingLeft: 'var(--admin-sidebar-w)' }}
          >
            {children}
          </main>
        </div>
      </>
    </RestaurantProvider>
  )
}
