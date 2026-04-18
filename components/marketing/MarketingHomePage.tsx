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
    <main className="min-h-screen overflow-x-hidden bg-[#090d13] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_32%),radial-gradient(circle_at_12%_22%,rgba(202,164,110,0.12),transparent_20%),radial-gradient(circle_at_88%_34%,rgba(255,255,255,0.08),transparent_18%),linear-gradient(180deg,rgba(255,255,255,0.03),transparent_26%)]" />

      <div className="relative mx-auto flex min-h-screen max-w-[1280px] flex-col px-4 pb-12 pt-4 sm:px-6">
        <header className="rounded-[2.4rem] bg-[linear-gradient(180deg,rgba(255,255,255,0.065),rgba(255,255,255,0.02))] px-4 py-4 shadow-[0_26px_80px_rgba(0,0,0,0.3)] backdrop-blur-sm sm:px-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <Link href="/" className="w-fit">
              <BrandMark compact />
            </Link>

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/64">
                <a href="#sistema" className="transition hover:text-white/88">
                  Sistema
                </a>
                <a href="#nora" className="transition hover:text-white/88">
                  Nora
                </a>
                <a
                  href="#director-2050"
                  className="transition hover:text-white/88"
                >
                  Director 2050
                </a>
                <a href="#demo" className="transition hover:text-white/88">
                  Demo
                </a>
              </nav>

              <a
                href="https://app.wepax.it/login"
                className="inline-flex h-11 items-center justify-center rounded-full bg-white px-5 text-sm font-semibold text-[#09101a] transition hover:brightness-105"
              >
                Accedi
              </a>
            </div>
          </div>
        </header>

        <section className="mt-6 overflow-hidden rounded-[3rem] bg-[radial-gradient(circle_at_top_right,rgba(206,177,118,0.18),transparent_24%),linear-gradient(180deg,#0c1016,#090d13)] px-5 py-10 shadow-[0_40px_120px_rgba(0,0,0,0.42)] sm:px-8 sm:py-14 xl:px-10">
          <div className="grid gap-10 xl:grid-cols-[minmax(0,1.02fr)_520px]">
            <div className="flex flex-col justify-center">
              <div className="text-[11px] font-semibold uppercase tracking-[0.34em] text-white/42">
                Hospitality flagship
              </div>
              <h1 className="mt-5 max-w-4xl text-[3.3rem] font-semibold leading-[0.9] tracking-tight text-white sm:text-[5rem] xl:text-[5.7rem]">
                Il sistema operativo del ristorante.
              </h1>
              <p className="mt-6 max-w-2xl text-[17px] leading-8 text-white/70 sm:text-[19px]">
                WEPAX mette insieme prenotazioni, sala, eventi e operatività in
                una regia unica. Con Nora capisci prima dove si sta creando
                pressione, hai più contesto e prendi decisioni con meno attrito.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="#demo"
                  className="inline-flex h-12 items-center justify-center rounded-full bg-white px-6 text-sm font-semibold text-[#09101a] shadow-[0_18px_45px_rgba(255,255,255,0.14)] transition hover:brightness-105"
                >
                  Richiedi demo
                </a>
                <a
                  href="https://app.wepax.it/login"
                  className="inline-flex h-12 items-center justify-center rounded-full bg-white/[0.06] px-6 text-sm font-semibold text-white/86 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition hover:bg-white/[0.1]"
                >
                  Accedi alla piattaforma
                </a>
              </div>

              <div className="mt-8 flex flex-wrap gap-2.5">
                {proofBadges.map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center rounded-full bg-white/[0.05] px-3.5 py-2 text-[11px] font-medium tracking-[0.1em] text-white/72 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                  >
                    {badge}
                  </span>
                ))}
              </div>

              <div className="mt-10 grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
                <BrandMark />
                <div className="flex items-end">
                  <div className="max-w-xl">
                    <div className="text-[11px] uppercase tracking-[0.22em] text-white/38">
                      Per chi dirige davvero il servizio
                    </div>
                    <p className="mt-4 text-[16px] leading-8 text-white/74">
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

        <section id="sistema" className="mt-8">
          <div className="grid gap-10 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:items-start">
            <div className="pt-4">
              <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-white/40">
                Tesi
              </div>
              <h2 className="mt-3 max-w-xl text-3xl font-semibold tracking-tight text-white sm:text-[3.5rem]">
                Non un gestionale. Una regia.
              </h2>
              <p className="mt-5 max-w-xl text-[17px] leading-8 text-white/68">
                Il punto non è aggiungere un altro software. Il punto è avere
                una vista unica di quello che sta succedendo nel locale, con
                priorità e criticità finalmente leggibili.
              </p>
              <p className="mt-8 max-w-lg text-[19px] leading-9 text-white/82">
                Meno strumenti scollegati, più controllo vero su sala,
                prenotazioni, eventi e ordine operativo.
              </p>
            </div>

            <div className="grid gap-5">
              <article className="overflow-hidden rounded-[2.3rem] bg-[radial-gradient(circle_at_top_right,rgba(205,176,120,0.18),transparent_28%),linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.02))] p-7 shadow-[0_28px_70px_rgba(0,0,0,0.24)]">
                <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/42">
                  Connette
                </div>
                <p className="mt-5 max-w-2xl text-[20px] leading-9 text-white/84">
                  Hai una regia unica di sala, prenotazioni ed eventi. Tavoli,
                  team, servizio e ordine operativo smettono di vivere in
                  strumenti separati.
                </p>
              </article>

              <div className="grid gap-5 md:grid-cols-[1.08fr_0.92fr]">
                <article className="rounded-[2.1rem] bg-[linear-gradient(180deg,rgba(255,255,255,0.045),rgba(255,255,255,0.018))] p-6 shadow-[0_20px_50px_rgba(0,0,0,0.18)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40">
                    Osserva
                  </div>
                  <p className="mt-4 text-[16px] leading-8 text-white/74">
                    Il sistema ti rende visibili priorità e criticità mentre il
                    servizio accade.
                  </p>
                </article>

                <article className="rounded-[2.1rem] bg-black/14 p-6 shadow-[0_20px_50px_rgba(0,0,0,0.18)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40">
                    Suggerisce
                  </div>
                  <p className="mt-4 text-[16px] leading-8 text-white/74">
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

        <footer id="demo" className="mt-10">
          <div className="overflow-hidden rounded-[3rem] bg-[radial-gradient(circle_at_top_left,rgba(205,176,120,0.15),transparent_24%),linear-gradient(180deg,#0e141d,#0a0f15)] px-5 py-10 shadow-[0_34px_100px_rgba(0,0,0,0.34)] sm:px-8 sm:py-14">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-white/40">
                  Demo
                </div>
                <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-[4rem]">
                  Porta più ordine nel servizio. E fai lavorare il locale con più chiarezza.
                </h2>
                <p className="mt-5 max-w-2xl text-[17px] leading-8 text-white/68">
                  La demo introduttiva serve a capire se WEPAX è adatto al tuo
                  ritmo operativo, al tuo modo di lavorare e alla complessità
                  reale del locale.
                </p>
                <p className="mt-6 max-w-xl text-[20px] leading-9 text-white/82">
                  Se oggi tieni insieme troppe cose con strumenti separati,
                  questa è la conversazione giusta da aprire.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-4 text-sm text-white/58">
                  <Link href="/privacy" className="transition hover:text-white/84">
                    Privacy
                  </Link>
                  <a
                    href="https://app.wepax.it/login"
                    className="transition hover:text-white/84"
                  >
                    Accedi
                  </a>
                </div>
              </div>

              <div className="rounded-[2.3rem] bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.025))] p-6 shadow-[0_24px_70px_rgba(0,0,0,0.24)]">
                <div className="text-[11px] uppercase tracking-[0.22em] text-white/40">
                  Prossimo passo
                </div>
                <p className="mt-4 text-[16px] leading-8 text-white/74">
                  Raccontaci il tipo di locale, il volume del servizio e dove
                  senti più attrito. Ti ricontattiamo per una demo dedicata.
                </p>
                <div className="mt-6 flex flex-col gap-3">
                  <a
                    href="mailto:info@wepax.it?subject=Richiesta%20demo%20WePAX"
                    className="inline-flex h-12 items-center justify-center rounded-full bg-white px-6 text-sm font-semibold text-[#09101a] shadow-[0_18px_45px_rgba(255,255,255,0.14)] transition hover:brightness-105"
                  >
                    Richiedi demo
                  </a>
                  <a
                    href="https://app.wepax.it/login"
                    className="inline-flex h-12 items-center justify-center rounded-full bg-white/[0.05] px-6 text-sm font-semibold text-white/84 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition hover:bg-white/[0.09]"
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
