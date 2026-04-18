export default function HeroScene() {
  return (
    <div className="relative overflow-hidden rounded-[2.9rem] bg-[radial-gradient(circle_at_top_right,rgba(205,176,120,0.2),transparent_24%),linear-gradient(180deg,#111a26,#0b1017)] p-6 shadow-[0_40px_100px_rgba(0,0,0,0.4)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(205,176,120,0.22),transparent_26%),radial-gradient(circle_at_bottom_left,rgba(255,255,255,0.09),transparent_28%),linear-gradient(180deg,rgba(255,255,255,0.03),transparent_40%)]" />
      <div className="pointer-events-none absolute right-8 top-8 h-40 w-40 rounded-full bg-amber-200/10 blur-3xl" />

      <div className="relative">
        <div className="rounded-[2.1rem] bg-[linear-gradient(135deg,rgba(255,255,255,0.09),rgba(255,255,255,0.02))] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-white/38">
                Regia del servizio
              </div>
              <div className="mt-1 text-[1.35rem] font-semibold text-white">
                Una visione chiara mentre il locale si muove
              </div>
            </div>
            <div className="rounded-full bg-amber-200/[0.08] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-50/84 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
              20:10
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-[1.08fr_0.92fr]">
            <div className="overflow-hidden rounded-[1.9rem] bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.02))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
              <div className="text-[10px] uppercase tracking-[0.18em] text-white/38">
                Scena
              </div>
              <div className="mt-3 h-[320px] rounded-[1.7rem] bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.18),transparent_18%),radial-gradient(circle_at_70%_40%,rgba(255,255,255,0.12),transparent_16%),linear-gradient(180deg,rgba(43,56,70,0.95),rgba(15,21,29,0.95))] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                <div className="flex h-full flex-col justify-between">
                  <div className="grid gap-3">
                    <div className="grid grid-cols-4 gap-2">
                      <div className="rounded-2xl bg-white/[0.08] px-3 py-3 text-center text-[10px] uppercase tracking-[0.14em] text-white/66 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                        Arrivi
                      </div>
                      <div className="rounded-2xl bg-white/[0.08] px-3 py-3 text-center text-[10px] uppercase tracking-[0.14em] text-white/66 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                        Sala
                      </div>
                      <div className="rounded-2xl bg-white/[0.08] px-3 py-3 text-center text-[10px] uppercase tracking-[0.14em] text-white/66 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                        Cucina
                      </div>
                      <div className="rounded-2xl bg-white/[0.08] px-3 py-3 text-center text-[10px] uppercase tracking-[0.14em] text-white/66 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                        Eventi
                      </div>
                    </div>
                    <div className="max-w-[240px] text-sm leading-7 text-white/80">
                      Capisci prima dove si sta creando pressione e quale parte
                      del servizio va protetta subito.
                    </div>
                  </div>

                  <div className="grid gap-3">
                    <div className="rounded-[1.45rem] bg-black/18 p-4 shadow-[0_18px_40px_rgba(0,0,0,0.18)]">
                      <div className="flex items-center justify-between">
                        <div className="text-[10px] uppercase tracking-[0.16em] text-white/44">
                          Stato del turno
                        </div>
                        <div className="rounded-full bg-emerald-300/[0.1] px-2.5 py-1 text-[9px] uppercase tracking-[0.16em] text-emerald-100/82">
                          Attivo
                        </div>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        <div className="rounded-xl bg-white/[0.06] px-3 py-3 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                          <div className="text-lg font-semibold text-white">
                            28
                          </div>
                          <div className="text-[9px] uppercase tracking-[0.14em] text-white/42">
                            Tavoli
                          </div>
                        </div>
                        <div className="rounded-xl bg-white/[0.06] px-3 py-3 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                          <div className="text-lg font-semibold text-white">
                            4
                          </div>
                          <div className="text-[9px] uppercase tracking-[0.14em] text-white/42">
                            Criticità
                          </div>
                        </div>
                        <div className="rounded-xl bg-white/[0.06] px-3 py-3 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                          <div className="text-lg font-semibold text-white">
                            1
                          </div>
                          <div className="text-[9px] uppercase tracking-[0.14em] text-white/42">
                            Evento
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-[1.4rem] bg-white/[0.05] px-4 py-4 text-sm leading-7 text-white/76 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                      Più contesto sui flussi, meno decisioni prese al buio.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-[1.7rem] bg-white/[0.045] p-5 shadow-[0_18px_42px_rgba(0,0,0,0.18)]">
                <div className="text-[10px] uppercase tracking-[0.18em] text-white/38">
                  Priorità
                </div>
                <div className="mt-2 text-sm leading-7 text-white/82">
                  Due tavoli in attesa e un evento in chiusura stanno spostando
                  il ritmo della sala.
                </div>
              </div>

              <div className="rounded-[1.8rem] bg-emerald-300/[0.08] p-5 shadow-[0_20px_46px_rgba(0,0,0,0.18)]">
                <div className="text-[10px] uppercase tracking-[0.18em] text-emerald-50/62">
                  Nora
                </div>
                <div className="mt-2 text-sm leading-7 text-emerald-50/90">
                  Proteggi il fronte sala, alleggerisci il pass e chiudi
                  l&apos;evento senza trascinare il resto del turno.
                </div>
              </div>

              <div className="grid gap-4">
                <div className="rounded-[1.6rem] bg-black/14 p-5 shadow-[0_16px_38px_rgba(0,0,0,0.16)]">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-white/38">
                    Risultato
                  </div>
                  <div className="mt-2 text-sm leading-7 text-white/80">
                    Meno attrito nel servizio, più controllo vero sulle
                    decisioni del turno.
                  </div>
                </div>

                <div className="rounded-[1.6rem] bg-white/[0.04] p-5 shadow-[0_16px_38px_rgba(0,0,0,0.16)]">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-white/38">
                    Visione
                  </div>
                  <div className="mt-2 text-sm leading-7 text-white/80">
                    Una control room hospitality, non una dashboard qualsiasi.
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
