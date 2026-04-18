const noraPoints = [
  "Legge il presente",
  "Ti fa capire il perché",
  "Parla la lingua del servizio",
  "Trasforma i dati in azione",
];

export default function NoraSection() {
  return (
    <section id="nora" className="mt-8">
      <div className="grid gap-8 xl:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)] xl:items-center">
        <div className="pt-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-white/40">
            Nora
          </div>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-white sm:text-[3.5rem]">
            Nora è la voce operativa di WEPAX.
          </h2>
          <p className="mt-5 max-w-2xl text-[16px] leading-8 text-white/70">
            Nora ti aiuta a leggere il servizio. Ti mostra dove si sta creando
            pressione, quali priorità contano davvero e dove conviene
            intervenire prima che il ritmo del locale si sporchi.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {noraPoints.map((point) => (
              <div
                key={point}
                className="rounded-[1.8rem] bg-[linear-gradient(180deg,rgba(255,255,255,0.045),rgba(255,255,255,0.02))] px-5 py-5 text-[15px] font-medium text-white/80 shadow-[0_18px_42px_rgba(0,0,0,0.16)]"
              >
                {point}
              </div>
            ))}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-[2.8rem] bg-[radial-gradient(circle_at_top_right,rgba(205,176,120,0.16),transparent_24%),linear-gradient(180deg,#101723,#0d131c)] p-6 shadow-[0_32px_90px_rgba(0,0,0,0.3)]">
          <div className="pointer-events-none absolute inset-y-8 right-8 w-28 rounded-full bg-amber-200/10 blur-3xl" />
          <div className="grid gap-4 lg:grid-cols-[1.02fr_0.98fr]">
            <div className="rounded-[2rem] bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.02))] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
              <div className="text-[10px] uppercase tracking-[0.18em] text-white/38">
                Nora in servizio
              </div>
              <div className="mt-2 text-[1.45rem] font-semibold text-white">
                Ti aiuta a leggere il servizio mentre succede
              </div>

              <div className="mt-5 space-y-4">
                <div className="rounded-[1.5rem] bg-white/[0.045] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-white/36">
                    Situazione
                  </div>
                  <div className="mt-2 text-sm leading-7 text-white/82">
                    Gli arrivi stanno salendo più in fretta del previsto. La
                    cucina inizia a perdere ritmo e un evento privato sta
                    assorbendo attenzione.
                  </div>
                </div>

                <div className="rounded-[1.5rem] bg-emerald-300/[0.08] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-emerald-50/62">
                    Nora ti segnala
                  </div>
                  <div className="mt-2 text-sm leading-7 text-emerald-50/90">
                    Proteggi il fronte sala nei prossimi 20 minuti, alleggerisci
                    il pass e isola la chiusura dell&apos;evento per evitare che
                    si porti dietro tutto il turno.
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4">
              <div className="rounded-[1.8rem] bg-black/16 p-5 shadow-[0_16px_45px_rgba(0,0,0,0.16)]">
                <div className="text-[10px] uppercase tracking-[0.18em] text-white/36">
                  Perché conta
                </div>
                <div className="mt-3 text-[16px] leading-8 text-white/82">
                  Capisci prima dove si sta creando pressione.
                </div>
              </div>

              <div className="rounded-[1.8rem] bg-white/[0.045] p-5 shadow-[0_16px_45px_rgba(0,0,0,0.16)]">
                <div className="text-[10px] uppercase tracking-[0.18em] text-white/36">
                  Azione utile
                </div>
                <div className="mt-3 text-[16px] leading-8 text-white/82">
                  Riassegna risorse e apri supporto operativo interno.
                </div>
              </div>

              <div className="rounded-[2rem] bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_40%),linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.02))] p-6 shadow-[0_22px_58px_rgba(0,0,0,0.2)]">
                <div className="text-[10px] uppercase tracking-[0.18em] text-white/36">
                  Vantaggio
                </div>
                <div className="mt-3 text-[16px] leading-8 text-white/80">
                  Meno letture confuse del turno, più ordine nelle decisioni che
                  contano davvero.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
