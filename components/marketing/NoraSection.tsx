const noraPoints = [
  "Vedi subito se stai riempiendo troppo",
  "Ti avvisa quando una zona si sta saturando",
  "Ti aiuta con tavoli, staff e servizio",
  "Ti segnala errori e criticità prima che peggiorino",
];

export default function NoraSection() {
  return (
    <section id="nora" className="mt-14">
      <div className="grid gap-10 xl:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)] xl:items-center">
        <div className="pt-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#9a7a43]">
            Nora
          </div>

          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-[#171713] sm:text-[3.5rem]">
            Nora ti aiuta a non perdere il controllo del locale.
          </h2>

          <p className="mt-5 max-w-2xl text-[16px] leading-8 text-[#5d554a]">
            Nora non serve a fare scena. Serve a farti lavorare meglio. Ti aiuta
            a capire se stai caricando troppo una fascia oraria, se una zona si
            sta riempiendo, se sei corto con lo staff o se qualcosa nel servizio
            sta iniziando a girare male.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {noraPoints.map((point) => (
              <div
                key={point}
                className="rounded-[1.8rem] bg-white/60 px-5 py-5 text-[15px] font-medium text-[#51493f] shadow-[0_16px_38px_rgba(84,68,43,0.1)]"
              >
                {point}
              </div>
            ))}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-[2.8rem] bg-[radial-gradient(circle_at_top_right,rgba(214,178,114,0.24),transparent_25%),linear-gradient(135deg,#fffaf2,#e7ddcf)] p-6 shadow-[0_30px_90px_rgba(84,68,43,0.16)]">
          <div className="pointer-events-none absolute inset-y-8 right-8 w-28 rounded-full bg-[#d5aa63]/20 blur-3xl" />

          <div className="grid gap-4 lg:grid-cols-[1.02fr_0.98fr]">
            <div className="rounded-[2rem] bg-white/65 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#9a7a43]">
                Esempio pratico
              </div>

              <div className="mt-2 text-[1.45rem] font-semibold text-[#171713]">
                Ti aiuta mentre il servizio è in corso
              </div>

              <div className="mt-5 space-y-4">
                <div className="rounded-[1.5rem] bg-[#f6ede1] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.72)]">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#9a7a43]">
                    Quello che succede
                  </div>
                  <div className="mt-2 text-sm leading-7 text-[#51493f]">
                    Stanno arrivando più prenotazioni nella stessa fascia. Una
                    zona si sta riempiendo troppo, la cucina inizia a rallentare
                    e rischi di creare attesa ai tavoli.
                  </div>
                </div>

                <div className="rounded-[1.5rem] bg-[#e5eddd] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#5d744f]">
                    Quello che ti dice Nora
                  </div>
                  <div className="mt-2 text-sm leading-7 text-[#3f5138]">
                    Ti segnala che quella zona sta andando sotto pressione, ti
                    suggerisce di spostare dove possibile le prossime
                    prenotazioni, di proteggere il fronte sala e di non
                    continuare a caricare nello stesso punto.
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4">
              <div className="rounded-[1.8rem] bg-[#2b2924] p-5 shadow-[0_16px_42px_rgba(64,52,36,0.16)]">
                <div className="text-[10px] uppercase tracking-[0.18em] text-[#d8bd87]">
                  Ti evita questo
                </div>
                <div className="mt-3 text-[16px] leading-8 text-[#f7efe3]">
                  Continuare a riempire male il locale e accorgerti troppo tardi
                  che stai creando casino.
                </div>
              </div>

              <div className="rounded-[1.8rem] bg-white/65 p-5 shadow-[0_16px_42px_rgba(84,68,43,0.1)]">
                <div className="text-[10px] uppercase tracking-[0.18em] text-[#9a7a43]">
                  Ti aiuta anche in questo
                </div>
                <div className="mt-3 text-[16px] leading-8 text-[#51493f]">
                  Tavoli, rubrica clienti, prenotazioni, staff, coperture e
                  controlli: tutto più leggibile e meno sparso.
                </div>
              </div>

              <div className="rounded-[2rem] bg-[#f3e7d5] p-6 shadow-[0_18px_48px_rgba(84,68,43,0.12)]">
                <div className="text-[10px] uppercase tracking-[0.18em] text-[#9a7a43]">
                  In pratica
                </div>
                <div className="mt-3 text-[16px] leading-8 text-[#51493f]">
                  Meno errori, meno improvvisazione, più controllo vero sul
                  servizio.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}