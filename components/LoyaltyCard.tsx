"use client";

import { useRestaurantStore } from "@/lib/store";
import { t } from "@/lib/locales";

export default function LoyaltyCard() {
  const { language, user } = useRestaurantStore();

  if (!user) {
    return (
      <div className="max-w-sm mx-auto bg-white rounded-lg shadow-lg p-6 text-center">
        <p className="text-slate-600">
          {language === "it"
            ? "Accedi per vedere la tua carta"
            : "Login to see your card"}
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-sm mx-auto bg-white rounded-xl shadow-lg p-6 text-center">
      <h2 className="text-xl font-bold text-slate-800 mb-2">
        {t(language, "loyalty.title")}
      </h2>
      <p className="text-slate-600 mb-4">
        Il sistema fedeltà non è ancora attivo.
      </p>

      <div className="bg-slate-100 rounded-lg p-4 text-sm text-slate-700">
        Utente: <b>{user.name}</b>
      </div>
    </div>
  );
}
