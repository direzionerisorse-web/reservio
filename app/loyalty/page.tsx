"use client";

import Navigation from "@/components/Navigation";
import { useRestaurantStore } from "@/lib/store";
import { t } from "@/lib/locales";
import { useState } from "react";

export default function LoyaltyPage() {
  const { language, user } = useRestaurantStore();
  const [copied, setCopied] = useState(false);

  // Dati mock - carica subito
  const loyaltyData = {
    points: 1250,
    tier: "gold",
    nextTier: "platinum",
    pointsToNextTier: 750,
    referralCode: user?.id
      ? `REF-${user.id.slice(0, 8).toUpperCase()}`
      : "REF-XXXXXX",
    referrals: 3,
    vouchers: [
      { id: 1, code: "WELCOME20", discount: "20%", expiry: "2025-12-31" },
      { id: 2, code: "LOYALTY10", discount: "€10", expiry: "2025-12-25" },
      { id: 3, code: "BIRTHDAY50", discount: "50%", expiry: "2025-12-15" },
    ],
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(loyaltyData.referralCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getTierColor = (tier: string) => {
    switch (tier) {
      case "bronze":
        return "from-yellow-600 to-yellow-400";
      case "silver":
        return "from-gray-400 to-gray-300";
      case "gold":
        return "from-yellow-500 to-yellow-300";
      case "platinum":
        return "from-purple-600 to-purple-400";
      default:
        return "from-slate-400 to-slate-300";
    }
  };

  return (
    <>
      <Navigation />

      <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-2">
            {t(language, "nav.loyalty")}
          </h1>
          <p className="text-slate-600 mb-8">
            {language === "it"
              ? "Accumula punti e goditi vantaggi esclusivi"
              : "Earn points and enjoy exclusive benefits"}
          </p>

          {/* Tier Card */}
          <div
            className={`bg-gradient-to-r ${getTierColor(loyaltyData.tier)} rounded-lg shadow-xl p-8 text-white mb-8`}
          >
            <div className="flex justify-between items-center">
              <div>
                <p className="text-sm opacity-90 mb-2">
                  {language === "it" ? "Livello Attuale" : "Current Tier"}
                </p>
                <h2 className="text-4xl font-bold capitalize mb-2">
                  {loyaltyData.tier}
                </h2>
                <p className="text-sm opacity-90">
                  {loyaltyData.points.toLocaleString()}{" "}
                  {language === "it" ? "punti" : "points"}
                </p>
              </div>
              <div className="text-6xl">👑</div>
            </div>
          </div>

          {/* Progress to Next Tier */}
          <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
            <p className="text-sm font-semibold text-slate-900 mb-4">
              {language === "it" ? "Prossimo Livello:" : "Next Tier:"}{" "}
              <span className="capitalize">{loyaltyData.nextTier}</span>
            </p>
            <div className="w-full bg-slate-200 rounded-full h-4 mb-2">
              <div
                className="h-4 bg-gradient-to-r from-teal-500 to-teal-600 rounded-full transition-all"
                style={{
                  width: `${(loyaltyData.points / (loyaltyData.points + loyaltyData.pointsToNextTier)) * 100}%`,
                }}
              ></div>
            </div>
            <p className="text-sm text-slate-600">
              {loyaltyData.pointsToNextTier}{" "}
              {language === "it" ? "punti rimanenti" : "points remaining"}
            </p>
          </div>

          {/* Referral Code */}
          <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
            <h3 className="text-xl font-bold text-slate-900 mb-4">
              {language === "it"
                ? "Condividi il Tuo Codice"
                : "Share Your Code"}
            </h3>
            <div className="flex gap-4">
              <div className="flex-1">
                <input
                  type="text"
                  value={loyaltyData.referralCode}
                  readOnly
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg bg-slate-50 font-mono"
                />
              </div>
              <button
                onClick={handleCopyCode}
                className="bg-teal-600 hover:bg-teal-700 text-white px-6 py-3 rounded-lg font-semibold transition-colors"
              >
                {copied ? "✓" : language === "it" ? "Copia" : "Copy"}
              </button>
            </div>
            <p className="text-sm text-slate-600 mt-3">
              {language === "it"
                ? `${loyaltyData.referrals} amici hanno usato il tuo codice`
                : `${loyaltyData.referrals} friends used your code`}
            </p>
          </div>

          {/* Vouchers */}
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h3 className="text-xl font-bold text-slate-900 mb-4">
              {language === "it" ? "Buoni Disponibili" : "Available Vouchers"}
            </h3>
            <div className="grid md:grid-cols-3 gap-4">
              {loyaltyData.vouchers.map((voucher) => (
                <div
                  key={voucher.id}
                  className="border-2 border-dashed border-teal-300 rounded-lg p-4"
                >
                  <div className="text-3xl font-bold text-teal-600 mb-2">
                    {voucher.discount}
                  </div>
                  <p className="text-sm font-mono text-slate-900 mb-3">
                    {voucher.code}
                  </p>
                  <p className="text-xs text-slate-500 mb-3">
                    {language === "it" ? "Scade il:" : "Expires:"}{" "}
                    {voucher.expiry}
                  </p>
                  <button className="w-full bg-teal-600 hover:bg-teal-700 text-white py-2 rounded font-semibold text-sm transition-colors">
                    {language === "it" ? "Usa" : "Use"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
