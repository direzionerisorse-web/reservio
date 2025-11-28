'use client'

import { useState, useEffect } from 'react'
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
  const [areas, setAreas] = useState<Area[]>([])
  const [areaNameMap, setAreaNameMap] = useState<Map<string, string>>(new Map())
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)

  const today = new Date().toISOString().split('T')[0]

  // ✅ REAL-TIME SYNC
  useEffect(() => {
    async function fetchAreas() {
      const { data } = await supabase.from('restaurant_areas').select('*').order('name')
      setAreas(data || [])
      const m = new Map()
      data?.forEach((a: Area) => m.set(a.id, a.name))
      setAreaNameMap(m)
    }
    fetchAreas()
  }, [])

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

    // Fetch iniziale
    if (areas.length > 0) fetchReservations()

    // ✅ REAL-TIME LISTENER
    const subscription = supabase
      .channel(`reservations-${today}`)
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'reservations', filter: `date=eq.${today}` },
        (payload) => {
          fetchReservations()
        })
      .subscribe()

    return () => {
      subscription.unsubscribe()
    }
  }, [areas, today])

  // ✅ DELETE FUNZIONANTE
  const handleDelete = async (id: string) => {
    if (!window.confirm('Sei sicuro di voler eliminare questa prenotazione?')) return
    const { error } = await supabase.from('reservations').delete().eq('id', id)
    if (!error) {
      setReservations(reservations.filter(r => r.id !== id))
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
    return {
      guestsUsed,
      guestsTotal: area?.max_capacity ?? 0,
      areaName: area?.name ?? '-',
    }
  }

  const getPercent = (val: number, total: number) => (total ? Math.round((val / total) * 100) : 0)
  const getProgressColor = (percent: number) => {
    if (percent < 60) return 'from-emerald-500 to-teal-500'
    if (percent < 85) return 'from-amber-500 to-orange-500'
    return 'from-rose-500 to-red-600'
  }

  // Stats
  const totalGuests = reservations.reduce((sum, r) => sum + r.guests, 0)
  const confirmed = reservations.filter(r => r.status === 'confirmed').length
  const pending = reservations.filter(r => r.status === 'pending').length
  const waitingList = reservations.filter(r => r.status === 'waiting_list').length
  const sortedRes = [...reservations].sort((a, b) => {
    if (a.area !== b.area) return (a.area ?? '').localeCompare(b.area ?? '')
    return a.time.localeCompare(b.time)
  })

  if (loading) {
    return <div className="text-white p-8 text-center">Caricamento...</div>
  }

  return (
    <>
      <style>{`
        @media print {
          .no-print { display: none; }
        }
        @page { margin: 10mm; }
      `}</style>

      {/* HEADER */}
      <div className="sticky top-0 z-40 p-6 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border-b border-cyan-500/20 backdrop-blur-xl no-print">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-black bg-gradient-to-r from-cyan-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
              📊 OGGI
            </h1>
            <p className="text-slate-400 text-sm mt-1">{new Date(today).toLocaleDateString('it-IT', { weekday: 'long', day: '2-digit', month: 'long' })}</p>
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

      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        {/* MINI DASHBOARD - Quadrati piccoli */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 print:grid-cols-4">
          {/* Totale Persone */}
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-cyan-500/30 rounded-lg p-4 shadow-lg shadow-cyan-500/20">
            <p className="text-xs font-semibold text-cyan-400 uppercase tracking-widest">Persone</p>
            <p className="text-3xl font-black text-cyan-300 mt-2">{totalGuests}</p>
            <div className="w-full h-1 bg-slate-700 rounded-full mt-3">
              <div className="h-full w-full bg-gradient-to-r from-cyan-500 to-cyan-400 rounded-full"></div>
            </div>
          </div>

          {/* Confermate */}
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-emerald-500/30 rounded-lg p-4 shadow-lg shadow-emerald-500/20">
            <p className="text-xs font-semibold text-emerald-400 uppercase tracking-widest">✓ Confermate</p>
            <p className="text-3xl font-black text-emerald-300 mt-2">{confirmed}</p>
            <div className="w-full h-1 bg-slate-700 rounded-full mt-3">
              <div className={`h-full w-${Math.min(confirmed * 25, 100)}% bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full`}></div>
            </div>
          </div>

          {/* In Attesa */}
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-amber-500/30 rounded-lg p-4 shadow-lg shadow-amber-500/20">
            <p className="text-xs font-semibold text-amber-400 uppercase tracking-widest">⏳ Attesa</p>
            <p className="text-3xl font-black text-amber-300 mt-2">{pending}</p>
            <div className="w-full h-1 bg-slate-700 rounded-full mt-3">
              <div className={`h-full w-${Math.min(pending * 25, 100)}% bg-gradient-to-r from-amber-500 to-orange-400 rounded-full`}></div>
            </div>
          </div>

          {/* Lista Attesa */}
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-purple-500/30 rounded-lg p-4 shadow-lg shadow-purple-500/20">
            <p className="text-xs font-semibold text-purple-400 uppercase tracking-widest">📋 Lista</p>
            <p className="text-3xl font-black text-purple-300 mt-2">{waitingList}</p>
            <div className="w-full h-1 bg-slate-700 rounded-full mt-3">
              <div className={`h-full w-${Math.min(waitingList * 25, 100)}% bg-gradient-to-r from-purple-500 to-violet-500 rounded-full`}></div>
            </div>
          </div>
        </div>

        {/* AREE OCCUPANCY */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 print:grid-cols-3">
          {areas.map(area => {
            const occ = getAreaOccupancy(area.id)
            const pct = getPercent(occ.guestsUsed, occ.guestsTotal)
            const color = getProgressColor(pct)
            return (
              <div key={area.id} className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/50 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-bold text-white text-sm">{occ.areaName}</p>
                  <p className="text-xs font-bold text-slate-400">{pct}%</p>
                </div>
                <p className="text-2xl font-black text-cyan-300">{occ.guestsUsed}</p>
                <p className="text-xs text-slate-400">/ {occ.guestsTotal} posti</p>
                <div className="w-full h-1.5 bg-slate-700 rounded-full mt-3 overflow-hidden">
                  <div className={`h-full w-[${pct}%] bg-gradient-to-r ${color} rounded-full transition-all`}></div>
                </div>
              </div>
            )
          })}
        </div>

        {/* LISTA PRENOTAZIONI OGGI */}
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-white uppercase tracking-widest">Prenotazioni (Orario + Area)</h2>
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
                    className={`group bg-gradient-to-r ${style.bg} border ${style.bg.includes('border-')} rounded-lg p-3 hover:shadow-lg transition-all hover:scale-[1.01]`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <span className={`text-sm font-bold font-mono ${style.text}`}>{res.time}</span>
                        <span className={`px-2 py-0.5 rounded text-xs ${style.badge} whitespace-nowrap`}>
                          {statusLabels[res.status]}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-white font-semibold text-sm truncate">{res.customer_name}</p>
                          <p className="text-slate-400 text-xs truncate">{res.customer_phone}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 text-xs font-semibold">
                        <span className="bg-slate-700/50 px-2 py-1 rounded text-slate-300">{res.guests} 👥</span>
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
                      <p className="text-xs text-slate-400 mt-2 pl-12 italic truncate">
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