export default function HeroScene() {
  return (
    <div className="relative overflow-hidden rounded-[2.9rem] bg-[radial-gradient(circle_at_top_right,rgba(214,178,114,0.28),transparent_26%),linear-gradient(135deg,#fffaf2,#e6dccf)] p-6 shadow-[0_32px_90px_rgba(84,68,43,0.18)]">
      <div className="pointer-events-none absolute right-8 top-8 h-44 w-44 rounded-full bg-[#d5aa63]/20 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-6 h-32 w-32 rounded-full bg-white/70 blur-3xl" />

      <div className="relative">
        <div className="rounded-[2.1rem] bg-white/65 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.82)]">
          <div className="flex items-center justify-between gap-5">
            <div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#9a7a43]">
                Regia del servizio
              </div>
              <div className="mt-1 text-[1.35rem] font-semibold text-[#171713]">
                Una visione chiara mentre il locale si muove
              </div>
            </div>
            <div className="rounded-full bg-[#efe1c8] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7a5d2e] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]">
              20:10
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-[1.08fr_0.92fr]">
            <div className="overflow-hidden rounded-[1.9rem] bg-[#f7efe3] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#9a7a43]">
                Scena
              </div>
              <div className="mt-3 h-[320px] rounded-[1.7rem] bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.92),transparent_18%),radial-gradient(circle_at_70%_40%,rgba(213,170,99,0.22),transparent_18%),linear-gradient(180deg,#e9ddcd,#d6c6b1)] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.72)]">
                <div className="flex h-full flex-col justify-between">
                  <div className="grid gap-3">
                    <div className="grid grid-cols-4 gap-2">
                      {["Arrivi", "Sala", "Cucina", "Eventi"].map((item) => (
                        <div
                          key={item}
                          className="rounded-2xl bg-white/60 px-3 py-3 text-center text-[10px] uppercase tracking-[0.14em] text-[#746653] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]"
                        >
                          {item}
                        </div>
                      ))}
                    </div>
                    <div className="max-w-[240px] text-sm leading-7 text-[#51493f]">
                      Capisci prima dove si sta creando pressione e quale parte
                      del servizio va protetta subito.
                    </div>
                  </div>

                  <div className="grid gap-3">
                    <div className="rounded-[1.45rem] bg-white/70 p-4 shadow-[0_16px_38px_rgba(84,68,43,0.12)]">
                      <div className="flex items-center justify-between">
                        <div className="text-[10px] uppercase tracking-[0.16em] text-[#8d744b]">
                          Stato del turno
                        </div>
                        <div className="rounded-full bg-[#dfe8d2] px-2.5 py-1 text-[9px] uppercase tracking-[0.16em] text-[#4b633f]">
                          Attivo
                        </div>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {[
                          ["28", "Tavoli"],
                          ["4", "Criticità"],
                          ["1", "Evento"],
                        ].map(([value, label]) => (
                          <div
                            key={label}
                            className="rounded-xl bg-[#f4eadc] px-3 py-3 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.72)]"
                          >
                            <div className="text-lg font-semibold text-[#171713]">
                              {value}
                            </div>
                            <div className="text-[9px] uppercase tracking-[0.14em] text-[#8a7a65]">
                              {label}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-[1.4rem] bg-white/60 px-4 py-4 text-sm leading-7 text-[#5d554a] shadow-[inset_0_1px_0_rgba(255,255,255,0.72)]">
                      Più contesto sui flussi, meno decisioni prese al buio.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-[1.7rem] bg-white/65 p-5 shadow-[0_16px_38px_rgba(84,68,43,0.12)]">
                <div className="text-[10px] uppercase tracking-[0.18em] text-[#9a7a43]">
                  Priorità
                </div>
                <div className="mt-2 text-sm leading-7 text-[#51493f]">
                  Due tavoli in attesa e un evento in chiusura stanno spostando
                  il ritmo della sala.
                </div>
              </div>

              <div className="rounded-[1.8rem] bg-[#e5eddd] p-5 shadow-[0_18px_42px_rgba(84,68,43,0.12)]">
                <div className="text-[10px] uppercase tracking-[0.18em] text-[#5d744f]">
                  Nora
                </div>
                <div className="mt-2 text-sm leading-7 text-[#3f5138]">
                  Proteggi il fronte sala, alleggerisci il pass e chiudi
                  l&apos;evento senza trascinare il resto del turno.
                </div>
              </div>

              <div className="grid gap-4">
                <div className="rounded-[1.6rem] bg-[#2b2924] p-5 shadow-[0_16px_38px_rgba(64,52,36,0.16)]">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#d8bd87]">
                    Risultato
                  </div>
                  <div className="mt-2 text-sm leading-7 text-[#f7efe3]">
                    Meno attrito nel servizio, più controllo vero sulle
                    decisioni del turno.
                  </div>
                </div>

                <div className="rounded-[1.6rem] bg-white/60 p-5 shadow-[0_16px_38px_rgba(84,68,43,0.1)]">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#9a7a43]">
                    Visione
                  </div>
                  <div className="mt-2 text-sm leading-7 text-[#51493f]">
                    Una regia hospitality chiara, elegante, leggibile.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
