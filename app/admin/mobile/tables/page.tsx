"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock3,
  LayoutGrid,
  MessageCircle,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";

import { MobileQuickNav } from "../_components/MobileQuickNav";
import { NoraMobilePromptLink } from "../_components/NoraMobilePromptLink";
import { useActiveRestaurantDisplayName } from "../_components/useActiveRestaurantDisplayName";

type MobileReservation = {
  id: string;
  name: string;
  phone: string;
  date: string;
  time: string;
  pax: number;
  areaName: string;
  tableNumber: number | null;
  status: string;
  checkedInAt: string;
  notes: string;
  specialRequests: string;
  createdAt: string;
};

type MobileTable = {
  id: string;
  tableNumber: number | null;
  tableLabel: string;
  areaId: string;
  areaName: string;
  status: "free" | "occupied" | "blocked" | "offline";
  statusLabel: string;
  capacity: number;
  guestsCount: number;
  fullySeated: boolean;
  fullySeatedAt: string;
  minutesOccupied: number | null;
  needsAttention: boolean;
  reservation: MobileReservation | null;
};

type AreaStat = {
  name: string;
  total: number;
  occupied: number;
  free: number;
  attention: number;
};

type TablesResponse = {
  ok: boolean;
  dateIso?: string;
  summary?: {
    tables: number;
    occupied: number;
    free: number;
    attention: number;
    unassignedReservations: number;
    seatedGuests: number;
  };
  areas?: AreaStat[];
  tables?: MobileTable[];
  unassignedReservations?: MobileReservation[];
  issues?: string[];
  error?: string;
};

type FullySeatedResponse = {
  ok: boolean;
  item?: {
    id: string;
    statusLabel: string;
    fullySeated: boolean;
    fullySeatedAt: string;
  };
  error?: string;
};

type FullySeatedTarget = {
  table: MobileTable;
  fullySeated: boolean;
};

type QuickFilter = "all" | "free" | "occupied" | "attention" | "unassigned";

const quickFilters: Array<{ id: QuickFilter; label: string }> = [
  { id: "all", label: "Tutti" },
  { id: "free", label: "Liberi" },
  { id: "occupied", label: "Occupati" },
  { id: "attention", label: "Da controllare" },
  { id: "unassigned", label: "Senza tavolo" },
];

function normalizeSearch(value: string) {
  return value.trim().toLowerCase();
}

function statusClasses(table: MobileTable) {
  if (table.needsAttention) return "border-amber-200 bg-amber-50 text-amber-900";
  if (table.status === "occupied") return "border-teal-200 bg-teal-50 text-teal-800";
  if (table.status === "blocked") return "border-rose-200 bg-rose-50 text-rose-800";
  if (table.status === "offline") return "border-slate-200 bg-slate-100 text-slate-600";
  return "border-emerald-200 bg-emerald-50 text-emerald-800";
}

function tableTitle(table: MobileTable) {
  if (table.tableLabel) return table.tableLabel;
  if (table.tableNumber !== null) return `Tavolo ${table.tableNumber}`;
  return "Tavolo";
}

function tableSubtitle(table: MobileTable) {
  const pieces = [
    table.areaName,
    table.capacity ? `${table.capacity} posti` : "",
    table.reservation ? `${table.reservation.pax} coperti` : "",
  ].filter(Boolean);

  return pieces.join(" · ") || "Sala";
}

function mainSignal(table: MobileTable) {
  if (table.reservation?.specialRequests) return "Note cliente";
  if (table.reservation?.notes) return "Note sala";
  if (table.reservation?.status === "pending") return "Prenotazione da confermare";
  if (typeof table.minutesOccupied === "number" && table.minutesOccupied >= 120) {
    return `Occupato da ${table.minutesOccupied} min`;
  }
  if (table.status === "free") return "Disponibile";
  if (table.status === "blocked") return "Da verificare";
  return table.reservation?.name || table.statusLabel;
}

function canToggleFullySeated(table: MobileTable) {
  return (
    table.fullySeated ||
    table.status === "occupied" ||
    Boolean(table.reservation)
  );
}

function buildNoraPrompt(table: MobileTable) {
  const parts = [
    `Controlliamo ${tableTitle(table)}`,
    table.areaName ? `area ${table.areaName}` : "",
    table.statusLabel ? `stato ${table.statusLabel}` : "",
    table.reservation
      ? `prenotazione ${table.reservation.name} alle ${table.reservation.time}, ${table.reservation.pax} coperti`
      : "nessuna prenotazione collegata",
  ].filter(Boolean);

  return `${parts.join(", ")}. Dimmi cosa devo controllare adesso senza modificare nulla.`;
}

function NoraLink({ table }: { table: MobileTable }) {
  return (
    <NoraMobilePromptLink
      prompt={buildNoraPrompt(table)}
      source="mobile-tables"
      className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#155E63] px-4 py-3 text-sm font-bold text-white active:bg-[#104E52]"
    >
      <MessageCircle className="h-4 w-4" />
      Nora
    </NoraMobilePromptLink>
  );
}

export default function MobileTablesPage() {
  const restaurantDisplayName = useActiveRestaurantDisplayName();
  const [focusTableId, setFocusTableId] = useState("");
  const [tables, setTables] = useState<MobileTable[]>([]);
  const [areas, setAreas] = useState<AreaStat[]>([]);
  const [unassigned, setUnassigned] = useState<MobileReservation[]>([]);
  const [summary, setSummary] = useState<TablesResponse["summary"] | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<QuickFilter>("all");
  const [selectedArea, setSelectedArea] = useState("all");
  const [selectedTable, setSelectedTable] = useState<MobileTable | null>(null);
  const [appliedFocusTableId, setAppliedFocusTableId] = useState("");
  const [fullySeatedTarget, setFullySeatedTarget] =
    useState<FullySeatedTarget | null>(null);
  const [updatingFullySeated, setUpdatingFullySeated] = useState(false);
  const [fullySeatedError, setFullySeatedError] = useState<string | null>(null);

  const loadTables = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/admin/mobile/tables", {
        cache: "no-store",
      });
      const data = (await response.json()) as TablesResponse;

      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Sala non disponibile.");
      }

      const nextTables = Array.isArray(data.tables) ? data.tables : [];
      setTables(nextTables);
      setAreas(Array.isArray(data.areas) ? data.areas : []);
      setUnassigned(
        Array.isArray(data.unassignedReservations)
          ? data.unassignedReservations
          : [],
      );
      setSummary(data.summary || null);
      setIssues(Array.isArray(data.issues) ? data.issues : []);
      setSelectedTable((current) =>
        current
          ? nextTables.find((table) => table.id === current.id) ?? current
          : current,
      );
    } catch (err) {
      setTables([]);
      setAreas([]);
      setUnassigned([]);
      setSummary(null);
      setIssues([]);
      setError(err instanceof Error ? err.message : "Sala non disponibile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTables();
  }, [loadTables]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setFocusTableId(params.get("table") || "");
  }, []);

  useEffect(() => {
    if (!focusTableId || appliedFocusTableId === focusTableId || loading) {
      return;
    }

    const focusedTable = tables.find((table) => table.id === focusTableId);

    if (!focusedTable) return;

    setSelectedTable(focusedTable);
    setAppliedFocusTableId(focusTableId);
  }, [appliedFocusTableId, focusTableId, loading, tables]);

  const openFullySeatedConfirm = useCallback(
    (table: MobileTable, fullySeated: boolean) => {
      setFullySeatedError(null);
      setFullySeatedTarget({ table, fullySeated });
    },
    [],
  );

  const submitFullySeated = useCallback(async () => {
    if (!fullySeatedTarget) return;

    setUpdatingFullySeated(true);
    setFullySeatedError(null);

    try {
      const response = await fetch(
        `/api/admin/mobile/tables/${encodeURIComponent(
          fullySeatedTarget.table.id,
        )}/fully-seated`,
        {
          method: "PATCH",
          cache: "no-store",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            fullySeated: fullySeatedTarget.fullySeated,
          }),
        },
      );
      const data = (await response.json()) as FullySeatedResponse;

      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Tavolo non aggiornato.");
      }

      const fullySeated = data.item?.fullySeated ?? fullySeatedTarget.fullySeated;
      const fullySeatedAt = data.item?.fullySeatedAt || "";
      setTables((current) =>
        current.map((table) =>
          table.id === fullySeatedTarget.table.id
            ? {
                ...table,
                fullySeated,
                fullySeatedAt,
              }
            : table,
        ),
      );
      setSelectedTable((current) =>
        current?.id === fullySeatedTarget.table.id
          ? {
              ...current,
              fullySeated,
              fullySeatedAt,
            }
          : current,
      );
      setFullySeatedTarget(null);
      await loadTables();
    } catch (err) {
      setFullySeatedError(
        err instanceof Error ? err.message : "Tavolo non aggiornato.",
      );
    } finally {
      setUpdatingFullySeated(false);
    }
  }, [fullySeatedTarget, loadTables]);

  const filteredTables = useMemo(() => {
    const query = normalizeSearch(search);

    return tables.filter((table) => {
      const haystack = normalizeSearch(
        [
          tableTitle(table),
          table.areaName,
          table.statusLabel,
          table.reservation?.name,
          table.reservation?.phone,
          table.reservation?.notes,
          table.reservation?.specialRequests,
        ].join(" "),
      );

      if (query && !haystack.includes(query)) return false;
      if (selectedArea !== "all" && table.areaName !== selectedArea) return false;
      if (filter === "free") return table.status === "free";
      if (filter === "occupied") return table.status === "occupied";
      if (filter === "attention") return table.needsAttention;
      if (filter === "unassigned") return false;

      return true;
    });
  }, [filter, search, selectedArea, tables]);

  const quickStats = summary || {
    tables: tables.length,
    occupied: tables.filter((table) => table.status === "occupied").length,
    free: tables.filter((table) => table.status === "free").length,
    attention: tables.filter((table) => table.needsAttention).length,
    unassignedReservations: unassigned.length,
    seatedGuests: tables.reduce(
      (sum, table) => sum + Math.max(table.guestsCount, table.reservation?.pax || 0),
      0,
    ),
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
            <h1 className="mt-1 truncate text-2xl font-bold">Tavoli</h1>
          </div>

          <button
            type="button"
            onClick={() => void loadTables()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] active:bg-white/[0.14]"
            aria-label="Aggiorna tavoli"
          >
            <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/[0.08] px-3 py-2 text-sm text-white/78">
          <LayoutGrid className="h-4 w-4 text-[#8DE7D7]" />
          <span>Sala rapida da telefono</span>
        </div>
      </header>

      <MobileQuickNav />

      <section className="shrink-0 overflow-x-auto border-b border-[#E7ECE9] bg-white px-4 py-3">
        <div className="flex min-w-max gap-2">
          <div className="rounded-2xl bg-[#0B3B3F] px-4 py-3 text-white">
            <div className="text-xl font-bold">{quickStats.tables}</div>
            <div className="text-xs font-semibold text-white/74">Tavoli</div>
          </div>
          <div className="rounded-2xl bg-[#E9F7F2] px-4 py-3 text-[#155E63]">
            <div className="text-xl font-bold">{quickStats.free}</div>
            <div className="text-xs font-semibold">Liberi</div>
          </div>
          <div className="rounded-2xl bg-[#EEF4FF] px-4 py-3 text-[#244E86]">
            <div className="text-xl font-bold">{quickStats.occupied}</div>
            <div className="text-xs font-semibold">Occupati</div>
          </div>
          <div className="rounded-2xl bg-[#FFF3D7] px-4 py-3 text-[#8A5300]">
            <div className="text-xl font-bold">{quickStats.attention}</div>
            <div className="text-xs font-semibold">Da controllare</div>
          </div>
          <div className="rounded-2xl bg-[#F2EEFF] px-4 py-3 text-[#5A3BAA]">
            <div className="text-xl font-bold">
              {quickStats.unassignedReservations}
            </div>
            <div className="text-xs font-semibold">Senza tavolo</div>
          </div>
        </div>
      </section>

      <section className="space-y-3 bg-[#F6F8F7] px-4 py-4">
        <label className="flex min-h-12 items-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white px-3 shadow-sm">
          <Search className="h-5 w-5 text-[#7A8882]" />
          <span className="sr-only">Cerca tavoli o prenotazioni</span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cerca tavolo, area, cliente..."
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

        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedArea("all")}
            className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-bold ${
              selectedArea === "all"
                ? "border-[#0B3B3F] bg-[#0B3B3F] text-white"
                : "border-[#DDE5E1] bg-white text-[#52615B]"
            }`}
          >
            Tutte le aree
          </button>
          {areas.map((area) => (
            <button
              key={area.name}
              type="button"
              onClick={() => setSelectedArea(area.name)}
              className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-bold ${
                selectedArea === area.name
                  ? "border-[#0B3B3F] bg-[#0B3B3F] text-white"
                  : "border-[#DDE5E1] bg-white text-[#52615B]"
              }`}
            >
              {area.name} · {area.free}/{area.total}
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
        {filter === "unassigned" ? (
          unassigned.length ? (
            unassigned.map((reservation) => (
              <NoraMobilePromptLink
                key={reservation.id}
                prompt={`Trova un tavolo per ${reservation.name}, ${reservation.pax} coperti alle ${reservation.time}. Prima controlla la sala e non salvare senza conferma.`}
                source="mobile-tables-unassigned"
                className="block rounded-3xl border border-[#E4DCF8] bg-[#FBF9FF] p-4 shadow-sm active:bg-white"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-black text-[#172026]">
                      {reservation.name}
                    </h2>
                    <p className="mt-1 text-sm font-semibold text-[#66736E]">
                      {reservation.time || "Orario non indicato"} · {reservation.pax} coperti
                    </p>
                    <p className="mt-2 text-sm font-bold text-[#5A3BAA]">
                      Prenotazione senza tavolo
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-[#A7B2AE]" />
                </div>
              </NoraMobilePromptLink>
            ))
          ) : (
            <div className="rounded-3xl border border-[#DDE5E1] bg-white px-4 py-8 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-[#155E63]" />
              <p className="mt-3 text-sm font-bold text-[#172026]">
                Nessuna prenotazione senza tavolo.
              </p>
            </div>
          )
        ) : loading ? (
          <div className="rounded-3xl border border-[#DDE5E1] bg-white px-4 py-8 text-center text-sm font-semibold text-[#66736E]">
            Carico la sala...
          </div>
        ) : filteredTables.length ? (
          filteredTables.map((table) => (
            <button
              key={table.id}
              type="button"
              onClick={() => setSelectedTable(table)}
              className="w-full rounded-3xl border border-[#DDE5E1] bg-white p-4 text-left shadow-sm active:bg-[#F8FAF9]"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#E9F7F2] text-[#155E63]">
                  <span className="text-xl font-black">
                    {table.tableNumber ?? "--"}
                  </span>
                  <span className="text-[0.62rem] font-bold uppercase tracking-[0.12em]">
                    tavolo
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold text-[#172026]">
                        {tableTitle(table)}
                      </h2>
                      <p className="mt-0.5 truncate text-sm font-medium text-[#66736E]">
                        {tableSubtitle(table)}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold ${statusClasses(table)}`}>
                      {table.needsAttention ? "Da controllare" : table.statusLabel}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                    {table.reservation ? (
                      <span className="rounded-full bg-[#EEF4FF] px-2.5 py-1 text-[#244E86]">
                        {table.reservation.time || "oggi"} · {table.reservation.name}
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#E9F7F2] px-2.5 py-1 text-[#155E63]">
                        Disponibile
                      </span>
                    )}
                    {table.fullySeated ? (
                      <span className="rounded-full bg-[#F0F2F5] px-2.5 py-1 text-[#52615B]">
                        Tutti seduti
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="min-w-0 truncate text-sm font-semibold text-[#7A4E00]">
                      {mainSignal(table)}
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
              Nessun tavolo da mostrare.
            </p>
            <p className="mt-1 text-sm text-[#66736E]">
              Cambia filtro o aggiorna la sala.
            </p>
          </div>
        )}
      </section>

      {selectedTable ? (
        <div className="fixed inset-0 z-40 flex items-end bg-black/45">
          <section className="max-h-[88dvh] w-full overflow-y-auto rounded-t-[2rem] bg-white shadow-2xl">
            <div className="sticky top-0 z-10 border-b border-[#EEF0F2] bg-white px-4 pb-3 pt-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-[#155E63]">
                    Dettaglio tavolo
                  </p>
                  <h2 className="mt-1 truncate text-2xl font-black text-[#172026]">
                    {tableTitle(selectedTable)}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTable(null)}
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
                      {selectedTable.reservation
                        ? `Controlla ${selectedTable.reservation.name}, ${selectedTable.reservation.pax} coperti${selectedTable.reservation.time ? ` alle ${selectedTable.reservation.time}` : ""}.`
                        : "Il tavolo risulta libero. Verifica la sala prima di assegnarlo."}
                      {selectedTable.needsAttention
                        ? " C'e un dettaglio da verificare."
                        : " Nessuna azione automatica viene applicata."}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-[#DDE5E1] bg-white p-4">
                <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                  Cosa fare ora
                </h3>
                <div className="mt-3 grid gap-2">
                  {canToggleFullySeated(selectedTable) ? (
                    <button
                      type="button"
                      onClick={() =>
                        openFullySeatedConfirm(
                          selectedTable,
                          !selectedTable.fullySeated,
                        )
                      }
                      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-black ${
                        selectedTable.fullySeated
                          ? "border border-[#DDE5E1] bg-white text-[#172026]"
                          : "bg-[#155E63] text-white active:bg-[#104E52]"
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {selectedTable.fullySeated
                        ? "Togli tutti seduti"
                        : "Tutti seduti"}
                    </button>
                  ) : (
                    <div className="rounded-2xl border border-[#DDE5E1] bg-[#F6F8F7] px-4 py-3 text-sm font-bold text-[#66736E]">
                      Prima controlla o occupa il tavolo dalla sala.
                    </div>
                  )}
                  <NoraLink table={selectedTable} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#DDE5E1] p-3">
                  <Users className="h-5 w-5 text-[#155E63]" />
                  <p className="mt-2 text-xs font-semibold text-[#66736E]">
                    Posti
                  </p>
                  <p className="text-lg font-black">
                    {selectedTable.capacity || "N/D"}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DDE5E1] p-3">
                  <Clock3 className="h-5 w-5 text-[#155E63]" />
                  <p className="mt-2 text-xs font-semibold text-[#66736E]">
                    Occupazione
                  </p>
                  <p className="text-lg font-black">
                    {typeof selectedTable.minutesOccupied === "number"
                      ? `${selectedTable.minutesOccupied} min`
                      : "N/D"}
                  </p>
                </div>
              </div>

              <div className="rounded-3xl border border-[#DDE5E1] p-4">
                <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                  Stato sala
                </h3>
                <div className="mt-3 divide-y divide-[#EEF0F2]">
                  {[
                    ["Stato", selectedTable.statusLabel],
                    ["Area", selectedTable.areaName],
                    ["Coperti seduti", String(selectedTable.guestsCount || 0)],
                    ["Tutti seduti", selectedTable.fullySeated ? "Si" : "No"],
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

              {selectedTable.reservation ? (
                <div className="rounded-3xl border border-[#DDE5E1] p-4">
                  <h3 className="text-sm font-black uppercase tracking-[0.14em] text-[#66736E]">
                    Prenotazione collegata
                  </h3>
                  <p className="mt-3 text-lg font-black text-[#172026]">
                    {selectedTable.reservation.name}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#66736E]">
                    {selectedTable.reservation.time || "Orario non indicato"} ·{" "}
                    {selectedTable.reservation.pax} coperti
                  </p>
                  {selectedTable.reservation.specialRequests ||
                  selectedTable.reservation.notes ? (
                    <div className="mt-3 rounded-2xl bg-[#FFF3D7] p-3 text-sm font-semibold text-[#7A4E00]">
                      {selectedTable.reservation.specialRequests ||
                        selectedTable.reservation.notes}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {selectedTable.needsAttention ? (
                <div className="rounded-3xl border border-amber-200 bg-amber-50 p-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                    <div>
                      <h3 className="text-sm font-black text-amber-900">
                        Da controllare
                      </h3>
                      <p className="mt-1 text-sm font-semibold text-amber-900">
                        {mainSignal(selectedTable)}
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="fixed inset-x-0 bottom-0 z-50 border-t border-[#DDE5E1] bg-white/96 px-4 py-3 backdrop-blur">
              <div className="mx-auto flex max-w-3xl gap-2">
                <Link
                  href="/admin/mobile/today"
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 text-sm font-bold text-[#172026]"
                >
                  Oggi
                </Link>
                {canToggleFullySeated(selectedTable) ? (
                  <button
                    type="button"
                    onClick={() =>
                      openFullySeatedConfirm(
                        selectedTable,
                        !selectedTable.fullySeated,
                      )
                    }
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#155E63] px-4 py-3 text-sm font-bold text-white active:bg-[#104E52]"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {selectedTable.fullySeated ? "Togli" : "Seduti"}
                  </button>
                ) : null}
                <NoraLink table={selectedTable} />
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {fullySeatedTarget ? (
        <div className="fixed inset-0 z-[70] flex items-end bg-black/45">
          <section className="w-full rounded-t-[2rem] bg-white px-4 pb-5 pt-4 shadow-2xl">
            <div className="mx-auto h-1.5 w-12 rounded-full bg-[#DDE5E1]" />
            <div className="mt-5 flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E9F7F2] text-[#155E63]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-black text-[#172026]">
                  {fullySeatedTarget.fullySeated
                    ? "Segnare tutti seduti?"
                    : "Togliere tutti seduti?"}
                </h2>
                <p className="mt-2 text-sm font-semibold leading-6 text-[#52615B]">
                  Aggiorno {tableTitle(fullySeatedTarget.table)}
                  {fullySeatedTarget.table.reservation
                    ? `, ${fullySeatedTarget.table.reservation.name}`
                    : ""}
                  . Non assegno tavoli, non cambio prenotazioni e non invio
                  messaggi.
                </p>
              </div>
            </div>

            {fullySeatedError ? (
              <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-900">
                {fullySeatedError}
              </div>
            ) : null}

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (updatingFullySeated) return;
                  setFullySeatedTarget(null);
                  setFullySeatedError(null);
                }}
                className="min-h-12 flex-1 rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 text-sm font-black text-[#52615B]"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={() => void submitFullySeated()}
                disabled={updatingFullySeated}
                className="min-h-12 flex-1 rounded-2xl bg-[#155E63] px-4 py-3 text-sm font-black text-white disabled:cursor-not-allowed disabled:bg-[#9DB8B4]"
              >
                {updatingFullySeated
                  ? "Aggiorno..."
                  : fullySeatedTarget.fullySeated
                    ? "Segna seduti"
                    : "Togli segnale"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
