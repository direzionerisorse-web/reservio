'use client'

import { useEffect, useState } from 'react'
import { CheckCircle2, Clock, UsersRound, QrCode, RefreshCw, AlertTriangle } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import QRScanner from '@/components/QRScanner'

interface Reservation {
  id: string
  customer_name: string
  time: string
  area?: string
  table_number?: string
  check_in_at?: string
  guests?: number
}

export default function CheckInPage() {
  const [todayCheckins, setTodayCheckins] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)

  const fetchTodayCheckins = async () => {
    setLoading(true)
    try {
      const today = new Date().toISOString().split('T')[0]

      const { data, error } = await supabase
        .from('reservations')
        .select('*')
        .eq('date', today)
        .eq('status', 'checkedin')
        .order('check_in_at', { ascending: true })

      if (error) throw error

      setTodayCheckins(data || [])
    } catch (err) {
      console.error('Errore caricamento check-in:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTodayCheckins()

    // Realtime aggiornamento in automatico
    const channel = supabase
      .channel('checkin-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reservations' },
        () => fetchTodayCheckins()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  return (
    <div className="p-6 lg:p-10 space-y-10">

      {/* TITOLO + DESCRIZIONE */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-secondary-400 to-primary-400 bg-clip-text text-transparent">
          Check-in & Reception
        </h1>
        <p className="text-sm text-white/60">
          Scansiona il QR dei clienti e gestisci i tavoli in tempo reale.
        </p>
      </div>

      {/* BLOCCO QR SCANNER */}
      <QRScanner />

      {/* LISTA CHECK-IN DI OGGI */}
      <section className="border border-white/10 rounded-2xl p-6 bg-gradient-to-br from-neutral-900 to-neutral-950">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-white flex gap-2 items-center">
            <UsersRound className="w-5 h-5 text-secondary-400" />
            Check-in di oggi
          </h2>
          <button
            onClick={fetchTodayCheckins}
            className="px-3 py-2 rounded-lg bg-white/10 text-white hover:bg-white/20 text-xs flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Aggiorna
          </button>
        </div>

        {/* Lista */}
        {loading ? (
          <p className="text-white/60 text-sm">Caricamento...</p>
        ) : todayCheckins.length === 0 ? (
          <p className="text-white/60 text-sm">Nessun check-in registrato al momento.</p>
        ) : (
          <div className="space-y-4">
            {todayCheckins.map((res) => (
              <div
                key={res.id}
                className="border border-white/10 rounded-xl p-4 bg-white/5 hover:bg-white/10 transition-all"
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-white font-semibold">{res.customer_name}</p>
                    <p className="text-white/70 text-sm">
                      Tavolo: <span className="font-medium">{res.table_number || '—'}</span> ·{' '}
                      Area: <span className="font-medium">{res.area || '—'}</span>
                    </p>
                    <p className="text-white/50 text-xs mt-1">
                      Check-in alle{' '}
                      {res.check_in_at
                        ? new Date(res.check_in_at).toLocaleTimeString('it-IT', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '--:--'}
                    </p>
                  </div>

                  <div className="flex flex-col items-end">
                    <div className="flex items-center gap-1 text-secondary-300 text-sm">
                      <Clock className="w-4 h-4" />
                      {res.time}
                    </div>
                    <div className="text-xs text-white/40 mt-2 flex items-center gap-1">
                      <QrCode className="w-3 h-3" /> ID: {res.id.slice(0, 8)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
