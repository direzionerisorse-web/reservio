import Image from "next/image";

const serviceSignals = [
  { label: "Prenotazioni", value: "Arrivi concentrati tra le 20:00 e le 20:30" },
  { label: "Sala", value: "Due tavoli stanno rallentando il ritmo del turno" },
  { label: "Eventi", value: "Una chiusura privata va tenuta fuori dal flusso principale" },
];

export default function HeroScene() {
  return (
    <div className="relative w-full overflow-hidden rounded-[3rem] bg-[radial-gradient(circle_at_18%_14%,rgba(255,255,255,0.98),transparent_24%),radial-gradient(circle_at_82%_18%,rgba(210,174,109,0.24),transparent_26%),linear-gradient(145deg,#fffaf2,#e8ddcd)] p-6 shadow-[0_30px_80px_rgba(84,68,43,0.14)] sm:p-7 lg:p-8">
      <div className="pointer-events-none absolute inset-x-10 top-10 h-px bg-gradient-to-r from-transparent via-[#caa15d]/35 to-transparent" />
      <div className="pointer-events-none absolute left-8 top-16 h-64 w-64 rounded-full bg-white/45 blur-3xl" />
      <div className="pointer-events-none absolute -right-10 top-12 h-64 w-64 rounded-full bg-[#d8ba85]/18 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full bg-white/50 blur-3xl" />

      <div className="relative">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#9a7a43]">
              Regia operativa
            </div>
            <h3 className="mt-2 max-w-[320px] text-[1.45rem] font-semibold leading-tight tracking-[-0.03em] text-[#171713] sm:text-[1.65rem]">
              Tutto il servizio in una lettura più chiara.
            </h3>
          </div>

          <div className="inline-flex h-10 items-center justify-center rounded-full bg-[#25231e] px-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f6eedf] shadow-[0_12px_28px_rgba(64,52,36,0.16)]">
            turno attivo
          </div>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-[0.92fr_1.08fr] lg:items-stretch">
          <div className="flex flex-col gap-4">
            <div className="rounded-[2.2rem] bg-white/76 p-5 shadow-[0_16px_42px_rgba(84,68,43,0.08)]">
              <div className="flex items-start gap-4">
                <div className="flex h-[88px] w-[74px] shrink-0 items-center justify-center rounded-[1.5rem] bg-[#fbf7f0] p-2.5 shadow-[0_10px_26px_rgba(84,68,43,0.08)]">
                  <Image
                    src="/brand/wepax-director-ai-logo.svg"
                    alt="WEPAX Director AI"
                    width={420}
                    height={520}
                    className="h-full w-full object-contain"
                    priority
                  />
                </div>

                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9a7a43]">
                    WEPAX
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[#544c42]">
                    Meno strumenti separati. Più ordine tra tavoli, servizio,
                    eventi e decisioni da prendere durante il turno.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-[2.2rem] bg-[#e7eedf] p-5 shadow-[0_16px_42px_rgba(84,68,43,0.08)]">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#60764d]">
                Nora
              </div>
              <p className="mt-3 text-[15px] leading-8 text-[#44513c]">
                Ti segnala se una zona si sta riempiendo troppo, se il ritmo si
                sta sporcando o se conviene alleggerire prima di creare attesa.
              </p>
            </div>

            <div className="rounded-[2.2rem] bg-[#25231e] p-5 shadow-[0_18px_46px_rgba(64,52,36,0.16)]">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#d6bc88]">
                Decisione utile
              </div>
              <p className="mt-3 text-[15px] leading-8 text-[#f4ebdc]">
                Sposti prima dove serve, proteggi la sala e continui a far
                lavorare il locale con più equilibrio.
              </p>
            </div>
          </div>

          <div className="rounded-[2.4rem] bg-white/68 p-4 shadow-[0_18px_46px_rgba(84,68,43,0.09)]">
            <div className="rounded-[2rem] bg-[#fbf7f0] px-4 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.92)]">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9a7a43]">
                    Lettura del momento
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[#544c42]">
                    Vedi dove si sta creando pressione prima che il turno si
                    incasini davvero.
                  </p>
                </div>

                <div className="rounded-full bg-[#25231e] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#f6eedf]">
                  in corso
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {serviceSignals.map((signal) => (
                  <div
                    key={signal.label}
                    className="grid gap-2 rounded-[1.35rem] bg-white px-4 py-3 shadow-[0_8px_20px_rgba(84,68,43,0.05)] sm:grid-cols-[110px_minmax(0,1fr)] sm:items-start"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#2f2b24]">
                      {signal.label}
                    </span>
                    <span className="text-sm leading-7 text-[#6a6155]">
                      {signal.value}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-[1.5rem] bg-[#f5ede2] p-4">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9a7a43]">
                    Cosa ti fa vedere
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[#544c42]">
                    Dove stai caricando troppo e quale parte del locale rischia
                    di andare in sofferenza.
                  </p>
                </div>

                <div className="rounded-[1.5rem] bg-[#f2efe8] p-4">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9a7a43]">
                    Cosa puoi fare
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[#544c42]">
                    Spostare prima, distribuire meglio e non aspettare che il
                    problema diventi visibile ai clienti.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
