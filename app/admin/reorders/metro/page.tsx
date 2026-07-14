"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Check, Printer, Search, ShoppingCart } from "lucide-react";
import Link from "next/link";

type Row = { name: string; packaging?: string };
type Section = { title: string; rows: Row[] };
type Sheet = { id: "metro-1" | "metro-2"; title: string; subtitle: string; sections: Section[] };
type RowState = { qty: string; pizzeria: boolean; cucina: boolean };

const r = (name: string, packaging?: string): Row => ({ name, packaging });

const SHEETS: Sheet[] = [
  {
    id: "metro-1",
    title: "METRO · Foglio 1",
    subtitle: "Ortofrutta, Pescheria, Banco congelati, Formaggi, Salumi e carni",
    sections: [
      {
        title: "Ortofrutta",
        rows: [
          r("Aglio", "n°"), r("Arance", "n°"), r("Anguria", "n°"), r("Basilico", "casse"),
          r("Belga", "sacco"), r("Carciofi freschi"), r("Carote"), r("Cipolle bianche", "vaschette"),
          r("Cipolle Tropea", "sacco"), r("Funghi champignon", "sacco"), r("Funghi carne"), r("Fragole", "casse"),
          r("Iceberg", "casse"), r("Kiwi", "kg"), r("Lime"), r("Limoni"), r("Melanzane"),
          r("Mele verdi", "casse"), r("Meloni", "casse"), r("Misticanza", "casse"), r("Origano", "n°"),
          r("Patate spunta (chips)", "n°"), r("Patate gelo", "casse"), r("Peperoni", "sacco"), r("Pesche"),
          r("Pomodorini ciliegino", "sacco"), r("Pomodorini datterino", "vaschette"),
          r("Prezzemolo", "casse"), r("Radicchio", "casse"), r("Rosmarino", "kg"), r("Rucola"),
          r("Timo"), r("Salvia"), r("Sedano", "casse"), r("Zucchine", "casse"),
        ],
      },
      {
        title: "Pescheria",
        rows: [r("Arselle"), r("Astice"), r("Bottarga pezzo"), r("Bottarga polvere"), r("Cozze"), r("Granseola"), r("Ricci"), r("Salmone fresco"), r("Tonno 2° decongelato"), r("Tonno gelo")],
      },
      {
        title: "Banco congelati",
        rows: [r("Cozze mezzo guscio", "scatole"), r("Calamari U3", "buste kg 2,5"), r("Gamberetti frittura"), r("Gamberi argentini"), r("Moscardini"), r("Pasta sfoglia"), r("Pesci paranza"), r("Polpo"), r("Porcini"), r("Salmone gelo"), r("Spinaci")],
      },
      {
        title: "Formaggi",
        rows: [
          r("Bufala petali", "casse"), r("Burro", "casse"), r("Gamberetti salamoia", "casse"), r("Grana Padano", "casse"),
          r("Nero seppia"), r("Mascarpone", "casse"), r("Mozzarella", "casse"), r("Mozzarella A.D.", "kg"),
          r("Ovinforth"), r("Panna cucina", "kg"), r("Panna dolci"), r("Philadelphia", "vaschette"),
          r("Pecorino fresco"), r("Pecorino semi stag.", "kg"), r("Prosciutto cotto"), r("Provola"),
          r("Ricotta", "vaschette"), r("Salmone affumicato", "vaschette"), r("Spada affumicato"),
          r("Surimi", "confezioni"), r("Tonno affumicato"), r("Trofia pasta fresca"), r("Wurstel"),
        ],
      },
      {
        title: "Salumi e carni",
        rows: [r("Bistecche cavallo"), r("Bistecche manzo"), r("Salsiccia fresca", "barattolo"), r("Tagliata manzo (scamone)", "scatole 4×2,5"), r("Tacchino"), r("Lardo", "confezioni"), r("Pancetta"), r("Prosciutto crudo"), r("Salsiccia piccante"), r("Salsiccia secca"), r("Speck")],
      },
    ],
  },
  {
    id: "metro-2",
    title: "METRO · Foglio 2",
    subtitle: "Etnici, Detergenti, Consumabili, Bevande e Pasticceria",
    sections: [
      {
        title: "Etnici",
        rows: [
          r("Acciughe", "875 ml"), r("Aceto bianco", "scatole"), r("Aceto balsamico M.D.", "875 ml"), r("Capperi", "scatole"),
          r("Cacao amaro"), r("Carciofi sott'olio"), r("Cioccolato fondente"), r("Farina Casillo"),
          r("Farina integrale", "scatole"), r("Farina multicereali", "latta 25 kg"), r("Fregola media"),
          r("Granella nocciole"), r("Ketchup dispenser", "scatola 2 kg"), r("Ketchup monodose", "barattoli"),
          r("Linguine", "barattoli"), r("Maionese dispenser"), r("Maionese monodose", "confezioni"),
          r("Olio per friggere"), r("Olio EVO", "barattoli"), r("Olio monodose", "confezione"),
          r("Olive nere denoc."), r("Olive verdi a scabeccio"), r("Pane grattugiato"), r("Pelati"), r("Polpa pizza"),
          r("Sale fino"), r("Sale grosso"), r("Semi di sesamo"), r("Semola rimacinata"), r("Spaghetti n°5"), r("Tonno olio EVO"),
        ],
      },
      {
        title: "Detergenti",
        rows: [r("Buste umido", "flaconi"), r("Candeggina"), r("Carta forno", "flaconi"), r("Pellicola"), r("Pirottini dolci", "bidone 5 lt"), r("Pulitore bagni", "confezione"), r("Salviette mani fria", "scatole"), r("Sapone pavimenti", "bidone 10 lt"), r("Sapone piatti", "flaconi"), r("Sgrassatore", "flaconi"), r("Spugne bicolori"), r("Tovaglioli 40×40"), r("Trash grandi 70×110"), r("Vetril")],
      },
      {
        title: "Consumabili (usa e getta)",
        rows: [r("Bicchieri infrang."), r("Buste posate"), r("Bicchieri infrang.", "50×300 cc"), r("Carta igienica mini jumbo"), r("Carta paglia"), r("Cartoni pizza", "33 cm"), r("Sacchetti freezer", "cm 18×28"), r("Sacchetti freezer", "cm 23×32"), r("Rotoloni")],
      },
      {
        title: "Bevande",
        rows: [
          r("Acqua naturale", "confezione"), r("Acqua frizzante", "confezione"), r("Birra Franziskaner", "bott. 0,50 lt"),
          r("Birra Ichnusa", "bott. 0,33 lt"), r("Birra Ichnusa non filtrata", "bott. 0,50 lt"),
          r("Birra Ichnusa Lemon", "bott. 0,33 lt"), r("Birra Corona", "bott. 0,50 lt"),
          r("Birra Peroni rossa", "bott. 0,50 lt"), r("Birra Tourtel analcol", "bott. 0,50 lt"),
          r("Coca-Cola", "bott. 0,33 lt"), r("Coca-Cola senza caffeina", "bott. 0,50 lt"),
          r("Coca-Cola Zero", "bott. 0,33 lt"), r("Fanta", "bott. 0,33 lt"), r("Sprite", "bott. 0,33 lt"),
          r("Tè limone", "bott. 0,33 lt"), r("Tè pesca", "bott. 0,33 lt"),
        ],
      },
      {
        title: "Pasticceria",
        rows: [r("Biscotti digestive"), r("Colla di pesce"), r("Latte AD"), r("Miele"), r("Noci"), r("Nutella"), r("Pinoli"), r("Savoiardi"), r("Staccante spray"), r("Topping"), r("Uova medie"), r("Vanillina"), r("Zucchero")],
      },
    ],
  },
];

function slug(value: string) {
  return value.toLocaleLowerCase("it-IT").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function keyFor(sheetId: string, section: string, row: Row) {
  return `${sheetId}|${slug(section)}|${slug(row.name)}|${slug(row.packaging || "")}`;
}

export default function MetroReorderSheetsPage() {
  const [activeSheet, setActiveSheet] = useState<Sheet["id"]>("metro-1");
  const [search, setSearch] = useState("");
  const [state, setState] = useState<Record<string, RowState>>({});
  const sheet = SHEETS.find((entry) => entry.id === activeSheet) ?? SHEETS[0];
  const query = search.trim().toLocaleLowerCase("it-IT");

  const visibleSections = useMemo(() => sheet.sections.map((section) => ({ ...section, rows: section.rows.filter((row) => !query || row.name.toLocaleLowerCase("it-IT").includes(query)) })).filter((section) => section.rows.length > 0), [sheet, query]);

  function patchRow(key: string, patch: Partial<RowState>) {
    setState((current) => {
      const previous: RowState = current[key] ?? { qty: "", pizzeria: false, cucina: false };
      return { ...current, [key]: { ...previous, ...patch } };
    });
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6 lg:px-8 print:bg-white print:p-0 print:text-black">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link href="/admin/reorders" className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"><ArrowLeft size={16} /> Torna al riordino</Link>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"><Printer size={16} /> Stampa foglio</button>
        </div>

        <section className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-2xl print:rounded-none print:border-0 print:bg-white print:shadow-none">
          <header className="border-b border-white/10 bg-gradient-to-r from-orange-700 to-orange-500 px-5 py-5 print:border-slate-300 print:bg-orange-600">
            <div className="flex items-center gap-3"><ShoppingCart size={26} /><div><h1 className="text-2xl font-black tracking-wide">{sheet.title}</h1><p className="mt-1 text-sm text-orange-50">{sheet.subtitle}</p></div></div>
          </header>

          <div className="flex flex-wrap gap-2 border-b border-white/10 p-4 print:hidden">
            {SHEETS.map((entry) => <button key={entry.id} type="button" onClick={() => setActiveSheet(entry.id)} className={`rounded-xl px-4 py-2 text-sm font-semibold ${entry.id === activeSheet ? "bg-cyan-500 text-slate-950" : "border border-white/10 bg-white/5 text-slate-200"}`}>{entry.title}</button>)}
            <label className="ml-auto flex min-w-[240px] items-center gap-2 rounded-xl border border-white/10 bg-slate-950 px-3 py-2"><Search size={16} className="text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cerca articolo…" className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500" /></label>
          </div>

          <div className="grid gap-5 p-4 xl:grid-cols-2 print:block print:p-0">
            {visibleSections.map((section) => (
              <section key={section.title} className="rounded-xl border border-white/10 bg-slate-950/60 print:mb-4 print:break-inside-avoid print:rounded-none print:border-slate-400 print:bg-white">
                <h2 className="border-b border-cyan-500/20 bg-cyan-500/10 px-4 py-2 text-sm font-black uppercase tracking-wide text-cyan-200 print:border-slate-400 print:bg-sky-100 print:text-black">{section.title}</h2>
                <div className="hidden min-w-[650px] grid-cols-[minmax(220px,1fr)_90px_130px_90px_90px] border-b border-white/10 bg-slate-900 px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-400 md:grid print:grid print:min-w-0 print:border-slate-400 print:bg-slate-100 print:text-black"><div>Articolo</div><div>Q.tà</div><div>Packaging</div><div>Pizzeria</div><div>Cucina</div></div>
                {section.rows.map((row) => {
                  const rowKey = keyFor(sheet.id, section.title, row);
                  const rowState = state[rowKey] || { qty: "", pizzeria: false, cucina: false };
                  return (
                    <div key={rowKey} className="border-b border-white/5 p-3 last:border-b-0 md:grid md:min-w-[650px] md:grid-cols-[minmax(220px,1fr)_90px_130px_90px_90px] md:items-center md:px-3 md:py-2 print:grid print:min-w-0 print:grid-cols-[minmax(220px,1fr)_90px_130px_90px_90px] print:border-slate-300 print:px-3 print:py-1.5">
                      <div className="font-semibold md:pr-2">{row.name}<span className="ml-2 text-xs font-normal text-slate-400 md:hidden print:hidden">{row.packaging || ""}</span></div>
                      <label className="mt-3 block md:mt-0 print:mt-0"><span className="mb-1 block text-[11px] uppercase text-slate-500 md:hidden print:hidden">Quantità</span><input value={rowState.qty} onChange={(event) => patchRow(rowKey, { qty: event.target.value })} className="w-full rounded border border-white/10 bg-slate-900 px-2 py-2 text-sm outline-none focus:border-cyan-400 md:mr-2 md:py-1 print:border-slate-400 print:bg-white" aria-label={`Quantità ${row.name}`} /></label>
                      <div className="hidden pr-2 text-xs text-slate-400 md:block print:block print:text-slate-700">{row.packaging || ""}</div>
                      {(["pizzeria", "cucina"] as const).map((field) => <label key={field} className="mt-3 inline-flex w-1/2 items-center gap-2 text-sm capitalize md:mt-0 md:w-auto md:justify-center print:mt-0 print:w-auto print:justify-center"><button type="button" onClick={() => patchRow(rowKey, { [field]: !rowState[field] })} className={`flex h-8 w-8 items-center justify-center rounded border ${rowState[field] ? "border-emerald-400 bg-emerald-500 text-white" : "border-amber-400/40 bg-amber-300/15 text-transparent"}`} aria-label={`${field} ${row.name}`}><Check size={16} /></button><span className="md:hidden print:hidden">{field}</span></label>)}
                    </div>
                  );
                })}
              </section>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
