// app/admin/demo-design/page.tsx
// Demo Page per testare i nuovi colori RESERVIO

"use client";

import {
  Calendar,
  Users,
  CheckCircle,
  AlertCircle,
  Clock,
  Zap,
  Leaf,
  Star,
} from "lucide-react";

export default function DesignDemo() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-neutral-50 via-primary-50 to-neutral-50 dark:from-neutral-900 dark:via-primary-950 dark:to-neutral-950 p-8">
      {/* SEZIONE 1: HEADER CON GRADIENT */}
      <div className="mb-12">
        <h1 className="text-5xl font-bold bg-gradient-to-r from-primary-600 to-secondary-500 dark:from-primary-400 dark:to-secondary-400 bg-clip-text text-transparent mb-2">
          🎨 RESERVIO Design System
        </h1>
        <p className="text-lg text-neutral-600 dark:text-neutral-400">
          Colori moderni, futuristici ed eleganti - Identità unica
        </p>
      </div>

      {/* SEZIONE 2: PALETTE COLORI */}
      <div className="mb-12">
        <h2 className="text-2xl font-bold text-neutral-900 dark:text-white mb-6">
          Palette Colori
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {/* PRIMARY - VIOLA */}
          <div className="space-y-2">
            <div className="h-32 rounded-2xl bg-gradient-to-br from-primary-100 to-primary-200 dark:from-primary-900 dark:to-primary-800 border-2 border-primary-300 dark:border-primary-700 flex items-center justify-center">
              <Zap className="w-8 h-8 text-primary-600 dark:text-primary-400" />
            </div>
            <p className="font-semibold text-neutral-900 dark:text-white">
              Primary
            </p>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              #9c6eff
            </p>
            <p className="text-xs text-neutral-500">Viola-Indaco Signature</p>
          </div>

          {/* SECONDARY - TEAL */}
          <div className="space-y-2">
            <div className="h-32 rounded-2xl bg-gradient-to-br from-secondary-100 to-secondary-200 dark:from-secondary-900 dark:to-secondary-800 border-2 border-secondary-300 dark:border-secondary-700 flex items-center justify-center">
              <Leaf className="w-8 h-8 text-secondary-600 dark:text-secondary-400" />
            </div>
            <p className="font-semibold text-neutral-900 dark:text-white">
              Secondary
            </p>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              #20dab3
            </p>
            <p className="text-xs text-neutral-500">Teal Moderno</p>
          </div>

          {/* ACCENT - ORO */}
          <div className="space-y-2">
            <div className="h-32 rounded-2xl bg-gradient-to-br from-accent-100 to-accent-200 dark:from-accent-900 dark:to-accent-800 border-2 border-accent-300 dark:border-accent-700 flex items-center justify-center">
              <Star className="w-8 h-8 text-accent-600 dark:text-accent-400" />
            </div>
            <p className="font-semibold text-neutral-900 dark:text-white">
              Accent
            </p>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              #eab333
            </p>
            <p className="text-xs text-neutral-500">Oro Elegante</p>
          </div>

          {/* NEUTRAL */}
          <div className="space-y-2">
            <div className="h-32 rounded-2xl bg-gradient-to-br from-neutral-200 to-neutral-300 dark:from-neutral-700 dark:to-neutral-600 border-2 border-neutral-400 dark:border-neutral-600 flex items-center justify-center">
              <div className="w-8 h-8 bg-neutral-400 dark:bg-neutral-500 rounded-lg" />
            </div>
            <p className="font-semibold text-neutral-900 dark:text-white">
              Neutral
            </p>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Sfumature
            </p>
            <p className="text-xs text-neutral-500">Background & Text</p>
          </div>
        </div>
      </div>

      {/* SEZIONE 3: STAT CARDS */}
      <div className="mb-12">
        <h2 className="text-2xl font-bold text-neutral-900 dark:text-white mb-6">
          Dashboard Stats Cards
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* PRIMARY CARD */}
          <div className="rounded-2xl p-6 bg-gradient-to-br from-primary-50 to-primary-100 dark:from-primary-900/40 dark:to-primary-800/40 border border-primary-200 dark:border-primary-700 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                  Prenotazioni Oggi
                </p>
                <p className="text-3xl font-bold text-primary-600 dark:text-primary-400">
                  12
                </p>
              </div>
              <div className="p-3 rounded-xl bg-primary-200 dark:bg-primary-700/50">
                <Calendar className="w-6 h-6 text-primary-600 dark:text-primary-400" />
              </div>
            </div>
          </div>

          {/* SECONDARY CARD */}
          <div className="rounded-2xl p-6 bg-gradient-to-br from-secondary-50 to-secondary-100 dark:from-secondary-900/40 dark:to-secondary-800/40 border border-secondary-200 dark:border-secondary-700 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                  Persone
                </p>
                <p className="text-3xl font-bold text-secondary-600 dark:text-secondary-400">
                  48
                </p>
              </div>
              <div className="p-3 rounded-xl bg-secondary-200 dark:bg-secondary-700/50">
                <Users className="w-6 h-6 text-secondary-600 dark:text-secondary-400" />
              </div>
            </div>
          </div>

          {/* SUCCESS CARD */}
          <div className="rounded-2xl p-6 bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/40 dark:to-green-800/40 border border-green-200 dark:border-green-700 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                  Confermate
                </p>
                <p className="text-3xl font-bold text-green-600 dark:text-green-400">
                  10
                </p>
              </div>
              <div className="p-3 rounded-xl bg-green-200 dark:bg-green-700/50">
                <CheckCircle className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </div>

          {/* WARNING CARD */}
          <div className="rounded-2xl p-6 bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-900/40 dark:to-amber-800/40 border border-amber-200 dark:border-amber-700 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                  In Attesa
                </p>
                <p className="text-3xl font-bold text-amber-600 dark:text-amber-400">
                  2
                </p>
              </div>
              <div className="p-3 rounded-xl bg-amber-200 dark:bg-amber-700/50">
                <Clock className="w-6 h-6 text-amber-600 dark:text-amber-400" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SEZIONE 4: RESERVATION CARDS */}
      <div className="mb-12">
        <h2 className="text-2xl font-bold text-neutral-900 dark:text-white mb-6">
          Reservation Cards
        </h2>

        <div className="space-y-4 max-w-2xl">
          {/* CARD 1 - CONFIRMED */}
          <div className="group rounded-2xl border border-neutral-200 dark:border-neutral-700 overflow-hidden transition-all hover:shadow-lg">
            <div className="absolute inset-0 bg-gradient-to-r from-primary-500/5 to-secondary-500/5 dark:from-primary-500/10 dark:to-secondary-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />

            <div className="relative bg-white dark:bg-neutral-800 p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">
                    Marco Rossi
                  </h3>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    ID: #2024-001
                  </p>
                </div>
                <div className="flex items-center gap-2 px-4 py-2 rounded-full font-medium text-sm bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">
                  <CheckCircle className="w-4 h-4" />
                  Confermata
                </div>
              </div>

              <div className="flex flex-wrap gap-4 mb-4">
                <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                  <Calendar className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                  24 Nov 2025
                </div>
                <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                  <Clock className="w-4 h-4 text-secondary-600 dark:text-secondary-400" />
                  19:00
                </div>
                <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                  <Users className="w-4 h-4 text-accent-600 dark:text-accent-400" />
                  4 persone
                </div>
              </div>

              <div className="flex gap-3">
                <button className="px-4 py-2 rounded-lg bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 text-white font-medium text-sm transition-all shadow-sm hover:shadow-md">
                  Dettagli
                </button>
                <button className="px-4 py-2 rounded-lg bg-gradient-to-r from-secondary-600 to-secondary-700 hover:from-secondary-700 hover:to-secondary-800 text-white font-medium text-sm transition-all shadow-sm hover:shadow-md">
                  QR Check-in
                </button>
              </div>
            </div>
          </div>

          {/* CARD 2 - PENDING */}
          <div className="group rounded-2xl border border-neutral-200 dark:border-neutral-700 overflow-hidden transition-all hover:shadow-lg">
            <div className="absolute inset-0 bg-gradient-to-r from-primary-500/5 to-secondary-500/5 dark:from-primary-500/10 dark:to-secondary-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />

            <div className="relative bg-white dark:bg-neutral-800 p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">
                    Sofia Bianchi
                  </h3>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    ID: #2024-002
                  </p>
                </div>
                <div className="flex items-center gap-2 px-4 py-2 rounded-full font-medium text-sm bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400">
                  <AlertCircle className="w-4 h-4" />
                  In Attesa
                </div>
              </div>

              <div className="flex flex-wrap gap-4 mb-4">
                <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                  <Calendar className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                  24 Nov 2025
                </div>
                <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                  <Clock className="w-4 h-4 text-secondary-600 dark:text-secondary-400" />
                  20:30
                </div>
                <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                  <Users className="w-4 h-4 text-accent-600 dark:text-accent-400" />
                  2 persone
                </div>
              </div>

              <div className="flex gap-3">
                <button className="px-4 py-2 rounded-lg bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 text-white font-medium text-sm transition-all shadow-sm hover:shadow-md">
                  Conferma
                </button>
                <button className="px-4 py-2 rounded-lg bg-neutral-200 dark:bg-neutral-700 hover:bg-neutral-300 dark:hover:bg-neutral-600 text-neutral-900 dark:text-white font-medium text-sm transition-all shadow-sm">
                  Rifiuta
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SEZIONE 5: BUTTONS SHOWCASE */}
      <div className="mb-12">
        <h2 className="text-2xl font-bold text-neutral-900 dark:text-white mb-6">
          Interactive Elements
        </h2>

        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400 mb-3">
              Primary Buttons
            </p>
            <div className="flex flex-wrap gap-3">
              <button className="px-6 py-3 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-medium transition-all shadow-sm hover:shadow-md">
                Primary Button
              </button>
              <button className="px-6 py-3 rounded-lg bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400 font-medium border border-primary-200 dark:border-primary-700 hover:bg-primary-200 dark:hover:bg-primary-800/50 transition-all">
                Secondary Primary
              </button>
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400 mb-3">
              Secondary Buttons
            </p>
            <div className="flex flex-wrap gap-3">
              <button className="px-6 py-3 rounded-lg bg-secondary-600 hover:bg-secondary-700 text-white font-medium transition-all shadow-sm hover:shadow-md">
                Secondary Button
              </button>
              <button className="px-6 py-3 rounded-lg bg-secondary-100 dark:bg-secondary-900/30 text-secondary-700 dark:text-secondary-400 font-medium border border-secondary-200 dark:border-secondary-700 hover:bg-secondary-200 dark:hover:bg-secondary-800/50 transition-all">
                Secondary Light
              </button>
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400 mb-3">
              Accent Buttons
            </p>
            <div className="flex flex-wrap gap-3">
              <button className="px-6 py-3 rounded-lg bg-accent-600 hover:bg-accent-700 text-white font-medium transition-all shadow-sm hover:shadow-md">
                Accent Button
              </button>
              <button className="px-6 py-3 rounded-lg bg-accent-100 dark:bg-accent-900/30 text-accent-700 dark:text-accent-400 font-medium border border-accent-200 dark:border-accent-700 hover:bg-accent-200 dark:hover:bg-accent-800/50 transition-all">
                Accent Light
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SEZIONE 6: GRADIENTI */}
      <div className="mb-12">
        <h2 className="text-2xl font-bold text-neutral-900 dark:text-white mb-6">
          Gradient Examples
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-40 rounded-2xl bg-gradient-to-r from-primary-600 to-secondary-500 shadow-lg flex items-center justify-center">
            <p className="text-white font-semibold text-lg">
              Primary → Secondary
            </p>
          </div>
          <div className="h-40 rounded-2xl bg-gradient-to-br from-accent-500 to-primary-600 shadow-lg flex items-center justify-center">
            <p className="text-white font-semibold text-lg">Accent → Primary</p>
          </div>
        </div>
      </div>

      {/* INFO BOX */}
      <div className="rounded-2xl border-2 border-primary-200 dark:border-primary-700 bg-primary-50 dark:bg-primary-900/20 p-6">
        <h3 className="text-lg font-semibold text-primary-900 dark:text-primary-100 mb-2">
          ✨ Design System
        </h3>
        <p className="text-primary-800 dark:text-primary-300">
          Questo è il nuovo design RESERVIO. Colori unici (Viola #9c6eff, Teal
          #20dab3, Oro #eab333), moderne, futuristiche e eleganti. Perfetto per
          un'app premium di ristorazione con identità unica.
        </p>
      </div>
    </div>
  );
}
