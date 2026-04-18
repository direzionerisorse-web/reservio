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
    <section className="mt-14">
      <div className="max-w-3xl">
        <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#9a7a43]">
          Come funziona ogni giorno
        </div>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#171713] sm:text-[3.5rem]">
          Prima. Durante. Dopo.
        </h2>
        <p className="mt-4 text-[16px] leading-8 text-[#5d554a]">
          WEPAX accompagna il ristorante in tutto il ciclo operativo del
          servizio, dal momento in cui ci si prepara fino a quando si chiude e
          si rilegge la giornata.
        </p>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[0.92fr_1.08fr_0.92fr]">
        {dayBlocks.map((block, index) => (
          <article
            key={block.title}
            className={`relative overflow-hidden rounded-[2.3rem] px-6 py-8 shadow-[0_22px_58px_rgba(84,68,43,0.12)] ${
              index === 1 ? "bg-[#2b2924]" : "bg-white/65"
            }`}
          >
            <div
              className={`text-[10px] uppercase tracking-[0.22em] ${
                index === 1 ? "text-[#d8bd87]" : "text-[#9a7a43]"
              }`}
            >
              0{index + 1}
            </div>
            <div
              className={`mt-5 text-[1.45rem] font-semibold ${
                index === 1 ? "text-[#fbf7ef]" : "text-[#171713]"
              }`}
            >
              {block.title}
            </div>
            <p
              className={`mt-4 max-w-[360px] text-[16px] leading-8 ${
                index === 1 ? "text-[#f3e7d5]" : "text-[#5d554a]"
              }`}
            >
              {block.body}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
