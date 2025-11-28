'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { Pencil, Trash2 } from 'lucide-react'

const translations = {
  it: {
    welcome: "Benvenuto nella tua dashboard!",
    yourBookings: "Le tue prenotazioni",
    edit: "Modifica",
    cancel: "Cancella",
    noBooking: "Nessuna prenotazione trovata.",
    confirmed: "Confermata",
    pending: "In attesa",
    deleted: "Prenotazione cancellata!",
    loading: "Caricamento...",
    error: "Errore, riprova.",
  },
  en: {
    welcome: "Welcome to your dashboard!",
    yourBookings: "Your bookings",
    edit: "Edit",
    cancel: "Cancel",
    noBooking: "No bookings found.",
    confirmed: "Confirmed",
    pending: "Pending",
    deleted: "Booking deleted!",
    loading: "Loading...",
    error: "Error, try again.",
  }
}
type Lang = keyof typeof translations

interface Reservation {
  id: string
  date: string
  time: string
  guests: number
  status: string
  customer_email?: string
  customer_name?: string
}

export default function DashboardPage() {
  const [language, setLanguage] = useState<Lang>('it')
  const t = translations[language]
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  // Recupera solo le prenotazioni dell'utente loggato
  useEffect(() => {
    const fetchMyReservations = async () => {
      setLoading(true)
      setError('')
      setMsg('')
      // 1. Prendi l'utente attivo dalla session Supabase
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setError('Utente non loggato')
        setLoading(false)
        return
      }
      // 2. Filtra le prenotazioni solo per la sua email (associata in customer_email)
      const { data, error } = await supabase
        .from('reservations')
        .select('*')
        .eq('customer_email', user.email)
        .order('date')
      if (error) {
        setError(t.error)
        setReservations([])
      } else {
        setReservations(data || [])
      }
      setLoading(false)
    }
    fetchMyReservations()
  }, [])

  // Cancella prenotazione
  const handleCancel = async (id: string) => {
    if (!window.confirm(t.cancel + '?')) return
    setLoading(true)
    setMsg('')
    const { error } = await supabase
      .from('reservations')
      .delete()
      .eq('id', id)
    if (!error) {
      setReservations(reservations.filter(r => r.id !== id))
      setMsg(t.deleted)
    } else {
      setError(t.error)
    }
    setLoading(false)
  }

  // Modifica prenotazione (da espandere)
  const handleEdit = (id: string) => {
    alert('Funzione modifica (da implementare)')
    // Qui puoi aprire un modal, o redirect a /edit-reservation
  }

  return (
    <main className="max-w-2xl mx-auto py-10 px-6">
      <div className="flex justify-end mb-3">
        <select
          value={language}
          onChange={e => setLanguage(e.target.value as Lang)}
          className="px-2 py-1 rounded bg-neutral-200 text-neutral-800"
        >
          <option value="it">Italiano</option>
          <option value="en">English</option>
        </select>
      </div>
      <h1 className="text-2xl font-bold text-primary-600">{t.welcome}</h1>
      <div className="mt-8 mb-2 text-lg font-semibold text-secondary-700">{t.yourBookings}</div>
      {loading ? (
        <div className="flex justify-center py-12 text-primary-500 font-bold">{t.loading}</div>
      ) : error ? (
        <div className="text-red-500 font-bold">{error}</div>
      ) : (
        <ul className="space-y-5">
          {reservations.length === 0 ? (
            <li className="p-6 bg-neutral-100 rounded-lg text-neutral-500">{t.noBooking}</li>
          ) : (
            reservations.map(res => (
              <li key={res.id} className="p-6 rounded-xl shadow bg-white border border-neutral-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-lg">{res.date} – {res.time}</div>
                  <div className="text-sm text-neutral-500">{res.guests} pax</div>
                  <span className={`text-xs px-2 py-1 rounded-full ${res.status === 'confirmed' ? 'bg-green-500 text-white' : 'bg-yellow-300 text-gray-800'}`}>
                    {res.status === 'confirmed' ? t.confirmed : t.pending}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleEdit(res.id)}
                    className="p-2 rounded bg-blue-600 hover:bg-blue-800 text-white"
                    title={t.edit}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleCancel(res.id)}
                    className="p-2 rounded bg-red-600 hover:bg-red-800 text-white"
                    title={t.cancel}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))
          )}
        </ul>
      )}
      {msg && <div className="text-green-700 mt-4">{msg}</div>}
    </main>
  )
}
