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
    <section id="director-2050" className="mt-6">
      <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,#0b1017,#0d131c)] px-5 py-8 sm:px-8 sm:py-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-start">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/40">
              Director 2050
            </div>
            <h2 className="mt-3 max-w-xl text-3xl font-semibold tracking-tight text-white sm:text-[3.2rem]">
              La regia predittiva del ristorante moderno.
            </h2>
            <p className="mt-5 max-w-xl text-[15px] leading-8 text-white/68 sm:text-[16px]">
              Director 2050 è la visione alta di WEPAX: lavorare con più
              contesto, vedere prima dove il servizio si irrigidisce e decidere
              meglio quando il locale è sotto pressione.
            </p>

            <div className="mt-7 rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-5">
              <div className="text-[11px] uppercase tracking-[0.2em] text-white/38">
                Visione
              </div>
              <p className="mt-4 text-[15px] leading-8 text-white/74">
                Il prodotto smette di essere solo un sistema di lavoro e diventa
                un sistema che aiuta a lavorare meglio.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {directorCards.map((card, index) => (
              <article
                key={card.title}
                className={`rounded-[1.45rem] border border-white/10 p-5 ${
                  index === 0
                    ? "bg-[linear-gradient(180deg,rgba(208,177,121,0.12),rgba(255,255,255,0.03))]"
                    : "bg-white/[0.03]"
                }`}
              >
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/40">
                  2050
                </div>
                <div className="mt-3 text-lg font-semibold leading-8 text-white">
                  {card.title}
                </div>
                <p className="mt-4 text-[15px] leading-8 text-white/72">
                  {card.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
