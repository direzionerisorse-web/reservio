import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChevronLeft, ShieldCheck, PhoneCall, Mail } from "lucide-react";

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
  title: "Privacy",
  description: "Informativa privacy del ristorante.",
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

export default async function RestaurantPrivacyPage({ params }: PageProps) {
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
              <ShieldCheck className="h-3.5 w-3.5" />
              Privacy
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
              Informativa privacy
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/60 sm:text-[15px]">
              Questa informativa descrive come vengono trattati i dati personali
              raccolti attraverso le pagine pubbliche, le richieste di
              prenotazione e i servizi collegati all’accoglienza di{" "}
              <span className="font-semibold text-white">{restaurantName}</span>.
            </p>
          </div>

          <div className="space-y-8 px-5 py-8 sm:px-8 sm:py-10">
            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>1. Titolare del trattamento</h2>
              <p className={paragraphClass()}>
                Il titolare del trattamento è{" "}
                <span className="font-semibold text-white">{restaurantName}</span>,
                che utilizza questi strumenti digitali per la gestione delle
                prenotazioni, delle richieste cliente e delle comunicazioni
                collegate al servizio.
              </p>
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
                il servizio, contattare il cliente in caso di necessità,
                migliorare l’accoglienza e adempiere agli obblighi previsti dalla
                normativa applicabile.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                4. Base giuridica del trattamento
              </h2>
              <p className={paragraphClass()}>
                Il trattamento può fondarsi sull’esecuzione di misure richieste
                dall’interessato, sull’erogazione del servizio, sull’adempimento
                di obblighi di legge, sul legittimo interesse del titolare alla
                corretta organizzazione dell’attività e, ove necessario, sul
                consenso espresso dall’interessato.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className={sectionTitleClass()}>
                5. Conservazione dei dati
              </h2>
              <p className={paragraphClass()}>
                I dati sono conservati per il tempo necessario alla gestione del
                servizio, all’organizzazione operativa del ristorante, agli
                eventuali adempimenti amministrativi e alla tutela del titolare
                in caso di necessità.
              </p>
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