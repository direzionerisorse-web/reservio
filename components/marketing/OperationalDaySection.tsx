const flowBlocks = [
  {
    step: "01",
    title: "Prima del servizio",
    lead: "Il locale si prepara con una regia unica.",
    items: [
      "Prenotazioni da telefono o pagina pubblica con disponibilità già chiara",
      "Richieste evento raccolte senza perdere pezzi",
      "Tavoli assegnati sulla piantina con schema di sala leggibile",
      "Controlli HACCP, materie prime, personale e briefing pre-servizio",
    ],
  },
  {
    step: "02",
    title: "Durante il servizio",
    lead: "Quando il turno entra nel vivo, WEPAX ti aiuta a leggere subito cosa conta.",
    items: [
      "Check-in all’arrivo e tempi al tavolo più leggibili",
      "Centro di controllo per sala, ritardi, saturazioni e criticità",
      "Tavoli in sofferenza visibili prima che il problema si allarghi",
      "Nora aiuta a capire dove intervenire e cosa proteggere",
    ],
    featured: true,
  },
  {
    step: "03",
    title: "Dopo il servizio",
    lead: "La chiusura non resta a memoria e non si disperde in fogli sparsi.",
    items: [
      "Verifiche finali e controlli HACCP di chiusura",
      "Riordini merci inviati ai reparti con risposte centralizzate",
      "Ordini di servizio, debrief e passaggi di consegne",
      "Meno ricostruzioni il giorno dopo, più continuità operativa",
    ],
  },
  {
    step: "04",
    title: "Eventi, menu e turni",
    lead: "Anche ciò che di solito resta fuori sistema rientra nella regia del locale.",
    items: [
      "Schede evento prese in carico, richiami e follow-up",
      "Creazione menu e ordini personalizzati per reparto",
      "Turni preparati su prenotazioni, eventi e carico settimanale",
      "Nora aiuta a vedere dove serve più presidio prima del servizio",
    ],
  },
];

export default function OperationalDaySection() {
  return (
    <section className="mt-16">
      <div className="overflow-hidden rounded-[3rem] bg-[linear-gradient(135deg,#fffaf2,#eee4d5)] px-5 py-10 shadow-[0_28px_80px_rgba(84,68,43,0.12)] sm:px-8 sm:py-14 xl:px-10">
        <div className="grid gap-10 xl:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] xl:items-start">
          <div className="max-w-xl">
            <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#9a7a43]">
              Flusso operativo
            </div>

            <h2 className="mt-4 text-[2.35rem] font-semibold leading-[0.96] tracking-[-0.04em] text-[#171713] sm:text-[4rem]">
              Un’unica regia, dal primo contatto alla chiusura del servizio.
            </h2>

            <p className="mt-6 text-[17px] leading-8 text-[#5d554a]">
              WEPAX mette ordine in tutto il flusso del locale: prenotazioni,
              sala, eventi, controlli, reparti, riordini, briefing e chiusura.
            </p>

            <p className="mt-7 border-l border-[#cba563]/55 pl-5 text-[20px] leading-9 text-[#2f2b24]">
              Prende ciò che oggi è sparso nel ristorante e lo rimette sotto una
              regia unica.
            </p>
          </div>

          <div className="relative">
            <div className="absolute left-[1.1rem] top-2 bottom-2 hidden w-px bg-gradient-to-b from-[#d3b17a] via-[#dcc4a0] to-transparent md:block" />

            <div className="space-y-4">
              {flowBlocks.map((block) => (
                <article
                  key={block.title}
                  className={`relative rounded-[2rem] p-6 shadow-[0_16px_44px_rgba(84,68,43,0.08)] sm:p-7 ${
                    block.featured
                      ? "bg-[#25231e] text-[#fbf7ef]"
                      : "bg-white/78 text-[#201d18]"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tracking-[0.08em] ${
                        block.featured
                          ? "bg-[#d2b076] text-[#25231e]"
                          : "bg-[#f3e7d5] text-[#8f7348]"
                      }`}
                    >
                      {block.step}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-[1.35rem] font-semibold tracking-[-0.02em]">
                        {block.title}
                      </h3>

                      <p
                        className={`mt-3 text-[15px] leading-7 ${
                          block.featured ? "text-[#ece2d2]" : "text-[#5a5146]"
                        }`}
                      >
                        {block.lead}
                      </p>

                      <div className="mt-5 grid gap-3">
                        {block.items.map((item) => (
                          <div key={item} className="flex gap-3">
                            <span
                              className={`mt-[0.6rem] h-1.5 w-1.5 shrink-0 rounded-full ${
                                block.featured
                                  ? "bg-[#d8bd87]"
                                  : "bg-[#b99258]"
                              }`}
                            />
                            <p
                              className={`text-[14px] leading-6 ${
                                block.featured
                                  ? "text-[#f4ebdc]"
                                  : "text-[#4f473d]"
                              }`}
                            >
                              {item}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}