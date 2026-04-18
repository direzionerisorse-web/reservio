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
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_32%),radial-gradient(circle_at_12%_22%,rgba(202,164,110,0.12),transparent_20%),linear-gradient(180deg,rgba(255,255,255,0.03),transparent_26%)]" />

      <div className="relative mx-auto flex min-h-screen max-w-[1240px] flex-col px-4 pb-12 pt-4 sm:px-6">
        <header className="rounded-[1.75rem] border border-white/10 bg-white/[0.045] px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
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
                className="inline-flex h-11 items-center justify-center rounded-full border border-white/12 bg-white px-5 text-sm font-semibold text-[#09101a] transition hover:brightness-105"
              >
                Accedi
              </a>
            </div>
          </div>
        </header>

        <section className="mt-6 overflow-hidden rounded-[2.2rem] border border-white/10 bg-[linear-gradient(180deg,#0b1017,#0a0f15)] shadow-[0_30px_100px_rgba(0,0,0,0.38)]">
          <div className="grid gap-10 px-5 py-10 sm:px-8 sm:py-12 xl:grid-cols-[minmax(0,1.02fr)_500px] xl:px-10">
            <div className="flex flex-col justify-center">
              <div className="text-[11px] font-semibold uppercase tracking-[0.32em] text-white/42">
                Hospitality flagship
              </div>
              <h1 className="mt-5 max-w-4xl text-[3.1rem] font-semibold leading-[0.92] tracking-tight text-white sm:text-[4.8rem] xl:text-[5.4rem]">
                Il sistema operativo del ristorante.
              </h1>
              <p className="mt-6 max-w-2xl text-[16px] leading-8 text-white/68 sm:text-[18px]">
                WEPAX mette insieme prenotazioni, sala, eventi e operatività in
                una regia unica. Con Nora capisci prima dove si sta creando
                pressione, hai più contesto e prendi decisioni con meno attrito.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="#demo"
                  className="inline-flex h-12 items-center justify-center rounded-full bg-white px-6 text-sm font-semibold text-[#09101a] transition hover:brightness-105"
                >
                  Richiedi demo
                </a>
                <a
                  href="https://app.wepax.it/login"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] px-6 text-sm font-semibold text-white/84 transition hover:bg-white/[0.08]"
                >
                  Accedi alla piattaforma
                </a>
              </div>

              <div className="mt-8 flex flex-wrap gap-2.5">
                {proofBadges.map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-[11px] font-medium tracking-[0.1em] text-white/72"
                  >
                    {badge}
                  </span>
                ))}
              </div>

              <div className="mt-10 grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
                <BrandMark />
                <div className="rounded-[1.7rem] border border-white/10 bg-white/[0.03] p-5">
                  <div className="text-[11px] uppercase tracking-[0.22em] text-white/38">
                    Per chi dirige davvero il servizio
                  </div>
                  <p className="mt-4 text-[15px] leading-8 text-white/72">
                    Meno strumenti scollegati, più controllo vero. WEPAX nasce
                    per chi deve tenere insieme sala, ritmo, priorità, eventi e
                    criticità senza perdere il quadro del locale.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center">
              <HeroScene />
            </div>
          </div>
        </section>

        <section id="sistema" className="mt-6">
          <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.02))] px-5 py-8 sm:px-8 sm:py-10">
            <div className="grid gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-start">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/40">
                  Tesi
                </div>
                <h2 className="mt-3 max-w-xl text-3xl font-semibold tracking-tight text-white sm:text-[3.2rem]">
                  Non un gestionale. Una regia.
                </h2>
                <p className="mt-5 max-w-xl text-[15px] leading-8 text-white/68 sm:text-[16px]">
                  Il punto non è aggiungere un altro software. Il punto è avere
                  una vista unica di quello che sta succedendo nel locale, con
                  priorità e criticità finalmente leggibili.
                </p>
              </div>

              <div className="grid gap-4">
                <article className="rounded-[1.5rem] border border-white/10 bg-[#0d131c] p-5">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/38">
                    Connette
                  </div>
                  <p className="mt-4 text-[15px] leading-8 text-white/76">
                    Hai una regia unica di sala, prenotazioni ed eventi. Tavoli,
                    team, servizio e ordine operativo smettono di vivere in
                    strumenti separati.
                  </p>
                </article>

                <div className="grid gap-4 md:grid-cols-2">
                  <article className="rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/38">
                      Osserva
                    </div>
                    <p className="mt-4 text-[15px] leading-8 text-white/74">
                      Il sistema ti rende visibili priorità e criticità mentre il
                      servizio accade.
                    </p>
                  </article>

                  <article className="rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/38">
                      Suggerisce
                    </div>
                    <p className="mt-4 text-[15px] leading-8 text-white/74">
                      Non più frasi astratte: hai indicazioni concrete su dove
                      intervenire e cosa proteggere nel turno.
                    </p>
                  </article>
                </div>
              </div>
            </div>
          </div>
        </section>

        <NoraSection />

        <Director2050Section />

        <OperationalDaySection />

        <footer id="demo" className="mt-6">
          <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,#0d131c,#0b1017)] px-5 py-8 shadow-[0_24px_70px_rgba(0,0,0,0.28)] sm:px-8 sm:py-10">
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-end">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/40">
                  Demo
                </div>
                <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  Porta più ordine nel servizio. E più controllo nelle decisioni.
                </h2>
                <p className="mt-4 max-w-2xl text-[15px] leading-8 text-white/66 sm:text-[16px]">
                  La demo introduttiva serve a capire se WEPAX è adatto al tuo
                  ritmo operativo, al tuo modo di lavorare e alla complessità
                  reale del locale.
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

              <div className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] p-5">
                <div className="text-[11px] uppercase tracking-[0.22em] text-white/40">
                  Prossimo passo
                </div>
                <p className="mt-4 text-[15px] leading-8 text-white/74">
                  Raccontaci il tipo di locale, il volume del servizio e dove
                  senti più attrito. Ti ricontattiamo per una demo dedicata.
                </p>
                <div className="mt-6 flex flex-col gap-3">
                  <a
                    href="mailto:info@wepax.it?subject=Richiesta%20demo%20WePAX"
                    className="inline-flex h-12 items-center justify-center rounded-full bg-white px-6 text-sm font-semibold text-[#09101a] transition hover:brightness-105"
                  >
                    Richiedi demo
                  </a>
                  <a
                    href="https://app.wepax.it/login"
                    className="inline-flex h-12 items-center justify-center rounded-full border border-white/12 bg-white/[0.03] px-6 text-sm font-semibold text-white/84 transition hover:bg-white/[0.08]"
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
