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
  "Decisioni più chiare",
];

export default function MarketingHomePage() {
  return (
    <main className="min-h-screen overflow-x-hidden bg-[#f3eee5] text-[#171713]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_16%_8%,rgba(255,255,255,0.95),transparent_28%),radial-gradient(circle_at_86%_18%,rgba(203,164,101,0.2),transparent_22%),linear-gradient(180deg,#fbf7ef_0%,#eee7dc_52%,#f7f2ea_100%)]" />

      <div className="relative mx-auto flex min-h-screen max-w-[1280px] flex-col px-4 pb-12 pt-4 sm:px-6">
        <header className="rounded-[2.4rem] bg-white/75 px-4 py-4 shadow-[0_24px_70px_rgba(64,52,36,0.12)] backdrop-blur-md sm:px-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <Link href="/" className="w-fit">
              <BrandMark compact />
            </Link>

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#5f574d]">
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
                className="inline-flex h-11 items-center justify-center rounded-full bg-[#171713] px-5 text-sm font-semibold text-[#fbf7ef] shadow-[0_16px_35px_rgba(23,23,19,0.18)] transition hover:bg-[#2a2924]"
              >
                Accedi
              </a>
            </div>
          </div>
        </header>

        <section className="mt-6 overflow-hidden rounded-[3.2rem] bg-[radial-gradient(circle_at_top_right,rgba(214,178,114,0.28),transparent_28%),linear-gradient(135deg,#fffaf2,#eee5d7)] px-5 py-10 shadow-[0_34px_100px_rgba(84,68,43,0.16)] sm:px-8 sm:py-14 xl:px-10">
          <div className="grid gap-12 xl:grid-cols-[minmax(0,1.02fr)_520px]">
            <div className="flex flex-col justify-center">
              <div className="text-[11px] font-semibold uppercase tracking-[0.34em] text-[#9a7a43]">
                Hospitality flagship
              </div>
              <h1 className="mt-5 max-w-4xl text-[3.3rem] font-semibold leading-[0.9] tracking-tight text-[#171713] sm:text-[5rem] xl:text-[5.7rem]">
                Il sistema operativo del ristorante.
              </h1>
              <p className="mt-6 max-w-2xl text-[17px] leading-8 text-[#5d554a] sm:text-[19px]">
                WEPAX mette insieme prenotazioni, sala, eventi e operatività in
                una regia unica. Con Nora capisci prima dove si sta creando
                pressione, hai più contesto e prendi decisioni con meno attrito.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="#demo"
                  className="inline-flex h-12 items-center justify-center rounded-full bg-[#171713] px-6 text-sm font-semibold text-[#fbf7ef] shadow-[0_18px_45px_rgba(23,23,19,0.2)] transition hover:bg-[#2a2924]"
                >
                  Richiedi demo
                </a>
                <a
                  href="https://app.wepax.it/login"
                  className="inline-flex h-12 items-center justify-center rounded-full bg-white/60 px-6 text-sm font-semibold text-[#28241d] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_30px_rgba(84,68,43,0.12)] transition hover:bg-white"
                >
                  Accedi alla piattaforma
                </a>
              </div>

              <div className="mt-8 flex flex-wrap gap-2.5">
                {proofBadges.map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center rounded-full bg-white/60 px-3.5 py-2 text-[11px] font-medium tracking-[0.1em] text-[#6f604d] shadow-[inset_0_1px_0_rgba(255,255,255,0.78)]"
                  >
                    {badge}
                  </span>
                ))}
              </div>

              <div className="mt-10 grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
                <BrandMark />
                <div className="flex items-end">
                  <div className="max-w-xl">
                    <div className="text-[11px] uppercase tracking-[0.22em] text-[#9a7a43]">
                      Per chi dirige davvero il servizio
                    </div>
                    <p className="mt-4 text-[16px] leading-8 text-[#5d554a]">
                      Meno strumenti scollegati, più controllo vero. WEPAX nasce
                      per chi deve tenere insieme sala, ritmo, priorità, eventi
                      e criticità senza perdere il quadro del locale.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center">
              <HeroScene />
            </div>
          </div>
        </section>

        <section id="sistema" className="mt-14">
          <div className="grid gap-10 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:items-start">
            <div className="pt-4">
              <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#9a7a43]">
                Tesi
              </div>
              <h2 className="mt-3 max-w-xl text-3xl font-semibold tracking-tight text-[#171713] sm:text-[3.5rem]">
                Non un gestionale. Una regia.
              </h2>
              <p className="mt-5 max-w-xl text-[17px] leading-8 text-[#5d554a]">
                Il punto non è aggiungere un altro software. Il punto è avere
                una vista unica di quello che sta succedendo nel locale, con
                priorità e criticità finalmente leggibili.
              </p>
              <p className="mt-8 max-w-lg text-[19px] leading-9 text-[#2f2b24]">
                Meno strumenti scollegati, più controllo vero su sala,
                prenotazioni, eventi e ordine operativo.
              </p>
            </div>

            <div className="grid gap-5">
              <article className="overflow-hidden rounded-[2.5rem] bg-white/75 p-7 shadow-[0_24px_70px_rgba(84,68,43,0.12)]">
                <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9a7a43]">
                  Connette
                </div>
                <p className="mt-5 max-w-2xl text-[20px] leading-9 text-[#2f2b24]">
                  Hai una regia unica di sala, prenotazioni ed eventi. Tavoli,
                  team, servizio e ordine operativo smettono di vivere in
                  strumenti separati.
                </p>
              </article>

              <div className="grid gap-5 md:grid-cols-[1.08fr_0.92fr]">
                <article className="rounded-[2.2rem] bg-[#e7ded1] p-6 shadow-[0_18px_50px_rgba(84,68,43,0.1)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8c6b37]">
                    Osserva
                  </div>
                  <p className="mt-4 text-[16px] leading-8 text-[#51493f]">
                    Il sistema ti rende visibili priorità e criticità mentre il
                    servizio accade.
                  </p>
                </article>

                <article className="rounded-[2.2rem] bg-[#ded0bd] p-6 shadow-[0_18px_50px_rgba(84,68,43,0.1)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#806137]">
                    Suggerisce
                  </div>
                  <p className="mt-4 text-[16px] leading-8 text-[#51493f]">
                    Non più frasi astratte: hai indicazioni concrete su dove
                    intervenire e cosa proteggere nel turno.
                  </p>
                </article>
              </div>
            </div>
          </div>
        </section>

        <NoraSection />

        <Director2050Section />

        <OperationalDaySection />

        <footer id="demo" className="mt-14">
          <div className="overflow-hidden rounded-[3rem] bg-[radial-gradient(circle_at_top_left,rgba(214,178,114,0.2),transparent_24%),linear-gradient(135deg,#fffaf2,#e8ddcd)] px-5 py-10 shadow-[0_30px_90px_rgba(84,68,43,0.16)] sm:px-8 sm:py-14">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#9a7a43]">
                  Demo
                </div>
                <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-[#171713] sm:text-[4rem]">
                  Porta più ordine nel servizio. E fai lavorare il locale con più chiarezza.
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
                  <Link href="/privacy" className="transition hover:text-[#171713]">
                    Privacy
                  </Link>
                  <a
                    href="https://app.wepax.it/login"
                    className="transition hover:text-[#171713]"
                  >
                    Accedi
                  </a>
                </div>
              </div>

              <div className="rounded-[2.4rem] bg-white/70 p-6 shadow-[0_24px_70px_rgba(84,68,43,0.14)]">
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
                    className="inline-flex h-12 items-center justify-center rounded-full bg-[#171713] px-6 text-sm font-semibold text-[#fbf7ef] shadow-[0_18px_45px_rgba(23,23,19,0.18)] transition hover:bg-[#2a2924]"
                  >
                    Richiedi demo
                  </a>
                  <a
                    href="https://app.wepax.it/login"
                    className="inline-flex h-12 items-center justify-center rounded-full bg-[#f4ecdf] px-6 text-sm font-semibold text-[#28241d] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition hover:bg-white"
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
