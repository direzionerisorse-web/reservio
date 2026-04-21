type FlowBlock = {
  step: string;
  title: string;
  lead: string;
  items: string[];
  featured?: boolean;
};

const flowBlocks: FlowBlock[] = [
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
      <div className="relative overflow-hidden rounded-[3rem] border border-[rgba(185,145,88,0.14)] bg-[linear-gradient(135deg,#fbf5ed_0%,#efe2d2_48%,#eadbcc_100%)] px-5 py-10 shadow-[0_30px_90px_rgba(84,68,43,0.13)] sm:px-8 sm:py-14 xl:px-10">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-[-8%] top-[-10%] h-[280px] w-[280px] rounded-full bg-[rgba(213,170,99,0.14)] blur-3xl" />
          <div className="absolute right-[-8%] bottom-[-12%] h-[320px] w-[320px] rounded-full bg-[rgba(125,92,60,0.10)] blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.45),transparent_24%),radial-gradient(circle_at_18%_68%,rgba(205,160,91,0.10),transparent_18%)]" />
        </div>

        <div className="relative grid gap-10 xl:grid-cols-[minmax(0,0.76fr)_minmax(0,1.24fr)] xl:items-start">
          <div className="max-w-xl">
            <div className="inline-flex w-fit items-center rounded-full border border-[rgba(201,163,101,0.26)] bg-white/55 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#8f6e3f] shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
              Flusso operativo
            </div>

            <h2 className="mt-5 text-[2.45rem] font-semibold leading-[0.94] tracking-[-0.045em] text-[#171411] sm:text-[4rem]">
              Un’unica regia,
              <br />
              dal primo contatto
              <br />
              alla chiusura del servizio.
            </h2>

            <p className="mt-6 text-[17px] leading-8 text-[#5d554a]">
              WEPAX mette ordine in tutto il flusso del locale: prenotazioni,
              sala, eventi, controlli, reparti, riordini, briefing e chiusura.
            </p>

            <div className="mt-8 rounded-[1.8rem] border border-[rgba(173,132,79,0.16)] bg-white/55 px-5 py-5 shadow-[0_18px_44px_rgba(84,68,43,0.08)]">
              <p className="text-[20px] leading-9 text-[#2f2b24]">
                Prende ciò che oggi è sparso nel ristorante e lo rimette sotto
                una regia unica.
              </p>
            </div>
          </div>

          <div className="relative">
            <div className="absolute left-[1.15rem] top-3 bottom-3 hidden w-px bg-[linear-gradient(to_bottom,rgba(186,146,91,0.85),rgba(209,182,144,0.55),transparent)] md:block" />

            <div className="space-y-4">
              {flowBlocks.map((block) => (
                <article
                  key={block.title}
                  className={`relative rounded-[2rem] border p-6 shadow-[0_18px_44px_rgba(84,68,43,0.10)] sm:p-7 ${
                    block.featured
                      ? "border-[rgba(216,189,135,0.18)] bg-[linear-gradient(145deg,#231913,#17110e)] text-[#fbf4e9] shadow-[0_24px_64px_rgba(22,15,11,0.24)]"
                      : "border-white/60 bg-[rgba(255,251,246,0.72)] text-[#201d18]"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tracking-[0.08em] ${
                        block.featured
                          ? "bg-[#d2b076] text-[#25231e]"
                          : "bg-[#f3e7d5] text-[#8f7348]"
                      }`}
                    >
                      {block.step}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3
                        className={`text-[1.35rem] font-semibold tracking-[-0.02em] ${
                          block.featured ? "text-[#fbf7ef]" : "text-[#171411]"
                        }`}
                      >
                        {block.title}
                      </h3>

                      <p
                        className={`mt-3 text-[15px] leading-7 ${
                          block.featured ? "text-[#e8dccd]" : "text-[#5a5146]"
                        }`}
                      >
                        {block.lead}
                      </p>

                      <div className="mt-5 grid gap-3">
                        {block.items.map((item) => (
                          <div key={item} className="flex gap-3">
                            <span
                              className={`mt-[0.6rem] h-1.5 w-1.5 shrink-0 rounded-full ${
                                block.featured ? "bg-[#d8bd87]" : "bg-[#b99258]"
                              }`}
                            />
                            <p
                              className={`text-[14px] leading-6 ${
                                block.featured
                                  ? "text-[#f1e8db]"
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
