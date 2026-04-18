const noraPoints = [
  "Legge il presente",
  "Ti fa capire il perché",
  "Parla la lingua del servizio",
  "Trasforma i dati in azione",
];

export default function NoraSection() {
  return (
    <section id="nora" className="mt-6">
      <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,#0d131c,#0b1017)] px-5 py-8 sm:px-8 sm:py-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.04fr)] lg:items-center">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/40">
              Nora
            </div>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-white sm:text-[3.2rem]">
              Nora è la voce operativa di WEPAX.
            </h2>
            <p className="mt-5 max-w-2xl text-[15px] leading-8 text-white/68 sm:text-[16px]">
              Nora ti aiuta a leggere il servizio. Ti mostra dove si sta creando
              pressione, quali priorità contano davvero e dove conviene
              intervenire prima che il ritmo del locale si sporchi.
            </p>

            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {noraPoints.map((point) => (
                <div
                  key={point}
                  className="rounded-[1.25rem] border border-white/10 bg-white/[0.04] px-4 py-4 text-sm font-medium text-white/80"
                >
                  {point}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[1.65rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.02))] p-4 sm:p-5">
            <div className="rounded-[1.35rem] border border-white/10 bg-[#111826] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.18em] text-white/38">
                    Nora in servizio
                  </div>
                  <div className="mt-1 text-xl font-semibold text-white">
                    Più contesto, meno frizione
                  </div>
                </div>
                <div className="rounded-full border border-emerald-300/16 bg-emerald-300/[0.08] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-50/84">
                  In corso
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <div className="rounded-[1.1rem] border border-white/8 bg-white/[0.03] p-4">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-white/36">
                    Situazione
                  </div>
                  <div className="mt-2 text-sm leading-7 text-white/82">
                    Gli arrivi stanno salendo più in fretta del previsto. La
                    cucina inizia a perdere ritmo e un evento privato sta
                    assorbendo attenzione.
                  </div>
                </div>

                <div className="rounded-[1.1rem] border border-emerald-300/12 bg-emerald-300/[0.08] p-4">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-emerald-50/62">
                    Nora ti segnala
                  </div>
                  <div className="mt-2 text-sm leading-7 text-emerald-50/90">
                    Proteggi il fronte sala nei prossimi 20 minuti, alleggerisci
                    il pass e isola la chiusura dell&apos;evento per evitare che
                    si porti dietro tutto il turno.
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[1.1rem] border border-white/8 bg-white/[0.03] p-4">
                    <div className="text-[10px] uppercase tracking-[0.18em] text-white/36">
                      Perché conta
                    </div>
                    <div className="mt-2 text-sm leading-7 text-white/80">
                      Capisci prima dove si sta creando pressione.
                    </div>
                  </div>

                  <div className="rounded-[1.1rem] border border-white/8 bg-white/[0.03] p-4">
                    <div className="text-[10px] uppercase tracking-[0.18em] text-white/36">
                      Azione utile
                    </div>
                    <div className="mt-2 text-sm leading-7 text-white/80">
                      Riassegna risorse e apri supporto operativo interno.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
