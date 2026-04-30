// app/admin/events/menus/page.tsx
"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  UtensilsCrossed,
  FileText,
  BadgeEuro,
  PenSquare,
  ExternalLink,
  CalendarRange,
  ClipboardList,
  Wine,
  Calculator,
  Store,
} from "lucide-react";
import { useRestaurantStore } from "@/lib/store";

type MenuTemplate = {
  id: string;
  name: string;
  kind: "standard" | "custom";
  target: string;
  adultPrice: number;
  childPrice: number;
  sampleAdults: number;
  sampleChildren: number;
  notes: string;
  items: string[];
};

type RestaurantProfile = {
  id: string;
  name: string | null;
  public_display_name: string | null;
  slug: string | null;
  logo_url: string | null;
  phone: string | null;
  email: string | null;
  owner_email: string | null;
};

type RestaurantProfileResponse = {
  ok?: boolean;
  restaurant?: RestaurantProfile | null;
  error?: string;
};

const MENU_TEMPLATES: MenuTemplate[] = [
  {
    id: "menu-evento-classico",
    name: "Menu Evento Classico",
    kind: "standard",
    target: "Compleanni / cene conviviali",
    adultPrice: 45,
    childPrice: 25,
    sampleAdults: 24,
    sampleChildren: 6,
    notes:
      "Una proposta equilibrata, adatta a ricorrenze familiari e gruppi conviviali.",
    items: [
      "Antipasto misto della casa",
      "Primo stagionale",
      "Secondo con contorno",
      "Dessert",
      "Acqua, vino e caffè",
    ],
  },
  {
    id: "menu-battesimo",
    name: "Menu Battesimo / Comunione",
    kind: "standard",
    target: "Eventi di famiglia",
    adultPrice: 55,
    childPrice: 30,
    sampleAdults: 30,
    sampleChildren: 10,
    notes:
      "Una struttura elegante, ordinata e facile da gestire durante il servizio.",
    items: [
      "Entrée di benvenuto",
      "Antipasto servito",
      "Due primi",
      "Secondo principale",
      "Torta / dessert finale",
    ],
  },
  {
    id: "menu-azienda",
    name: "Menu Aziendale",
    kind: "standard",
    target: "Cene aziendali / gruppi business",
    adultPrice: 50,
    childPrice: 0,
    sampleAdults: 35,
    sampleChildren: 0,
    notes: "Pensato per tempi chiari, servizio ordinato e proposta sobria.",
    items: [
      "Antipasto leggero",
      "Primo unico o doppio primo",
      "Secondo rapido da servizio",
      "Dessert compatto",
      "Bevande concordate",
    ],
  },
  {
    id: "menu-degustazione-premium",
    name: "Menu Degustazione Premium",
    kind: "standard",
    target: "Eventi speciali / clienti alto valore",
    adultPrice: 75,
    childPrice: 35,
    sampleAdults: 20,
    sampleChildren: 4,
    notes:
      "Per occasioni in cui il menu è una parte centrale dell’esperienza.",
    items: [
      "Percorso antipasti",
      "Primo signature",
      "Secondo premium",
      "Dessert dedicato",
      "Abbinamento vini opzionale",
    ],
  },
];

function safeText(value: unknown) {
  return String(value || "").trim();
}

function formatEuro(value: number) {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value);
}

function kindChipCls(kind: MenuTemplate["kind"]) {
  if (kind === "custom") {
    return "bg-violet-300/10 text-violet-100 ring-violet-300/20";
  }

  return "bg-emerald-300/10 text-emerald-100 ring-emerald-300/20";
}

function getSampleTotal(menu: MenuTemplate) {
  return menu.sampleAdults * menu.adultPrice + menu.sampleChildren * menu.childPrice;
}

function getBuilderHref(menu: MenuTemplate) {
  const qp = new URLSearchParams();
  qp.set("template", menu.id);
  qp.set("mode", "custom");
  qp.set("adultPrice", String(menu.adultPrice));
  qp.set("childPrice", String(menu.childPrice));
  qp.set("adults", String(menu.sampleAdults));
  qp.set("children", String(menu.sampleChildren));

  return `/admin/events/menus/builder?${qp.toString()}`;
}

function resolveRestaurantDisplayName(profile: RestaurantProfile | null) {
  return (
    safeText(profile?.public_display_name) ||
    safeText(profile?.name) ||
    "Il tuo ristorante"
  );
}

function MenuListButton({
  menu,
  active,
  onClick,
}: {
  menu: MenuTemplate;
  active: boolean;
  onClick: () => void;
}) {
  const sampleTotal = getSampleTotal(menu);

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "w-full rounded-lg border p-3 text-left transition",
        active
          ? "border-cyan-300/35 bg-cyan-300/[0.08]"
          : "border-white/[0.075] bg-white/[0.025] hover:border-white/15 hover:bg-white/[0.045]",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-slate-50">
            {menu.name}
          </div>
          <div className="mt-1 truncate text-xs text-slate-500">
            {menu.target}
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] ring-1 ${kindChipCls(
            menu.kind,
          )}`}
        >
          {menu.kind === "standard" ? "Pronto" : "Su misura"}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3 text-xs">
        <span className="text-slate-500">Esempio</span>
        <span className="font-semibold text-slate-100">{formatEuro(sampleTotal)}</span>
      </div>
    </button>
  );
}

function DetailMetric({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: JSX.Element;
}) {
  return (
    <div className="rounded-lg border border-white/[0.075] bg-white/[0.025] p-4">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
        {icon}
        {label}
      </div>
      <div className="mt-2 text-lg font-semibold text-slate-50">{value}</div>
    </div>
  );
}

function MenuDetail({ menu }: { menu: MenuTemplate }) {
  const sampleTotal = getSampleTotal(menu);

  return (
    <section className="rounded-lg border border-white/[0.075] bg-white/[0.025] p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-cyan-100 ring-1 ring-cyan-300/18">
            <UtensilsCrossed className="h-3.5 w-3.5" />
            Menu selezionato
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-50">
            {menu.name}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            {menu.notes}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={`/admin/events/menus/builder?template=${encodeURIComponent(
              menu.id,
            )}`}
            className="inline-flex items-center gap-2 rounded-lg bg-white/[0.055] px-4 py-2 text-sm font-semibold text-slate-100 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09]"
          >
            <FileText className="h-4 w-4" />
            Apri bozza
          </Link>
          <Link
            href={getBuilderHref(menu)}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-300/10 px-4 py-2 text-sm font-semibold text-cyan-100 ring-1 ring-cyan-300/22 transition hover:bg-cyan-300/16"
          >
            <PenSquare className="h-4 w-4" />
            Usa questo menu
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-3">
        <DetailMetric
          label="Prezzo adulto"
          value={formatEuro(menu.adultPrice)}
          icon={<BadgeEuro className="h-3.5 w-3.5" />}
        />
        <DetailMetric
          label="Prezzo bambino"
          value={menu.childPrice > 0 ? formatEuro(menu.childPrice) : "Non previsto"}
          icon={<BadgeEuro className="h-3.5 w-3.5" />}
        />
        <DetailMetric
          label="Esempio totale"
          value={formatEuro(sampleTotal)}
          icon={<Calculator className="h-3.5 w-3.5" />}
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_0.72fr]">
        <div className="rounded-lg border border-white/[0.075] bg-black/10 p-4">
          <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
            <ClipboardList className="h-3.5 w-3.5" />
            Portate incluse
          </div>

          <ul className="space-y-2 text-sm leading-5 text-slate-300">
            {menu.items.map((item, idx) => (
              <li key={`${menu.id}:detail:${idx}`} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-200/80" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg border border-cyan-300/14 bg-cyan-300/[0.055] p-4">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-cyan-100">
            <Calculator className="h-3.5 w-3.5" />
            Esempio preventivo
          </div>

          <div className="mt-3 space-y-2 text-sm text-slate-300">
            <div className="flex items-center justify-between gap-3">
              <span>
                Adulti: {menu.sampleAdults} x {formatEuro(menu.adultPrice)}
              </span>
              <span className="font-semibold text-slate-100">
                {formatEuro(menu.sampleAdults * menu.adultPrice)}
              </span>
            </div>

            {menu.sampleChildren > 0 ? (
              <div className="flex items-center justify-between gap-3">
                <span>
                  Bambini: {menu.sampleChildren} x {formatEuro(menu.childPrice)}
                </span>
                <span className="font-semibold text-slate-100">
                  {formatEuro(menu.sampleChildren * menu.childPrice)}
                </span>
              </div>
            ) : null}

            <div className="mt-3 flex items-center justify-between gap-3 border-t border-cyan-200/10 pt-3">
              <span className="font-semibold text-cyan-100">Totale indicativo</span>
              <span className="text-xl font-semibold text-white">
                {formatEuro(sampleTotal)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function EventsMenusPage() {
  const restaurantId = useRestaurantStore((s: any) => {
    return (s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null) as string | null;
  });

  const rid = useMemo(() => safeText(restaurantId), [restaurantId]);

  const [restaurantProfile, setRestaurantProfile] =
    useState<RestaurantProfile | null>(null);
  const [restaurantLoading, setRestaurantLoading] = useState(false);

  const standardMenus = useMemo(
    () => MENU_TEMPLATES.filter((x) => x.kind === "standard"),
    [],
  );
  const [selectedMenuId, setSelectedMenuId] = useState(
    standardMenus[0]?.id || "",
  );

  const selectedMenu = useMemo(
    () =>
      standardMenus.find((menu) => menu.id === selectedMenuId) ||
      standardMenus[0],
    [selectedMenuId, standardMenus],
  );

  const restaurantName = useMemo(
    () => resolveRestaurantDisplayName(restaurantProfile),
    [restaurantProfile],
  );

  const restaurantLogoUrl = useMemo(
    () => safeText(restaurantProfile?.logo_url),
    [restaurantProfile],
  );

  useEffect(() => {
    let cancelled = false;

    async function loadRestaurantProfile() {
      if (!rid) {
        setRestaurantProfile(null);
        return;
      }

      setRestaurantLoading(true);

      try {
        const qp = new URLSearchParams();
        qp.set("restaurantId", rid);

        const res = await fetch(`/api/admin/restaurant-profile?${qp.toString()}`, {
          method: "GET",
          cache: "no-store",
          headers: {
            "x-restaurant-id": rid,
          },
        });

        const payload = (await res.json().catch(() => null)) as
          | RestaurantProfileResponse
          | null;

        if (cancelled) return;

        if (!res.ok || payload?.ok === false || !payload?.restaurant) {
          setRestaurantProfile(null);
          setRestaurantLoading(false);
          return;
        }

        setRestaurantProfile(payload.restaurant);
        setRestaurantLoading(false);
      } catch {
        if (!cancelled) {
          setRestaurantProfile(null);
          setRestaurantLoading(false);
        }
      }
    }

    void loadRestaurantProfile();

    return () => {
      cancelled = true;
    };
  }, [rid]);

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-6 py-2">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <Link
              href="/admin/events"
              className="inline-flex items-center gap-2 rounded-lg bg-white/[0.045] px-3 py-2 text-sm font-semibold text-slate-300 ring-1 ring-white/[0.08] transition hover:bg-white/[0.08] hover:text-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
              Torna a eventi e preventivi
            </Link>

            <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/[0.07] ring-1 ring-white/[0.1]">
                {restaurantLogoUrl ? (
                  <Image
                    src={restaurantLogoUrl}
                    alt={`Logo ${restaurantName}`}
                    width={88}
                    height={88}
                    className="h-full w-full object-contain p-2"
                    priority
                  />
                ) : (
                  <Store className="h-9 w-9 text-cyan-100" />
                )}
              </div>

              <div className="min-w-0">
                <div className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-cyan-100 ring-1 ring-cyan-300/20">
                  <UtensilsCrossed className="h-3.5 w-3.5" />
                  Menu per eventi
                </div>

                <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-50 md:text-3xl">
                  Scegli il menu, poi costruisci il preventivo
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
                  {restaurantLoading
                    ? "Sto preparando i dati del ristorante."
                    : `${restaurantName}: parti da una base pronta, controlla subito il valore indicativo dell’evento e poi adatta la proposta al cliente.`}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/events/menus/builder?mode=custom"
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-300/10 px-4 py-3 text-sm font-semibold text-cyan-100 ring-1 ring-cyan-300/22 transition hover:bg-cyan-300/16"
            >
              <PenSquare className="h-4 w-4" />
              Crea menu su misura
            </Link>

            <Link
              href="/admin/events/manage"
              className="inline-flex items-center gap-2 rounded-lg bg-white/[0.045] px-4 py-3 text-sm font-semibold text-slate-200 ring-1 ring-white/[0.08] transition hover:bg-white/[0.08]"
            >
              <CalendarRange className="h-4 w-4" />
              Agenda eventi
            </Link>
          </div>
        </div>

        {!rid ? (
          <div className="mt-5 rounded-lg bg-amber-300/10 px-4 py-3 text-sm font-semibold text-amber-100 ring-1 ring-amber-300/20">
            Per lavorare sui menu, seleziona prima il ristorante.
          </div>
        ) : null}
      </header>

      <section className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="rounded-lg border border-white/[0.075] bg-white/[0.025] p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                Menu pronti
              </div>
              <h2 className="mt-1 text-lg font-semibold text-slate-50">
                Scegli una base
              </h2>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.055] px-3 py-1.5 text-xs font-semibold text-slate-300 ring-1 ring-white/[0.08]">
              <Wine className="h-3.5 w-3.5" />
              {standardMenus.length}
            </div>
          </div>

          <div className="space-y-2">
            {standardMenus.map((menu) => (
              <MenuListButton
                key={menu.id}
                menu={menu}
                active={selectedMenu?.id === menu.id}
                onClick={() => setSelectedMenuId(menu.id)}
              />
            ))}
          </div>

          <div className="mt-4 rounded-lg border border-cyan-300/14 bg-cyan-300/[0.045] p-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-cyan-100">
              <ClipboardList className="h-4 w-4" />
              Giro semplice
            </div>
            <p className="mt-2 text-sm leading-5 text-slate-400">
              Scegli a sinistra, controlla al centro, poi usa il menu per
              preparare il preventivo.
            </p>
          </div>
        </aside>

        <div className="min-w-0">
          {selectedMenu ? <MenuDetail menu={selectedMenu} /> : null}

          <section className="mt-5 rounded-lg border border-white/[0.075] bg-white/[0.025] p-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-200 ring-1 ring-white/10">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Agenda eventi
                </div>

                <h2 className="mt-3 text-xl font-semibold text-slate-50">
                  Quando il menu è pronto, aggancialo all’evento
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-300">
                  La proposta menu deve diventare utile anche per sala e cucina:
                  data, pax, portate, prezzo e note devono finire nella scheda
                  evento.
                </p>
              </div>

              <Link
                href="/admin/events/manage"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-white/[0.055] px-4 py-3 text-sm font-semibold text-slate-100 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09]"
              >
                <ExternalLink className="h-4 w-4" />
                Apri agenda
              </Link>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}
