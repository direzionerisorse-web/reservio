// app/admin/events/menus/page.tsx
"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  UtensilsCrossed,
  BadgeEuro,
  PenSquare,
  ExternalLink,
  CalendarRange,
  ClipboardList,
  Wine,
  Calculator,
  Store,
  Plus,
  Trash2,
} from "lucide-react";
import { useRestaurantStore } from "@/lib/store";
import { EventMenuImportUploader } from "./_components/EventMenuImportUploader";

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
  source?: string;
  sortOrder?: number;
  createdAt?: string | null;
  updatedAt?: string | null;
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

type EventMenusApiResponse = {
  ok?: boolean;
  menus?: MenuTemplate[];
  menu?: MenuTemplate | null;
  error?: string;
};

type MenuDraft = {
  id: string;
  kind: "standard" | "custom";
  name: string;
  target: string;
  adultPrice: string;
  childPrice: string;
  sampleAdults: string;
  sampleChildren: string;
  notes: string;
  itemsText: string;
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
    source: "system_seed",
    sortOrder: 10,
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
    source: "system_seed",
    sortOrder: 20,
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
    source: "system_seed",
    sortOrder: 30,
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
    source: "system_seed",
    sortOrder: 40,
  },
];

function safeText(value: unknown) {
  return String(value || "").trim();
}

function safeNumber(value: unknown, fallback = 0) {
  const raw = safeText(value).replace(",", ".");
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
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

function makeMenuDraft(menu?: MenuTemplate): MenuDraft {
  if (!menu) {
    return {
      id: "",
      kind: "custom",
      name: "",
      target: "",
      adultPrice: "0",
      childPrice: "0",
      sampleAdults: "20",
      sampleChildren: "0",
      notes: "",
      itemsText: "",
    };
  }

  return {
    id: menu.id,
    kind: menu.kind,
    name: menu.name,
    target: menu.target,
    adultPrice: String(menu.adultPrice),
    childPrice: String(menu.childPrice),
    sampleAdults: String(menu.sampleAdults),
    sampleChildren: String(menu.sampleChildren),
    notes: menu.notes,
    itemsText: menu.items.join("\n"),
  };
}

function menuFromDraft(draft: MenuDraft): MenuTemplate {
  const name = safeText(draft.name) || "Menu senza nome";
  const id = safeText(draft.id);
  const items = draft.itemsText
    .split(/\r?\n/)
    .map((item) => safeText(item))
    .filter(Boolean);

  return {
    id,
    name,
    kind: draft.kind || "custom",
    target: safeText(draft.target) || "Evento su misura",
    adultPrice: safeNumber(draft.adultPrice),
    childPrice: safeNumber(draft.childPrice),
    sampleAdults: Math.max(0, Math.round(safeNumber(draft.sampleAdults, 20))),
    sampleChildren: Math.max(0, Math.round(safeNumber(draft.sampleChildren))),
    notes: safeText(draft.notes) || "Proposta personalizzata del ristorante.",
    items: items.length ? items : ["Voce menu da completare"],
  };
}

function normalizeApiMenu(value: unknown): MenuTemplate | null {
  if (!value || typeof value !== "object") return null;

  const row = value as Partial<MenuTemplate>;
  const id = safeText(row.id);
  const name = safeText(row.name);

  if (!id || !name) return null;

  const kind = row.kind === "standard" ? "standard" : "custom";

  return {
    id,
    name,
    kind,
    target: safeText(row.target) || "Evento su misura",
    adultPrice: safeNumber(row.adultPrice),
    childPrice: safeNumber(row.childPrice),
    sampleAdults: Math.max(0, Math.round(safeNumber(row.sampleAdults, 20))),
    sampleChildren: Math.max(0, Math.round(safeNumber(row.sampleChildren))),
    notes: safeText(row.notes) || "Proposta personalizzata del ristorante.",
    items: Array.isArray(row.items)
      ? row.items.map((item) => safeText(item)).filter(Boolean)
      : ["Voce menu da completare"],
    source: safeText(row.source) || "admin",
    sortOrder: Math.max(0, Math.round(safeNumber(row.sortOrder, 100))),
    createdAt: row.createdAt ?? null,
    updatedAt: row.updatedAt ?? null,
  };
}

function getBuilderHref(menu: MenuTemplate) {
  const qp = new URLSearchParams();
  qp.set("template", menu.id);
  qp.set("mode", "custom");
  qp.set("adultPrice", String(menu.adultPrice));
  qp.set("childPrice", String(menu.childPrice));
  qp.set("adults", String(menu.sampleAdults));
  qp.set("children", String(menu.sampleChildren));
  qp.set("menuName", menu.name);
  qp.set("menuNotes", menu.notes);
  qp.set("items", menu.items.join("\n"));

  return `/admin/events/menus/builder?${qp.toString()}`;
}

function resolveRestaurantDisplayName(profile: RestaurantProfile | null) {
  return (
    safeText(profile?.public_display_name) ||
    safeText(profile?.name) ||
    "Il tuo ristorante"
  );
}

function buildMenuPayload(menu: MenuTemplate) {
  return {
    name: menu.name,
    kind: menu.kind,
    target: menu.target,
    adultPrice: menu.adultPrice,
    childPrice: menu.childPrice,
    sampleAdults: menu.sampleAdults,
    sampleChildren: menu.sampleChildren,
    notes: menu.notes,
    items: menu.items,
    source: menu.source || "admin",
    sortOrder: menu.sortOrder || 100,
    status: "active",
  };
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
        <span className="font-semibold text-slate-100">
          {formatEuro(sampleTotal)}
        </span>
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

function MenuDetail({
  menu,
  onEdit,
  onDelete,
  actionBusy,
}: {
  menu: MenuTemplate;
  onEdit: () => void;
  onDelete: () => void;
  actionBusy: boolean;
}) {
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
          <button
            type="button"
            onClick={onEdit}
            disabled={actionBusy}
            className="inline-flex items-center gap-2 rounded-lg bg-white/[0.055] px-4 py-2 text-sm font-semibold text-slate-100 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <PenSquare className="h-4 w-4" />
            Modifica base
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={actionBusy}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-300/10 px-4 py-2 text-sm font-semibold text-rose-100 ring-1 ring-rose-300/18 transition hover:bg-rose-300/15 disabled:cursor-not-allowed disabled:opacity-55"
          >
            <Trash2 className="h-4 w-4" />
            Elimina
          </button>
          <Link
            href={getBuilderHref(menu)}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-300/10 px-4 py-2 text-sm font-semibold text-cyan-100 ring-1 ring-cyan-300/22 transition hover:bg-cyan-300/16"
          >
            <PenSquare className="h-4 w-4" />
            Apri e modifica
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

function MenuEditor({
  draft,
  onChange,
  onCancel,
  onSave,
  actionBusy,
}: {
  draft: MenuDraft;
  onChange: (draft: MenuDraft) => void;
  onCancel: () => void;
  onSave: () => void;
  actionBusy: boolean;
}) {
  function setField<K extends keyof MenuDraft>(key: K, value: MenuDraft[K]) {
    onChange({ ...draft, [key]: value });
  }

  return (
    <section className="mt-5 rounded-lg border border-cyan-300/18 bg-cyan-300/[0.045] p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.08em] text-cyan-100">
            Base menu
          </div>
          <h2 className="mt-1 text-xl font-semibold text-slate-50">
            {draft.id ? "Modifica menu" : "Nuovo menu"}
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={actionBusy}
            className="rounded-lg bg-white/[0.055] px-4 py-2 text-sm font-semibold text-slate-100 ring-1 ring-white/[0.08] transition hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-55"
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={actionBusy}
            className="rounded-lg bg-cyan-300/12 px-4 py-2 text-sm font-semibold text-cyan-100 ring-1 ring-cyan-300/22 transition hover:bg-cyan-300/18 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {actionBusy ? "Salvataggio..." : "Salva menu"}
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className="text-sm text-slate-300">Nome menu</span>
          <input
            value={draft.name}
            onChange={(e) => setField("name", e.target.value)}
            className="rounded-lg border border-white/10 bg-black/15 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
            placeholder="Es. Menu cresima famiglia Rossi"
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className="text-sm text-slate-300">Adatto per</span>
          <input
            value={draft.target}
            onChange={(e) => setField("target", e.target.value)}
            className="rounded-lg border border-white/10 bg-black/15 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
            placeholder="Es. Comunioni / eventi famiglia"
          />
        </label>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-4">
        <label className="flex flex-col gap-2">
          <span className="text-sm text-slate-300">Prezzo adulto</span>
          <input
            value={draft.adultPrice}
            onChange={(e) => setField("adultPrice", e.target.value)}
            className="rounded-lg border border-white/10 bg-black/15 px-4 py-3 text-sm text-slate-100 outline-none"
            inputMode="decimal"
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className="text-sm text-slate-300">Prezzo bambino</span>
          <input
            value={draft.childPrice}
            onChange={(e) => setField("childPrice", e.target.value)}
            className="rounded-lg border border-white/10 bg-black/15 px-4 py-3 text-sm text-slate-100 outline-none"
            inputMode="decimal"
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className="text-sm text-slate-300">Adulti esempio</span>
          <input
            value={draft.sampleAdults}
            onChange={(e) => setField("sampleAdults", e.target.value)}
            className="rounded-lg border border-white/10 bg-black/15 px-4 py-3 text-sm text-slate-100 outline-none"
            inputMode="numeric"
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className="text-sm text-slate-300">Bambini esempio</span>
          <input
            value={draft.sampleChildren}
            onChange={(e) => setField("sampleChildren", e.target.value)}
            className="rounded-lg border border-white/10 bg-black/15 px-4 py-3 text-sm text-slate-100 outline-none"
            inputMode="numeric"
          />
        </label>
      </div>

      <label className="mt-4 flex flex-col gap-2">
        <span className="text-sm text-slate-300">Descrizione breve</span>
        <textarea
          value={draft.notes}
          onChange={(e) => setField("notes", e.target.value)}
          rows={3}
          className="rounded-lg border border-white/10 bg-black/15 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
          placeholder="Una proposta chiara e facile da gestire in servizio."
        />
      </label>

      <label className="mt-4 flex flex-col gap-2">
        <span className="text-sm text-slate-300">Portate, una per riga</span>
        <textarea
          value={draft.itemsText}
          onChange={(e) => setField("itemsText", e.target.value)}
          rows={7}
          className="rounded-lg border border-white/10 bg-black/15 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
          placeholder={"Antipasto servito\nPrimo stagionale\nSecondo con contorno\nDessert"}
        />
      </label>
    </section>
  );
}

export default function EventsMenusPage() {
  const searchParams = useSearchParams();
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
  const [menuLibrary, setMenuLibrary] = useState<MenuTemplate[]>([]);
  const [menusLoading, setMenusLoading] = useState(false);
  const [menusError, setMenusError] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [editingDraft, setEditingDraft] = useState<MenuDraft | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);
  const [selectedMenuId, setSelectedMenuId] = useState("");

  const selectedMenu = useMemo(
    () =>
      menuLibrary.find((menu) => menu.id === selectedMenuId) ||
      menuLibrary[0] ||
      null,
    [selectedMenuId, menuLibrary],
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
    setLogoFailed(false);
  }, [restaurantLogoUrl]);

  useEffect(() => {
    const requestedMenuId = safeText(searchParams.get("menuId"));

    if (!menuLibrary.length) {
      setSelectedMenuId("");
      return;
    }

    if (
      requestedMenuId &&
      menuLibrary.some((menu) => menu.id === requestedMenuId)
    ) {
      setSelectedMenuId(requestedMenuId);
      return;
    }

    if (!menuLibrary.some((menu) => menu.id === selectedMenuId)) {
      setSelectedMenuId(menuLibrary[0].id);
    }
  }, [selectedMenuId, menuLibrary, searchParams]);

  async function requestMenusApi(path: string, init?: RequestInit) {
    const res = await fetch(path, {
      ...init,
      cache: "no-store",
      headers: {
        "content-type": "application/json",
        "x-restaurant-id": rid,
        ...(init?.headers || {}),
      },
    });

    const payload = (await res.json().catch(() => null)) as
      | EventMenusApiResponse
      | null;

    if (!res.ok || payload?.ok === false) {
      throw new Error(
        safeText(payload?.error) || "Operazione menu non riuscita.",
      );
    }

    return payload || {};
  }

  async function loadMenusFromApi(args?: { seedIfEmpty?: boolean }) {
    if (!rid) {
      setMenuLibrary([]);
      setMenusError("");
      return;
    }

    setMenusLoading(true);
    setMenusError("");

    try {
      const qp = new URLSearchParams();
      qp.set("restaurantId", rid);

      const payload = await requestMenusApi(
        `/api/admin/events/menus?${qp.toString()}`,
      );

      const menus = Array.isArray(payload.menus)
        ? payload.menus
            .map((item) => normalizeApiMenu(item))
            .filter((item: MenuTemplate | null): item is MenuTemplate => item !== null)
        : [];

      if (!menus.length && args?.seedIfEmpty !== false) {
        const seededMenus: MenuTemplate[] = [];

        for (const menu of MENU_TEMPLATES) {
          try {
            const created = await requestMenusApi(
              `/api/admin/events/menus?${qp.toString()}`,
              {
                method: "POST",
                body: JSON.stringify(buildMenuPayload(menu)),
              },
            );

            const normalized = normalizeApiMenu(created.menu);
            if (normalized) seededMenus.push(normalized);
          } catch {
            // Se un seed non entra, la pagina continua con quelli riusciti.
          }
        }

        if (seededMenus.length) {
          setMenuLibrary(seededMenus);
          setSelectedMenuId(seededMenus[0].id);
          return;
        }

        setMenuLibrary(MENU_TEMPLATES);
        setMenusError(
          "Sto usando le basi iniziali solo in lettura. Il salvataggio dei menu non è ancora disponibile.",
        );
        return;
      }

      setMenuLibrary(menus);
      if (menus.length) setSelectedMenuId((current) => current || menus[0].id);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Menu eventi non disponibili.";

      setMenusError(message);
      setMenuLibrary(MENU_TEMPLATES);
      setSelectedMenuId((current) => current || MENU_TEMPLATES[0]?.id || "");
    } finally {
      setMenusLoading(false);
    }
  }

  function openNewMenuEditor() {
    setEditingDraft(makeMenuDraft());
  }

  function openEditMenuEditor(menu: MenuTemplate) {
    setEditingDraft(makeMenuDraft(menu));
  }

  async function saveMenuDraft() {
    if (!editingDraft || !rid || actionBusy) return;

    const nextMenu = menuFromDraft(editingDraft);
    setActionBusy(true);
    setMenusError("");

    try {
      const qp = new URLSearchParams();
      qp.set("restaurantId", rid);

      const isUpdate = Boolean(nextMenu.id);

      const payload = await requestMenusApi(
        isUpdate
          ? `/api/admin/events/menus/${encodeURIComponent(nextMenu.id)}?${qp.toString()}`
          : `/api/admin/events/menus?${qp.toString()}`,
        {
          method: isUpdate ? "PATCH" : "POST",
          body: JSON.stringify(buildMenuPayload(nextMenu)),
        },
      );

      const saved = normalizeApiMenu(payload.menu);
      if (!saved) throw new Error("Menu salvato ma non riletto correttamente.");

      setMenuLibrary((current) => {
        const withoutOld = current.filter((menu) => menu.id !== saved.id);
        return [...withoutOld, saved].sort((a, b) => {
          const aSort = a.sortOrder ?? 100;
          const bSort = b.sortOrder ?? 100;
          if (aSort !== bSort) return aSort - bSort;
          return a.name.localeCompare(b.name);
        });
      });

      setSelectedMenuId(saved.id);
      setEditingDraft(null);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Menu non salvato.";
      setMenusError(message);
    } finally {
      setActionBusy(false);
    }
  }

  async function deleteMenu(menu: MenuTemplate) {
    if (!rid || !menu.id || actionBusy) return;

    const confirmed = window.confirm(
      `Vuoi eliminare "${menu.name}" dalla libreria menu?`,
    );

    if (!confirmed) return;

    setActionBusy(true);
    setMenusError("");

    try {
      const qp = new URLSearchParams();
      qp.set("restaurantId", rid);

      await requestMenusApi(
        `/api/admin/events/menus/${encodeURIComponent(menu.id)}?${qp.toString()}`,
        {
          method: "DELETE",
        },
      );

      setMenuLibrary((current) => current.filter((item) => item.id !== menu.id));
      setEditingDraft(null);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Menu non eliminato.";
      setMenusError(message);
    } finally {
      setActionBusy(false);
    }
  }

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

  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (cancelled) return;
      await loadMenusFromApi();
    }

    void run();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
                {restaurantLogoUrl && !logoFailed ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={restaurantLogoUrl}
                    alt={`Logo ${restaurantName}`}
                    className="h-full w-full object-contain p-2"
                    onError={() => setLogoFailed(true)}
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
            <button
              type="button"
              onClick={openNewMenuEditor}
              disabled={!rid || actionBusy}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-300/10 px-4 py-3 text-sm font-semibold text-cyan-100 ring-1 ring-cyan-300/22 transition hover:bg-cyan-300/16 disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Plus className="h-4 w-4" />
              Nuovo menu
            </button>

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

        {menusError ? (
          <div className="mt-5 rounded-lg bg-amber-300/10 px-4 py-3 text-sm font-semibold text-amber-100 ring-1 ring-amber-300/20">
            {menusError}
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
              {menusLoading ? "..." : menuLibrary.length}
            </div>
          </div>

          <button
            type="button"
            onClick={openNewMenuEditor}
            disabled={!rid || actionBusy}
            className="mb-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-300/10 px-4 py-2 text-sm font-semibold text-cyan-100 ring-1 ring-cyan-300/20 transition hover:bg-cyan-300/15 disabled:cursor-not-allowed disabled:opacity-55"
          >
            <Plus className="h-4 w-4" />
            Crea nuova base
          </button>

          <div className="space-y-2">
            {menuLibrary.map((menu) => (
              <MenuListButton
                key={menu.id}
                menu={menu}
                active={selectedMenu?.id === menu.id}
                onClick={() => setSelectedMenuId(menu.id)}
              />
            ))}

            {!menuLibrary.length ? (
              <div className="rounded-lg border border-dashed border-white/10 bg-black/10 p-4 text-sm leading-5 text-slate-400">
                {menusLoading
                  ? "Sto caricando le basi menu."
                  : "Non hai basi menu attive. Crea una nuova base per partire."}
              </div>
            ) : null}
          </div>

          <div className="mt-4 rounded-lg border border-cyan-300/14 bg-cyan-300/[0.045] p-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-cyan-100">
              <ClipboardList className="h-4 w-4" />
              Libreria del locale
            </div>
            <p className="mt-2 text-sm leading-5 text-slate-400">
              Queste basi ora sono salvate nel ristorante: Nora potrà leggerle,
              aprirle e usarle per preparare preventivi più velocemente.
            </p>
          </div>
        </aside>

        <div className="min-w-0">
          {selectedMenu ? (
            <MenuDetail
              menu={selectedMenu}
              onEdit={() => openEditMenuEditor(selectedMenu)}
              onDelete={() => deleteMenu(selectedMenu)}
              actionBusy={actionBusy}
            />
          ) : null}
          
        <EventMenuImportUploader restaurantId={rid} />

          {editingDraft ? (
            <MenuEditor
              draft={editingDraft}
              onChange={setEditingDraft}
              onCancel={() => setEditingDraft(null)}
              onSave={saveMenuDraft}
              actionBusy={actionBusy}
            />
          ) : null}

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