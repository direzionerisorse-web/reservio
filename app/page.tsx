// app/page.tsx
'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { StaticImageData } from 'next/image'
import {
  LayoutDashboard,
  Brain,
  QrCode,
  Map,
  MessageCircle,
  BarChart3,
  Shield,
  Clock,
  Settings,
  Users,
} from 'lucide-react'

import { useRestaurantStore } from '@/lib/store'
import bg1 from './login/_assets/bg-1.jpg'

type Lang = 'it' | 'en' | 'es' | 'fr' | 'de' | 'pt-BR'

const LANG_OPTIONS: Array<{ code: Lang; label: string }> = [
  { code: 'it', label: '🇮🇹 Italiano' },
  { code: 'en', label: '🇬🇧 English' },
  { code: 'es', label: '🇪🇸 Español' },
  { code: 'fr', label: '🇫🇷 Français' },
  { code: 'de', label: '🇩🇪 Deutsch' },
  { code: 'pt-BR', label: '🇧🇷 Português (BR)' },
]

const T = {
  it: {
    navProduct: 'Prodotto',
    navFeatures: 'Funzioni',
    navHow: 'Come funziona',
    navForClients: 'Per i clienti',
    login: 'Accedi',
    demo: 'Richiedi demo',
    heroTitle1: 'Centro di Controllo',
    heroTitle2: 'per il tuo ristorante',
    heroSub:
      'Sala in tempo reale, piantina tavoli, check-in QR, analytics e un Assistente AI che lavora con te. Tutto in un’unica console multi-ristorante.',
    pill1: 'Realtime sala',
    pill2: 'AI Operativa',
    pill3: 'Multi-tenant SaaS',
    h2Features: 'Cosa rende Reservio diverso',
    feat1Title: 'Centro di Controllo (Cockpit)',
    feat1Desc:
      'Una plancia operativa live: occupazione, arrivi, tavoli, code, stato aree e decisioni rapide, basate su dati reali.',
    feat2Title: 'Assistente Reservio AI',
    feat2Desc:
      'Scrivi o parla: crea prenotazioni, apre pagine, risponde allo staff, suggerisce slot disponibili e genera insight in tempo reale.',
    feat3Title: 'Piantina Tavoli PRO',
    feat3Desc:
      'Gestisci tavoli e aree: layout, unioni, capienze, stato (arrivo/occupato/esteso), assegnazioni rapide e vista sala chiara.',
    feat4Title: 'Check-in con QR',
    feat4Desc:
      'Conferma e check-in fluido: QR al cliente, scansione all’ingresso, tracciamento arrivi e migliore gestione dei flussi.',
    feat5Title: 'Clienti + WhatsApp',
    feat5Desc:
      'Database clienti, messaggi, richiami, note e comunicazioni rapide. Automatizza conferme e promemoria.',
    feat6Title: 'Analytics veri',
    feat6Desc:
      'Dati per area, timeline arrivi, canali, saturazione slot, performance e report. Niente “grafici finti”: solo realtà.',
    feat7Title: 'Sicurezza & Ruoli',
    feat7Desc:
      'Multi-tenant con RLS: ogni ristoratore vede solo il suo. Ruoli (owner/admin/manager/staff) e permessi controllati.',
    feat8Title: 'Configurazioni complete',
    feat8Desc:
      'Orari, giorni di chiusura, regole per area, limiti pax per fascia, menu, impostazioni operative per ogni ristorante.',
    h2How: 'Come funziona',
    step1T: '1) Attivi il ristorante',
    step1D: 'Crei aree, orari, regole e la piantina tavoli. Ogni cliente/locale ha le sue impostazioni.',
    step2T: '2) Gestisci la sala',
    step2D: 'Cockpit live + tavoli: check-in, assegnazioni, cambi tavolo, note operative, tutto in tempo reale.',
    step3T: '3) Automatizzi con l’AI',
    step3D: 'L’assistente risponde, crea prenotazioni, suggerisce orari e ti dà stime e report con dati reali.',
    h2Clients: 'E i clienti?',
    clientsD:
      'Ogni ristorante può avere una pagina pubblica dedicata (es. /r/solstitium) con prenotazione self-service, info e richieste. La SaaS resta il centro operativo.',
    ctaTitle: 'Pronto a pilotare la sala in modo serio?',
    ctaSub:
      'Parti con l’accesso operativo e poi abiliti (quando vuoi) la pagina pubblica del ristorante per le prenotazioni autonome.',
    ctaLogin: 'Vai al login',
    ctaDemo: 'Richiedi demo',
    footerNote: 'Reservio © Tutti i diritti riservati.',
  },
  en: {
    navProduct: 'Product',
    navFeatures: 'Features',
    navHow: 'How it works',
    navForClients: 'For customers',
    login: 'Login',
    demo: 'Request demo',
    heroTitle1: 'Control Center',
    heroTitle2: 'for your restaurant',
    heroSub:
      'Real-time floor, table plan, QR check-in, analytics and an AI Assistant that works with you. One multi-restaurant console.',
    pill1: 'Realtime floor',
    pill2: 'Operational AI',
    pill3: 'Multi-tenant SaaS',
    h2Features: 'Why Reservio is different',
    feat1Title: 'Control Center (Cockpit)',
    feat1Desc:
      'Live operations dashboard: occupancy, arrivals, tables, queues, areas status and data-driven decisions.',
    feat2Title: 'Reservio AI Assistant',
    feat2Desc:
      'Type or speak: create reservations, open pages, help staff, suggest available slots and produce real-time insights.',
    feat3Title: 'Pro Table Plan',
    feat3Desc:
      'Manage areas & tables: layouts, merges, capacities, states (arriving/occupied/extended), fast assignments.',
    feat4Title: 'QR Check-in',
    feat4Desc:
      'Smooth confirmation & check-in: QR to the guest, scan at entrance, track arrivals, improve flow.',
    feat5Title: 'Customers + WhatsApp',
    feat5Desc:
      'Customer database, messages, calls, notes and quick communication. Automate confirmations & reminders.',
    feat6Title: 'Real analytics',
    feat6Desc:
      'Area breakdown, arrivals timeline, channels, slot saturation, performance and reports. Real data only.',
    feat7Title: 'Security & Roles',
    feat7Desc:
      'Multi-tenant with RLS: each restaurant sees only its own. Roles and controlled permissions.',
    feat8Title: 'Full configuration',
    feat8Desc:
      'Hours, closing days, area rules, pax limits per slot, menus, operational settings per restaurant.',
    h2How: 'How it works',
    step1T: '1) Setup the restaurant',
    step1D: 'Create areas, hours, rules and the table plan. Each venue has its own settings.',
    step2T: '2) Run the floor',
    step2D: 'Live cockpit + tables: check-in, assignments, moves, notes, real-time operations.',
    step3T: '3) Automate with AI',
    step3D: 'Assistant replies, creates reservations, suggests time slots and generates real reports.',
    h2Clients: 'And customers?',
    clientsD:
      'Each restaurant can have a dedicated public page (e.g. /r/solstitium) with self-booking and requests. The SaaS remains the ops hub.',
    ctaTitle: 'Ready to run your floor properly?',
    ctaSub:
      'Start with the operational access, then enable (anytime) the public booking page for your restaurant.',
    ctaLogin: 'Go to login',
    ctaDemo: 'Request demo',
    footerNote: 'Reservio © All rights reserved.',
  },
} as const

export default function HomePage() {
  const router = useRouter()

  const store = useRestaurantStore() as any
  const storeLang = (store?.language || 'it') as Lang
  const setLanguage = store?.setLanguage as ((l: Lang) => void) | undefined

  const [lang, setLang] = useState<Lang>(storeLang)
  const t = useMemo(() => (lang === 'it' ? T.it : T.en), [lang])

  const bg = bg1 as StaticImageData
  const bgUrl = bg.src

  const applyLang = (l: Lang) => {
    setLang(l)
    if (typeof setLanguage === 'function') setLanguage(l)
  }

  const cards = [
    { icon: LayoutDashboard, title: t.feat1Title, desc: t.feat1Desc },
    { icon: Brain, title: t.feat2Title, desc: t.feat2Desc },
    { icon: Map, title: t.feat3Title, desc: t.feat3Desc },
    { icon: QrCode, title: t.feat4Title, desc: t.feat4Desc },
    { icon: MessageCircle, title: t.feat5Title, desc: t.feat5Desc },
    { icon: BarChart3, title: t.feat6Title, desc: t.feat6Desc },
    { icon: Shield, title: t.feat7Title, desc: t.feat7Desc },
    { icon: Settings, title: t.feat8Title, desc: t.feat8Desc },
  ]

  return (
    <div className="min-h-screen relative text-white overflow-hidden">
      {/* BG */}
      <div
        aria-hidden="true"
        className="fixed inset-0"
        style={{
          backgroundImage: `url(${bgUrl})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          backgroundColor: '#05070b',
        }}
      />
      <div aria-hidden="true" className="fixed inset-0 bg-black/80" />

      {/* top bar */}
      <header className="relative z-10 max-w-6xl mx-auto px-4 pt-5">
        <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-12 w-12 rounded-2xl border border-white/10 bg-white/5 overflow-hidden grid place-items-center shrink-0">
              <div
                className="h-10 w-10 rounded-xl"
                style={{
                  backgroundImage: `url(${bgUrl})`,
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: '50% 48%',
                  backgroundSize: '260%',
                  boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.18)',
                }}
              />
            </div>
            <div className="font-extrabold tracking-wide text-white/95 truncate">Reservio</div>
          </div>

          <nav className="hidden md:flex items-center gap-5 text-sm font-bold text-white/80">
            <a href="#product" className="hover:text-white"> {t.navProduct} </a>
            <a href="#features" className="hover:text-white"> {t.navFeatures} </a>
            <a href="#how" className="hover:text-white"> {t.navHow} </a>
            <a href="#clients" className="hover:text-white"> {t.navForClients} </a>
          </nav>

          <div className="flex items-center gap-2">
            <select
              value={lang}
              onChange={(e) => applyLang(e.target.value as Lang)}
              className="px-3 py-2 rounded-xl bg-black/60 border border-white/10 text-white text-sm font-semibold outline-none"
              aria-label="Language"
            >
              {LANG_OPTIONS.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.label}
                </option>
              ))}
            </select>

            <button
              onClick={() => router.push('/login')}
              className="px-4 py-2 rounded-xl bg-emerald-500/90 font-extrabold text-white"
              type="button"
            >
              {t.login}
            </button>
          </div>
        </div>
      </header>

      {/* content */}
      <main className="relative z-10 max-w-6xl mx-auto px-4 pb-16">
        {/* HERO */}
        <section id="product" className="pt-14 md:pt-16">
          <div className="grid md:grid-cols-2 gap-8 items-start">
            <div>
              <div className="flex flex-wrap gap-2 mb-5">
                <span className="px-3 py-1 rounded-full border border-white/10 bg-white/5 text-xs font-extrabold text-white/85">
                  {t.pill1}
                </span>
                <span className="px-3 py-1 rounded-full border border-white/10 bg-white/5 text-xs font-extrabold text-white/85">
                  {t.pill2}
                </span>
                <span className="px-3 py-1 rounded-full border border-white/10 bg-white/5 text-xs font-extrabold text-white/85">
                  {t.pill3}
                </span>
              </div>

              <h1 className="text-4xl md:text-5xl font-black leading-tight text-white/95">
                {t.heroTitle1}{' '}
                <span className="text-white/85">{t.heroTitle2}</span>
              </h1>

              <p className="mt-5 text-white/70 text-base md:text-lg font-semibold leading-relaxed">
                {t.heroSub}
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => router.push('/login')}
                  className="px-5 py-3 rounded-2xl bg-emerald-500/90 font-black"
                >
                  {t.ctaLogin}
                </button>

                <button
                  type="button"
                  onClick={() => router.push('/login?redirect=%2Fadmin%2Fselect-restaurant')}
                  className="px-5 py-3 rounded-2xl border border-white/12 bg-white/5 font-black"
                >
                  {t.ctaDemo}
                </button>
              </div>

              <div className="mt-6 grid grid-cols-3 gap-3 text-xs text-white/70 font-bold">
                <div className="rounded-xl border border-white/10 bg-black/30 p-3 flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  <span>Live</span>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3 flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  <span>Team</span>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3 flex items-center gap-2">
                  <Shield className="h-4 w-4" />
                  <span>RLS</span>
                </div>
              </div>
            </div>

            {/* “visual” card */}
            <div className="relative">
              <div className="rounded-3xl border border-white/10 bg-black/35 backdrop-blur-xl p-6 overflow-hidden">
                <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
                  <div
                    className="absolute -right-10 -top-10 h-72 w-72 rounded-full bg-white/10"
                    style={{ filter: 'blur(40px)' }}
                  />
                  <div
                    className="absolute -left-16 bottom-0 h-72 w-72 rounded-full bg-emerald-400/10"
                    style={{ filter: 'blur(55px)' }}
                  />
                </div>

                <div className="relative">
                  <div className="text-sm font-extrabold text-white/85">
                    Reservio
                    <span className="text-white/55"> • </span>
                    Centro di Controllo
                  </div>

                  <div className="mt-4 grid gap-3">
                    <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
                      <div className="text-xs font-black text-white/70">Realtime</div>
                      <div className="mt-1 text-lg font-black text-white/90">
                        Occupazione, arrivi, tavoli, code
                      </div>
                      <div className="mt-2 text-xs text-white/60 font-semibold">
                        Un’unica vista operativa, zero caos.
                      </div>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
                      <div className="text-xs font-black text-white/70">Assistente AI</div>
                      <div className="mt-1 text-lg font-black text-white/90">
                        “Aggiungi prenotazione domani 20:30…”
                      </div>
                      <div className="mt-2 text-xs text-white/60 font-semibold">
                        E lui la crea, suggerisce slot e apre le pagine giuste.
                      </div>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
                      <div className="text-xs font-black text-white/70">Piantina Tavoli</div>
                      <div className="mt-1 text-lg font-black text-white/90">
                        Layout, stati, unioni, capienze
                      </div>
                      <div className="mt-2 text-xs text-white/60 font-semibold">
                        Sala sempre leggibile, anche nei picchi.
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 text-xs text-white/55 font-semibold">
                    Nota: la prenotazione self-service per i clienti vive su pagine pubbliche per ristorante (/r/[slug]).
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section id="features" className="pt-14">
          <h2 className="text-2xl md:text-3xl font-black text-white/95">{t.h2Features}</h2>
          <p className="mt-3 text-white/65 font-semibold max-w-3xl">
            Qui non vendiamo “un gestionale”. Vendiamo controllo reale della sala, automazione e dati che contano.
          </p>

          <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map((c) => {
              const Icon = c.icon
              return (
                <div
                  key={c.title}
                  className="rounded-2xl border border-white/10 bg-black/35 backdrop-blur-xl p-4"
                >
                  <div className="h-10 w-10 rounded-2xl border border-white/10 bg-white/5 grid place-items-center">
                    <Icon className="h-5 w-5 text-white/85" />
                  </div>
                  <div className="mt-3 font-extrabold text-white/90">{c.title}</div>
                  <div className="mt-2 text-sm text-white/65 font-semibold leading-relaxed">{c.desc}</div>
                </div>
              )
            })}
          </div>
        </section>

        {/* HOW */}
        <section id="how" className="pt-14">
          <h2 className="text-2xl md:text-3xl font-black text-white/95">{t.h2How}</h2>

          <div className="mt-6 grid md:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-white/10 bg-black/35 backdrop-blur-xl p-5">
              <div className="text-sm font-black text-white/85">{t.step1T}</div>
              <div className="mt-2 text-white/65 font-semibold">{t.step1D}</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 backdrop-blur-xl p-5">
              <div className="text-sm font-black text-white/85">{t.step2T}</div>
              <div className="mt-2 text-white/65 font-semibold">{t.step2D}</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 backdrop-blur-xl p-5">
              <div className="text-sm font-black text-white/85">{t.step3T}</div>
              <div className="mt-2 text-white/65 font-semibold">{t.step3D}</div>
            </div>
          </div>
        </section>

        {/* CLIENTS */}
        <section id="clients" className="pt-14">
          <h2 className="text-2xl md:text-3xl font-black text-white/95">{t.h2Clients}</h2>
          <div className="mt-3 text-white/65 font-semibold max-w-3xl">{t.clientsD}</div>

          <div className="mt-6 rounded-3xl border border-white/10 bg-black/35 backdrop-blur-xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="text-xl font-black text-white/95">{t.ctaTitle}</div>
              <div className="mt-2 text-white/65 font-semibold max-w-2xl">{t.ctaSub}</div>
            </div>
            <div className="flex gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => router.push('/login')}
                className="px-5 py-3 rounded-2xl bg-emerald-500/90 font-black"
              >
                {t.ctaLogin}
              </button>
              <button
                type="button"
                onClick={() => router.push('/login?redirect=%2Fadmin%2Fselect-restaurant')}
                className="px-5 py-3 rounded-2xl border border-white/12 bg-white/5 font-black"
              >
                {t.ctaDemo}
              </button>
            </div>
          </div>
        </section>

        <footer className="pt-14 text-center text-xs text-white/45 font-semibold">
          {t.footerNote}
        </footer>
      </main>
    </div>
  )
}
