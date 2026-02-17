"use client";

import { useEffect, useState } from "react";
import { Clock, Users, Phone } from "lucide-react";

interface Reservation {
  id: string;
  name: string;
  time: string;
  guests: number;
  phone: string;
  status: "confirmed" | "pending" | "completed" | "cancelled";
}

export default function RecentReservations() {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Simuliamo dati per adesso
    setTimeout(() => {
      setReservations([
        {
          id: "1",
          name: "Mario Rossi",
          time: "19:30",
          guests: 4,
          phone: "+39 123 456 7890",
          status: "confirmed",
        },
        {
          id: "2",
          name: "Anna Bianchi",
          time: "20:00",
          guests: 2,
          phone: "+39 098 765 4321",
          status: "pending",
        },
      ]);
      setLoading(false);
    }, 500);
  }, []);

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      confirmed:
        "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300",
      pending:
        "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300",
      completed:
        "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300",
      cancelled: "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300",
    };
    return colors[status] || colors.pending;
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      confirmed: "Confermata",
      pending: "In sospeso",
      completed: "Completata",
      cancelled: "Annullata",
    };
    return labels[status] || status;
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-6">
        Prenotazioni di Oggi
      </h2>

      {loading ? (
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900 dark:border-white"></div>
        </div>
      ) : reservations.length > 0 ? (
        <div className="space-y-4">
          {reservations.map((res) => (
            <div
              key={res.id}
              className="flex items-center justify-between p-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <div className="flex-1">
                <p className="font-medium text-slate-900 dark:text-white">
                  {res.name}
                </p>
                <div className="flex items-center gap-4 mt-2 text-sm text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-1">
                    <Clock size={16} />
                    <span>{res.time}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Users size={16} />
                    <span>{res.guests} persone</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Phone size={16} />
                    <span>{res.phone}</span>
                  </div>
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(res.status)}`}
              >
                {getStatusLabel(res.status)}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-8">
          <p className="text-slate-500 dark:text-slate-400">
            Nessuna prenotazione per oggi
          </p>
        </div>
      )}
    </div>
  );
}
