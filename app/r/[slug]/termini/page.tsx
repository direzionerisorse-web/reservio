import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChevronLeft, FileText, PhoneCall, Mail, MapPin } from "lucide-react";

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

  address?: string | null;
  city?: string | null;
  country?: string | null;

  legal_business_name?: string | null;
  legal_address?: string | null;
  legal_city?: string | null;
  legal_postal_code?: string | null;
  legal_country?: string | null;
  legal_email?: string | null;
  legal_phone?: string | null;

  terms_cancellation_policy?: string | null;
  terms_no_show_policy?: string | null;
  terms_event_policy?: string | null;
  terms_support_text?: string | null;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const restaurant = await loadRestaurant(slug);

  const restaurantName =
    safeOneLine(restaurant?.name) ||
    safeOneLine(restaurant?.slug) ||
    "Ristorante";

  return {
    title: `Termini di utilizzo | ${restaurantName}`,
    description: `Termini di utilizzo di ${restaurantName}.`,
  };
}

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

function buildAddress(parts: Array<unknown>) {
  return parts.map(safeOneLine).filter(Boolean).join(", ");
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
  const legalBusinessName =
    safeOneLine(restaurant.legal_business_name) || restaurantName;

  const contactEmail =
    safeOneLine(restaurant.legal_email) ||
    safeOneLine(restaurant.email) ||
    safeOneLine(restaurant.owner_email);

  const contactPhone =
    safeOneLine(restaurant.legal_phone) || safeOneLine(restaurant.phone);

  const restaurantLogo = safeOneLine(restaurant.logo_url);
  const telHref = contactPhone ? `tel:${phoneForTel(contactPhone)}` : "";

  const legalAddress = buildAddress([
    restaurant.legal_address || restaurant.address,
    [
      safeOneLine(restaurant.legal_postal_code),
      safeOneLine(restaurant.legal_city || restaurant.city),
    ]
      .filter(Boolean)
      .join(" "),
    restaurant.legal_country || restaurant.country,
  ]);

  const cancellationPolicy =
    safeOneLine(restaurant.terms_cancellation_policy) ||
    "Le richieste di annullamento o modifica devono essere comunicate con il maggior anticipo possibile e restano soggette alla disponibilità del locale.";

  const noShowPolicy =
    safeOneLine(restaurant.terms_no_show_policy) ||
    "In caso di mancata presentazione senza avviso, il locale si riserva di applicare le proprie regole organizzative sulle richieste successive.";

  const eventPolicy =
    safeOneLine(restaurant.terms_event_policy) ||
    "Le richieste evento sono soggette a verifica e conferma del locale in base alla disponibilità, al numero di ospiti e all’organizzazione del servizio.";

  const supportText = safeOneLine(restaurant.terms_support_text);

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
              <div className="relative mt-5 h-[96px] w-full max-w-[290px] overflow-hidden sm:h-[108px] sm:max-w-[320px]">
                <Image
                  src={restaurantLogo}
                  alt={`${restaurantName} logo`}
                  fill
                  sizes="320px"
                  className="object-contain object-left"
                  unoptimized
                  priority
                />
              </div>
            ) : null}

            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Termini di utilizzo
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/60 sm:text-[15px]">
              Questi termini regolano l’utilizzo della pagina pubblica del
              locale, delle richieste di prenotazione, delle richieste evento e
              dei relativi strumenti di gestione collegati a{" "}
              <span className="font-semibold text-white">{restaurantName}</span>.
            </p>
          </div>

          <div className="space-y-9 px-5 py-8 sm:space-y-10 sm:px-8 sm:py-10">
            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                1. Identità del locale
              </h2>
              <p className={paragraphClass()}>
                Il servizio è gestito da{" "}
                <span className="font-semibold text-white">
                  {legalBusinessName}
                </span>
                , che utilizza questi strumenti digitali per ricevere
                prenotazioni, richieste di informazioni e richieste evento.
              </p>

              {legalAddress ? (
                <div className="rounded-[1rem] border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-start gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/[0.06] text-white/82">
                      <MapPin className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                        Recapito del locale
                      </div>
                      <div className="mt-1 text-sm font-semibold text-white">
                        {legalAddress}
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                2. Ambito del servizio
              </h2>
              <p className={paragraphClass()}>
                Le pagine pubbliche consentono al cliente di consultare
                informazioni, richiedere una prenotazione, gestirne eventuali
                modifiche, annullarla quando consentito e inviare richieste di
                informazioni o di eventi.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                3. Correttezza delle informazioni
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
                4. Collegamenti personali di gestione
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
                5. Disponibilità e conferma del servizio
              </h2>
              <p className={paragraphClass()}>
                La disponibilità mostrata online riflette l’organizzazione del
                locale nel momento della consultazione e può variare nel tempo.
                Il ristorante può confermare, aggiornare o riorganizzare il
                servizio in presenza di esigenze operative, eventi particolari o
                situazioni straordinarie.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                6. Annullamenti e modifiche
              </h2>
              <p className={paragraphClass()}>{cancellationPolicy}</p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                7. Mancata presentazione
              </h2>
              <p className={paragraphClass()}>{noShowPolicy}</p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                8. Richieste evento
              </h2>
              <p className={paragraphClass()}>{eventPolicy}</p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                9. Utilizzo corretto del servizio
              </h2>
              <p className={paragraphClass()}>
                Non è consentito utilizzare le pagine pubbliche o gli strumenti
                di prenotazione per finalità improprie, illecite, fraudolente o
                tali da compromettere la sicurezza del servizio,
                l’organizzazione del locale o la qualità dell’accoglienza.
              </p>
            </section>

            {supportText ? (
              <section className="space-y-3">
                <h2 className={sectionTitleClass()}>
                  10. Assistenza e reclami
                </h2>
                <p className={paragraphClass()}>{supportText}</p>
              </section>
            ) : null}

            {(contactEmail || contactPhone) && (
              <section className="space-y-3">
                <h2 className={sectionTitleClass()}>
                  {supportText ? "11. Contatti" : "10. Contatti"}
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {contactEmail ? (
                    <a
                      href={`mailto:${contactEmail}`}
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
                            {contactEmail}
                          </div>
                        </div>
                      </div>
                    </a>
                  ) : null}

                  {contactPhone ? (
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
                            {contactPhone}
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