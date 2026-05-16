"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Clock3,
  Loader2,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";

type PublicMenuItem = {
  id: string;
  name: string;
  price: string;
  allergens: string[];
  note: string;
  producer: string;
  vintage: string;
  region: string;
  tags: string[];
  image: string;
};

type PublicMenuSection = {
  id: string;
  title: string;
  items: PublicMenuItem[];
};

type PublicMenu = {
  name: string;
  kind: string;
  logoText: string;
  logoImage: string;
  season: string;
  note: string;
  sections: PublicMenuSection[];
  publishedAt: string | null;
  publicVersion: number;
};

type PublicRestaurant = {
  id: string;
  slug: string;
  name: string;
  phone: string | null;
  email: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
};

type PublicMenuResponse = {
  ok?: boolean;
  menu?: PublicMenu;
  restaurant?: PublicRestaurant;
  error?: string;
};

type LoadState = "loading" | "ready" | "unavailable";

type PublicImageProps = {
  src: string | null | undefined;
  alt: string;
  className: string;
  containerClassName?: string;
  loading?: "eager" | "lazy";
  decorative?: boolean;
};

function safeOneLine(value: unknown) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function sectionAnchor(section: PublicMenuSection, index: number) {
  const title = safeOneLine(section.title)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

  return title || `sezione-${index + 1}`;
}

function PublicImage({
  src,
  alt,
  className,
  containerClassName,
  loading = "lazy",
  decorative = false,
}: PublicImageProps) {
  const cleanSrc = safeOneLine(src);
  const [visible, setVisible] = useState(Boolean(cleanSrc));

  useEffect(() => {
    setVisible(Boolean(cleanSrc));
  }, [cleanSrc]);

  if (!cleanSrc || !visible) return null;

  const image = (
    <img
      src={cleanSrc}
      alt={decorative ? "" : alt}
      aria-hidden={decorative ? true : undefined}
      loading={loading}
      className={className}
      onError={() => setVisible(false)}
    />
  );

  if (!containerClassName) return image;

  return <div className={containerClassName}>{image}</div>;
}

function RestaurantLogo({ restaurant }: { restaurant: PublicRestaurant }) {
  const cleanLogo = safeOneLine(restaurant.logoUrl);
  const [showLogo, setShowLogo] = useState(Boolean(cleanLogo));

  useEffect(() => {
    setShowLogo(Boolean(cleanLogo));
  }, [cleanLogo]);

  if (!cleanLogo || !showLogo) return null;

  return (
    <span className="inline-flex shrink-0 items-center rounded-2xl border border-white/10 bg-stone-50/95 px-3 py-2 shadow-sm shadow-black/10">
      <img
        src={cleanLogo}
        alt={restaurant.name}
        loading="eager"
        className="h-8 max-w-[132px] object-contain sm:h-9 sm:max-w-[160px]"
        onError={() => setShowLogo(false)}
      />
    </span>
  );
}

function formatDateItalian(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function phoneHref(phone: string | null) {
  const raw = safeOneLine(phone);
  if (!raw) return "";
  const hasPlus = raw.startsWith("+");
  const digits = raw.replace(/\D+/g, "");
  if (!digits) return "";
  return `tel:${hasPlus ? "+" : ""}${digits}`;
}

function UnavailableState() {
  return (
    <main className="min-h-screen bg-[#11100d] px-5 py-8 text-stone-50">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl items-center justify-center">
        <section className="w-full rounded-3xl border border-white/10 bg-white/[0.06] p-7 text-center shadow-xl shadow-black/20 backdrop-blur">
          <div className="mx-auto mb-5 grid h-12 w-12 place-items-center rounded-full border border-amber-200/20 bg-amber-100/10 text-amber-100">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-amber-100/80">
            Carta non disponibile
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-white md:text-3xl">
            Carta momentaneamente non disponibile.
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-stone-300">
            Riprova più tardi o contatta il locale per informazioni.
          </p>
          <Link
            href="/"
            className="mt-7 inline-flex items-center justify-center rounded-full border border-white/10 bg-white px-5 py-2.5 text-sm font-semibold text-stone-950 transition hover:bg-amber-100"
          >
            Torna alla pagina principale
          </Link>
        </section>
      </div>
    </main>
  );
}

function LoadingState() {
  return (
    <main className="min-h-screen bg-[#11100d] px-5 py-8 text-stone-50">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl items-center justify-center">
        <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-7 text-center shadow-xl shadow-black/20 backdrop-blur">
          <Loader2 className="mx-auto mb-4 h-7 w-7 animate-spin text-amber-100" />
          <p className="text-sm font-medium text-stone-200">Sto preparando la carta…</p>
        </div>
      </div>
    </main>
  );
}

function MenuItemCard({ item }: { item: PublicMenuItem }) {
  const details = [item.producer, item.vintage, item.region].filter(Boolean).join(" · ");
  const hasMeta = Boolean(details || item.note || item.allergens.length || item.tags.length);

  return (
    <article className="border-b border-stone-900/10 py-4 last:border-b-0 sm:py-4.5">
      <div className="flex gap-3.5 sm:gap-4">
        {item.image ? (
          <PublicImage
            src={item.image}
            alt={item.name}
            containerClassName="hidden h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-stone-100 sm:block"
            className="h-full w-full object-cover"
          />
        ) : null}

        <div className="min-w-0 flex-1">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <div className="min-w-0">
              <h3 className="text-[0.98rem] font-semibold leading-snug tracking-tight text-stone-950 sm:text-base">
                {item.name}
              </h3>
              {details ? <p className="mt-1 text-sm leading-5 text-stone-500">{details}</p> : null}
            </div>
            {item.price ? (
              <p className="whitespace-nowrap pt-0.5 text-sm font-semibold text-stone-950">
                {item.price}
              </p>
            ) : null}
          </div>

          {hasMeta ? (
            <div className="mt-2 space-y-2">
              {item.note ? (
                <p className="text-sm leading-6 text-stone-600">{item.note}</p>
              ) : null}

              {item.allergens.length || item.tags.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {item.allergens.map((allergen) => (
                    <span
                      key={`allergen-${item.id}-${allergen}`}
                      className="rounded-full bg-amber-50 px-2 py-0.5 text-[0.68rem] font-medium text-amber-950 ring-1 ring-amber-100"
                    >
                      {allergen}
                    </span>
                  ))}
                  {item.tags.map((tag) => (
                    <span
                      key={`tag-${item.id}-${tag}`}
                      className="rounded-full bg-stone-100 px-2 py-0.5 text-[0.68rem] font-medium text-stone-600"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export default function PublicMenuClient({ token }: { token: string }) {
  const [state, setState] = useState<LoadState>("loading");
  const [menu, setMenu] = useState<PublicMenu | null>(null);
  const [restaurant, setRestaurant] = useState<PublicRestaurant | null>(null);

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();

    async function loadMenu() {
      try {
        setState("loading");
        const response = await fetch(`/api/public/menu/${encodeURIComponent(token)}`, {
          method: "GET",
          headers: {
            accept: "application/json",
          },
          cache: "no-store",
          signal: controller.signal,
        });

        const payload = (await response.json().catch(() => null)) as PublicMenuResponse | null;

        if (!alive) return;

        if (!response.ok || !payload?.ok || !payload.menu || !payload.restaurant) {
          setMenu(null);
          setRestaurant(null);
          setState("unavailable");
          return;
        }

        setMenu(payload.menu);
        setRestaurant(payload.restaurant);
        setState("ready");
      } catch {
        if (!alive) return;
        setMenu(null);
        setRestaurant(null);
        setState("unavailable");
      }
    }

    loadMenu();

    return () => {
      alive = false;
      controller.abort();
    };
  }, [token]);

  const publishedDate = useMemo(
    () => formatDateItalian(menu?.publishedAt ?? null),
    [menu?.publishedAt],
  );
  const contactPhone = phoneHref(restaurant?.phone ?? null);
  const sectionLinks = useMemo(
    () =>
      menu?.sections.map((section, index) => ({
        id: sectionAnchor(section, index),
        label: section.title,
      })) ?? [],
    [menu?.sections],
  );

  if (state === "loading") return <LoadingState />;
  if (state === "unavailable" || !menu || !restaurant) return <UnavailableState />;

  return (
    <main className="min-h-screen scroll-smooth bg-[#f5efe4] text-stone-950">
      <nav className="sticky top-0 z-40 border-b border-white/10 bg-[#11100d]/94 shadow-sm shadow-black/10 backdrop-blur">
        <div className="mx-auto flex max-w-4xl gap-1 overflow-x-auto px-3 sm:px-5">
          {sectionLinks.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="shrink-0 rounded-full px-3 py-2.5 text-[0.7rem] font-medium tracking-[0.02em] text-stone-300 transition hover:bg-white/[0.06] hover:text-amber-100 sm:px-3.5"
            >
              {section.label}
            </a>
          ))}
        </div>
      </nav>

      <section className="relative overflow-hidden bg-[#14110d] text-white">
        <PublicImage
          src={restaurant.coverUrl}
          alt=""
          decorative
          loading="eager"
          containerClassName="absolute inset-0"
          className="h-full w-full object-cover opacity-[0.07]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#14110d]/95 via-[#14110d]/97 to-[#14110d]" />

        <div className="relative mx-auto max-w-4xl px-5 py-4.5 sm:py-5">
          <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-4">
                <RestaurantLogo restaurant={restaurant} />
                <div className="min-w-0">
                  <p className="text-xs font-medium tracking-[0.04em] text-amber-200/75">
                    Carta del locale
                  </p>
                  <p className="mt-0.5 truncate text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                    {restaurant.name}
                  </p>
                </div>
              </div>

              <div className="mt-3.5 border-t border-white/10 pt-3.5">
                <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                  {menu.name}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-400">
                  {menu.season ? <span>{menu.season}</span> : null}
                  {publishedDate ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 className="h-3.5 w-3.5 text-amber-300/70" aria-hidden="true" />
                      Aggiornata il {publishedDate}
                    </span>
                  ) : null}
                </div>
                {menu.note ? (
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-300">
                    {menu.note}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2 sm:max-w-[220px] sm:justify-end">
              {contactPhone ? (
                <a
                  href={contactPhone}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 text-sm font-semibold text-stone-100 transition hover:border-amber-200/50 hover:text-amber-100"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  Chiama
                </a>
              ) : null}
              {restaurant.email ? (
                <a
                  href={`mailto:${restaurant.email}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 text-sm font-semibold text-stone-100 transition hover:border-amber-200/50 hover:text-amber-100"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Scrivici
                </a>
              ) : null}
              {restaurant.slug ? (
                <Link
                  href={`/r/${restaurant.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#d6aa43] px-3.5 py-2 text-sm font-bold text-stone-950 transition hover:bg-amber-200"
                >
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  Prenota un tavolo
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-5 sm:px-5 sm:py-7">
        <div className="space-y-5 sm:space-y-7">
          {menu.sections.map((section, index) => (
            <section
              key={section.id}
              id={sectionAnchor(section, index)}
              className="scroll-mt-16 rounded-3xl border border-stone-900/10 bg-[#fffaf0] px-5 py-5 shadow-sm shadow-stone-900/5 sm:px-6"
            >
              <div className="mb-1 flex items-end justify-between gap-4 border-b border-stone-900/10 pb-3">
                <div>
                  <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-stone-500">
                    {String(index + 1).padStart(2, "0")}
                  </p>
                  <h2 className="mt-1 text-xl font-semibold tracking-tight text-stone-950 sm:text-2xl">
                    {section.title}
                  </h2>
                </div>
              </div>

              <div>
                {section.items.map((item) => (
                  <MenuItemCard key={item.id} item={item} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>

      <footer className="border-t border-stone-900/10 bg-[#ece1d0] px-5 py-5">
        <div className="mx-auto flex max-w-4xl flex-col gap-1.5 text-sm text-stone-600 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-medium text-stone-800">{restaurant.name}</p>
          <p>Per ingredienti e allergeni, chiedi sempre al personale del locale.</p>
        </div>
      </footer>
    </main>
  );
}
