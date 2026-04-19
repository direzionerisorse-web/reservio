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
    <section
      id="director-2050"
      className="mt-14 overflow-hidden rounded-[3rem] bg-[radial-gradient(circle_at_top_left,rgba(214,178,114,0.18),transparent_24%),linear-gradient(135deg,#f8f1e7,#e4d7c6)] px-5 py-12 shadow-[0_30px_90px_rgba(84,68,43,0.14)] sm:px-8 sm:py-16"
    >
      <div className="grid gap-10 xl:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] xl:items-start">
        <div className="flex flex-col justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#9a7a43]">
              Director 2050
            </div>

            <h2 className="mt-3 max-w-xl text-3xl font-semibold leading-[0.96] tracking-[-0.035em] text-[#171713] sm:text-[3.7rem]">
              Ti aiuta a vedere prima, capire meglio e sbagliare meno.
            </h2>

            <p className="mt-5 max-w-xl text-[16px] leading-8 text-[#5d554a]">
              Director 2050 è la direzione in cui WEPAX cresce: non solo tenere
              insieme il lavoro del locale, ma aiutarti a leggere prima dove si
              sta creando il problema e a decidere con più lucidità.
            </p>
          </div>

          <div className="mt-8 max-w-xl rounded-[2rem] bg-white/68 px-6 py-7 text-[19px] leading-9 text-[#2f2b24] shadow-[0_18px_50px_rgba(84,68,43,0.1)]">
            In pratica: meno corse all’ultimo, meno errori evitabili e più
            controllo quando il locale inizia davvero a spingere.
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {directorCards.map((card, index) => (
            <article
              key={card.title}
              className={`rounded-[2rem] p-6 shadow-[0_18px_46px_rgba(84,68,43,0.1)] ${
                index === 0 ? "bg-[#25231e] text-[#f7efe3]" : "bg-white/68"
              }`}
            >
              <div
                className={`text-[10px] font-semibold uppercase tracking-[0.2em] ${
                  index === 0 ? "text-[#d8bd87]" : "text-[#9a7a43]"
                }`}
              >
                Cosa ti dà
              </div>

              <h3
                className={`mt-4 text-[1.2rem] font-semibold leading-8 ${
                  index === 0 ? "text-[#fbf7ef]" : "text-[#171713]"
                }`}
              >
                {card.title}
              </h3>

              <p
                className={`mt-4 text-[15px] leading-8 ${
                  index === 0 ? "text-[#f3e7d5]" : "text-[#5d554a]"
                }`}
              >
                {card.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}