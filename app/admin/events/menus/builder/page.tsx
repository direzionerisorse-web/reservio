"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import {
  ArrowLeft,
  FileText,
  PenSquare,
  Printer,
  Sparkles,
  UtensilsCrossed,
  Plus,
  Trash2,
  Save,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  UserPlus2,
} from "lucide-react";

type MenuTemplate = {
  id: string;
  name: string;
  notes: string;
  items: string[];
};

type EventInquiryRow = {
  id: string;
  restaurant_id: string;
};

type EventMenuRow = {
  id: string;
  inquiry_id: string;
  restaurant_id: string;
  name: string;
  notes: string | null;
  items: unknown;
  template_id: string | null;
  created_at: string;
  updated_at: string;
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

function normalizeMenuItems(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  const flat: string[] = [];
  for (const item of value) {
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (trimmed) flat.push(trimmed);
      continue;
    }

    if (
      item &&
      typeof item === "object" &&
      "items" in item &&
      Array.isArray((item as { items?: unknown }).items)
    ) {
      for (const nested of (item as { items?: unknown[] }).items || []) {
        if (typeof nested === "string") {
          const trimmed = nested.trim();
          if (trimmed) flat.push(trimmed);
        }
      }
    }
  }

  return flat;
}

function syncBuilderUrl(params: {
  templateId: string;
  mode: string;
  eventSheetId: string;
  clientName: string;
  eventDate: string;
  guests: string;
}) {
  if (typeof window === "undefined") return;

  const qp = new URLSearchParams();
  if (params.templateId) qp.set("template", params.templateId);
  if (params.mode) qp.set("mode", params.mode);
  if (params.eventSheetId) qp.set("eventSheetId", params.eventSheetId);
  if (params.clientName) qp.set("clientName", params.clientName);
  if (params.eventDate) qp.set("eventDate", params.eventDate);
  if (params.guests) qp.set("guests", params.guests);

  const next = `/admin/events/menus/builder?${qp.toString()}`;
  window.history.replaceState({}, "", next);
}

export default function EventMenuBuilderPage() {
  const sp = useSearchParams();

  const templateId = safeValue(sp.get("template"));
  const mode = safeValue(sp.get("mode")) || "custom";
  const initialEventSheetId = safeValue(sp.get("eventSheetId"));
  const initialClientName = safeValue(sp.get("clientName"));
  const initialEventDate = safeValue(sp.get("eventDate"));
  const initialGuests = safeValue(sp.get("guests"));

  const activeRestaurantId = useRestaurantStore((s: any) => {
    return (s?.restaurantId || s?.restaurant_id || s?.selectedRestaurantId || "")
      .toString()
      .trim();
  });

  const template = useMemo(
    () => MENU_TEMPLATES.find((x) => x.id === templateId) || null,
    [templateId],
  );

  const [linkedEventSheetId, setLinkedEventSheetId] = useState(initialEventSheetId);
  const [displayClientName, setDisplayClientName] = useState(initialClientName);
  const [displayEventDate, setDisplayEventDate] = useState(initialEventDate);
  const [displayGuests, setDisplayGuests] = useState(initialGuests);

  const initialTitle = useMemo(() => {
    if (displayClientName) return `Menu evento • ${displayClientName}`;
    if (template?.name) return `${template.name} • Personalizzato`;
    return "Nuovo menu evento";
  }, [displayClientName, template]);

  const [menuName, setMenuName] = useState(initialTitle);
  const [menuNotes, setMenuNotes] = useState(template?.notes || "");
  const [items, setItems] = useState<string[]>(template?.items || [""]);
  const [restaurantId, setRestaurantId] = useState("");
  const [existingMenuId, setExistingMenuId] = useState("");
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");

  const [quickFullName, setQuickFullName] = useState(initialClientName);
  const [quickPhone, setQuickPhone] = useState("");
  const [quickEmail, setQuickEmail] = useState("");
  const [quickEventDate, setQuickEventDate] = useState(initialEventDate);
  const [quickEventTime, setQuickEventTime] = useState("");
  const [quickGuests, setQuickGuests] = useState(initialGuests);
  const [quickMessage, setQuickMessage] = useState("");
  const [quickCreateBusy, setQuickCreateBusy] = useState(false);
  const [quickCreateError, setQuickCreateError] = useState("");
  const [quickCreateSuccess, setQuickCreateSuccess] = useState("");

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

  const canSave =
    !!linkedEventSheetId &&
    !!restaurantId &&
    !!menuName.trim() &&
    cleanItems.length > 0;

  const canCreateQuickSheet =
    !linkedEventSheetId &&
    !!restaurantId &&
    !!quickFullName.trim();

  const menuPrintHref = useMemo(() => {
    if (!existingMenuId) return "";
    return `/admin/events/menus/print/${encodeURIComponent(existingMenuId)}`;
  }, [existingMenuId]);

  useEffect(() => {
    if (!linkedEventSheetId && activeRestaurantId) {
      setRestaurantId(activeRestaurantId);
    }
  }, [linkedEventSheetId, activeRestaurantId]);

  useEffect(() => {
    let cancelled = false;

    async function loadLinkedMenu() {
      if (!linkedEventSheetId) {
        setExistingMenuId("");
        setLoadError("");
        return;
      }

      setLoadingExisting(true);
      setLoadError("");
      setSaveSuccess("");

      const inquiryRes = await supabase
        .from("event_inquiries")
        .select("id, restaurant_id")
        .eq("id", linkedEventSheetId)
        .maybeSingle<EventInquiryRow>();

      if (cancelled) return;

      if (inquiryRes.error || !inquiryRes.data?.restaurant_id) {
        setRestaurantId("");
        setExistingMenuId("");
        setLoadError(
          "Scheda evento non trovata o non accessibile. Salvataggio menu bloccato.",
        );
        setLoadingExisting(false);
        return;
      }

      setRestaurantId(inquiryRes.data.restaurant_id);

      const menuRes = await supabase
        .from("event_menus")
        .select(
          "id, inquiry_id, restaurant_id, name, notes, items, template_id, created_at, updated_at",
        )
        .eq("inquiry_id", linkedEventSheetId)
        .eq("restaurant_id", inquiryRes.data.restaurant_id)
        .order("updated_at", { ascending: false })
        .limit(1);

      if (cancelled) return;

      if (menuRes.error) {
        setExistingMenuId("");
        setLoadError("Menu esistente non leggibile. Puoi comunque riprovare.");
        setLoadingExisting(false);
        return;
      }

      const row = (menuRes.data?.[0] as EventMenuRow | undefined) || undefined;

      if (row) {
        setExistingMenuId(row.id);
        setMenuName(row.name || initialTitle);
        setMenuNotes(row.notes || "");
        setItems(
          normalizeMenuItems(row.items).length ? normalizeMenuItems(row.items) : [""],
        );
      } else {
        setExistingMenuId("");
      }

      setLoadingExisting(false);
    }

    void loadLinkedMenu();

    return () => {
      cancelled = true;
    };
  }, [linkedEventSheetId, initialTitle]);

  async function handleCreateQuickEventSheet() {
    if (linkedEventSheetId) {
      setQuickCreateError("");
      return;
    }

    if (!restaurantId) {
      setQuickCreateError(
        "Tenant non disponibile. Apri il builder dal ristorante corretto o ricarica la pagina.",
      );
      setQuickCreateSuccess("");
      return;
    }

    const fullName = quickFullName.trim();
    if (!fullName) {
      setQuickCreateError("Inserisci almeno il nome del cliente o referente.");
      setQuickCreateSuccess("");
      return;
    }

    const guestsNum = Number.parseInt(quickGuests.trim(), 10);
    const guestsTotal =
      Number.isFinite(guestsNum) && guestsNum > 0 ? guestsNum : null;

    setQuickCreateBusy(true);
    setQuickCreateError("");
    setQuickCreateSuccess("");

    const payload = {
      restaurant_id: restaurantId,
      full_name: fullName,
      phone: quickPhone.trim() || null,
      email: quickEmail.trim() || null,
      preferred_date: quickEventDate.trim() || null,
      preferred_time: quickEventTime.trim() || null,
      guests_total: guestsTotal,
      message: quickMessage.trim() || null,
      status: "new",
      source: "manual_builder",
    };

    const { data, error } = await supabase
      .from("event_inquiries")
      .insert(payload)
      .select("id, restaurant_id")
      .single<EventInquiryRow>();

    if (error || !data?.id || !data.restaurant_id) {
      setQuickCreateBusy(false);
      setQuickCreateError(
        error?.message || "Creazione scheda evento non riuscita.",
      );
      return;
    }

    setLinkedEventSheetId(data.id);
    setRestaurantId(data.restaurant_id);
    setDisplayClientName(fullName);
    setDisplayEventDate(quickEventDate.trim());
    setDisplayGuests(guestsTotal ? String(guestsTotal) : "");
    setQuickCreateBusy(false);
    setQuickCreateSuccess("Scheda evento creata e collegata correttamente.");

    if (!menuName.trim() || menuName === "Nuovo menu evento") {
      setMenuName(`Menu evento • ${fullName}`);
    }

    syncBuilderUrl({
      templateId,
      mode,
      eventSheetId: data.id,
      clientName: fullName,
      eventDate: quickEventDate.trim(),
      guests: guestsTotal ? String(guestsTotal) : "",
    });
  }

  async function handleSaveMenu() {
    if (!linkedEventSheetId) {
      setSaveError(
        "Scheda evento mancante. Crea o collega una scheda evento prima di salvare il menu.",
      );
      setSaveSuccess("");
      return;
    }

    if (!restaurantId) {
      setSaveError("Restaurant non risolto dalla scheda evento. Salvataggio bloccato.");
      setSaveSuccess("");
      return;
    }

    const cleanName = menuName.trim();
    if (!cleanName) {
      setSaveError("Inserisci un nome menu prima di salvare.");
      setSaveSuccess("");
      return;
    }

    if (!cleanItems.length) {
      setSaveError("Inserisci almeno una voce menu prima di salvare.");
      setSaveSuccess("");
      return;
    }

    setSaveBusy(true);
    setSaveError("");
    setSaveSuccess("");

    const payload = {
      restaurant_id: restaurantId,
      inquiry_id: linkedEventSheetId,
      name: cleanName,
      notes: menuNotes.trim() || null,
      items: cleanItems,
      template_id: templateId || null,
    };

    if (existingMenuId) {
      const { error } = await supabase
        .from("event_menus")
        .update(payload)
        .eq("id", existingMenuId)
        .eq("restaurant_id", restaurantId)
        .eq("inquiry_id", linkedEventSheetId);

      if (error) {
        setSaveBusy(false);
        setSaveError(error.message || "Salvataggio menu non riuscito.");
        return;
      }

      setSaveBusy(false);
      setSaveSuccess("Menu aggiornato correttamente.");
      return;
    }

    const { data, error } = await supabase
      .from("event_menus")
      .insert(payload)
      .select("id")
      .single<{ id: string }>();

    if (error || !data?.id) {
      setSaveBusy(false);
      setSaveError(error?.message || "Creazione menu non riuscita.");
      return;
    }

    setExistingMenuId(data.id);
    setSaveBusy(false);
    setSaveSuccess("Menu salvato correttamente.");
  }

  const saveLabel = existingMenuId ? "Aggiorna menu" : "Salva menu";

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

          {existingMenuId ? (
            <Link
              href={menuPrintHref}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100 transition hover:bg-emerald-500/15"
            >
              <Printer className="h-4 w-4" />
              Stampa menu
            </Link>
          ) : null}

          <button
            type="button"
            onClick={() => void handleSaveMenu()}
            disabled={!canSave || saveBusy || loadingExisting}
            className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-500/15 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saveBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saveLabel}
          </button>
        </div>
      </header>

      {(loadingExisting ||
        loadError ||
        saveError ||
        saveSuccess ||
        quickCreateError ||
        quickCreateSuccess) && (
        <section className="mb-6 grid gap-3 print:hidden">
          {loadingExisting ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin" />
              Caricamento menu collegato in corso…
            </div>
          ) : null}

          {loadError ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
              <AlertTriangle className="h-4 w-4" />
              {loadError}
            </div>
          ) : null}

          {quickCreateError ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
              <AlertTriangle className="h-4 w-4" />
              {quickCreateError}
            </div>
          ) : null}

          {saveError ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
              <AlertTriangle className="h-4 w-4" />
              {saveError}
            </div>
          ) : null}

          {quickCreateSuccess ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
              <CheckCircle2 className="h-4 w-4" />
              {quickCreateSuccess}
            </div>
          ) : null}

          {saveSuccess ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
              <CheckCircle2 className="h-4 w-4" />
              {saveSuccess}
            </div>
          ) : null}
        </section>
      )}

      {!linkedEventSheetId ? (
        <section className="mb-6 rounded-3xl border border-amber-500/20 bg-amber-500/10 p-5 print:hidden">
          <div className="mb-4 inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-amber-200">
            <UserPlus2 className="h-4 w-4" />
            Crea scheda evento rapida
          </div>

          <p className="mb-4 text-sm text-amber-100/90">
            Questo menu non è ancora collegato a una scheda evento. Per evitare menu
            orfani, crea prima una scheda evento rapida con i dati minimi del cliente.
          </p>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className="text-sm text-slate-200">Nome cliente / referente</span>
              <input
                value={quickFullName}
                onChange={(e) => setQuickFullName(e.target.value)}
                className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                placeholder="Es. Mario Rossi"
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm text-slate-200">Telefono</span>
              <input
                value={quickPhone}
                onChange={(e) => setQuickPhone(e.target.value)}
                className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                placeholder="Es. 3331234567"
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm text-slate-200">Email</span>
              <input
                value={quickEmail}
                onChange={(e) => setQuickEmail(e.target.value)}
                className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                placeholder="Es. cliente@email.it"
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm text-slate-200">Pax</span>
              <input
                value={quickGuests}
                onChange={(e) => setQuickGuests(e.target.value)}
                className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                placeholder="Es. 30"
                inputMode="numeric"
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm text-slate-200">Data evento</span>
              <input
                type="date"
                value={quickEventDate}
                onChange={(e) => setQuickEventDate(e.target.value)}
                className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none"
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm text-slate-200">Ora preferita</span>
              <input
                type="time"
                value={quickEventTime}
                onChange={(e) => setQuickEventTime(e.target.value)}
                className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none"
              />
            </label>
          </div>

          <label className="mt-4 flex flex-col gap-2">
            <span className="text-sm text-slate-200">Nota iniziale richiesta</span>
            <textarea
              value={quickMessage}
              onChange={(e) => setQuickMessage(e.target.value)}
              rows={4}
              className="rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
              placeholder="Es. Chiamata telefonica, richiesta per compleanno, preferenza tavolo, allergie, budget…"
            />
          </label>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleCreateQuickEventSheet()}
              disabled={!canCreateQuickSheet || quickCreateBusy}
              className="inline-flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/15 px-4 py-2 text-sm text-amber-100 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {quickCreateBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus2 className="h-4 w-4" />
              )}
              Crea scheda evento rapida
            </button>

            <div className="inline-flex items-center rounded-2xl border border-white/10 bg-black/10 px-4 py-2 text-sm text-slate-300">
              Tenant attivo: {restaurantId || "non disponibile"}
            </div>
          </div>
        </section>
      ) : null}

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
                {linkedEventSheetId || "Non collegata"}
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
              <div className="mt-1 text-slate-200">
                {displayClientName || quickFullName || "—"}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
              <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                Data evento
              </div>
              <div className="mt-1 text-slate-200">
                {displayEventDate || quickEventDate || "—"}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
              <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                Pax
              </div>
              <div className="mt-1 text-slate-200">
                {displayGuests || quickGuests || "—"}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/10 p-3">
              <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">
                Stato persistenza
              </div>
              <div className="mt-1 text-slate-200">
                {!linkedEventSheetId
                  ? "Prima crea la scheda evento rapida"
                  : existingMenuId
                    ? "Menu già salvato"
                    : "Pronto per primo salvataggio"}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {linkedEventSheetId ? (
              <Link
                href={`/admin/events/manage/${encodeURIComponent(linkedEventSheetId)}`}
                className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-500/15"
              >
                <FileText className="h-4 w-4" />
                Torna alla scheda evento
              </Link>
            ) : null}

            {existingMenuId ? (
              <Link
                href={menuPrintHref}
                className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-100 transition hover:bg-emerald-500/15"
              >
                <Printer className="h-4 w-4" />
                Stampa menu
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
            {(displayClientName || quickFullName) ? (
              <>Cliente: {displayClientName || quickFullName} • </>
            ) : null}
            {(displayEventDate || quickEventDate) ? (
              <>Data: {displayEventDate || quickEventDate} • </>
            ) : null}
            {(displayGuests || quickGuests) ? (
              <>Pax: {displayGuests || quickGuests}</>
            ) : null}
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
          Dopo questa creazione rapida possiamo completare la base export
          PDF/DOCX del menu cliente senza rompere il builder attuale.
        </p>
      </section>
    </div>
  );
}