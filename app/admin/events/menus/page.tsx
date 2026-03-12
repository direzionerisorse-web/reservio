"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowLeft,
  UtensilsCrossed,
  FileText,
  Sparkles,
  BadgeEuro,
  Layers3,
  PenSquare,
  ExternalLink,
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
    notes: "Menu equilibrato, adatto a gruppi familiari e ricorrenze.",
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
    notes: "Struttura elegante ma gestibile, con servizio fluido.",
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
    notes: "Per occasioni dove il menu è parte centrale dell’esperienza.",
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
    return "border-violet-500/30 bg-violet-500/15 text-violet-200";
  }
  return "border-emerald-500/30 bg-emerald-500/15 text-emerald-200";
}

function MenuCard({ menu }: { menu: MenuTemplate }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-semibold text-slate-50">
              {menu.name}
            </h2>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] ${kindChipCls(
                menu.kind,
              )}`}
            >
              {menu.kind === "standard" ? "Standard" : "Personalizzato"}
            </span>
          </div>

          <p className="mt-1 text-sm text-slate-400">{menu.notes}</p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
          <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
            Target
          </div>
          <div className="mt-1 text-sm text-slate-200">{menu.target}</div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
          <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
            Fascia
          </div>
          <div className="mt-1 text-sm text-slate-200">{menu.priceHint}</div>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-2 text-[11px] uppercase tracking-[0.16em] text-slate-500">
          Struttura menu
        </div>

        <ul className="space-y-2 text-sm text-slate-300">
          {menu.items.map((item, idx) => (
            <li key={`${menu.id}:${idx}`}>• {item}</li>
          ))}
        </ul>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href={`/admin/events/menus/builder?template=${encodeURIComponent(
            menu.id,
          )}`}
          className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2 text-sm text-slate-100 transition hover:bg-white/[0.08]"
        >
          <FileText className="h-4 w-4" />
          Apri struttura
        </Link>

        <Link
          href={`/admin/events/menus/builder?template=${encodeURIComponent(
            menu.id,
          )}&mode=custom`}
          className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-500/15"
        >
          <PenSquare className="h-4 w-4" />
          Duplica per personalizzato
        </Link>
      </div>
    </div>
  );
}

export default function EventsMenusPage() {
  const standardMenus = useMemo(
    () => MENU_TEMPLATES.filter((x) => x.kind === "standard"),
    [],
  );

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/admin/events"
            className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna a Eventi & Preventivi
          </Link>

          <div className="mt-3 flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
              <UtensilsCrossed className="h-5 w-5 text-slate-100" />
            </div>

            <div>
              <h1 className="text-2xl font-black text-slate-50">
                Menu Eventi
              </h1>

              <p className="mt-1 text-sm text-slate-400">
                Libreria menu standard per eventi e base operativa per futuri
                menu personalizzati.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-sm text-emerald-200">
            <Sparkles className="h-4 w-4" />
            V1 operativa
          </div>

          <Link
            href="/admin/events/menus/builder?mode=custom"
            className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-500/15"
          >
            <PenSquare className="h-4 w-4" />
            Nuovo menu personalizzato
          </Link>
        </div>
      </header>

      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
            <div className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Layers3 className="h-4 w-4" />
              Menu standard
            </div>
            <p className="text-sm text-slate-400">
              Proposte pronte da riutilizzare per velocizzare il preventivo e la
              presentazione al cliente.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
            <div className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-slate-100">
              <PenSquare className="h-4 w-4" />
              Menu personalizzati
            </div>
            <p className="text-sm text-slate-400">
              Ora puoi partire da un template e comporre una proposta dedicata
              per uno specifico evento.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
            <div className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-slate-100">
              <BadgeEuro className="h-4 w-4" />
              Uso commerciale
            </div>
            <p className="text-sm text-slate-400">
              Riduce i tempi di risposta e rende più ordinata la proposta
              economica verso il cliente.
            </p>
          </div>
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-3 text-xs uppercase tracking-[0.18em] text-slate-400">
          Libreria menu standard
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {standardMenus.map((menu) => (
            <MenuCard key={menu.id} menu={menu} />
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-3 text-xs uppercase tracking-[0.18em] text-slate-400">
          Roadmap menu eventi
        </div>

        <ul className="space-y-2 text-sm text-slate-300">
          <li>• Creazione menu personalizzato con nome dedicato.</li>
          <li>• Collegamento diretto tra menu e scheda evento.</li>
          <li>• Esportazione PDF / DOCX per invio al cliente.</li>
          <li>• Versione stampabile interna per sala e cucina.</li>
          <li>• Futuro supporto Director-ready con menu consigliati.</li>
        </ul>
      </section>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/admin/events/manage"
          className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2 text-sm text-slate-100 transition hover:bg-white/[0.08]"
        >
          <ExternalLink className="h-4 w-4" />
          Vai a Schede evento
        </Link>

        <Link
          href="/admin/events"
          className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-500/15"
        >
          Torna alla hub Eventi
        </Link>
      </div>
    </div>
  );
}