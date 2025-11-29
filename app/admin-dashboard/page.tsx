'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Users,
  CheckCircle2,
  Hourglass,
  ListChecks,
  Printer,
} from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import AdminSidebar from '@/components/AdminSidebar'

type ReservationStatus =
  | 'confirmed'
  | 'pending'
  | 'completed'
  | 'cancelled'
  | 'waiting_list'

interface Reservation {
  id: string
  date: string
  time: string
  guests: number
  status: ReservationStatus
  area?: string
}

interface Area {
  id: string
  name: string
  max_tables: number
  max_capacity: number
}

interface WaitingListItem {
  id: string
  reservation_date: string
}


/* Helper per formattare la data “venerdì 28 novembre” */
function formatItalianToday(dateStr: string) {
  const d = new Date(dateStr)
  return d.toLocaleDateString('it-IT', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  })
}

/* Helper per colore barra in base alla percentuale */
function getBarColor(percent: number) {
  if (percent >= 90) return 'from-red-400 to-orange-400'
  if (percent >= 70) return 'from-amber-400 to-yellow-300'
  return 'from-cyan-400 to-emerald-400'
}

export default function AdminDashboard() {
  const router = useRouter()

  const [loading, setLoading] = useState<boolean>(true)
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [areas, setAreas] = useState<Area[]>([])
  const [waitingList, setWaitingList] = useState<WaitingListItem[]>([])

  const today = new Date().toISOString().split('T')[0]

  // ======================================================
  // FETCH INITIAL DATA + REALTIME
  // ======================================================
  useEffect(() => {
    let isMounted = true

    const fetchAll = async () => {
      setLoading(true)

      const [resRes, resAreas, resWaiting] = await Promise.all([
        supabase.from('reservations').select('*').eq('date', today),
        supabase.from('restaurant_areas').select('*').order('name'),
        supabase.from('waiting_list').select('*').eq('reservation_date', today)

      ])

      if (!isMounted) return

      setReservations((resRes.data as Reservation[]) ?? [])
      setAreas((resAreas.data as Area[]) ?? [])
      setWaitingList((resWaiting.data as WaitingListItem[]) ?? [])

      setLoading(false)
    }

    fetchAll()

    const channel = supabase
      .channel('dashboard-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reservations' },
        (payload: any) => {
          const r = payload.new as Reservation
          if (!r || r.date !== today) return

          setReservations((cur) => {
            const without = cur.filter((x) => x.id !== r.id)
            if (payload.eventType === 'DELETE') return without
            return [...without, r]
          })
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'waiting_list' },
        (payload: any) => {
          const w = payload.new as WaitingListItem
          if (!w || w.reservation_date !== today) return


          setWaitingList((cur) => {
            const without = cur.filter((x) => x.id !== w.id)
            if (payload.eventType === 'DELETE') return without
            return [...without, w]
          })
        }
      )
      .subscribe()

    return () => {
      isMounted = false
      channel.unsubscribe()
    }
  }, [today])

  // ======================================================
  // DERIVED STATS
  // ======================================================

  const todays = reservations.filter((r) => r.date === today)

  const totalGuests = todays.reduce((s, r) => s + (r.guests || 0), 0)
  const confirmedCount = todays.filter((r) => r.status === 'confirmed').length
  const pendingCount = todays.filter((r) => r.status === 'pending').length
  const waitingToday = waitingList.length

  const totalTables = areas.reduce((s, a) => s + (a.max_tables || 0), 0)
  const usedTables = todays.filter((r) => r.status !== 'cancelled').length
  const freeTables = Math.max(totalTables - usedTables, 0)

  // Occupazione per area (solo prenotazioni non cancellate)
  const areaOccupancy = areas.map((area) => {
    const resList = todays.filter(
      (r) => r.area === area.id && r.status !== 'cancelled'
    )
    const guestsUsed = resList.reduce((s, r) => s + (r.guests || 0), 0)
    const tablesUsed = resList.length

    const guestsPercent = area.max_capacity
      ? Math.round((guestsUsed / area.max_capacity) * 100)
      : 0
    const tablesPercent = area.max_tables
      ? Math.round((tablesUsed / area.max_tables) * 100)
      : 0

    return {
      area,
      guestsUsed,
      tablesUsed,
      guestsPercent,
      tablesPercent,
    }
  })

  // Slot orari di oggi (per sezione finale)
  const timeSlots = Array.from(new Set(todays.map((r) => r.time))).sort()

  // ======================================================
  // RENDER
  // ======================================================

  if (loading) {
    return (
      <div className="min-h-screen bg-[#020617] text-white">
        <AdminSidebar />
        <main className="ml-[260px] flex items-center justify-center bg-[radial-gradient(circle_at_top_left,#020617,#020617_40%,#000212_80%)]">
          <div className="text-neutral-300 text-sm animate-pulse">
            Caricamento Dashboard Solstitium…
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#020617] text-white">
      {/* SIDEBAR (fixed, lasciata così com'è nel tuo componente) */}
      <AdminSidebar />

      {/* MAIN DASHBOARD spostata a destra */}
      <main className="ml-[260px] overflow-y-auto bg-[radial-gradient(circle_at_top_left,#020617,#020617_40%,#000212_80%)]">
        {/* TOP BAR */}
        <header className="flex items-center justify-between px-10 pt-6 pb-4 border-b border-white/5 bg-gradient-to-r from-slate-900/80 via-slate-900/40 to-slate-900/5 backdrop-blur-xl">
          <div className="flex items-center gap-4">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-violet-500 shadow-lg shadow-cyan-500/40 animate-in fade-in duration-500" />
            <div>
              <h1 className="text-3xl font-black tracking-tight">
                OGGI
                <span className="ml-2 text-base font-semibold bg-gradient-to-r from-cyan-400 via-sky-300 to-violet-400 bg-clip-text text-transparent">
                  Dashboard Solstitium
                </span>
              </h1>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400 mt-1">
                {formatItalianToday(today)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-900 font-semibold shadow-lg shadow-cyan-500/40 transition-transform hover:-translate-y-[1px] active:translate-y-0"
          >
            <Printer className="w-4 h-4" />
            <span>Stampa</span>
          </button>
        </header>

        {/* CONTENUTO SCORRIBILE */}
        <div className="px-10 py-8 space-y-10">
          {/* KPI CARDS */}
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            {/* Persone */}
            <div className="group relative overflow-hidden rounded-2xl bg-[#020617] border border-cyan-500/20 shadow-[0_18px_45px_rgba(8,47,73,0.45)]">
              <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/20 via-sky-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative px-6 py-5 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold tracking-[0.18em] text-cyan-200/80 uppercase">
                    Persone
                  </p>
                  <Users className="w-5 h-5 text-cyan-300" />
                </div>
                <p className="text-4xl font-black tracking-tight">
                  {totalGuests}
                </p>
                <p className="text-xs text-slate-400">
                  {todays.length} prenotazione
                  {todays.length === 1 ? '' : 'i'} oggi
                </p>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full w-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-cyan-300"
                    style={{ transformOrigin: 'left', transform: 'scaleX(1)' }}
                  />
                </div>
              </div>
            </div>

            {/* Confermate */}
            <div className="group relative overflow-hidden rounded-2xl bg-[#020617] border border-emerald-500/25 shadow-[0_18px_45px_rgba(4,120,87,0.45)]">
              <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/20 via-emerald-400/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative px-6 py-5 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold tracking-[0.18em] text-emerald-200/80 uppercase">
                    ✓ Confermate
                  </p>
                  <CheckCircle2 className="w-5 h-5 text-emerald-300" />
                </div>
                <p className="text-4xl font-black tracking-tight">
                  {confirmedCount}
                </p>
                <p className="text-xs text-slate-400">prenotazioni confermate</p>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full w-full bg-gradient-to-r from-emerald-400 via-lime-300 to-emerald-300"
                    style={{ transformOrigin: 'left', transform: 'scaleX(1)' }}
                  />
                </div>
              </div>
            </div>

            {/* In attesa */}
            <div className="group relative overflow-hidden rounded-2xl bg-[#020617] border border-amber-500/25 shadow-[0_18px_45px_rgba(180,83,9,0.5)]">
              <div className="absolute inset-0 bg-gradient-to-br from-amber-500/20 via-orange-400/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative px-6 py-5 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold tracking-[0.18em] text-amber-200/80 uppercase">
                    ⏳ Attesa
                  </p>
                  <Hourglass className="w-5 h-5 text-amber-300" />
                </div>
                <p className="text-4xl font-black tracking-tight">
                  {pendingCount}
                </p>
                <p className="text-xs text-slate-400">
                  prenotazioni in verifica / da confermare
                </p>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full w-full bg-gradient-to-r from-amber-400 via-orange-400 to-yellow-300"
                    style={{ transformOrigin: 'left', transform: 'scaleX(1)' }}
                  />
                </div>
              </div>
            </div>

            {/* Lista d'attesa */}
            <div className="group relative overflow-hidden rounded-2xl bg-[#020617] border border-violet-500/30 shadow-[0_18px_45px_rgba(91,33,182,0.6)]">
              <div className="absolute inset-0 bg-gradient-to-br from-violet-500/20 via-fuchsia-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative px-6 py-5 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold tracking-[0.18em] text-violet-200/80 uppercase">
                    🧾 Lista d&apos;attesa
                  </p>
                  <ListChecks className="w-5 h-5 text-violet-300" />
                </div>
                <p className="text-4xl font-black tracking-tight">
                  {waitingToday}
                </p>
                <p className="text-xs text-slate-400">
                  richieste in lista d&apos;attesa per oggi
                </p>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full w-full bg-gradient-to-r from-violet-400 via-fuchsia-400 to-indigo-300"
                    style={{ transformOrigin: 'left', transform: 'scaleX(1)' }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* BOX AREE + RIASSUNTO PRENOTAZIONI */}
          <section className="space-y-8">
            {/* Aree */}
            {areas.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {areaOccupancy.map(
                  ({ area, guestsUsed, tablesUsed, guestsPercent, tablesPercent }) => (
                    <div
                      key={area.id}
                      className="relative overflow-hidden rounded-2xl bg-[#020617] border border-white/5 shadow-[0_18px_45px_rgba(15,23,42,0.9)]"
                    >
                      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-cyan-400 via-emerald-400 to-sky-400" />
                      <div className="relative px-6 py-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-semibold capitalize">
                            {area.name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {tablesUsed}/{area.max_tables ?? 0} tavoli
                          </p>
                        </div>

                        {/* Coperti */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>Coperti</span>
                            <span>
                              {guestsUsed}/{area.max_capacity ?? 0} ·{' '}
                              {guestsPercent}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                            <div
                              className={`h-full bg-gradient-to-r ${getBarColor(
                                guestsPercent
                              )}`}
                              style={{ width: `${Math.min(guestsPercent, 100)}%` }}
                            />
                          </div>
                        </div>

                        {/* Tavoli */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>Tavoli</span>
                            <span>
                              {tablesUsed}/{area.max_tables ?? 0} ·{' '}
                              {tablesPercent}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                            <div
                              className={`h-full bg-gradient-to-r ${getBarColor(
                                tablesPercent
                              )}`}
                              style={{ width: `${Math.min(tablesPercent, 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}

            {/* PRENOTAZIONI OGGI (ORARIO → AREA) */}
            <div className="mt-4 rounded-2xl bg-[#020617] border border-white/5 shadow-[0_18px_45px_rgba(15,23,42,0.9)] px-6 py-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg md:text-xl font-bold tracking-wide">
                  PRENOTAZIONI OGGI{' '}
                  <span className="text-[11px] text-slate-400 tracking-[0.2em] ml-1 uppercase">
                    (orario → area)
                  </span>
                </h2>
              </div>

              {timeSlots.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-6">
                  Nessuna prenotazione per oggi.
                </p>
              ) : (
                <div className="space-y-4">
                  {timeSlots.map((time) => {
                    const slotReservations = todays.filter(
                      (r) => r.time === time && r.status !== 'cancelled'
                    )
                    if (slotReservations.length === 0) return null

                    return (
                      <div
                        key={time}
                        className="rounded-xl bg-slate-900/60 border border-white/5 px-4 py-3"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-sm font-semibold text-slate-100">
                            {time}
                          </p>
                          <p className="text-xs text-slate-400">
                            {slotReservations.reduce(
                              (s, r) => s + (r.guests || 0),
                              0
                            )}{' '}
                            pax totali
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs text-slate-300">
                          {slotReservations.map((r) => {
                            const areaName =
                              areas.find((a) => a.id === r.area)?.name ?? '—'
                            return (
                              <span
                                key={r.id}
                                className="inline-flex items-center gap-1 rounded-full bg-slate-800/80 px-3 py-1 border border-slate-700/80"
                              >
                                <span className="font-semibold">{areaName}</span>
                                <span className="text-slate-400">
                                  · {r.guests} pax
                                </span>
                              </span>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </section>

          {/* AVVISI */}
          <section className="mb-8">
            <div className="rounded-2xl bg-[#020617] border border-white/5 shadow-[0_18px_45px_rgba(15,23,42,0.9)] px-6 py-5">
              <h2 className="text-lg font-bold mb-3">Avvisi</h2>
              {totalTables > 0 && usedTables / totalTables > 0.7 ? (
                <p className="text-sm text-amber-300">
                  Attenzione: {usedTables} di {totalTables} tavoli occupati. La
                  sala sta raggiungendo il limite di capacità.
                </p>
              ) : (
                <p className="text-sm text-slate-400">
                  Nessun avviso critico al momento. Capacità tavoli ancora
                  disponibile ({freeTables} tavoli liberi).
                </p>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
