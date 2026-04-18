const directorCards = [
  {
    title: "Vedi prima dove si crea pressione",
    body: "Il sistema ti aiuta a leggere in anticipo i momenti in cui il servizio rischia di sporcarsi.",
  },
  {
    title: "Decidi con più contesto",
    body: "Non guardi più solo il tavolo o il reparto. Hai una visione più ampia del turno.",
  },
  {
    title: "Capisci il peso delle priorità",
    body: "Sai cosa va protetto subito e cosa può aspettare senza farti perdere ritmo.",
  },
  {
    title: "Tieni insieme anche più locali",
    body: "La regia diventa più forte quando devi governare standard, controllo e continuità su più sedi.",
  },
];

export default function Director2050Section() {
  return (
    <section id="director-2050" className="mt-12 overflow-hidden rounded-[3rem] bg-[radial-gradient(circle_at_top_left,rgba(205,176,120,0.15),transparent_22%),linear-gradient(180deg,#0b1017,#111923)] px-5 py-12 shadow-[0_38px_110px_rgba(0,0,0,0.36)] sm:px-8 sm:py-16">
      <div className="grid gap-12 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-white/40">
              Director 2050
            </div>
            <h2 className="mt-3 max-w-xl text-3xl font-semibold tracking-tight text-white sm:text-[3.8rem]">
              La regia predittiva del ristorante moderno.
            </h2>
            <p className="mt-5 max-w-xl text-[16px] leading-8 text-white/70">
              Director 2050 è la visione alta di WEPAX: lavorare con più
              contesto, vedere prima dove il servizio si irrigidisce e decidere
              meglio quando il locale è sotto pressione.
            </p>
          </div>

          <div className="mt-8 max-w-xl rounded-[2.1rem] bg-[linear-gradient(180deg,rgba(255,255,255,0.055),rgba(255,255,255,0.02))] px-6 py-7 text-[19px] leading-9 text-white/82 shadow-[0_24px_65px_rgba(0,0,0,0.22)]">
            Il prodotto smette di essere solo un sistema di lavoro e diventa un
            sistema che aiuta a lavorare meglio, soprattutto quando il locale
            accelera e il margine di errore si stringe.
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {directorCards.map((card, index) => (
            <article
              key={card.title}
              className={`rounded-[2.2rem] p-7 shadow-[0_24px_60px_rgba(0,0,0,0.22)] ${
                index === 0
                  ? "bg-[radial-gradient(circle_at_top_right,rgba(208,177,121,0.18),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.025))]"
                  : "bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.02))]"
              }`}
            >
              <div className="text-[10px] uppercase tracking-[0.2em] text-white/38">
                Visione
              </div>
              <div className="mt-4 text-[1.28rem] font-semibold leading-8 text-white">
                {card.title}
              </div>
              <p className="mt-4 text-[15px] leading-8 text-white/72">
                {card.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
