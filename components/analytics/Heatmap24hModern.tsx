'use client'


import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import type { ApexOptions } from 'apexcharts'
import { createClient } from '@supabase/supabase-js'


const ApexChart = dynamic(() => import('react-apexcharts'), { ssr: false })


const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
)


interface Heatmap24hModernProps {
  date?: string
}


interface HeatmapPoint {
  x: string
  y: number
}


interface HeatmapSeries {
  name: string
  data: HeatmapPoint[]
}


const HOURS = Array.from({ length: 24 }).map((_, i) => `${String(i).padStart(2, '0')}:00`)


function getTodayISO() {
  return new Date().toISOString().split('T')[0]
}


export default function Heatmap24hModern({ date }: Heatmap24hModernProps) {
  const [series, setSeries] = useState<HeatmapSeries[]>([])
  const [loading, setLoading] = useState(true)


  const selectedDate = date || getTodayISO()


  const fetchData = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('reservations')
        .select('area, pax, time, status, date')
        .eq('date', selectedDate)
        .in('status', ['confirmed', 'pending', 'completed'])


      if (error) {
        console.error('Errore lettura reservations (heatmap):', error.message)
        setLoading(false)
        return
      }


      const map: Record<string, Record<number, number>> = {}


      for (const r of data || []) {
        const area = (r as any).area || 'Non specificata'
        const guests = Number((r as any).pax || 0)
        const time = String((r as any).time || '00:00')


        const hour = parseInt(time.split(':')[0], 10) || 0


        if (!map[area]) map[area] = {}
        map[area][hour] = (map[area][hour] || 0) + guests
      }


      const finalSeries = Object.keys(map).map(area => ({
        name: area,
        data: HOURS.map((h, idx) => ({
          x: h,
          y: map[area][idx] || 0
        }))
      }))


      setSeries(finalSeries)
    } catch (e) {
      console.error('Errore imprevisto heatmap:', e)
    } finally {
      setLoading(false)
    }
  }


  useEffect(() => {
    fetchData()


    const ch = supabase
      .channel('heatmap-reservations')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reservations' },
        payload => {
          const rec: any = payload.new || payload.old
          if (rec?.date === selectedDate) fetchData()
        }
      )
      .subscribe()


   return () => {
  supabase.removeChannel(ch)
}


  }, [selectedDate])


  const options: ApexOptions = {
    chart: { type: 'heatmap', toolbar: { show: false }, background: 'transparent' },
    dataLabels: { enabled: false },
    plotOptions: {
      heatmap: {
        shadeIntensity: 0.7,
        radius: 5,
        colorScale: {
          ranges: [
            { from: 0, to: 0, color: '#020617' },
            { from: 1, to: 10, color: '#22c55e' },
            { from: 11, to: 25, color: '#eab308' },
            { from: 26, to: 9999, color: '#ef4444' }
          ]
        }
      }
    },
    xaxis: { categories: HOURS },
    yaxis: { labels: { style: { colors: '#e5e7eb' } } },
    tooltip: { theme: 'dark', y: { formatter: val => `${val} ospiti` } }
  }


  if (loading)
    return <div className="h-[260px] flex items-center justify-center text-xs text-slate-500">Caricamento heatmap…</div>


  if (!series.length)
    return <div className="h-[260px] flex items-center justify-center text-xs text-slate-600">Nessun dato oggi.</div>


  return <ApexChart options={options} series={series} type="heatmap" height={260} />
}