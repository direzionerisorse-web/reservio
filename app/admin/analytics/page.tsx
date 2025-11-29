'use client'

import React from "react";

export default function AnalyticsPage() {
  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold mb-6">
        📊 Analytics – Dashboard Statistiche
      </h1>

      <p className="text-slate-400 mb-6">
        Questa pagina è ora attiva. A breve qui inseriremo:
      </p>

      <ul className="list-disc ml-6 text-slate-300">
        <li>Occupazione tavoli in tempo reale</li>
        <li>Tempo medio permanenza tavoli</li>
        <li>Indice rotazione tavoli</li>
        <li>% coperti per fascia oraria</li>
        <li>Heatmap delle aree più usate</li>
        <li>Statistiche giornaliere & mensili</li>
      </ul>

      <div className="mt-10 p-6 bg-slate-900 border border-slate-700 rounded-xl text-slate-200">
        🚀 Pagina pronta.  
        Ora possiamo inserire tutta la dashboard futuristica.
      </div>
    </div>
  );
}
