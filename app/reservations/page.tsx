'use client'

import Navigation from '@/components/Navigation'
import { useRestaurantStore } from '@/lib/store'
import { t } from '@/lib/locales'

export default function ReservationsPage() {
  const { language, reservations, user } = useRestaurantStore()

  if (!user) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen flex items-center justify-center">
          <p className="text-xl text-slate-600">
            {language === 'it' ? 'Accedi per vedere le tue prenotazioni' : 'Login to see your reservations'}
          </p>
        </div>
      </>
    )
  }

  return (
    <>
      <Navigation />
      
      <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-8">
            {t(language, 'nav.reservations')}
          </h1>

          {reservations.length === 0 ? (
            <div className="bg-white rounded-lg shadow-lg p-8 text-center">
              <p className="text-slate-600 text-lg mb-4">
                {language === 'it' ? 'Nessuna prenotazione' : 'No reservations'}
              </p>
              <a href="/" className="text-teal-600 hover:text-teal-700 font-semibold">
                {language === 'it' ? 'Prenota ora' : 'Book now'}
              </a>
            </div>
          ) : (
            <div className="space-y-4">
              {reservations.map((reservation) => (
                <div key={reservation.id} className="bg-white rounded-lg shadow-lg p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-slate-900">
                        {new Date(reservation.date).toLocaleDateString(
                          language === 'it' ? 'it-IT' : 'en-US'
                        )}
                      </h3>
                      <p className="text-slate-600">{reservation.time}</p>
                    </div>
                    <span
                      className={`px-4 py-2 rounded-full font-semibold text-sm ${
                        reservation.status === 'confirmed'
                          ? 'bg-teal-100 text-teal-800'
                          : reservation.status === 'checkedin'
                          ? 'bg-green-100 text-green-800'
                          : reservation.status === 'pending'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {reservation.status.toUpperCase()}
                    </span>
                  </div>

                  <div className="grid md:grid-cols-3 gap-4 mb-4">
                    <div>
                      <p className="text-sm text-slate-600">
                        {language === 'it' ? 'Ospiti' : 'Guests'}
                      </p>
                      <p className="font-bold text-slate-900">{reservation.guests}</p>
                    </div>
                    {reservation.tableId && (
                      <div>
                        <p className="text-sm text-slate-600">
                          {t(language, 'checkin.tableNumber')}
                        </p>
                        <p className="font-bold text-slate-900">{reservation.tableId}</p>
                      </div>
                    )}
                    <div>
                      <p className="text-sm text-slate-600">
                        {language === 'it' ? 'Prenotato il' : 'Booked on'}
                      </p>
                      <p className="font-bold text-slate-900">
                        {new Date(reservation.createdAt).toLocaleDateString(
                          language === 'it' ? 'it-IT' : 'en-US'
                        )}
                      </p>
                    </div>
                  </div>

                  {reservation.specialRequests && (
                    <div className="bg-slate-50 rounded p-4">
                      <p className="text-sm text-slate-600 mb-1">
                        {t(language, 'reservation.specialRequests')}
                      </p>
                      <p className="text-slate-900">{reservation.specialRequests}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  )
}
