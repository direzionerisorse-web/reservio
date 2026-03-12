"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  FileText,
  PenSquare,
  Printer,
  Sparkles,
  UtensilsCrossed,
  Plus,
  Trash2,
} from "lucide-react";

type MenuTemplate = {
  id: string;
  name: string;
  notes: string;
  items: string[];
};

const MENU_TEMPLATES: MenuTemplate[] = [
  {
    id: "menu-evento-classico",
    name: "Menu Evento Classico",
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

function safeValue(v: string | null) {
  return String(v || "").trim();
}

export default function EventMenuBuilderPage() {
  const sp = useSearchParams();

  const templateId = safeValue(sp.get("template"));
  const mode = safeValue(sp.get("mode")) || "custom";
  const eventSheetId = safeValue(sp.get("eventSheetId"));
  const clientName = safeValue(sp.get("clientName"));
  const eventDate = safeValue(sp.get("eventDate"));
  const guests = safeValue(sp.get("guests"));

  const template = useMemo(
    () => MENU_TEMPLATES.find((x) => x.id === templateId) || null,
    [templateId],
  );

  const initialTitle = useMemo(() => {
    if (clientName) return `Menu evento • ${clientName}`;
    if (template?.name) return `${template.name} • Personalizzato`;
    return "Nuovo menu evento";
  }, [clientName, template]);

  const [menuName, setMenuName] = useState(initialTitle);
  const [menuNotes, setMenuNotes] = useState(template?.notes || "");
  const [items, setItems] = useState<string[]>(template?.items || [""]);

  function updateItem(index: number, value: string) {
    setItems((prev) => prev.map((x, i) => (i === index ? value : x)));
  }

  function addItem() {
    setItems((prev) => [...prev, ""]);
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  const cleanItems = useMemo(
    () => items.map((x) => x.trim()).filter(Boolean),
    [items],
  );

  return (
    <div className="mx-auto max-w-6xl print:max-w-none">
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between print:hidden">
        <div>
          <Link
            href="/admin/events/menus"
            className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna a Menu Eventi
          </Link>

          <div className="mt-3 flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
              <UtensilsCrossed className="h-5 w-5 text-slate-100" />
            </div>

            <div>
              <h1 className="text-2xl font-black text-slate-50">
                Builder Menu Evento
              </h1>

              <p className="mt-1 text-sm text-slate-400">
                Componi una proposta menu personalizzata partendo da un template
                o da zero.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-sm text-emerald-200">
            <Sparkles className="h-4 w-4" />
            Builder V1
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2 text-sm text-slate-100 transition hover:bg-white/[0.08]"
          >
            <Printer className="h-4 w-4" />
            Stampa bozza
          </button>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 md:col-span-2">
          <div className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-400">
            Identità menu
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className="text-sm text-slate-300">Nome menu</span>
              <input
                value={menuName}
                onChange={(e) => setMenuName(e.target.value)}
                className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none ring-0 placeholder:text-slate-500"
                placeholder="Es. Menu evento • Rossi"
              />
            </label>

            <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
              <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                Modalità
              </div>
              <div className="mt-1 text-sm text-slate-200">
                {mode === "custom" ? "Personalizzato" : "Template"}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
              <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                Template di partenza
              </div>
              <div className="mt-1 text-sm text-slate-200">
                {template?.name || "Nessun template"}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
              <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                Scheda evento collegata
              </div>
              <div className="mt-1 text-sm text-slate-200">
                {eventSheetId || "Non collegata"}
              </div>
            </div>
          </div>

          <label className="mt-4 flex flex-col gap-2">
            <span className="text-sm text-slate-300">Note menu</span>
            <textarea
              value={menuNotes}
              onChange={(e) => setMenuNotes(e.target.value)}
              rows={4}
              className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none ring-0 placeholder:text-slate-500"
              placeholder="Descrizione, stile servizio, bevande incluse, note commerciali…"
            />
          </label>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
          <div className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-400">
            Contesto evento
          </div>

          <div className="space-y-3 text-sm">
            <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
              <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                Cliente
              </div>
              <div className="mt-1 text-slate-200">{clientName || "—"}</div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
              <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                Data evento
              </div>
              <div className="mt-1 text-slate-200">{eventDate || "—"}</div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
              <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                Pax
              </div>
              <div className="mt-1 text-slate-200">{guests || "—"}</div>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {eventSheetId ? (
              <Link
                href={`/admin/events/manage/${encodeURIComponent(eventSheetId)}`}
                className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-500/15"
              >
                <FileText className="h-4 w-4" />
                Torna alla scheda evento
              </Link>
            ) : null}

            <Link
              href="/admin/events/menus"
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2 text-sm text-slate-100 transition hover:bg-white/[0.08]"
            >
              <PenSquare className="h-4 w-4" />
              Cambia template
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.18em] text-slate-400">
              Struttura menu
            </div>
            <div className="mt-1 text-sm text-slate-300">
              Aggiungi, modifica o rimuovi voci del menu.
            </div>
          </div>

          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100 transition hover:bg-emerald-500/15"
          >
            <Plus className="h-4 w-4" />
            Aggiungi voce
          </button>
        </div>

        <div className="space-y-3">
          {items.map((item, idx) => (
            <div
              key={`item:${idx}`}
              className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-black/10 p-3 sm:flex-row sm:items-center"
            >
              <div className="w-10 shrink-0 text-sm font-semibold text-slate-400">
                {idx + 1}.
              </div>

              <input
                value={item}
                onChange={(e) => updateItem(idx, e.target.value)}
                className="flex-1 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-100 outline-none ring-0 placeholder:text-slate-500"
                placeholder="Es. Antipasto della casa"
              />

              <button
                type="button"
                onClick={() => removeItem(idx)}
                className="inline-flex items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3 py-3 text-rose-200 transition hover:bg-rose-500/15"
                title="Rimuovi voce"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-400">
          Anteprima menu
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/10 p-5">
          <h2 className="text-xl font-bold text-slate-50">
            {menuName || "Nuovo menu evento"}
          </h2>

          <div className="mt-2 text-sm text-slate-400">
            {clientName ? <>Cliente: {clientName} • </> : null}
            {eventDate ? <>Data: {eventDate} • </> : null}
            {guests ? <>Pax: {guests}</> : null}
          </div>

          {menuNotes.trim() ? (
            <div className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-300">
              {menuNotes}
            </div>
          ) : null}

          <div className="mt-5">
            <div className="mb-2 text-sm font-semibold text-slate-200">
              Composizione
            </div>

            {cleanItems.length ? (
              <ul className="space-y-2 text-sm text-slate-300">
                {cleanItems.map((item, idx) => (
                  <li key={`preview:${idx}`}>• {item}</li>
                ))}
              </ul>
            ) : (
              <div className="text-sm text-slate-500">
                Nessuna voce inserita.
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-dashed border-white/10 bg-white/[0.02] p-5">
        <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">
          Step successivo già pronto
        </div>

        <p className="text-sm text-slate-300">
          In E4.5c potremo aggiungere persistenza reale, collegamento DB alla
          scheda evento e export PDF/DOCX del menu cliente.
        </p>
      </section>
    </div>
  );
}