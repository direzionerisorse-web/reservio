const directorCards = [
  {
    title: "Ti fa vedere prima dove nasce il problema",
    body: "Se una fascia si sta caricando troppo, se una zona si satura o se il servizio rischia di rallentare, lo capisci prima.",
  },
  {
    title: "Ti fa decidere con meno improvvisazione",
    body: "Non vai più a sensazione. Hai più elementi per capire dove intervenire e cosa sistemare per primo.",
  },
  {
    title: "Ti aiuta a proteggere quello che conta",
    body: "Capisci meglio se devi difendere la sala, alleggerire un reparto, spostare carico o rivedere il ritmo del turno.",
  },
  {
    title: "Ti aiuta anche se hai più di un locale",
    body: "Quando i locali diventano più di uno, tenere insieme controllo, ordine e continuità diventa molto più importante.",
  },
];

export default function Director2050Section() {
  return (
    <section id="director-2050" className="mt-16">
      <div className="relative overflow-hidden rounded-[3rem] border border-[rgba(205,170,116,0.14)] bg-[linear-gradient(145deg,#120f0d_0%,#1a1512_35%,#241b16_100%)] px-5 py-12 text-[#f5ecdf] shadow-[0_32px_100px_rgba(18,12,9,0.34)] sm:px-8 sm:py-16">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-[-10%] top-[8%] h-[280px] w-[280px] rounded-full bg-[rgba(184,129,69,0.12)] blur-3xl" />
          <div className="absolute right-[-6%] top-[-12%] h-[320px] w-[320px] rounded-full bg-[rgba(92,61,37,0.20)] blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(225,190,132,0.08),transparent_22%),radial-gradient(circle_at_15%_75%,rgba(255,247,236,0.04),transparent_18%)]" />
        </div>

        <div className="relative grid gap-10 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:items-start">
          <div className="flex flex-col justify-between">
            <div>
              <div className="inline-flex w-fit items-center rounded-full border border-[rgba(216,189,135,0.18)] bg-[rgba(255,255,255,0.04)] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#d7bb8a]">
                Director 2050
              </div>

              <h2 className="mt-5 max-w-xl text-[2.9rem] font-semibold leading-[0.92] tracking-[-0.045em] text-[#fbf4e8] sm:text-[4rem]">
                Ti aiuta a vedere prima,
                <br />
                capire meglio
                <br />
                e sbagliare meno.
              </h2>

              <p className="mt-6 max-w-xl text-[16px] leading-8 text-[#d6caba]">
                Director 2050 è la direzione in cui WEPAX cresce: non solo
                tenere insieme il lavoro del locale, ma aiutarti a leggere
                prima dove si sta creando il problema e a decidere con più
                lucidità.
              </p>
            </div>

            <div className="mt-8 max-w-xl rounded-[2rem] border border-[rgba(216,189,135,0.18)] bg-[linear-gradient(145deg,rgba(214,176,118,0.16),rgba(92,63,38,0.20))] px-6 py-7 shadow-[0_18px_50px_rgba(0,0,0,0.20)]">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#e2c99e]">
                In pratica
              </div>
              <p className="mt-3 text-[19px] leading-9 text-[#fbf2e4]">
                Meno corse all’ultimo, meno errori evitabili e più controllo
                quando il locale inizia davvero a spingere.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {directorCards.map((card, index) => {
              const isFeatured = index === 0;

              return (
                <article
                  key={card.title}
                  className={`rounded-[2rem] p-6 shadow-[0_18px_46px_rgba(0,0,0,0.22)] ${
                    isFeatured
                      ? "border border-[rgba(216,189,135,0.22)] bg-[linear-gradient(150deg,#2a1e17,#17110e)] text-[#f7efe3]"
                      : "border border-[rgba(255,255,255,0.07)] bg-[rgba(255,248,238,0.05)] text-[#e6dccc]"
                  }`}
                >
                  <div
                    className={`text-[10px] font-semibold uppercase tracking-[0.2em] ${
                      isFeatured ? "text-[#d8bd87]" : "text-[#c9ae83]"
                    }`}
                  >
                    Cosa ti dà
                  </div>

                  <h3
                    className={`mt-4 text-[1.2rem] font-semibold leading-8 ${
                      isFeatured ? "text-[#fbf7f0]" : "text-[#f1e6d7]"
                    }`}
                  >
                    {card.title}
                  </h3>

                  <p
                    className={`mt-4 text-[15px] leading-8 ${
                      isFeatured ? "text-[#f0e1cf]" : "text-[#cfc3b3]"
                    }`}
                  >
                    {card.body}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
