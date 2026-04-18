const dayBlocks = [
  {
    title: "Prima del servizio",
    body: "Briefing, forecast, readiness e preparazione reparti entrano nello stesso quadro, così il locale parte con più ordine e meno improvvisazione.",
  },
  {
    title: "Durante il servizio",
    body: "Arrivi, saturazione, criticità, riallocazioni e supporto operativo restano leggibili mentre il ritmo cambia minuto dopo minuto.",
  },
  {
    title: "Dopo il servizio",
    body: "Debrief, storico e memoria operativa ti aiutano a capire cosa è successo davvero e come affrontare meglio il turno successivo.",
  },
];

export default function OperationalDaySection() {
  return (
    <section className="mt-12">
      <div className="max-w-3xl">
        <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-white/40">
          Come funziona ogni giorno
        </div>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-[3.5rem]">
          Prima. Durante. Dopo.
        </h2>
        <p className="mt-4 text-[16px] leading-8 text-white/68">
          WEPAX accompagna il ristorante in tutto il ciclo operativo del
          servizio, dal momento in cui ci si prepara fino a quando si chiude e
          si rilegge la giornata.
        </p>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[0.92fr_1.08fr_0.92fr]">
        {dayBlocks.map((block, index) => (
          <article
            key={block.title}
            className={`relative overflow-hidden rounded-[2.3rem] px-6 py-8 shadow-[0_24px_60px_rgba(0,0,0,0.18)] ${
              index === 1
                ? "bg-[radial-gradient(circle_at_top_right,rgba(205,176,120,0.16),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.025))]"
                : "bg-[linear-gradient(180deg,rgba(255,255,255,0.045),rgba(255,255,255,0.02))]"
            }`}
          >
            <div className="text-[10px] uppercase tracking-[0.22em] text-white/34">
              0{index + 1}
            </div>
            <div className="mt-5 text-[1.45rem] font-semibold text-white">
              {block.title}
            </div>
            <p className="mt-4 max-w-[360px] text-[16px] leading-8 text-white/74">
              {block.body}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
