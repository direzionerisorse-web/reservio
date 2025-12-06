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


interface RadarMiniProps {
  date?: string // YYYY-MM-DD
}


interface RadarData {
  labels: string[]
  values: number[]
}


function getTodayISO() {
  const d = new Date()
  return d.toISOString().split('T')[0]
}


export default function RadarMini({ date }: RadarMiniProps) {
  const [radarData, setRadarData] = useState<RadarData>({ labels: [], values: [] })
  const [loading, setLoading] = useState(true)


  const selectedDate = date || getTodayISO()


  const fetchRadar = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('reservations')
        .select('area, pax, status, date')
        .eq('date', selectedDate)
        .in('status', ['confirmed', 'pending', 'completed'])


      if (error) {
        console.error('Errore lettura reservations (radar):', error.message)
        setLoading(false)
        return
      }


      // area -> somma pax
      const map: Record<string, number> = {}


      for (const r of data || []) {
        const area = (r as any).area || 'Non specificata'
        const g = Number((r as any).pax || 0)
        map[area] = (map[area] || 0) + g
      }


      const labels = Object.keys(map)
      const valuesRaw = Object.values(map)


      if (!labels.length) {
        setRadarData({ labels: [], values: [] })
        setLoading(false)
        return
      }


      // occupazione relativa in %
      const maxVal = Math.max(...valuesRaw, 1)
      const values = valuesRaw.map(v => Math.round((v / maxVal) * 100))


      setRadarData({ labels, values })
    } catch (err) {
      console.error('Errore imprevisto radar:', err)
    } finally {
      setLoading(false)
    }
  }


  useEffect(() => {
    fetchRadar()


    const channel = supabase
      .channel('radar-reservations')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reservations' },
        payload => {
          const rec: any = payload.new || payload.old
          if (rec?.date === selectedDate) fetchRadar()
        }
      )
      .subscribe()


    return () => {
      supabase.removeChannel(channel)
    }
  }, [selectedDate])


  const options: ApexOptions = {
    chart: { type: 'radar', toolbar: { show: false }, background: 'transparent' },
    stroke: { width: 2 },
    fill: { opacity: 0.3 },
    xaxis: {
      categories: radarData.labels,
      labels: { style: { colors: '#e5e7eb', fontSize: '11px' } }
    },
    yaxis: {
      max: 100,
      labels: { formatter: val => `${val}%`, style: { colors: '#9ca3af', fontSize: '10px' } }
    },
    dataLabels: {
      enabled: true,
      formatter: val => `${val}%`
    }
  }


  if (loading)
    return <div className="flex h-[260px] items-center justify-center text-slate-500 text-xs">Caricamento radar…</div>


  if (!radarData.labels.length)
    return <div className="flex h-[260px] items-center justify-center text-slate-600 text-xs">Nessuna area oggi.</div>


  return (
    <div className="h-[260px] w-full">
      <ApexChart options={options} series={[{ name: 'Carico', data: radarData.values }]} type="radar" height="100%" />
    </div>
  )
}