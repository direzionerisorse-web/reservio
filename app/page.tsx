'use client'

import Navigation from '@/components/Navigation'
import ReservationForm from '@/components/ReservationForm'
import { useRestaurantStore } from '@/lib/store'

export default function Home() {
  const { language } = useRestaurantStore()

  return (
    <>
      <Navigation />
      
      <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
        {/* Hero Section */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-16">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            {/* Left Content */}
            <div>
              <h1 className="text-5xl font-bold text-slate-900 mb-6">
                {language === 'it' ? 'Prenota il tuo tavolo' : 'Book Your Table'}
              </h1>
              <p className="text-xl text-slate-600 mb-8">
                {language === 'it' 
                  ? 'Esperienza di prenotazione semplice e veloce. Gestisci le tue prenotazioni, guadagna punti fedeltà e accedi a offerte esclusive.'
                  : 'Simple and fast booking experience. Manage your reservations, earn loyalty points and access exclusive offers.'}
              </p>
              
              <div className="space-y-4">
                <div className="flex items-center space-x-4">
                  <span className="text-3xl">⚡</span>
                  <span className="text-slate-700">{language === 'it' ? 'Prenotazione istantanea' : 'Instant booking'}</span>
                </div>
                <div className="flex items-center space-x-4">
                  <span className="text-3xl">🎁</span>
                  <span className="text-slate-700">{language === 'it' ? 'Punti fedeltà' : 'Loyalty points'}</span>
                </div>
                <div className="flex items-center space-x-4">
                  <span className="text-3xl">📱</span>
                  <span className="text-slate-700">{language === 'it' ? 'QR Code check-in' : 'QR Code check-in'}</span>
                </div>
              </div>
            </div>

            {/* Right - Form */}
            <div>
              <ReservationForm />
            </div>
          </div>
        </div>

        {/* Features Section */}
        <div className="bg-white py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className="text-3xl font-bold text-center text-slate-900 mb-12">
              {language === 'it' ? 'Perché Reservio?' : 'Why Reservio?'}
            </h2>

            <div className="grid md:grid-cols-3 gap-8">
              <div className="p-6 bg-teal-50 rounded-lg border border-teal-200">
                <div className="text-4xl mb-4">🎯</div>
                <h3 className="text-xl font-bold mb-2">{language === 'it' ? 'Facile' : 'Easy'}</h3>
                <p className="text-slate-600">
                  {language === 'it' 
                    ? 'Interfaccia intuitiva e semplice da usare'
                    : 'Intuitive and easy-to-use interface'}
                </p>
              </div>

              <div className="p-6 bg-blue-50 rounded-lg border border-blue-200">
                <div className="text-4xl mb-4">🔒</div>
                <h3 className="text-xl font-bold mb-2">{language === 'it' ? 'Sicuro' : 'Secure'}</h3>
                <p className="text-slate-600">
                  {language === 'it'
                    ? 'I tuoi dati sono protetti e crittografati'
                    : 'Your data is protected and encrypted'}
                </p>
              </div>

              <div className="p-6 bg-purple-50 rounded-lg border border-purple-200">
                <div className="text-4xl mb-4">⚙️</div>
                <h3 className="text-xl font-bold mb-2">{language === 'it' ? 'Affidabile' : 'Reliable'}</h3>
                <p className="text-slate-600">
                  {language === 'it'
                    ? 'Disponibile 24/7 con supporto dedicato'
                    : 'Available 24/7 with dedicated support'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  )
}
