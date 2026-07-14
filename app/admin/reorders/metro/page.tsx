"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Check, Printer, Search, ShoppingCart } from "lucide-react";
import Link from "next/link";

type Row = { name: string; packaging?: string };
type Section = { title: string; rows: Row[] };
type Sheet = {
  id: "metro-1" | "metro-2";
  title: string;
  subtitle: string;
  sections: Section[];
};
type RowState = { qty: string; pizzeria: boolean; cucina: boolean };

const EMPTY_ROW_STATE: RowState = { qty: "", pizzeria: false, cucina: false };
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
        rows: [
          r("Arselle"), r("Astice"), r("Bottarga pezzo"), r("Bottarga polvere"), r("Cozze"),
          r("Granseola"), r("Ricci"), r("Salmone fresco"), r("Tonno 2° decongelato"), r("Tonno gelo"),
        ],
      },
      {
        title: "Banco congelati",
        rows: [
          r("Cozze mezzo guscio", "scatole"), r("Calamari U3", "buste kg 2,5"), r("Gamberetti frittura"),
          r("Gamberi argentini"), r("Moscardini"), r("Pasta sfoglia"), r("Pesci paranza"),
          r("Polpo"), r("Porcini"), r("Salmone gelo"), r("Spinaci"),
        ],
      },
      {
        title: "Formaggi",
        rows: [
          r("Bufala petali", "casse"), r("Burro", "casse"), r("Gamberetti salamoia", "casse"),
          r("Grana Padano", "casse"), r("Nero seppia"), r("Mascarpone", "casse"),
          r("Mozzarella", "casse"), r("Mozzarella A.D.", "kg"), r("Ovinforth"),
          r("Panna cucina", "kg"), r("Panna dolci"), r("Philadelphia", "vaschette"),
          r("Pecorino fresco"), r("Pecorino semi stag.", "kg"), r("Prosciutto cotto"),
          r("Provola"), r("Ricotta", "vaschette"), r("Salmone affumicato", "vaschette"),
          r("Spada affumicato"), r("Surimi", "confezioni"), r("Tonno affumicato"),
          r("Trofia pasta fresca"), r("Wurstel"),
        ],
      },
      {
        title: "Salumi e carni",
        rows: [
          r("Bistecche cavallo"), r("Bistecche manzo"), r("Salsiccia fresca", "barattolo"),
          r("Tagliata manzo (scamone)", "scatole 4×2,5"), r("Tacchino"), r("Lardo", "confezioni"),
          r("Pancetta"), r("Prosciutto crudo"), r("Salsiccia piccante"), r("Salsiccia secca"), r("Speck"),
        ],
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
          r("Acciughe", "875 ml"), r("Aceto bianco", "scatole"), r("Aceto balsamico M.D.", "875 ml"),
          r("Capperi", "scatole"), r("Cacao amaro"), r("Carciofi sott'olio"), r("Cioccolato fondente"),
          r("Farina Casillo"), r("Farina integrale", "scatole"), r("Farina multicereali", "latta 25 kg"),
          r("Fregola media"), r("Granella nocciole"), r("Ketchup dispenser", "scatola 2 kg"),
          r("Ketchup monodose", "barattoli"), r("Linguine", "barattoli"), r("Maionese dispenser"),
          r("Maionese monodose", "confezioni"), r("Olio per friggere"), r("Olio EVO", "barattoli"),
          r("Olio monodose", "confezione"), r("Olive nere denoc."), r("Olive verdi a scabeccio"),
          r("Pane grattugiato"), r("Pelati"), r("Polpa pizza"), r("Sale fino"), r("Sale grosso"),
          r("Semi di sesamo"), r("Semola rimacinata"), r("Spaghetti n°5"), r("Tonno olio EVO"),
        ],
      },
      {
        title: "Detergenti",
        rows: [
          r("Buste umido", "flaconi"), r("Candeggina"), r("Carta forno", "flaconi"), r("Pellicola"),
          r("Pirottini dolci", "bidone 5 lt"), r("Pulitore bagni", "confezione"),
          r("Salviette mani fria", "scatole"), r("Sapone pavimenti", "bidone 10 lt"),
          r("Sapone piatti", "flaconi"), r("Sgrassatore", "flaconi"), r("Spugne bicolori"),
          r("Tovaglioli 40×40"), r("Trash grandi 70×110"), r("Vetril"),
        ],
      },
      {
        title: "Consumabili (usa e getta)",
        rows: [
          r("Bicchieri infrang."), r("Buste posate"), r("Bicchieri infrang.", "50×300 cc"),
          r("Carta igienica mini jumbo"), r("Carta paglia"), r("Cartoni pizza", "33 cm"),
          r("Sacchetti freezer", "cm 18×28"), r("Sacchetti freezer", "cm 23×32"), r("Rotoloni"),
        ],
      },
      {
        title: "Bevande",
        rows: [
          r("Acqua naturale", "confezione"), r("Acqua frizzante", "confezione"),
          r("Birra Franziskaner", "bott. 0,50 lt"), r("Birra Ichnusa", "bott. 0,33 lt"),
          r("Birra Ichnusa non filtrata", "bott. 0,50 lt"), r("Birra Ichnusa Lemon", "bott. 0,33 lt"),
          r("Birra Corona", "bott. 0,50 lt"), r("Birra Peroni rossa", "bott. 0,50 lt"),
          r("Birra Tourtel analcol", "bott. 0,50 lt"), r("Coca-Cola", "bott. 0,33 lt"),
          r("Coca-Cola senza caffeina", "bott. 0,50 lt"), r("Coca-Cola Zero", "bott. 0,33 lt"),
          r("Fanta", "bott. 0,33 lt"), r("Sprite", "bott. 0,33 lt"),
          r("Tè limone", "bott. 0,33 lt"), r("Tè pesca", "bott. 0,33 lt"),
        ],
      },
      {
        title: "Pasticceria",
        rows: [
          r("Biscotti digestive"), r("Colla di pesce"), r("Latte AD"), r("Miele"), r("Noci"),
          r("Nutella"), r("Pinoli"), r("Savoiardi"), r("Staccante spray"), r("Topping"),
          r("Uova medie"), r("Vanillina"), r("Zucchero"),
        ],
      },
    ],
  },
];

function slug(value: string) {
  return value
    .toLocaleLowerCase("it-IT")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function keyFor(sheetId: string, section: string, row: Row) {
  return `${sheetId}|${slug(section)}|${slug(row.name)}|${slug(row.packaging || "")}`;
}

function filterSections(sheet: Sheet, query: string) {
  return sheet.sections
    .map((section) => ({
      ...section,
      rows: section.rows.filter((row) =>
        !query
          ? true
          : `${row.name} ${row.packaging || ""}`.toLocaleLowerCase("it-IT").includes(query),
      ),
    }))
    .filter((section) => section.rows.length > 0);
}

function SheetHeader({ sheet }: { sheet: Sheet }) {
  return (
    <header className="border-b border-white/10 bg-gradient-to-r from-orange-700 to-orange-500 px-5 py-5">
      <div className="flex items-start gap-3">
        <ShoppingCart className="mt-0.5 shrink-0" size={26} />
        <div className="min-w-0">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-orange-100/80">
            Fornitore
          </div>
          <h1 className="truncate text-2xl font-black tracking-wide">{sheet.title}</h1>
          <p className="mt-1 text-sm text-orange-50">{sheet.subtitle}</p>
        </div>
      </div>
    </header>
  );
}

function InteractiveSections({
  sheet,
  sections,
  state,
  onPatch,
}: {
  sheet: Sheet;
  sections: Section[];
  state: Record<string, RowState>;
  onPatch: (key: string, patch: Partial<RowState>) => void;
}) {
  return (
    <div className="grid gap-5 p-4 min-[1800px]:grid-cols-2">
      {sections.map((section) => (
        <section
          key={section.title}
          className="min-w-0 overflow-hidden rounded-xl border border-white/10 bg-slate-950/60"
        >
          <h2 className="border-b border-cyan-500/20 bg-cyan-500/10 px-4 py-2 text-sm font-black uppercase tracking-wide text-cyan-200">
            {section.title}
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] table-fixed border-collapse text-sm">
              <colgroup>
                <col className="w-[38%]" />
                <col className="w-[15%]" />
                <col className="w-[23%]" />
                <col className="w-[12%]" />
                <col className="w-[12%]" />
              </colgroup>
              <thead>
                <tr className="border-b border-white/10 bg-slate-900 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  <th className="px-3 py-2 text-left">Articolo</th>
                  <th className="px-2 py-2 text-left">Q.tà</th>
                  <th className="px-2 py-2 text-left">Packaging</th>
                  <th className="px-1 py-2 text-center">Pizzeria</th>
                  <th className="px-1 py-2 text-center">Cucina</th>
                </tr>
              </thead>
              <tbody>
                {section.rows.map((row) => {
                  const rowKey = keyFor(sheet.id, section.title, row);
                  const rowState = state[rowKey] ?? EMPTY_ROW_STATE;

                  return (
                    <tr key={rowKey} className="border-b border-white/5 last:border-b-0">
                      <td className="px-3 py-2.5 font-semibold leading-tight">{row.name}</td>
                      <td className="px-2 py-1.5">
                        <input
                          value={rowState.qty}
                          onChange={(event) => onPatch(rowKey, { qty: event.target.value })}
                          aria-label={`Quantità ${row.name}`}
                          className="w-full min-w-0 rounded-md border border-white/10 bg-slate-900 px-2 py-1.5 text-sm outline-none focus:border-cyan-400"
                        />
                      </td>
                      <td className="break-words px-2 py-2 text-xs leading-tight text-slate-400">
                        {row.packaging || ""}
                      </td>
                      {(["pizzeria", "cucina"] as const).map((field) => (
                        <td key={field} className="px-1 py-1.5 text-center">
                          <button
                            type="button"
                            aria-label={`${field} ${row.name}`}
                            aria-pressed={rowState[field]}
                            onClick={() => onPatch(rowKey, { [field]: !rowState[field] })}
                            className={`mx-auto flex h-8 w-8 items-center justify-center rounded-md border transition ${
                              rowState[field]
                                ? "border-emerald-400 bg-emerald-500 text-white"
                                : "border-amber-400/50 bg-amber-300/15 text-transparent"
                            }`}
                          >
                            <Check size={16} />
                          </button>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

function PrintableSheets({ state }: { state: Record<string, RowState> }) {
  return (
    <div className="metro-print-root hidden print:block">
      {SHEETS.map((printSheet) => (
        <article key={printSheet.id} className="metro-print-sheet">
          <div className="metro-print-header">
            <div className="metro-print-kicker">Fornitore</div>
            <div className="metro-print-title">{printSheet.title}</div>
            <div className="metro-print-subtitle">{printSheet.subtitle}</div>
          </div>

          <table className="metro-print-table">
            <colgroup>
              <col style={{ width: "42%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "24%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "10%" }} />
            </colgroup>
            <thead>
              <tr>
                <th>Articolo</th>
                <th>Q.tà</th>
                <th>Packaging</th>
                <th className="center">Pizzeria</th>
                <th className="center">Cucina</th>
              </tr>
            </thead>
            {printSheet.sections.map((section) => (
              <tbody key={section.title}>
                <tr className="metro-print-category">
                  <th colSpan={5}>{section.title}</th>
                </tr>
                {section.rows.map((row) => {
                  const rowKey = keyFor(printSheet.id, section.title, row);
                  const rowState = state[rowKey] ?? EMPTY_ROW_STATE;
                  return (
                    <tr key={rowKey}>
                      <td className="article">{row.name}</td>
                      <td>
                        <div className="qty-line">{rowState.qty || "\u00a0"}</div>
                      </td>
                      <td>{row.packaging || ""}</td>
                      <td className="center checkbox">{rowState.pizzeria ? "☑" : "☐"}</td>
                      <td className="center checkbox">{rowState.cucina ? "☑" : "☐"}</td>
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </table>
        </article>
      ))}
    </div>
  );
}

export default function MetroReorderSheetsPage() {
  const [activeSheet, setActiveSheet] = useState<Sheet["id"]>("metro-1");
  const [search, setSearch] = useState("");
  const [state, setState] = useState<Record<string, RowState>>({});

  const sheet = SHEETS.find((entry) => entry.id === activeSheet) ?? SHEETS[0];
  const query = search.trim().toLocaleLowerCase("it-IT");
  const visibleSections = useMemo(() => filterSections(sheet, query), [query, sheet]);

  function patchRow(key: string, patch: Partial<RowState>) {
    setState((current) => {
      const previous = current[key] ?? EMPTY_ROW_STATE;
      return { ...current, [key]: { ...previous, ...patch } };
    });
  }

  return (
    <main className="min-h-screen bg-slate-950 px-3 py-5 text-slate-100 sm:px-5 lg:px-7 print:bg-white print:p-0 print:text-black">
      <style jsx global>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 8mm;
          }

          html,
          body {
            height: auto !important;
            overflow: visible !important;
            background: #fff !important;
          }

          .metro-print-root {
            display: block !important;
            width: 100% !important;
          }

          .metro-print-sheet {
            display: block !important;
            width: 100% !important;
          }

          .metro-print-sheet + .metro-print-sheet {
            break-before: page;
            page-break-before: always;
          }

          .metro-print-header {
            margin: 0 0 3mm;
            border: 1px solid #b94d00;
            background: #f36b0a !important;
            color: #000;
            padding: 3mm 4mm;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          .metro-print-kicker {
            font-size: 7pt;
            font-weight: 800;
            letter-spacing: 0.16em;
            text-transform: uppercase;
          }

          .metro-print-title {
            margin-top: 0.5mm;
            font-size: 15pt;
            font-weight: 900;
          }

          .metro-print-subtitle {
            margin-top: 0.5mm;
            font-size: 8pt;
          }

          .metro-print-table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
            font-size: 8pt;
            color: #000;
          }

          .metro-print-table thead {
            display: table-header-group;
          }

          .metro-print-table tbody {
            display: table-row-group;
          }

          .metro-print-table tr {
            break-inside: avoid;
            page-break-inside: avoid;
          }

          .metro-print-table th,
          .metro-print-table td {
            border: 1px solid #9aa7b8;
            padding: 1.4mm 1.6mm;
            vertical-align: middle;
            line-height: 1.15;
          }

          .metro-print-table thead th {
            background: #e8edf3 !important;
            font-size: 7pt;
            font-weight: 800;
            text-transform: uppercase;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          .metro-print-category {
            break-after: avoid;
            page-break-after: avoid;
          }

          .metro-print-category th {
            background: #dff5fb !important;
            color: #001b27;
            font-size: 8pt;
            font-weight: 900;
            text-align: left;
            text-transform: uppercase;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          .metro-print-table .article {
            font-weight: 700;
          }

          .metro-print-table .center {
            text-align: center;
          }

          .metro-print-table .checkbox {
            font-size: 11pt;
          }

          .metro-print-table .qty-line {
            min-height: 4mm;
            border-bottom: 1px solid #667085;
            padding: 0 0.5mm;
          }
        }
      `}</style>

      <div className="mx-auto max-w-[1600px] print:hidden">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/reorders"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold hover:bg-white/10"
          >
            <ArrowLeft size={16} />
            Centro riordini
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-400"
          >
            <Printer size={16} />
            Stampa tutti i fogli
          </button>
        </div>

        <section className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-2xl">
          <SheetHeader sheet={sheet} />

          <div className="flex flex-col gap-3 border-b border-white/10 p-4 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="flex flex-wrap gap-2">
              {SHEETS.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setActiveSheet(entry.id)}
                  className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                    entry.id === activeSheet
                      ? "bg-cyan-500 text-slate-950"
                      : "border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
                  }`}
                >
                  {entry.title}
                </button>
              ))}
            </div>

            <label className="flex w-full items-center gap-2 rounded-xl border border-white/10 bg-slate-950 px-3 py-2 sm:ml-auto sm:w-72">
              <Search size={16} className="shrink-0 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cerca articolo o packaging…"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-500"
              />
            </label>
          </div>

          <InteractiveSections
            sheet={sheet}
            sections={visibleSections}
            state={state}
            onPatch={patchRow}
          />
        </section>
      </div>

      <PrintableSheets state={state} />
    </main>
  );
}
