const noraPoints = [
  "Legge il presente",
  "Spiega il perché",
  "Parla la lingua del servizio",
  "Trasforma dati in azione",
];

export default function NoraSection() {
  return (
    <section id="nora" className="mt-5">
      <div className="rounded-[1.7rem] border border-white/10 bg-[#0b1017]/92 px-5 py-8 sm:px-8 sm:py-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_430px] lg:items-start">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/40">
              Nora
            </div>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Nora è la voce operativa di WEPAX.
            </h2>
            <p className="mt-4 max-w-2xl text-[15px] leading-8 text-white/64 sm:text-[16px]">
              Non un chatbot generico. Un&apos;interfaccia proprietaria che
              legge il locale, interpreta i segnali e rende leggibili le
              priorità.
            </p>

            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {noraPoints.map((point) => (
                <div
                  key={point}
                  className="rounded-[1.15rem] border border-white/10 bg-white/[0.03] px-4 py-4 text-sm font-medium text-white/78"
                >
                  {point}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[1.5rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.02))] p-4 sm:p-5">
            <div className="rounded-[1.3rem] border border-white/10 bg-[#0d131d] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.2em] text-white/38">
                    Assistant Interface
                  </div>
                  <div className="mt-1 text-lg font-semibold text-white">
                    Nora AI
                  </div>
                </div>
                <div className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/64">
                  Operativa
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <div className="rounded-[1rem] border border-white/8 bg-white/[0.03] p-4">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-white/36">
                    Richiesta
                  </div>
                  <div className="mt-2 text-sm leading-7 text-white/82">
                    Nora, stiamo entrando nel picco 20:00. Ho due tavoli in
                    ritardo, cucina sotto pressione e un evento che chiude più
                    tardi del previsto.
                  </div>
                </div>

                <div className="rounded-[1rem] border border-emerald-300/12 bg-emerald-300/[0.08] p-4">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-emerald-50/62">
                    Risposta Nora
                  </div>
                  <div className="mt-2 text-sm leading-7 text-emerald-50/88">
                    Priorità alta sul fronte sala. Rialloca i due tavoli in
                    attesa, alleggerisci il pass per 20 minuti e apri supporto
                    operativo per chiusura evento.
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[1rem] border border-white/8 bg-white/[0.03] p-4">
                    <div className="text-[10px] uppercase tracking-[0.18em] text-white/36">
                      Priorità
                    </div>
                    <div className="mt-2 text-sm leading-7 text-white/80">
                      Saturazione sala e attrito evento
                    </div>
                  </div>

                  <div className="rounded-[1rem] border border-white/8 bg-white/[0.03] p-4">
                    <div className="text-[10px] uppercase tracking-[0.18em] text-white/36">
                      Azione suggerita
                    </div>
                    <div className="mt-2 text-sm leading-7 text-white/80">
                      Riassegna risorse e apri ordine di servizio interno
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
