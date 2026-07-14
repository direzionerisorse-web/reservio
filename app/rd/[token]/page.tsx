"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Package2,
  Phone,
  Plus,
  RefreshCw,
  Send,
  ShoppingCart,
  Trash2,
  User,
} from "lucide-react";

type ReplyItem = {
  label?: string | null;
  qty?: string | null;
  category?: string | null;
};

type ReplyMeta = {
  submitted_at?: string | null;
  sender_name?: string | null;
  notes?: string | null;
  items?: ReplyItem[] | null;
  summary?: string | null;
  source?: string | null;
};

type DispatchPayload = {
  ok: true;
  reorder: {
    id?: string | null;
    title?: string | null;
    message?: string | null;
    department_name?: string | null;
    recipient_name?: string | null;
    expiry_hours?: number | null;
  };
  delivery: {
    id?: string | null;
    status?: string | null;
    phone?: string | null;
    opened_at?: string | null;
    sent_at?: string | null;
    dispatch_token_expires_at?: string | null;
    audience_label?: string | null;
    meta?: Record<string, unknown> | null;
  };
  saved?: boolean;
};

type CatalogItem = {
  label: string;
  packaging?: string;
};

type CatalogCategory = {
  id: string;
  title: string;
  items: CatalogItem[];
};

type FormItem = {
  id: string;
  label: string;
  packaging?: string;
  qty: string;
  category: string;
  fixed: boolean;
};

const i = (label: string, packaging?: string): CatalogItem => ({ label, packaging });

const REORDER_CATALOG: CatalogCategory[] = [
  {
    id: "ortofrutta",
    title: "Ortofrutta",
    items: [
      i("Aglio", "n°"),
      i("Arance", "n°"),
      i("Anguria", "n°"),
      i("Basilico", "casse"),
      i("Belga", "sacco"),
      i("Carciofi freschi"),
      i("Carote"),
      i("Cipolle bianche", "vaschette"),
      i("Cipolle Tropea", "sacco"),
      i("Funghi champignon", "sacco"),
      i("Funghi carne"),
      i("Fragole", "casse"),
      i("Iceberg", "casse"),
      i("Kiwi", "kg"),
      i("Lime"),
      i("Limoni"),
      i("Melanzane"),
      i("Mele verdi", "casse"),
      i("Meloni", "casse"),
      i("Misticanza", "casse"),
      i("Origano", "n°"),
      i("Patate spunta (chips)", "n°"),
      i("Patate gelo", "casse"),
      i("Peperoni", "sacco"),
      i("Pesche"),
      i("Pomodorini ciliegino", "sacco"),
      i("Pomodorini datterino", "vaschette"),
      i("Prezzemolo", "casse"),
      i("Radicchio", "casse"),
      i("Rosmarino", "kg"),
      i("Rucola"),
      i("Timo"),
      i("Salvia"),
      i("Sedano", "casse"),
      i("Zucchine", "casse"),
    ],
  },
  {
    id: "pescheria",
    title: "Pescheria",
    items: [
      i("Arselle"),
      i("Astice"),
      i("Bottarga pezzo"),
      i("Bottarga polvere"),
      i("Cozze"),
      i("Granseola"),
      i("Ricci"),
      i("Salmone fresco"),
      i("Tonno 2° decongelato"),
      i("Tonno gelo"),
    ],
  },
  {
    id: "congelati",
    title: "Banco congelati",
    items: [
      i("Cozze mezzo guscio", "scatole"),
      i("Calamari U3", "buste kg 2,5"),
      i("Gamberetti frittura"),
      i("Gamberi argentini"),
      i("Moscardini"),
      i("Pasta sfoglia"),
      i("Pesci paranza"),
      i("Polpo"),
      i("Porcini"),
      i("Salmone gelo"),
      i("Spinaci"),
    ],
  },
  {
    id: "formaggi",
    title: "Formaggi e freschi",
    items: [
      i("Bufala petali", "casse"),
      i("Burro", "casse"),
      i("Gamberetti salamoia", "casse"),
      i("Grana Padano", "casse"),
      i("Nero seppia"),
      i("Mascarpone", "casse"),
      i("Mozzarella", "casse"),
      i("Mozzarella A.D.", "kg"),
      i("Ovinforth"),
      i("Panna cucina", "kg"),
      i("Panna dolci"),
      i("Philadelphia", "vaschette"),
      i("Pecorino fresco"),
      i("Pecorino semi stag.", "kg"),
      i("Prosciutto cotto"),
      i("Provola"),
      i("Ricotta", "vaschette"),
      i("Salmone affumicato", "vaschette"),
      i("Spada affumicato"),
      i("Surimi", "confezioni"),
      i("Tonno affumicato"),
      i("Trofia pasta fresca"),
      i("Wurstel"),
    ],
  },
  {
    id: "carni-salumi",
    title: "Salumi e carni",
    items: [
      i("Bistecche cavallo"),
      i("Bistecche manzo"),
      i("Salsiccia fresca", "barattolo"),
      i("Tagliata manzo (scamone)", "scatole 4×2,5"),
      i("Tacchino"),
      i("Lardo", "confezioni"),
      i("Pancetta"),
      i("Prosciutto crudo"),
      i("Salsiccia piccante"),
      i("Salsiccia secca"),
      i("Speck"),
    ],
  },
  {
    id: "dispensa",
    title: "Etnici e dispensa",
    items: [
      i("Acciughe", "875 ml"),
      i("Aceto bianco", "scatole"),
      i("Aceto balsamico M.D.", "875 ml"),
      i("Capperi", "scatole"),
      i("Cacao amaro"),
      i("Carciofi sott'olio"),
      i("Cioccolato fondente"),
      i("Farina Casillo"),
      i("Farina integrale", "scatole"),
      i("Farina multicereali", "latta 25 kg"),
      i("Fregola media"),
      i("Granella nocciole"),
      i("Ketchup dispenser", "scatola 2 kg"),
      i("Ketchup monodose", "barattoli"),
      i("Linguine", "barattoli"),
      i("Maionese dispenser"),
      i("Maionese monodose", "confezioni"),
      i("Olio per friggere"),
      i("Olio EVO", "barattoli"),
      i("Olio monodose", "confezione"),
      i("Olive nere denoc."),
      i("Olive verdi a scabeccio"),
      i("Pane grattugiato"),
      i("Pelati"),
      i("Polpa pizza"),
      i("Sale fino"),
      i("Sale grosso"),
      i("Semi di sesamo"),
      i("Semola rimacinata"),
      i("Spaghetti n°5"),
      i("Tonno olio EVO"),
    ],
  },
  {
    id: "detergenti",
    title: "Detergenti",
    items: [
      i("Buste umido", "flaconi"),
      i("Candeggina"),
      i("Carta forno", "flaconi"),
      i("Pellicola"),
      i("Pirottini dolci", "bidone 5 lt"),
      i("Pulitore bagni", "confezione"),
      i("Salviette mani fria", "scatole"),
      i("Sapone pavimenti", "bidone 10 lt"),
      i("Sapone piatti", "flaconi"),
      i("Sgrassatore", "flaconi"),
      i("Spugne bicolori"),
      i("Tovaglioli 40×40"),
      i("Trash grandi 70×110"),
      i("Vetril"),
    ],
  },
  {
    id: "consumabili",
    title: "Consumabili (usa e getta)",
    items: [
      i("Bicchieri infrangibili"),
      i("Buste posate"),
      i("Bicchieri infrangibili 50×300 cc"),
      i("Carta igienica mini jumbo"),
      i("Carta paglia"),
      i("Cartoni pizza", "33 cm"),
      i("Sacchetti freezer", "cm 18×28"),
      i("Sacchetti freezer grandi", "cm 23×32"),
      i("Rotoloni"),
    ],
  },
  {
    id: "bevande",
    title: "Bevande",
    items: [
      i("Acqua naturale", "confezione"),
      i("Acqua frizzante", "confezione"),
      i("Birra Franziskaner", "bott. 0,50 lt"),
      i("Birra Ichnusa", "bott. 0,33 lt"),
      i("Birra Ichnusa non filtrata", "bott. 0,50 lt"),
      i("Birra Ichnusa Lemon", "bott. 0,33 lt"),
      i("Birra Corona", "bott. 0,50 lt"),
      i("Birra Peroni rossa", "bott. 0,50 lt"),
      i("Birra Tourtel analcol", "bott. 0,50 lt"),
      i("Coca-Cola", "bott. 0,33 lt"),
      i("Coca-Cola senza caffeina", "bott. 0,50 lt"),
      i("Coca-Cola Zero", "bott. 0,33 lt"),
      i("Fanta", "bott. 0,33 lt"),
      i("Sprite", "bott. 0,33 lt"),
      i("Tè limone", "bott. 0,33 lt"),
      i("Tè pesca", "bott. 0,33 lt"),
    ],
  },
  {
    id: "pasticceria",
    title: "Pasticceria",
    items: [
      i("Biscotti digestive"),
      i("Colla di pesce"),
      i("Latte AD"),
      i("Miele"),
      i("Noci"),
      i("Nutella"),
      i("Pinoli"),
      i("Savoiardi"),
      i("Staccante spray"),
      i("Topping"),
      i("Uova medie"),
      i("Vanillina"),
      i("Zucchero"),
    ],
  },
];

const CATALOG_BY_ID = new Map(REORDER_CATALOG.map((category) => [category.id, category]));
const DEFAULT_OPEN_CATEGORIES = Object.fromEntries(
  REORDER_CATALOG.map((category, index) => [category.id, index < 2]),
) as Record<string, boolean>;

function safeStr(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalize(value: string) {
  return safeStr(value)
    .toLocaleLowerCase("it-IT")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function slug(value: string) {
  return normalize(value).replace(/\s+/g, "-");
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function normalizeReply(meta: Record<string, unknown> | null | undefined): ReplyMeta | null {
  if (!meta || !isPlainObject(meta)) return null;
  const raw = meta.reply;
  if (!isPlainObject(raw)) return null;

  const items = (Array.isArray(raw.items) ? raw.items : [])
    .map((entry) => {
      if (!isPlainObject(entry)) return null;
      const label = safeStr(entry.label);
      const qty = safeStr(entry.qty);
      if (!label && !qty) return null;
      return {
        label: label || null,
        qty: qty || null,
        category: safeStr(entry.category) || null,
      } satisfies ReplyItem;
    })
    .filter(Boolean) as ReplyItem[];

  return {
    submitted_at: safeStr(raw.submitted_at) || null,
    sender_name: safeStr(raw.sender_name) || null,
    notes: safeStr(raw.notes) || null,
    items,
    summary: safeStr(raw.summary) || null,
    source: safeStr(raw.source) || null,
  };
}

function categoryIdFromSaved(value?: string | null) {
  const target = normalize(safeStr(value));
  if (!target) return "extra";
  return REORDER_CATALOG.find((category) => normalize(category.title) === target)?.id || "extra";
}

function buildInitialItems(reply: ReplyMeta | null): FormItem[] {
  const savedByLabel = new Map<string, ReplyItem>();
  (reply?.items || []).forEach((entry) => {
    const label = safeStr(entry.label);
    if (label) savedByLabel.set(normalize(label), entry);
  });

  const fixedItems = REORDER_CATALOG.flatMap((category) =>
    category.items.map((catalogItem) => {
      const saved = savedByLabel.get(normalize(catalogItem.label));
      return {
        id: `catalog-${category.id}-${slug(catalogItem.label)}`,
        label: catalogItem.label,
        packaging: catalogItem.packaging,
        qty: safeStr(saved?.qty),
        category: category.id,
        fixed: true,
      } satisfies FormItem;
    }),
  );

  const knownLabels = new Set(fixedItems.map((entry) => normalize(entry.label)));
  const customItems = (reply?.items || [])
    .filter((entry) => {
      const label = safeStr(entry.label);
      return Boolean(label) && !knownLabels.has(normalize(label));
    })
    .map((entry, index) => ({
      id: `saved-custom-${index}-${slug(safeStr(entry.label))}`,
      label: safeStr(entry.label),
      qty: safeStr(entry.qty),
      category: categoryIdFromSaved(entry.category),
      fixed: false,
    }));

  return [
    ...fixedItems,
    ...customItems,
    { id: "extra-initial", label: "", qty: "", category: "extra", fixed: false },
  ];
}

function fmtDateTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusLabel(value?: string | null) {
  const status = safeStr(value).toLowerCase();
  if (status === "submitted") return "Compilato";
  if (status === "opened") return "Aperto";
  if (status === "sent_manual") return "Inviato";
  if (status === "failed") return "Da verificare";
  return "Bozza";
}

function statusClasses(value?: string | null) {
  const status = safeStr(value).toLowerCase();
  if (status === "submitted") return "border-cyan-400/20 bg-cyan-500/10 text-cyan-100";
  if (status === "opened") return "border-emerald-400/20 bg-emerald-500/10 text-emerald-100";
  if (status === "sent_manual") return "border-sky-400/20 bg-sky-500/10 text-sky-100";
  if (status === "failed") return "border-rose-400/20 bg-rose-500/10 text-rose-100";
  return "border-white/10 bg-white/5 text-slate-200";
}

export default function PublicReorderDispatchPage() {
  const params = useParams();
  const token = useMemo(() => {
    const value = (params as { token?: unknown } | null)?.token;
    if (typeof value === "string") return value.trim();
    if (Array.isArray(value)) return String(value[0] ?? "").trim();
    return "";
  }, [params]);

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitOk, setSubmitOk] = useState<string | null>(null);
  const [data, setData] = useState<DispatchPayload | null>(null);
  const [senderName, setSenderName] = useState("");
  const [summary, setSummary] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<FormItem[]>(() => buildInitialItems(null));
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({
    ...DEFAULT_OPEN_CATEGORIES,
    extra: true,
  });

  async function load() {
    setLoading(true);
    setError(null);

    if (!token) {
      setLoading(false);
      setError("Link non valido o scaduto.");
      return;
    }

    try {
      const response = await fetch(`/api/public/reorder-dispatch/${encodeURIComponent(token)}`, {
        method: "GET",
        cache: "no-store",
      });
      const json = await response.json().catch(() => null);
      if (!response.ok || !json?.ok) {
        setError(safeStr(json?.error) || "Questo link non è disponibile o non è più valido.");
        setLoading(false);
        return;
      }
      setData(json as DispatchPayload);
      setLoading(false);
    } catch {
      setLoading(false);
      setError("Impossibile aprire il link in questo momento.");
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const reply = useMemo(() => normalizeReply(data?.delivery?.meta), [data]);

  useEffect(() => {
    if (!reply) return;
    setSenderName(reply.sender_name || "");
    setSummary(reply.summary || "");
    setNotes(reply.notes || "");
    setItems(buildInitialItems(reply));
  }, [reply]);

  const audience = safeStr(data?.delivery?.audience_label) || "Reparto";
  const reorderTitle = safeStr(data?.reorder?.title) || "Modulo riordino reparto";
  const reorderMessage =
    safeStr(data?.reorder?.message) ||
    "Apri le categorie e indica la quantità solo per gli articoli che devono essere riordinati.";
  const recipientName = safeStr(data?.reorder?.recipient_name);
  const deliveryStatus = statusLabel(data?.delivery?.status);
  const deliveryStatusClass = statusClasses(data?.delivery?.status);
  const isSubmitted = safeStr(data?.delivery?.status).toLowerCase() === "submitted";

  function updateItem(itemId: string, patch: Partial<FormItem>) {
    setItems((current) =>
      current.map((entry) => (entry.id === itemId ? { ...entry, ...patch } : entry)),
    );
  }

  function addItemToCategory(category: string) {
    setItems((current) => [
      ...current,
      {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        label: "",
        qty: "",
        category,
        fixed: false,
      },
    ]);
    setOpenCategories((current) => ({ ...current, [category]: true }));
  }

  function removeItem(itemId: string) {
    setItems((current) => current.filter((entry) => entry.fixed || entry.id !== itemId));
  }

  function toggleCategory(category: string) {
    setOpenCategories((current) => ({ ...current, [category]: !current[category] }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      setSubmitError("Link non valido o scaduto.");
      return;
    }

    const cleanedItems = items
      .map((entry) => ({
        label: safeStr(entry.label),
        qty: safeStr(entry.qty),
        category:
          CATALOG_BY_ID.get(entry.category)?.title ||
          (entry.category === "extra" ? "Aggiunti dal reparto" : safeStr(entry.category)),
      }))
      .filter((entry) => entry.label && entry.qty);

    setSending(true);
    setSubmitError(null);
    setSubmitOk(null);

    try {
      const response = await fetch(`/api/public/reorder-dispatch/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ sender_name: senderName, summary, notes, items: cleanedItems }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok || !json?.ok) {
        setSending(false);
        setSubmitError(safeStr(json?.error) || "Non sono riuscito a salvare la risposta.");
        return;
      }
      setData(json as DispatchPayload);
      setSubmitOk("Riordino inviato correttamente al centro di controllo.");
      setSending(false);
    } catch {
      setSending(false);
      setSubmitError("Impossibile inviare la risposta in questo momento.");
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 text-slate-50">
      <div className="mx-auto max-w-3xl px-4 py-6 md:py-10">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
              <ShoppingCart className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">WePAX Riordino</div>
              <div className="truncate text-lg font-black">{audience}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Aggiorna
          </button>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center text-sm text-slate-300">
            Caricamento modulo riordino…
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-rose-500/30 bg-rose-500/10 p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-rose-300" />
              <div>
                <div className="font-semibold text-rose-100">Link non disponibile</div>
                <div className="mt-1 text-sm text-rose-200/90">{error}</div>
              </div>
            </div>
          </div>
        ) : data ? (
          <div className="space-y-5">
            <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Richiesta reparto</div>
                  <h1 className="mt-1 text-2xl font-black">{reorderTitle}</h1>
                  <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">{reorderMessage}</p>
                </div>
                <div className={`rounded-2xl border px-3 py-2 text-sm ${deliveryStatusClass}`}>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    {deliveryStatus}
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    <Building2 className="h-4 w-4" /> Reparto
                  </div>
                  <div className="mt-2 font-semibold">{audience}</div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    <User className="h-4 w-4" /> Incaricato
                  </div>
                  <div className="mt-2 font-semibold">{recipientName || "—"}</div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    <Phone className="h-4 w-4" /> Contatto
                  </div>
                  <div className="mt-2 font-semibold">{safeStr(data.delivery.phone) || "—"}</div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    <Clock3 className="h-4 w-4" /> Scadenza
                  </div>
                  <div className="mt-2 font-semibold">{fmtDateTime(data.delivery.dispatch_token_expires_at)}</div>
                </div>
              </div>
            </section>

            <form className="space-y-5" onSubmit={handleSubmit}>
              <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 md:p-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <label>
                    <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-400">Chi sta compilando</span>
                    <input
                      value={senderName}
                      onChange={(event) => setSenderName(event.target.value)}
                      placeholder="Es. Marco cucina"
                      className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none placeholder:text-slate-500 focus:border-cyan-400/40"
                    />
                  </label>
                  <label>
                    <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-400">Riassunto veloce</span>
                    <input
                      value={summary}
                      onChange={(event) => setSummary(event.target.value)}
                      placeholder="Es. Riordino pronto per domani"
                      className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none placeholder:text-slate-500 focus:border-cyan-400/40"
                    />
                  </label>
                </div>
                <label className="mt-4 block">
                  <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-400">Note reparto</span>
                  <textarea
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    rows={4}
                    placeholder="Scrivi qui eventuali urgenze o indicazioni."
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none placeholder:text-slate-500 focus:border-cyan-400/40"
                  />
                </label>
              </section>

              <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-4 md:p-6">
                <div className="flex items-center gap-2 font-semibold">
                  <Package2 className="h-4 w-4" /> Lista articoli completa
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Gli articoli sono divisi per tipologia. Compila soltanto le quantità che servono.
                </p>

                <div className="mt-4 space-y-3">
                  {[...REORDER_CATALOG, { id: "extra", title: "Aggiunti dal reparto", items: [] }].map(
                    (category) => {
                      const categoryItems = items.filter((entry) => entry.category === category.id);
                      const filledCount = categoryItems.filter((entry) => safeStr(entry.qty)).length;
                      const isOpen = openCategories[category.id] ?? false;

                      return (
                        <div key={category.id} className="overflow-hidden rounded-2xl border border-white/10 bg-black/10">
                          <button
                            type="button"
                            onClick={() => toggleCategory(category.id)}
                            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                          >
                            <div>
                              <div className="text-sm font-semibold">{category.title}</div>
                              <div className="mt-0.5 text-xs text-slate-500">
                                {filledCount > 0
                                  ? `${filledCount} articoli compilati`
                                  : `${categoryItems.filter((entry) => entry.fixed).length} articoli disponibili`}
                              </div>
                            </div>
                            <ChevronDown className={`h-4 w-4 transition ${isOpen ? "rotate-180" : ""}`} />
                          </button>

                          {isOpen ? (
                            <div className="space-y-2 border-t border-white/10 p-3">
                              <div className="grid grid-cols-[92px_minmax(0,1fr)_40px] gap-2 px-1 text-[10px] uppercase tracking-[0.14em] text-slate-500 sm:grid-cols-[120px_minmax(0,1fr)_42px]">
                                <div>Quantità</div>
                                <div>Articolo</div>
                                <div />
                              </div>
                              {categoryItems.map((entry) => (
                                <div
                                  key={entry.id}
                                  className="grid grid-cols-[92px_minmax(0,1fr)_40px] gap-2 sm:grid-cols-[120px_minmax(0,1fr)_42px]"
                                >
                                  <input
                                    value={entry.qty}
                                    onChange={(event) => updateItem(entry.id, { qty: event.target.value })}
                                    placeholder="0"
                                    className="w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm outline-none placeholder:text-slate-500 focus:border-cyan-400/40"
                                  />
                                  {entry.fixed ? (
                                    <div className="flex min-h-11 min-w-0 flex-col justify-center rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                                      <span className="truncate text-sm font-medium">{entry.label}</span>
                                      {entry.packaging ? (
                                        <span className="mt-0.5 text-[11px] text-cyan-200/70">{entry.packaging}</span>
                                      ) : null}
                                    </div>
                                  ) : (
                                    <input
                                      value={entry.label}
                                      onChange={(event) => updateItem(entry.id, { label: event.target.value })}
                                      placeholder="Nuovo articolo"
                                      className="w-full min-w-0 rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm outline-none placeholder:text-slate-500 focus:border-cyan-400/40"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => removeItem(entry.id)}
                                    disabled={entry.fixed}
                                    className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/5 disabled:cursor-not-allowed disabled:opacity-25"
                                    title="Rimuovi riga"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              ))}
                              <button
                                type="button"
                                onClick={() => addItemToCategory(category.id)}
                                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold hover:bg-white/10 sm:w-auto"
                              >
                                <Plus className="h-4 w-4" /> Aggiungi articolo
                              </button>
                            </div>
                          ) : null}
                        </div>
                      );
                    },
                  )}
                </div>
              </section>

              {submitError ? (
                <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                  {submitError}
                </div>
              ) : null}
              {submitOk ? (
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
                  {submitOk}
                </div>
              ) : null}
              {reply?.submitted_at ? (
                <div className="text-center text-xs text-slate-500">
                  Ultimo invio: {fmtDateTime(reply.submitted_at)}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={sending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 px-5 py-4 text-sm font-semibold text-cyan-100 hover:bg-cyan-500/15 disabled:opacity-60"
              >
                <Send className={`h-4 w-4 ${sending ? "animate-pulse" : ""}`} />
                {sending ? "Invio in corso..." : isSubmitted ? "Aggiorna riordino" : "Invia riordino"}
              </button>
            </form>
          </div>
        ) : null}

        <div className="mt-8 text-center">
          <Link href="/" className="text-xs text-slate-500 hover:text-slate-300">
            Chiudi
          </Link>
        </div>
      </div>
    </div>
  );
}
