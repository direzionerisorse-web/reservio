'use client'


import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'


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


function getTodayISO() {
  return new Date().toISOString().split('T')[0]
}


export default function AnalyticsStatsMini() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)


  const fetchStats = async () => {
    setLoading(true)
    try {
      const today = getTodayISO()


      const { data, error } = await supabase
        .from('reservations')
        .select('area, pax, guests_adults, guests_children, status, date')
        .eq('date', today)


      if (error) {
        console.error('Errore lettura stats:', error.message)
        setLoading(false)
        return
      }


      const totalReservations = data.length
      const totalGuests = data.reduce((s, r) => s + (r.pax || 0), 0)
      const adults = data.reduce((s, r) => s + (r.guests_adults || 0), 0)
      const children = data.reduce((s, r) => s + (r.guests_children || 0), 0)


      const uniqueAreas = new Set(data.map(r => r.area || '—')).size


      const confirmed = data.filter(r => r.status === 'confirmed').length
      const pending = data.filter(r => r.status === 'pending').length
      const completed = data.filter(r => r.status === 'completed').length


      setStats({
        totalReservations,
        totalGuests,
        adults,
        children,
        uniqueAreas,
        confirmed,
        pending,
        completed,
      })
    } catch (err) {
      console.error('Errore imprevisto stats:', err)
    } finally {
      setLoading(false)
    }
  }


  useEffect(() => {
  fetchStats();


  const channel = supabase
    .channel("realtime-analytics")
    .on("postgres_changes",
      { event: "*", schema: "public", table: "reservations" },
      () => fetchStats()
    )
    .subscribe();


  // cleanup NON ASYNC
  return () => {
    supabase.removeChannel(channel);
  };
}, []);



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