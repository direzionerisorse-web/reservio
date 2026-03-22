import { ListChecks } from "lucide-react";

type HaccpDayStatusIntroCardProps = {
  selectedDate: string;
  loadingPage: boolean;
};

function pillClasses(tone: "emerald" | "slate") {
  switch (tone) {
    case "emerald":
      return "border-emerald-400/20 bg-emerald-500/15 text-emerald-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

export default function HaccpDayStatusIntroCard({
  selectedDate,
  loadingPage,
}: HaccpDayStatusIntroCardProps) {
  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-emerald-500/20 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300 print:bg-slate-100 print:text-slate-700">
          <ListChecks className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-white print:text-slate-950">
              Step 1 • Stato del giorno
            </h2>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("emerald")}`}
            >
              Quadro iniziale
            </span>
          </div>
          <p className="mt-1 text-sm text-white/60 print:text-slate-600">
            Primo colpo d’occhio per capire se la giornata è pulita, incompleta o da seguire subito.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 print:border-slate-200 print:bg-white">
          <div className="text-[11px] uppercase tracking-wide text-white/45 print:text-slate-500">
            Data selezionata
          </div>
          <div className="mt-1 text-sm font-semibold text-white print:text-slate-950">
            {selectedDate}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 print:border-slate-200 print:bg-white">
          <div className="text-[11px] uppercase tracking-wide text-white/45 print:text-slate-500">
            Stato pagina
          </div>
          <div className="mt-1 text-sm font-semibold text-white print:text-slate-950">
            {loadingPage ? "Caricamento in corso" : "Flusso operativo attivo"}
          </div>
        </div>

        <div
          className={`rounded-2xl border px-4 py-3 text-sm ${loadingPage ? pillClasses("slate") : pillClasses("emerald")}`}
        >
          {loadingPage
            ? "Stiamo leggendo temperature, checklist e invii reparto."
            : "Quadro del giorno pronto per lettura e validazione manager."}
        </div>
      </div>
    </section>
  );
}