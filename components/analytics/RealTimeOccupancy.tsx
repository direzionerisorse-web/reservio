'use client'


import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'


const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
)


interface AreaData {
  area: string
  total: number
}


function getTodayISO() {
  return new Date().toISOString().split('T')[0]
}


export default function RealTimeOccupancy() {
  const [areas, setAreas] = useState<AreaData[]>([])
  const [loading, setLoading] = useState(true)


  const fetchData = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('reservations')
        .select('area, pax, status, date')
        .eq('date', getTodayISO())
        .in('status', ['confirmed', 'pending', 'completed'])


      if (error) {
        console.error('Errore lettura occupancy:', error.message)
        setLoading(false)
        return
      }


      const map: Record<string, number> = {}


      for (const r of data || []) {
        const area = (r as any).area || '—'
        const g = Number((r as any).pax || 0)
        map[area] = (map[area] || 0) + g
      }


      const arr = Object.keys(map).map(a => ({ area: a, total: map[a] }))
      setAreas(arr)
    } catch (err) {
      console.error('Errore imprevisto occupancy:', err)
    } finally {
      setLoading(false)
    }
  }


  useEffect(() => {
    fetchData()


    const ch = supabase
      .channel('occupancy-reservations')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reservations' },
        payload => {
          const rec: any = payload.new || payload.old
          if (rec?.date === getTodayISO()) fetchData()
        }
      )
      .subscribe()


    return () => {
  supabase.removeChannel(ch)
}


  }, [])


  if (loading) {
    return <div className="text-xs text-slate-500 uppercase">Caricamento live…</div>
  }


  return (
    <div className="space-y-2">
      {areas.map(a => (
        <div key={a.area} className="flex justify-between text-sm">
          <span className="text-slate-400">{a.area}</span>
          <span className="font-bold text-teal-300">{a.total} ospiti</span>
        </div>
      ))}


      {!areas.length && (
        <div className="text-center text-xs text-slate-500">Nessuna presenza live</div>
      )}
    </div>
  )
}