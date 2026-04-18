const dayBlocks = [
  {
    title: "Prima del servizio",
    body: "briefing, forecast, readiness, preparazione reparti",
  },
  {
    title: "Durante il servizio",
    body: "arrivi, saturazione, criticità, riallocazioni, supporto operativo",
  },
  {
    title: "Dopo il servizio",
    body: "debrief, storico, memoria operativa, apprendimento",
  },
];

export default function OperationalDaySection() {
  return (
    <section className="mt-5">
      <div className="rounded-[1.7rem] border border-white/10 bg-[#0b1017]/92 px-5 py-8 sm:px-8 sm:py-10">
        <div className="max-w-3xl">
          <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/40">
            Operational Day
          </div>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Prima. Durante. Dopo.
          </h2>
          <p className="mt-4 text-[15px] leading-8 text-white/64 sm:text-[16px]">
            WEPAX accompagna il ristorante in tutto il ciclo operativo del
            servizio.
          </p>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {dayBlocks.map((block) => (
            <article
              key={block.title}
              className="rounded-[1.35rem] border border-white/10 bg-white/[0.03] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
            >
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/38">
                {block.title}
              </div>
              <p className="mt-4 text-sm leading-8 text-white/72 sm:text-[15px]">
                {block.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
