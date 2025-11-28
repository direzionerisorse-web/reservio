'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { Trash2, Plus } from 'lucide-react'

interface TimeSlot {
  id: string
  start_time: string
  end_time: string
  max_capacity: number
  day_of_week: string
}

export default function TimeSlotManager() {
  const [slots, setSlots] = useState<TimeSlot[]>([])
  const [loading, setLoading] = useState(false)
  const [newSlot, setNewSlot] = useState({
    start_time: '12:00',
    end_time: '15:00',
    max_capacity: 50,
    day_of_week: 'monday',
  })

  const days = [
    { value: 'monday', label: 'Lunedì' },
    { value: 'tuesday', label: 'Martedì' },
    { value: 'wednesday', label: 'Mercoledì' },
    { value: 'thursday', label: 'Giovedì' },
    { value: 'friday', label: 'Venerdì' },
    { value: 'saturday', label: 'Sabato' },
    { value: 'sunday', label: 'Domenica' },
  ]

  useEffect(() => {
    fetchSlots()
  }, [])

  const fetchSlots = async () => {
    try {
      const { data, error } = await supabase
        .from('time_slots')
        .select('*')
        .order('day_of_week')
        .order('start_time')

      if (error) throw error
      setSlots(data || [])
    } catch (err) {
      console.error('Errore fetch slot:', err)
      alert('❌ Errore nel caricamento degli slot')
    }
  }

  const handleAddSlot = async () => {
    if (!newSlot.start_time || !newSlot.end_time) {
      alert('⚠️ Completa tutti i campi')
      return
    }

    setLoading(true)
    try {
      const { error } = await supabase
        .from('time_slots')
        .insert([{
          start_time: newSlot.start_time + ':00',
          end_time: newSlot.end_time + ':00',
          max_capacity: newSlot.max_capacity,
          day_of_week: newSlot.day_of_week,
        }])

      if (error) throw error
      alert('✅ Slot aggiunto!')
      setNewSlot({
        start_time: '12:00',
        end_time: '15:00',
        max_capacity: 50,
        day_of_week: 'monday',
      })
      fetchSlots()
      setLoading(false)
    } catch (err) {
      console.error('Errore:', err)
      alert('❌ Errore nell\'aggiungere lo slot')
      setLoading(false)
    }
  }

  const handleDeleteSlot = async (id: string) => {
    if (!confirm('Sei sicuro di voler eliminare questo slot?')) return

    try {
      const { error } = await supabase
        .from('time_slots')
        .delete()
        .eq('id', id)

      if (error) throw error
      alert('✅ Slot eliminato!')
      fetchSlots()
    } catch (err) {
      console.error('Errore:', err)
      alert('❌ Errore nell\'eliminare lo slot')
    }
  }

  const getDayLabel = (day: string) => days.find(d => d.value === day)?.label || day

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-8">
        ⏱️ Gestione Slot Orari
      </h1>

      {/* FORM AGGIUNGI SLOT */}
      <div className="mb-8 p-6 border border-slate-200 dark:border-slate-700 rounded-lg bg-blue-50 dark:bg-blue-900/20">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
          ➕ Aggiungi Nuovo Slot
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-slate-900 dark:text-white mb-1">
              Giorno
            </label>
            <select
              value={newSlot.day_of_week}
              onChange={(e) => setNewSlot({ ...newSlot, day_of_week: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
            >
              {days.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-900 dark:text-white mb-1">
              Inizio
            </label>
            <input
              type="time"
              value={newSlot.start_time}
              onChange={(e) => setNewSlot({ ...newSlot, start_time: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-900 dark:text-white mb-1">
              Fine
            </label>
            <input
              type="time"
              value={newSlot.end_time}
              onChange={(e) => setNewSlot({ ...newSlot, end_time: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-900 dark:text-white mb-1">
              Capacità Max (pax)
            </label>
            <input
              type="number"
              min="1"
              value={newSlot.max_capacity}
              onChange={(e) => setNewSlot({ ...newSlot, max_capacity: parseInt(e.target.value) })}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <button
          onClick={handleAddSlot}
          disabled={loading}
          className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          <Plus size={18} /> Aggiungi Slot
        </button>
      </div>

      {/* LISTA SLOT */}
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
          📋 Slot Impostati ({slots.length})
        </h2>

        {slots.length === 0 ? (
          <div className="p-4 bg-slate-100 dark:bg-slate-700 rounded-lg text-center text-slate-500 dark:text-slate-400">
            Nessuno slot impostato. Crea il primo!
          </div>
        ) : (
          <div className="space-y-2">
            {slots.map((slot) => (
              <div
                key={slot.id}
                className="p-4 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between hover:shadow-md transition-shadow"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-4">
                    <div className="flex-1">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {getDayLabel(slot.day_of_week)}
                      </p>
                      <p className="text-sm text-slate-600 dark:text-slate-400 font-mono">
                        {slot.start_time} - {slot.end_time}
                      </p>
                    </div>
                    <div>
                      <span className="bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-3 py-1 rounded-full text-sm font-medium">
                        {slot.max_capacity} pax
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleDeleteSlot(slot.id)}
                  className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors ml-4"
                >
                  <Trash2 size={20} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* INFO */}
      <div className="mt-8 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg">
        <p className="text-sm text-amber-800 dark:text-amber-200">
          💡 <strong>Come funziona:</strong> Crea gli slot orari che vuoi (es. Pranzo 12:00-15:00 con 80 pax max). 
          Durante la prenotazione, gli orari con slot pieno verranno disabilitati.
        </p>
      </div>
    </div>
  )
}
