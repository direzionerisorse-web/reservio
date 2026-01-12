'use client'

import type { ReactNode } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import AdminSidebar from '@/components/AdminSidebar'
import { useRestaurantStore } from '@/lib/store'
import { supabase } from '@/lib/supabaseClient'
import { RestaurantProvider } from '@/lib/context/RestaurantContext'

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const m = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'))
  return m ? decodeURIComponent(m[2]) : null
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter()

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

  const [isLoading, setIsLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  // AUTH CHECK (Supabase session) + hydrate store
  useEffect(() => {
    let mounted = true

    const run = async () => {
      try {
        setIsLoading(true)

        const { data } = await supabase.auth.getSession()
        const session = data?.session

        if (!session?.user?.id) {
          if (!mounted) return
          setIsAuthenticated(false)
          setIsLoading(false)

          const next = encodeURIComponent(window.location.pathname + window.location.search)
          router.push(`/login?redirect=${next}`)
          return
        }

        // Ricostruisco lo user nello store se manca
        if (!user) {
          const role = (getCookie('user-role') || 'staff') as any
          const activeRid = getCookie('active-restaurant-id') || getCookie('restaurant_id') || null

          setUser?.({
            id: session.user.id,
            email: session.user.email || '',
            name: (session.user.email || 'user').split('@')[0],
            restaurant_id: activeRid,
            role,
          })
        }

        // Allineo restaurantId nello store (se il setter esiste)
        const activeRid = getCookie('active-restaurant-id') || getCookie('restaurant_id') || null
        if (activeRid && typeof setRestaurantId === 'function') {
          setRestaurantId(activeRid)
        }

        if (!mounted) return
        setIsAuthenticated(true)
        setIsLoading(false)
      } catch (err) {
        console.error('Auth check error:', err)
        if (!mounted) return

        setIsAuthenticated(false)
        setIsLoading(false)

        const next = encodeURIComponent(window.location.pathname + window.location.search)
        router.push(`/login?redirect=${next}`)
      }
    }

    run()
    return () => {
      mounted = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // TENANT GATE: se manca restaurantId -> select-restaurant
  useEffect(() => {
    if (!isAuthenticated) return
    const path = window.location.pathname
    if (path === '/admin/select-restaurant') return

    if (!restaurantId) {
      const next = encodeURIComponent(window.location.pathname + window.location.search)
      router.replace(`/admin/select-restaurant?redirect=${next}`)
    }
  }, [isAuthenticated, restaurantId, router])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
        <div className="text-center space-y-2">
          <p className="text-lg font-semibold">Caricamento...</p>
          <p className="text-sm text-slate-400">Verifica accesso in corso</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) return null

  return (
    <RestaurantProvider>
      <>
        {/* CSS vars + PRINT MODE */}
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

        {/* Shell: blocca lo scroll del body, scrolla SOLO il main */}
        <div className="h-screen w-full overflow-hidden bg-slate-950 text-white">
          <AdminSidebar />

          <main
            id="admin-content"
            className="
              admin-shell-main
              h-screen
              overflow-y-auto
              px-6
              py-10
              transition-[padding-left]
              duration-300
            "
            style={{ paddingLeft: 'var(--admin-sidebar-w)' }}
          >
            {children}
          </main>
        </div>
      </>
    </RestaurantProvider>
  )
}
