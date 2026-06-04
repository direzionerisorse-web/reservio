"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";

import { MobileQuickNav } from "../_components/MobileQuickNav";
import { NoraMobilePromptLink } from "../_components/NoraMobilePromptLink";
import { useActiveRestaurantDisplayName } from "../_components/useActiveRestaurantDisplayName";

type TodayReservation = {
  id: string;
  name: string;
  phone: string;
  email: string;
  date: string;
  time: string;
  pax: number;
  areaName: string;
  tableNumber: number | null;
  status: "pending" | "confirmed" | "completed" | "cancelled" | "waiting_list";
  statusLabel: string;
  checkedIn: boolean;
  notes: string;
  specialRequests: string;
  createdAt: string;
  missing: string[];
};

type WaitingListItem = {
  id: string;
  name: string;
  phone: string;
  time: string;
  pax: number;
  status: string;
  createdAt: string;
};

type TodayResponse = {
  ok: boolean;
  dateIso?: string;
  summary?: {
    reservations: number;
    guests: number;
    pending: number;
    checkedIn: number;
    unassigned: number;
    waiting: number;
    waitingGuests: number;
  };
  reservations?: TodayReservation[];
  waitingList?: WaitingListItem[];
  issues?: string[];
  error?: string;
};

type CheckInResponse = {
  ok: boolean;
  alreadyChecked?: boolean;
  item?: {
    id: string;
    statusLabel: string;
    checkedIn: boolean;
    checkedInAt: string;
  };
  error?: string;
};

type QuickFilter = "all" | "pending" | "next" | "unassigned" | "notes";

const quickFilters: Array<{ id: QuickFilter; label: string }> = [
  { id: "all", label: "Tutte" },
  { id: "pending", label: "Da confermare" },
  { id: "next", label: "Prossime" },
  { id: "unassigned", label: "Senza tavolo" },
  { id: "notes", label: "Con note" },
];

function formatDate(value: string) {
  if (!value) return "Oggi";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "Oggi";

  return new Intl.DateTimeFormat("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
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

function normalizeForSearch(value: string) {
  return value.trim().toLowerCase();
}

function timeToMinutes(value: string) {
  const [hours, minutes] = value.split(":").map((part) => Number(part));
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  return hours * 60 + minutes;
}

function getCurrentMinutes() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function statusClasses(item: TodayReservation) {
  if (item.checkedIn) return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (item.status === "pending") return "border-amber-200 bg-amber-50 text-amber-900";
  if (item.status === "completed") return "border-slate-200 bg-slate-100 text-slate-600";
  if (item.status === "waiting_list") return "border-violet-200 bg-violet-50 text-violet-800";
  return "border-teal-200 bg-teal-50 text-teal-800";
}

function getMainIssue(item: TodayReservation) {
  if (item.checkedIn) return "Gia arrivata";
  if (item.status === "pending") return "Manca conferma";
  if (item.missing.includes("tavolo")) return "Manca tavolo";
  if (item.missing.includes("telefono")) return "Manca telefono";
  if (item.specialRequests || item.notes) return "Controlla note";
  return "Pronta";
}

function canMarkArrived(item: TodayReservation) {
  return (
    !item.checkedIn &&
    !["completed", "cancelled", "waiting_list"].includes(item.status)
  );
}

function buildNoraPrompt(item: TodayReservation) {
  const pieces = [
    `Controlliamo la prenotazione di ${item.name}`,
    item.time ? `alle ${item.time}` : "",
    `${item.pax} coperti`,
    item.tableNumber ? `tavolo ${item.tableNumber}` : "senza tavolo assegnato",
    item.phone ? `telefono ${item.phone}` : "telefono mancante",
  ].filter(Boolean);

  return `${pieces.join(", ")}. Dimmi cosa manca e qual e la prossima azione prudente.`;
}

function buildDayPlanPrompt(input: {
  dateIso: string;
  reservations: TodayReservation[];
  waitingList: WaitingListItem[];
}) {
  const rows = input.reservations.map((item) =>
    [
      item.time || "orario mancante",
      item.name,
      `${item.pax} coperti`,
      item.areaName || "area non indicata",
      item.tableNumber ? `tavolo ${item.tableNumber}` : "senza tavolo",
      item.notes || item.specialRequests ? "note presenti" : "",
    ]
      .filter(Boolean)
      .join(" - "),
  );

  return [
    `Devo organizzare il servizio del ${input.dateIso}.`,
    `Prenotazioni: ${input.reservations.length}. Coperti: ${input.reservations.reduce(
      (sum, item) => sum + item.pax,
      0,
    )}.`,
    input.waitingList.length
      ? `Lista attesa: ${input.waitingList.length}.`
      : "",
    rows.length ? `Dettaglio:\n${rows.join("\n")}` : "Nessuna prenotazione.",
    "Raggruppa per orario e area, dimmi cosa controllare e come distribuirle senza creare o modificare prenotazioni.",
  ]
    .filter(Boolean)
    .join("\n");
}

function NoraLink({ item }: { item: TodayReservation }) {
  return (
    <NoraMobilePromptLink
      prompt={buildNoraPrompt(item)}
      source="mobile-today"
      className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#155E63] px-4 py-3 text-sm font-bold text-white active:bg-[#104E52]"
    >
      <MessageCircle className="h-4 w-4" />
      Nora
    </NoraMobilePromptLink>
  );
}

export default function MobileTodayPage() {
  const restaurantDisplayName = useActiveRestaurantDisplayName();
  const [focusReservationId, setFocusReservationId] = useState("");
  const [reservations, setReservations] = useState<TodayReservation[]>([]);
  const [waitingList, setWaitingList] = useState<WaitingListItem[]>([]);
  const [summary, setSummary] = useState<TodayResponse["summary"] | null>(null);
  const [selectedDateIso, setSelectedDateIso] = useState(() => getRomeDateIso());
  const [dateIso, setDateIso] = useState(() => getRomeDateIso());
  const [issues, setIssues] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<QuickFilter>("all");
  const [selected, setSelected] = useState<TodayReservation | null>(null);
  const [appliedFocusReservationId, setAppliedFocusReservationId] =
    useState("");
  const [checkInTarget, setCheckInTarget] = useState<TodayReservation | null>(
    null,
  );
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkInError, setCheckInError] = useState<string | null>(null);

  const loadToday = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      params.set("date", selectedDateIso);

      const response = await fetch(`/api/admin/mobile/today?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as TodayResponse;

      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Prenotazioni del giorno non disponibili.");
      }

      setDateIso(data.dateIso || "");
      setSummary(data.summary || null);
      const nextReservations = Array.isArray(data.reservations)
        ? data.reservations
        : [];
      setReservations(nextReservations);
      setWaitingList(Array.isArray(data.waitingList) ? data.waitingList : []);
      setIssues(Array.isArray(data.issues) ? data.issues : []);
      setSelected((current) =>
        current
          ? nextReservations.find((item) => item.id === current.id) ?? current
          : current,
      );
    } catch (err) {
      setReservations([]);
      setWaitingList([]);
      setSummary(null);
      setIssues([]);
      setError(
        err instanceof Error
          ? err.message
          : "Prenotazioni del giorno non disponibili.",
      );
    } finally {
      setLoading(false);
    }
  }, [selectedDateIso]);

  useEffect(() => {
    void loadToday();
  }, [loadToday]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setFocusReservationId(params.get("reservation") || "");
    const date = params.get("date") || "";
    if (isDateIso(date)) setSelectedDateIso(date);
  }, []);

  useEffect(() => {
    if (
      !focusReservationId ||
      appliedFocusReservationId === focusReservationId ||
      loading
    ) {
      return;
    }

    const focusedReservation = reservations.find(
      (item) => item.id === focusReservationId,
    );

    if (!focusedReservation) return;

    setSelected(focusedReservation);
    setAppliedFocusReservationId(focusReservationId);
  }, [
    appliedFocusReservationId,
    focusReservationId,
    loading,
    reservations,
  ]);

  const submitCheckIn = useCallback(async () => {
    if (!checkInTarget) return;

    setCheckingIn(true);
    setCheckInError(null);

    try {
      const response = await fetch(
        `/api/admin/mobile/today/${encodeURIComponent(checkInTarget.id)}/check-in`,
        {
          method: "PATCH",
          cache: "no-store",
        },
      );
      const data = (await response.json()) as CheckInResponse;

      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Arrivo non registrato.");
      }

      setReservations((current) =>
        current.map((item) =>
          item.id === checkInTarget.id
            ? {
                ...item,
                checkedIn: true,
                statusLabel: data.item?.statusLabel || "Arrivata",
              }
            : item,
        ),
      );
      setSelected((current) =>
        current?.id === checkInTarget.id
          ? {
              ...current,
              checkedIn: true,
              statusLabel: data.item?.statusLabel || "Arrivata",
            }
          : current,
      );
      setCheckInTarget(null);
      await loadToday();
    } catch (err) {
      setCheckInError(
        err instanceof Error ? err.message : "Arrivo non registrato.",
      );
    } finally {
      setCheckingIn(false);
    }
  }, [checkInTarget, loadToday]);

  const filteredReservations = useMemo(() => {
    const query = normalizeForSearch(search);
    const nowMinutes = getCurrentMinutes();

    return reservations.filter((item) => {
      const haystack = normalizeForSearch(
        [
          item.name,
          item.phone,
          item.email,
          item.areaName,
          item.notes,
          item.specialRequests,
          item.statusLabel,
        ].join(" "),
      );

      if (query && !haystack.includes(query)) return false;
      if (filter === "pending") return item.status === "pending";
      if (filter === "unassigned") return item.tableNumber === null;
      if (filter === "notes") return Boolean(item.notes || item.specialRequests);
      if (filter === "next") {
        const minutes = timeToMinutes(item.time);
        return minutes !== null && minutes >= nowMinutes && minutes <= nowMinutes + 180;
      }

      return true;
    });
  }, [filter, reservations, search]);

  const areaGroups = useMemo(() => {
    const groups = new Map<string, { area: string; count: number; pax: number; times: string[] }>();

    for (const item of reservations) {
      const area = item.areaName || "Area non indicata";
      const current = groups.get(area) || {
        area,
        count: 0,
        pax: 0,
        times: [],
      };
      current.count += 1;
      current.pax += item.pax;
      if (item.time) current.times.push(item.time);
      groups.set(area, current);
    }

    return Array.from(groups.values()).sort((a, b) => b.pax - a.pax);
  }, [reservations]);

  const todayIso = getRomeDateIso();
  const tomorrowIso = addDaysIso(todayIso, 1);

  const quickStats = summary || {
    reservations: reservations.length,
    guests: reservations.reduce((sum, item) => sum + item.pax, 0),
    pending: reservations.filter((item) => item.status === "pending").length,
    checkedIn: reservations.filter((item) => item.checkedIn).length,
    unassigned: reservations.filter((item) => item.tableNumber === null).length,
    waiting: waitingList.length,
    waitingGuests: waitingList.reduce((sum, item) => sum + item.pax, 0),
  };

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
            <h1 className="mt-1 truncate text-2xl font-bold">
              Oggi
            </h1>
          </div>

          <button
            type="button"
            onClick={() => void loadToday()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] active:bg-white/[0.14]"
            aria-label="Aggiorna prenotazioni"
          >
            <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/[0.08] px-3 py-2 text-sm text-white/78">
          <CalendarDays className="h-4 w-4 text-[#8DE7D7]" />
          <span className="capitalize">{formatDate(dateIso)}</span>
        </div>
      </header>

      <MobileQuickNav />

      <section className="shrink-0 overflow-x-auto border-b border-[#E7ECE9] bg-white px-4 py-3">
        <div className="flex min-w-max gap-2">
          <div className="rounded-2xl bg-[#0B3B3F] px-4 py-3 text-white">
            <div className="text-xl font-bold">{quickStats.reservations}</div>
            <div className="text-xs font-semibold text-white/74">Prenotazioni</div>
          </div>
          <div className="rounded-2xl bg-[#E9F7F2] px-4 py-3 text-[#155E63]">
            <div className="text-xl font-bold">{quickStats.guests}</div>
            <div className="text-xs font-semibold">Coperti</div>
          </div>
          <div className="rounded-2xl bg-[#FFF3D7] px-4 py-3 text-[#8A5300]">
            <div className="text-xl font-bold">{quickStats.pending}</div>
            <div className="text-xs font-semibold">Da confermare</div>
          </div>
          <div className="rounded-2xl bg-[#EEF4FF] px-4 py-3 text-[#244E86]">
            <div className="text-xl font-bold">{quickStats.unassigned}</div>
            <div className="text-xs font-semibold">Senza tavolo</div>
          </div>
          <div className="rounded-2xl bg-[#F2EEFF] px-4 py-3 text-[#5A3BAA]">
            <div className="text-xl font-bold">{quickStats.waiting}</div>
            <div className="text-xs font-semibold">Lista attesa</div>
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
            aria-label="Scegli data prenotazioni"
          />
        </div>

        {areaGroups.length ? (
          <div className="rounded-3xl border border-[#DDE5E1] bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                Aree e orari
              </h2>
              <NoraMobilePromptLink
                prompt={buildDayPlanPrompt({
                  dateIso,
                  reservations,
                  waitingList,
                })}
                source="mobile-today-day-plan"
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
                      {group.pax} coperti
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-semibold text-[#66736E]">
                    {group.count} prenotazioni · {group.times.slice(0, 6).join(", ") || "orari mancanti"}
                  </p>
                </div>
              ))}
            </div>

            <Link
              href={`/admin/mobile/events?date=${encodeURIComponent(selectedDateIso)}`}
              className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-3 text-sm font-black text-[#155E63]"
            >
              <CalendarDays className="h-4 w-4" />
              Vedi feste dello stesso giorno
            </Link>
          </div>
        ) : null}

        <label className="flex min-h-12 items-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-3 shadow-sm">
          <Search className="h-5 w-5 text-[#7A8882]" />
          <span className="sr-only">Cerca prenotazioni di oggi</span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cerca nome, telefono, note..."
            className="min-w-0 flex-1 bg-transparent text-base font-medium text-[#172026] outline-none placeholder:text-[#8B9893]"
          />
        </label>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {quickFilters.map((item) => (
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

      {issues.length ? (
        <div className="mx-4 mb-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          {issues[0]}
        </div>
      ) : null}

      {error ? (
        <div className="mx-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm font-semibold text-rose-900">
          {error}
        </div>
      ) : null}

      <section className="flex-1 space-y-3 overflow-y-auto px-4 pb-28">
        {loading ? (
          <div className="rounded-3xl border border-[#DDE5E1] bg-white px-4 py-8 text-center text-sm font-semibold text-[#66736E]">
            Carico le prenotazioni del giorno...
          </div>
        ) : filteredReservations.length ? (
          filteredReservations.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item)}
              className="w-full rounded-3xl border border-[#DDE5E1] bg-white p-4 text-left shadow-sm active:bg-[#F8FAF9]"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#E9F7F2] text-[#155E63]">
                  <span className="text-lg font-black">{item.time || "--"}</span>
                  <span className="text-[0.62rem] font-bold uppercase tracking-[0.12em]">
                    ora
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold text-[#172026]">
                        {item.name}
                      </h2>
                      <p className="mt-0.5 truncate text-sm font-medium text-[#66736E]">
                        {item.phone || "Telefono non indicato"}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold ${statusClasses(item)}`}>
                      {item.statusLabel}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                    <span className="rounded-full bg-[#EEF4FF] px-2.5 py-1 text-[#244E86]">
                      {item.pax} coperti
                    </span>
                    <span className="rounded-full bg-[#F0F2F5] px-2.5 py-1 text-[#52615B]">
                      {item.tableNumber ? `Tavolo ${item.tableNumber}` : "Senza tavolo"}
                    </span>
                    {item.areaName ? (
                      <span className="rounded-full bg-[#F0F2F5] px-2.5 py-1 text-[#52615B]">
                        {item.areaName}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="min-w-0 truncate text-sm font-semibold text-[#7A4E00]">
                      {getMainIssue(item)}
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
              Nessuna prenotazione da mostrare.
            </p>
            <p className="mt-1 text-sm text-[#66736E]">
              Cambia filtro o aggiorna la lista.
            </p>
          </div>
        )}

        {waitingList.length ? (
          <div className="rounded-3xl border border-[#E4DCF8] bg-[#FBF9FF] p-4">
            <h2 className="text-sm font-black uppercase tracking-[0.14em] text-[#5A3BAA]">
              Lista attesa
            </h2>
            <div className="mt-3 space-y-2">
              {waitingList.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-white px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#172026]">
                      {item.name}
                    </p>
                    <p className="truncate text-xs font-semibold text-[#66736E]">
                      {item.time || "Orario non indicato"} · {item.pax} coperti
                    </p>
                  </div>
                  {item.phone ? (
                    <a
                      href={`tel:${item.phone}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#155E63] text-white"
                      aria-label={`Chiama ${item.name}`}
                    >
                      <Phone className="h-4 w-4" />
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {selected ? (
        <div className="fixed inset-0 z-40 flex items-end bg-black/45">
          <section className="max-h-[88dvh] w-full overflow-y-auto rounded-t-[2rem] bg-white shadow-2xl">
            <div className="sticky top-0 z-10 border-b border-[#EEF0F2] bg-white px-4 pb-3 pt-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-[#155E63]">
                    Dettaglio prenotazione
                  </p>
                  <h2 className="mt-1 truncate text-2xl font-black text-[#172026]">
                    {selected.name}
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
                      Controlla {selected.pax} coperti
                      {selected.time ? ` alle ${selected.time}` : ""}
                      {selected.tableNumber ? `, tavolo ${selected.tableNumber}` : ", senza tavolo assegnato"}.
                      {selected.status === "pending"
                        ? " Manca la conferma."
                        : " Verifica solo eventuali note prima del servizio."}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-[#DDE5E1] bg-white p-4">
                <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                  Cosa fare ora
                </h3>
                <div className="mt-3 grid gap-2">
                  {canMarkArrived(selected) ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCheckInError(null);
                        setCheckInTarget(selected);
                      }}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#155E63] px-4 py-3 text-sm font-black text-white active:bg-[#104E52]"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Segna arrivata
                    </button>
                  ) : (
                    <div className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-black text-emerald-800">
                      <CheckCircle2 className="h-4 w-4" />
                      Gia arrivata
                    </div>
                  )}
                  <NoraLink item={selected} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#DDE5E1] p-3">
                  <Clock3 className="h-5 w-5 text-[#155E63]" />
                  <p className="mt-2 text-xs font-semibold text-[#66736E]">
                    Orario
                  </p>
                  <p className="text-lg font-black">{selected.time || "N/D"}</p>
                </div>
                <div className="rounded-2xl border border-[#DDE5E1] p-3">
                  <Users className="h-5 w-5 text-[#155E63]" />
                  <p className="mt-2 text-xs font-semibold text-[#66736E]">
                    Coperti
                  </p>
                  <p className="text-lg font-black">{selected.pax}</p>
                </div>
              </div>

              <div className="rounded-3xl border border-[#DDE5E1] p-4">
                <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                  Dati servizio
                </h3>
                <div className="mt-3 divide-y divide-[#EEF0F2]">
                  {[
                    ["Stato", selected.statusLabel],
                    ["Telefono", selected.phone || "Non indicato"],
                    ["Tavolo", selected.tableNumber ? String(selected.tableNumber) : "Da assegnare"],
                    ["Area", selected.areaName || "Non indicata"],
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
                <div className="rounded-3xl border border-amber-200 bg-amber-50 p-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                    <div>
                      <h3 className="text-sm font-black text-amber-900">
                        Cosa manca
                      </h3>
                      <p className="mt-1 text-sm font-semibold text-amber-900">
                        {selected.missing.join(", ")}
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}

              {selected.notes || selected.specialRequests ? (
                <div className="rounded-3xl border border-[#DDE5E1] p-4">
                  <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                    Note
                  </h3>
                  {selected.specialRequests ? (
                    <p className="mt-3 text-base font-semibold leading-6 text-[#172026]">
                      {selected.specialRequests}
                    </p>
                  ) : null}
                  {selected.notes ? (
                    <p className="mt-2 text-sm leading-6 text-[#52615B]">
                      {selected.notes}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="fixed inset-x-0 bottom-0 z-50 border-t border-[#DDE5E1] bg-white/96 px-4 py-3 backdrop-blur">
              <div className="mx-auto flex max-w-3xl gap-2">
                {selected.phone ? (
                  <a
                    href={`tel:${selected.phone}`}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 text-sm font-bold text-[#172026]"
                  >
                    <Phone className="h-4 w-4" />
                    Chiama
                  </a>
                ) : null}
                {canMarkArrived(selected) ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCheckInError(null);
                      setCheckInTarget(selected);
                    }}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#155E63] px-4 py-3 text-sm font-bold text-white active:bg-[#104E52]"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Arrivata
                  </button>
                ) : null}
                <NoraLink item={selected} />
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {checkInTarget ? (
        <div className="fixed inset-0 z-[70] flex items-end bg-black/45">
          <section className="w-full rounded-t-[2rem] bg-white px-4 pb-5 pt-4 shadow-2xl">
            <div className="mx-auto h-1.5 w-12 rounded-full bg-[#DDE5E1]" />
            <div className="mt-5 flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E9F7F2] text-[#155E63]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-black text-[#172026]">
                  Segnare arrivata?
                </h2>
                <p className="mt-2 text-sm font-semibold leading-6 text-[#52615B]">
                  Registro l'arrivo di {checkInTarget.name}
                  {checkInTarget.time ? ` alle ${checkInTarget.time}` : ""},{" "}
                  {checkInTarget.pax} coperti
                  {checkInTarget.tableNumber
                    ? `, tavolo ${checkInTarget.tableNumber}`
                    : ", senza tavolo assegnato"}
                  .
                </p>
              </div>
            </div>

            {checkInError ? (
              <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-900">
                {checkInError}
              </div>
            ) : null}

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (checkingIn) return;
                  setCheckInTarget(null);
                  setCheckInError(null);
                }}
                className="min-h-12 flex-1 rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 text-sm font-black text-[#52615B]"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={() => void submitCheckIn()}
                disabled={checkingIn}
                className="min-h-12 flex-1 rounded-2xl bg-[#155E63] px-4 py-3 text-sm font-black text-white disabled:cursor-not-allowed disabled:bg-[#9DB8B4]"
              >
                {checkingIn ? "Registro..." : "Segna arrivata"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
