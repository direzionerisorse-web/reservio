import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChevronLeft, FileText, PhoneCall, Mail } from "lucide-react";

type PageProps = {
  params: Promise<{ slug: string }>;
};

type PublicRestaurant = {
  id?: string;
  name?: string | null;
  slug?: string | null;
  email?: string | null;
  owner_email?: string | null;
  phone?: string | null;
  logo_url?: string | null;
  public_enabled?: boolean | null;
};

export const metadata: Metadata = {
  title: "Termini di utilizzo",
  description: "Termini di utilizzo del ristorante.",
};

function sectionTitleClass() {
  return "text-lg font-semibold tracking-tight text-white sm:text-xl";
}

function paragraphClass() {
  return "text-sm leading-7 text-white/68 sm:text-[15px]";
}

function safeOneLine(v: unknown): string {
  return String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function phoneForTel(raw: string) {
  const cleaned = safeOneLine(raw);
  if (!cleaned) return "";
  const hasPlus = cleaned.startsWith("+");
  const digits = cleaned.replace(/[^\d]/g, "");
  if (!digits) return "";
  return hasPlus ? `+${digits}` : digits;
}

async function loadRestaurant(slug: string): Promise<PublicRestaurant | null> {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto =
    h.get("x-forwarded-proto") ||
    (host?.includes("localhost") ? "http" : "https");

  if (!host) return null;

  const res = await fetch(
    `${proto}://${host}/api/public/restaurants/${encodeURIComponent(slug)}`,
    { cache: "no-store" },
  );

  if (!res.ok) return null;

  const json = await res.json().catch(() => null);
  const restaurant = json?.restaurant ?? json?.data ?? json;

  if (!restaurant || typeof restaurant !== "object") return null;
  if (restaurant.public_enabled === false) return null;

  return restaurant as PublicRestaurant;
}

export default async function RestaurantTermsPage({ params }: PageProps) {
  const { slug } = await params;
  const restaurant = await loadRestaurant(slug);

  if (!restaurant) notFound();

  const restaurantName =
    safeOneLine(restaurant.name) || safeOneLine(restaurant.slug) || "Ristorante";
  const restaurantSlug = safeOneLine(restaurant.slug) || slug;
  const restaurantEmail =
    safeOneLine(restaurant.email) || safeOneLine(restaurant.owner_email);
  const restaurantPhone = safeOneLine(restaurant.phone);
  const restaurantLogo = safeOneLine(restaurant.logo_url);
  const telHref = restaurantPhone ? `tel:${phoneForTel(restaurantPhone)}` : "";

  return (
    <main className="min-h-screen bg-[#070b10] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_34%),linear-gradient(to_bottom,rgba(255,255,255,0.02),transparent_28%)]" />

      <div className="relative mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-6 flex flex-wrap gap-3">
          <Link
            href={`/r/${encodeURIComponent(restaurantSlug)}`}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-white/78 transition hover:bg-white/[0.08]"
          >
            <ChevronLeft className="h-4 w-4" />
            Torna al ristorante
          </Link>
        </div>

        <section className="overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#0b1017] shadow-[0_24px_70px_rgba(0,0,0,0.28)]">
          <div className="border-b border-white/10 px-5 py-8 sm:px-8 sm:py-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/62">
              <FileText className="h-3.5 w-3.5" />
              Termini
            </div>

            {restaurantLogo ? (
              <div className="relative mt-5 h-[84px] w-full max-w-[260px] overflow-hidden">
                <Image
                  src={restaurantLogo}
                  alt={`${restaurantName} logo`}
                  fill
                  sizes="260px"
                  className="object-contain object-left"
                  unoptimized
                  priority
                />
              </div>
            ) : null}

            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Termini di utilizzo
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/60 sm:text-[15px]">
              Questi termini disciplinano l’utilizzo delle pagine pubbliche, dei
              servizi di prenotazione e dei collegamenti personali messi a
              disposizione da{" "}
              <span className="font-semibold text-white">{restaurantName}</span>.
            </p>
          </div>

          <div className="space-y-8 px-5 py-8 sm:px-8 sm:py-10">
            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                1. Ambito del servizio
              </h2>
              <p className={paragraphClass()}>
                Le pagine pubbliche consentono al cliente di consultare
                informazioni, richiedere una prenotazione, gestirne eventuali
                modifiche, annullarla quando consentito e utilizzare gli
                strumenti collegati all’accoglienza e all’organizzazione del
                servizio.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                2. Correttezza delle informazioni
              </h2>
              <p className={paragraphClass()}>
                Il cliente si impegna a fornire dati corretti, aggiornati e
                completi. Informazioni inesatte o incomplete possono rendere più
                difficile la gestione della prenotazione o compromettere il buon
                andamento del servizio.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                3. Collegamenti personali di gestione
              </h2>
              <p className={paragraphClass()}>
                Gli strumenti di gestione personale della prenotazione sono
                destinati esclusivamente al cliente che li riceve. Devono essere
                utilizzati con attenzione e non condivisi con soggetti non
                autorizzati.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                4. Disponibilità e conferma del servizio
              </h2>
              <p className={paragraphClass()}>
                La disponibilità mostrata online riflette la situazione
                organizzativa del locale nel momento della consultazione e può
                variare nel tempo. Il ristorante si riserva di confermare,
                aggiornare o riorganizzare il servizio in presenza di esigenze
                gestionali, eventi particolari o situazioni straordinarie.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                5. Modifiche e annullamenti
              </h2>
              <p className={paragraphClass()}>
                La possibilità di modificare o annullare una prenotazione può
                dipendere dal momento della richiesta, dalla disponibilità
                residua e dalle condizioni applicate dal ristorante in relazione
                al servizio richiesto.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                6. Utilizzo corretto del servizio
              </h2>
              <p className={paragraphClass()}>
                Non è consentito utilizzare le pagine pubbliche o gli strumenti
                di prenotazione per finalità improprie, illecite, fraudolente o
                tali da compromettere la sicurezza del servizio,
                l’organizzazione del locale o la qualità dell’accoglienza.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                7. Limitazioni di responsabilità
              </h2>
              <p className={paragraphClass()}>
                Le condizioni operative del servizio, la disponibilità finale, i
                tempi di gestione e l’organizzazione dell’accoglienza dipendono
                dal ristorante che utilizza questi strumenti digitali per il
                rapporto con il cliente.
              </p>
            </section>

            {(restaurantEmail || restaurantPhone) && (
              <section className="space-y-3">
                <h2 className={sectionTitleClass()}>8. Contatti</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {restaurantEmail ? (
                    <a
                      href={`mailto:${restaurantEmail}`}
                      className="rounded-[1rem] border border-white/10 bg-white/[0.03] p-4 transition hover:bg-white/[0.05]"
                    >
                      <div className="flex items-center gap-3">
                        <div className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.06] text-white/82">
                          <Mail className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                            Email
                          </div>
                          <div className="mt-1 truncate text-sm font-semibold text-white">
                            {restaurantEmail}
                          </div>
                        </div>
                      </div>
                    </a>
                  ) : null}

                  {restaurantPhone ? (
                    <a
                      href={telHref}
                      className="rounded-[1rem] border border-white/10 bg-white/[0.03] p-4 transition hover:bg-white/[0.05]"
                    >
                      <div className="flex items-center gap-3">
                        <div className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.06] text-white/82">
                          <PhoneCall className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                            Telefono
                          </div>
                          <div className="mt-1 text-sm font-semibold text-white">
                            {restaurantPhone}
                          </div>
                        </div>
                      </div>
                    </a>
                  ) : null}
                </div>
              </section>
            )}
          </div>
        </section>

        <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-white/46">
          <Link
            href={`/r/${encodeURIComponent(restaurantSlug)}/privacy`}
            className="transition hover:text-white/82"
          >
            Vai all’informativa privacy
          </Link>
        </div>
      </div>
    </main>
  );
}