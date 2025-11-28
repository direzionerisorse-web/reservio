'use client'

import { useRestaurantStore } from '@/lib/store'
import { t } from '@/lib/locales'

export default function LoyaltyCard() {
  const { language, user } = useRestaurantStore()

  // Non avendo loyalty nello store, disattiviamo la card e mostriamo solo l’info
  if (!user) {
    return (
      <div className="max-w-sm mx-auto bg-white rounded-lg shadow-lg p-6 text-center">
        <p className="text-slate-600">
          {language === 'it'
            ? 'Accedi per vedere la tua carta'
            : 'Login to see your card'}
        </p>
      </div>
    )
  }

  // Layout mantenuto ma con placeholder neutri
  const placeholderLoyalty = {
    tier: 'bronze',
    points: 0,
    referralCode: '—',
    vouchers: [],
    referrals: 0
  }

  const tierColors: Record<string, string> = {
    bronze: 'from-orange-400 to-orange-600',
    silver: 'from-gray-300 to-gray-500',
    gold: 'from-yellow-400 to-yellow-600',
    platinum: 'from-blue-300 to-blue-600'
  }

  const tierEmoji: Record<string, string> = {
    bronze: '🥉',
    silver: '🥈',
    gold: '🥇',
    platinum: '👑'
  }

  const loyalty = placeholderLoyalty
  const colorClass = tierColors[loyalty.tier] || 'from-slate-400 to-slate-600'
  const emoji = tierEmoji[loyalty.tier] || '⭐'

  return (
    <div className="max-w-sm mx-auto">
      {/* Main Card */}
      <div className={`bg-gradient-to-br ${colorClass} rounded-2xl shadow-2xl p-8 text-white mb-6`}>
        <div className="flex justify-between items-start mb-8">
          <div>
            <p className="text-sm opacity-80">{t(language, 'loyalty.title')}</p>
            <p className="text-3xl font-bold">{user.name}</p>
          </div>
          <span className="text-4xl">{emoji}</span>
        </div>

        <div className="mb-8">
          <div className="flex justify-between mb-2">
            <span className="text-sm opacity-80">{t(language, 'loyalty.points')}</span>
            <span className="font-bold">{loyalty.points} pts</span>
          </div>
          <div className="w-full bg-black bg-opacity-20 rounded-full h-2">
            <div className="bg-white rounded-full h-2" style={{ width: `0%` }} />
          </div>
        </div>

        <div>
          <p className="text-xs opacity-80 mb-1">{t(language, 'loyalty.referral')}</p>
          <p className="text-lg font-mono font-bold">{loyalty.referralCode}</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-slate-100 rounded-lg p-4 text-center">
          <p className="text-2xl font-bold text-teal-600">{loyalty.points}</p>
          <p className="text-xs text-slate-600">{t(language, 'loyalty.points')}</p>
        </div>
        <div className="bg-slate-100 rounded-lg p-4 text-center">
          <p className="text-2xl font-bold text-teal-600">{loyalty.vouchers.length}</p>
          <p className="text-xs text-slate-600">{t(language, 'loyalty.vouchers')}</p>
        </div>
        <div className="bg-slate-100 rounded-lg p-4 text-center">
          <p className="text-2xl font-bold text-teal-600">{loyalty.referrals}</p>
          <p className="text-xs text-slate-600">
            {language === 'it' ? 'Referral' : 'Referrals'}
          </p>
        </div>
      </div>
    </div>
  )
}
