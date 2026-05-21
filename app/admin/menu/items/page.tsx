"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Plus, RefreshCw, Search } from "lucide-react";
import {
  RESTAURANT_MENU_ALLERGEN_CODES,
  RESTAURANT_MENU_ITEM_KINDS,
} from "@/lib/restaurant-menu/restaurant-menu-items-normalize";
import type {
  RestaurantMenuAllergenCode,
  RestaurantMenuAllergenMap,
  RestaurantMenuArchiveItem,
  RestaurantMenuItemAvailabilityStatus,
  RestaurantMenuItemKind,
  RestaurantMenuItemStatus,
} from "@/lib/restaurant-menu/restaurant-menu-items-normalize";
import { useRestaurantStore } from "@/lib/store";

type ItemsResponse = {
  ok?: boolean;
  error?: string;
  message?: string;
  items?: RestaurantMenuArchiveItem[];
  categories?: string[];
  createdItems?: number;
  skippedItems?: number;
};

type ItemResponse = {
  ok?: boolean;
  error?: string;
  message?: string;
  item?: RestaurantMenuArchiveItem | null;
};

type ArchivePhotoMode = RestaurantMenuArchiveItem["photoMode"];

type ArchiveItemEditForm = {
  name: string;
  category: string;
  descriptionCustomer: string;
  priceLabel: string;
  status: RestaurantMenuItemStatus;
  availabilityStatus: RestaurantMenuItemAvailabilityStatus;
  photoMode: ArchivePhotoMode;
  allergensConfirmed: RestaurantMenuAllergenMap;
};

type ArchiveItemCreateForm = {
  name: string;
  category: string;
  kind: RestaurantMenuItemKind;
  descriptionCustomer: string;
  priceLabel: string;
  photoMode: ArchivePhotoMode;
  allergensConfirmed: RestaurantMenuAllergenMap;
};

const ALLERGEN_LABELS: Record<RestaurantMenuAllergenCode, string> = {
  gluten: "Glutine",
  crustaceans: "Crostacei",
  eggs: "Uova",
  fish: "Pesce",
  peanuts: "Arachidi",
  soybeans: "Soia",
  milk: "Latte",
  nuts: "Frutta a guscio",
  celery: "Sedano",
  mustard: "Senape",
  sesame: "Sesamo",
  sulphites: "Solfiti",
  lupin: "Lupini",
  molluscs: "Molluschi",
};

const STATUS_LABELS: Record<RestaurantMenuItemStatus, string> = {
  to_review: "Da controllare",
  ready: "Pronta",
  published: "Pubblicata",
  hidden: "Nascosta",
  archived: "Archiviata",
};

const AVAILABILITY_LABELS: Record<RestaurantMenuItemAvailabilityStatus, string> = {
  available: "Disponibile",
  unavailable: "Non disponibile",
  sold_out: "Terminata",
  seasonal: "Stagionale",
};

const KIND_LABELS: Record<RestaurantMenuItemKind, string> = {
  dish: "Piatto",
  drink: "Bevanda",
  wine: "Vino",
  cocktail: "Cocktail",
  dessert: "Dolce",
  service: "Servizio",
  supplement: "Aggiunta",
  info: "Informazione",
  ingredient: "Ingrediente",
  other: "Altro",
};

const PHOTO_MODE_LABELS: Record<ArchivePhotoMode, string> = {
  none: "Nessuna foto",
  real: "Foto reale",
  enhanced: "Foto migliorata",
  illustrative: "Immagine illustrativa",
};

const PHOTO_MODE_HELP: Record<ArchivePhotoMode, string> = {
  none: "Non mostrare immagini finche non c'e' una foto pronta.",
  real: "Scatto reale del piatto servito dal locale.",
  enhanced: "Foto reale ritoccata o migliorata, da controllare.",
  illustrative: "Immagine indicativa: da usare solo se non crea aspettative sbagliate.",
};

const EMPTY_CREATE_FORM: ArchiveItemCreateForm = {
  name: "",
  category: "",
  kind: "dish",
  descriptionCustomer: "",
  priceLabel: "",
  photoMode: "none",
  allergensConfirmed: {},
};

function confirmedAllergenLabels(item: RestaurantMenuArchiveItem) {
  return Object.entries(item.allergensConfirmed)
    .filter(([, enabled]) => enabled)
    .map(([key]) => ALLERGEN_LABELS[key as RestaurantMenuAllergenCode])
    .filter(Boolean)
    .slice(0, 6);
}

function suggestedAllergenLabels(item: RestaurantMenuArchiveItem) {
  return Object.entries(item.allergensSuggested)
    .filter(([key, enabled]) => enabled && !item.allergensConfirmed[key as RestaurantMenuAllergenCode])
    .map(([key]) => ALLERGEN_LABELS[key as RestaurantMenuAllergenCode])
    .filter(Boolean)
    .slice(0, 6);
}

function priceLabel(item: RestaurantMenuArchiveItem) {
  if (item.priceLabel) return item.priceLabel;
  if (typeof item.priceAmount === "number") {
    return `${item.priceAmount.toLocaleString("it-IT", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} €`;
  }

  return "";
}

function normalizeForArchiveKey(value: unknown) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function duplicateKeyForItem(item: RestaurantMenuArchiveItem) {
  return [
    normalizeForArchiveKey(item.category),
    normalizeForArchiveKey(item.name),
    normalizeForArchiveKey(priceLabel(item)),
  ].join("|");
}

function cleanWineText(value: unknown, max = 260) {
  return String(value ?? "")
    .split(String.fromCharCode(0))
    .join("")
    .replace(/[€]+/g, "")
    .replace(/\bAbbinamento:\s*/giu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeWineArchiveText(item: RestaurantMenuArchiveItem) {
  const looksLikeWineCategory = /\b(vini|bollicine|bianchi|rossi|rosati|cantina)\b/i.test(
    item.category,
  );

  if (item.kind !== "wine" && !looksLikeWineCategory) {
    return {
      name: item.name,
      description: item.descriptionCustomer || item.descriptionInternal,
    };
  }

  const raw = cleanWineText(
    [item.name, item.descriptionCustomer, item.descriptionInternal]
      .filter(Boolean)
      .join(" "),
    520,
  );
  const explicitNameMarker = item.name.search(
    /\s[-–—]\s*(?:Cantina|Uvaggio\/zona|Dettagli|Abbinamento):|\b(?:Cantina|Uvaggio\/zona|Dettagli|Abbinamento):|\bAbbinamento\s+Cantina\b/iu,
  );
  const explicitName = cleanWineText(
    explicitNameMarker >= 0 ? item.name.slice(0, explicitNameMarker) : "",
    180,
  ).replace(/\b(?:docg?\s*(?:superiore|riserva)?|igt|dop)\b\s*$/iu, "");
  const pairingMatch = raw.match(
    /\b(?:abbinamento:|dall['’]?\s*aperitivo|per\s+i\s+palati|ottimo|ottima|perfetto|perfetta|indicato|indicata|ideale|si\s+abbina|si\s+sposa|da\s+abbinare|in\s+abbinamento|in\s+accompagnamento)\b[\s\S]*$/iu,
  );
  const beforePairing = cleanWineText(
    pairingMatch?.index != null ? raw.slice(0, pairingMatch.index) : item.name,
    260,
  );
  const producerMatch = beforePairing.match(
    /\b(Astoria|Villa Rinaldi|Sella\s*&\s*Mosca|Alois Lageder|Santadi|Argiolas|Cherchi|Mogoro|Pala|Mesa|Planeta|Antinori|Maculan|Jermann|Frescobaldi)\b/iu,
  );
  const name = cleanWineText(
    explicitName ||
      (producerMatch?.index != null ? beforePairing.slice(0, producerMatch.index) : beforePairing),
    180,
  )
    .replace(/\b(?:ottimo|ottima|perfetto|perfetta|indicato|indicata|ideale)\b.*$/iu, "")
    .replace(/\b(?:docg?\s*(?:superiore|riserva)?|igt|dop)\b\s*$/iu, "")
    .trim();
  const producer = cleanWineText(producerMatch?.[0] || "", 120);
  const pairing = cleanWineText((pairingMatch?.[0] || "").replace(/^abbinamento:\s*/iu, ""), 220);
  const fallbackDescription = cleanWineText(
    item.descriptionCustomer || item.descriptionInternal,
    260,
  )
    .split(" · ")
    .map((part) => cleanWineText(part, 120))
    .filter(
      (part) =>
        part &&
        part.toLowerCase() !== name.toLowerCase() &&
        part.toLowerCase() !== producer.toLowerCase(),
    )
    .join(" · ");

  return {
    name: name || item.name,
    description: [producer, pairing || fallbackDescription].filter(Boolean).join(" · "),
  };
}

export default function AdminMenuItemsPage() {
  const restaurantId = useRestaurantStore((s: any) => {
    return String(
      s?.restaurantId ||
        s?.restaurant_id ||
        s?.selectedRestaurantId ||
        s?.selectedRestaurant?.id ||
        "",
    ).trim();
  });
  const [items, setItems] = useState<RestaurantMenuArchiveItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<RestaurantMenuItemStatus | "">("");
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [editingItem, setEditingItem] = useState<RestaurantMenuArchiveItem | null>(null);
  const [editForm, setEditForm] = useState<ArchiveItemEditForm | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState<ArchiveItemCreateForm>(EMPTY_CREATE_FORM);
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState("");
  const [showDuplicateOnly, setShowDuplicateOnly] = useState(false);
  const [urlSearch, setUrlSearch] = useState("");
  const [handledUrlAction, setHandledUrlAction] = useState("");

  useEffect(() => {
    setUrlSearch(window.location.search);
  }, []);

  useEffect(() => {
    if (!restaurantId) return;

    let alive = true;
    const qp = new URLSearchParams();
    qp.set("restaurantId", restaurantId);
    qp.set("limit", "120");
    if (selectedCategory) qp.set("category", selectedCategory);
    if (query.trim()) qp.set("q", query.trim());
    if (status) qp.set("status", status);

    async function loadItems() {
      setLoading(true);
      setError("");

      try {
        const res = await fetch(`/api/admin/menu/items?${qp.toString()}`, {
          cache: "no-store",
          headers: {
            "x-restaurant-id": restaurantId,
          },
        });
        const payload = (await res.json().catch(() => null)) as ItemsResponse | null;

        if (!res.ok || payload?.ok === false) {
          throw new Error(payload?.error || "Archivio piatti non leggibile.");
        }

        if (!alive) return;
        setItems(Array.isArray(payload?.items) ? payload.items : []);
        if (!selectedCategory && !query.trim() && !status) {
          setCategories(Array.isArray(payload?.categories) ? payload.categories : []);
        }
      } catch (err) {
        if (!alive) return;
        setItems([]);
        setCategories([]);
        setError(err instanceof Error ? err.message : "Archivio piatti non leggibile.");
      } finally {
        if (alive) setLoading(false);
      }
    }

    void loadItems();

    return () => {
      alive = false;
    };
  }, [restaurantId, selectedCategory, query, status, reloadKey]);

  useEffect(() => {
    const searchParams = new URLSearchParams(urlSearch);
    const createRequested = searchParams.get("create") === "1";
    const editRequested = searchParams.get("edit") || "";
    const actionKey = searchParams.toString();

    if (!actionKey || handledUrlAction === actionKey) return;

    if (createRequested) {
      const kindParam = searchParams.get("kind") as RestaurantMenuItemKind | null;
      const kind = kindParam && RESTAURANT_MENU_ITEM_KINDS.includes(kindParam)
        ? kindParam
        : "dish";

      setCreateForm({
        ...EMPTY_CREATE_FORM,
        name: searchParams.get("name") || "",
        category: searchParams.get("category") || "",
        kind,
        priceLabel: searchParams.get("price") || "",
      });
      setCreateError("");
      setShowCreateForm(true);
      setNotice("Controlla la voce preparata da Nora. Se e' corretta, torna in chat e conferma: la crea Nora.");
      setHandledUrlAction(actionKey);
      return;
    }

    if (editRequested && items.length) {
      const item = items.find((candidate) => candidate.id === editRequested);
      if (item) {
        setEditingItem(item);
        setEditForm({
          name: item.name,
          category: item.category,
          descriptionCustomer: item.descriptionCustomer,
          priceLabel: priceLabel(item),
          status: item.status,
          availabilityStatus: item.availabilityStatus,
          photoMode: item.photoMode,
          allergensConfirmed: { ...item.allergensConfirmed },
        });
        setEditError("");
        setNotice("Scheda aperta da Nora: controlla i dati prima di confermare o salvare.");
        setHandledUrlAction(actionKey);
      }
    }
  }, [handledUrlAction, items, urlSearch]);

  const visibleCategories = useMemo(() => {
    const fromItems = Array.from(new Set(items.map((item) => item.category).filter(Boolean)));
    return Array.from(new Set([...categories, ...fromItems])).sort((a, b) =>
      a.localeCompare(b, "it"),
    );
  }, [categories, items]);
  const reviewCount = items.filter((item) => item.status === "to_review").length;
  const missingPriceCount = items.filter((item) => !priceLabel(item)).length;
  const missingConfirmedAllergensCount = items.filter(
    (item) => confirmedAllergenLabels(item).length === 0,
  ).length;
  const photoReadyCount = items.filter((item) => item.photoMode !== "none").length;
  const duplicateCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      const key = duplicateKeyForItem(item);
      if (!key.replace(/\|/g, "")) continue;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [items]);
  const duplicateItemsCount = items.filter((item) => {
    const key = duplicateKeyForItem(item);
    return (duplicateCounts.get(key) || 0) > 1;
  }).length;
  const hasFilters = Boolean(selectedCategory || query.trim() || status);
  const displayedItems = showDuplicateOnly
    ? items.filter((item) => (duplicateCounts.get(duplicateKeyForItem(item)) || 0) > 1)
    : items;

  function clearFilters() {
    setSelectedCategory("");
    setQuery("");
    setStatus("");
    setShowDuplicateOnly(false);
  }

  function openCreateForm() {
    setCreateForm(EMPTY_CREATE_FORM);
    setCreateError("");
    setShowCreateForm(true);
  }

  function closeCreateForm() {
    if (createBusy) return;
    setShowCreateForm(false);
    setCreateForm(EMPTY_CREATE_FORM);
    setCreateError("");
  }

  function toggleCreateAllergen(code: RestaurantMenuAllergenCode) {
    setCreateForm((current) => ({
      ...current,
      allergensConfirmed: {
        ...current.allergensConfirmed,
        [code]: !current.allergensConfirmed[code],
      },
    }));
  }

  function openEditItem(item: RestaurantMenuArchiveItem) {
    setEditingItem(item);
    setEditForm({
      name: item.name,
      category: item.category,
      descriptionCustomer: item.descriptionCustomer,
      priceLabel: priceLabel(item),
      status: item.status,
      availabilityStatus: item.availabilityStatus,
      photoMode: item.photoMode,
      allergensConfirmed: { ...item.allergensConfirmed },
    });
    setEditError("");
  }

  function closeEditItem() {
    if (editBusy) return;
    setEditingItem(null);
    setEditForm(null);
    setEditError("");
  }

  function toggleConfirmedAllergen(code: RestaurantMenuAllergenCode) {
    setEditForm((current) => {
      if (!current) return current;
      return {
        ...current,
        allergensConfirmed: {
          ...current.allergensConfirmed,
          [code]: !current.allergensConfirmed[code],
        },
      };
    });
  }

  async function saveArchiveItem() {
    if (!restaurantId || !editingItem || !editForm || editBusy) return;

    setEditBusy(true);
    setEditError("");
    setNotice("");
    setError("");

    try {
      const res = await fetch(`/api/admin/menu/items/${editingItem.id}`, {
        method: "PATCH",
        cache: "no-store",
        headers: {
          "content-type": "application/json",
          "x-restaurant-id": restaurantId,
        },
        body: JSON.stringify({
          name: editForm.name,
          category: editForm.category,
          descriptionCustomer: editForm.descriptionCustomer,
          priceLabel: editForm.priceLabel,
          status: editForm.status,
          availabilityStatus: editForm.availabilityStatus,
          photoMode: editForm.photoMode,
          allergensConfirmed: editForm.allergensConfirmed,
        }),
      });
      const payload = (await res.json().catch(() => null)) as ItemResponse | null;

      if (!res.ok || payload?.ok === false || !payload?.item) {
        throw new Error(payload?.error || "Voce non aggiornata.");
      }

      const updatedItem = payload.item;
      setItems((current) =>
        current.map((item) => (item.id === updatedItem.id ? updatedItem : item)),
      );
      setNotice(
        "Voce archivio aggiornata. La carta pubblica non cambia finche non la aggiorni dalla review.",
      );
      setEditingItem(null);
      setEditForm(null);
      setEditError("");
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Voce non aggiornata.");
    } finally {
      setEditBusy(false);
    }
  }

  async function createArchiveItem() {
    if (!restaurantId || createBusy) return;

    const name = createForm.name.trim();
    if (!name) {
      setCreateError("Inserisci il nome della voce.");
      return;
    }

    setCreateBusy(true);
    setCreateError("");
    setNotice("");
    setError("");

    try {
      const qp = new URLSearchParams();
      qp.set("restaurantId", restaurantId);
      qp.set("action", "create");

      const res = await fetch(`/api/admin/menu/items?${qp.toString()}`, {
        method: "POST",
        cache: "no-store",
        headers: {
          "content-type": "application/json",
          "x-restaurant-id": restaurantId,
        },
        body: JSON.stringify(createForm),
      });
      const payload = (await res.json().catch(() => null)) as ItemResponse | null;

      if (!res.ok || payload?.ok === false || !payload?.item) {
        throw new Error(payload?.error || "Voce archivio non creata.");
      }

      const createdItem = payload.item;
      setItems((current) => [createdItem, ...current]);
      if (createdItem.category) {
        setCategories((current) =>
          Array.from(new Set([createdItem.category, ...current])).sort((a, b) =>
            a.localeCompare(b, "it"),
          ),
        );
      }
      setNotice(
        payload.message ||
          "Voce creata in Archivio piatti. Per mostrarla nella carta, aggiungila dalla review come copia da controllare.",
      );
      setShowCreateForm(false);
      setCreateForm(EMPTY_CREATE_FORM);
      setCreateError("");
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Voce archivio non creata.");
    } finally {
      setCreateBusy(false);
    }
  }

  async function syncFromMenus() {
    if (!restaurantId || syncing) return;

    setSyncing(true);
    setNotice("");
    setError("");

    try {
      const qp = new URLSearchParams();
      qp.set("restaurantId", restaurantId);
      qp.set("action", "sync-from-menus");

      const res = await fetch(`/api/admin/menu/items?${qp.toString()}`, {
        method: "POST",
        cache: "no-store",
        headers: {
          "x-restaurant-id": restaurantId,
        },
      });
      const payload = (await res.json().catch(() => null)) as ItemsResponse | null;

      if (!res.ok || payload?.ok === false) {
        throw new Error(payload?.error || "Archivio piatti non aggiornato.");
      }

      setNotice(
        payload?.message ||
          `${payload?.createdItems || 0} voci aggiunte all'archivio piatti.`,
      );
      setSelectedCategory("");
      setQuery("");
      setStatus("");
      setReloadKey((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Archivio piatti non aggiornato.");
    } finally {
      setSyncing(false);
    }
  }

  async function rebuildFromMenus() {
    if (!restaurantId || rebuilding) return;
    const confirmed = window.confirm(
      "Ricostruire l'archivio dalle carte salvate? Le voci generate da carte verranno archiviate e ricreate. Le carte pubblicate non vengono modificate.",
    );
    if (!confirmed) return;

    setRebuilding(true);
    setNotice("");
    setError("");

    try {
      const qp = new URLSearchParams();
      qp.set("restaurantId", restaurantId);
      qp.set("action", "rebuild-from-menus");

      const res = await fetch(`/api/admin/menu/items?${qp.toString()}`, {
        method: "POST",
        cache: "no-store",
        headers: {
          "x-restaurant-id": restaurantId,
        },
      });
      const payload = (await res.json().catch(() => null)) as ItemsResponse | null;

      if (!res.ok || payload?.ok === false) {
        throw new Error(payload?.error || "Archivio piatti non ricostruito.");
      }

      setNotice(payload?.message || "Archivio ricostruito dalle carte salvate.");
      setSelectedCategory("");
      setQuery("");
      setStatus("");
      setReloadKey((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Archivio piatti non ricostruito.");
    } finally {
      setRebuilding(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#080906] px-4 py-5 text-stone-100 md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/admin/menu"
              className="inline-flex items-center gap-2 rounded-xl bg-[#1f1f1b] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#2b2a25]"
            >
              <ArrowLeft className="h-4 w-4" />
              Le mie carte
            </Link>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-stone-50 md:text-4xl">
              Archivio piatti
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-300">
              Voci salvate nell'archivio del locale, alimentate dalle carte e dalle schede create a mano. Controllarle qui non cambia automaticamente la carta pubblica.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openCreateForm}
              disabled={!restaurantId}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-300 px-4 py-2.5 text-sm font-bold text-emerald-950 hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              Nuova voce archivio
            </button>
            <button
              type="button"
              onClick={rebuildFromMenus}
              disabled={!restaurantId || syncing || rebuilding}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-300/12 px-4 py-2.5 text-sm font-semibold text-amber-50 ring-1 ring-amber-300/30 hover:bg-amber-300/18 disabled:cursor-not-allowed disabled:opacity-60"
              title="Archivia le voci generate dalle carte e le ricrea dalle carte salvate. Le carte non vengono modificate."
            >
              <RefreshCw className={`h-4 w-4 ${rebuilding ? "animate-spin" : ""}`} />
              {rebuilding ? "Ricostruisco..." : "Ricostruisci da carte"}
            </button>
            <button
              type="button"
              onClick={syncFromMenus}
              disabled={!restaurantId || syncing || rebuilding}
              className="inline-flex items-center gap-2 rounded-xl bg-[#242421] px-4 py-2.5 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b] disabled:cursor-not-allowed disabled:opacity-60"
              title="Aggiunge all'archivio le voci delle carte salvate che non risultano ancora sincronizzate."
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Aggiorno..." : "Aggiorna da carte"}
            </button>
            <Link
              href="/admin/menu/import-review?saved=1&addBlock=1"
              className="inline-flex rounded-xl bg-[#242421] px-4 py-2.5 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
            >
              Usa in carta
            </Link>
          </div>
        </div>

        <section className="rounded-3xl border border-stone-800 bg-[#11110f] p-4">
          <div className="mb-4 rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.06] p-4">
            <div className="text-sm font-bold text-emerald-50">Come usare l'archivio</div>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-emerald-300/15 bg-[#101a13] p-3">
                <div className="text-sm font-bold text-emerald-50">1. Aggiorna</div>
                <p className="mt-1 text-xs leading-5 text-emerald-50/72">
                  Porta nell'archivio le voci delle carte salvate. Ricostruisci solo quando vuoi rifare la lettura da zero.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-300/15 bg-[#101a13] p-3">
                <div className="text-sm font-bold text-emerald-50">2. Controlla</div>
                <p className="mt-1 text-xs leading-5 text-emerald-50/72">
                  Cerca voci, prezzi mancanti, allergeni da confermare e possibili doppioni senza cancellare nulla.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-300/15 bg-[#101a13] p-3">
                <div className="text-sm font-bold text-emerald-50">3. Crea e riusa</div>
                <p className="mt-1 text-xs leading-5 text-emerald-50/72">
                  Crea una scheda nuova qui, poi dalla review aggiungi una voce singola o un blocco intero come copia da controllare.
                </p>
              </div>
            </div>
          </div>

          <div className="mb-4 grid gap-3 md:grid-cols-4">
            <div className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.08] p-4">
              <div className="text-2xl font-semibold text-amber-50">{reviewCount}</div>
              <div className="mt-1 text-sm text-amber-100/80">Da controllare</div>
            </div>
            <div className="rounded-2xl border border-stone-700 bg-[#171714] p-4">
              <div className="text-2xl font-semibold text-stone-50">{missingPriceCount}</div>
              <div className="mt-1 text-sm text-stone-400">Senza prezzo</div>
            </div>
            <div className="rounded-2xl border border-stone-700 bg-[#171714] p-4">
              <div className="text-2xl font-semibold text-stone-50">
                {missingConfirmedAllergensCount}
              </div>
              <div className="mt-1 text-sm text-stone-400">Allergeni da confermare</div>
            </div>
            <div className="rounded-2xl border border-stone-700 bg-[#171714] p-4">
              <div className="text-2xl font-semibold text-stone-50">{photoReadyCount}</div>
              <div className="mt-1 text-sm text-stone-400">Con immagine indicata</div>
            </div>
            <div className="rounded-2xl border border-stone-700 bg-[#171714] p-4 md:col-span-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-2xl font-semibold text-stone-50">{duplicateItemsCount}</div>
                  <div className="mt-1 text-sm text-stone-400">Possibili doppioni nei risultati</div>
                </div>
                <p className="max-w-2xl text-sm leading-6 text-stone-400">
                  Li segnalo solo quando categoria, nome e prezzo coincidono. Nessuna voce viene unita o cancellata automaticamente.
                </p>
                <button
                  type="button"
                  onClick={() => setShowDuplicateOnly((value) => !value)}
                  disabled={!duplicateItemsCount}
                  className="rounded-xl bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {showDuplicateOnly ? "Mostra tutte" : "Controlla doppioni"}
                </button>
              </div>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px_auto]">
            <label className="flex min-w-0 items-center gap-2 rounded-2xl border border-stone-700 bg-[#1b1b18] px-3 py-2 text-sm text-stone-100">
              <Search className="h-4 w-4 shrink-0 text-stone-500" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cerca piatto, ingrediente o nota"
                className="min-w-0 flex-1 bg-transparent py-1 text-sm text-stone-50 placeholder:text-stone-500 outline-none"
              />
            </label>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as RestaurantMenuItemStatus | "")}
              className="rounded-2xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm font-semibold text-stone-100 outline-none"
            >
              <option value="">Tutti gli stati</option>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
                ))}
            </select>
            <button
              type="button"
              onClick={clearFilters}
              disabled={!hasFilters}
              className="rounded-2xl bg-[#242421] px-4 py-3 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Pulisci filtri
            </button>
          </div>

          {!restaurantId ? (
            <div className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] p-5 text-sm leading-6 text-amber-50">
              Seleziona il ristorante prima di aprire l'archivio piatti.
            </div>
          ) : null}

          {error ? (
            <div className="mt-4 rounded-2xl border border-rose-300/20 bg-rose-300/[0.08] p-5 text-sm leading-6 text-rose-50">
              {error}
            </div>
          ) : null}

          {notice ? (
            <div className="mt-4 rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.08] p-5 text-sm leading-6 text-emerald-50">
              {notice}
            </div>
          ) : null}

          <div className="mt-4 grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
            <aside className="rounded-2xl border border-stone-800 bg-[#171714] p-3">
              <button
                type="button"
                onClick={() => setSelectedCategory("")}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold ${
                  selectedCategory ? "text-stone-300 hover:bg-white/5" : "bg-emerald-300 text-emerald-950"
                }`}
              >
                Tutte
                <span>{items.length}</span>
              </button>
              <div className="mt-2 space-y-1">
                {visibleCategories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold ${
                      selectedCategory === category
                        ? "bg-emerald-300 text-emerald-950"
                        : "text-stone-300 hover:bg-white/5"
                    }`}
                  >
                    <span className="truncate">{category}</span>
                  </button>
                ))}
              </div>
            </aside>

            <section className="min-w-0">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm font-semibold text-stone-300">
                  {loading
                    ? "Carico..."
                    : `${displayedItems.length} ${displayedItems.length === 1 ? "voce" : "voci"}`}
                </div>
                <div className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                  {showDuplicateOnly ? "Possibili doppioni" : "Lettura archivio"}
                </div>
              </div>

              {displayedItems.length ? (
                <div className="grid gap-3">
                  {displayedItems.map((item) => {
                    const price = priceLabel(item);
                    const allergens = confirmedAllergenLabels(item);
                    const suggestedAllergens = suggestedAllergenLabels(item);
                    const display = normalizeWineArchiveText(item);
                    const duplicateCount = duplicateCounts.get(duplicateKeyForItem(item)) || 0;

                    return (
                      <article
                        key={item.id}
                        className="rounded-2xl border border-stone-800 bg-[#1b1b18] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-bold uppercase tracking-[0.12em] text-emerald-200/70">
                              {item.category || "Senza categoria"}
                            </div>
                            <h2 className="mt-1 text-lg font-semibold text-stone-50">
                              {display.name}
                            </h2>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded-full bg-stone-900 px-3 py-1 text-xs font-bold text-stone-100 ring-1 ring-stone-700">
                              {STATUS_LABELS[item.status]}
                            </span>
                            <span className="rounded-full bg-sky-200 px-3 py-1 text-xs font-bold text-sky-950">
                              {AVAILABILITY_LABELS[item.availabilityStatus]}
                            </span>
                            <span className="rounded-full bg-stone-900 px-3 py-1 text-xs font-bold text-stone-100 ring-1 ring-stone-700">
                              {PHOTO_MODE_LABELS[item.photoMode]}
                            </span>
                            {price ? (
                              <span className="rounded-full bg-emerald-300 px-3 py-1 text-xs font-black text-emerald-950">
                                {price}
                              </span>
                            ) : null}
                            {duplicateCount > 1 ? (
                              <span className="rounded-full bg-violet-200 px-3 py-1 text-xs font-bold text-violet-950">
                                Possibile doppione
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {display.description ? (
                          <p className="mt-2 text-sm leading-6 text-stone-300">
                            {display.description}
                          </p>
                        ) : (
                          <p className="mt-2 text-sm leading-6 text-stone-500">Nessuna descrizione</p>
                        )}

                        <div className="mt-3 flex flex-wrap gap-2">
                          {allergens.map((allergen) => (
                            <span
                              key={allergen}
                              className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-950"
                            >
                              {allergen}
                            </span>
                          ))}
                          {suggestedAllergens.map((allergen) => (
                            <span
                              key={`suggested-${allergen}`}
                              className="rounded-full bg-amber-300/[0.14] px-2.5 py-1 text-xs font-semibold text-amber-100 ring-1 ring-amber-200/20"
                            >
                              Suggerito: {allergen}
                            </span>
                          ))}
                          {!allergens.length ? (
                            <span className="rounded-full bg-stone-700 px-2.5 py-1 text-xs font-semibold text-stone-100">
                              Allergeni da controllare
                            </span>
                          ) : null}
                          {!price ? (
                            <span className="rounded-full bg-rose-300/[0.14] px-2.5 py-1 text-xs font-semibold text-rose-100 ring-1 ring-rose-200/20">
                              Prezzo da controllare
                            </span>
                          ) : null}
                          {typeof item.marginPercent === "number" ? (
                            <span className="rounded-full bg-violet-200 px-2.5 py-1 text-xs font-bold text-violet-950">
                              Margine {item.marginPercent.toLocaleString("it-IT", { maximumFractionDigits: 1 })}%
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-4 flex justify-end">
                          <button
                            type="button"
                            onClick={() => openEditItem(item)}
                            className="rounded-xl bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b]"
                          >
                            Modifica scheda
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-stone-700 bg-[#171714] p-5 text-sm leading-6 text-stone-400">
                  {loading
                    ? "Caricamento archivio..."
                    : showDuplicateOnly
                      ? "Nessun doppione nei risultati."
                      : "Nessuna voce in archivio."}
                </div>
              )}
            </section>
          </div>
        </section>
      </div>

      {showCreateForm ? (
        <div className="fixed inset-0 z-50 flex items-end bg-black/70 px-4 py-4 md:items-center md:justify-center">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-stone-700 bg-[#151512] p-5 shadow-2xl">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.12em] text-emerald-200/70">
                  Archivio piatti
                </div>
                <h2 className="mt-1 text-2xl font-semibold text-stone-50">Nuova voce archivio</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-300">
                  Crea una scheda riutilizzabile. Non entra nella carta pubblica finche non la aggiungi dalla review.
                </p>
              </div>
              <button
                type="button"
                onClick={closeCreateForm}
                disabled={createBusy}
                className="rounded-xl bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Chiudi
              </button>
            </div>

            {createError ? (
              <div className="mt-4 rounded-2xl border border-rose-300/20 bg-rose-300/[0.08] p-4 text-sm leading-6 text-rose-50">
                {createError}
              </div>
            ) : null}

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <label className="block text-sm font-semibold text-stone-200">
                Nome voce
                <input
                  value={createForm.name}
                  onChange={(event) => setCreateForm({ ...createForm, name: event.target.value })}
                  placeholder="Es. Margherita"
                  className="mt-2 w-full rounded-xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm text-stone-50 outline-none placeholder:text-stone-500 focus:border-emerald-300"
                />
              </label>
              <label className="block text-sm font-semibold text-stone-200">
                Categoria
                <input
                  value={createForm.category}
                  onChange={(event) =>
                    setCreateForm({ ...createForm, category: event.target.value })
                  }
                  placeholder="Es. Pizze"
                  className="mt-2 w-full rounded-xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm text-stone-50 outline-none placeholder:text-stone-500 focus:border-emerald-300"
                />
              </label>
              <label className="block text-sm font-semibold text-stone-200">
                Tipo voce
                <select
                  value={createForm.kind}
                  onChange={(event) =>
                    setCreateForm({
                      ...createForm,
                      kind: event.target.value as RestaurantMenuItemKind,
                    })
                  }
                  className="mt-2 w-full rounded-xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm text-stone-50 outline-none focus:border-emerald-300"
                >
                  {RESTAURANT_MENU_ITEM_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {KIND_LABELS[kind]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold text-stone-200">
                Prezzo
                <input
                  value={createForm.priceLabel}
                  onChange={(event) =>
                    setCreateForm({ ...createForm, priceLabel: event.target.value })
                  }
                  placeholder="es. 12,00 euro"
                  className="mt-2 w-full rounded-xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm text-stone-50 outline-none placeholder:text-stone-500 focus:border-emerald-300"
                />
              </label>
              <label className="block text-sm font-semibold text-stone-200 md:col-span-2">
                Foto della scheda
                <select
                  value={createForm.photoMode}
                  onChange={(event) =>
                    setCreateForm({
                      ...createForm,
                      photoMode: event.target.value as ArchivePhotoMode,
                    })
                  }
                  className="mt-2 w-full rounded-xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm text-stone-50 outline-none focus:border-emerald-300"
                >
                  {Object.entries(PHOTO_MODE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <span className="mt-2 block text-xs leading-5 text-stone-400">
                  {PHOTO_MODE_HELP[createForm.photoMode]}
                </span>
              </label>
              <label className="block text-sm font-semibold text-stone-200 md:col-span-2">
                Descrizione per il cliente
                <textarea
                  value={createForm.descriptionCustomer}
                  onChange={(event) =>
                    setCreateForm({ ...createForm, descriptionCustomer: event.target.value })
                  }
                  rows={4}
                  placeholder="Ingredienti o descrizione breve da controllare prima della pubblicazione."
                  className="mt-2 w-full rounded-xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm leading-6 text-stone-50 outline-none placeholder:text-stone-500 focus:border-emerald-300"
                />
              </label>
            </div>

            <div className="mt-5">
              <div className="text-sm font-semibold text-stone-200">Allergeni confermati</div>
              <div className="mt-3 flex flex-wrap gap-2">
                {RESTAURANT_MENU_ALLERGEN_CODES.map((code) => {
                  const selected = createForm.allergensConfirmed[code] === true;
                  return (
                    <button
                      key={`create:${code}`}
                      type="button"
                      onClick={() => toggleCreateAllergen(code)}
                      className={`rounded-full px-3 py-2 text-xs font-bold ring-1 ${
                        selected
                          ? "bg-amber-100 text-amber-950 ring-amber-100"
                          : "bg-[#242421] text-stone-200 ring-stone-700 hover:bg-[#302f2b]"
                      }`}
                    >
                      {ALLERGEN_LABELS[code]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={closeCreateForm}
                disabled={createBusy}
                className="rounded-xl bg-[#242421] px-4 py-2.5 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={createArchiveItem}
                disabled={createBusy || !createForm.name.trim()}
                className="rounded-xl bg-emerald-300 px-4 py-2.5 text-sm font-bold text-emerald-950 hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {createBusy ? "Creo..." : "Crea in archivio"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {editingItem && editForm ? (
        <div className="fixed inset-0 z-50 flex items-end bg-black/70 px-4 py-4 md:items-center md:justify-center">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-stone-700 bg-[#151512] p-5 shadow-2xl">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.12em] text-emerald-200/70">
                  Archivio piatti
                </div>
                <h2 className="mt-1 text-2xl font-semibold text-stone-50">Modifica voce archivio</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-300">
                  Aggiorna la scheda dell'archivio. Le carte gia salvate e il menu pubblico non cambiano automaticamente.
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditItem}
                disabled={editBusy}
                className="rounded-xl bg-[#242421] px-3 py-2 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Chiudi
              </button>
            </div>

            {editError ? (
              <div className="mt-4 rounded-2xl border border-rose-300/20 bg-rose-300/[0.08] p-4 text-sm leading-6 text-rose-50">
                {editError}
              </div>
            ) : null}

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <label className="block text-sm font-semibold text-stone-200">
                Nome voce
                <input
                  value={editForm.name}
                  onChange={(event) => setEditForm({ ...editForm, name: event.target.value })}
                  className="mt-2 w-full rounded-xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm text-stone-50 outline-none focus:border-emerald-300"
                />
              </label>
              <label className="block text-sm font-semibold text-stone-200">
                Categoria
                <input
                  value={editForm.category}
                  onChange={(event) => setEditForm({ ...editForm, category: event.target.value })}
                  className="mt-2 w-full rounded-xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm text-stone-50 outline-none focus:border-emerald-300"
                />
              </label>
              <label className="block text-sm font-semibold text-stone-200">
                Prezzo
                <input
                  value={editForm.priceLabel}
                  onChange={(event) => setEditForm({ ...editForm, priceLabel: event.target.value })}
                  placeholder="es. 12,00 euro"
                  className="mt-2 w-full rounded-xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm text-stone-50 outline-none placeholder:text-stone-500 focus:border-emerald-300"
                />
              </label>
              <label className="block text-sm font-semibold text-stone-200">
                Stato
                <select
                  value={editForm.status}
                  onChange={(event) =>
                    setEditForm({
                      ...editForm,
                      status: event.target.value as RestaurantMenuItemStatus,
                    })
                  }
                  className="mt-2 w-full rounded-xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm text-stone-50 outline-none focus:border-emerald-300"
                >
                  {Object.entries(STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold text-stone-200 md:col-span-2">
                Descrizione per il cliente
                <textarea
                  value={editForm.descriptionCustomer}
                  onChange={(event) =>
                    setEditForm({ ...editForm, descriptionCustomer: event.target.value })
                  }
                  rows={4}
                  className="mt-2 w-full rounded-xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm leading-6 text-stone-50 outline-none focus:border-emerald-300"
                />
              </label>
              <label className="block text-sm font-semibold text-stone-200 md:col-span-2">
                Disponibilita
                <select
                  value={editForm.availabilityStatus}
                  onChange={(event) =>
                    setEditForm({
                      ...editForm,
                      availabilityStatus: event.target.value as RestaurantMenuItemAvailabilityStatus,
                    })
                  }
                  className="mt-2 w-full rounded-xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm text-stone-50 outline-none focus:border-emerald-300"
                >
                  {Object.entries(AVAILABILITY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold text-stone-200 md:col-span-2">
                Foto della scheda
                <select
                  value={editForm.photoMode}
                  onChange={(event) =>
                    setEditForm({
                      ...editForm,
                      photoMode: event.target.value as ArchivePhotoMode,
                    })
                  }
                  className="mt-2 w-full rounded-xl border border-stone-700 bg-[#1b1b18] px-3 py-3 text-sm text-stone-50 outline-none focus:border-emerald-300"
                >
                  {Object.entries(PHOTO_MODE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <span className="mt-2 block text-xs leading-5 text-stone-400">
                  {PHOTO_MODE_HELP[editForm.photoMode]}
                </span>
              </label>
            </div>

            <div className="mt-5">
              <div className="text-sm font-semibold text-stone-200">Allergeni confermati</div>
              <div className="mt-3 flex flex-wrap gap-2">
                {RESTAURANT_MENU_ALLERGEN_CODES.map((code) => {
                  const selected = editForm.allergensConfirmed[code] === true;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => toggleConfirmedAllergen(code)}
                      className={`rounded-full px-3 py-2 text-xs font-bold ring-1 ${
                        selected
                          ? "bg-amber-100 text-amber-950 ring-amber-100"
                          : "bg-[#242421] text-stone-200 ring-stone-700 hover:bg-[#302f2b]"
                      }`}
                    >
                      {ALLERGEN_LABELS[code]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={closeEditItem}
                disabled={editBusy}
                className="rounded-xl bg-[#242421] px-4 py-2.5 text-sm font-semibold text-stone-100 ring-1 ring-stone-700 hover:bg-[#302f2b] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={saveArchiveItem}
                disabled={editBusy || !editForm.name.trim()}
                className="rounded-xl bg-emerald-300 px-4 py-2.5 text-sm font-bold text-emerald-950 hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {editBusy ? "Salvo..." : "Salva scheda"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
