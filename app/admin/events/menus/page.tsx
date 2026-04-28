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
  Layers3,
  PenSquare,
  ExternalLink,
  CalendarRange,
  ClipboardList,
  Sparkles,
  Wine,
  Users2,
  Calculator,
  WalletCards,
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

function InfoCard({
  icon,
  title,
  text,
}: {
  icon: JSX.Element;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-[1.55rem] bg-slate-900/34 p-4 ring-1 ring-white/[0.055]">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-950/38 text-cyan-100 ring-1 ring-cyan-300/14">
          {icon}
        </div>

        <div>
          <h2 className="text-sm font-black text-slate-50">{title}</h2>
          <p className="mt-1 text-sm leading-5 text-slate-400">{text}</p>
        </div>
      </div>
    </div>
  );
}

function PriceBox({
  label,
  value,
  help,
}: {
  label: string;
  value: string;
  help?: string;
}) {
  return (
    <div className="rounded-2xl bg-slate-950/42 p-3 ring-1 ring-white/[0.055]">
      <div className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">
        {label}
      </div>
      <div className="mt-1 text-base font-black text-slate-50">{value}</div>
      {help ? <div className="mt-1 text-xs text-slate-500">{help}</div> : null}
    </div>
  );
}

function MenuCard({ menu }: { menu: MenuTemplate }) {
  const sampleTotal = getSampleTotal(menu);

  return (
    <article className="group overflow-hidden rounded-[2rem] bg-slate-950/58 shadow-[0_18px_48px_rgba(0,0,0,0.2)] ring-1 ring-white/[0.055] transition hover:-translate-y-0.5 hover:bg-slate-950/72 hover:ring-cyan-200/15">
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-black tracking-tight text-slate-50">
                {menu.name}
              </h2>

              <span
                className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] ring-1 ${kindChipCls(
                  menu.kind,
                )}`}
              >
                {menu.kind === "standard" ? "Pronto" : "Su misura"}
              </span>
            </div>

            <p className="mt-2 text-sm leading-6 text-slate-400">
              {menu.notes}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <PriceBox label="Adulto" value={formatEuro(menu.adultPrice)} />
          <PriceBox
            label="Bambino"
            value={menu.childPrice > 0 ? formatEuro(menu.childPrice) : "—"}
            help={menu.childPrice > 0 ? undefined : "Non previsto"}
          />
        </div>

        <div className="mt-3 rounded-2xl bg-cyan-300/[0.07] p-4 ring-1 ring-cyan-300/15">
          <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.14em] text-cyan-100">
            <Calculator className="h-3.5 w-3.5" />
            Esempio preventivo
          </div>

          <div className="mt-3 grid gap-2 text-sm text-slate-300">
            <div className="flex items-center justify-between gap-3">
              <span>
                Adulti: {menu.sampleAdults} × {formatEuro(menu.adultPrice)}
              </span>
              <span className="font-bold text-slate-100">
                {formatEuro(menu.sampleAdults * menu.adultPrice)}
              </span>
            </div>

            {menu.sampleChildren > 0 ? (
              <div className="flex items-center justify-between gap-3">
                <span>
                  Bambini: {menu.sampleChildren} × {formatEuro(menu.childPrice)}
                </span>
                <span className="font-bold text-slate-100">
                  {formatEuro(menu.sampleChildren * menu.childPrice)}
                </span>
              </div>
            ) : null}

            <div className="mt-2 flex items-center justify-between gap-3 border-t border-cyan-200/10 pt-3">
              <span className="font-bold text-cyan-100">Totale indicativo</span>
              <span className="text-lg font-black text-white">
                {formatEuro(sampleTotal)}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-2xl bg-white/[0.035] p-4 ring-1 ring-white/[0.045]">
          <div className="mb-3 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.15em] text-slate-500">
            <ClipboardList className="h-3.5 w-3.5" />
            Portate incluse
          </div>

          <ul className="space-y-2 text-sm leading-5 text-slate-300">
            {menu.items.map((item, idx) => (
              <li key={`${menu.id}:${idx}`} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-200/80" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 rounded-2xl bg-slate-900/42 p-3 ring-1 ring-white/[0.045]">
          <div className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">
            Adatto per
          </div>
          <div className="mt-1 text-sm font-bold text-slate-100">
            {menu.target}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href={`/admin/events/menus/builder?template=${encodeURIComponent(
              menu.id,
            )}`}
            className="inline-flex items-center gap-2 rounded-2xl bg-white/[0.055] px-4 py-2 text-sm font-bold text-slate-100 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09]"
          >
            <FileText className="h-4 w-4" />
            Vedi menu
          </Link>

          <Link
            href={getBuilderHref(menu)}
            className="inline-flex items-center gap-2 rounded-2xl bg-cyan-300/10 px-4 py-2 text-sm font-black text-cyan-100 ring-1 ring-cyan-300/22 transition hover:bg-cyan-300/16"
          >
            <PenSquare className="h-4 w-4" />
            Usa questo menu
          </Link>
        </div>
      </div>
    </article>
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

  const minAdultPrice = useMemo(() => {
    return Math.min(...standardMenus.map((menu) => menu.adultPrice));
  }, [standardMenus]);

  const maxAdultPrice = useMemo(() => {
    return Math.max(...standardMenus.map((menu) => menu.adultPrice));
  }, [standardMenus]);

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
      <header className="relative mb-6 overflow-hidden rounded-[2.35rem] bg-gradient-to-br from-slate-900/90 via-slate-950 to-black p-6 shadow-[0_24px_75px_rgba(0,0,0,0.24)] ring-1 ring-white/[0.06]">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-cyan-400/12 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-0 h-80 w-80 rounded-full bg-amber-300/8 blur-3xl" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <Link
              href="/admin/events"
              className="inline-flex items-center gap-2 rounded-2xl bg-white/[0.045] px-3 py-2 text-sm font-bold text-slate-300 ring-1 ring-white/[0.08] transition hover:bg-white/[0.08] hover:text-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
              Torna a eventi e preventivi
            </Link>

            <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[1.6rem] bg-white/[0.07] ring-1 ring-white/[0.1]">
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
                <div className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-cyan-100 ring-1 ring-cyan-300/20">
                  <UtensilsCrossed className="h-3.5 w-3.5" />
                  Menu per eventi
                </div>

                <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-50 md:text-4xl">
                  Scegli il menu e costruisci il preventivo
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
              className="inline-flex items-center gap-2 rounded-2xl bg-cyan-300/10 px-4 py-3 text-sm font-black text-cyan-100 ring-1 ring-cyan-300/22 transition hover:bg-cyan-300/16"
            >
              <PenSquare className="h-4 w-4" />
              Crea menu su misura
            </Link>

            <Link
              href="/admin/events/manage"
              className="inline-flex items-center gap-2 rounded-2xl bg-white/[0.045] px-4 py-3 text-sm font-black text-slate-200 ring-1 ring-white/[0.08] transition hover:bg-white/[0.08]"
            >
              <CalendarRange className="h-4 w-4" />
              Agenda eventi
            </Link>
          </div>
        </div>

        {!rid ? (
          <div className="relative mt-5 rounded-2xl bg-amber-300/10 px-4 py-3 text-sm font-semibold text-amber-100 ring-1 ring-amber-300/20">
            Per lavorare sui menu, seleziona prima il ristorante.
          </div>
        ) : null}
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        <InfoCard
          icon={<Layers3 className="h-5 w-5" />}
          title="Parti da una base"
          text="Scegli una proposta già ordinata e modificabile in pochi passaggi."
        />

        <InfoCard
          icon={<BadgeEuro className="h-5 w-5" />}
          title="Vedi subito il valore"
          text={`Le basi partono da ${formatEuro(
            minAdultPrice,
          )} a ${formatEuro(maxAdultPrice)} per adulto.`}
        />

        <InfoCard
          icon={<WalletCards className="h-5 w-5" />}
          title="Prepara il conto"
          text="Nel prossimo passaggio potrai rifinire prezzi adulti, bambini e totale previsto."
        />
      </section>

      <section className="mt-6 grid gap-5 xl:grid-cols-[0.45fr_1.55fr]">
        <aside className="rounded-[2rem] bg-slate-900/30 p-5 ring-1 ring-white/[0.055]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-300/10 text-amber-100 ring-1 ring-amber-300/20">
              <Sparkles className="h-5 w-5" />
            </div>

            <div>
              <div className="text-xs font-black uppercase tracking-[0.18em] text-amber-100">
                Percorso semplice
              </div>
              <h2 className="mt-1 text-lg font-black text-slate-50">
                Tre mosse
              </h2>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <div className="rounded-2xl bg-slate-950/38 p-3 ring-1 ring-white/[0.045]">
              <div className="text-sm font-black text-slate-100">
                1. Scegli il menu
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Parti dalla base più vicina all’evento.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-950/38 p-3 ring-1 ring-white/[0.045]">
              <div className="text-sm font-black text-slate-100">
                2. Controlla il valore
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Guarda prezzi e totale indicativo prima di preparare la proposta.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-950/38 p-3 ring-1 ring-white/[0.045]">
              <div className="text-sm font-black text-slate-100">
                3. Personalizza
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Apri il menu e adatta portate, note e importi al cliente.
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-2xl bg-cyan-300/8 p-4 ring-1 ring-cyan-300/15">
            <div className="flex items-center gap-2 text-sm font-black text-cyan-100">
              <Calculator className="h-4 w-4" />
              Prossima rifinitura
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Nel modulo di creazione aggiungeremo prezzo adulto, prezzo bambino,
              acconto e totale automatico.
            </p>
          </div>
        </aside>

        <div>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-xs font-black uppercase tracking-[0.18em] text-slate-500">
                Basi menu
              </div>
              <h2 className="mt-1 text-xl font-black text-slate-50">
                Scegli una proposta da usare
              </h2>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.055] px-3 py-1.5 text-xs font-bold text-slate-300 ring-1 ring-white/[0.08]">
              <Wine className="h-3.5 w-3.5" />
              {standardMenus.length} menu pronti
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {standardMenus.map((menu) => (
              <MenuCard key={menu.id} menu={menu} />
            ))}
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-[2rem] bg-gradient-to-br from-cyan-300/[0.07] via-slate-900/42 to-amber-300/[0.045] p-5 ring-1 ring-white/[0.06]">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-slate-200 ring-1 ring-white/10">
              <Users2 className="h-3.5 w-3.5" />
              Collegamento eventi
            </div>

            <h2 className="mt-3 text-xl font-black text-slate-50">
              Il menu deve aiutare anche il servizio
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-300">
              Una proposta chiara serve al cliente, ma anche a sala e cucina:
              prezzo, portate e note devono diventare facili da leggere durante
              la preparazione dell’evento.
            </p>
          </div>

          <Link
            href="/admin/events/manage"
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-cyan-300/10 px-4 py-3 text-sm font-black text-cyan-100 ring-1 ring-cyan-300/22 transition hover:bg-cyan-300/16"
          >
            <ExternalLink className="h-4 w-4" />
            Vai all’agenda eventi
          </Link>
        </div>
      </section>
    </div>
  );
}