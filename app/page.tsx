'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

// Dizionario di traduzioni
const translations = {
  it: {
    back: "Indietro",
    bookTitle: "Prenota il tuo tavolo",
    subtitle: "Esperienza di prenotazione semplice e veloce. Gestisci le tue prenotazioni, guadagna punti fedeltà e accedi a offerte esclusive.",
    why: "Perché Reservio?",
    easy: "Facile",
    easyDesc: "Interfaccia intuitiva e semplice da usare",
    secure: "Sicuro",
    secureDesc: "I tuoi dati sono protetti e crittografati",
    reliable: "Affidabile",
    reliableDesc: "Disponibile 24/7 con supporto dedicato",
  },
  en: {
    back: "Back",
    bookTitle: "Book Your Table",
    subtitle: "Simple and fast booking experience. Manage your reservations, earn loyalty points and access exclusive offers.",
    why: "Why Reservio?",
    easy: "Easy",
    easyDesc: "Intuitive and easy-to-use interface",
    secure: "Secure",
    secureDesc: "Your data is protected and encrypted",
    reliable: "Reliable",
    reliableDesc: "Available 24/7 with dedicated support",
  },
  de: {
    back: "Zurück",
    bookTitle: "Reservieren Sie Ihren Tisch",
    subtitle: "Schnelle und einfache Buchung. Verwalten Sie Ihre Reservierungen, sammeln Sie Treuepunkte und profitieren Sie von exklusiven Angeboten.",
    why: "Warum Reservio?",
    easy: "Einfach",
    easyDesc: "Intuitive und benutzerfreundliche Oberfläche",
    secure: "Sicher",
    secureDesc: "Ihre Daten sind geschützt und verschlüsselt",
    reliable: "Zuverlässig",
    reliableDesc: "24/7 verfügbar mit persönlichem Support",
  },
  fr: {
    back: "Retour",
    bookTitle: "Réservez votre table",
    subtitle: "Expérience de réservation simple et rapide. Gérez vos réservations, gagnez des points de fidélité et accédez à des offres exclusives.",
    why: "Pourquoi Reservio?",
    easy: "Facile",
    easyDesc: "Interface intuitive et facile à utiliser",
    secure: "Sûr",
    secureDesc: "Vos données sont protégées et cryptées",
    reliable: "Fiable",
    reliableDesc: "Disponible 24/7 avec un support dédié",
  },
  es: {
    back: "Volver",
    bookTitle: "Reserva tu mesa",
    subtitle: "Experiencia de reserva simple y rápida. Administra tus reservas, gana puntos de fidelidad y accede a ofertas exclusivas.",
    why: "¿Por qué Reservio?",
    easy: "Fácil",
    easyDesc: "Interfaz intuitiva y fácil de usar",
    secure: "Seguro",
    secureDesc: "Tus datos están protegidos y cifrados",
    reliable: "Fiable",
    reliableDesc: "Disponible 24/7 con soporte dedicado",
  },
}

type Lang = keyof typeof translations

export default function Page() {
  const [language, setLanguage] = useState<Lang>('it')
  const t = translations[language]
  const router = useRouter()

  return (
    <main className="max-w-2xl mx-auto px-6 py-10 space-y-8">
      {/* Lingua & Back bar */}
      <div className="flex justify-between items-center mb-4 gap-2">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-1 px-3 py-2 rounded-lg bg-white/10 hover:bg-primary-700 transition text-neutral-200 font-semibold"
        >
          <ArrowLeft className="w-5 h-5" />
          {t.back}
        </button>
        {/* Select Lingua */}
        <select
          value={language}
          onChange={e => setLanguage(e.target.value as Lang)}
          className="px-2 py-2 rounded-lg bg-black/70 border border-white/10 text-white text-sm"
        >
          <option value="it">Italiano</option>
          <option value="en">English</option>
          <option value="de">Deutsch</option>
          <option value="fr">Français</option>
          <option value="es">Español</option>
        </select>
      </div>
      <h1 className="text-3xl font-bold text-primary-400 mb-4">{t.bookTitle}</h1>
      <p className="text-lg text-neutral-300 mb-6">{t.subtitle}</p>
      <section className="space-y-6 mt-2">
        <h2 className="text-xl font-semibold text-secondary-300">{t.why}</h2>
        <div className="grid gap-6">
          <div className="bg-gradient-to-tr from-primary-700 to-secondary-800 rounded-xl p-5 shadow">
            <h3 className="text-lg font-bold text-secondary-400 mb-1">{t.easy}</h3>
            <p className="text-neutral-100">{t.easyDesc}</p>
          </div>
          <div className="bg-gradient-to-tr from-green-700 to-green-900 rounded-xl p-5 shadow">
            <h3 className="text-lg font-bold text-green-400 mb-1">{t.secure}</h3>
            <p className="text-neutral-100">{t.secureDesc}</p>
          </div>
          <div className="bg-gradient-to-tr from-blue-700 to-blue-900 rounded-xl p-5 shadow">
            <h3 className="text-lg font-bold text-blue-400 mb-1">{t.reliable}</h3>
            <p className="text-neutral-100">{t.reliableDesc}</p>
          </div>
        </div>
      </section>
    </main>
  )
}
