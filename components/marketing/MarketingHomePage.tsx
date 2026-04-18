import Link from "next/link";

import Director2050Section from "@/components/marketing/Director2050Section";
import NoraSection from "@/components/marketing/NoraSection";
import OperationalDaySection from "@/components/marketing/OperationalDaySection";

const proofBadges = [
  "Reservation Engine",
  "Front of House",
  "Events System",
  "Operations",
  "Signal System",
  "Director AI",
];

const thesisCards = [
  {
    title: "Connette",
    body: "Prenotazioni, eventi, tavoli, staff, HACCP e service orders in un ecosistema unico.",
  },
  {
    title: "Osserva",
    body: "Ogni azione genera dati, ogni dato produce segnali, ogni segnale viene interpretato nel contesto del locale.",
  },
  {
    title: "Suggerisce",
    body: "Director AI propone poche azioni utili, spiegabili, contestuali.",
  },
];

export default function MarketingHomePage() {
  return (
    <main className="min-h-screen bg-[#070b10] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_34%),linear-gradient(to_bottom,rgba(255,255,255,0.03),transparent_28%)]" />

      <div className="relative mx-auto flex min-h-screen max-w-[1180px] flex-col px-4 pb-10 pt-4 sm:px-6">
        <header className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] px-4 py-3 backdrop-blur-xl sm:px-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <Link href="/" className="flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-sm font-semibold tracking-[0.2em] text-white/88">
                WX
              </div>
              <div>
                <div className="text-lg font-semibold tracking-[0.18em] text-white">
                  WEPAX
                </div>
                <div className="text-[10px] uppercase tracking-[0.22em] text-white/40">
                  Director AI
                </div>
              </div>
            </Link>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <nav className="flex flex-wrap items-center gap-4 text-sm text-white/62 sm:justify-center">
                <a href="#sistema" className="transition hover:text-white/88">
                  Sistema
                </a>
                <a href="#nora" className="transition hover:text-white/88">
                  Nora
                </a>
                <a href="#director-2050" className="transition hover:text-white/88">
                  Director 2050
                </a>
                <a href="#demo" className="transition hover:text-white/88">
                  Demo
                </a>
              </nav>

              <a
                href="https://app.wepax.it/login"
                className="inline-flex h-10 items-center justify-center rounded-full bg-white px-4 text-sm font-semibold text-[#09101a] transition hover:brightness-105"
              >
                Accedi
              </a>
            </div>
          </div>
        </header>

        <section className="mt-5 overflow-hidden rounded-[1.9rem] border border-white/10 bg-[#0b1017] shadow-[0_24px_80px_rgba(0,0,0,0.34)]">
          <div className="grid gap-8 px-5 py-10 sm:px-8 sm:py-12 lg:grid-cols-[minmax(0,1.1fr)_380px] lg:px-10">
            <div className="flex flex-col justify-center">
              <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-white/44">
                Restaurant Operating System
              </div>
              <h1 className="mt-4 max-w-3xl text-[2.8rem] font-semibold leading-[0.92] tracking-tight text-white sm:text-[4.5rem]">
                Il sistema operativo del ristorante.
              </h1>
              <p className="mt-5 max-w-2xl text-[15px] leading-8 text-white/64 sm:text-[17px]">
                WEPAX unisce prenotazioni, sala, eventi, operations e AI in
                un&apos;unica regia. Con Nora, l&apos;intelligenza operativa
                proprietaria che osserva, interpreta e suggerisce.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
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

              <div className="mt-8 flex flex-wrap gap-2.5">
                {proofBadges.map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-[11px] font-medium tracking-[0.12em] text-white/70"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-[1.5rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.02))] p-4 sm:p-5">
              <div className="rounded-[1.3rem] border border-white/10 bg-[#0d131d] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.2em] text-white/38">
                      Nora
                    </div>
                    <div className="mt-1 text-lg font-semibold text-white">
                      Regia operativa
                    </div>
                  </div>
                  <div className="rounded-full border border-emerald-300/18 bg-emerald-300/[0.1] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-100/88">
                    Live
                  </div>
                </div>

                <div className="mt-5 space-y-3">
                  <div className="rounded-[1rem] border border-white/8 bg-white/[0.03] p-4">
                    <div className="text-[10px] uppercase tracking-[0.18em] text-white/36">
                      Signal System
                    </div>
                    <div className="mt-2 text-sm leading-7 text-white/78">
                      Picco arrivi tra 19:45 e 20:15, due tavoli in ritardo,
                      reparto cucina sotto pressione.
                    </div>
                  </div>

                  <div className="rounded-[1rem] border border-white/8 bg-white/[0.03] p-4">
                    <div className="text-[10px] uppercase tracking-[0.18em] text-white/36">
                      Director AI
                    </div>
                    <div className="mt-2 text-sm leading-7 text-white/78">
                      Anticipa riallocazione sala, rinforza il pass e apri un
                      ordine di servizio per supporto rapido.
                    </div>
                  </div>

                  <div className="rounded-[1rem] border border-white/8 bg-white/[0.03] p-4">
                    <div className="text-[10px] uppercase tracking-[0.18em] text-white/36">
                      Explainability
                    </div>
                    <div className="mt-2 text-sm leading-7 text-white/78">
                      Decisione basata su saturazione slot, ritardo medio,
                      disponibilita staff e storico operativo del servizio.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="sistema" className="mt-5">
          <div className="rounded-[1.7rem] border border-white/10 bg-[#0b1017]/92 px-5 py-8 sm:px-8 sm:py-10">
            <div className="max-w-2xl">
              <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/40">
                Tesi
              </div>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Non un gestionale. Una regia.
              </h2>
            </div>

            <div className="mt-8 grid gap-4 lg:grid-cols-3">
              {thesisCards.map((card) => (
                <article
                  key={card.title}
                  className="rounded-[1.35rem] border border-white/10 bg-white/[0.03] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/38">
                    {card.title}
                  </div>
                  <p className="mt-4 text-sm leading-8 text-white/72 sm:text-[15px]">
                    {card.body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <NoraSection />

        <Director2050Section />

        <OperationalDaySection />

        <footer
          id="demo"
          className="mt-5 rounded-[1.4rem] border border-white/10 bg-[#0b1017]/88 px-5 py-5 sm:px-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-semibold tracking-[0.18em] text-white">
                WEPAX
              </div>
              <div className="mt-1 text-xs uppercase tracking-[0.18em] text-white/36">
                Director AI
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-sm text-white/58">
              <a href="/privacy" className="transition hover:text-white/84">
                Privacy
              </a>
              <a
                href="mailto:info@wepax.it?subject=Richiesta%20demo%20WePAX"
                className="transition hover:text-white/84"
              >
                Richiedi demo
              </a>
              <a
                href="https://app.wepax.it/login"
                className="transition hover:text-white/84"
              >
                Accedi
              </a>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
