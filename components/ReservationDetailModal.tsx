'use client'

import { X } from 'lucide-react'

// Tipi perfettamente compatibili con tutta la app
type ReservationStatus =
  | 'confirmed'
  | 'pending'
  | 'completed'
  | 'cancelled'
  | 'waiting_list'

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
}

interface ReservationDetailModalProps {
  isOpen: boolean
  reservation: Reservation
  onClose: () => void
}

const statusMap: Record<ReservationStatus, { label: string; color: string }> = {
  confirmed: { label: 'Confermata', color: 'text-green-400' },
  pending:   { label: 'In Attesa', color: 'text-amber-400' },
  completed: { label: 'Completata', color: 'text-blue-400' },
  cancelled: { label: 'Annullata', color: 'text-red-400' },
  waiting_list: { label: 'Lista Attesa', color: 'text-neutral-400' },
}

export default function ReservationDetailModal({
  isOpen,
  reservation,
  onClose,
}: ReservationDetailModalProps) {
  if (!isOpen || !reservation) return null

  // Format date/time
  const dayLabel = new Date(reservation.date)
    .toLocaleDateString('it-IT', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <div className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-white/10 rounded-2xl shadow-2xl max-w-xs w-full mx-4 p-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
          <h2 className="text-xl font-bold text-white">Dettagli Prenotazione</h2>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-lg">
            <X className="w-5 h-5 text-neutral-400" />
          </button>
        </div>
        {/* Content */}
        <div className="pt-4 space-y-3">
          <div>
            <span className="block text-sm font-semibold text-neutral-400 mb-1">Cliente</span>
            <span className="block text-white font-bold">{reservation.customer_name}</span>
          </div>
          <div>
            <span className="block text-sm font-semibold text-neutral-400 mb-1">Telefono</span>
            <span className="block text-neutral-300">{reservation.customer_phone}</span>
          </div>
          {reservation.customer_email && (
            <div>
              <span className="block text-sm font-semibold text-neutral-400 mb-1">Email</span>
              <span className="block text-neutral-300">{reservation.customer_email}</span>
            </div>
          )}
          <div>
            <span className="block text-sm font-semibold text-neutral-400 mb-1">Data</span>
            <span className="block text-white">{dayLabel}</span>
          </div>
          <div>
            <span className="block text-sm font-semibold text-neutral-400 mb-1">Orario</span>
            <span className="block text-white">{reservation.time}</span>
          </div>
          <div>
            <span className="block text-sm font-semibold text-neutral-400 mb-1">Persone</span>
            <span className="block text-white font-bold">{reservation.guests} ({reservation.guests_adults || 0}a + {reservation.guests_children || 0}b)</span>
          </div>
          {reservation.area && (
            <div>
              <span className="block text-sm font-semibold text-neutral-400 mb-1">Area</span>
              <span className="block text-white">{reservation.area}</span>
            </div>
          )}
          <div>
            <span className="block text-sm font-semibold text-neutral-400 mb-1">Stato</span>
            <span className={`block font-semibold ${statusMap[reservation.status].color}`}>
              {statusMap[reservation.status].label}
            </span>
          </div>
          {reservation.special_requests && (
            <div>
              <span className="block text-sm font-semibold text-neutral-400 mb-1">Note Speciali</span>
              <span className="block text-secondary-200">{reservation.special_requests}</span>
            </div>
          )}
          <div>
            <span className="block text-xs text-neutral-500">ID: {reservation.id}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
