export default function HeroScene() {
  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-white/12 bg-[linear-gradient(180deg,#101926,#0b1017)] p-5 shadow-[0_28px_80px_rgba(0,0,0,0.35)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(205,176,120,0.18),transparent_28%),radial-gradient(circle_at_bottom_left,rgba(255,255,255,0.08),transparent_28%)]" />

      <div className="relative">
        <div className="rounded-[1.5rem] border border-white/10 bg-[linear-gradient(135deg,rgba(255,255,255,0.08),rgba(255,255,255,0.02))] p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-white/38">
                Vista servizio
              </div>
              <div className="mt-1 text-xl font-semibold text-white">
                Sala in regia
              </div>
            </div>
            <div className="rounded-full border border-amber-200/16 bg-amber-200/[0.08] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-50/84">
              20:10
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-[1.05fr_0.95fr]">
            <div className="overflow-hidden rounded-[1.35rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.02))] p-4">
              <div className="text-[10px] uppercase tracking-[0.18em] text-white/38">
                Scena
              </div>
              <div className="mt-3 h-[240px] rounded-[1.1rem] border border-white/8 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.18),transparent_18%),radial-gradient(circle_at_70%_40%,rgba(255,255,255,0.12),transparent_16%),linear-gradient(180deg,rgba(43,56,70,0.95),rgba(15,21,29,0.95))] p-4">
                <div className="flex h-full flex-col justify-between">
                  <div className="max-w-[180px] text-sm leading-7 text-white/78">
                    Capisci prima dove si sta creando pressione tra arrivi,
                    sala, cucina ed eventi.
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-center text-[10px] uppercase tracking-[0.14em] text-white/62">
                      Arrivi
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-center text-[10px] uppercase tracking-[0.14em] text-white/62">
                      Sala
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-center text-[10px] uppercase tracking-[0.14em] text-white/62">
                      Evento
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="rounded-[1.15rem] border border-white/10 bg-white/[0.04] p-4">
                <div className="text-[10px] uppercase tracking-[0.18em] text-white/38">
                  Priorità
                </div>
                <div className="mt-2 text-sm leading-7 text-white/82">
                  Due tavoli in attesa stanno spostando il ritmo della sala.
                </div>
              </div>

              <div className="rounded-[1.15rem] border border-emerald-300/12 bg-emerald-300/[0.08] p-4">
                <div className="text-[10px] uppercase tracking-[0.18em] text-emerald-50/62">
                  Nora
                </div>
                <div className="mt-2 text-sm leading-7 text-emerald-50/90">
                  Rialloca il fronte sala, alleggerisci il pass e proteggi
                  l&apos;evento in chiusura.
                </div>
              </div>

              <div className="rounded-[1.15rem] border border-white/10 bg-white/[0.04] p-4">
                <div className="text-[10px] uppercase tracking-[0.18em] text-white/38">
                  Risultato atteso
                </div>
                <div className="mt-2 text-sm leading-7 text-white/80">
                  Meno attrito nel servizio, più controllo vero sulle decisioni
                  del turno.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
