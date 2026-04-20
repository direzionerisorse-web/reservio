const serviceRows = [
  {
    label: "Prenotazioni",
    value: "arrivi concentrati tra 20:00 e 20:30",
  },
  {
    label: "Sala",
    value: "due tavoli in attesa e ritmo da proteggere",
  },
  {
    label: "Eventi",
    value: "chiusura privata da separare dal servizio",
  },
  {
    label: "Nora",
    value: "priorità chiare prima che il turno si irrigidisca",
  },
];

export default function HeroScene() {
  return (
    <div className="relative w-full overflow-hidden rounded-[3rem] bg-[radial-gradient(circle_at_18%_14%,rgba(255,255,255,0.96),transparent_24%),radial-gradient(circle_at_86%_16%,rgba(214,178,114,0.26),transparent_25%),linear-gradient(145deg,#fffaf2,#dfd1bf)] p-6 shadow-[0_34px_100px_rgba(84,68,43,0.18)]">
      <div className="pointer-events-none absolute -right-12 top-8 h-64 w-64 rounded-full bg-[#d5aa63]/18 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-4 h-72 w-72 rounded-full bg-white/72 blur-3xl" />
      <div className="pointer-events-none absolute inset-x-8 top-12 h-px bg-gradient-to-r from-transparent via-[#cda765]/45 to-transparent" />

      <div className="relative">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#9a7a43]">
              Regia operativa
            </div>
            <h3 className="mt-2 max-w-[360px] text-2xl font-semibold leading-tight tracking-[-0.03em] text-[#171713]">
              Una lettura chiara del servizio, senza rumore.
            </h3>
          </div>

          <div className="hidden rounded-full bg-[#2b2924] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f7efe3] shadow-[0_14px_32px_rgba(64,52,36,0.18)] sm:inline-flex">
            turno attivo
          </div>
        </div>

        <div className="mt-7 rounded-[2.25rem] bg-white/66 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_48px_rgba(84,68,43,0.1)]">
          <div className="grid gap-2.5">
            {serviceRows.map((row) => (
              <div
                key={row.label}
                className="grid gap-2 rounded-[1.45rem] bg-[#f7efe3]/78 px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] sm:grid-cols-[132px_minmax(0,1fr)] sm:items-center"
              >
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9a7a43]">
                  {row.label}
                </div>
                <div className="text-sm leading-6 text-[#51493f]">
                  {row.value}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-[1.7rem] bg-[#2b2924] px-5 py-5 shadow-[0_18px_46px_rgba(64,52,36,0.18)]">
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#d8bd87]">
              Decisione utile
            </div>
            <div className="mt-2 text-[1.05rem] font-semibold leading-7 text-[#fbf7ef]">
              Proteggi il fronte sala, alleggerisci il pass e chiudi l’evento
              senza trascinare il resto del turno.
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-4 rounded-full bg-white/58 px-4 py-3 text-xs text-[#6f604d] shadow-[inset_0_1px_0_rgba(255,255,255,0.78)]">
          <span>meno attrito nel servizio</span>
          <span className="h-1.5 w-1.5 rounded-full bg-[#9a7a43]" />
          <span className="text-right">più ordine nelle decisioni</span>
        </div>
      </div>
    </div>
  );
}
