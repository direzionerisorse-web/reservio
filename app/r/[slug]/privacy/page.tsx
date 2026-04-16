import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChevronLeft, ShieldCheck, PhoneCall, Mail, MapPin } from "lucide-react";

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

  privacy_contact_email?: string | null;
  privacy_retention_reservations?: string | null;
  privacy_retention_inquiries?: string | null;
  privacy_extra_text?: string | null;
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
    title: `Privacy | ${restaurantName}`,
    description: `Informativa privacy di ${restaurantName}.`,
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

export default async function RestaurantPrivacyPage({ params }: PageProps) {
  const { slug } = await params;
  const restaurant = await loadRestaurant(slug);

  if (!restaurant) notFound();

  const restaurantName =
    safeOneLine(restaurant.name) || safeOneLine(restaurant.slug) || "Ristorante";
  const restaurantSlug = safeOneLine(restaurant.slug) || slug;
  const legalBusinessName =
    safeOneLine(restaurant.legal_business_name) || restaurantName;

  const privacyEmail =
    safeOneLine(restaurant.privacy_contact_email) ||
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

  const retentionReservations =
    safeOneLine(restaurant.privacy_retention_reservations) ||
    "per il tempo necessario alla gestione della prenotazione e ai successivi adempimenti amministrativi e organizzativi";

  const retentionInquiries =
    safeOneLine(restaurant.privacy_retention_inquiries) ||
    "per il tempo necessario alla gestione della richiesta e ai successivi riscontri operativi";

  const privacyExtraText = safeOneLine(restaurant.privacy_extra_text);
    const emailLabel =
    safeOneLine(restaurant.privacy_contact_email) ? "Email privacy" : "Email";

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
              <ShieldCheck className="h-3.5 w-3.5" />
              Privacy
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
              Informativa privacy
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/60 sm:text-[15px]">
              Questa informativa descrive come vengono trattati i dati personali
              raccolti attraverso le pagine pubbliche, le richieste di
              prenotazione e le richieste di informazioni o eventi collegate a{" "}
              <span className="font-semibold text-white">{restaurantName}</span>.
            </p>
          </div>

          <div className="space-y-9 px-5 py-8 sm:space-y-10 sm:px-8 sm:py-10">
            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>1. Titolare del trattamento</h2>
              <p className={paragraphClass()}>
                Il titolare del trattamento è{" "}
                <span className="font-semibold text-white">
                  {legalBusinessName}
                </span>
                , che utilizza questi strumenti digitali per la gestione delle
                prenotazioni, delle richieste cliente e delle comunicazioni
                collegate al servizio.
              </p>
              {legalAddress ? (
                <div className="rounded-[1rem] border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-start gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/[0.06] text-white/82">
                      <MapPin className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                        Sede / recapito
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
              <h2 className={sectionTitleClass()}>2. Dati trattati</h2>
              <p className={paragraphClass()}>
                Possono essere trattati dati identificativi e di contatto, dati
                relativi alla prenotazione, numero di ospiti, preferenze
                comunicate dal cliente, eventuali richieste particolari e ogni
                altra informazione utile alla corretta organizzazione
                dell’accoglienza e del servizio.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                3. Finalità del trattamento
              </h2>
              <p className={paragraphClass()}>
                I dati vengono trattati per ricevere e gestire prenotazioni,
                consentire modifiche o annullamenti quando previsti, organizzare
                il servizio, rispondere a richieste di informazioni o di eventi,
                contattare il cliente in caso di necessità e adempiere agli
                obblighi previsti dalla normativa applicabile.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                4. Base giuridica del trattamento
              </h2>
              <p className={paragraphClass()}>
                Il trattamento dei dati necessari alla gestione della
                prenotazione o della richiesta informativa si fonda
                sull’esecuzione di misure precontrattuali richieste
                dall’interessato, sull’organizzazione del servizio e
                sull’adempimento di eventuali obblighi di legge. Eventuali
                comunicazioni promozionali vengono invece gestite solo se
                l’interessato presta uno specifico consenso.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                5. Conservazione dei dati
              </h2>
              <div className="space-y-3">
                <p className={paragraphClass()}>
                  I dati relativi alle prenotazioni vengono conservati{" "}
                  <span className="font-semibold text-white">
                    {retentionReservations}
                  </span>
                  .
                </p>
                <p className={paragraphClass()}>
                  I dati relativi alle richieste di informazioni o eventi vengono
                  conservati{" "}
                  <span className="font-semibold text-white">
                    {retentionInquiries}
                  </span>
                  .
                </p>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                6. Comunicazione dei dati
              </h2>
              <p className={paragraphClass()}>
                I dati possono essere trattati da personale autorizzato e da
                soggetti incaricati di supportare il funzionamento dei servizi
                utilizzati dal ristorante, nei limiti strettamente necessari
                all’erogazione del servizio e con adeguate misure di riservatezza
                e sicurezza.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                7. Diritti dell’interessato
              </h2>
              <p className={paragraphClass()}>
                L’interessato può esercitare, nei casi previsti dalla normativa
                applicabile, i diritti di accesso, rettifica, aggiornamento,
                cancellazione, limitazione del trattamento, opposizione e
                portabilità dei dati, oltre alla facoltà di rivolgersi
                all’autorità competente.
              </p>
            </section>

            {privacyExtraText ? (
              <section className="space-y-3">
                <h2 className={sectionTitleClass()}>
                  8. Informazioni aggiuntive
                </h2>
                <p className={paragraphClass()}>{privacyExtraText}</p>
              </section>
            ) : null}

            {(privacyEmail || contactPhone) && (
              <section className="space-y-3">
                <h2 className={sectionTitleClass()}>
                  {privacyExtraText ? "9. Contatti" : "8. Contatti"}
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {privacyEmail ? (
                    <a
                      href={`mailto:${privacyEmail}`}
                      className="rounded-[1rem] border border-white/10 bg-white/[0.03] p-4 transition hover:bg-white/[0.05]"
                    >
                      <div className="flex items-center gap-3">
                        <div className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.06] text-white/82">
                          <Mail className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                            {emailLabel}
                          </div>
                          <div className="mt-1 truncate text-sm font-semibold text-white">
                            {privacyEmail}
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
            href={`/r/${encodeURIComponent(restaurantSlug)}/termini`}
            className="transition hover:text-white/82"
          >
            Vai ai termini di utilizzo
          </Link>
        </div>
      </div>
    </main>
  );
}