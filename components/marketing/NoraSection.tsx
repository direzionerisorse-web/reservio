const noraPoints = [
  "Vedi subito se stai riempiendo troppo",
  "Ti avvisa quando una zona si sta saturando",
  "Ti aiuta con tavoli, staff e servizio",
  "Ti segnala errori e criticità prima che peggiorino",
];

export default function NoraSection() {
  return (
    <section id="nora" className="mt-16">
      <div className="relative overflow-hidden rounded-[3rem] border border-[rgba(209,176,121,0.14)] bg-[linear-gradient(145deg,#18120f_0%,#211913_38%,#2c2119_100%)] px-5 py-10 text-[#f5ecdf] shadow-[0_34px_110px_rgba(22,14,10,0.34)] sm:px-8 sm:py-14 xl:px-10">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-[-8%] top-[-10%] h-[320px] w-[320px] rounded-full bg-[rgba(196,150,84,0.12)] blur-3xl" />
          <div className="absolute bottom-[-14%] right-[-6%] h-[340px] w-[340px] rounded-full bg-[rgba(109,80,52,0.18)] blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(212,180,123,0.10),transparent_22%),radial-gradient(circle_at_15%_65%,rgba(255,245,227,0.05),transparent_18%)]" />
        </div>

        <div className="relative grid gap-10 xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] xl:items-center">
          <div className="pt-2">
            <div className="inline-flex w-fit items-center rounded-full border border-[rgba(216,189,135,0.2)] bg-[rgba(255,255,255,0.04)] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#d7bb8a]">
              Nora
            </div>

            <h2 className="mt-5 max-w-2xl text-[2.8rem] font-semibold leading-[0.92] tracking-[-0.045em] text-[#fbf4e8] sm:text-[4rem]">
              Nora ti aiuta a non perdere
              <br />
              il controllo del locale.
            </h2>

            <p className="mt-5 max-w-2xl text-[16px] leading-8 text-[#d8ccbc]">
              Nora non serve a fare scena. Serve a farti lavorare meglio. Ti
              aiuta a capire se stai caricando troppo una fascia oraria, se una
              zona si sta riempiendo, se sei corto con lo staff o se qualcosa
              nel servizio sta iniziando a girare male.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {noraPoints.map((point, index) => (
                <div
                  key={point}
                  className={`rounded-[1.7rem] border p-5 shadow-[0_18px_40px_rgba(0,0,0,0.18)] ${
                    index === 0
                      ? "border-[rgba(216,189,135,0.24)] bg-[linear-gradient(145deg,rgba(201,155,83,0.18),rgba(255,255,255,0.04))] text-[#fbf1e2]"
                      : "border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.04)] text-[#e7dccd]"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#d7b77e]" />
                    <p className="text-[15px] font-medium leading-7">{point}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[2.6rem] border border-[rgba(216,189,135,0.14)] bg-[linear-gradient(150deg,rgba(249,240,226,0.08),rgba(255,255,255,0.03))] p-6 shadow-[0_28px_80px_rgba(0,0,0,0.24)]">
            <div className="pointer-events-none absolute inset-y-10 right-8 w-28 rounded-full bg-[rgba(213,170,99,0.16)] blur-3xl" />

            <div className="relative grid gap-4 lg:grid-cols-[1.03fr_0.97fr]">
              <div className="rounded-[2rem] border border-[rgba(255,255,255,0.08)] bg-[rgba(255,248,238,0.06)] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                <div className="text-[10px] uppercase tracking-[0.18em] text-[#d2b486]">
                  Esempio pratico
                </div>

                <div className="mt-2 text-[1.45rem] font-semibold text-[#fbf4e8]">
                  Ti aiuta mentre il servizio è in corso
                </div>

                <div className="mt-5 space-y-4">
                  <div className="rounded-[1.5rem] border border-[rgba(255,255,255,0.06)] bg-[rgba(255,244,229,0.05)] p-4">
                    <div className="text-[10px] uppercase tracking-[0.18em] text-[#cda86d]">
                      Quello che succede
                    </div>
                    <div className="mt-2 text-sm leading-7 text-[#d9cdbc]">
                      Stanno arrivando più prenotazioni nella stessa fascia. Una
                      zona si sta riempiendo troppo, la cucina inizia a
                      rallentare e rischi di creare attesa ai tavoli.
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-[rgba(158,189,150,0.14)] bg-[linear-gradient(145deg,rgba(78,100,75,0.34),rgba(44,58,42,0.42))] p-4">
                    <div className="text-[10px] uppercase tracking-[0.18em] text-[#b9d2b1]">
                      Quello che ti dice Nora
                    </div>
                    <div className="mt-2 text-sm leading-7 text-[#e7f0e3]">
                      Ti segnala che quella zona sta andando sotto pressione, ti
                      suggerisce di spostare dove possibile le prossime
                      prenotazioni, di proteggere il fronte sala e di non
                      continuare a caricare nello stesso punto.
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4">
                <div className="rounded-[1.8rem] border border-[rgba(216,189,135,0.12)] bg-[linear-gradient(155deg,#231a15,#17110e)] p-5 shadow-[0_18px_42px_rgba(0,0,0,0.22)]">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#d8bd87]">
                    Ti evita questo
                  </div>
                  <div className="mt-3 text-[16px] leading-8 text-[#f7efe3]">
                    Continuare a riempire male il locale e accorgerti troppo
                    tardi che stai creando casino.
                  </div>
                </div>

                <div className="rounded-[1.8rem] border border-[rgba(255,255,255,0.07)] bg-[rgba(255,248,238,0.06)] p-5 shadow-[0_16px_42px_rgba(0,0,0,0.18)]">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#d2b486]">
                    Ti aiuta anche in questo
                  </div>
                  <div className="mt-3 text-[16px] leading-8 text-[#ddd1c1]">
                    Tavoli, rubrica clienti, prenotazioni, staff, coperture e
                    controlli: tutto più leggibile e meno sparso.
                  </div>
                </div>

                <div className="rounded-[2rem] border border-[rgba(216,189,135,0.18)] bg-[linear-gradient(145deg,rgba(207,167,101,0.18),rgba(116,78,46,0.22))] p-6 shadow-[0_18px_48px_rgba(0,0,0,0.20)]">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#f0d9b0]">
                    In pratica
                  </div>
                  <div className="mt-3 text-[16px] leading-8 text-[#fbf2e4]">
                    Meno errori, meno improvvisazione, più controllo vero sul
                    servizio.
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
