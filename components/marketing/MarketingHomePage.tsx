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
];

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
    <main className="relative min-h-screen overflow-x-hidden bg-[#f6f1e8] text-[#171713]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_14%_6%,rgba(255,255,255,0.95),transparent_26%),radial-gradient(circle_at_88%_14%,rgba(201,167,107,0.16),transparent_22%),linear-gradient(180deg,#faf6ef_0%,#f1eadf_52%,#f8f3eb_100%)]" />

      <div className="relative mx-auto flex min-h-screen max-w-[1280px] flex-col px-4 pb-16 pt-5 sm:px-6 lg:px-8">
        <header className="rounded-[2rem] bg-white/72 px-5 py-4 shadow-[0_20px_60px_rgba(84,68,43,0.11)] backdrop-blur-md sm:px-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <Link href="/" className="w-fit">
              <BrandMark />
            </Link>

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-5">
              <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-[#6a6258]">
                <a href="#sistema" className="transition hover:text-[#171713]">
                  Sistema
                </a>
                <a href="#nora" className="transition hover:text-[#171713]">
                  Nora
                </a>
                <a
                  href="#director-2050"
                  className="transition hover:text-[#171713]"
                >
                  Director 2050
                </a>
                <a href="#demo" className="transition hover:text-[#171713]">
                  Demo
                </a>
              </nav>

              <a
                href="https://app.wepax.it/login"
                className="inline-flex h-11 items-center justify-center rounded-full bg-[#171713] px-5 text-sm font-semibold text-[#fbf7ef] shadow-[0_14px_34px_rgba(23,23,19,0.18)] transition hover:bg-[#2a2924]"
              >
                Accedi
              </a>
            </div>
          </div>
        </header>

        <section className="mt-8 overflow-hidden rounded-[3rem] bg-[radial-gradient(circle_at_top_right,rgba(214,178,114,0.2),transparent_26%),linear-gradient(135deg,#fffaf2,#eee4d5)] px-5 py-10 shadow-[0_34px_100px_rgba(84,68,43,0.14)] sm:px-8 sm:py-14 xl:px-10">
          <div className="grid gap-10 xl:grid-cols-[minmax(0,0.58fr)_minmax(400px,0.42fr)] xl:items-center">
            <div className="flex flex-col justify-center">
              <div className="text-[11px] font-semibold uppercase tracking-[0.34em] text-[#9a7a43]">
                Restaurant operating system
              </div>

              <h1 className="mt-5 max-w-4xl text-[2.9rem] font-semibold leading-[0.9] tracking-[-0.055em] text-[#171713] sm:text-[4.6rem] xl:text-[5.35rem]">
                Il sistema operativo del ristorante.
              </h1>

              <p className="mt-6 max-w-2xl text-[17px] leading-8 text-[#5d554a] sm:text-[18px]">
                WEPAX mette insieme prenotazioni, sala, eventi e operatività in
                una regia unica. Con Nora capisci prima dove si sta creando
                pressione, hai più contesto e prendi decisioni con meno attrito.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="#demo"
                  className="inline-flex h-[3.25rem] items-center justify-center rounded-full bg-[#171713] px-7 text-sm font-semibold text-[#fbf7ef] shadow-[0_16px_38px_rgba(23,23,19,0.2)] transition hover:bg-[#2a2924]"
                >
                  Richiedi demo
                </a>
                <a
                  href="https://app.wepax.it/login"
                  className="inline-flex h-[3.25rem] items-center justify-center rounded-full bg-white/70 px-7 text-sm font-semibold text-[#28241d] shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_12px_28px_rgba(84,68,43,0.11)] transition hover:bg-white"
                >
                  Accedi alla piattaforma
                </a>
              </div>

              <div className="mt-8 flex flex-wrap gap-2.5">
                {proofBadges.map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center rounded-full bg-white/68 px-3.5 py-2 text-[11px] font-semibold tracking-[0.08em] text-[#6f604d] shadow-[inset_0_1px_0_rgba(255,255,255,0.82)]"
                  >
                    {badge}
                  </span>
                ))}
              </div>

              <div className="mt-10 max-w-xl">
                <div className="text-[11px] uppercase tracking-[0.22em] text-[#9a7a43]">
                  Per chi tiene insieme davvero il locale
                </div>
                <p className="mt-4 text-[16px] leading-8 text-[#5d554a]">
                  Meno strumenti scollegati, più controllo vero. WEPAX nasce per
                  chi deve tenere insieme sala, ritmo, priorità, eventi e
                  criticità senza perdere il quadro del servizio.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-center xl:justify-end">
              <HeroScene />
            </div>
          </div>
        </section>

        <section id="sistema" className="mt-16">
          <div className="grid gap-10 xl:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] xl:items-start">
            <div className="pt-3">
              <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#9a7a43]">
                Tesi
              </div>

              <h2 className="mt-4 max-w-xl text-[2.5rem] font-semibold leading-[0.95] tracking-[-0.04em] text-[#171713] sm:text-[4rem]">
                Non un gestionale.
                <br />
                Una regia.
              </h2>

              <p className="mt-6 max-w-xl text-[17px] leading-8 text-[#5d554a]">
                Il punto non è aggiungere un altro software. Il punto è avere
                una vista unica di quello che sta succedendo nel locale, con
                priorità e criticità finalmente leggibili.
              </p>

              <p className="mt-8 max-w-lg text-[20px] leading-9 text-[#2f2b24]">
                Meno strumenti scollegati, più controllo vero su sala,
                prenotazioni, eventi e ordine operativo.
              </p>
            </div>

            <div className="grid gap-4 rounded-[2.6rem] bg-white/38 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_20px_60px_rgba(84,68,43,0.08)] sm:p-5">
              {systemHighlights.map((item) => {
                const toneClass =
                  item.tone === "dark"
                    ? "bg-[#25231e] text-[#fbf7ef] shadow-[0_18px_44px_rgba(23,23,19,0.16)]"
                    : item.tone === "warm"
                      ? "bg-[#eadfce] text-[#3b342b] shadow-[0_14px_34px_rgba(84,68,43,0.08)]"
                      : "bg-white/82 text-[#3b342b] shadow-[0_14px_34px_rgba(84,68,43,0.08)]";

                const eyebrowClass =
                  item.tone === "dark" ? "text-[#d8c4a0]" : "text-[#9a7a43]";

                const bodyClass =
                  item.tone === "dark" ? "text-[#f2eadc]" : "text-[#564e43]";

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
                  <a
                    href="mailto:info@wepax.it"
                    className="transition hover:text-[#171713]"
                  >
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