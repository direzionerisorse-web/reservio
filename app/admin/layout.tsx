'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import AdminSidebar from '@/components/AdminSidebar'
import { useRestaurantStore } from '@/lib/store'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const user = useRestaurantStore((state) => state.user)
  const [isLoading, setIsLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  useEffect(() => {
    const authToken = document.cookie
      .split('; ')
      .find((row) => row.startsWith('auth-token'))
      ?.split('=')[1]

    if (!authToken || !user) {
      setIsAuthenticated(false)
      setIsLoading(false)
      router.push('/login?redirect=/admin')
    } else {
      setIsAuthenticated(true)
      setIsLoading(false)
    }
  }, [user, router])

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

  if (!isAuthenticated) {
    return null
  }

  return (
    <>
      <style>{`
        @media print {
          /* nascondo sidebar e sfondo */
          .admin-shell-sidebar {
            display: none !important;
          }

          .admin-shell-main {
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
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

      <div className="flex min-h-screen bg-slate-950 text-white">
        {/* Sidebar */}
        <aside className="admin-shell-sidebar w-72 border-r border-slate-800 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
          <AdminSidebar />
        </aside>

        {/* Contenuto principale */}
        <main className="admin-shell-main flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </>
  )
}
