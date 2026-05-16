"use client";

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

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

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
    <img
      src={cleanLogo}
      alt={restaurant.name}
      loading="eager"
      className="mx-auto mb-4 h-12 max-w-[160px] object-contain opacity-95"
      onError={() => setShowLogo(false)}
    />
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
    <main className="min-h-screen bg-[#100f0d] px-5 py-8 text-stone-50">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-3xl items-center justify-center">
        <section className="w-full rounded-[2rem] border border-white/10 bg-white/[0.06] p-8 text-center shadow-2xl shadow-black/30 backdrop-blur">
          <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-full border border-amber-200/20 bg-amber-100/10 text-amber-100">
            <AlertCircle className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-[0.28em] text-amber-100/80">
            Carta non disponibile
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
            Carta momentaneamente non disponibile.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-stone-300">
            Riprova più tardi o contatta il locale per informazioni.
          </p>
          <Link
            href="/"
            className="mt-8 inline-flex items-center justify-center rounded-full border border-white/10 bg-white px-5 py-3 text-sm font-semibold text-stone-950 transition hover:bg-amber-100"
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
    <main className="min-h-screen bg-[#100f0d] px-5 py-8 text-stone-50">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-3xl items-center justify-center">
        <div className="rounded-[2rem] border border-white/10 bg-white/[0.06] p-8 text-center shadow-2xl shadow-black/30 backdrop-blur">
          <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-amber-100" />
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
    <article className="border-b border-stone-900/10 bg-[#fbf6ec] py-5 last:border-b-0 md:py-6">
      <div className="flex gap-4">
        {item.image ? (
          <PublicImage
            src={item.image}
            alt={item.name}
            containerClassName="hidden h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-stone-100 sm:block"
            className="h-full w-full object-cover"
          />
        ) : null}

        <div className="min-w-0 flex-1">
          <div className="grid grid-cols-[1fr_auto] items-start gap-4">
            <div className="min-w-0">
              <h3 className="text-base font-semibold leading-snug tracking-tight text-stone-950 md:text-lg">
                {item.name}
              </h3>
              {details ? <p className="mt-1 text-sm leading-5 text-stone-500">{details}</p> : null}
            </div>
            {item.price ? (
              <p className="whitespace-nowrap pt-0.5 text-sm font-semibold text-stone-950 md:text-base">
                {item.price}
              </p>
            ) : null}
          </div>

          {hasMeta ? (
            <div className="mt-2.5 space-y-2">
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
      <nav className="sticky top-0 z-30 border-b border-amber-200/20 bg-[#080806]/95 shadow-sm shadow-black/20 backdrop-blur">
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-5">
          {sectionLinks.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="shrink-0 border-b border-transparent px-4 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-stone-400 transition hover:border-amber-300 hover:text-amber-200"
            >
              {section.label}
            </a>
          ))}
        </div>
      </nav>

      <section className="relative overflow-hidden bg-[#0c0b09] text-white">
        <PublicImage
          src={restaurant.coverUrl}
          alt=""
          decorative
          loading="eager"
          containerClassName="absolute inset-0"
          className="h-full w-full object-cover opacity-16"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0c0b09]/88 via-[#0c0b09]/92 to-[#0c0b09]" />

        <div className="relative mx-auto max-w-6xl px-5 py-10 text-center md:py-12">
          <RestaurantLogo restaurant={restaurant} />

          <p className="mx-auto max-w-3xl font-serif text-4xl font-semibold uppercase tracking-[0.38em] text-white md:text-6xl md:tracking-[0.42em]">
            {restaurant.name}
          </p>

          <div className="mx-auto mt-5 flex max-w-md items-center justify-center gap-3 text-amber-300/70">
            <span className="h-px flex-1 bg-amber-300/30" />
            <span className="h-1.5 w-1.5 rotate-45 bg-amber-300/80" />
            <span className="h-px flex-1 bg-amber-300/30" />
          </div>

          <div className="mt-8 border-y border-white/10 py-6">
            <p className="text-xs font-semibold uppercase tracking-[0.38em] text-amber-200/75">
              Carta del locale
            </p>
            <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-white md:text-4xl">
              {menu.name}
            </h1>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm text-stone-400">
              {publishedDate ? (
                <span className="inline-flex items-center gap-2">
                  <Clock3 className="h-4 w-4 text-amber-300/70" aria-hidden="true" />
                  Aggiornata il {publishedDate}
                </span>
              ) : null}
              {menu.season ? <span>{menu.season}</span> : null}
            </div>
            {menu.note ? (
              <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-stone-300">
                {menu.note}
              </p>
            ) : null}
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {contactPhone ? (
              <a
                href={contactPhone}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-5 py-2.5 text-sm font-semibold text-stone-100 transition hover:border-amber-200/50 hover:text-amber-100"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                Chiama
              </a>
            ) : null}
            {restaurant.email ? (
              <a
                href={`mailto:${restaurant.email}`}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-5 py-2.5 text-sm font-semibold text-stone-100 transition hover:border-amber-200/50 hover:text-amber-100"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                Scrivici
              </a>
            ) : null}
            {restaurant.slug ? (
              <Link
                href={`/r/${restaurant.slug}`}
                className="inline-flex items-center gap-2 rounded-full bg-[#d6aa43] px-5 py-2.5 text-sm font-bold text-stone-950 transition hover:bg-amber-200"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                Prenota un tavolo
              </Link>
            ) : null}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-8 md:py-12">
        <div className="space-y-10 md:space-y-12">
          {menu.sections.map((section, index) => (
            <section
              key={section.id}
              id={sectionAnchor(section, index)}
              className="scroll-mt-24 overflow-hidden rounded-[1.6rem] border border-stone-900/10 bg-[#fbf6ec] shadow-sm shadow-stone-900/5"
            >
              <div className="border-b border-stone-900/10 bg-[#f1e7d8] px-5 py-5 md:px-7">
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-stone-500">
                  {String(index + 1).padStart(2, "0")}
                </p>
                <h2 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-stone-950 md:text-4xl">
                  {section.title}
                </h2>
              </div>

              <div className="px-5 md:px-7">
                {section.items.map((item) => (
                  <MenuItemCard key={item.id} item={item} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>

      <footer className="border-t border-stone-900/10 bg-[#ebe0d0] px-5 py-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 text-sm text-stone-600 md:flex-row md:items-center md:justify-between">
          <p className="font-medium text-stone-800">{restaurant.name}</p>
          <p>Per ingredienti e allergeni, chiedi sempre al personale del locale.</p>
        </div>
      </footer>
    </main>
  );
}
