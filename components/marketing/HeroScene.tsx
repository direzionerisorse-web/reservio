const serviceSignals = [
  { label: "Prenotazioni", value: "arrivi concentrati alle 20:00" },
  { label: "Sala", value: "due tavoli stanno creando attesa" },
  { label: "Eventi", value: "chiusura privata da isolare" },
];

export default function HeroScene() {
  return (
    <div className="relative min-h-[600px] overflow-hidden rounded-[3rem] bg-[radial-gradient(circle_at_18%_16%,rgba(255,255,255,0.95),transparent_23%),radial-gradient(circle_at_78%_18%,rgba(214,178,114,0.28),transparent_24%),linear-gradient(145deg,#fffaf2,#dfd1bf)] p-6 shadow-[0_34px_100px_rgba(84,68,43,0.18)]">
      <div className="pointer-events-none absolute inset-x-8 top-12 h-px bg-gradient-to-r from-transparent via-[#cda765]/45 to-transparent" />
      <div className="pointer-events-none absolute -right-16 top-20 h-72 w-72 rounded-full bg-[#d5aa63]/18 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 left-8 h-72 w-72 rounded-full bg-white/72 blur-3xl" />

      <div className="relative flex h-full min-h-[548px] flex-col justify-between">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-[#9a7a43]">
              Regia operativa
            </div>
            <div className="mt-2 max-w-[320px] text-2xl font-semibold leading-tight text-[#171713]">
              Tutto il servizio in una lettura chiara.
            </div>
          </div>
          <div className="rounded-full bg-[#2b2924] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f7efe3] shadow-[0_14px_32px_rgba(64,52,36,0.18)]">
            turno attivo
          </div>
        </div>

        <div className="relative mt-10 flex flex-1 items-center justify-center">
          <div className="absolute h-[320px] w-[320px] rounded-full bg-[#f6ead8] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_24px_70px_rgba(84,68,43,0.12)]" />
          <div className="absolute h-[230px] w-[230px] rounded-full bg-white/58 shadow-[inset_0_1px_0_rgba(255,255,255,0.86)]" />
          <div className="relative z-10 grid h-[150px] w-[150px] place-items-center rounded-full bg-[#2b2924] text-center shadow-[0_28px_80px_rgba(64,52,36,0.22)]">
            <div>
              <div className="text-[10px] uppercase tracking-[0.22em] text-[#d8bd87]">
                WEPAX
              </div>
              <div className="mt-2 text-xl font-semibold text-[#fbf7ef]">
                Regia
              </div>
              <div className="mt-1 text-[11px] text-[#f3e7d5]/80">
                sala, eventi, priorità
              </div>
            </div>
          </div>

          <div className="absolute left-0 top-6 max-w-[210px] rounded-[1.8rem] bg-white/72 p-5 shadow-[0_18px_48px_rgba(84,68,43,0.14)]">
            <div className="text-[10px] uppercase tracking-[0.18em] text-[#9a7a43]">
              Pressione
            </div>
            <div className="mt-2 text-sm leading-7 text-[#51493f]">
              La sala accelera, la cucina sente il carico, un evento rischia di
              sporcare il ritmo.
            </div>
          </div>

          <div className="absolute right-0 top-20 max-w-[210px] rounded-[1.8rem] bg-[#e5eddd] p-5 shadow-[0_18px_48px_rgba(84,68,43,0.14)]">
            <div className="text-[10px] uppercase tracking-[0.18em] text-[#5d744f]">
              Nora
            </div>
            <div className="mt-2 text-sm leading-7 text-[#3f5138]">
              Proteggi il fronte sala e separa la chiusura evento dal resto del
              turno.
            </div>
          </div>

          <div className="absolute bottom-4 left-8 max-w-[230px] rounded-[1.8rem] bg-[#fffaf2]/78 p-5 shadow-[0_18px_48px_rgba(84,68,43,0.13)]">
            <div className="text-[10px] uppercase tracking-[0.18em] text-[#9a7a43]">
              Priorità
            </div>
            <div className="mt-2 text-sm leading-7 text-[#51493f]">
              Capisci prima dove intervenire e cosa proteggere subito.
            </div>
          </div>

          <div className="absolute bottom-10 right-10 max-w-[190px] rounded-[1.8rem] bg-[#2b2924] p-5 shadow-[0_20px_54px_rgba(64,52,36,0.18)]">
            <div className="text-[10px] uppercase tracking-[0.18em] text-[#d8bd87]">
              Decisione
            </div>
            <div className="mt-2 text-sm leading-7 text-[#f7efe3]">
              Meno attrito, più ordine nel turno.
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-3">
          {serviceSignals.map((signal) => (
            <div
              key={signal.label}
              className="flex items-center justify-between gap-4 rounded-full bg-white/58 px-4 py-3 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.78)]"
            >
              <span className="font-semibold text-[#2f2b24]">
                {signal.label}
              </span>
              <span className="text-right text-[#6f604d]">{signal.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
