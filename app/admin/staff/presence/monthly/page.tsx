"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getTenantId, setTenantId } from "@/lib/ops/tenant";
import { useRestaurantStore } from "@/lib/store";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import {
  ArrowLeft,
  Download,
  MessageCircle,
  Printer,
  RefreshCw,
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
  presentDays: number;
  plannedHours: number;
  dayCells: MonthlyPresenceCell[];
};

type MonthlyPresenceResponse = {
  ok: boolean;
  month: string;
  range: { start: string; end: string };
  monthDays: Array<{ date: string; dayNumber: number; weekday: string }>;
  summary: {
    staffCount: number;
    presentDays: number;
    plannedHours: number;
  };
  rows: MonthlyPresenceRow[];
};

function currentMonthISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function chipClass(kind: "neutral" | "warn" | "crit" | "ok" | "info") {
  const base =
    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] whitespace-nowrap";
  if (kind === "crit") return `${base} border-rose-200 bg-rose-50 text-rose-700`;
  if (kind === "warn") return `${base} border-amber-200 bg-amber-50 text-amber-700`;
  if (kind === "ok") return `${base} border-emerald-200 bg-emerald-50 text-emerald-700`;
  if (kind === "info") return `${base} border-sky-200 bg-sky-50 text-sky-700`;
  return `${base} border-slate-200 bg-slate-50 text-slate-600`;
}

function formatHours(hours: number) {
  return Number.isFinite(hours) ? hours.toFixed(1) : "0.0";
}

function cellStyle(status: MonthlyPresenceCell["status"]) {
  if (status === "present") {
    return "border-emerald-200 bg-emerald-200/90 text-emerald-950";
  }
  if (status === "outside_plan") {
    return "border-sky-200 bg-sky-200/90 text-sky-950";
  }
  if (status === "absent") {
    return "border-rose-200 bg-rose-200/90 text-rose-950";
  }
  if (status === "missing_presence") {
    return "border-amber-200 bg-amber-200/90 text-amber-950";
  }
  return "border-white/20 bg-slate-950/45 text-transparent print:border-slate-300 print:bg-white";
}

function totalCellClass(side: "hours" | "presence") {
  const base =
    "sticky z-10 border-b border-slate-200 bg-white px-2 py-3 text-center print:static";
  if (side === "presence") return `${base} right-0`;
  return `${base} right-[48px]`;
}

function cellTitle(cell: MonthlyPresenceCell) {
  if (cell.status === "present") {
    return `Presenza registrata${cell.plannedMinutes > 0 ? ` · ${formatHours(cell.plannedMinutes / 60)}h pianificate` : ""}`;
  }
  if (cell.status === "outside_plan") {
    return "Ferie / permesso";
  }
  if (cell.status === "absent") {
    return "Assenza";
  }
  if (cell.status === "missing_presence") {
    return "Malattia / infortunio";
  }
  return "Nessun dato operativo per questo giorno";
}

function buildCsv(data: MonthlyPresenceResponse) {
  const header = [
    "Persona",
    "Reparto",
    "Ore pianificate",
    "Giorni presenti",
    ...data.monthDays.map((day) => `${day.dayNumber} ${day.weekday}`),
  ];

  const rows = data.rows.map((row) => [
    row.fullName,
    row.departmentName || "Senza reparto",
    formatHours(row.plannedHours),
    String(row.presentDays),
    ...row.dayCells.map((cell) => (cell.code ? cell.code : "")),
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

async function withExportMode<T>(run: () => Promise<T> | T) {
  document.body.classList.add("wepax-export-mode");
  await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));

  try {
    return await run();
  } finally {
    document.body.classList.remove("wepax-export-mode");
  }
}

function printWithExportMode() {
  document.body.classList.add("wepax-export-mode");

  const cleanup = () => {
    document.body.classList.remove("wepax-export-mode");
    window.removeEventListener("afterprint", cleanup);
  };

  window.addEventListener("afterprint", cleanup, { once: true });
  window.print();
  window.setTimeout(cleanup, 1200);
}

async function buildPdfBlob(node: HTMLElement) {
  const canvas = await withExportMode(() =>
    html2canvas(node, {
      backgroundColor: "#ffffff",
      scale: 2,
      useCORS: true,
      ignoreElements: (element) => {
        const el = element as HTMLElement;
        const aria = el.getAttribute("aria-label") || "";
        const title = el.getAttribute("title") || "";
        return (
          aria.includes("Nora") ||
          aria.includes("Apri Nora") ||
          title.includes("Nora") ||
          !!el.closest('[aria-label="Apri Nora"]') ||
          !!el.closest("[data-wepax-assistant]") ||
          !!el.closest("[data-wepax-assistant-trigger]")
        );
      },
    }),
  );
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 8;
  const usableWidth = pageWidth - margin * 2;
  const usableHeight = pageHeight - margin * 2;
  const imgData = canvas.toDataURL("image/png");
  const imgHeight = (canvas.height * usableWidth) / canvas.width;

  let heightLeft = imgHeight;
  let position = margin;

  pdf.addImage(imgData, "PNG", margin, position, usableWidth, imgHeight);
  heightLeft -= usableHeight;

  while (heightLeft > 0) {
    position = heightLeft - imgHeight + margin;
    pdf.addPage();
    pdf.addImage(imgData, "PNG", margin, position, usableWidth, imgHeight);
    heightLeft -= usableHeight;
  }

  return pdf.output("blob");
}

async function downloadPdf(node: HTMLElement, month: string) {
  const blob = await buildPdfBlob(node);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `presenze-staff-${month}.pdf`;
  link.click();
  URL.revokeObjectURL(url);
  return new File([blob], `presenze-staff-${month}.pdf`, {
    type: "application/pdf",
  });
}

async function shareWhatsappFromPdf(node: HTMLElement, month: string) {
  const nav = navigator as Navigator & {
    canShare?: (data: { files?: File[] }) => boolean;
    share?: (data: { files?: File[]; title?: string; text?: string }) => Promise<void>;
  };
  const text = encodeURIComponent(
    `Report presenze staff ${month} pronto. Il PDF e stato scaricato sul dispositivo per l'invio.`,
  );
  const shareUrl = `https://api.whatsapp.com/send?text=${text}`;
  const canAttemptNativeShare =
    typeof nav.share === "function" && typeof nav.canShare === "function";
  const popup = canAttemptNativeShare
    ? null
    : typeof window !== "undefined"
      ? window.open(shareUrl, "_blank", "noopener,noreferrer")
      : null;

  const file = await downloadPdf(node, month);

  if (nav.share && nav.canShare?.({ files: [file] })) {
    if (popup && !popup.closed) popup.close();
    await nav.share({
      files: [file],
      title: `Report presenze staff ${month}`,
      text: `Report presenze staff ${month}`,
    });
    return;
  }

  if (popup && !popup.closed) return;
  window.open(shareUrl, "_blank", "noopener,noreferrer");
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
  const [busyAction, setBusyAction] = useState<"pdf" | "whatsapp" | null>(null);
  const reportRef = useRef<HTMLDivElement | null>(null);
  const exportRef = useRef<HTMLDivElement | null>(null);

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
    if (!data) return "Foglio mensile semplice da consulente, pronto per stampa ed export.";
    return `Totale presenze ${data.summary.presentDays} · totale ore pianificate ${formatHours(data.summary.plannedHours)}.`;
  }, [data]);

  return (
    <div className="min-h-screen bg-[#06131b] text-white print:bg-white print:text-slate-900">
      <style jsx global>{`
        .monthly-export-print {
          display: none;
        }
        @media print {
          @page {
            size: A4 landscape;
            margin: 8mm;
          }
          .monthly-live {
            display: none !important;
          }
          .monthly-export-print {
            display: block !important;
          }
        }
      `}</style>
      <div className="mx-auto max-w-[1880px] px-4 py-6 print:max-w-none print:px-0">
        <div className="monthly-live flex flex-wrap items-start justify-between gap-4 print:hidden">
          <div>
            <Link
              href="/admin/staff/hub"
              className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Staff Hub
            </Link>
            <h1 className="mt-1 text-2xl font-semibold">Report presenze staff</h1>
            <p className="mt-2 max-w-4xl text-sm text-slate-300/80">{headline}</p>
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
              onClick={printWithExportMode}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-200 hover:bg-white/10"
            >
              <Printer className="h-4 w-4" />
              Stampa
            </button>
            <button
              onClick={async () => {
                if (!exportRef.current || !data) return;
                setBusyAction("pdf");
                try {
                  await downloadPdf(exportRef.current, data.month);
                } finally {
                  setBusyAction(null);
                }
              }}
              disabled={!data || busyAction != null}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-200 hover:bg-white/10 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              PDF
            </button>
            <button
              onClick={() => data && downloadCsv(data)}
              disabled={!data}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-200 hover:bg-white/10 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button
              onClick={async () => {
                if (!exportRef.current || !data) return;
                setBusyAction("whatsapp");
                try {
                  await shareWhatsappFromPdf(exportRef.current, data.month);
                } finally {
                  setBusyAction(null);
                }
              }}
              disabled={!data || busyAction != null}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </button>
          </div>
        </div>

        {tenantId ? null : (
          <div className="monthly-live mt-4 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4 text-sm text-amber-50">
            Nessun tenant attivo: apri prima il contesto ristorante corretto.
          </div>
        )}

        {err ? (
          <div className="monthly-live mt-4 rounded-2xl border border-rose-400/25 bg-rose-500/10 p-4 text-sm text-rose-100">
            {err}
          </div>
        ) : null}

        <div className="monthly-live mt-4 rounded-2xl border border-white/10 bg-white/5 p-4 print:mt-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">Legenda</div>
              <div className="mt-1 text-xs text-slate-400">
                Sigle semplici per il foglio mensile del consulente.
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className={chipClass("ok")}>P presenza</span>
              <span className={chipClass("info")}>F ferie</span>
              <span className={chipClass("crit")}>A assente</span>
              <span className={chipClass("warn")}>M malattia</span>
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-400">
            Totale ore = ore pianificate del mese. Il PDF e ottimizzato per A4 orizzontale.
          </div>
        </div>

        <div
          ref={reportRef}
          className="monthly-live mt-4 overflow-visible rounded-2xl border border-white/10 bg-white/5 print:hidden"
        >
          <div className="border-b border-white/10 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-base font-semibold">Report presenze staff</div>
                <div className="mt-1 text-xs text-slate-400">
                  {month} · Totale presenze {data?.summary.presentDays ?? "—"} · Totale ore{" "}
                  {data ? formatHours(data.summary.plannedHours) : "—"}
                </div>
              </div>
              <div className="text-right text-xs text-slate-400">
                <div>Mese</div>
                <div className="mt-1 font-semibold text-white">{month}</div>
              </div>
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
                  <tr className="bg-white/5 text-xs text-slate-300">
                    <th className="sticky left-0 z-20 w-[220px] border-b border-white/10 bg-[#08141c] px-3 py-3 text-left">
                      Persona
                    </th>
                    <th className="sticky left-[220px] z-20 w-[110px] border-b border-white/10 bg-[#08141c] px-3 py-3 text-left">
                      Reparto
                    </th>
                    {data.monthDays.map((day) => (
                      <th
                        key={day.date}
                        className="w-[28px] border-b border-white/10 px-0 py-2 text-center"
                      >
                        <div className="font-semibold text-white">
                          {String(day.dayNumber).padStart(2, "0")}
                        </div>
                        <div className="mt-0.5 lowercase text-[9px] text-slate-400">
                          {day.weekday.slice(0, 1)}
                        </div>
                      </th>
                    ))}
                    <th className="sticky right-[48px] z-20 w-[72px] border-b border-white/10 bg-[#08141c] px-2 py-3 text-center">
                      Tot. ore
                    </th>
                    <th className="sticky right-0 z-20 w-[48px] border-b border-white/10 bg-[#08141c] px-2 py-3 text-center">
                      Tot. P
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => (
                    <tr
                      key={row.staffId}
                      className="odd:bg-white/[0.03]"
                    >
                      <td className="sticky left-0 z-10 border-b border-white/10 bg-[#08141c] px-3 py-3 align-top">
                        <div className="font-medium text-white">
                          {row.fullName}
                        </div>
                        <div className="mt-1 text-xs text-slate-400">
                          {row.jobTitle || "Staff"}
                        </div>
                      </td>
                      <td className="sticky left-[220px] z-10 border-b border-white/10 bg-[#08141c] px-3 py-3 align-top text-slate-300">
                        <div>{row.departmentName || "Senza reparto"}</div>
                      </td>
                      {row.dayCells.map((cell) => (
                        <td
                          key={`${row.staffId}:${cell.date}`}
                          title={cellTitle(cell)}
                          className="border-b border-white/10 px-0 py-1.5 text-center align-top"
                        >
                          <div
                            className={`mx-auto flex min-h-[24px] w-[22px] items-center justify-center rounded-[6px] border text-[10px] font-semibold leading-none ${cellStyle(
                              cell.status,
                            )}`}
                          >
                            <span>{cell.code || ""}</span>
                          </div>
                        </td>
                      ))}
                      <td className="sticky right-[48px] z-10 border-b border-white/10 bg-[#08141c] px-2 py-3 text-center">
                        {formatHours(row.plannedHours)}
                      </td>
                      <td className="sticky right-0 z-10 border-b border-white/10 bg-[#08141c] px-2 py-3 text-center">
                        {row.presentDays}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div
          ref={exportRef}
          className="monthly-export-print fixed -left-[200vw] top-0 w-[1600px] bg-white p-6 text-slate-900 print:static print:left-auto print:top-auto print:w-auto print:p-0"
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-4 print:mt-0">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">Legenda</div>
                <div className="mt-1 text-xs text-slate-500">
                  Sigle semplici per il foglio mensile del consulente.
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className={chipClass("ok")}>P presenza</span>
                <span className={chipClass("info")}>F ferie</span>
                <span className={chipClass("crit")}>A assente</span>
                <span className={chipClass("warn")}>M malattia</span>
              </div>
            </div>
            <div className="mt-3 text-xs text-slate-500">
              Totale ore = ore pianificate del mese. Il PDF e ottimizzato per A4 orizzontale.
            </div>
          </div>
          <div className="mt-4 overflow-visible rounded-2xl border border-slate-200 bg-white print:mt-0 print:rounded-none print:border-0">
            <div className="border-b border-slate-200 px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-base font-semibold">Report presenze staff</div>
                  <div className="mt-1 text-xs text-slate-500">
                    {month} · Totale presenze {data?.summary.presentDays ?? "—"} · Totale ore{" "}
                    {data ? formatHours(data.summary.plannedHours) : "—"}
                  </div>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <div>Mese</div>
                  <div className="mt-1 font-semibold text-slate-700">{month}</div>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="p-6 text-sm text-slate-600">Caricamento report…</div>
            ) : !data?.rows.length ? (
              <div className="p-6 text-sm text-slate-600">
                Nessun dato mensile utile da mostrare per questo mese.
              </div>
            ) : (
              <div className="overflow-visible">
                <table className="w-full table-fixed border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-xs text-slate-600 print:bg-slate-100 print:text-slate-700">
                      <th className="sticky left-0 z-20 w-[220px] border-b border-slate-200 bg-white px-3 py-3 text-left print:static print:bg-slate-100">
                        Persona
                      </th>
                      <th className="sticky left-[220px] z-20 w-[110px] border-b border-slate-200 bg-white px-3 py-3 text-left print:static print:bg-slate-100">
                        Reparto
                      </th>
                      {data.monthDays.map((day) => (
                        <th
                          key={`print:${day.date}`}
                          className="w-[28px] border-b border-slate-200 px-0 py-2 text-center print:w-[24px]"
                        >
                          <div className="font-semibold text-slate-700 print:text-slate-800">
                            {String(day.dayNumber).padStart(2, "0")}
                          </div>
                          <div className="mt-0.5 lowercase text-[9px] text-slate-400 print:text-slate-500">
                            {day.weekday.slice(0, 1)}
                          </div>
                        </th>
                      ))}
                      <th className="sticky right-[48px] z-20 w-[72px] border-b border-slate-200 bg-white px-2 py-3 text-center print:static print:bg-slate-100">
                        Tot. ore
                      </th>
                      <th className="sticky right-0 z-20 w-[48px] border-b border-slate-200 bg-white px-2 py-3 text-center print:static print:bg-slate-100">
                        Tot. P
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.map((row) => (
                      <tr
                        key={`print:${row.staffId}`}
                        className="odd:bg-slate-50/40 print:odd:bg-transparent"
                      >
                        <td className="sticky left-0 z-10 border-b border-slate-200 bg-white px-3 py-3 align-top print:static print:bg-white">
                          <div className="font-medium text-slate-900 print:text-slate-900">
                            {row.fullName}
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            {row.jobTitle || "Staff"}
                          </div>
                        </td>
                        <td className="sticky left-[220px] z-10 border-b border-slate-200 bg-white px-3 py-3 align-top text-slate-600 print:static print:bg-white print:text-slate-700">
                          <div>{row.departmentName || "Senza reparto"}</div>
                        </td>
                        {row.dayCells.map((cell) => (
                          <td
                            key={`print:${row.staffId}:${cell.date}`}
                            title={cellTitle(cell)}
                            className="border-b border-slate-200 px-0 py-1.5 text-center align-top"
                          >
                            <div
                              className={`mx-auto flex min-h-[24px] w-[22px] items-center justify-center rounded-[6px] border text-[10px] font-semibold leading-none ${cellStyle(
                                cell.status,
                              )} print:min-h-[20px] print:w-[18px]`}
                            >
                              <span>{cell.code || ""}</span>
                            </div>
                          </td>
                        ))}
                        <td className={totalCellClass("hours")}>
                          {formatHours(row.plannedHours)}
                        </td>
                        <td className={totalCellClass("presence")}>
                          {row.presentDays}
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
    </div>
  );
}
