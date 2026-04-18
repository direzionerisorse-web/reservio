const directorCards = [
  "Prediction Layer",
  "Explainability",
  "Future Context Engine",
  "Orchestrazione Multi-location",
];

export default function Director2050Section() {
  return (
    <section id="director-2050" className="mt-5">
      <div className="rounded-[1.7rem] border border-white/10 bg-[#0b1017]/92 px-5 py-8 sm:px-8 sm:py-10">
        <div className="max-w-3xl">
          <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/40">
            Director Vision
          </div>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Director 2050
          </h2>
          <p className="mt-4 text-[15px] leading-8 text-white/64 sm:text-[16px]">
            La regia predittiva del ristorante moderno.
          </p>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-4">
          {directorCards.map((card) => (
            <article
              key={card}
              className="rounded-[1.3rem] border border-white/10 bg-white/[0.03] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
            >
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/72">
                {card}
              </div>
            </article>
          ))}
        </div>

        <div className="mt-7 max-w-3xl rounded-[1.35rem] border border-white/10 bg-white/[0.03] p-5">
          <p className="text-[15px] leading-8 text-white/72 sm:text-[16px]">
            Il prodotto smette di essere solo un sistema di lavoro e diventa un
            sistema che aiuta a lavorare meglio.
          </p>
        </div>
      </div>
    </section>
  );
}
