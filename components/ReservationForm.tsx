'use client'

import { useRestaurantStore } from '@/lib/store'
import { t } from '@/lib/locales'
import { createReservation } from '@/lib/supabase'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { v4 as uuidv4 } from 'uuid'

export default function ReservationForm() {
  const { language, user, addReservation } = useRestaurantStore()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    date: '',
    time: '',
    guests: '2',
    specialRequests: ''
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!user) {
      toast.error('Please login first')
      return
    }

    if (!formData.date || !formData.time || !formData.guests) {
      toast.error('Please fill all fields')
      return
    }

    setLoading(true)
    
    try {
      const reservation = {
        id: uuidv4(),
        userId: user.id,
        restaurantId: 'solstitium-001', // Change to your restaurant ID
        date: formData.date,
        time: formData.time,
        guests: parseInt(formData.guests),
        status: 'pending' as const,
        specialRequests: formData.specialRequests,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }

      await createReservation(reservation)
      addReservation(reservation)
      
      toast.success(t(language, 'reservation.success'))
      
      setFormData({
        date: '',
        time: '',
        guests: '2',
        specialRequests: ''
      })
    } catch (error) {
      console.error(error)
      toast.error(t(language, 'reservation.error'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-md mx-auto bg-white rounded-lg shadow-lg p-6">
      <h2 className="text-2xl font-bold mb-6 text-slate-900">
        {t(language, 'reservation.title')}
      </h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Date Input */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            {t(language, 'reservation.selectDate')}
          </label>
          <input
            type="date"
            name="date"
            value={formData.date}
            onChange={handleChange}
            min={new Date().toISOString().split('T')[0]}
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>

        {/* Time Input */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            {t(language, 'reservation.selectTime')}
          </label>
          <input
            type="time"
            name="time"
            value={formData.time}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>

        {/* Guests Select */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            {t(language, 'reservation.guests')}
          </label>
          <select
            name="guests"
            value={formData.guests}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          >
            {[1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20].map(num => (
              <option key={num} value={num}>{num} {language === 'it' ? 'persone' : 'guests'}</option>
            ))}
          </select>
        </div>

        {/* Special Requests */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            {t(language, 'reservation.specialRequests')}
          </label>
          <textarea
            name="specialRequests"
            value={formData.specialRequests}
            onChange={handleChange}
            rows={3}
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            placeholder="Allergies, special occasions..."
          />
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-teal-500 hover:bg-teal-600 text-white font-bold py-2 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Booking...' : t(language, 'reservation.book')}
        </button>
      </form>
    </div>
  )
}
