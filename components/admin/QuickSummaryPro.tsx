"use client";

import { ReactNode } from "react";
import { Activity, Clock, Users, Layers, Ban, Store } from "lucide-react";

function StatPill({
  icon,
  label,
  value,
  accent = "bg-white/10",
}: {
  icon: ReactNode;
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-white/10 ${accent} p-3 backdrop-blur-xl`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-black/25 border border-white/10 flex items-center justify-center">
            {icon}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-white/55 font-semibold truncate">
              {label}
            </p>
            <p className="text-sm font-bold text-white truncate">{value}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function QuickSummaryPro({
  restaurantName,
  slug,
  globalCap,
  stepMin,
  totalSlots,
  dedicatedSlots,
  closuresLabel,
}: {
  restaurantName: string;
  slug: string;
  globalCap: number;
  stepMin: number;
  totalSlots: number;
  dedicatedSlots: number;
  closuresLabel: string;
}) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-2xl p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white/60 tracking-wider uppercase">
            Riepilogo operativo
          </p>
          <h3 className="text-lg font-extrabold text-white mt-1">
            Controllo rapido{" "}
            <span className="text-white/50">Orari & Chiusure</span>
          </h3>
          <p className="text-sm text-white/55 mt-1">
            Stato sintetico, zero fronzoli. Tutto quello che serve, subito.
          </p>
        </div>

        <div className="px-3 py-1.5 rounded-2xl bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 border border-white/10 text-white/80 text-xs font-semibold">
          READY
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        <StatPill
          icon={<Store className="w-4 h-4 text-white/75" />}
          label="Locale"
          value={`${restaurantName}  •  /r/${slug}`}
          accent="bg-gradient-to-r from-primary-600/15 to-secondary-600/15"
        />
        <StatPill
          icon={<Users className="w-4 h-4 text-white/75" />}
          label="Cap globale"
          value={`${globalCap} pax`}
        />
        <StatPill
          icon={<Clock className="w-4 h-4 text-white/75" />}
          label="Step"
          value={`${stepMin} min`}
        />
        <StatPill
          icon={<Layers className="w-4 h-4 text-white/75" />}
          label="Fasce totali"
          value={`${totalSlots}  (dedicate: ${dedicatedSlots})`}
        />
        <StatPill
          icon={<Ban className="w-4 h-4 text-white/75" />}
          label="Chiusure"
          value={closuresLabel}
        />
        <StatPill
          icon={<Activity className="w-4 h-4 text-white/75" />}
          label="Suggerimento"
          value="Fascia anti-picco 20:00–21:15"
          accent="bg-gradient-to-r from-cyan-500/10 to-purple-500/10"
        />
      </div>
    </div>
  );
}
