"use client";

import { Edit2, Trash2, Users } from "lucide-react";
import { useRouter } from "next/navigation";

interface Reservation {
  id: string;
  name: string;
  email?: string;
  phone: string;
  date: string;
  time: string;
  pax: number;
  guests_adults?: number;
  guests_children?: number;
  area?: string;
  status: "confirmed" | "pending" | "completed" | "cancelled";
  notes?: string;
}

interface ReservationTableProps {
  reservations: Reservation[];
  loading: boolean;
  onDelete: (id: string) => void;
  onEdit: (reservation: Reservation) => void;
}

export default function ReservationTable({
  reservations,
  loading,
  onDelete,
  onEdit,
}: ReservationTableProps) {
  const router = useRouter();

  const getStatusBadge = (status: string) => {
    const badges: Record<string, { bg: string; text: string; label: string }> =
      {
        confirmed: {
          bg: "bg-emerald-100 dark:bg-emerald-900/30",
          text: "text-emerald-700 dark:text-emerald-300",
          label: "Confermata",
        },
        pending: {
          bg: "bg-amber-100 dark:bg-amber-900/30",
          text: "text-amber-700 dark:text-amber-300",
          label: "In Sospeso",
        },
        completed: {
          bg: "bg-blue-100 dark:bg-blue-900/30",
          text: "text-blue-700 dark:text-blue-300",
          label: "Completata",
        },
        cancelled: {
          bg: "bg-red-100 dark:bg-red-900/30",
          text: "text-red-700 dark:text-red-300",
          label: "Annullata",
        },
      };

    const badge = badges[status] || badges.pending;

    return (
      <span
        className={`px-3 py-1 rounded-full text-sm font-medium ${badge.bg} ${badge.text}`}
      >
        {badge.label}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  if (reservations.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-8 text-center">
        <p className="text-slate-500 dark:text-slate-400 text-lg">
          Nessuna prenotazione trovata
        </p>
      </div>
    );
  }

  const handleRowClick = (reservation: Reservation) => {
    router.push(`/admin/reservations/${reservation.id}`);
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900 dark:text-white">
                Nome
              </th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900 dark:text-white">
                Data
              </th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900 dark:text-white">
                Ora
              </th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900 dark:text-white">
                Persone
              </th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900 dark:text-white">
                Telefono
              </th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900 dark:text-white">
                Stato
              </th>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900 dark:text-white">
                Azioni
              </th>
            </tr>
          </thead>
          <tbody>
            {reservations.map((reservation) => (
              <tr
                key={reservation.id}
                onClick={() => handleRowClick(reservation)}
                className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
              >
                <td className="px-6 py-4">
                  <div className="flex flex-col">
                    <p className="font-medium text-slate-900 dark:text-white">
                      {reservation.name}
                    </p>
                    {reservation.notes && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {reservation.notes.substring(0, 50)}...
                      </p>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-slate-700 dark:text-slate-300">
                  {new Date(reservation.date).toLocaleDateString("it-IT")}
                </td>
                <td className="px-6 py-4 text-sm text-slate-700 dark:text-slate-300">
                  {reservation.time}
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <Users size={16} className="text-slate-500" />
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {reservation.pax}
                    </span>
                    {reservation.guests_adults !== undefined && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        ({reservation.guests_adults}+
                        {reservation.guests_children || 0})
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-slate-700 dark:text-slate-300">
                  {reservation.phone}
                </td>
                <td className="px-6 py-4">
                  {getStatusBadge(reservation.status)}
                </td>
                <td className="px-6 py-4">
                  <div
                    className="flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => onEdit(reservation)}
                      className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors text-slate-600 dark:text-slate-400 hover:text-teal-600"
                    >
                      <Edit2 size={18} />
                    </button>
                    <button
                      onClick={() => onDelete(reservation.id)}
                      className="p-2 hover:bg-red-100 dark:hover:bg-red-900/20 rounded-lg transition-colors text-slate-600 dark:text-slate-400 hover:text-red-600"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
