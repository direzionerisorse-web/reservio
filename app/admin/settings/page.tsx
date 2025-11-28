'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { ChevronRight, Check, AlertCircle, Save, Plus, Trash2, Zap } from 'lucide-react'

interface RestaurantSettings {
  id: number
  global_capacity: number
  opening_time: string
  closing_time: string
  lunch_start_time: string
  lunch_end_time: string
  evening_start_time: string
  evening_end_time: string
  closed_days: string[]
  enable_time_slots: boolean
}

interface TimeSlot {
  id: string
  day_of_week: string
  start_time: string
  end_time: string
  max_capacity: number
}

interface RestaurantArea {
  id: string
  name: string
  max_tables: number
  coperti_totali?: number
}

type WizardStep = 'general' | 'timeslots' | 'areas' | 'confirm'

export default function SettingsPage() {
  const [currentStep, setCurrentStep] = useState<WizardStep>('general')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState<'success' | 'error'>('success')

  const [settings, setSettings] = useState<RestaurantSettings>({
    id: 1,
    global_capacity: 100,
    opening_time: '11:00',
    closing_time: '23:00',
    lunch_start_time: '11:00',
    lunch_end_time: '15:00',
    evening_start_time: '19:00',
    evening_end_time: '23:00',
    closed_days: [],
    enable_time_slots: true,
  })

  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([])
  const [areas, setAreas] = useState<RestaurantArea[]>([])
  const [selectedDay, setSelectedDay] = useState('monday')
  const [newSlotForm, setNewSlotForm] = useState({ start_time: '12:00', end_time: '12:15', max_capacity: 20 })
  const [newAreaForm, setNewAreaForm] = useState({ name: 'Nuova Area', max_tables: 5, coperti_totali: 20 })
  const [editingArea, setEditingArea] = useState<string | null>(null)

  const daysOfWeek = [
    { value: 'monday', label: 'Lunedì' },
    { value: 'tuesday', label: 'Martedì' },
    { value: 'wednesday', label: 'Mercoledì' },
    { value: 'thursday', label: 'Giovedì' },
    { value: 'friday', label: 'Venerdì' },
    { value: 'saturday', label: 'Sabato' },
    { value: 'sunday', label: 'Domenica' },
  ]

  useEffect(() => {
    loadData()
  }, [])

  const showMessage = (msg: string, type: 'success' | 'error' = 'success') => {
    setMessage(msg)
    setMessageType(type)
    setTimeout(() => setMessage(''), 3000)
  }

  const loadData = async () => {
    setLoading(true)
    try {
      const { data: settingsData } = await supabase
        .from('restaurant_settings')
        .select('*')
        .single()

      if (settingsData) {
        setSettings({
          ...settingsData,
          opening_time: settingsData.opening_time || '11:00',
          closing_time: settingsData.closing_time || '23:00',
          lunch_start_time: settingsData.lunch_start_time || '11:00',
          lunch_end_time: settingsData.lunch_end_time || '15:00',
          evening_start_time: settingsData.evening_start_time || '19:00',
          evening_end_time: settingsData.evening_end_time || '23:00',
        })
      }

      const { data: slotsData } = await supabase
        .from('time_slots')
        .select('*')
        .order('day_of_week, start_time')

      if (slotsData) setTimeSlots(slotsData)

      const { data: areasData } = await supabase
        .from('restaurant_areas')
        .select('*')
        .order('name')

      if (areasData) setAreas(areasData)
    } catch (err) {
      console.error('Errore caricamento:', err)
      showMessage('❌ Errore nel caricamento', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleGeneralChange = (field: keyof RestaurantSettings, value: any) => {
    setSettings(prev => ({ ...prev, [field]: value }))
  }

  const toggleClosedDay = (day: string) => {
    setSettings(prev => ({
      ...prev,
      closed_days: prev.closed_days.includes(day)
        ? prev.closed_days.filter(d => d !== day)
        : [...prev.closed_days, day]
    }))
  }

  const handleAddTimeSlot = async () => {
    if (!newSlotForm.start_time || !newSlotForm.end_time) {
      showMessage('❌ Compila tutti i campi', 'error')
      return
    }

    const newSlot: TimeSlot = {
      id: crypto.randomUUID(),
      day_of_week: selectedDay,
      start_time: newSlotForm.start_time,
      end_time: newSlotForm.end_time,
      max_capacity: newSlotForm.max_capacity,
    }

    try {
      const { error } = await supabase.from('time_slots').insert([newSlot])
      if (error) throw error

      setTimeSlots([...timeSlots, newSlot])
      setNewSlotForm({ start_time: '12:00', end_time: '12:15', max_capacity: 20 })
      showMessage('✅ Slot orario creato')
    } catch (err) {
      console.error('Errore:', err)
      showMessage('❌ Errore nel creare lo slot', 'error')
    }
  }

  const handleDeleteTimeSlot = async (id: string) => {
    try {
      const { error } = await supabase.from('time_slots').delete().eq('id', id)
      if (error) throw error

      setTimeSlots(timeSlots.filter(s => s.id !== id))
      showMessage('✅ Slot orario eliminato')
    } catch (err) {
      console.error('Errore:', err)
      showMessage('❌ Errore nel eliminare lo slot', 'error')
    }
  }

  const handleAddArea = async () => {
    if (!newAreaForm.name) {
      showMessage('❌ Compila tutti i campi', 'error')
      return
    }

    const newArea: RestaurantArea = {
      id: crypto.randomUUID(),
      name: newAreaForm.name,
      max_tables: newAreaForm.max_tables,
      coperti_totali: newAreaForm.coperti_totali,
    }

    try {
      const { error } = await supabase.from('restaurant_areas').insert([newArea])
      if (error) throw error

      setAreas([...areas, newArea])
      setNewAreaForm({ name: 'Nuova Area', max_tables: 5, coperti_totali: 20 })
      showMessage('✅ Area creata')
    } catch (err) {
      console.error('Errore:', err)
      showMessage('❌ Errore nel creare l\'area', 'error')
    }
  }

  const handleDeleteArea = async (id: string) => {
    try {
      const { error } = await supabase.from('restaurant_areas').delete().eq('id', id)
      if (error) throw error

      setAreas(areas.filter(a => a.id !== id))
      showMessage('✅ Area eliminata')
    } catch (err) {
      console.error('Errore:', err)
      showMessage('❌ Errore nel eliminare l\'area', 'error')
    }
  }

  const handleSaveArea = async (area: RestaurantArea) => {
    try {
      const { error } = await supabase
        .from('restaurant_areas')
        .update(area)
        .eq('id', area.id)

      if (error) throw error
      setEditingArea(null)
      showMessage('✅ Area aggiornata')
    } catch (err) {
      console.error('Errore:', err)
      showMessage('❌ Errore nel salvare l\'area', 'error')
    }
  }

  const handleSaveSettings = async () => {
    setSaving(true)
    try {
      const { error } = await supabase
        .from('restaurant_settings')
        .update(settings)
        .eq('id', 1)

      if (error) throw error
      showMessage('✅ Impostazioni salvate!')
    } catch (err) {
      console.error('Errore:', err)
      showMessage('❌ Errore nel salvare', 'error')
    } finally {
      setSaving(false)
    }
  }

  const totalCoperti = areas.reduce((sum, area) => sum + (area.coperti_totali || 0), 0)
  const isConfigured = areas.length > 0 && timeSlots.length > 0
  const currentDayLabel = daysOfWeek.find(d => d.value === selectedDay)?.label

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-neutral-900 via-slate-900 to-neutral-900 flex items-center justify-center p-8">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary-500/20 border-t-primary-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-neutral-400">Caricamento impostazioni...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-8 space-y-8">
      {/* HEADER ELEGANTE */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <Zap className="w-8 h-8 text-primary-500" />
          <h1 className="text-5xl font-bold bg-gradient-to-r from-primary-400 via-secondary-400 to-primary-400 bg-clip-text text-transparent">
            Solstitium Setup
          </h1>
        </div>
        <p className="text-neutral-400 text-lg">Configura il tuo ristorante in 4 semplici step</p>
      </div>

      {/* STEP INDICATOR */}
      <div className="mb-12">
        <div className="relative">
          <div className="absolute top-1/2 left-0 right-0 h-1 bg-gradient-to-r from-primary-500/20 to-secondary-500/20 -translate-y-1/2" />
          
          <div className="relative flex justify-between">
            {[
              { key: 'general', label: 'Impostazioni', icon: '⚙️' },
              { key: 'timeslots', label: 'Slot Orari', icon: '⏰' },
              { key: 'areas', label: 'Aree', icon: '🏢' },
              { key: 'confirm', label: 'Conferma', icon: '✅' },
            ].map((step, idx) => {
              const stepIndex = ['general', 'timeslots', 'areas', 'confirm'].findIndex(s => s === currentStep)
              const isActive = currentStep === step.key
              const isCompleted = idx < stepIndex

              return (
                <button
                  key={step.key}
                  onClick={() => setCurrentStep(step.key as WizardStep)}
                  className="flex flex-col items-center gap-3 group"
                >
                  <div className={`
                    w-14 h-14 rounded-full flex items-center justify-center font-bold text-lg
                    transition-all duration-300
                    ${isActive 
                      ? 'bg-gradient-to-br from-primary-500 to-secondary-500 text-white shadow-lg shadow-primary-500/50 scale-110'
                      : isCompleted
                      ? 'bg-gradient-to-br from-secondary-600 to-secondary-700 text-white'
                      : 'bg-neutral-800 border-2 border-neutral-700 text-neutral-400 hover:border-primary-500/50'
                    }
                  `}>
                    {isCompleted ? <Check className="w-6 h-6" /> : step.icon}
                  </div>
                  <p className={`text-sm font-semibold transition-colors ${
                    isActive ? 'text-primary-400' : 'text-neutral-500'
                  }`}>
                    {step.label}
                  </p>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* MESSAGE */}
      {message && (
        <div className={`p-4 rounded-xl border ${
          messageType === 'success'
            ? 'bg-green-500/10 border-green-500/20'
            : 'bg-red-500/10 border-red-500/20'
        }`}>
          <p className={messageType === 'success' ? 'text-green-300' : 'text-red-300'}>
            {message}
          </p>
        </div>
      )}

      {/* MAIN CONTENT */}
      <div className="rounded-2xl backdrop-blur-xl bg-white/5 border border-white/10 shadow-2xl p-8 mb-8">
        
        {/* GENERAL */}
        {currentStep === 'general' && (
          <div className="space-y-8">
            <h2 className="text-2xl font-bold text-white">Impostazioni Generali</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-semibold text-primary-300 mb-3">Capienza Totale (pax)</label>
                <input
                  type="number"
                  value={settings.global_capacity}
                  onChange={(e) => handleGeneralChange('global_capacity', parseInt(e.target.value))}
                  className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:border-primary-500 focus:bg-white/10 transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-primary-300 mb-3">Apertura Base</label>
                <input
                  type="time"
                  value={settings.opening_time || '11:00'}
                  onChange={(e) => handleGeneralChange('opening_time', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:border-primary-500 focus:bg-white/10 transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-primary-300 mb-3">Pranzo: Inizio</label>
                <input
                  type="time"
                  value={settings.lunch_start_time || '11:00'}
                  onChange={(e) => handleGeneralChange('lunch_start_time', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:border-primary-500 focus:bg-white/10 transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-primary-300 mb-3">Pranzo: Fine</label>
                <input
                  type="time"
                  value={settings.lunch_end_time || '15:00'}
                  onChange={(e) => handleGeneralChange('lunch_end_time', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:border-primary-500 focus:bg-white/10 transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-primary-300 mb-3">Cena: Inizio</label>
                <input
                  type="time"
                  value={settings.evening_start_time || '19:00'}
                  onChange={(e) => handleGeneralChange('evening_start_time', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:border-primary-500 focus:bg-white/10 transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-primary-300 mb-3">Chiusura Base</label>
                <input
                  type="time"
                  value={settings.closing_time || '23:00'}
                  onChange={(e) => handleGeneralChange('closing_time', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:border-primary-500 focus:bg-white/10 transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-primary-300 mb-3">Cena: Fine</label>
                <input
                  type="time"
                  value={settings.evening_end_time || '23:00'}
                  onChange={(e) => handleGeneralChange('evening_end_time', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:border-primary-500 focus:bg-white/10 transition-all"
                />
              </div>
            </div>

            <div className="border-t border-white/10 pt-6">
              <label className="block text-sm font-semibold text-primary-300 mb-4">Giorni di Chiusura</label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {daysOfWeek.map(day => (
                  <button
                    key={day.value}
                    onClick={() => toggleClosedDay(day.value)}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                      settings.closed_days.includes(day.value)
                        ? 'bg-red-600 text-white shadow-lg shadow-red-500/30'
                        : 'bg-white/5 border border-white/10 text-neutral-300 hover:border-primary-500/30'
                    }`}
                  >
                    {day.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TIME SLOTS */}
        {currentStep === 'timeslots' && (
          <div className="space-y-8">
            <h2 className="text-2xl font-bold text-white">Slot Orari</h2>

            <div>
              <label className="block text-sm font-semibold text-primary-300 mb-3">Seleziona Giorno</label>
              <select
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:border-primary-500 focus:bg-white/10 transition-all"
              >
                {daysOfWeek.map(day => (
                  <option key={day.value} value={day.value}>{day.label}</option>
                ))}
              </select>
            </div>

            {/* FORM AGGIUNGI SLOT */}
            <div className="p-6 rounded-xl bg-white/5 border border-white/10">
              <h3 className="text-lg font-bold text-white mb-4">+ Aggiungi Slot a {currentDayLabel}</h3>
              <div className="grid grid-cols-3 gap-4 mb-4">
                <div>
                  <label className="block text-xs text-primary-300 mb-2">Inizio</label>
                  <input
                    type="time"
                    value={newSlotForm.start_time}
                    onChange={(e) => setNewSlotForm({...newSlotForm, start_time: e.target.value})}
                    className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white focus:border-primary-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs text-primary-300 mb-2">Fine</label>
                  <input
                    type="time"
                    value={newSlotForm.end_time}
                    onChange={(e) => setNewSlotForm({...newSlotForm, end_time: e.target.value})}
                    className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white focus:border-primary-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs text-primary-300 mb-2">Max Capienza</label>
                  <input
                    type="number"
                    value={newSlotForm.max_capacity}
                    onChange={(e) => setNewSlotForm({...newSlotForm, max_capacity: parseInt(e.target.value)})}
                    className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white focus:border-primary-500 transition-all"
                  />
                </div>
              </div>
              <button
                onClick={handleAddTimeSlot}
                className="w-full px-4 py-2 rounded-xl bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-500 hover:to-primary-600 text-white font-semibold flex items-center justify-center gap-2 transition-all"
              >
                <Plus className="w-4 h-4" />
                Aggiungi Slot
              </button>
            </div>

            {/* LISTA SLOT */}
            <div className="space-y-3">
              {timeSlots
                .filter(slot => slot.day_of_week === selectedDay)
                .sort((a, b) => a.start_time.localeCompare(b.start_time))
                .map(slot => (
                  <div key={slot.id} className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10 hover:border-primary-500/30 transition-all">
                    <div>
                      <p className="text-white font-semibold">{slot.start_time} - {slot.end_time}</p>
                      <p className="text-neutral-400 text-sm">Max Capienza: {slot.max_capacity} pax</p>
                    </div>
                    <button
                      onClick={() => handleDeleteTimeSlot(slot.id)}
                      className="p-2 hover:bg-red-500/20 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-5 h-5 text-red-400" />
                    </button>
                  </div>
                ))}
              {timeSlots.filter(s => s.day_of_week === selectedDay).length === 0 && (
                <p className="text-neutral-400 text-center py-6">Nessuno slot per {currentDayLabel}</p>
              )}
            </div>
          </div>
        )}

        {/* AREAS */}
        {currentStep === 'areas' && (
          <div className="space-y-8">
            <h2 className="text-2xl font-bold text-white">Aree del Ristorante</h2>

            {/* FORM AGGIUNGI AREA */}
            <div className="p-6 rounded-xl bg-white/5 border border-white/10">
              <h3 className="text-lg font-bold text-white mb-4">+ Aggiungi Area</h3>
              <div className="grid grid-cols-3 gap-4 mb-4">
                <input
                  type="text"
                  placeholder="Nome Area"
                  value={newAreaForm.name}
                  onChange={(e) => setNewAreaForm({...newAreaForm, name: e.target.value})}
                  className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white placeholder-neutral-500 focus:border-primary-500 transition-all"
                />
                <input
                  type="number"
                  placeholder="Tavoli"
                  value={newAreaForm.max_tables}
                  onChange={(e) => setNewAreaForm({...newAreaForm, max_tables: parseInt(e.target.value)})}
                  className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white placeholder-neutral-500 focus:border-primary-500 transition-all"
                />
                <input
                  type="number"
                  placeholder="Coperti"
                  value={newAreaForm.coperti_totali}
                  onChange={(e) => setNewAreaForm({...newAreaForm, coperti_totali: parseInt(e.target.value)})}
                  className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white placeholder-neutral-500 focus:border-primary-500 transition-all"
                />
              </div>
              <button
                onClick={handleAddArea}
                className="w-full px-4 py-2 rounded-xl bg-gradient-to-r from-secondary-600 to-secondary-700 hover:from-secondary-500 hover:to-secondary-600 text-white font-semibold flex items-center justify-center gap-2 transition-all"
              >
                <Plus className="w-4 h-4" />
                Aggiungi Area
              </button>
            </div>

            {/* LISTA AREE */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {areas.map(area => (
                <div key={area.id} className={`p-4 rounded-xl border transition-all ${
                  editingArea === area.id
                    ? 'bg-white/10 border-primary-500/50'
                    : 'bg-white/5 border-white/10 hover:border-secondary-500/30'
                }`}>
                  {editingArea === area.id ? (
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={area.name}
                        onChange={(e) => {
                          const updated = {...area, name: e.target.value}
                          setAreas(areas.map(a => a.id === area.id ? updated : a))
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white"
                      />
                      <input
                        type="number"
                        value={area.max_tables}
                        onChange={(e) => {
                          const updated = {...area, max_tables: parseInt(e.target.value)}
                          setAreas(areas.map(a => a.id === area.id ? updated : a))
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white"
                      />
                      <input
                        type="number"
                        value={area.coperti_totali}
                        onChange={(e) => {
                          const updated = {...area, coperti_totali: parseInt(e.target.value)}
                          setAreas(areas.map(a => a.id === area.id ? updated : a))
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleSaveArea(area)}
                          className="flex-1 px-3 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-semibold transition-all"
                        >
                          Salva
                        </button>
                        <button
                          onClick={() => setEditingArea(null)}
                          className="flex-1 px-3 py-2 rounded-lg bg-neutral-600 hover:bg-neutral-700 text-white text-sm font-semibold transition-all"
                        >
                          Annulla
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-white font-semibold mb-2">{area.name}</p>
                      <p className="text-neutral-400 text-sm mb-4">
                        {area.max_tables} tavoli • {area.coperti_totali} coperti
                      </p>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setEditingArea(area.id)}
                          className="flex-1 px-3 py-2 rounded-lg bg-primary-600/20 hover:bg-primary-600/30 text-primary-300 text-sm font-semibold transition-all"
                        >
                          Modifica
                        </button>
                        <button
                          onClick={() => handleDeleteArea(area.id)}
                          className="px-3 py-2 rounded-lg hover:bg-red-500/20 transition-colors"
                        >
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>

            <div className="p-4 rounded-xl bg-gradient-to-r from-primary-500/10 to-secondary-500/10 border border-primary-500/20">
              <p className="text-neutral-300 text-sm">
                <span className="font-semibold">Total Coperti:</span> {totalCoperti} / {settings.global_capacity}
              </p>
            </div>
          </div>
        )}

        {/* CONFIRM */}
        {currentStep === 'confirm' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-white">✅ Conferma Configurazione</h2>

            {!isConfigured && (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex gap-3">
                <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-red-300 text-sm">
                  ⚠️ Devi creare almeno 1 slot orario e 1 area prima di procedere
                </p>
              </div>
            )}

            {isConfigured && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20">
                  <p className="text-green-300 font-semibold">✅ Configurazione completa!</p>
                </div>

                <div className="border border-white/10 rounded-xl p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-white">Impostazioni Generali</p>
                      <p className="text-sm text-neutral-400">
                        Capienza: {settings.global_capacity} pax | Orari: {settings.opening_time}-{settings.closing_time}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-white">Slot Orari</p>
                      <p className="text-sm text-neutral-400">{timeSlots.length} slot creati</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-white">Aree</p>
                      <p className="text-sm text-neutral-400">{areas.length} aree | {totalCoperti} coperti</p>
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-primary-500/10 to-secondary-500/10 border border-primary-500/20 rounded-xl p-4">
                  <p className="text-primary-300 font-semibold mb-1">🎉 Sistema Pronto!</p>
                  <p className="text-sm text-neutral-300">
                    Puoi iniziare ad accettare prenotazioni. Vai a "Prenotazioni" per iniziare.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM BUTTONS */}
      <div className="flex gap-4 justify-end">
        <button
          onClick={() => {
            const steps: WizardStep[] = ['general', 'timeslots', 'areas', 'confirm']
            const currentIdx = steps.indexOf(currentStep)
            if (currentIdx > 0) setCurrentStep(steps[currentIdx - 1])
          }}
          className={`px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold transition-all ${
            currentStep === 'general' ? 'opacity-50 cursor-not-allowed' : ''
          }`}
          disabled={currentStep === 'general'}
        >
          ← Indietro
        </button>

        {currentStep !== 'confirm' && (
          <button
            onClick={() => {
              const steps: WizardStep[] = ['general', 'timeslots', 'areas', 'confirm']
              const currentIdx = steps.indexOf(currentStep)
              if (currentIdx < steps.length - 1) setCurrentStep(steps[currentIdx + 1])
            }}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-500 hover:to-primary-600 text-white font-semibold shadow-lg shadow-primary-500/30 transition-all flex items-center gap-2"
          >
            Prossimo <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {currentStep === 'confirm' && (
          <button
            onClick={handleSaveSettings}
            disabled={saving || !isConfigured}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-green-600 to-green-700 hover:from-green-500 hover:to-green-600 text-white font-semibold shadow-lg shadow-green-500/30 transition-all flex items-center gap-2 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvataggio...' : 'Salva Configurazione'}
          </button>
        )}
      </div>
    </div>
  )
}