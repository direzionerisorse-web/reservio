'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useRestaurantStore } from '@/lib/store'

function getRestaurantIdFromStore(store: any): string | null {
  const cands = [
    store?.restaurantId,
    store?.restaurant_id,
    store?.selectedRestaurantId,
    store?.selectedRestaurant?.id,
    store?.currentRestaurantId,
    store?.restaurant?.id,
  ]
  const found = cands.find((v) => typeof v === 'string' && v.trim())
  return found ? String(found).trim() : null
}

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const m = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'))
  return m ? decodeURIComponent(m[2]) : null
}

export default function AdminRestaurantGate() {
  const pathname = usePathname()
  const router = useRouter()
  const store = useRestaurantStore()

  const restaurantId = useMemo(() => {
    return getRestaurantIdFromStore(store) || getCookie('restaurant_id')
  }, [store])

  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return

    // Non bloccare la pagina di selezione
    if (pathname === '/admin/select-restaurant') return

    if (!restaurantId) {
      const next = encodeURIComponent(window.location.pathname + window.location.search)
      router.replace(`/admin/select-restaurant?next=${next}`)
    }
  }, [mounted, pathname, restaurantId, router])

  return null
}
