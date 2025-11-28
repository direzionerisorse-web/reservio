'use client'

import { useState, useEffect } from 'react'
import { Printer, Eye, Edit2, Trash2, ChevronDown } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import ReservationModal from '@/components/ReservationModal'
import ReservationDetailModal from '@/components/ReservationDetailModal'

type ReservationStatus = 'confirmed' | 'pending' | 'completed' | 'cancelled' | 'waiting_list'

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

interface Area {
  id: string
  name: string
  max_tables: number
  max_capacity: number
}

const statusLabels: Record<ReservationStatus, string> = {
  confirmed: 'Confermata',
  pending: 'In Attesa',
  completed: 'Completata',
  cancelled: 'Annullata',
  waiting_list: 'Lista Attesa',
}

// ✅ COLORI SUPER TECH - Gradients intensi con effetto neon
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

export default function PrenotazioniPage() {
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [areas, setAreas] = useState<Area[]>([])
  const [areaNameMap, setAreaNameMap] = useState<Map<string, string>>(new Map())
  const [loading, setLoading] = useState(true)
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set())

  // Fetch aree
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

  // Fetch prenotazioni
  useEffect(() => {
    async function fetchReservations() {
      setLoading(true)
      const { data } = await supabase
        .from('reservations')
        .select('*')
        .order('date', { ascending: false })
        .order('time', { ascending: true })
      setReservations(data || [])
      setLoading(false)
    }
    fetchReservations()
  }, [])

  // Delete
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

  // Toggle expand
  const toggleDate = (date: string) => {
    const newSet = new Set(expandedDates)
    if (newSet.has(date)) {
      newSet.delete(date)
    } else {
      newSet.add(date)
    }
    setExpandedDates(newSet)
  }

  // Raggruppa per data
  const groupedByDate: Record<string, Reservation[]> = {}
  reservations.forEach(res => {
    if (!groupedByDate[res.date]) groupedByDate[res.date] = []
    groupedByDate[res.date].push(res)
  })

  const sortedDates = Object.keys(groupedByDate).sort((a, b) => (a < b ? 1 : -1))

  if (loading) {
    return <div className="text-white p-8 text-center">Caricamento...</div>
  }

  return (
    <>
      <style>{`
        @media print {
          .no-print { display: none; }
        }
      `}</style>

      {/* Header TECH */}
      <div className="sticky top-0 z-40 p-6 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border-b border-cyan-500/20 backdrop-blur-xl no-print">
        <div className="flex items-center justify-between max-w-full">
          <div>
            <h1 className="text-3xl font-black bg-gradient-to-r from-cyan-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
              📊 PRENOTAZIONI
            </h1>
            <p className="text-slate-400 text-sm mt-1">Tutte le prenotazioni • {reservations.length} totali</p>
          </div>
          <button
            onClick={() => window.print()}
            className="no-print flex gap-2 items-center px-5 py-2.5 rounded-lg bg-gradient-to-r from-cyan-600 via-cyan-500 to-cyan-600 hover:from-cyan-700 hover:to-cyan-700 text-white font-bold shadow-lg shadow-cyan-500/40 hover:shadow-cyan-500/60 transition-all transform hover:scale-105"
          >
            <Printer size={18} />
            Stampa
          </button>
        </div>
      </div>

      {/* Lista Compatta */}
      <div className="p-6 space-y-3 max-w-full">
        {sortedDates.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            <p className="text-lg">Nessuna prenotazione trovata</p>
          </div>
        ) : (
          sortedDates.map(date => {
            const dayReservations = groupedByDate[date]
            const isExpanded = expandedDates.has(date)
            const dateObj = new Date(date)
            const dateLabel = dateObj.toLocaleDateString('it-IT', {
              weekday: 'short',
              day: '2-digit',
              month: 'short',
              year: '2-digit',
            })

            // Conteggi status
            const statusCounts = {
              confirmed: dayReservations.filter(r => r.status === 'confirmed').length,
              pending: dayReservations.filter(r => r.status === 'pending').length,
              completed: dayReservations.filter(r => r.status === 'completed').length,
              cancelled: dayReservations.filter(r => r.status === 'cancelled').length,
              waiting_list: dayReservations.filter(r => r.status === 'waiting_list').length,
            }

            const totalPeople = dayReservations.reduce((sum, r) => sum + r.guests, 0)

            return (
              <div key={date} className="space-y-2">
                {/* HEADER GIORNO - Sempre visibile, clickabile */}
                <button
                  onClick={() => toggleDate(date)}
                  className="w-full group relative overflow-hidden rounded-lg bg-gradient-to-r from-slate-800/60 to-slate-900/60 border border-slate-700/50 hover:border-cyan-500/50 p-4 transition-all hover:shadow-lg hover:shadow-cyan-500/20 text-left"
                >
                  {/* Background glow effect */}
                  <div className="absolute inset-0 bg-gradient-to-r from-cyan-600/0 via-cyan-600/0 to-cyan-600/0 group-hover:from-cyan-600/10 group-hover:via-cyan-600/5 group-hover:to-cyan-600/10 transition-all pointer-events-none" />

                  <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4 flex-1">
                      {/* Data */}
                      <div className="min-w-fit">
                        <p className="text-sm font-bold text-cyan-400 uppercase tracking-widest">{dateLabel}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{dayReservations.length} prenotazion{dayReservations.length !== 1 ? 'i' : 'e'}</p>
                      </div>

                      {/* Stats inline */}
                      <div className="flex gap-2 ml-4 flex-wrap">
                        {statusCounts.confirmed > 0 && (
                          <div className="px-2 py-1 rounded text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            ✓ {statusCounts.confirmed}
                          </div>
                        )}
                        {statusCounts.pending > 0 && (
                          <div className="px-2 py-1 rounded text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            ⏳ {statusCounts.pending}
                          </div>
                        )}
                        {statusCounts.waiting_list > 0 && (
                          <div className="px-2 py-1 rounded text-xs font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                            📋 {statusCounts.waiting_list}
                          </div>
                        )}
                        {statusCounts.completed > 0 && (
                          <div className="px-2 py-1 rounded text-xs font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                            ✔ {statusCounts.completed}
                          </div>
                        )}
                      </div>

                      {/* Total people */}
                      <div className="ml-auto text-right">
                        <p className="text-lg font-bold text-white">{totalPeople}</p>
                        <p className="text-xs text-slate-400">persone</p>
                      </div>
                    </div>

                    {/* Chevron */}
                    <ChevronDown
                      size={20}
                      className={`ml-4 text-cyan-400 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}
                    />
                  </div>
                </button>

                {/* LISTA ESPANDIBILE - Prenotazioni del giorno */}
                {isExpanded && (
                  <div className="space-y-2 pl-2 animate-in fade-in slide-in-from-top-2 duration-300">
                    {dayReservations.map(reservation => {
                      const style = statusStyles[reservation.status]
                      return (
                        <div
                          key={reservation.id}
                          className={`group relative rounded-lg bg-gradient-to-r ${style.bg} border ${style.bg.includes('border-')} p-3 hover:shadow-lg transition-all hover:scale-[1.01] hover:border-opacity-100`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            {/* Info Left */}
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <span className={`text-sm font-bold font-mono ${style.text}`}>{reservation.time}</span>
                              <span className={`px-2 py-0.5 rounded text-xs ${style.badge} whitespace-nowrap`}>
                                {statusLabels[reservation.status]}
                              </span>
                              <div className="flex-1 min-w-0">
                                <p className="text-white font-semibold text-sm truncate">{reservation.customer_name}</p>
                                <p className="text-slate-400 text-xs truncate">{reservation.customer_phone}</p>
                              </div>
                            </div>

                            {/* Stats Center */}
                            <div className="flex items-center gap-4 text-xs font-semibold text-slate-300">
                              <span className="bg-slate-700/50 px-2 py-1 rounded">{reservation.guests} 👥</span>
                              <span className="bg-slate-700/50 px-2 py-1 rounded hidden sm:inline">
                                {areaNameMap.get(reservation.area || '') || 'N/A'}
                              </span>
                            </div>

                            {/* Actions Right */}
                            <div className="flex gap-1 no-print opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={() => {
                                  setSelectedReservation(reservation)
                                  setIsDetailModalOpen(true)
                                }}
                                className="p-1.5 rounded bg-cyan-600/30 hover:bg-cyan-600/60 text-cyan-300 transition"
                                title="Visualizza"
                              >
                                <Eye size={16} />
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedReservation(reservation)
                                  setIsEditModalOpen(true)
                                }}
                                className="p-1.5 rounded bg-blue-600/30 hover:bg-blue-600/60 text-blue-300 transition"
                                title="Modifica"
                              >
                                <Edit2 size={16} />
                              </button>
                              <button
                                onClick={() => handleDelete(reservation.id)}
                                className="p-1.5 rounded bg-rose-600/30 hover:bg-rose-600/60 text-rose-300 transition"
                                title="Elimina"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>

                          {/* Note se presenti */}
                          {reservation.special_requests && (
                            <p className="text-xs text-slate-400 mt-2 pl-20 italic truncate">
                              📝 {reservation.special_requests}
                            </p>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Modali */}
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
          onClose={() => {
            setIsEditModalOpen(false)
            setSelectedReservation(null)
          }}
          onSuccess={() => {
            setIsEditModalOpen(false)
            setSelectedReservation(null)
            supabase
              .from('reservations')
              .select('*')
              .order('date', { ascending: false })
              .order('time', { ascending: true })
              .then(({ data }) => setReservations(data || []))
          }}
        />
      )}
    </>
  )
}