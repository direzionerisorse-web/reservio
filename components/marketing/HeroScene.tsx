const serviceSignals = [
  { label: "Prenotazioni", value: "Arrivi concentrati tra le 20:00 e le 20:30" },
  { label: "Sala", value: "Due tavoli stanno generando attesa sul fronte turno" },
  { label: "Eventi", value: "Una chiusura privata va protetta dal flusso principale" },
];

export default function HeroScene() {
  return (
    <div className="relative w-full overflow-hidden rounded-[3rem] bg-[radial-gradient(circle_at_18%_14%,rgba(255,255,255,0.98),transparent_24%),radial-gradient(circle_at_82%_18%,rgba(210,174,109,0.28),transparent_26%),linear-gradient(145deg,#fffaf2,#e7dccb)] p-6 shadow-[0_34px_90px_rgba(84,68,43,0.16)] sm:p-7">
      <div className="pointer-events-none absolute inset-x-10 top-12 h-px bg-gradient-to-r from-transparent via-[#caa15d]/45 to-transparent" />
      <div className="pointer-events-none absolute left-10 top-20 h-72 w-72 rounded-full bg-white/40 blur-3xl" />
      <div className="pointer-events-none absolute -right-10 top-10 h-64 w-64 rounded-full bg-[#d8ba85]/25 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-white/55 blur-3xl" />

      <div className="relative">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#9a7a43]">
              Regia operativa
            </div>
            <h3 className="mt-2 max-w-[320px] text-[1.55rem] font-semibold leading-tight tracking-[-0.03em] text-[#171713] sm:text-[1.7rem]">
              Tutto il servizio in una lettura chiara.
            </h3>
          </div>

          <div className="inline-flex h-10 items-center justify-center rounded-full bg-[#25231e] px-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f6eedf] shadow-[0_14px_32px_rgba(64,52,36,0.18)]">
            turno attivo
          </div>
        </div>

        <div className="mt-8 grid gap-5">
          <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
            <article className="rounded-[2rem] bg-white/74 p-5 shadow-[0_18px_48px_rgba(84,68,43,0.1)]">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9a7a43]">
                Pressione del servizio
              </div>
              <p className="mt-3 text-[15px] leading-8 text-[#544c42]">
                La sala accelera, la cucina sente il carico e un evento in
                chiusura rischia di sporcare il ritmo generale del turno.
              </p>
            </article>

            <article className="rounded-[2rem] bg-[#25231e] p-5 shadow-[0_20px_54px_rgba(64,52,36,0.18)]">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#d6bc88]">
                Regia
              </div>
              <p className="mt-3 text-[15px] leading-8 text-[#f4ebdc]">
                Vedi dove si sta creando pressione e dove serve proteggere il
                servizio prima che il turno perda equilibrio.
              </p>
            </article>
          </div>

          <div className="grid gap-4 lg:grid-cols-[0.92fr_1.08fr]">
            <article className="rounded-[2.2rem] bg-[#e8efe0] p-5 shadow-[0_18px_48px_rgba(84,68,43,0.09)]">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#60764d]">
                Nora
              </div>
              <p className="mt-3 text-[15px] leading-8 text-[#44513c]">
                Proteggi il fronte sala, alleggerisci il pass per pochi minuti e
                tieni la chiusura evento fuori dal flusso principale.
              </p>
            </article>

            <div className="rounded-[2.2rem] bg-white/70 p-4 shadow-[0_18px_48px_rgba(84,68,43,0.1)]">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-[1.5rem] bg-[#f5ede2] p-4">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9a7a43]">
                    Priorità
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[#544c42]">
                    Capisci prima dove intervenire e cosa proteggere subito.
                  </p>
                </div>

                <div className="rounded-[1.5rem] bg-[#25231e] p-4">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#d6bc88]">
                    Decisione
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[#f4ebdc]">
                    Meno attrito, più ordine e più controllo nel turno.
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-[1.6rem] bg-[#fbf7f0] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9a7a43]">
                  Lettura del momento
                </div>
                <div className="mt-3 space-y-3">
                  {serviceSignals.map((signal) => (
                    <div
                      key={signal.label}
                      className="flex items-start justify-between gap-4 rounded-[1.2rem] bg-white px-4 py-3 shadow-[0_8px_20px_rgba(84,68,43,0.06)]"
                    >
                      <span className="min-w-[96px] text-[12px] font-semibold uppercase tracking-[0.12em] text-[#2f2b24]">
                        {signal.label}
                      </span>
                      <span className="text-right text-sm leading-7 text-[#6a6155]">
                        {signal.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}