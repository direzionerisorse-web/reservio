"use client";

import { Building2, Clock3, Link2, User } from "lucide-react";

type HaccpDeliveryRow = {
  id: string;
  restaurant_id: string;
  department_id: string;
  staff_id: string | null;
  phone: string | null;
  status: string;
  opened_at: string | null;
  sent_at: string | null;
  submitted_at: string | null;
  dispatch_token_expires_at: string | null;
  meta: Record<string, unknown>;
  created_at: string | null;
  updated_at: string | null;
};

type HaccpRecentDispatchesCardProps = {
  recentDispatches: HaccpDeliveryRow[];
  departmentNameById: Record<string, string>;
  staffNameById: Record<string, string>;
};

function pillClasses(tone: "slate" | "amber" | "emerald" | "rose" | "sky") {
  switch (tone) {
    case "amber":
      return "border-amber-400/20 bg-amber-500/15 text-amber-200";
    case "emerald":
      return "border-emerald-400/20 bg-emerald-500/15 text-emerald-200";
    case "rose":
      return "border-rose-400/20 bg-rose-500/15 text-rose-200";
    case "sky":
      return "border-sky-400/20 bg-sky-500/15 text-sky-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function asTrimmedString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function haccpDeliveryStatusLabel(status: string | null | undefined) {
  const s = String(status || "").trim().toLowerCase();
  if (s === "submitted") return "Compilato";
  if (s === "opened") return "Aperto";
  if (s === "sent_manual") return "Inviato";
  if (s === "failed") return "Da verificare";
  return "Bozza";
}

function fmtDateTime(dateISO?: string | null) {
  if (!dateISO) return "—";
  const d = new Date(dateISO);
  if (Number.isNaN(d.getTime())) return String(dateISO);
  return d.toLocaleString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getDispatchScopeLabel(meta: Record<string, unknown>) {
  const dispatch = isPlainObject(meta.dispatch) ? meta.dispatch : null;
  return asTrimmedString(dispatch?.haccp_scope_label) || asTrimmedString(dispatch?.title);
}

function getDispatchUrl(meta: Record<string, unknown>) {
  const dispatch = isPlainObject(meta.dispatch) ? meta.dispatch : null;
  return asTrimmedString(dispatch?.url);
}

export default function HaccpRecentDispatchesCard({
  recentDispatches,
  departmentNameById,
  staffNameById,
}: HaccpRecentDispatchesCardProps) {
  const latestDispatch = recentDispatches[0] ?? null;

  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
          <Clock3 className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-white">Ultimi invii reparto del giorno</h2>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("sky")}`}
            >
              Stato invio
            </span>
          </div>
          <p className="mt-1 text-sm text-white/60">
            Lettura rapida di invio, apertura e compilazione sui link HACCP del giorno selezionato.
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {recentDispatches.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70">
            Nessun link reparto HACCP trovato per il giorno selezionato.
          </div>
        ) : (
          recentDispatches.map((delivery) => {
            const scopeLabel = getDispatchScopeLabel(delivery.meta) || "Controllo HACCP";
            const dispatchUrl = getDispatchUrl(delivery.meta);
            const departmentName = departmentNameById[delivery.department_id] || "Reparto";
            const staffName =
              (delivery.staff_id ? staffNameById[delivery.staff_id] : null) || "Incaricato";
            const statusLabel = haccpDeliveryStatusLabel(delivery.status);

            return (
              <div
                key={delivery.id}
                className="rounded-2xl border border-white/10 bg-black/20 p-4"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="text-sm font-semibold text-white">{scopeLabel}</div>
                      <span
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                          delivery.status === "submitted"
                            ? pillClasses("emerald")
                            : delivery.status === "opened"
                              ? pillClasses("sky")
                              : pillClasses("slate")
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-white/55">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5" />
                        {departmentName}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3.5 w-3.5" />
                        {staffName}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-white/60 sm:grid-cols-2">
                      <div>Inviato: {fmtDateTime(delivery.sent_at)}</div>
                      <div>Prima apertura: {fmtDateTime(delivery.opened_at)}</div>
                      <div>Compilato: {fmtDateTime(delivery.submitted_at)}</div>
                      <div>Scadenza: {fmtDateTime(delivery.dispatch_token_expires_at)}</div>
                    </div>
                  </div>

                  {dispatchUrl ? (
                    <a
                      href={dispatchUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
                    >
                      <Link2 className="h-4 w-4" />
                      Apri link reparto
                    </a>
                  ) : null}
                </div>
              </div>
            );
          })
        )}

        {latestDispatch ? (
          <div className="rounded-2xl border border-emerald-400/15 bg-emerald-500/5 p-4 text-sm text-emerald-100/90">
            Ultimo stato vivo del giorno:{" "}
            <span className="font-semibold">{haccpDeliveryStatusLabel(latestDispatch.status)}</span>
            {" · "}
            {departmentNameById[latestDispatch.department_id] || "Reparto"}
          </div>
        ) : null}
      </div>
    </section>
  );
}