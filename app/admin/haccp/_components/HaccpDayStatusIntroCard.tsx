import { ListChecks } from "lucide-react";

type HaccpDayStatusIntroCardProps = {
  selectedDate: string;
  loadingPage: boolean;
};

function pillClasses(tone: "emerald" | "slate") {
  switch (tone) {
    case "emerald":
      return "border-emerald-400/25 bg-emerald-500/15 text-emerald-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

export default function HaccpDayStatusIntroCard({
  selectedDate,
  loadingPage,
}: HaccpDayStatusIntroCardProps) {
  const statusLabel = loadingPage ? "Lettura in corso" : "Quadro pronto";
  const statusTone = loadingPage ? "slate" : "emerald";

  return (
    <section className="relative overflow-hidden rounded-[28px] border border-emerald-400/18 bg-[linear-gradient(180deg,rgba(16,185,129,0.07),rgba(255,255,255,0.03))] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-emerald-400/15 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none print:ring-0">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.20),transparent_72%)] print:hidden" />

      <div className="relative">
        <div className="flex items-start gap-4">
          <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300 print:bg-slate-100 print:text-slate-700">
            <ListChecks className="h-5 w-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-white print:text-slate-950">
                Fase 1 • Stato del giorno
              </h2>

              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("emerald")}`}
              >
                Quadro iniziale
              </span>

              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(statusTone)}`}
              >
                {statusLabel}
              </span>
            </div>

            <p className="mt-2 text-sm leading-6 text-white/62 print:text-slate-600">
              Primo colpo d’occhio per capire se la giornata è già leggibile, se manca qualcosa o
              se ci sono punti da seguire subito.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 print:border-slate-200 print:bg-white">
            <div className="text-[10px] uppercase tracking-[0.16em] text-white/40 print:text-slate-500">
              Data lavoro
            </div>
            <div className="mt-1 text-sm font-semibold text-white print:text-slate-950">
              {selectedDate}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 print:border-slate-200 print:bg-white">
            <div className="text-[10px] uppercase tracking-[0.16em] text-white/40 print:text-slate-500">
              Stato lettura
            </div>
            <div className="mt-1 text-sm font-semibold text-white print:text-slate-950">
              {loadingPage ? "Aggiornamento dati in corso" : "Flusso del giorno disponibile"}
            </div>
          </div>
        </div>

        <div
          className={`mt-4 rounded-2xl border px-4 py-3 text-sm leading-6 print:border-slate-200 print:bg-white print:text-slate-700 ${pillClasses(
            statusTone,
          )}`}
        >
          {loadingPage
            ? "Stiamo leggendo temperature, checklist e attività reparto per comporre il quadro iniziale."
            : "Il quadro del giorno è pronto per una lettura manageriale rapida e per decidere dove intervenire prima."}
        </div>
      </div>
    </section>
  );
}