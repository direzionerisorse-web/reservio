'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  Calendar as CalendarIcon,
  List,
  Table,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  subMonths,
  addMonths,
  format,
  isSameMonth,
} from 'date-fns'
import { it } from 'date-fns/locale'
import { RealtimePostgresChangesPayload } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import ReservationModal from '@/components/ReservationModal'

// stesso tipo usato in ReservationModal.tsx
type ReservationStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled'

interface Reservation {
  id: string
  name: string
  email?: string
  phone: string
  date: string
  time: string
  guests_adults?: number
  guests_children?: number
  pax: number
  area?: string
  status: ReservationStatus
  special_requests?: string
}

interface TabDef {
  key: 'month' | 'week' | 'list'
  label: string
  icon: React.ComponentType<{ className?: string }>
}

interface MonthViewProps {
  current: Date
  setCurrent: React.Dispatch<React.SetStateAction<Date>>
  reservationsByDay: Record<string, Reservation[]>
  onSelectDate: (dateIso: string) => void
  loading: boolean
  selectedDate: string | null
}

interface WeekViewProps {
  current: Date
  setCurrent: React.Dispatch<React.SetStateAction<Date>>
  reservations: Reservation[]
  router: ReturnType<typeof useRouter>
}

interface ListViewProps {
  reservations: Reservation[]
  router: ReturnType<typeof useRouter>
}

const TABS: TabDef[] = [
  { key: 'month', label: 'Mese', icon: CalendarIcon },
  { key: 'week', label: 'Settimana', icon: Table },
  { key: 'list', label: 'Lista', icon: List },
]

const slotTimes = Array.from({ length: 24 * 4 }, (_, i) => {
  const h = Math.floor(i / 4)
  const m = (i % 4) * 15
  return `${h.toString().padStart(2, '0')}:${m === 0 ? '00' : m}`
})

const statusColor: Record<ReservationStatus, string> = {
  confirmed: 'bg-green-600 text-white',
  pending: 'bg-yellow-400 text-black',
  completed: 'bg-blue-500 text-white',
  cancelled: 'bg-red-500 text-white',
}

function formatItalian(dt: Date): string {
  return format(dt, 'd MMMM yyyy', { locale: it })
}

export default function CalendarPage() {
  const router = useRouter()
  const [tab, setTab] = useState<'month' | 'week' | 'list'>('month')
  const [current, setCurrent] = useState<Date>(new Date())
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [dayReservations, setDayReservations] = useState<Reservation[]>([])

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingReservation, setEditingReservation] = useState<Reservation | null>(null)

  // FETCH MESE - CON DEBUG E RETRY
  useEffect(() => {
    async function fetchReservations() {
      setLoading(true)
      setError(null)
      try {
        const dateFrom = format(startOfMonth(current), 'yyyy-MM-dd')
        const dateTo = format(endOfMonth(current), 'yyyy-MM-dd')
        
        console.log('📡 Fetching reservations:', { dateFrom, dateTo })

        const { data, error: supabaseError } = await supabase
          .from('reservations')
          .select('*')
          .gte('date', dateFrom)
          .lte('date', dateTo)
          .order('date', { ascending: true })

        if (supabaseError) {
          console.error('❌ Supabase Error Details:', {
            code: supabaseError.code,
            message: supabaseError.message,
            details: supabaseError.details,
            hint: supabaseError.hint,
          })
          setError(`Errore caricamento: ${supabaseError.message}`)
          throw supabaseError
        }

        console.log('✅ Prenotazioni caricate:', data?.length ?? 0)
        setReservations((data as Reservation[]) || [])
        setError(null)
      } catch (err: any) {
        console.error('❌ Errore fetch prenotazioni:', err)
        setError(err?.message || 'Errore sconosciuto')
        setReservations([])
      } finally {
        setLoading(false)
      }
    }

    fetchReservations()
  }, [current])

  // MAPPA giorno -> prenotazioni
  const reservationsByDay = useMemo(() => {
    const map: Record<string, Reservation[]> = {}
    for (const res of reservations) {
      if (!map[res.date]) map[res.date] = []
      map[res.date].push(res)
    }
    return map
  }, [reservations])

  // CLICK SU GIORNO - CON DEBUG
  const handleSelectDate = async (dateIso: string) => {
    setSelectedDate(dateIso)
    try {
      console.log('📅 Loading reservations for:', dateIso)
      const { data, error: supabaseError } = await supabase
        .from('reservations')
        .select('*')
        .eq('date', dateIso)
        .order('time', { ascending: true })

      if (supabaseError) {
        console.error('❌ Error loading day reservations:', supabaseError)
        setDayReservations([])
        return
      }

      console.log('✅ Day reservations loaded:', data?.length ?? 0)
      setDayReservations((data as Reservation[]) || [])
    } catch (err) {
      console.error('❌ Errore caricamento prenotazioni del giorno:', err)
      setDayReservations([])
    }
  }

  const openNewReservation = () => {
    setEditingReservation(null)
    setIsModalOpen(true)
  }

  const openEditReservation = (res: Reservation) => {
    setEditingReservation(res)
    setIsModalOpen(true)
  }

  const handleDeleteReservation = async (id: string) => {
    if (!window.confirm('Vuoi davvero eliminare questa prenotazione?')) return
    const { error: supabaseError } = await supabase.from('reservations').delete().eq('id', id)
    if (supabaseError) {
      console.error('❌ Errore eliminazione prenotazione:', supabaseError)
      alert('Errore durante l\'eliminazione')
      return
    }
    setReservations(prev => prev.filter(r => r.id !== id))
    setDayReservations(prev => prev.filter(r => r.id !== id))
  }

  const handleModalSuccess = async () => {
    setIsModalOpen(false)
    setEditingReservation(null)

    try {
      const dateFrom = format(startOfMonth(current), 'yyyy-MM-dd')
      const dateTo = format(endOfMonth(current), 'yyyy-MM-dd')
      const { data } = await supabase
        .from('reservations')
        .select('*')
        .gte('date', dateFrom)
        .lte('date', dateTo)

      setReservations((data as Reservation[]) || [])
    } catch (err) {
      console.error('❌ Errore refresh dopo salvataggio:', err)
    }

    if (selectedDate) {
      handleSelectDate(selectedDate)
    }
  }

  // REALTIME
  useEffect(() => {
    const channel = supabase
      .channel('calendar-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'reservations',
        },
        (payload: RealtimePostgresChangesPayload<Reservation>) => {
          const newRow = payload.new as Reservation
          const oldRow = payload.old as Reservation

          setReservations(prev => {
            let next = [...prev]

            if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
              const idx = next.findIndex(r => r.id === newRow.id)
              if (idx >= 0) next[idx] = { ...next[idx], ...newRow }
              else next.push(newRow)
            }

            if (payload.eventType === 'DELETE') {
              next = next.filter(r => r.id !== oldRow.id)
            }

            return next
          })

          setDayReservations(prev => {
            if (!selectedDate) return prev

            const dateOfRow =
              payload.eventType === 'DELETE' ? oldRow?.date : newRow?.date
            if (dateOfRow !== selectedDate) return prev

            let next = [...prev]

            if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
              const idx = next.findIndex(r => r.id === newRow.id)
              if (idx >= 0) next[idx] = { ...next[idx], ...newRow }
              else next.push(newRow)
            }

            if (payload.eventType === 'DELETE') {
              next = next.filter(r => r.id !== oldRow.id)
            }

            next.sort((a, b) => a.time.localeCompare(b.time))
            return next
          })
        }
      )
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }, [selectedDate])

  return (
    <div className="max-w-7xl mx-auto p-6 pb-12 space-y-6">
      <div className="flex items-center gap-4 mb-4">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-primary-400 via-secondary-400 to-primary-400 bg-clip-text text-transparent">
          Calendario Prenotazioni
        </h1>
        <div className="ml-auto flex gap-2">
          {TABS.map(tabdef => (
            <button
              key={tabdef.key}
              onClick={() => setTab(tabdef.key)}
              className={`px-3 py-2 rounded-lg flex items-center gap-2 font-semibold transition border ${
                tab === tabdef.key
                  ? 'bg-primary-600 text-white border-primary-400'
                  : 'bg-white/10 text-primary-400 border-primary-700 hover:bg-primary-700/20'
              }`}
            >
              <tabdef.icon className="w-5 h-5" />
              <span className="hidden md:inline">{tabdef.label}</span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="bg-red-500/20 border border-red-500 rounded-lg p-3 text-red-200 text-sm">
          <strong>Errore:</strong> {error}
          <button
            onClick={() => window.location.reload()}
            className="ml-3 underline hover:text-red-100"
          >
            Ricarica pagina
          </button>
        </div>
      )}

      {tab === 'month' && (
        <div className="grid grid-cols-1 lg:grid-cols-[2fr,1fr] gap-4">
          <div className="shadow-md bg-white/5 p-4 rounded-2xl min-h-[500px]">
            <MonthView
              current={current}
              setCurrent={setCurrent}
              reservationsByDay={reservationsByDay}
              onSelectDate={handleSelectDate}
              loading={loading}
              selectedDate={selectedDate}
            />
          </div>

          <div className="shadow-md bg-white/5 p-4 rounded-2xl min-h-[300px] flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-white">
                {selectedDate
                  ? `Prenotazioni ${formatItalian(new Date(selectedDate))}`
                  : 'Seleziona un giorno'}
              </h2>
              <button
                type="button"
                onClick={openNewReservation}
                disabled={!selectedDate}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition ${
                  selectedDate
                    ? 'bg-primary-600 text-white hover:bg-primary-700'
                    : 'bg-white/10 text-slate-400 cursor-not-allowed'
                }`}
              >
                + Nuova prenotazione
              </button>
            </div>

            {!selectedDate ? (
              <p className="text-sm text-neutral-400">
                Clicca su un giorno nel calendario per vedere o creare le prenotazioni.
              </p>
            ) : dayReservations.length === 0 ? (
              <p className="text-sm text-neutral-400">
                Nessuna prenotazione per questo giorno. Usa il pulsante "Nuova prenotazione".
              </p>
            ) : (
              <div className="space-y-2 overflow-y-auto max-h-[420px]">
                {dayReservations.map(res => (
                  <div
                    key={res.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="text-white font-semibold truncate">
                        {res.time} · {res.name}
                      </p>
                      <p className="text-xs text-neutral-400 truncate">
                        {res.pax} pax
                        {res.area ? ` · ${res.area}` : ''}
                        {res.phone ? ` · ${res.phone}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusColor[res.status]}`}
                      >
                        {res.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditReservation(res)}
                        className="px-2 py-0.5 rounded bg-white/10 text-xs text-primary-300 hover:bg-primary-600/40"
                      >
                        Modifica
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteReservation(res.id)}
                        className="px-2 py-0.5 rounded bg-white/10 text-xs text-rose-300 hover:bg-rose-600/40"
                      >
                        X
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'week' && (
        <div className="shadow-md bg-white/5 p-4 rounded-2xl min-h-[500px]">
          <WeekView
            current={current}
            setCurrent={setCurrent}
            reservations={reservations}
            router={router}
          />
        </div>
      )}

      {tab === 'list' && (
        <div className="shadow-md bg-white/5 p-4 rounded-2xl min-h-[500px]">
          <ListView reservations={reservations} router={router} />
        </div>
      )}

      {isModalOpen && selectedDate && (
        <ReservationModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false)
            setEditingReservation(null)
          }}
          onSuccess={handleModalSuccess}
          reservation={
            editingReservation
              ? editingReservation
              : {
                  id: '',
                  name: '',
                  email: '',
                  phone: '',
                  date: selectedDate,
                  time: '',
                  guests_adults: 1,
                  guests_children: 0,
                  pax: 1,
                  area: '',
                  status: 'pending',
                  special_requests: '',
                }
          }
        />
      )}
    </div>
  )
}

/* ---------------------- Month View ---------------------- */

function MonthView({
  current,
  setCurrent,
  reservationsByDay,
  onSelectDate,
  loading,
  selectedDate,
}: MonthViewProps) {
  const monthStart = startOfMonth(current)
  const monthEnd = endOfMonth(current)
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 })
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 })

  const days: Date[] = []
  for (let d = new Date(startDate); d <= endDate; d = addDays(d, 1)) {
    days.push(new Date(d))
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <button
          onClick={() => setCurrent(subMonths(current, 1))}
          className="p-2 rounded-lg hover:bg-primary-700/10"
        >
          <ChevronLeft />
        </button>
        <span className="font-bold text-xl">
          {format(monthStart, 'MMMM yyyy', { locale: it })}
        </span>
        <button
          onClick={() => setCurrent(addMonths(current, 1))}
          className="p-2 rounded-lg hover:bg-primary-700/10"
        >
          <ChevronRight />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-2 text-center font-semibold mb-1 text-slate-500">
        {['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map(k => (
          <div key={k}>{k}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-2">
        {days.map(day => {
          const isCurrentMonth = isSameMonth(day, monthStart)
          const dateStr = format(day, 'yyyy-MM-dd')
          const resToday = reservationsByDay[dateStr] || []
          const hasRes = resToday.length > 0
          const isSelected = selectedDate === dateStr

          return (
            <button
              key={dateStr}
              onClick={() => onSelectDate(dateStr)}
              className={`rounded-lg h-24 flex flex-col p-1 transition border-2 ${
                isCurrentMonth
                  ? 'bg-white/5 border-white/10'
                  : 'bg-white/0 border-white/0 opacity-60'
              } ${
                hasRes ? 'ring-2 ring-primary-400/40' : ''
              } ${isSelected ? 'border-primary-500 ring-primary-500/60' : ''} hover:border-primary-600`}
              disabled={loading}
              title={
                hasRes
                  ? `Prenotazioni: ${resToday.length}`
                  : 'Nessuna prenotazione'
              }
            >
              <span className="text-xs font-bold text-primary-400">
                {format(day, 'd')}
              </span>
              <div className="mt-1 flex-1 grid gap-1">
                {resToday.slice(0, 2).map(res => (
                  <span
                    key={res.id}
                    className={`truncate px-2 py-1 rounded-full text-xs font-semibold ${statusColor[res.status]}`}
                  >
                    {res.name} ({res.pax})
                  </span>
                ))}
                {resToday.length > 2 && (
                  <span className="text-xs text-primary-400">
                    +{resToday.length - 2} altro...
                  </span>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ---------------------- Week View ---------------------- */

function WeekView({
  current,
  setCurrent,
  reservations,
  router,
}: WeekViewProps) {
  const weekStart = startOfWeek(current, { weekStartsOn: 1 })
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

  const slotMap: Record<string, Record<string, Reservation[]>> = {}
  for (const day of days) {
    const dateStr = format(day, 'yyyy-MM-dd')
    slotMap[dateStr] = {}
    for (const time of slotTimes) {
      slotMap[dateStr][time] = []
    }
  }

  for (const res of reservations) {
    if (slotMap[res.date]?.[res.time]) {
      slotMap[res.date][res.time].push(res)
    }
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <button
          onClick={() => setCurrent(addDays(current, -7))}
          className="p-2 rounded-lg hover:bg-primary-700/10"
        >
          <ChevronLeft />
        </button>
        <span className="font-bold text-xl">
          {format(weekStart, 'd MMMM yyyy', { locale: it })} —{' '}
          {format(addDays(weekStart, 6), 'd MMMM', { locale: it })}
        </span>
        <button
          onClick={() => setCurrent(addDays(current, 7))}
          className="p-2 rounded-lg hover:bg-primary-700/10"
        >
          <ChevronRight />
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-max w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="w-20 text-left"></th>
              {days.map(day => (
                <th
                  key={format(day, 'yyyy-MM-dd')}
                  className="px-2 pb-2 font-bold text-primary-500"
                >
                  {format(day, 'EEE dd', { locale: it })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slotTimes.map(time => (
              <tr key={time}>
                <td className="pr-2 text-neutral-500 font-mono text-xs">
                  {time}
                </td>
                {days.map(day => {
                  const dateStr = format(day, 'yyyy-MM-dd')
                  const slots = slotMap[dateStr]?.[time] || []

                  return (
                    <td key={`${dateStr}-${time}`} className="px-1 py-0.5">
                      {slots.length > 0 && (
                        <button
                          className="w-full rounded bg-primary-500/10 border-primary-400 border px-1 py-0.5 hover:bg-primary-600/20"
                          onClick={() =>
                            router.push(
                              `/admin/reservations?date=${dateStr}&time=${time}`
                            )
                          }
                          title={slots
                            .map(s => `${s.name} (${s.pax})`)
                            .join(', ')}
                        >
                          <span className="font-bold text-primary-300 text-xs">
                            {slots.length} Prenotaz.
                          </span>
                        </button>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ---------------------- List View ---------------------- */

function ListView({
  reservations,
  router,
}: ListViewProps) {
  const sorted = [...reservations].sort((a, b) => {
    if (a.date !== b.date) return a.date > b.date ? 1 : -1
    return a.time.localeCompare(b.time)
  })

  return (
    <div>
      <table className="w-full text-left">
        <thead>
          <tr>
            <th className="pb-2 text-primary-400 font-bold">Data</th>
            <th className="pb-2 text-primary-400 font-bold">Ora</th>
            <th className="pb-2 text-primary-400 font-bold">Cliente</th>
            <th className="pb-2 text-primary-400 font-bold">Pax</th>
            <th className="pb-2 text-primary-400 font-bold">Area</th>
            <th className="pb-2 text-primary-400 font-bold">Stato</th>
            <th className="pb-2"></th>
          </tr>
        </thead>
        <tbody>
          {sorted.map(res => (
            <tr
              key={res.id}
              className="h-12 hover:bg-primary-950/10 transition"
            >
              <td>{formatItalian(new Date(res.date))}</td>
              <td className="font-mono text-sm">{res.time}</td>
              <td className="font-bold text-primary-600">{res.name}</td>
              <td>{res.pax}</td>
              <td className="text-neutral-400">{res.area || '-'}</td>
              <td>
                <span
                  className={`px-2 py-1 rounded-full text-xs font-semibold ${statusColor[res.status]}`}
                >
                  {res.status}
                </span>
              </td>
              <td>
                <button
                  onClick={() =>
                    router.push(`/admin/reservations?id=${res.id}`)
                  }
                  className="text-primary-400 hover:text-primary-600 text-sm"
                >
                  Dettagli
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {sorted.length === 0 && (
        <div className="text-center text-slate-400 py-16">
          Nessuna prenotazione trovata nel periodo.
        </div>
      )}
    </div>
  )
}