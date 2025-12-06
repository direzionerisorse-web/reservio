'use client'


import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import type { ApexOptions } from 'apexcharts'
import { createClient } from '@supabase/supabase-js'


const ApexChart = dynamic(() => import('react-apexcharts'), { ssr: false })


const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
)


interface RotationData {
  avgDuration: number // minuti
  activeTables: number
  totalTurns: number
  busiestTable: number | null
  busiestGuests: number
  rotationIndexPct: number
}


function getTodayISO() {
  return new Date().toISOString().split('T')[0]
}


function diffMinutes(a: Date, b: Date) {
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 60000))
}


export default function RotationTables() {
  const [data, setData] = useState<RotationData | null>(null)
  const [loading, setLoading] = useState(true)


  const fetchData = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('reservations')
        .select('table_number, pax, check_in_at, check_out_at, date, status')
        .eq('date', getTodayISO())


      if (error) {
        console.error('RotationTables error:', error.message)
        setLoading(false)
        return
      }


      if (!data || !data.length) {
        setData(null)
        setLoading(false)
        return
      }


      const durations: number[] = []
      const tableGuestsMap: Record<string, number> = {}
      const tablesSet = new Set<string>()
      let turns = 0


      for (const r of data) {
        const table = String((r as any).table_number || '0')
        const guests = Number((r as any).pax || 0)
        const checkIn = (r as any).check_in_at
        const checkOut = (r as any).check_out_at


        if (table !== '0') tablesSet.add(table)


        if (checkIn) {
          const start = new Date(checkIn)
          const end = checkOut ? new Date(checkOut) : new Date()
          durations.push(diffMinutes(start, end))
          turns++
        }


        if (table !== '0') {
          tableGuestsMap[table] = (tableGuestsMap[table] || 0) + guests
        }
      }


      const avgDuration =
        durations.length > 0 ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0


      const activeTables = tablesSet.size
      const totalTurns = turns


      let busiestTable: number | null = null
      let busiestGuests = 0
      for (const [t, g] of Object.entries(tableGuestsMap)) {
        if (g > busiestGuests) {
          busiestGuests = g
          busiestTable = Number(t)
        }
      }


      // indice rotazione: se 4 giri/tavolo è "100%"
      const idealTurnsPerTable = 4
      const rotationIndex =
        activeTables > 0 ? totalTurns / (activeTables * idealTurnsPerTable) : 0
      const rotationIndexPct = Math.min(100, Math.round(rotationIndex * 100))


      setData({
        avgDuration,
        activeTables,
        totalTurns,
        busiestTable,
        busiestGuests,
        rotationIndexPct,
      })
    } catch (e) {
      console.error('RotationTables unexpected:', e)
    } finally {
      setLoading(false)
    }
  }


  useEffect(() => {
    fetchData()


    const ch = supabase
      .channel('rotation-reservations')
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
    return <p className="text-xs text-slate-400 mt-2">Calcolo rotazione tavoli…</p>
  }


  if (!data) {
    return <p className="text-xs text-slate-500 mt-2">Nessun dato di rotazione per oggi.</p>
  }


  const options: ApexOptions = {
    chart: {
      type: 'radialBar',
      sparkline: { enabled: true },
      background: 'transparent',
    },
    plotOptions: {
      radialBar: {
        hollow: { size: '55%' },
        track: { background: '#020617' },
        dataLabels: {
          name: { show: false },
          value: {
            formatter: val => `${val}%`,
            fontSize: '16px',
          },
        },
      },
    },
    labels: ['Rotazione'],
    stroke: { lineCap: 'round' },
    colors: ['#22c55e'],
  }


  return (
    <div className="mt-2 grid grid-cols-[110px_1fr] gap-3 items-center">
      <div className="bg-slate-900/40 rounded-full px-3 py-2 border border-slate-700/60 flex items-center justify-center">
        <ApexChart options={options} series={[data.rotationIndexPct]} type="radialBar" height={90} />
      </div>


      <div className="space-y-1 text-[13px] text-slate-200">
        <div className="flex justify-between">
          <span className="text-slate-400">Tavoli attivi</span>
          <span className="font-semibold text-teal-300">{data.activeTables}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Giri totali</span>
          <span className="font-semibold text-teal-300">{data.totalTurns}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Permanenza media</span>
          <span className="font-semibold text-teal-300">{data.avgDuration} min</span>
        </div>
        {data.busiestTable && (
          <div className="flex justify-between">
            <span className="text-slate-400">Tavolo più attivo</span>
            <span className="font-semibold text-teal-300">
              #{data.busiestTable} &middot; {data.busiestGuests} ospiti
            </span>
          </div>
        )}
      </div>
    </div>
  )
}