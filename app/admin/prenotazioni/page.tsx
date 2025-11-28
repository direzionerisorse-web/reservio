'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Printer, Eye, Edit2, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import ReservationModal from '@/components/ReservationModal'
import ReservationDetailModal from '@/components/ReservationDetailModal'

type ReservationStatus = 'confirmed' | 'pending' | 'completed' | 'cancelled' | 'waiting_list'

interface Area {
  id: string
  name: string
  max_tables: number
  max_capacity: number
}

interface Reservation {
  id: string
  customer_name: string
  customer_phone: string
  customer_email?: string
  date: string
  time: string
  guests_adults?: number
  guests_children?: number
  guests: number
  area?: string
  status: ReservationStatus
  special_requests?: string
  created_at?: string
}

const statusLabels: Record<ReservationStatus, string> = {
  confirmed: 'Confermata',
  pending: 'In Attesa',
  completed: 'Completata',
  cancelled: 'Annullata',
  waiting_list: 'Lista Attesa',
}

// ✅ COLORI SUPER TECH - Neon intensi
const statusStyles: Record<ReservationStatus, { bg: string; text: string; badge: string }> = {
  confirmed: {
    bg: 'from-emerald-900/40 to-teal-900/40 border-emerald-500/50',
    text: 'text-emerald-300',
    badge: 'bg-gradient-to-r from-emerald-500 to-teal-400 text-black font-bold shadow-lg shadow-emerald-500/50',
  },
  pending: {
    bg: 'from-amber-900/40 to-orange-900/40 border-amber-500/50',
    text: 'text-amber-300',
    badge: 'bg-gradient-to-r from-amber-400 to-orange-500 text-black font-bold shadow-lg shadow-amber-500/50',
  },
  completed: {
    bg: 'from-cyan-900/40 to-blue-900/40 border-cyan-500/50',
    text: 'text-cyan-300',
    badge: 'bg-gradient-to-r from-cyan-400 to-blue-500 text-black font-bold shadow-lg shadow-cyan-500/50',
  },
  cancelled: {
    bg: 'from-rose-900/40 to-red-900/40 border-rose-500/50',
    text: 'text-rose-300',
    badge: 'bg-gradient-to-r from-rose-500 to-red-600 text-white font-bold shadow-lg shadow-rose-500/50',
  },
  waiting_list: {
    bg: 'from-purple-900/40 to-violet-900/40 border-purple-500/50',
    text: 'text-purple-300',
    badge: 'bg-gradient-to-r from-purple-500 to-violet-600 text-white font-bold shadow-lg shadow-purple-500/50',
  },
}

export default function ReservationsPage() {
  const router = useRouter()

  const [areas, setAreas] = useState<Area[]>([])
  const [areaNameMap, setAreaNameMap] = useState<Map<string, string>>(new Map())
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)

  const today = new Date().toISOString().split('T')[0]

  // ✅ REAL-TIME SYNC: AREAS
  useEffect(() => {
    async function fetchAreas() {
      const { data } = await supabase
        .from('restaurant_areas')
        .select('*')
        .order('name')

      setAreas(data || [])

      const m = new Map<string, string>()
      data?.forEach((a: Area) => m.set(a.id, a.name))
      setAreaNameMap(m)
    }

    fetchAreas()
  }, [])

  // ✅ FETCH + REAL-TIME: RESERVATIONS OGGI
  useEffect(() => {
    async function fetchReservations() {
      setLoading(true)
      const { data } = await supabase
        .from('reservations')
        .select('*')
        .eq('date', today)
        .order('time', { ascending: true })

      setReservations(data || [])
      setLoading(false)
    }

    if (areas.length > 0) {
      fetchReservations()
    }

    const channel = supabase
      .channel(`reservations-${today}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reservations', filter: `date=eq.${today}` },
        () => {
          fetchReservations()
        }
      )
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }, [areas, today])

  // ✅ DELETE FUNZIONANTE
  const handleDelete = async (id: string) => {
    if (!window.confirm('Sei sicuro di voler eliminare questa prenotazione?')) return
    const { error } = await supabase.from('reservations').delete().eq('id', id)
    if (!error) {
      setReservations(prev => prev.filter(r => r.id !== id))
      alert('✅ Prenotazione eliminata')
    } else {
      alert('❌ Errore nell\'eliminazione')
    }
  }

  // ✅ CALCOLI DASHBOARD
  const reservationsByArea: Record<string, Reservation[]> = {}
  reservations.forEach(res => {
    if (!res.area) return
    if (!reservationsByArea[res.area]) reservationsByArea[res.area] = []
    reservationsByArea[res.area].push(res)
  })

  const getAreaOccupancy = (areaId: string) => {
    const area = areas.find(a => a.id === areaId)
    const resList = reservationsByArea[areaId] || []
    const guestsUsed = resList.reduce((sum, r) => sum + (r.guests || 0), 0)
    const tablesUsed = resList.length
    return {
      guestsUsed,
      guestsTotal: area?.max_capacity ?? 0,
      tablesUsed,
      tablesTotal: area?.max_tables ?? 0,
      areaName: area?.name ?? '-',
    }
  }

  const getPercent = (val: number, total: number) => (total ? Math.round((val / total) * 100) : 0)
  const getProgressColor = (percent: number) => {
    if (percent < 60) return 'from-emerald-500 to-teal-500'
    if (percent < 85) return 'from-amber-500 to-orange-500'
    return 'from-rose-500 to-red-600'
  }

  // Stats principali
  const totalGuests = reservations.reduce((sum, r) => sum + r.guests, 0)
  const confirmed = reservations.filter(r => r.status === 'confirmed').length
  const pending = reservations.filter(r => r.status === 'pending').length
  const waitingList = reservations.filter(r => r.status === 'waiting_list').length

  // Ordinamento: orario -> area -> nome
  const sortedRes = [...reservations].sort((a, b) => {
    if (a.time !== b.time) return a.time.localeCompare(b.time)
    if (a.area !== b.area) return (a.area ?? '').localeCompare(b.area ?? '')
    return a.customer_name.localeCompare(b.customer_name)
  })

  const handleGoToWaitingList = () => {
    router.push('/admin/prenotazioni?filter=waiting_list')
  }

  if (loading) {
    return <div className="text-white p-8 text-center">Caricamento...</div>
  }

  return (
    <>
      <style>{`
        @media print {
          .no-print,
          aside,
          nav,
          header {
            display: none !important;
          }

          html, body {
            margin: 0;
            padding: 0;
            width: 100%;
            height: 100%;
          }

          main {
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
          }

          #print-root {
            margin: 0 !important;
            padding: 10mm 12mm !important;
            width: 100% !important;
          }
        }

        @page {
          margin: 10mm 12mm;
        }
      `}</style>

      {/* HEADER (solo web, nascosto in print) */}
      <div className="sticky top-0 z-40 p-6 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border-b border-cyan-500/20 backdrop-blur-xl no-print">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-black bg-gradient-to-r from-cyan-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
              📊 OGGI
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              {new Date(today).toLocaleDateString('it-IT', {
                weekday: 'long',
                day: '2-digit',
                month: 'long',
              })}
            </p>
          </div>
          <button
            onClick={() => window.print()}
            className="no-print flex gap-2 items-center px-6 py-3 rounded-lg bg-gradient-to-r from-cyan-600 via-cyan-500 to-cyan-600 hover:from-cyan-700 hover:to-cyan-700 text-white font-bold shadow-lg shadow-cyan-500/40 transition-all transform hover:scale-105"
          >
            <Printer size={20} />
            Stampa
          </button>
        </div>
      </div>

      <div id="print-root">
        <div className="p-6 space-y-6 max-w-7xl mx-auto">
          {/* MINI DASHBOARD - Quadrati interattivi */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 print:grid-cols-4">
            {/* Persone */}
            <button
              type="button"
              className="bg-gradient-to-br from-slate-800 to-slate-900 border border-cyan-500/30 rounded-lg p-4 shadow-lg shadow-cyan-500/20 text-left hover:scale-[1.02] hover:border-cyan-400 transition-transform"
            >
              <p className="text-xs font-semibold text-cyan-400 uppercase tracking-widest">Persone</p>
              <p className="text-3xl font-black text-cyan-300 mt-2">{totalGuests}</p>
              <div className="w-full h-1 bg-slate-700 rounded-full mt-3">
                <div className="h-full w-full bg-gradient-to-r from-cyan-500 to-cyan-400 rounded-full" />
              </div>
            </button>

            {/* Confermate */}
            <button
              type="button"
              className="bg-gradient-to-br from-slate-800 to-slate-900 border border-emerald-500/30 rounded-lg p-4 shadow-lg shadow-emerald-500/20 text-left hover:scale-[1.02] hover:border-emerald-400 transition-transform"
              onClick={() => router.push('/admin/prenotazioni?filter=confirmed')}
            >
              <p className="text-xs font-semibold text-emerald-400 uppercase tracking-widest">✓ Confermate</p>
              <p className="text-3xl font-black text-emerald-300 mt-2">{confirmed}</p>
              <div className="w-full h-1 bg-slate-700 rounded-full mt-3">
                <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full" />
              </div>
            </button>

            {/* In Attesa */}
            <button
              type="button"
              className="bg-gradient-to-br from-slate-800 to-slate-900 border border-amber-500/30 rounded-lg p-4 shadow-lg shadow-amber-500/20 text-left hover:scale-[1.02] hover:border-amber-400 transition-transform"
              onClick={() => router.push('/admin/prenotazioni?filter=pending')}
            >
              <p className="text-xs font-semibold text-amber-400 uppercase tracking-widest">⏳ Attesa</p>
              <p className="text-3xl font-black text-amber-300 mt-2">{pending}</p>
              <div className="w-full h-1 bg-slate-700 rounded-full mt-3">
                <div className="h-full bg-gradient-to-r from-amber-500 to-orange-400 rounded-full" />
              </div>
            </button>

            {/* Lista d'attesa (waiting_list) */}
            <button
              type="button"
              className="bg-gradient-to-br from-slate-800 to-slate-900 border border-purple-500/30 rounded-lg p-4 shadow-lg shadow-purple-500/20 text-left hover:scale-[1.02] hover:border-purple-400 transition-transform"
              onClick={handleGoToWaitingList}
            >
              <p className="text-xs font-semibold text-purple-400 uppercase tracking-widest">📋 Lista d'attesa</p>
              <p className="text-3xl font-black text-purple-300 mt-2">{waitingList}</p>
              <div className="w-full h-1 bg-slate-700 rounded-full mt-3">
                <div className="h-full bg-gradient-to-r from-purple-500 to-violet-500 rounded-full" />
              </div>
            </button>
          </div>

          {/* AREE OCCUPANCY */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3">
            {areas.map(area => {
              const occ = getAreaOccupancy(area.id)
              const paxPercent = getPercent(occ.guestsUsed, occ.guestsTotal)
              const tablePercent = getPercent(occ.tablesUsed, occ.tablesTotal)
              const paxColor = getProgressColor(paxPercent)
              const tableColor = getProgressColor(tablePercent)

              return (
                <div
                  key={area.id}
                  className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/50 rounded-lg p-4"
                >
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-bold text-white text-sm">{occ.areaName}</p>
                    <p className="text-xs font-bold text-slate-400">
                      {occ.tablesUsed}/{occ.tablesTotal} tavoli
                    </p>
                  </div>

                  <div className="mt-1">
                    <p className="text-xs text-slate-400">Coperti</p>
                    <div className="flex items-baseline justify-between">
                      <p className="text-2xl font-black text-cyan-300">
                        {occ.guestsUsed}
                        <span className="text-xs text-slate-400 ml-1">/ {occ.guestsTotal}</span>
                      </p>
                      <p className="text-xs font-bold text-slate-400">{paxPercent}%</p>
                    </div>
                    <div className="w-full h-1.5 bg-slate-700 rounded-full mt-2 overflow-hidden">
                      <div
                        className={`h-full w-[${paxPercent}%] bg-gradient-to-r ${paxColor} rounded-full transition-all`}
                      />
                    </div>
                  </div>

                  <div className="mt-4">
                    <p className="text-xs text-slate-400">Tavoli</p>
                    <div className="flex items-baseline justify-between">
                      <p className="text-lg font-semibold text-slate-200">
                        {occ.tablesUsed}
                        <span className="text-xs text-slate-500 ml-1">/ {occ.tablesTotal}</span>
                      </p>
                      <p className="text-xs font-bold text-slate-400">{tablePercent}%</p>
                    </div>
                    <div className="w-full h-1.5 bg-slate-700 rounded-full mt-2 overflow-hidden">
                      <div
                        className={`h-full w-[${tablePercent}%] bg-gradient-to-r ${tableColor} rounded-full transition-all`}
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* LISTA PRENOTAZIONI OGGI */}
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-white uppercase tracking-widest">
              Prenotazioni oggi (Orario → Area)
            </h2>
            {sortedRes.length === 0 ? (
              <div className="text-center py-12 text-slate-400">
                <p className="text-lg">Nessuna prenotazione per oggi</p>
              </div>
            ) : (
              <div className="space-y-2">
                {sortedRes.map(res => {
                  const style = statusStyles[res.status]
                  return (
                    <div
                      key={res.id}
                      className={`group bg-gradient-to-r ${style.bg} border ${style.bg.includes(
                        'border-'
                      )} rounded-lg p-3 hover:shadow-lg transition-all hover:scale-[1.01]`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <span className={`text-sm font-bold font-mono ${style.text}`}>{res.time}</span>
                          <span className={`px-2 py-0.5 rounded text-xs ${style.badge} whitespace-nowrap`}>
                            {statusLabels[res.status]}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-white font-semibold text-sm truncate">
                              {res.customer_name}
                            </p>
                            <p className="text-slate-400 text-xs truncate">{res.customer_phone}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 text-xs font-semibold">
                          <span className="bg-slate-700/50 px-2 py-1 rounded text-slate-300">
                            {res.guests} 👥
                          </span>
                          <span className="bg-slate-700/50 px-2 py-1 rounded text-slate-300 hidden sm:inline">
                            {areaNameMap.get(res.area || '') || 'N/A'}
                          </span>
                        </div>

                        <div className="flex gap-1 no-print opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => {
                              setSelectedReservation(res)
                              setIsDetailModalOpen(true)
                            }}
                            className="p-1.5 rounded bg-cyan-600/30 hover:bg-cyan-600/60 text-cyan-300 transition"
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedReservation(res)
                              setIsEditModalOpen(true)
                            }}
                            className="p-1.5 rounded bg-blue-600/30 hover:bg-blue-600/60 text-blue-300 transition"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={() => handleDelete(res.id)}
                            className="p-1.5 rounded bg-rose-600/30 hover:bg-rose-600/60 text-rose-300 transition"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>

                      {res.special_requests && (
                        <p className="text-xs text-slate-200 mt-2 pl-12 italic truncate">
                          📝 {res.special_requests}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODALI */}
      {isDetailModalOpen && selectedReservation && (
        <ReservationDetailModal
          reservation={selectedReservation}
          onClose={() => setIsDetailModalOpen(false)}
          isOpen={isDetailModalOpen}
        />
      )}
      {isEditModalOpen && selectedReservation && (
        <ReservationModal
          isOpen={isEditModalOpen}
          reservation={selectedReservation}
          onClose={() => setIsEditModalOpen(false)}
          onSuccess={() => {
            setIsEditModalOpen(false)
            setSelectedReservation(null)
          }}
        />
      )}
    </>
  )
}
