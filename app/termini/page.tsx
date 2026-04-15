import type { Metadata } from "next";
import Link from "next/link";
import { FileText, ChevronLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Termini di utilizzo | WePAX",
  description:
    "Termini di utilizzo delle pagine pubbliche e dei servizi di prenotazione gestiti con WePAX.",
};

function sectionTitleClass() {
  return "text-lg font-semibold tracking-tight text-white sm:text-xl";
}

function paragraphClass() {
  return "text-sm leading-7 text-white/68 sm:text-[15px]";
}

export default function TerminiPage() {
  return (
    <main className="min-h-screen bg-[#070b10] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_34%),linear-gradient(to_bottom,rgba(255,255,255,0.02),transparent_28%)]" />

      <div className="relative mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-white/78 transition hover:bg-white/[0.08]"
          >
            <ChevronLeft className="h-4 w-4" />
            Torna indietro
          </Link>
        </div>

        <section className="overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#0b1017] shadow-[0_24px_70px_rgba(0,0,0,0.28)]">
          <div className="border-b border-white/10 px-5 py-8 sm:px-8 sm:py-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/62">
              <FileText className="h-3.5 w-3.5" />
              Termini
            </div>

            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Termini di utilizzo
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/60 sm:text-[15px]">
              Questi termini regolano l’uso delle pagine pubbliche, dei link
              personali cliente e delle funzionalità di prenotazione e gestione
              self-service offerte tramite WePAX.
            </p>
          </div>

          <div className="space-y-8 px-5 py-8 sm:px-8 sm:py-10">
            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                1. Ambito di utilizzo del servizio
              </h2>
              <p className={paragraphClass()}>
                Le pagine pubbliche consentono al cliente di richiedere,
                consultare, modificare o annullare prenotazioni, nonché di
                accedere a strumenti collegati all’accoglienza e alla gestione
                del servizio.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                2. Correttezza delle informazioni
              </h2>
              <p className={paragraphClass()}>
                Il cliente si impegna a fornire dati veritieri, aggiornati e
                completi. Informazioni inesatte o incomplete possono impedire la
                corretta gestione della prenotazione o compromettere la qualità
                del servizio.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                3. Link personali e accesso riservato
              </h2>
              <p className={paragraphClass()}>
                I link personali di gestione prenotazione sono destinati
                esclusivamente al cliente che li riceve. Devono essere
                conservati con attenzione e non condivisi con soggetti non
                autorizzati.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                4. Disponibilità e modifiche operative
              </h2>
              <p className={paragraphClass()}>
                La disponibilità mostrata online dipende dalla situazione reale
                del locale e può variare nel tempo. Il ristorante si riserva di
                confermare, adeguare o rifiutare richieste in presenza di limiti
                organizzativi, eventi straordinari o esigenze di servizio.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                5. Modifica e annullamento prenotazioni
              </h2>
              <p className={paragraphClass()}>
                Le possibilità di modifica o annullamento possono dipendere dalle
                regole del ristorante, dall’orario della richiesta, dalla
                disponibilità residua e da eventuali condizioni specifiche
                comunicate al cliente.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                6. Limitazioni di responsabilità
              </h2>
              <p className={paragraphClass()}>
                WePAX fornisce l’infrastruttura digitale del servizio, mentre il
                rapporto operativo con il cliente resta in capo al ristorante che
                utilizza la piattaforma. Eventuali aspetti relativi a conferme,
                disponibilità finali, tempi di servizio o condizioni commerciali
                dipendono dal soggetto che gestisce il locale.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                7. Uso corretto del servizio
              </h2>
              <p className={paragraphClass()}>
                Non è consentito utilizzare le pagine pubbliche per finalità
                abusive, fraudolente, illecite o tali da compromettere il
                funzionamento del sistema, la sicurezza del servizio o
                l’organizzazione del locale.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                8. Aggiornamento dei termini
              </h2>
              <p className={paragraphClass()}>
                I presenti termini possono essere aggiornati nel tempo per
                riflettere modifiche tecniche, operative o normative. La
                continuazione dell’uso del servizio comporta l’accettazione della
                versione più recente disponibile.
              </p>
            </section>

            <div className="rounded-[1.15rem] border border-amber-200/12 bg-amber-300/[0.07] p-4 text-sm leading-7 text-amber-50/88">
              Anche questa è una base V1 solida e pulita. Se vuoi, nel passo
              successivo la trasformiamo in versione definitiva con nome legale
              del ristorante, riferimenti commerciali, policy cancellazione più
              precisa e linguaggio finale approvato.
            </div>
          </div>
        </section>

        <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-white/46">
          <Link href="/privacy" className="transition hover:text-white/82">
            Vai all’informativa privacy
          </Link>
        </div>
      </div>
    </main>
  );
}