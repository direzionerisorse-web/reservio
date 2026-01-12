'use client'

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { useRestaurantStore } from '@/lib/store'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
)

interface Stats {
  totalReservations: number
  totalGuests: number
  adults: number
  children: number
  uniqueAreas: number
  confirmed: number
  pending: number
  completed: number
}

function isUuidLike(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v)
}

export default function AnalyticsStatsMini() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [areaNameById, setAreaNameById] = useState<Record<string, string>>({})

  const today = useMemo(() => new Date().toISOString().split('T')[0], [])

  const restaurantId = useRestaurantStore((s: any) => {
    return (
      s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null
    )
  })

  useEffect(() => {
    let alive = true
    const loadAreas = async () => {
      if (!restaurantId) return
      const { data, error } = await supabase
        .from('restaurant_areas')
        .select('id,name')
        .eq('restaurant_id', restaurantId)

      if (!alive) return
      if (error) {
        setAreaNameById({})
        return
      }
      const m: Record<string, string> = {}
      for (const a of data || []) m[String((a as any).id)] = String((a as any).name || (a as any).id)
      setAreaNameById(m)
    }
    loadAreas()
    return () => {
      alive = false
    }
  }, [restaurantId])

  const fetchStats = async () => {
    setLoading(true)
    try {
      let q = supabase
        .from('reservations')
        .select('area, area_id, pax, guests_adults, guests_children, status, date, restaurant_id')
        .eq('date', today)

      if (restaurantId) q = q.eq('restaurant_id', restaurantId)

      const { data, error } = await q

      if (error) {
        console.error('Errore lettura stats:', error.message)
        setStats(null)
        return
      }

      const rows = data || []
      const totalReservations = rows.length
      const totalGuests = rows.reduce((s, r: any) => s + (r.pax || 0), 0)
      const adults = rows.reduce((s, r: any) => s + (r.guests_adults || 0), 0)
      const children = rows.reduce((s, r: any) => s + (r.guests_children || 0), 0)

      const areaSet = new Set<string>()
      for (const r of rows as any[]) {
        const aid = r.area_id ? String(r.area_id) : ''
        const atxt = r.area ? String(r.area) : ''
        const label =
          (aid && areaNameById[aid]) ||
          (atxt && !isUuidLike(atxt) ? atxt : '') ||
          (aid ? aid : '') ||
          (atxt ? atxt : '—')
        areaSet.add(label)
      }

      const confirmed = rows.filter((r: any) => r.status === 'confirmed').length
      const pending = rows.filter((r: any) => r.status === 'pending').length
      const completed = rows.filter((r: any) => r.status === 'completed').length

      setStats({
        totalReservations,
        totalGuests,
        adults,
        children,
        uniqueAreas: areaSet.size,
        confirmed,
        pending,
        completed,
      })
    } catch (err) {
      console.error('Errore imprevisto stats:', err)
      setStats(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStats()

    const channel = supabase
      .channel(`realtime-analytics:${restaurantId || 'no-tenant'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, (payload) => {
        const rec: any = payload.new || payload.old
        const okDate = rec?.date === today
        const okTenant = !restaurantId || rec?.restaurant_id === restaurantId
        if (okDate && okTenant) fetchStats()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [today, restaurantId, Object.keys(areaNameById).length])

  if (loading || !stats) {
    return <div className="text-xs text-slate-500 uppercase">Caricamento dati…</div>
  }

  return (
    <div className="space-y-1 text-[13px]">
      <div className="flex justify-between">
        <span className="text-slate-400">Prenotazioni totali</span>
        <span className="font-bold text-teal-300">{stats.totalReservations}</span>
      </div>

      <div className="flex justify-between">
        <span className="text-slate-400">Ospiti totali</span>
        <span className="font-bold text-teal-300">{stats.totalGuests}</span>
      </div>

      <div className="flex justify-between">
        <span className="text-slate-400">Adulti / Bambini</span>
        <span className="font-bold text-teal-300">
          {stats.adults} / {stats.children}
        </span>
      </div>

      <div className="flex justify-between">
        <span className="text-slate-400">Aree coinvolte</span>
        <span className="font-bold text-teal-300">{stats.uniqueAreas}</span>
      </div>

      <div className="flex justify-between">
        <span className="text-slate-400">Confermata</span>
        <span className="font-bold text-amber-300">{stats.confirmed}</span>
      </div>

      <div className="flex justify-between">
        <span className="text-slate-400">In Attesa</span>
        <span className="font-bold text-green-300">{stats.pending}</span>
      </div>

      <div className="flex justify-between">
        <span className="text-slate-400">Completata</span>
        <span className="font-bold text-purple-300">{stats.completed}</span>
      </div>
    </div>
  )
}
