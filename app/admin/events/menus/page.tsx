"use client";

import Link from "next/link";
import { useMemo } from "react";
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
  Printer,
} from "lucide-react";

type MenuTemplate = {
  id: string;
  name: string;
  kind: "standard" | "custom";
  target: string;
  priceHint: string;
  notes: string;
  items: string[];
};

const MENU_TEMPLATES: MenuTemplate[] = [
  {
    id: "menu-evento-classico",
    name: "Menu Evento Classico",
    kind: "standard",
    target: "Compleanni / cene conviviali",
    priceHint: "Fascia media",
    notes: "Una proposta equilibrata, adatta a ricorrenze familiari e gruppi conviviali.",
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
    priceHint: "Fascia medio-alta",
    notes: "Una struttura elegante, ordinata e facile da gestire durante il servizio.",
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
    priceHint: "Fascia modulabile",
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
    priceHint: "Fascia alta",
    notes: "Per occasioni in cui il menu è una parte centrale dell’esperienza.",
    items: [
      "Percorso antipasti",
      "Primo signature",
      "Secondo premium",
      "Dessert dedicato",
      "Abbinamento vini opzionale",
    ],
  },
];

function kindChipCls(kind: MenuTemplate["kind"]) {
  if (kind === "custom") {
    return "bg-violet-300/10 text-violet-100 ring-violet-300/20";
  }

  return "bg-emerald-300/10 text-emerald-100 ring-emerald-300/20";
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
    <div className="rounded-[1.6rem] bg-slate-900/42 p-4 ring-1 ring-white/[0.06]">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-950/45 text-cyan-100 ring-1 ring-cyan-300/15">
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

function MenuCard({ menu }: { menu: MenuTemplate }) {
  return (
    <article className="group overflow-hidden rounded-[1.9rem] bg-slate-950/64 shadow-[0_18px_55px_rgba(0,0,0,0.24)] ring-1 ring-white/[0.06] transition hover:-translate-y-0.5 hover:bg-slate-950/78 hover:ring-white/[0.1]">
      <div className="bg-gradient-to-br from-cyan-300/[0.09] via-white/[0.025] to-transparent p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-black tracking-tight text-slate-50">
                {menu.name}
              </h2>

              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-[0.12em] ring-1 ${kindChipCls(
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
          <div className="rounded-2xl bg-black/14 p-3 ring-1 ring-white/[0.06]">
            <div className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">
              Adatto per
            </div>
            <div className="mt-1 text-sm font-bold text-slate-100">
              {menu.target}
            </div>
          </div>

          <div className="rounded-2xl bg-black/14 p-3 ring-1 ring-white/[0.06]">
            <div className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">
              Fascia
            </div>
            <div className="mt-1 text-sm font-bold text-slate-100">
              {menu.priceHint}
            </div>
          </div>
        </div>
      </div>

      <div className="p-5 pt-0">
        <div className="rounded-2xl bg-white/[0.035] p-4 ring-1 ring-white/[0.05]">
          <div className="mb-3 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.15em] text-slate-500">
            <ClipboardList className="h-3.5 w-3.5" />
            Composizione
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
            href={`/admin/events/menus/builder?template=${encodeURIComponent(
              menu.id,
            )}&mode=custom`}
            className="inline-flex items-center gap-2 rounded-2xl bg-cyan-300/10 px-4 py-2 text-sm font-bold text-cyan-100 ring-1 ring-cyan-300/22 transition hover:bg-cyan-300/16"
          >
            <PenSquare className="h-4 w-4" />
            Crea proposta
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function EventsMenusPage() {
  const standardMenus = useMemo(
    () => MENU_TEMPLATES.filter((x) => x.kind === "standard"),
    [],
  );

  return (
    <div className="mx-auto max-w-7xl">
      <header className="relative mb-6 overflow-hidden rounded-[2.35rem] bg-gradient-to-br from-slate-900/94 via-slate-950 to-black p-6 shadow-[0_24px_75px_rgba(0,0,0,0.26)] ring-1 ring-white/[0.06]">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-cyan-400/13 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-0 h-80 w-80 rounded-full bg-amber-300/9 blur-3xl" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Link
              href="/admin/events"
              className="inline-flex items-center gap-2 rounded-2xl bg-white/[0.045] px-3 py-2 text-sm font-bold text-slate-300 ring-1 ring-white/[0.08] transition hover:bg-white/[0.08] hover:text-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
              Torna a eventi e preventivi
            </Link>

            <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-cyan-100 ring-1 ring-cyan-300/20">
              <UtensilsCrossed className="h-3.5 w-3.5" />
              Menu per eventi
            </div>

            <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-50 md:text-4xl">
              Menu per eventi
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
              Parti da una proposta pronta, adattala al cliente e prepara un
              menu ordinato da usare nel preventivo, nella scheda evento e nella
              giornata di servizio.
            </p>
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
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        <InfoCard
          icon={<Layers3 className="h-5 w-5" />}
          title="Menu pronti"
          text="Proposte di partenza per rispondere più velocemente a battesimi, compleanni, cene aziendali e ricorrenze."
        />

        <InfoCard
          icon={<PenSquare className="h-5 w-5" />}
          title="Proposte su misura"
          text="Duplica una base, modifica portate e note, poi usala per costruire una proposta dedicata al cliente."
        />

        <InfoCard
          icon={<BadgeEuro className="h-5 w-5" />}
          title="Preventivi più ordinati"
          text="Una struttura chiara aiuta a presentare meglio il prezzo, le portate e le condizioni del servizio."
        />
      </section>

      <section className="mt-6 grid gap-5 xl:grid-cols-[0.72fr_1.28fr]">
        <aside className="rounded-[2rem] bg-slate-900/38 p-5 ring-1 ring-white/[0.055]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-300/10 text-amber-100 ring-1 ring-amber-300/20">
              <Sparkles className="h-5 w-5" />
            </div>

            <div>
              <div className="text-xs font-black uppercase tracking-[0.18em] text-amber-100">
                Come usarli
              </div>
              <h2 className="mt-1 text-lg font-black text-slate-50">
                Dal menu alla proposta
              </h2>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <div className="rounded-2xl bg-slate-950/42 p-3 ring-1 ring-white/[0.045]">
              <div className="text-sm font-black text-slate-100">
                1. Scegli una base
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Parti dal menu più vicino al tipo di evento.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-950/42 p-3 ring-1 ring-white/[0.045]">
              <div className="text-sm font-black text-slate-100">
                2. Personalizza la proposta
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Adatta portate, bevande, prezzo e note del cliente.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-950/42 p-3 ring-1 ring-white/[0.045]">
              <div className="text-sm font-black text-slate-100">
                3. Usala nella scheda evento
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Il menu deve aiutare sala, cucina e direzione a lavorare meglio.
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-2xl bg-cyan-300/8 p-4 ring-1 ring-cyan-300/15">
            <div className="flex items-center gap-2 text-sm font-black text-cyan-100">
              <Printer className="h-4 w-4" />
              Da preparare bene
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Il prossimo passo sarà rendere più semplice la creazione del menu
              personalizzato e la stampa per cliente, sala e cucina.
            </p>
          </div>
        </aside>

        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-black uppercase tracking-[0.18em] text-slate-500">
                Libreria menu
              </div>
              <h2 className="mt-1 text-xl font-black text-slate-50">
                Basi pronte da personalizzare
              </h2>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.055] px-3 py-1.5 text-xs font-bold text-slate-300 ring-1 ring-white/[0.08]">
              <Wine className="h-3.5 w-3.5" />
              {standardMenus.length} proposte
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
              Prepara il menu pensando già al servizio
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-300">
              Una proposta ben scritta non serve solo al cliente: deve diventare
              anche una traccia chiara per sala, cucina e organizzazione della
              giornata.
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