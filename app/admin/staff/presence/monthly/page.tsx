"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getTenantId, setTenantId } from "@/lib/ops/tenant";
import { useRestaurantStore } from "@/lib/store";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  MessageCircle,
  Printer,
  RefreshCw,
  TriangleAlert,
  Users,
} from "lucide-react";

type MonthlyPresenceCell = {
  date: string;
  status:
    | "present"
    | "outside_plan"
    | "absent"
    | "missing_presence"
    | "conflict"
    | "empty";
  plannedMinutes: number;
  code: string;
};

type MonthlyPresenceRow = {
  staffId: string;
  fullName: string;
  departmentId: string | null;
  departmentName: string | null;
  isActive: boolean;
  jobTitle: string | null;
  plannedDays: number;
  presentDays: number;
  absenceDays: number;
  plannedHours: number;
  missingPresenceDays: number;
  extraPresenceDays: number;
  conflictDays: number;
  plannedDates: string[];
  presentDates: string[];
  absentDates: string[];
  missingPresenceDates: string[];
  extraPresenceDates: string[];
  conflictDates: string[];
  dayCells: MonthlyPresenceCell[];
};

type MonthlyPresenceResponse = {
  ok: boolean;
  month: string;
  range: { start: string; end: string };
  monthDays: Array<{ date: string; dayNumber: number; weekday: string }>;
  summary: {
    staffCount: number;
    activeStaffCount: number;
    plannedDays: number;
    presentDays: number;
    absenceDays: number;
    plannedHours: number;
    missingPresenceDays: number;
    extraPresenceDays: number;
    conflictDays: number;
  };
  rows: MonthlyPresenceRow[];
};

function currentMonthISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function cardClass() {
  return "rounded-2xl border border-white/10 bg-white/5";
}

function chipClass(kind: "neutral" | "warn" | "crit" | "ok" | "info") {
  const base =
    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] whitespace-nowrap";
  if (kind === "crit") return `${base} border-rose-400/25 bg-rose-500/10 text-rose-100`;
  if (kind === "warn") return `${base} border-amber-400/25 bg-amber-500/10 text-amber-100`;
  if (kind === "ok") return `${base} border-emerald-400/25 bg-emerald-500/10 text-emerald-100`;
  if (kind === "info") return `${base} border-cyan-400/25 bg-cyan-500/10 text-cyan-100`;
  return `${base} border-white/10 bg-white/5 text-slate-200/85`;
}

function formatDateList(values: string[]) {
  if (!values.length) return "—";
  const first = values
    .slice(0, 4)
    .map((value) => value.slice(8, 10))
    .join(", ");
  return values.length > 4 ? `${first} +${values.length - 4}` : first;
}

function formatHours(hours: number) {
  return Number.isFinite(hours) ? hours.toFixed(1) : "0.0";
}

function cellStyle(status: MonthlyPresenceCell["status"]) {
  if (status === "present") {
    return "border-emerald-300/35 bg-emerald-500/18 text-emerald-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]";
  }
  if (status === "outside_plan") {
    return "border-cyan-300/35 bg-cyan-500/18 text-cyan-50";
  }
  if (status === "absent") {
    return "border-slate-300/20 bg-slate-500/12 text-slate-200";
  }
  if (status === "missing_presence") {
    return "border-amber-300/40 bg-amber-500/18 text-amber-50";
  }
  if (status === "conflict") {
    return "border-rose-300/40 bg-rose-500/18 text-rose-50";
  }
  return "border-white/6 bg-black/5 text-slate-500";
}

function totalCellClass(side: "pres" | "ass" | "manc" | "fp") {
  const base =
    "sticky z-10 border-b border-white/10 bg-[#08141c] px-2 py-3 text-center print:static print:bg-white";
  if (side === "fp") return `${base} right-0`;
  if (side === "manc") return `${base} right-[56px]`;
  if (side === "ass") return `${base} right-[112px]`;
  return `${base} right-[168px]`;
}

function cellTitle(cell: MonthlyPresenceCell) {
  if (cell.status === "present") {
    return `Presente su turno attivo${cell.plannedMinutes > 0 ? ` · ${formatHours(cell.plannedMinutes / 60)}h pianificate` : ""}`;
  }
  if (cell.status === "outside_plan") {
    return "Presenza registrata senza turno attivo";
  }
  if (cell.status === "absent") {
    return "Assenza registrata";
  }
  if (cell.status === "missing_presence") {
    return `Turno attivo senza presenza registrata${cell.plannedMinutes > 0 ? ` · ${formatHours(cell.plannedMinutes / 60)}h pianificate` : ""}`;
  }
  if (cell.status === "conflict") {
    return "Conflitto tra presenza e assenza registrata";
  }
  return "Nessun dato operativo per questo giorno";
}

function buildCsv(data: MonthlyPresenceResponse) {
  const header = [
    "Persona",
    "Reparto",
    "Ore pianificate",
    "Giorni pianificati",
    "Giorni presenti",
    "Giorni assenza",
    "Giorni mancanti",
    "Giorni fuori piano",
    "Conflitti",
    ...data.monthDays.map((day) => `${day.dayNumber} ${day.weekday}`),
  ];

  const rows = data.rows.map((row) => [
    row.fullName,
    row.departmentName || "Senza reparto",
    formatHours(row.plannedHours),
    String(row.plannedDays),
    String(row.presentDays),
    String(row.absenceDays),
    String(row.missingPresenceDays),
    String(row.extraPresenceDays),
    String(row.conflictDays),
    ...row.dayCells.map((cell) =>
      cell.code
        ? `${cell.code}${cell.plannedMinutes > 0 ? ` ${formatHours(cell.plannedMinutes / 60)}h` : ""}`
        : "",
    ),
  ]);

  return [header, ...rows]
    .map((line) =>
      line
        .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
        .join(","),
    )
    .join("\n");
}

function downloadCsv(data: MonthlyPresenceResponse) {
  const blob = new Blob([buildCsv(data)], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `presenze-staff-${data.month}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function buildWhatsappText(data: MonthlyPresenceResponse) {
  const criticalRows = data.rows
    .filter(
      (row) =>
        row.missingPresenceDays > 0 ||
        row.extraPresenceDays > 0 ||
        row.conflictDays > 0,
    )
    .slice(0, 8)
    .map((row) => {
      const parts = [
        row.fullName,
        row.missingPresenceDays > 0 ? `${row.missingPresenceDays} mancanti` : "",
        row.extraPresenceDays > 0 ? `${row.extraPresenceDays} fuori piano` : "",
        row.conflictDays > 0 ? `${row.conflictDays} conflitti` : "",
      ].filter(Boolean);
      return `- ${parts.join(" · ")}`;
    });

  return [
    `Report presenze staff ${data.month}`,
    `Staff: ${data.summary.staffCount}`,
    `Ore pianificate: ${formatHours(data.summary.plannedHours)}`,
    `Presenti: ${data.summary.presentDays}`,
    `Assenze: ${data.summary.absenceDays}`,
    `Mancanti: ${data.summary.missingPresenceDays}`,
    `Fuori piano: ${data.summary.extraPresenceDays}`,
    `Conflitti: ${data.summary.conflictDays}`,
    criticalRows.length ? "" : null,
    criticalRows.length ? "Punti da verificare:" : null,
    ...criticalRows,
  ]
    .filter(Boolean)
    .join("\n");
}

function openWhatsapp(data: MonthlyPresenceResponse) {
  const text = encodeURIComponent(buildWhatsappText(data));
  window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
}

export default function StaffPresenceMonthlyPage() {
  const searchParams = useSearchParams();
  const store: any = useRestaurantStore() as any;
  const storeRestaurantId: string | null =
    store?.restaurantId ??
    store?.restaurant_id ??
    store?.currentRestaurantId ??
    store?.restaurant?.id ??
    null;

  const [tenantId, setTenant] = useState<string | null>(null);
  const [month, setMonth] = useState(searchParams.get("month") || currentMonthISO());
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [data, setData] = useState<MonthlyPresenceResponse | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const localRid = getTenantId() ?? null;
    const rid = storeRestaurantId ?? localRid ?? null;
    setTenant(rid);
    if (storeRestaurantId && storeRestaurantId !== localRid) {
      try {
        setTenantId(storeRestaurantId);
      } catch {
        // ignore
      }
    }
  }, [storeRestaurantId]);

  useEffect(() => {
    if (!tenantId || !month) {
      setLoading(false);
      return;
    }

    const ac = new AbortController();
    setLoading(true);
    setErr(null);

    void fetch(`/api/staff/actual_presence_monthly?month=${encodeURIComponent(month)}`, {
      headers: { "x-tenant-id": tenantId },
      signal: ac.signal,
    })
      .then(async (res) => {
        const payload = (await res.json()) as MonthlyPresenceResponse & {
          reason?: string;
        };
        if (!res.ok || !payload.ok) {
          throw new Error(payload.reason || "report_unavailable");
        }
        setData(payload);
      })
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name === "AbortError") return;
        setErr(error instanceof Error ? error.message : "report_unavailable");
        setData(null);
      })
      .finally(() => setLoading(false));

    return () => ac.abort();
  }, [tenantId, month, refreshKey]);

  const headline = useMemo(() => {
    if (!data) return "Giornaliera mensile staff pronta per controllo, stampa ed export.";
    if (data.summary.conflictDays > 0) {
      return `Nel mese ci sono ${data.summary.conflictDays} giornate da verificare tra presenza e assenza registrata.`;
    }
    if (data.summary.missingPresenceDays > 0) {
      return `Nel mese restano ${data.summary.missingPresenceDays} giornate con turno attivo senza presenza registrata.`;
    }
    if (data.summary.extraPresenceDays > 0) {
      return `Nel mese ci sono ${data.summary.extraPresenceDays} giornate di presenza fuori piano.`;
    }
    return "Presenze, assenze e piano del mese risultano allineati sui dati registrati.";
  }, [data]);

  return (
    <div className="min-h-screen bg-[#06131b] text-white print:bg-white print:text-slate-900">
      <div className="mx-auto max-w-[1900px] px-4 py-6 print:max-w-none print:px-0">
        <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
          <div>
            <Link
              href="/admin/staff/hub"
              className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Staff Hub
            </Link>
            <div className="mt-3 text-[11px] uppercase tracking-[0.16em] text-cyan-100/70">
              Actual Presence Monthly
            </div>
            <h1 className="mt-1 text-2xl font-semibold">
              Giornaliera mensile staff
            </h1>
            <p className="mt-2 max-w-4xl text-sm text-slate-300/80">
              {headline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200">
              <span className="mr-2 text-slate-400">Mese</span>
              <input
                type="month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
                className="bg-transparent outline-none"
              />
            </label>
            <button
              onClick={() => setRefreshKey((value) => value + 1)}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-200 hover:bg-white/10"
            >
              <RefreshCw className="h-4 w-4" />
              Aggiorna
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-200 hover:bg-white/10"
            >
              <Printer className="h-4 w-4" />
              Stampa
            </button>
            <button
              onClick={() => data && downloadCsv(data)}
              disabled={!data}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-200 hover:bg-white/10 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Export
            </button>
            <button
              onClick={() => data && openWhatsapp(data)}
              disabled={!data}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-50 hover:bg-emerald-500/15 disabled:opacity-50"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </button>
          </div>
        </div>

        {tenantId ? null : (
          <div className="mt-4 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4 text-sm text-amber-50">
            Nessun tenant attivo: apri prima il contesto ristorante corretto.
          </div>
        )}

        {err ? (
          <div className="mt-4 rounded-2xl border border-rose-400/25 bg-rose-500/10 p-4 text-sm text-rose-100">
            {err}
          </div>
        ) : null}

        <div className="mt-4 grid gap-3 md:grid-cols-5 print:grid-cols-5">
          <div className={`${cardClass()} p-4`}>
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Users className="h-4 w-4 text-cyan-200" />
              Staff letti
            </div>
            <div className="mt-1 text-xl font-semibold">
              {data?.summary.staffCount ?? "—"}
            </div>
          </div>
          <div className={`${cardClass()} p-4`}>
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-200" />
              Giorni presenza
            </div>
            <div className="mt-1 text-xl font-semibold">
              {data?.summary.presentDays ?? "—"}
            </div>
          </div>
          <div className={`${cardClass()} p-4`}>
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Clock3 className="h-4 w-4 text-cyan-200" />
              Ore pianificate
            </div>
            <div className="mt-1 text-xl font-semibold">
              {data ? formatHours(data.summary.plannedHours) : "—"}
            </div>
          </div>
          <div className={`${cardClass()} p-4`}>
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <TriangleAlert className="h-4 w-4 text-amber-200" />
              Giorni mancanti
            </div>
            <div className="mt-1 text-xl font-semibold">
              {data?.summary.missingPresenceDays ?? "—"}
            </div>
          </div>
          <div className={`${cardClass()} p-4`}>
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <CalendarDays className="h-4 w-4 text-rose-200" />
              Fuori piano / conflitti
            </div>
            <div className="mt-1 text-xl font-semibold">
              {(data?.summary.extraPresenceDays ?? 0) + (data?.summary.conflictDays ?? 0)}
            </div>
          </div>
        </div>

        <div className={`${cardClass()} mt-4 p-4 print:mt-3`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">Legenda giornaliera</div>
              <div className="mt-1 text-xs text-slate-400">
                Riprende la logica del foglio giornaliera: una persona per riga, un giorno per colonna, totali a destra.
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className={chipClass("ok")}>PR presente su turno</span>
              <span className={chipClass("warn")}>MP turno senza presenza</span>
              <span className={chipClass("info")}>FP presente fuori piano</span>
              <span className={chipClass("neutral")}>AS assenza</span>
              <span className={chipClass("crit")}>CF conflitto</span>
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-400">
            Le ore esposte sono ore pianificate da turno attivo. Le ore effettive non vengono ancora calcolate perché il dominio presenze non gestisce ancora l’uscita.
          </div>
        </div>

        <div className={`${cardClass()} mt-4 overflow-visible`}>
          <div className="border-b border-white/10 px-4 py-3 print:hidden">
            <div className="text-sm font-semibold">Tabellino mese</div>
            <div className="mt-1 text-xs text-slate-400">
              Vista pensata per controllo consulente, stampa rapida ed export.
            </div>
          </div>

          {loading ? (
            <div className="p-6 text-sm text-slate-300">Caricamento report…</div>
          ) : !data?.rows.length ? (
            <div className="p-6 text-sm text-slate-300">
              Nessun dato mensile utile da mostrare per questo mese.
            </div>
          ) : (
            <div className="overflow-visible">
              <table className="w-full table-fixed border-separate border-spacing-0 text-sm">
                <thead>
                  <tr className="bg-white/5 text-xs text-slate-300 print:bg-slate-100 print:text-slate-700">
                    <th className="sticky left-0 z-20 w-[208px] border-b border-white/10 bg-[#0b1821] px-3 py-3 text-left print:static print:bg-slate-100">
                      Persona
                    </th>
                    <th className="sticky left-[208px] z-20 w-[116px] border-b border-white/10 bg-[#0b1821] px-3 py-3 text-left print:static print:bg-slate-100">
                      Reparto
                    </th>
                    {data.monthDays.map((day) => (
                      <th
                        key={day.date}
                        className="w-[38px] border-b border-white/10 px-0.5 py-2 text-center print:w-[26px]"
                      >
                        <div className="font-semibold text-white print:text-slate-800">
                          {String(day.dayNumber).padStart(2, "0")}
                        </div>
                        <div className="mt-0.5 lowercase text-[10px] text-slate-400 print:text-slate-500">
                          {day.weekday.slice(0, 3)}
                        </div>
                      </th>
                    ))}
                    <th className="sticky right-[224px] z-20 w-[72px] border-b border-white/10 bg-[#0b1821] px-2 py-3 text-center print:static print:bg-slate-100">
                      Ore
                    </th>
                    <th className="sticky right-[168px] z-20 w-[56px] border-b border-white/10 bg-[#0b1821] px-2 py-3 text-center print:static print:bg-slate-100">
                      Pres.
                    </th>
                    <th className="sticky right-[112px] z-20 w-[56px] border-b border-white/10 bg-[#0b1821] px-2 py-3 text-center print:static print:bg-slate-100">
                      Ass.
                    </th>
                    <th className="sticky right-[56px] z-20 w-[56px] border-b border-white/10 bg-[#0b1821] px-2 py-3 text-center print:static print:bg-slate-100">
                      Manc.
                    </th>
                    <th className="sticky right-0 z-20 w-[56px] border-b border-white/10 bg-[#0b1821] px-2 py-3 text-center print:static print:bg-slate-100">
                      F.P.
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => (
                    <tr
                      key={row.staffId}
                      className="odd:bg-white/[0.03] print:odd:bg-transparent"
                    >
                      <td className="sticky left-0 z-10 border-b border-white/10 bg-[#08141c] px-3 py-3 align-top print:static print:bg-white">
                        <div className="font-medium text-white print:text-slate-900">
                          {row.fullName}
                        </div>
                        <div className="mt-1 text-xs text-slate-400">
                          {row.jobTitle || "Staff"}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1 print:hidden">
                          {row.conflictDays > 0 ? (
                            <span className={chipClass("crit")}>
                              {row.conflictDays} conflitti
                            </span>
                          ) : null}
                          {row.missingPresenceDays > 0 ? (
                            <span className={chipClass("warn")}>
                              {row.missingPresenceDays} mancanti
                            </span>
                          ) : null}
                          {row.extraPresenceDays > 0 ? (
                            <span className={chipClass("info")}>
                              {row.extraPresenceDays} fuori piano
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="sticky left-[208px] z-10 border-b border-white/10 bg-[#08141c] px-3 py-3 align-top text-slate-300 print:static print:bg-white print:text-slate-700">
                        <div>{row.departmentName || "Senza reparto"}</div>
                        <div className="mt-2 text-[11px] text-slate-400 print:text-slate-500">
                          Manc: {formatDateList(row.missingPresenceDates)}
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400 print:text-slate-500">
                          F.P.: {formatDateList(row.extraPresenceDates)}
                        </div>
                      </td>
                      {row.dayCells.map((cell) => (
                        <td
                          key={`${row.staffId}:${cell.date}`}
                          title={cellTitle(cell)}
                          className="border-b border-white/10 px-0.5 py-2 text-center align-top"
                        >
                          <div
                            className={`mx-auto flex min-h-[32px] w-[34px] flex-col items-center justify-center rounded-md border text-[9px] font-semibold leading-none ${cellStyle(
                              cell.status,
                            )} print:min-h-[24px] print:w-[22px]`}
                          >
                            <span>{cell.code || "·"}</span>
                            {cell.plannedMinutes > 0 ? (
                              <span className="mt-0.5 text-[8px] font-normal opacity-75">
                                {formatHours(cell.plannedMinutes / 60)}
                              </span>
                            ) : null}
                          </div>
                        </td>
                      ))}
                      <td className="sticky right-[224px] z-10 border-b border-white/10 bg-[#08141c] px-2 py-3 text-center font-medium print:static print:bg-white">
                        {formatHours(row.plannedHours)}
                      </td>
                      <td className={totalCellClass("pres")}>
                        {row.presentDays}
                      </td>
                      <td className={totalCellClass("ass")}>
                        {row.absenceDays}
                      </td>
                      <td className={totalCellClass("manc")}>
                        {row.missingPresenceDays}
                      </td>
                      <td className={totalCellClass("fp")}>
                        {row.extraPresenceDays}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
