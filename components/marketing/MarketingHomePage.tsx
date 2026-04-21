import Link from "next/link";
import BrandMark from "@/components/marketing/BrandMark";
import Director2050Section from "@/components/marketing/Director2050Section";
import HeroScene from "@/components/marketing/HeroScene";
import NoraSection from "@/components/marketing/NoraSection";
import OperationalDaySection from "@/components/marketing/OperationalDaySection";

const proofBadges = [
  "Prenotazioni",
  "Sala",
  "Eventi",
  "Ordine operativo",
  "Criticità visibili",
] as const;

const systemHighlights = [
  {
    title: "Connette",
    body: "Sala, prenotazioni, eventi e servizio smettono di vivere in strumenti separati.",
    tone: "light",
  },
  {
    title: "Rende visibile",
    body: "Capisci dove si sta creando pressione, cosa proteggere e dove intervenire prima.",
    tone: "warm",
  },
  {
    title: "Ti aiuta a decidere",
    body: "Hai una regia più chiara del turno e indicazioni più leggibili per chi dirige davvero il locale.",
    tone: "dark",
  },
] as const;

export default function MarketingHomePage() {
  return (
    <main className="relative min-h-screen overflow-x-hidden bg-[#f6efe7] text-[#171411]">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,248,240,0.95),transparent_24%),radial-gradient(circle_at_85%_12%,rgba(197,151,82,0.18),transparent_22%),linear-gradient(180deg,#f8f1e8_0%,#efe4d6_52%,#f5eee7_100%)]" />
        <div className="absolute inset-x-0 top-0 h-[620px] bg-[radial-gradient(circle_at_70%_25%,rgba(42,29,22,0.16),transparent_34%)]" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-[1320px] flex-col px-4 pb-16 pt-5 sm:px-6 lg:px-8">
        <header className="rounded-[2rem] border border-white/45 bg-[rgba(255,248,241,0.68)] px-5 py-4 shadow-[0_20px_70px_rgba(58,39,25,0.10)] backdrop-blur-xl sm:px-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <Link href="/" className="w-fit">
              <BrandMark />
            </Link>

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-5">
              <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-[#6e6258]">
                <a href="#sistema" className="transition hover:text-[#171411]">
                  Sistema
                </a>
                <a href="#nora" className="transition hover:text-[#171411]">
                  Nora
                </a>
                <a href="#director-2050" className="transition hover:text-[#171411]">
                  Director 2050
                </a>
                <a href="#demo" className="transition hover:text-[#171411]">
                  Demo
                </a>
              </nav>

              <a
                href="https://app.wepax.it/login"
                className="inline-flex h-11 items-center justify-center rounded-full border border-[#2b1e17] bg-[#1b1511] px-5 text-sm font-semibold text-[#fbf4eb] shadow-[0_14px_34px_rgba(24,17,13,0.22)] transition hover:bg-[#2b211b]"
              >
                Accedi
              </a>
            </div>
          </div>
        </header>

        <section className="mt-8 overflow-hidden rounded-[2.4rem] border border-white/45 bg-[linear-gradient(135deg,rgba(255,250,243,0.96),rgba(236,223,209,0.92))] px-5 py-10 shadow-[0_34px_100px_rgba(74,52,34,0.14)] sm:px-8 sm:py-14 xl:px-10">
          <div className="grid gap-10 xl:grid-cols-[minmax(0,0.56fr)_minmax(420px,0.44fr)] xl:items-center">
            <div className="flex flex-col justify-center">
              <div className="inline-flex w-fit items-center rounded-full border border-[#d8c1a3] bg-white/60 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.32em] text-[#8e6c3d] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]">
                Restaurant operating system
              </div>

              <h1 className="mt-6 max-w-4xl text-[3rem] font-semibold leading-[0.88] tracking-[-0.06em] text-[#171411] sm:text-[4.8rem] xl:text-[5.6rem]">
                Il sistema operativo
                <br />
                del ristorante.
              </h1>

              <p className="mt-6 max-w-2xl text-[17px] leading-8 text-[#5f5347] sm:text-[18px]">
                WEPAX mette insieme prenotazioni, sala, eventi e operatività in
                una regia unica. Con Nora capisci prima dove si sta creando
                pressione, hai più contesto e prendi decisioni con meno attrito.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="#demo"
                  className="inline-flex h-[3.35rem] items-center justify-center rounded-full bg-[#1a1410] px-7 text-sm font-semibold text-[#fbf4eb] shadow-[0_16px_40px_rgba(23,17,13,0.24)] transition hover:bg-[#2a2019]"
                >
                  Richiedi demo
                </a>

                <a
                  href="https://app.wepax.it/login"
                  className="inline-flex h-[3.35rem] items-center justify-center rounded-full border border-white/60 bg-white/65 px-7 text-sm font-semibold text-[#2a241d] shadow-[0_12px_28px_rgba(84,68,43,0.10)] transition hover:bg-white"
                >
                  Accedi alla piattaforma
                </a>
              </div>

              <div className="mt-8 flex flex-wrap gap-2.5">
                {proofBadges.map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center rounded-full border border-white/50 bg-[rgba(255,248,241,0.78)] px-3.5 py-2 text-[11px] font-semibold tracking-[0.08em] text-[#6f604d] shadow-[inset_0_1px_0_rgba(255,255,255,0.84)]"
                  >
                    {badge}
                  </span>
                ))}
              </div>

              <div className="mt-10 max-w-xl rounded-[1.8rem] border border-[rgba(131,95,54,0.16)] bg-[linear-gradient(135deg,rgba(255,249,242,0.78),rgba(240,228,214,0.58))] p-5 shadow-[0_18px_46px_rgba(84,68,43,0.08)]">
                <div className="text-[11px] uppercase tracking-[0.24em] text-[#8e6c3d]">
                  Per chi tiene insieme davvero il locale
                </div>
                <p className="mt-4 text-[16px] leading-8 text-[#4e463d]">
                  Meno strumenti scollegati, più controllo vero. WEPAX nasce
                  per chi deve tenere insieme sala, ritmo, priorità, eventi e
                  criticità senza perdere il quadro del servizio.
                </p>
              </div>
            </div>

            <div className="relative flex items-center justify-center xl:justify-end">
              <div className="pointer-events-none absolute inset-0 rounded-[2.6rem] bg-[radial-gradient(circle_at_50%_40%,rgba(199,151,80,0.22),transparent_34%)] blur-2xl" />
              <div className="relative w-full overflow-hidden rounded-[2.6rem] border border-[rgba(255,255,255,0.4)] bg-[linear-gradient(160deg,rgba(34,24,18,0.96),rgba(52,39,31,0.94))] p-3 shadow-[0_30px_90px_rgba(35,24,19,0.26)]">
                <div className="rounded-[2rem] border border-[rgba(255,255,255,0.08)] bg-[radial-gradient(circle_at_top,rgba(205,160,91,0.18),transparent_24%),linear-gradient(180deg,rgba(41,30,24,1),rgba(24,18,14,1))] p-4 sm:p-5">
                  <div className="mb-4 flex items-center justify-between rounded-[1.4rem] border border-white/10 bg-white/5 px-4 py-3">
                    <div>
                      <div className="text-[10px] uppercase tracking-[0.22em] text-[#cbb08a]">
                        Regia operativa
                      </div>
                      <div className="mt-1 text-sm font-medium text-[#f5ecde]">
                        Visione chiara del servizio
                      </div>
                    </div>
                    <div className="rounded-full border border-[rgba(216,189,135,0.3)] bg-[rgba(216,189,135,0.12)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#dcc08d]">
                      Live
                    </div>
                  </div>

                  <HeroScene />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="sistema" className="mt-16">
          <div className="grid gap-10 xl:grid-cols-[minmax(0,0.76fr)_minmax(0,1.24fr)] xl:items-start">
            <div className="pt-3">
              <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#8e6c3d]">
                Tesi
              </div>

              <h2 className="mt-4 max-w-xl text-[2.7rem] font-semibold leading-[0.92] tracking-[-0.045em] text-[#171411] sm:text-[4.1rem]">
                Non un gestionale.
                <br />
                Una regia.
              </h2>

              <p className="mt-6 max-w-xl text-[17px] leading-8 text-[#5d554a]">
                Il punto non è aggiungere un altro software. Il punto è avere
                una vista unica di quello che sta succedendo nel locale, con
                priorità e criticità finalmente leggibili.
              </p>

              <div className="mt-8 max-w-lg rounded-[1.8rem] border border-[rgba(123,86,49,0.14)] bg-[rgba(255,249,242,0.78)] px-5 py-5 shadow-[0_16px_44px_rgba(84,68,43,0.08)]">
                <p className="text-[20px] leading-9 text-[#2f2b24]">
                  Meno strumenti scollegati, più controllo vero su sala,
                  prenotazioni, eventi e ordine operativo.
                </p>
              </div>
            </div>

            <div className="rounded-[2.6rem] border border-white/45 bg-[linear-gradient(135deg,rgba(255,250,243,0.55),rgba(235,223,209,0.42))] p-4 shadow-[0_24px_70px_rgba(84,68,43,0.08)] sm:p-5">
              <div className="grid gap-4">
                {systemHighlights.map((item) => {
                  const toneClass =
                    item.tone === "dark"
                      ? "bg-[linear-gradient(145deg,#221914,#15100d)] text-[#fbf4e9] border border-[rgba(216,189,135,0.16)] shadow-[0_20px_52px_rgba(23,17,13,0.24)]"
                      : item.tone === "warm"
                        ? "bg-[linear-gradient(135deg,#eadcc9,#d9c1a5)] text-[#342b23] border border-[rgba(145,104,63,0.12)] shadow-[0_16px_34px_rgba(84,68,43,0.08)]"
                        : "bg-[rgba(255,252,247,0.82)] text-[#342b23] border border-white/60 shadow-[0_14px_34px_rgba(84,68,43,0.08)]";

                  const eyebrowClass =
                    item.tone === "dark" ? "text-[#d9bf8e]" : "text-[#8e6c3d]";

                  const bodyClass =
                    item.tone === "dark" ? "text-[#efe3d3]" : "text-[#564e43]";

                  return (
                    <article
                      key={item.title}
                      className={`rounded-[2rem] p-6 sm:p-7 ${toneClass}`}
                    >
                      <div
                        className={`text-[11px] font-semibold uppercase tracking-[0.2em] ${eyebrowClass}`}
                      >
                        {item.title}
                      </div>
                      <p className={`mt-4 text-[17px] leading-8 ${bodyClass}`}>
                        {item.body}
                      </p>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <NoraSection />
        <Director2050Section />
        <OperationalDaySection />

        <footer id="demo" className="mt-14">
          <div className="overflow-hidden rounded-[3rem] bg-[radial-gradient(circle_at_top_left,rgba(214,178,114,0.2),transparent_24%),linear-gradient(135deg,#fffaf2,#e9dece)] px-5 py-10 shadow-[0_30px_90px_rgba(84,68,43,0.15)] sm:px-8 sm:py-14">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#9a7a43]">
                  Demo
                </div>
                <h2 className="mt-3 max-w-3xl text-[2.6rem] font-semibold leading-[0.94] tracking-[-0.04em] text-[#171713] sm:text-[4.25rem]">
                  Porta più ordine nel servizio. E fai lavorare il locale con
                  più chiarezza.
                </h2>
                <p className="mt-5 max-w-2xl text-[17px] leading-8 text-[#5d554a]">
                  La demo introduttiva serve a capire se WEPAX è adatto al tuo
                  ritmo operativo, al tuo modo di lavorare e alla complessità
                  reale del locale.
                </p>
                <p className="mt-6 max-w-xl text-[20px] leading-9 text-[#2f2b24]">
                  Se oggi tieni insieme troppe cose con strumenti separati,
                  questa è la conversazione giusta da aprire.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-4 text-sm text-[#6f604d]">
                  <a href="mailto:info@wepax.it" className="transition hover:text-[#171713]">
                    info@wepax.it
                  </a>
                  <a
                    href="https://app.wepax.it/login"
                    className="transition hover:text-[#171713]"
                  >
                    Accedi
                  </a>
                </div>
              </div>

              <div className="rounded-[2.4rem] bg-white/78 p-7 shadow-[0_24px_70px_rgba(84,68,43,0.13)]">
                <div className="text-[11px] uppercase tracking-[0.22em] text-[#9a7a43]">
                  Prossimo passo
                </div>
                <p className="mt-4 text-[16px] leading-8 text-[#5d554a]">
                  Raccontaci il tipo di locale, il volume del servizio e dove
                  senti più attrito. Ti ricontattiamo per una demo dedicata.
                </p>

                <div className="mt-6 flex flex-col gap-3">
                  <a
                    href="mailto:info@wepax.it?subject=Richiesta%20demo%20WePAX"
                    className="inline-flex h-[3.25rem] items-center justify-center rounded-full bg-[#171713] px-7 text-sm font-semibold text-[#fbf7ef] shadow-[0_16px_38px_rgba(23,23,19,0.18)] transition hover:bg-[#2a2924]"
                  >
                    Richiedi demo
                  </a>
                  <a
                    href="https://app.wepax.it/login"
                    className="inline-flex h-[3.25rem] items-center justify-center rounded-full bg-[#f4ecdf] px-7 text-sm font-semibold text-[#28241d] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition hover:bg-white"
                  >
                    Accedi alla piattaforma
                  </a>
                </div>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
