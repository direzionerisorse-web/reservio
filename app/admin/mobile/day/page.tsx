"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Clock3,
  MapPin,
  MessageCircle,
  PartyPopper,
  RefreshCw,
  Search,
  Users,
  Utensils,
  X,
} from "lucide-react";

import { MobileQuickNav } from "../_components/MobileQuickNav";
import { NoraMobilePromptLink } from "../_components/NoraMobilePromptLink";
import { useActiveRestaurantDisplayName } from "../_components/useActiveRestaurantDisplayName";

type DayItem = {
  id: string;
  type: "reservation" | "event";
  title: string;
  subtitle: string;
  time: string;
  area: string;
  pax: number;
  status: string;
  statusLabel: string;
  tableLabel: string;
  menuName: string;
  issue: string;
  note: string;
  href: string;
};

type DayGroup = {
  area?: string;
  time?: string;
  reservations: number;
  events: number;
  pax: number;
  times?: string[];
  areas?: string[];
};

type DayResponse = {
  ok: boolean;
  dateIso?: string;
  summary?: {
    totalItems: number;
    reservations: number;
    reservationGuests: number;
    events: number;
    eventGuests: number;
    totalGuests: number;
    missingTables: number;
    eventMissingData: number;
  };
  areaGroups?: DayGroup[];
  timeGroups?: DayGroup[];
  items?: DayItem[];
  error?: string;
};

type ViewMode = "timeline" | "areas";
type FilterMode = "all" | "reservations" | "events" | "issues";

function getRomeDateIso(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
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

function formatDate(value: string) {
  if (!value) return "Giornata";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(date);
}

function normalizeSearch(value: string) {
  return value.trim().toLowerCase();
}

function buildDayPrompt(input: {
  dateIso: string;
  items: DayItem[];
  areaGroups: DayGroup[];
  timeGroups: DayGroup[];
}) {
  const rows = input.items.map((item) =>
    [
      item.time || "orario mancante",
      item.type === "event" ? "EVENTO" : "PRENOTAZIONE",
      item.title,
      `${item.pax} persone`,
      item.area,
      item.tableLabel,
      item.menuName ? `menu ${item.menuName}` : "",
      item.issue,
    ]
      .filter(Boolean)
      .join(" - "),
  );
  const areas = input.areaGroups.map((group) =>
    `${group.area || "Area non indicata"}: ${group.pax} persone, ${group.reservations} prenotazioni, ${group.events} feste`,
  );
  const times = input.timeGroups.map((group) =>
    `${group.time || "Orario mancante"}: ${group.pax} persone in ${group.areas?.join(", ") || "aree non indicate"}`,
  );

  return [
    `Organizziamo la giornata del ${input.dateIso}.`,
    `Totale righe: ${input.items.length}.`,
    areas.length ? `Aree:\n${areas.join("\n")}` : "",
    times.length ? `Orari:\n${times.join("\n")}` : "",
    rows.length ? `Dettaglio agenda:\n${rows.join("\n")}` : "Nessuna riga salvata.",
    "Dimmi cosa guardare prima, dove ci sono sovrapposizioni tra feste e prenotazioni, e come preparare sala e accoglienza. Non creare, non salvare e non inviare nulla.",
  ]
    .filter(Boolean)
    .join("\n");
}

function itemTypeClasses(type: DayItem["type"]) {
  if (type === "event") return "bg-[#F2EEFF] text-[#5A3BAA]";
  return "bg-[#E9F7F2] text-[#155E63]";
}

function itemTypeIcon(type: DayItem["type"]) {
  return type === "event" ? <PartyPopper className="h-5 w-5" /> : <Utensils className="h-5 w-5" />;
}

function issueClasses(item: DayItem) {
  if (item.issue.startsWith("Manca") || item.issue === "Da richiamare") {
    return "bg-[#FFF3D7] text-[#7A4E00]";
  }
  if (item.status === "confirmed" || item.statusLabel === "Arrivata") {
    return "bg-[#E9F7F2] text-[#155E63]";
  }
  return "bg-[#F0F2F5] text-[#52615B]";
}

export default function MobileDayPage() {
  const restaurantDisplayName = useActiveRestaurantDisplayName();
  const [date, setDate] = useState(() => getRomeDateIso());
  const [data, setData] = useState<DayResponse>({ ok: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("timeline");
  const [selected, setSelected] = useState<DayItem | null>(null);

  const loadDay = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ date });
      const response = await fetch(`/api/admin/mobile/day?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as DayResponse;

      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "Giornata mobile non disponibile.");
      }

      setData(payload);
    } catch (err) {
      setData({ ok: false });
      setError(err instanceof Error ? err.message : "Giornata mobile non disponibile.");
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedDate = params.get("date") || "";
    if (isDateIso(requestedDate)) setDate(requestedDate);
  }, []);

  useEffect(() => {
    void loadDay();
  }, [loadDay]);

  const todayIso = getRomeDateIso();
  const tomorrowIso = addDaysIso(todayIso, 1);
  const items = useMemo(() => data.items ?? [], [data.items]);
  const areaGroups = useMemo(() => data.areaGroups ?? [], [data.areaGroups]);
  const timeGroups = useMemo(() => data.timeGroups ?? [], [data.timeGroups]);
  const summary = data.summary || {
    totalItems: items.length,
    reservations: items.filter((item) => item.type === "reservation").length,
    reservationGuests: items
      .filter((item) => item.type === "reservation")
      .reduce((sum, item) => sum + item.pax, 0),
    events: items.filter((item) => item.type === "event").length,
    eventGuests: items
      .filter((item) => item.type === "event")
      .reduce((sum, item) => sum + item.pax, 0),
    totalGuests: items.reduce((sum, item) => sum + item.pax, 0),
    missingTables: items.filter((item) => item.issue === "Manca tavolo").length,
    eventMissingData: items.filter(
      (item) => item.type === "event" && item.issue.startsWith("Manca"),
    ).length,
  };

  const visibleItems = useMemo(() => {
    const query = normalizeSearch(search);

    return items.filter((item) => {
      if (filter === "reservations" && item.type !== "reservation") return false;
      if (filter === "events" && item.type !== "event") return false;
      if (
        filter === "issues" &&
        !item.issue.startsWith("Manca") &&
        item.issue !== "Da richiamare"
      ) {
        return false;
      }
      if (!query) return true;

      return [
        item.title,
        item.subtitle,
        item.time,
        item.area,
        item.tableLabel,
        item.menuName,
        item.issue,
        item.note,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [filter, items, search]);

  const prompt = buildDayPrompt({
    dateIso: data.dateIso || date,
    items: visibleItems,
    areaGroups,
    timeGroups,
  });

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
            <h1 className="mt-1 truncate text-2xl font-bold">Giornata</h1>
          </div>

          <button
            type="button"
            onClick={() => void loadDay()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] active:bg-white/[0.14]"
            aria-label="Aggiorna giornata"
          >
            <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/[0.08] px-3 py-2 text-sm text-white/78">
          <CalendarDays className="h-4 w-4 text-[#8DE7D7]" />
          <span className="capitalize">{formatDate(data.dateIso || date)}</span>
        </div>
      </header>

      <MobileQuickNav />

      <section className="space-y-3 border-b border-[#E7ECE9] bg-white px-4 py-3">
        <div className="grid grid-cols-[1fr_1fr_minmax(9rem,1.2fr)] gap-2">
          {[
            ["Oggi", todayIso],
            ["Domani", tomorrowIso],
          ].map(([label, value]) => (
            <button
              key={value}
              type="button"
              onClick={() => setDate(value)}
              className={`min-h-11 rounded-2xl border px-3 text-sm font-black ${
                date === value
                  ? "border-[#155E63] bg-[#155E63] text-white"
                  : "border-[#DDE5E1] bg-white text-[#52615B]"
              }`}
            >
              {label}
            </button>
          ))}
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value || getRomeDateIso())}
            className="min-h-11 min-w-0 rounded-2xl border border-[#DDE5E1] bg-white px-3 text-sm font-bold text-[#172026]"
            aria-label="Scegli data giornata"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <div className="rounded-2xl bg-[#0B3B3F] px-4 py-3 text-white">
            <div className="text-xl font-bold">{summary.totalGuests}</div>
            <div className="whitespace-nowrap text-xs font-semibold text-white/74">
              Persone totali
            </div>
          </div>
          <div className="rounded-2xl bg-[#E9F7F2] px-4 py-3 text-[#155E63]">
            <div className="text-xl font-bold">{summary.reservations}</div>
            <div className="whitespace-nowrap text-xs font-semibold">Prenotazioni</div>
          </div>
          <div className="rounded-2xl bg-[#F2EEFF] px-4 py-3 text-[#5A3BAA]">
            <div className="text-xl font-bold">{summary.events}</div>
            <div className="whitespace-nowrap text-xs font-semibold">Feste</div>
          </div>
          <div className="rounded-2xl bg-[#FFF3D7] px-4 py-3 text-[#7A4E00]">
            <div className="text-xl font-bold">
              {summary.missingTables + summary.eventMissingData}
            </div>
            <div className="whitespace-nowrap text-xs font-semibold">Da sistemare</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <NoraMobilePromptLink
            prompt={prompt}
            source="mobile-day-plan"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#155E63] px-3 text-sm font-black text-white"
          >
            <MessageCircle className="h-4 w-4" />
            Organizza
          </NoraMobilePromptLink>
          <Link
            href={`/admin/mobile/service?date=${encodeURIComponent(date)}`}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 text-sm font-black text-[#172026]"
          >
            Servizio
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section className="space-y-3 bg-[#F6F8F7] px-4 py-4">
        <label className="flex min-h-12 items-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-3 shadow-sm">
          <Search className="h-5 w-5 text-[#7A8882]" />
          <span className="sr-only">Cerca giornata</span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cerca nome, area, note..."
            className="min-w-0 flex-1 bg-transparent text-base font-medium text-[#172026] outline-none placeholder:text-[#8B9893]"
          />
        </label>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            ["all", "Tutto"],
            ["reservations", "Prenotazioni"],
            ["events", "Feste"],
            ["issues", "Da sistemare"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id as FilterMode)}
              className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-bold ${
                filter === id
                  ? "border-[#155E63] bg-[#155E63] text-white"
                  : "border-[#DDE5E1] bg-white text-[#52615B]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {[
            ["timeline", "Orari"],
            ["areas", "Aree"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewMode(id as ViewMode)}
              className={`min-h-10 rounded-2xl border px-3 text-sm font-black ${
                viewMode === id
                  ? "border-[#172026] bg-[#172026] text-white"
                  : "border-[#DDE5E1] bg-white text-[#52615B]"
              }`}
            >
              {label}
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
        {viewMode === "areas" && areaGroups.length ? (
          <div className="rounded-3xl border border-[#DDE5E1] bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
              Aree
            </h2>
            <div className="mt-3 space-y-2">
              {areaGroups.map((group) => (
                <div key={group.area || "area-missing"} className="rounded-2xl bg-[#F6F8F7] px-3 py-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-sm font-black text-[#172026]">
                      {group.area || "Area non indicata"}
                    </span>
                    <span className="shrink-0 text-sm font-black text-[#155E63]">
                      {group.pax} persone
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-semibold text-[#66736E]">
                    {group.reservations} prenotazioni · {group.events} feste ·{" "}
                    {group.times?.slice(0, 7).join(", ") || "orari mancanti"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {viewMode === "timeline" && timeGroups.length ? (
          <div className="rounded-3xl border border-[#DDE5E1] bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
              Orari
            </h2>
            <div className="mt-3 space-y-2">
              {timeGroups.map((group) => (
                <div key={group.time || "time-missing"} className="rounded-2xl bg-[#F6F8F7] px-3 py-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-sm font-black text-[#172026]">
                      {group.time || "Orario mancante"}
                    </span>
                    <span className="shrink-0 text-sm font-black text-[#155E63]">
                      {group.pax} persone
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-semibold text-[#66736E]">
                    {group.reservations} prenotazioni · {group.events} feste ·{" "}
                    {group.areas?.slice(0, 4).join(", ") || "aree non indicate"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {loading ? (
          <div className="rounded-3xl border border-[#DDE5E1] bg-white px-4 py-8 text-center text-sm font-semibold text-[#66736E]">
            Carico la giornata...
          </div>
        ) : visibleItems.length ? (
          visibleItems.map((item) => (
            <button
              key={`${item.type}-${item.id}`}
              type="button"
              onClick={() => setSelected(item)}
              className="w-full rounded-3xl border border-[#DDE5E1] bg-white p-4 text-left shadow-sm active:bg-[#F8FAF9]"
            >
              <div className="flex items-start gap-3">
                <div className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl ${itemTypeClasses(item.type)}`}>
                  {item.time ? (
                    <>
                      <span className="text-lg font-black">{item.time}</span>
                      <span className="text-[0.62rem] font-bold uppercase tracking-[0.12em]">
                        ora
                      </span>
                    </>
                  ) : (
                    itemTypeIcon(item.type)
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-black text-[#172026]">
                        {item.title}
                      </h2>
                      <p className="mt-0.5 truncate text-sm font-medium text-[#66736E]">
                        {item.type === "event" ? "Festa" : "Prenotazione"} · {item.subtitle}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-black ${issueClasses(item)}`}>
                      {item.issue}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                    <span className="rounded-full bg-[#EEF4FF] px-2.5 py-1 text-[#244E86]">
                      {item.pax} persone
                    </span>
                    <span className="rounded-full bg-[#F0F2F5] px-2.5 py-1 text-[#52615B]">
                      {item.area}
                    </span>
                    {item.tableLabel ? (
                      <span className="rounded-full bg-[#F0F2F5] px-2.5 py-1 text-[#52615B]">
                        {item.tableLabel}
                      </span>
                    ) : null}
                    {item.menuName ? (
                      <span className="rounded-full bg-[#FFF7E8] px-2.5 py-1 text-[#7A4E00]">
                        {item.menuName}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </button>
          ))
        ) : (
          <div className="rounded-3xl border border-[#DDE5E1] bg-white px-4 py-8 text-center">
            <CalendarDays className="mx-auto h-8 w-8 text-[#155E63]" />
            <p className="mt-3 text-sm font-bold text-[#172026]">
              Nessuna riga da mostrare.
            </p>
            <p className="mt-1 text-sm text-[#66736E]">
              Cambia data o filtro.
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
                    {selected.type === "event" ? "Dettaglio festa" : "Dettaglio prenotazione"}
                  </p>
                  <h2 className="mt-1 truncate text-2xl font-black text-[#172026]">
                    {selected.title}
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
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#DDE5E1] p-3">
                  <Clock3 className="h-5 w-5 text-[#155E63]" />
                  <p className="mt-2 text-xs font-semibold text-[#66736E]">Orario</p>
                  <p className="text-lg font-black">{selected.time || "N/D"}</p>
                </div>
                <div className="rounded-2xl border border-[#DDE5E1] p-3">
                  <Users className="h-5 w-5 text-[#155E63]" />
                  <p className="mt-2 text-xs font-semibold text-[#66736E]">Persone</p>
                  <p className="text-lg font-black">{selected.pax}</p>
                </div>
              </div>

              <div className="rounded-3xl border border-[#DDE5E1] p-4">
                <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                  Dati rapidi
                </h3>
                <div className="mt-3 divide-y divide-[#EEF0F2]">
                  {[
                    ["Tipo", selected.type === "event" ? "Festa / evento" : "Prenotazione"],
                    ["Stato", selected.statusLabel],
                    ["Area", selected.area],
                    ["Tavolo", selected.tableLabel || "Non previsto"],
                    ["Menu", selected.menuName || "Non indicato"],
                    ["Controllo", selected.issue],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-4 py-2">
                      <span className="text-sm font-semibold text-[#66736E]">{label}</span>
                      <span className="max-w-[58%] text-right text-sm font-black text-[#172026]">
                        {value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {selected.note ? (
                <div className="rounded-3xl border border-[#DDE5E1] p-4">
                  <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                    Note
                  </h3>
                  <p className="mt-3 text-base font-semibold leading-6 text-[#172026]">
                    {selected.note}
                  </p>
                </div>
              ) : null}

              <div className="rounded-3xl bg-[#EEFDF8] p-4">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#155E63]" />
                  <p className="text-sm font-semibold leading-6 text-[#172026]">
                    Apri la scheda mobile collegata per gestire il dettaglio. Questa
                    vista serve a leggere la giornata insieme, non salva modifiche.
                  </p>
                </div>
              </div>
            </div>

            <div className="fixed inset-x-0 bottom-0 z-50 border-t border-[#DDE5E1] bg-white/96 px-4 py-3 backdrop-blur">
              <div className="mx-auto grid max-w-3xl grid-cols-2 gap-2">
                <Link
                  href={selected.href}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 text-sm font-bold text-[#172026]"
                >
                  Apri scheda
                  <ChevronRight className="h-4 w-4" />
                </Link>
                <NoraMobilePromptLink
                  prompt={buildDayPrompt({
                    dateIso: data.dateIso || date,
                    items: [selected],
                    areaGroups,
                    timeGroups,
                  })}
                  source="mobile-day-item"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-[#155E63] px-4 py-3 text-sm font-bold text-white"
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
