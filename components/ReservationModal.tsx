'use client'

import { useState, useEffect } from 'react'
import { X, AlertTriangle } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { useRestaurantStore } from '@/lib/store'

interface TimeSlot {
  id: string
  start_time: string
  end_time: string
  max_capacity: number
  day_of_week: string
}

interface Area {
  id: string
  name: string
  max_tables: number
}

interface Reservation {
  id: string
  customer_name: string
  customer_email?: string
  customer_phone: string
  date: string
  time: string
  guests_adults?: number
  guests_children?: number
  guests: number
  area?: string
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled'| 'waiting_list'
  special_requests?: string
}

interface ReservationModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  reservation?: Reservation | null
}

interface OverbookingDialogState {
  isOpen: boolean
  availableSlots: number
  requestedGuests: number
  guestName: string
  guestPhone: string
}

export default function ReservationModal({
  isOpen,
  onClose,
  onSuccess,
  reservation,
}: ReservationModalProps) {
  const user = useRestaurantStore()
  const [loading, setLoading] = useState(false)
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([])
  const [areas, setAreas] = useState<Area[]>([])
  const [restaurantSettings, setRestaurantSettings] = useState({
    global_capacity: 200,
    lunch_start_time: '11:00',
    lunch_end_time: '15:00',
    evening_start_time: '19:00',
    evening_end_time: '23:00',
  })
  const [overbookingDialog, setOverbookingDialog] = useState<OverbookingDialogState>({
    isOpen: false,
    availableSlots: 0,
    requestedGuests: 0,
    guestName: '',
    guestPhone: '',
  })
  const [booked, setBooked] = useState<Map<string, number>>(new Map())
  const [totalBooked, setTotalBooked] = useState(0)

  const [formData, setFormData] = useState({
    customer_name: reservation?.customer_name || '',
    customer_email: reservation?.customer_email || '',
    customer_phone: reservation?.customer_phone || '',
    date: reservation?.date || new Date().toISOString().split('T')[0],
    time: reservation?.time || '',
    guests_adults: reservation?.guests_adults || 1,
    guests_children: reservation?.guests_children || 0,
    area: reservation?.area || '',
    status: reservation?.status || ('pending' as const),
    special_requests: reservation?.special_requests || '',
  })

  // Reset formData on reservation change (Edit/Create)
  useEffect(() => {
    setFormData({
      customer_name: reservation?.customer_name || '',
      customer_email: reservation?.customer_email || '',
      customer_phone: reservation?.customer_phone || '',
      date: reservation?.date || new Date().toISOString().split('T')[0],
      time: reservation?.time || '',
      guests_adults: reservation?.guests_adults || 1,
      guests_children: reservation?.guests_children || 0,
      area: reservation?.area || '',
      status: reservation?.status || ('pending' as const),
      special_requests: reservation?.special_requests || '',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reservation, isOpen])

  const getDayOfWeekLabel = (dayNumber: number): string => {
    const days = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato']
    return days[dayNumber]
  }

  const getDayOfWeek = (dayNumber: number): string => {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
    return days[dayNumber]
  }

  // ------------------------ VALIDATORS & STYLES ------------------------
  const isFieldFilled = (fieldName: keyof typeof formData): boolean => {
    const value = formData[fieldName]
    if (fieldName === 'guests_adults' || fieldName === 'guests_children') {
      return Number(value) >= 0 // 0 valido solo su guests_children
    }
    if (fieldName === 'special_requests') {
      return true // opzionale
    }
    return value !== '' && value !== null
  }

  const getFieldBorderClass = (fieldName: keyof typeof formData): string => {
    return isFieldFilled(fieldName)
      ? 'border-secondary-500 bg-secondary-500/5'
      : 'border-white/10'
  }

  const generateTimeSlots = (startTime: string, endTime: string): string[] => {
    const times: string[] = []
    const [startHour, startMin] = startTime.split(':').map(Number)
    const [endHour, endMin] = endTime.split(':').map(Number)
    let currentHour = startHour
    let currentMin = startMin
    const endTotalMin = endHour * 60 + endMin

    while (currentHour * 60 + currentMin <= endTotalMin) {
      const timeStr = `${String(currentHour).padStart(2, '0')}:${String(currentMin).padStart(2, '0')}`
      times.push(timeStr)
      currentMin += 15
      if (currentMin >= 60) {
        currentMin -= 60
        currentHour += 1
      }
    }
    return times
  }

  const findSlotForTime = (time: string): TimeSlot | undefined => {
    const [tH, tM] = time.split(':').map(Number)
    const timeInMin = tH * 60 + tM

    return timeSlots.find((slot) => {
      const [sH, sM] = slot.start_time.split(':').map(Number)
      const [eH, eM] = slot.end_time.split(':').map(Number)
      const slotStart = sH * 60 + sM
      const slotEnd = eH * 60 + eM
      return timeInMin >= slotStart && timeInMin < slotEnd
    })
  }

  // ------------------------ DATA FETCH ------------------------
  const fetchAreas = async () => {
    try {
      const { data, error } = await supabase
        .from('restaurant_areas')
        .select('*')
        .order('name')
      if (error) throw error
      setAreas(data || [])
      if (data && data.length > 0 && !formData.area) {
        setFormData((prev) => ({ ...prev, area: data[0].id }))
      }
    } catch (err) {
      console.error('Errore fetch aree:', err)
    }
  }

  const fetchRestaurantSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('restaurant_settings')
        .select('*')
        .single()
      if (error) throw error
      if (data) {
        setRestaurantSettings({
          global_capacity: data.global_capacity || 200,
          lunch_start_time: data.lunch_start_time?.substring(0, 5) || '11:00',
          lunch_end_time: data.lunch_end_time?.substring(0, 5) || '15:00',
          evening_start_time: data.evening_start_time?.substring(0, 5) || '19:00',
          evening_end_time: data.evening_end_time?.substring(0, 5) || '23:00',
        })
      }
    } catch (err) {
      console.error('Errore fetch settings:', err)
    }
  }

  const fetchTimeSlots = async () => {
    try {
      const dayOfWeek = getDayOfWeek(new Date(formData.date).getDay())
      const { data, error } = await supabase
        .from('time_slots')
        .select('*')
        .eq('day_of_week', dayOfWeek)
        .order('start_time')
      if (error) throw error
      setTimeSlots(data || [])
    } catch (err) {
      console.error('Errore fetch time slots:', err)
      setTimeSlots([])
    }
  }

  const fetchBookedData = async () => {
    try {
      const { data, error } = await supabase
        .from('reservations')
        .select('time, guests')
        .eq('date', formData.date)
        .eq('status', 'confirmed')
      if (error) throw error

      const bookedMap = new Map<string, number>()
      let total = 0

      timeSlots.forEach((slot) => {
        const key = `${slot.start_time}-${slot.end_time}`
        const bookedInSlot = (data as any[]).filter((res: any) => {
          if (!res.time) return false
          const [tH, tM] = String(res.time).split(':').map(Number)
          const timeInMin = tH * 60 + tM
          const [sH, sM] = slot.start_time.split(':').map(Number)
          const [eH, eM] = slot.end_time.split(':').map(Number)
          const slotStart = sH * 60 + sM
          const slotEnd = eH * 60 + eM
          return timeInMin >= slotStart && timeInMin < slotEnd
        }).reduce((sum, r) => sum + (r.guests || 0), 0)
        bookedMap.set(key, bookedInSlot)
        total += bookedInSlot
      })
      setBooked(bookedMap)
      setTotalBooked(total)
    } catch (err) {
      console.error('Errore caricamento prenotazioni:', err)
    }
  }

  // ------------------------ EFFECTS ------------------------
  useEffect(() => {
    if (isOpen) {
      fetchRestaurantSettings()
      fetchAreas()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  useEffect(() => {
    if (formData.date) {
      fetchTimeSlots()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.date])

  useEffect(() => {
    if (timeSlots.length > 0) {
      fetchBookedData()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeSlots, formData.date])

  // ------------------------ HANDLERS ------------------------
  const handleTimeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newTime = e.target.value
    setFormData((prev) => ({ ...prev, time: newTime }))
  }

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: ['guests_adults', 'guests_children'].includes(name) ? Number(value) : value,
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      if (!formData.time) {
        alert('Seleziona un orario')
        setLoading(false)
        return
      }
      const totalGuests = Number(formData.guests_adults) + Number(formData.guests_children)
      // Solo in CREATE: controllo overbooking
      if (!reservation?.id) {
        const slot = findSlotForTime(formData.time)
        if (slot) {
          const key = `${slot.start_time}-${slot.end_time}`
          const bookedInSlot = booked.get(key) || 0
          const available = slot.max_capacity - bookedInSlot
          if (totalGuests > available) {
            setOverbookingDialog({
              isOpen: true,
              availableSlots: available,
              requestedGuests: totalGuests,
              guestName: formData.customer_name,
              guestPhone: formData.customer_phone,
            })
            setLoading(false)
            return
          }
        }
      }
      await saveReservation('confirmed')
    } catch (err) {
      console.error('Errore:', err)
      alert('Errore nel salvataggio della prenotazione')
      setLoading(false)
    }
  }

  const saveReservation = async (status: 'confirmed' | 'pending' | 'waiting_list') => {
    try {
      const totalGuests = Number(formData.guests_adults) + Number(formData.guests_children)
      const dataToSave = {
        customer_name: formData.customer_name,
        customer_email: formData.customer_email,
        customer_phone: formData.customer_phone,
        date: formData.date,
        time: formData.time,
        guests_adults: formData.guests_adults,
        guests_children: formData.guests_children,
        guests: totalGuests,
        area: formData.area,
        status: status,
        special_requests: formData.special_requests,
        overbooking_status: status === 'waiting_list' ? 'waiting_list' : 'confirmed',
      }
      if (reservation?.id) {
        // EDIT MODE
        const { error } = await supabase
          .from('reservations')
          .update(dataToSave)
          .eq('id', reservation.id)
        if (error) throw error
        alert('✅ Prenotazione aggiornata!')
      } else {
        // CREATE MODE
        const { error } = await supabase.from('reservations').insert(dataToSave)
        if (error) throw error
        const statusMsg: Record<string, string> = {
          confirmed: 'Prenotazione confermata!',
          pending: 'Prenotazione in sospeso',
          waiting_list: "Aggiunto alla lista d'attesa!",
        }
        alert(statusMsg[status])
      }
      setFormData({
        customer_name: '',
        customer_email: '',
        customer_phone: '',
        date: new Date().toISOString().split('T')[0],
        time: '',
        guests_adults: 1,
        guests_children: 0,
        area: areas.length > 0 ? areas[0].id : '',
        status: 'pending',
        special_requests: '',
      })
      onSuccess()
      onClose()
      setLoading(false)
      fetchBookedData()
    } catch (err) {
      console.error('Errore salvataggio:', err)
      alert('Errore nel salvataggio della prenotazione')
      setLoading(false)
    }
  }

  if (!isOpen) return null

  const totalGuests = Number(formData.guests_adults) + Number(formData.guests_children)
  const dateObj = new Date(formData.date)
  const dayLabel = getDayOfWeekLabel(dateObj.getDay())
  const lunchTimes = generateTimeSlots(
    restaurantSettings.lunch_start_time,
    restaurantSettings.lunch_end_time
  )
  const eveningTimes = generateTimeSlots(
    restaurantSettings.evening_start_time,
    restaurantSettings.evening_end_time
  )
  const allTimes = [...lunchTimes, ...eveningTimes]
  const timeOptions = allTimes.map((time) => {
    const [hour] = time.split(':').map(Number)
    const isLunch =
      hour >= parseInt(restaurantSettings.lunch_start_time) &&
      hour < parseInt(restaurantSettings.lunch_end_time)
    const label = isLunch ? 'Pranzo' : 'Cena'
    const slot = findSlotForTime(time)
    let isDisabled = false
    let slotCapacity = 100
    let slotBooked = 0
    if (slot) {
      const key = `${slot.start_time}-${slot.end_time}`
      slotCapacity = slot.max_capacity
      slotBooked = booked.get(key) || 0
      isDisabled = slotBooked >= slotCapacity
    }
    return { time, label, isDisabled, slotCapacity, slotBooked }
  })

  // ------------------------ RENDER ------------------------
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      {/* Overbooking Waitlist Dialog */}
      {overbookingDialog.isOpen && (
        <div className="fixed inset-0 flex items-center justify-center z-60">
          <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-red-500/30 rounded-2xl shadow-2xl max-w-sm w-full mx-4 p-6">
            <div className="flex items-center gap-3 mb-4">
              <AlertTriangle className="w-6 h-6 text-red-400" />
              <h3 className="text-xl font-bold text-white">Attenzione: Slot Pieno</h3>
            </div>
            <p className="text-sm text-neutral-300 mb-2">
              Disponibili: <span className="font-bold text-red-400">{overbookingDialog.availableSlots} posti</span>
            </p>
            <p className="text-sm text-neutral-300 mb-6">
              Richiesti: <span className="font-bold text-red-400">{overbookingDialog.requestedGuests} persone</span>
            </p>
            <p className="text-xs text-neutral-400 mb-6 border-l-2 border-red-500/50 pl-3">
              Desideri aggiungere {overbookingDialog.guestName} alla lista d'attesa?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setOverbookingDialog({ ...overbookingDialog, isOpen: false })
                  setLoading(false)
                }}
                className="flex-1 px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 rounded-lg transition-all font-medium"
              >
                Annulla
              </button>
              <button
                onClick={() => {
                  saveReservation('waiting_list')
                  setOverbookingDialog({ ...overbookingDialog, isOpen: false })
                }}
                className="flex-1 px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white rounded-lg transition-all font-medium"
              >
                Lista d'Attesa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Modal */}
      <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-white/10 rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-neutral-800 sticky top-0 bg-gradient-to-r from-neutral-900 to-neutral-950">
          <h2 className="text-xl font-bold bg-gradient-to-r from-secondary-400 to-primary-400 bg-clip-text text-transparent">
            {reservation?.id ? 'Modifica Prenotazione' : 'Nuova Prenotazione'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-lg transition-colors">
            <X className="w-5 h-5 text-neutral-400" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Data */}
          <div>
            <label className="block text-sm font-semibold text-neutral-300 mb-2">
              Data <span className="text-red-400">*</span>
            </label>
            <input
              type="date"
              name="date"
              value={formData.date}
              onChange={handleChange}
              required
              className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass('date')}`}
            />
            <p className="text-xs text-neutral-500 mt-1">{dayLabel}</p>
          </div>
          {/* Nome Cliente */}
          <div>
            <label className="block text-sm font-semibold text-neutral-300 mb-2">
              Nome Cliente <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              name="customer_name"
              value={formData.customer_name}
              onChange={handleChange}
              required
              className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass('customer_name')}`}
              placeholder="Es. Mario Rossi"
            />
          </div>
          {/* Adulti e Bambini */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-neutral-300 mb-2">
                Adulti <span className="text-red-400">*</span>
              </label>
              <input
                type="number"
                name="guests_adults"
                min="1"
                value={formData.guests_adults}
                onChange={handleChange}
                required
                className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass('guests_adults')}`}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-neutral-300 mb-2">
                Bambini (0-6 anni)
              </label>
              <input
                type="number"
                name="guests_children"
                min="0"
                value={formData.guests_children}
                onChange={handleChange}
                className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass('guests_children')}`}
              />
            </div>
          </div>
          {/* Info Capienza */}
          <div className="bg-secondary-500/10 border border-secondary-500/30 px-4 py-3 rounded-lg">
            <p className="text-sm font-semibold text-secondary-300">
              Totale Persone: <span className="text-secondary-200 font-bold">{totalGuests}</span>
            </p>
            <p className="text-xs text-neutral-400 mt-1">
              Capacità globale: {restaurantSettings.global_capacity} pax | Già prenotati: {totalBooked} pax
            </p>
          </div>
          {/* Orario */}
          <div>
            <label className="block text-sm font-semibold text-neutral-300 mb-2">
              Orario <span className="text-red-400">*</span>
            </label>
            <select
              value={formData.time}
              onChange={handleTimeChange}
              required
              className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass('time')}`}
              style={{ colorScheme: 'dark' }}
            >
              <option value="" style={{ backgroundColor: '#1a1a1a', color: '#ffffff' }}>
                -- Seleziona orario --
              </option>
              {timeOptions.map(({ time, label, isDisabled, slotCapacity, slotBooked }) => (
                <option
                  key={time}
                  value={time}
                  disabled={isDisabled}
                  style={{ backgroundColor: '#1a1a1a', color: '#ffffff' }}
                >
                  {time} ({label}) - {slotBooked}/{slotCapacity} {isDisabled ? '❌ PIENO' : ''}
                </option>
              ))}
            </select>
          </div>
          {/* Area */}
          <div>
            <label className="block text-sm font-semibold text-neutral-300 mb-2">
              Area <span className="text-red-400">*</span>
            </label>
            <select
              name="area"
              value={formData.area}
              onChange={handleChange}
              required
              className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass('area')}`}
              style={{ colorScheme: 'dark' }}
            >
              <option value="" style={{ backgroundColor: '#1a1a1a', color: '#ffffff' }}>
                -- Seleziona area --
              </option>
              {areas.map((a) => (
                <option key={a.id} value={a.id} style={{ backgroundColor: '#1a1a1a', color: '#ffffff' }}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          {/* Stato */}
          <div>
            <label className="block text-sm font-semibold text-neutral-300 mb-2">Stato</label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass('status')}`}
              style={{ colorScheme: 'dark' }}
            >
              <option value="pending" style={{ backgroundColor: '#1a1a1a', color: '#ffffff' }}>
                In Sospeso
              </option>
              <option value="confirmed" style={{ backgroundColor: '#1a1a1a', color: '#ffffff' }}>
                Confermata
              </option>
              <option value="completed" style={{ backgroundColor: '#1a1a1a', color: '#ffffff' }}>
                Completata
              </option>
              <option value="cancelled" style={{ backgroundColor: '#1a1a1a', color: '#ffffff' }}>
                Cancellata
              </option>
            </select>
          </div>
          {/* Telefono */}
          <div>
            <label className="block text-sm font-semibold text-neutral-300 mb-2">
              Telefono <span className="text-red-400">*</span>
            </label>
            <input
              type="tel"
              name="customer_phone"
              value={formData.customer_phone}
              onChange={handleChange}
              required
              className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass('customer_phone')}`}
              placeholder="+39 123 456 7890"
            />
          </div>
          {/* Email */}
          <div>
            <label className="block text-sm font-semibold text-neutral-300 mb-2">Email</label>
            <input
              type="email"
              name="customer_email"
              value={formData.customer_email}
              onChange={handleChange}
              className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass('customer_email')}`}
              placeholder="mario@example.com"
            />
          </div>
          {/* Note */}
          <div>
            <label className="block text-sm font-semibold text-neutral-300 mb-2">Note Speciali</label>
            <textarea
              name="special_requests"
              value={formData.special_requests}
              onChange={handleChange}
              rows={3}
              className={`w-full px-4 py-2 border rounded-lg bg-white/5 text-white focus:border-secondary-500 outline-none transition-all ${getFieldBorderClass('special_requests')}`}
              placeholder="Es. Allergie, preferenze tavolo..."
            />
          </div>
          {/* Buttons */}
          <div className="flex gap-3 pt-4 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 bg-white/5 border border-white/10 hover:bg-white/10 text-neutral-200 rounded-lg transition-all font-semibold"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={loading || !formData.time || !formData.area}
              className="flex-1 px-4 py-3 bg-gradient-to-r from-secondary-600 to-secondary-700 hover:from-secondary-700 hover:to-secondary-800 disabled:opacity-50 text-white rounded-lg transition-all font-semibold"
            >
              {loading ? 'Salvataggio...' : reservation?.id ? 'Aggiorna' : 'Salva'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
