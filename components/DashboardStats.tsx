"use client";

import { BarChart3, Users, Clock, CheckCircle2 } from "lucide-react";

interface DashboardStatsProps {
  stats: {
    coperti: number;
    tavoli_liberi: number;
    ritardi: number;
    checkin: number;
  };
}

export default function DashboardStats({ stats }: DashboardStatsProps) {
  const cards = [
    {
      label: "Coperti Oggi",
      value: stats.coperti,
      icon: BarChart3,
      color: "from-blue-500 to-blue-600",
      bg: "bg-blue-50 dark:bg-blue-900/20",
    },
    {
      label: "Tavoli Liberi",
      value: `${stats.tavoli_liberi}/12`,
      icon: Users,
      color: "from-emerald-500 to-emerald-600",
      bg: "bg-emerald-50 dark:bg-emerald-900/20",
    },
    {
      label: "Ritardi",
      value: stats.ritardi,
      icon: Clock,
      color: "from-amber-500 to-amber-600",
      bg: "bg-amber-50 dark:bg-amber-900/20",
    },
    {
      label: "Check-in",
      value: stats.checkin,
      icon: CheckCircle2,
      color: "from-teal-500 to-teal-600",
      bg: "bg-teal-50 dark:bg-teal-900/20",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        return (
          <div
            key={idx}
            className={`${card.bg} rounded-lg border border-slate-200 dark:border-slate-700 p-6 shadow-sm hover:shadow-md transition-all duration-200`}
          >
            <div className="flex items-start justify-between mb-4">
              <div className={`bg-gradient-to-br ${card.color} p-3 rounded-lg`}>
                <Icon size={24} className="text-white" />
              </div>
            </div>
            <p className="text-slate-600 dark:text-slate-400 text-sm font-medium mb-2">
              {card.label}
            </p>
            <p className="text-3xl font-bold text-slate-900 dark:text-white">
              {card.value}
            </p>
          </div>
        );
      })}
    </div>
  );
}
