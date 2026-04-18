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
    <section className="mt-6">
      <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.02))] px-5 py-8 sm:px-8 sm:py-10">
        <div className="max-w-3xl">
          <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/40">
            Come funziona ogni giorno
          </div>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-[3.2rem]">
            Prima. Durante. Dopo.
          </h2>
          <p className="mt-4 text-[15px] leading-8 text-white/66 sm:text-[16px]">
            WEPAX accompagna il ristorante in tutto il ciclo operativo del
            servizio, dal momento in cui ci si prepara fino a quando si chiude e
            si rilegge la giornata.
          </p>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {dayBlocks.map((block, index) => (
            <article
              key={block.title}
              className="rounded-[1.5rem] border border-white/10 bg-[#0d131c]/92 p-5"
            >
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/38">
                0{index + 1}
              </div>
              <div className="mt-3 text-xl font-semibold text-white">
                {block.title}
              </div>
              <p className="mt-4 text-[15px] leading-8 text-white/72">
                {block.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
