import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, ChevronLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy | WePAX",
  description:
    "Informativa privacy per l'utilizzo delle pagine pubbliche e dei servizi di prenotazione gestiti con WePAX.",
};

function sectionTitleClass() {
  return "text-lg font-semibold tracking-tight text-white sm:text-xl";
}

function paragraphClass() {
  return "text-sm leading-7 text-white/68 sm:text-[15px]";
}

export default function PrivacyPage() {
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
              <ShieldCheck className="h-3.5 w-3.5" />
              Privacy
            </div>

            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Informativa privacy
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/60 sm:text-[15px]">
              Questa pagina descrive in forma sintetica come vengono trattati i
              dati personali raccolti attraverso le pagine pubbliche, i link
              cliente e i servizi di prenotazione gestiti tramite WePAX.
            </p>
          </div>

          <div className="space-y-8 px-5 py-8 sm:px-8 sm:py-10">
            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>1. Titolare del trattamento</h2>
              <p className={paragraphClass()}>
                Il titolare del trattamento è il ristorante o l’attività che
                utilizza WePAX per gestire prenotazioni, comunicazioni e servizi
                collegati all’accoglienza del cliente.
              </p>
              <p className={paragraphClass()}>
                WePAX opera come piattaforma tecnologica di supporto alla
                gestione dei flussi di prenotazione e dei servizi digitali
                collegati.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>2. Dati trattati</h2>
              <p className={paragraphClass()}>
                Possono essere trattati dati identificativi e di contatto, come
                nome, numero di telefono, email, dettagli della prenotazione,
                numero di ospiti, preferenze dichiarate dal cliente e note
                operative utili al servizio.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                3. Finalità del trattamento
              </h2>
              <p className={paragraphClass()}>
                I dati vengono trattati per consentire la richiesta, la gestione,
                la modifica o l’annullamento delle prenotazioni, migliorare
                l’organizzazione dell’accoglienza, fornire assistenza al cliente,
                garantire sicurezza operativa e adempiere a eventuali obblighi
                amministrativi o normativi applicabili.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                4. Base giuridica del trattamento
              </h2>
              <p className={paragraphClass()}>
                Il trattamento può avvenire per esecuzione di misure
                precontrattuali o contrattuali richieste dall’interessato, per
                obblighi di legge, per legittimo interesse organizzativo del
                titolare e, ove richiesto, sulla base del consenso espresso.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                5. Conservazione dei dati
              </h2>
              <p className={paragraphClass()}>
                I dati vengono conservati per il tempo strettamente necessario
                alla gestione del servizio, all’organizzazione operativa del
                locale, agli eventuali obblighi amministrativi e alla tutela del
                titolare in caso di contestazioni.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                6. Comunicazione dei dati
              </h2>
              <p className={paragraphClass()}>
                I dati possono essere trattati da personale autorizzato e da
                fornitori tecnici che supportano il funzionamento della
                piattaforma, esclusivamente nei limiti necessari all’erogazione
                del servizio e secondo misure di sicurezza adeguate.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                7. Diritti dell’interessato
              </h2>
              <p className={paragraphClass()}>
                L’interessato può richiedere, nei casi previsti dalla normativa
                applicabile, accesso, rettifica, aggiornamento, cancellazione,
                limitazione del trattamento, opposizione e portabilità dei dati,
                oltre a proporre reclamo all’autorità competente.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                8. Contatti e aggiornamenti
              </h2>
              <p className={paragraphClass()}>
                Per richieste relative alla privacy è possibile contattare
                direttamente il ristorante o il soggetto che gestisce il
                servizio. Questa informativa può essere aggiornata nel tempo per
                riflettere modifiche operative, organizzative o normative.
              </p>
            </section>

            <div className="rounded-[1.15rem] border border-amber-200/12 bg-amber-300/[0.07] p-4 text-sm leading-7 text-amber-50/88">
              Questa versione è una base pubblica elegante e funzionale per
              eliminare il 404 e rendere il ramo booking coerente. Se vuoi, nel
              passo successivo possiamo trasformarla in una versione più precisa
              con dati legali reali del ristorante, email dedicata, riferimenti
              privacy e testo definitivo.
            </div>
          </div>
        </section>

        <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-white/46">
          <Link href="/termini" className="transition hover:text-white/82">
            Vai ai termini di utilizzo
          </Link>
        </div>
      </div>
    </main>
  );
}