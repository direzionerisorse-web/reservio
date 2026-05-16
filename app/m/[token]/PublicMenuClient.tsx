"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChefHat,
  Clock3,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Sparkles,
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

function initialsFromName(value: string) {
  const words = safeOneLine(value)
    .split(" ")
    .filter(Boolean)
    .slice(0, 2);

  return words.map((word) => word[0]?.toUpperCase()).join("") || "M";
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

function RestaurantMark({ restaurant }: { restaurant: PublicRestaurant }) {
  const cleanLogo = safeOneLine(restaurant.logoUrl);
  const [showLogo, setShowLogo] = useState(Boolean(cleanLogo));
  const initials = initialsFromName(restaurant.name);

  useEffect(() => {
    setShowLogo(Boolean(cleanLogo));
  }, [cleanLogo]);

  return (
    <div className="grid h-16 w-16 place-items-center overflow-hidden rounded-[1.4rem] border border-amber-100/25 bg-stone-950/70 text-amber-50 shadow-2xl shadow-black/30 ring-1 ring-white/10 md:h-20 md:w-20">
      {cleanLogo && showLogo ? (
        <img
          src={cleanLogo}
          alt={restaurant.name}
          loading="eager"
          className="h-full w-full object-cover"
          onError={() => setShowLogo(false)}
        />
      ) : (
        <span className="font-serif text-2xl font-semibold tracking-[0.18em] md:text-3xl">
          {initials}
        </span>
      )}
    </div>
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
    <article className="group overflow-hidden rounded-[1.75rem] border border-stone-900/10 bg-[#fffaf1] shadow-sm shadow-stone-900/5 transition duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-stone-900/10">
      {item.image ? (
        <PublicImage
          src={item.image}
          alt={item.name}
          containerClassName="relative h-52 w-full overflow-hidden bg-stone-100"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        />
      ) : null}

      <div className="p-5 md:p-6">
        <div className="grid grid-cols-[1fr_auto] items-start gap-4">
          <div className="min-w-0">
            <h3 className="text-[1.05rem] font-semibold leading-snug tracking-tight text-stone-950 md:text-lg">
              {item.name}
            </h3>
            {details ? <p className="mt-1.5 text-sm leading-5 text-stone-500">{details}</p> : null}
          </div>
          {item.price ? (
            <p className="rounded-full border border-stone-900/10 bg-white px-3 py-1.5 text-sm font-semibold leading-none text-stone-950 shadow-sm">
              {item.price}
            </p>
          ) : null}
        </div>

        {hasMeta ? (
          <div className="mt-4 space-y-3 border-t border-stone-900/10 pt-4">
            {item.note ? (
              <p className="text-sm leading-6 text-stone-600">{item.note}</p>
            ) : null}

            {item.allergens.length || item.tags.length ? (
              <div className="flex flex-wrap gap-2">
                {item.allergens.map((allergen) => (
                  <span
                    key={`allergen-${item.id}-${allergen}`}
                    className="rounded-full bg-amber-50/80 px-2.5 py-1 text-[0.7rem] font-medium text-amber-950 ring-1 ring-amber-100"
                  >
                    {allergen}
                  </span>
                ))}
                {item.tags.map((tag) => (
                  <span
                    key={`tag-${item.id}-${tag}`}
                    className="rounded-full bg-stone-100 px-2.5 py-1 text-[0.7rem] font-medium text-stone-600"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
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

  if (state === "loading") return <LoadingState />;
  if (state === "unavailable" || !menu || !restaurant) return <UnavailableState />;

  return (
    <main className="min-h-screen bg-[#f8f1e7] text-stone-950">
      <section className="relative overflow-hidden bg-[#100f0d] text-white">
        <PublicImage
          src={restaurant.coverUrl}
          alt=""
          decorative
          loading="eager"
          containerClassName="absolute inset-0"
          className="h-full w-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.22),transparent_34%),linear-gradient(to_bottom,rgba(16,15,13,0.55),rgba(16,15,13,0.86)_55%,#100f0d)]" />

        <div className="relative mx-auto max-w-6xl px-5 py-8 md:py-14">
          <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
            <div className="flex items-center gap-4 md:gap-5">
              <RestaurantMark restaurant={restaurant} />
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.32em] text-amber-100/75">
                  Carta del locale
                </p>
                <p className="mt-2 max-w-xl font-serif text-3xl font-semibold leading-tight tracking-wide text-white md:text-5xl">
                  {restaurant.name}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 md:justify-end">
              {contactPhone ? (
                <a
                  href={contactPhone}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  Chiama
                </a>
              ) : null}
              {restaurant.email ? (
                <a
                  href={`mailto:${restaurant.email}`}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Scrivici
                </a>
              ) : null}
              {restaurant.slug ? (
                <Link
                  href={`/r/${restaurant.slug}`}
                  className="inline-flex items-center gap-2 rounded-full border border-amber-100/40 bg-amber-100 px-4 py-2.5 text-sm font-bold text-stone-950 shadow-lg shadow-black/15 transition hover:bg-white"
                >
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  Prenota un tavolo
                </Link>
              ) : null}
            </div>
          </div>

          <div className="mt-14 max-w-4xl md:mt-20">
            <div className="mb-5 flex flex-wrap gap-2">
              {menu.season ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-amber-100/20 bg-amber-100/10 px-3 py-1.5 text-sm font-medium text-amber-50">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  {menu.season}
                </span>
              ) : null}
              {publishedDate ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-sm font-medium text-stone-100">
                  <Clock3 className="h-4 w-4" aria-hidden="true" />
                  Aggiornata il {publishedDate}
                </span>
              ) : null}
            </div>

            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.32em] text-stone-300">
              Menu
            </p>
            <h1 className="font-serif text-5xl font-semibold tracking-tight text-white md:text-7xl">
              {menu.name}
            </h1>
            {menu.note ? (
              <p className="mt-6 max-w-2xl text-lg leading-8 text-stone-200">
                {menu.note}
              </p>
            ) : (
              <p className="mt-6 max-w-2xl text-lg leading-8 text-stone-200">
                Scopri le proposte disponibili e contatta il locale per informazioni o prenotazioni.
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-10 md:py-16">
        <div className="space-y-14">
          {menu.sections.map((section, index) => (
            <section key={section.id}>
              <div className="mb-6 flex flex-col gap-3 border-b border-stone-900/10 pb-5 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.28em] text-stone-500">
                    {String(index + 1).padStart(2, "0")}
                  </p>
                  <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-stone-950 md:text-5xl">
                    {section.title}
                  </h2>
                </div>
                <p className="text-sm text-stone-500">
                  {section.items.length} {section.items.length === 1 ? "proposta" : "proposte"}
                </p>
              </div>

              <div
                className={cn(
                  "grid gap-4 md:gap-5",
                  section.items.some((item) => item.image)
                    ? "md:grid-cols-2 xl:grid-cols-3"
                    : "md:grid-cols-2",
                )}
              >
                {section.items.map((item) => (
                  <MenuItemCard key={item.id} item={item} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>

      <footer className="border-t border-stone-900/10 bg-[#efe5d7] px-5 py-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 text-sm text-stone-600 md:flex-row md:items-center md:justify-between">
          <p className="font-medium text-stone-800">{restaurant.name}</p>
          <p>Per dettagli su ingredienti e allergeni, chiedi sempre al personale del locale.</p>
        </div>
      </footer>
    </main>
  );
}
