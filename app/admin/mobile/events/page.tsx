"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Mail,
  MessageCircle,
  PartyPopper,
  Phone,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";

import { MobileQuickNav } from "../_components/MobileQuickNav";
import { NoraMobilePromptLink } from "../_components/NoraMobilePromptLink";
import { useActiveRestaurantDisplayName } from "../_components/useActiveRestaurantDisplayName";

type InquiryStatus = "new" | "contacted" | "confirmed" | "cancelled" | "closed";

type MobileEventInquiry = {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  pax: number;
  preferredDate: string;
  preferredTime: string;
  status: InquiryStatus;
  statusLabel: string;
  message: string;
  eventId: string;
  hasEvent: boolean;
  eventLabel: string;
  areaLabel: string;
  budget: string;
  menuName: string;
  menuAdultPrice: number;
  menuChildPrice: number;
  quoteTotal: number;
  createdAt: string;
  updatedAt: string;
  missing: string[];
  pastOpen: boolean;
  nextAction: string;
};

type EventsResponse = {
  ok: boolean;
  summary?: {
    total: number;
    new: number;
    contacted: number;
    confirmed: number;
    pastOpen: number;
    missingData: number;
  };
  items?: MobileEventInquiry[];
  error?: string;
};

type Filter = "all" | "new" | "contacted" | "confirmed" | "past";

const filters: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "Tutte" },
  { id: "new", label: "Da richiamare" },
  { id: "contacted", label: "In lavorazione" },
  { id: "confirmed", label: "Confermate" },
  { id: "past", label: "Passate" },
];

function formatDate(value: string) {
  if (!value) return "Data non indicata";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  }).format(date);
}

function getRomeDateIso(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value || "";
  const month = parts.find((part) => part.type === "month")?.value || "";
  const day = parts.find((part) => part.type === "day")?.value || "";

  return `${year}-${month}-${day}`;
}

function addDaysIso(dateIso: string, days: number) {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(dateIso)
    ? new Date(`${dateIso}T12:00:00`)
    : new Date();
  base.setDate(base.getDate() + days);
  return getRomeDateIso(base);
}

function isDateIso(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function formatEuro(value: number) {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

function phoneHref(phone: string) {
  const digits = String(phone || "").replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : "";
}

function whatsappHref(phone: string, text: string) {
  const digits = String(phone || "").replace(/[^\d]/g, "");
  if (!digits) return "";
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function mailHref(email: string, item: MobileEventInquiry) {
  if (!email) return "";
  const subject = encodeURIComponent("Richiesta preventivo evento");
  const body = encodeURIComponent(buildContactMessage(item));
  return `mailto:${email}?subject=${subject}&body=${body}`;
}

function statusClasses(status: InquiryStatus, pastOpen: boolean) {
  if (pastOpen) return "border-rose-200 bg-rose-50 text-rose-800";
  if (status === "new") return "border-amber-200 bg-amber-50 text-amber-900";
  if (status === "contacted") return "border-sky-200 bg-sky-50 text-sky-800";
  if (status === "confirmed") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  return "border-slate-200 bg-slate-100 text-slate-600";
}

function buildContactMessage(item: MobileEventInquiry) {
  const pieces = [
    `Ciao ${item.fullName}, ti contatto per la richiesta evento`,
    item.preferredDate ? `del ${formatDate(item.preferredDate)}` : "",
    item.preferredTime ? `alle ${item.preferredTime}` : "",
    item.pax ? `per ${item.pax} persone` : "",
  ].filter(Boolean);

  return `${pieces.join(" ")}.`;
}

function buildNoraPrompt(item: MobileEventInquiry) {
  return [
    `Controlliamo la richiesta evento di ${item.fullName}.`,
    item.eventLabel ? `Tipo: ${item.eventLabel}.` : "",
    item.preferredDate ? `Data: ${item.preferredDate}.` : "Data mancante.",
    item.preferredTime ? `Ora: ${item.preferredTime}.` : "Ora mancante.",
    item.pax ? `Persone: ${item.pax}.` : "Persone mancanti.",
    item.menuName ? `Menu: ${item.menuName}.` : "Menu non collegato.",
    item.quoteTotal ? `Totale indicativo: ${formatEuro(item.quoteTotal)}.` : "",
    item.missing.length ? `Manca: ${item.missing.join(", ")}.` : "",
    "Dimmi la prossima mossa prudente senza creare o inviare nulla.",
  ]
    .filter(Boolean)
    .join(" ");
}

function buildEventDayPlanPrompt(input: {
  dateIso: string;
  items: MobileEventInquiry[];
}) {
  const rows = input.items.map((item) =>
    [
      item.preferredTime || "orario mancante",
      item.fullName,
      `${item.pax || 0} persone`,
      item.areaLabel || "area non indicata",
      item.menuName || "menu non indicato",
      item.message ? "note presenti" : "",
    ]
      .filter(Boolean)
      .join(" - "),
  );

  return [
    `Devo organizzare gli eventi/feste del ${input.dateIso}.`,
    `Richieste evento: ${input.items.length}. Persone totali: ${input.items.reduce(
      (sum, item) => sum + (item.pax || 0),
      0,
    )}.`,
    rows.length ? `Dettaglio:\n${rows.join("\n")}` : "Nessun evento salvato.",
    "Raggruppa per orario e area, dimmi dove ci sono sovrapposizioni e cosa controllare. Non creare, non salvare e non inviare nulla.",
  ].join("\n");
}

function isSafeFocusParam(value: string) {
  return /^[a-zA-Z0-9_-]{1,120}$/.test(value);
}

export default function MobileEventsPage() {
  const restaurantDisplayName = useActiveRestaurantDisplayName();
  const [focusInquiryId, setFocusInquiryId] = useState("");
  const [items, setItems] = useState<MobileEventInquiry[]>([]);
  const [summary, setSummary] = useState<EventsResponse["summary"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDateIso, setSelectedDateIso] = useState(() => getRomeDateIso());
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<MobileEventInquiry | null>(null);
  const [appliedFocusInquiryId, setAppliedFocusInquiryId] = useState("");

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      params.set("date", selectedDateIso);
      if (filter !== "all") params.set("status", filter);
      if (search.trim()) params.set("search", search.trim());

      const response = await fetch(`/api/admin/mobile/events?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as EventsResponse;

      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Richieste eventi non disponibili.");
      }

      setItems(Array.isArray(data.items) ? data.items : []);
      setSummary(data.summary || null);
    } catch (err) {
      setItems([]);
      setSummary(null);
      setError(
        err instanceof Error
          ? err.message
          : "Richieste eventi non disponibili.",
      );
    } finally {
      setLoading(false);
    }
  }, [filter, search, selectedDateIso]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inquiry = params.get("inquiry") || "";
    if (isSafeFocusParam(inquiry)) setFocusInquiryId(inquiry);
    const date = params.get("date") || "";
    if (isDateIso(date)) setSelectedDateIso(date);
  }, []);

  useEffect(() => {
    if (!focusInquiryId || appliedFocusInquiryId === focusInquiryId || loading) {
      return;
    }

    const focusedInquiry = items.find((item) => item.id === focusInquiryId);

    if (!focusedInquiry) return;

    setSelected(focusedInquiry);
    setAppliedFocusInquiryId(focusInquiryId);
  }, [appliedFocusInquiryId, focusInquiryId, items, loading]);

  const quickStats = summary || {
    total: items.length,
    new: items.filter((item) => item.status === "new").length,
    contacted: items.filter((item) => item.status === "contacted").length,
    confirmed: items.filter((item) => item.status === "confirmed").length,
    pastOpen: items.filter((item) => item.pastOpen).length,
    missingData: items.filter((item) => item.missing.length > 0).length,
  };

  const visibleItems = useMemo(() => items, [items]);
  const areaGroups = useMemo(() => {
    const groups = new Map<string, { area: string; count: number; pax: number; times: string[] }>();

    for (const item of visibleItems) {
      const area = item.areaLabel || "Area non indicata";
      const current = groups.get(area) || {
        area,
        count: 0,
        pax: 0,
        times: [],
      };
      current.count += 1;
      current.pax += item.pax || 0;
      if (item.preferredTime) current.times.push(item.preferredTime);
      groups.set(area, current);
    }

    return Array.from(groups.values()).sort((a, b) => b.pax - a.pax);
  }, [visibleItems]);
  const todayIso = getRomeDateIso();
  const tomorrowIso = addDaysIso(todayIso, 1);

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col bg-[#F6F8F7] text-[#172026]">
      <header className="sticky top-0 z-20 border-b border-[#DDE5E1] bg-[#071012] px-4 pb-4 pt-4 text-white shadow-lg shadow-black/15">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/admin/mobile"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] active:bg-white/[0.14]"
            aria-label="Torna al mobile hub"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold uppercase tracking-[0.18em] text-[#8DE7D7]">
              {restaurantDisplayName}
            </p>
            <h1 className="mt-1 truncate text-2xl font-bold">Eventi</h1>
          </div>

          <button
            type="button"
            onClick={() => void loadEvents()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] active:bg-white/[0.14]"
            aria-label="Aggiorna richieste eventi"
          >
            <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/[0.08] px-3 py-2 text-sm text-white/78">
          <PartyPopper className="h-4 w-4 text-[#8DE7D7]" />
          <span>{formatDate(selectedDateIso)} · richieste e feste</span>
        </div>
      </header>

      <MobileQuickNav />

      <section className="shrink-0 overflow-x-auto border-b border-[#E7ECE9] bg-white px-4 py-3">
        <div className="flex min-w-max gap-2">
          <div className="rounded-2xl bg-[#0B3B3F] px-4 py-3 text-white">
            <div className="text-xl font-bold">{quickStats.total}</div>
            <div className="text-xs font-semibold text-white/74">Richieste</div>
          </div>
          <div className="rounded-2xl bg-[#FFF3D7] px-4 py-3 text-[#8A5300]">
            <div className="text-xl font-bold">{quickStats.new}</div>
            <div className="text-xs font-semibold">Da richiamare</div>
          </div>
          <div className="rounded-2xl bg-[#EEF4FF] px-4 py-3 text-[#244E86]">
            <div className="text-xl font-bold">{quickStats.contacted}</div>
            <div className="text-xs font-semibold">In lavorazione</div>
          </div>
          <div className="rounded-2xl bg-[#E9F7F2] px-4 py-3 text-[#155E63]">
            <div className="text-xl font-bold">{quickStats.confirmed}</div>
            <div className="text-xs font-semibold">Confermate</div>
          </div>
          <div className="rounded-2xl bg-[#FFE8E8] px-4 py-3 text-[#9B1C1C]">
            <div className="text-xl font-bold">{quickStats.pastOpen}</div>
            <div className="text-xs font-semibold">Passate</div>
          </div>
        </div>
      </section>

      <section className="space-y-3 bg-[#F6F8F7] px-4 py-4">
        <div className="grid grid-cols-[1fr_1fr_minmax(9rem,1.2fr)] gap-2">
          {[
            ["Oggi", todayIso],
            ["Domani", tomorrowIso],
          ].map(([label, value]) => (
            <button
              key={value}
              type="button"
              onClick={() => setSelectedDateIso(value)}
              className={`min-h-11 rounded-2xl border px-3 text-sm font-black ${
                selectedDateIso === value
                  ? "border-[#155E63] bg-[#155E63] text-white"
                  : "border-[#DDE5E1] bg-white text-[#52615B]"
              }`}
            >
              {label}
            </button>
          ))}
          <input
            type="date"
            value={selectedDateIso}
            onChange={(event) => setSelectedDateIso(event.target.value)}
            className="min-h-11 min-w-0 rounded-2xl border border-[#DDE5E1] bg-white px-3 text-sm font-bold text-[#172026]"
            aria-label="Scegli data eventi"
          />
        </div>

        {areaGroups.length ? (
          <div className="rounded-3xl border border-[#DDE5E1] bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                Aree e orari
              </h2>
              <NoraMobilePromptLink
                prompt={buildEventDayPlanPrompt({
                  dateIso: selectedDateIso,
                  items: visibleItems,
                })}
                source="mobile-events-day-plan"
                className="inline-flex min-h-9 items-center justify-center gap-2 rounded-2xl bg-[#155E63] px-3 text-xs font-black text-white"
              >
                <MessageCircle className="h-4 w-4" />
                Organizza
              </NoraMobilePromptLink>
            </div>

            <div className="space-y-2">
              {areaGroups.map((group) => (
                <div
                  key={group.area}
                  className="rounded-2xl bg-[#F6F8F7] px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-sm font-black text-[#172026]">
                      {group.area}
                    </span>
                    <span className="shrink-0 text-sm font-black text-[#155E63]">
                      {group.pax} persone
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-semibold text-[#66736E]">
                    {group.count} feste · {group.times.slice(0, 6).join(", ") || "orari mancanti"}
                  </p>
                </div>
              ))}
            </div>

            <Link
              href={`/admin/mobile/today?date=${encodeURIComponent(selectedDateIso)}`}
              className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-3 text-sm font-black text-[#155E63]"
            >
              <CalendarDays className="h-4 w-4" />
              Vedi prenotazioni dello stesso giorno
            </Link>
          </div>
        ) : null}

        <label className="flex min-h-12 items-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-3 shadow-sm">
          <Search className="h-5 w-5 text-[#7A8882]" />
          <span className="sr-only">Cerca richieste evento</span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cerca nome, telefono, richiesta..."
            className="min-w-0 flex-1 bg-transparent text-base font-medium text-[#172026] outline-none placeholder:text-[#8B9893]"
          />
        </label>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-bold ${
                filter === item.id
                  ? "border-[#155E63] bg-[#155E63] text-white"
                  : "border-[#DDE5E1] bg-white text-[#52615B]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {error ? (
        <div className="mx-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm font-semibold text-rose-900">
          {error}
        </div>
      ) : null}

      <section className="flex-1 space-y-3 overflow-y-auto px-4 pb-28">
        {loading ? (
          <div className="rounded-3xl border border-[#DDE5E1] bg-white px-4 py-8 text-center text-sm font-semibold text-[#66736E]">
            Carico le richieste evento...
          </div>
        ) : visibleItems.length ? (
          visibleItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item)}
              className="w-full rounded-3xl border border-[#DDE5E1] bg-white p-4 text-left shadow-sm active:bg-[#F8FAF9]"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#F2EEFF] text-[#5A3BAA]">
                  <PartyPopper className="h-6 w-6" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-black text-[#172026]">
                        {item.fullName}
                      </h2>
                      <p className="mt-0.5 truncate text-sm font-medium text-[#66736E]">
                        {item.eventLabel} · {item.pax || "N/D"} persone
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold ${statusClasses(item.status, item.pastOpen)}`}>
                      {item.pastOpen ? "Da chiudere" : item.statusLabel}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                    <span className="rounded-full bg-[#EEF4FF] px-2.5 py-1 text-[#244E86]">
                      {formatDate(item.preferredDate)}
                    </span>
                    <span className="rounded-full bg-[#F0F2F5] px-2.5 py-1 text-[#52615B]">
                      {item.preferredTime || "Ora non indicata"}
                    </span>
                    {item.areaLabel ? (
                      <span className="rounded-full bg-[#F0F2F5] px-2.5 py-1 text-[#52615B]">
                        {item.areaLabel}
                      </span>
                    ) : null}
                    {item.menuName ? (
                      <span className="rounded-full bg-[#FFF7E8] px-2.5 py-1 text-[#7A4E00]">
                        {item.menuName}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="min-w-0 truncate text-sm font-semibold text-[#7A4E00]">
                      {item.nextAction}
                      {item.missing.length ? ` · manca ${item.missing[0]}` : ""}
                    </p>
                    <ChevronRight className="h-5 w-5 shrink-0 text-[#A7B2AE]" />
                  </div>
                </div>
              </div>
            </button>
          ))
        ) : (
          <div className="rounded-3xl border border-[#DDE5E1] bg-white px-4 py-8 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-[#155E63]" />
            <p className="mt-3 text-sm font-bold text-[#172026]">
              Nessuna richiesta da mostrare.
            </p>
            <p className="mt-1 text-sm text-[#66736E]">
              Cambia filtro o aggiorna la lista.
            </p>
          </div>
        )}
      </section>

      {selected ? (
        <div className="fixed inset-0 z-40 flex items-end bg-black/45">
          <section className="max-h-[88dvh] w-full overflow-y-auto rounded-t-[2rem] bg-white shadow-2xl">
            <div className="sticky top-0 z-10 border-b border-[#EEF0F2] bg-white px-4 pb-3 pt-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-[#155E63]">
                    Richiesta evento
                  </p>
                  <h2 className="mt-1 truncate text-2xl font-black text-[#172026]">
                    {selected.fullName}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F0F2F5] text-[#52615B]"
                  aria-label="Chiudi dettaglio"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-4 px-4 pb-28 pt-4">
              <div className="rounded-3xl bg-[#EEFDF8] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#155E63] text-white">
                    <MessageCircle className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-[#155E63]">
                      Nora suggerisce
                    </h3>
                    <p className="mt-1 text-base font-semibold leading-6 text-[#172026]">
                      {selected.nextAction}. Controlla i dati prima di preparare
                      un preventivo o contattare il cliente.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#DDE5E1] p-3">
                  <CalendarDays className="h-5 w-5 text-[#155E63]" />
                  <p className="mt-2 text-xs font-semibold text-[#66736E]">
                    Data
                  </p>
                  <p className="text-lg font-black">
                    {formatDate(selected.preferredDate)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DDE5E1] p-3">
                  <Users className="h-5 w-5 text-[#155E63]" />
                  <p className="mt-2 text-xs font-semibold text-[#66736E]">
                    Persone
                  </p>
                  <p className="text-lg font-black">{selected.pax || "N/D"}</p>
                </div>
              </div>

              <div className="rounded-3xl border border-[#DDE5E1] p-4">
                <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                  Dati richiesta
                </h3>
                <div className="mt-3 divide-y divide-[#EEF0F2]">
                  {[
                    ["Stato", selected.statusLabel],
                    ["Tipo", selected.eventLabel],
                    ["Ora", selected.preferredTime || "Non indicata"],
                    ["Area", selected.areaLabel || "Non indicata"],
                    ["Menu", selected.menuName || "Non collegato"],
                    [
                      "Prezzi",
                      selected.menuAdultPrice || selected.menuChildPrice
                        ? `${formatEuro(selected.menuAdultPrice)} adulti · ${formatEuro(
                            selected.menuChildPrice,
                          )} bimbi`
                        : "Non indicati",
                    ],
                    [
                      "Totale indicativo",
                      selected.quoteTotal ? formatEuro(selected.quoteTotal) : "Non indicato",
                    ],
                    ["Budget", selected.budget || "Non indicato"],
                    ["Telefono", selected.phone || "Non indicato"],
                    ["Email", selected.email || "Non indicata"],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex items-start justify-between gap-4 py-2"
                    >
                      <span className="text-sm font-semibold text-[#66736E]">
                        {label}
                      </span>
                      <span className="max-w-[58%] text-right text-sm font-black text-[#172026]">
                        {value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {selected.missing.length ? (
                <div className="rounded-3xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
                  Manca: {selected.missing.join(", ")}
                </div>
              ) : null}

              {selected.message ? (
                <div className="rounded-3xl border border-[#DDE5E1] p-4">
                  <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                    Messaggio
                  </h3>
                  <p className="mt-3 text-base font-semibold leading-6 text-[#172026]">
                    {selected.message}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="fixed inset-x-0 bottom-0 z-50 border-t border-[#DDE5E1] bg-white/96 px-4 py-3 backdrop-blur">
              <div className="mx-auto flex max-w-3xl gap-2 overflow-x-auto">
                {phoneHref(selected.phone) ? (
                  <a
                    href={phoneHref(selected.phone)}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 text-sm font-bold text-[#172026]"
                  >
                    <Phone className="h-4 w-4" />
                    Chiama
                  </a>
                ) : null}
                {whatsappHref(selected.phone, buildContactMessage(selected)) ? (
                  <a
                    href={whatsappHref(selected.phone, buildContactMessage(selected))}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 text-sm font-bold text-[#172026]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp
                  </a>
                ) : null}
                {mailHref(selected.email, selected) ? (
                  <a
                    href={mailHref(selected.email, selected)}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 text-sm font-bold text-[#172026]"
                  >
                    <Mail className="h-4 w-4" />
                    Email
                  </a>
                ) : null}
                <NoraMobilePromptLink
                  prompt={buildNoraPrompt(selected)}
                  source="mobile-events"
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#155E63] px-4 py-3 text-sm font-bold text-white active:bg-[#104E52]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Nora
                </NoraMobilePromptLink>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
