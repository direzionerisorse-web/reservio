"use client";

import { Send, Link2 } from "lucide-react";

export type HaccpDispatchScope =
  | "opening_checklist"
  | "closing_checklist"
  | "temperature_check"
  | "generic";

export type OpsDepartmentRow = {
  id: string;
  restaurant_id: string;
  name: string;
  is_active: boolean;
};

export type StaffPersonRow = {
  id: string;
  restaurant_id: string;
  department_id: string | null;
  full_name: string | null;
  phone: string | null;
};

export type HaccpChecklistRunRow = {
  id: string;
  restaurant_id: string;
  checklist_id: string;
  run_date: string;
  status: "open" | "completed" | "cancelled";
  completed_at: string | null;
  completed_by: string | null;
};

export type HaccpDispatchDraft = {
  departmentId: string;
  staffId: string;
  phone: string;
  scope: HaccpDispatchScope;
  notesForDepartment: string;
  followupRequested: boolean;
  overrideRequested: boolean;
};

export type DispatchApiSuccess = {
  ok: true;
  delivery?: {
    id?: string | null;
    dispatch_url?: string | null;
    dispatch_token_expires_at?: string | null;
    status?: string | null;
    phone?: string | null;
    sent_at?: string | null;
    meta?: Record<string, unknown> | null;
  } | null;
  memory?: {
    saved?: boolean;
    warning?: string | null;
  } | null;
};

type Props = {
  restaurantId: string | null | undefined;
  departments: OpsDepartmentRow[];
  filteredStaffPeople: StaffPersonRow[];
  dispatchDraft: HaccpDispatchDraft;
  dispatchBusy: boolean;
  dispatchError: string | null;
  dispatchSuccess: string | null;
  selectedDispatchScopeLabel: string;
  lastDispatchResult: DispatchApiSuccess["delivery"] | null;
  openingRunId: string | null;
  closingRunId: string | null;
  onDispatchDraftChangeAction: (
    updater: (prev: HaccpDispatchDraft) => HaccpDispatchDraft,
  ) => void;
  onCreateDispatchAction: () => Promise<void> | void;
};

function scopeNeedsChecklistRun(scope: HaccpDispatchScope) {
  return scope === "opening_checklist" || scope === "closing_checklist";
}

function missingChecklistMessage(scope: HaccpDispatchScope) {
  if (scope === "opening_checklist") {
    return "Per inviare la checklist apertura al reparto, prima devi avviare la checklist apertura del giorno.";
  }
  if (scope === "closing_checklist") {
    return "Per inviare la checklist chiusura al reparto, prima devi avviare la checklist chiusura del giorno.";
  }
  return null;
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

export default function HaccpDispatchCard({
  restaurantId,
  departments,
  filteredStaffPeople,
  dispatchDraft,
  dispatchBusy,
  dispatchError,
  dispatchSuccess,
  selectedDispatchScopeLabel,
  lastDispatchResult,
  openingRunId,
  closingRunId,
  onDispatchDraftChangeAction,
  onCreateDispatchAction,
}: Props) {
  const activeChecklistRunId =
    dispatchDraft.scope === "opening_checklist"
      ? openingRunId
      : dispatchDraft.scope === "closing_checklist"
        ? closingRunId
        : null;

  const needsChecklistRun = scopeNeedsChecklistRun(dispatchDraft.scope);
  const missingChecklistRun = needsChecklistRun && !activeChecklistRunId;
  const checklistHelpMessage = missingChecklistMessage(dispatchDraft.scope);

  const createDisabled =
    dispatchBusy ||
    !restaurantId ||
    missingChecklistRun ||
    !dispatchDraft.departmentId ||
    !dispatchDraft.staffId;

  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-emerald-500/20 backdrop-blur">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300">
          <Send className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-white">Invio controllo reparto</h2>
            <span className="rounded-full border border-emerald-400/20 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200">
              Reparto-first
            </span>
          </div>
          <p className="mt-1 text-sm text-white/60">
            Crea un link HACCP operativo per il reparto selezionato, sul giorno di lavoro attuale.
          </p>
        </div>
      </div>

      {dispatchError ? (
        <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
          {dispatchError}
        </div>
      ) : null}

      {dispatchSuccess ? (
        <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100">
          {dispatchSuccess}
        </div>
      ) : null}

      {missingChecklistRun && checklistHelpMessage ? (
        <div className="mt-4 rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4 text-sm text-amber-100">
          {checklistHelpMessage}
        </div>
      ) : null}

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <label className="text-sm font-semibold text-white">Reparto destinatario</label>
          <select
            value={dispatchDraft.departmentId}
            onChange={(e) =>
              onDispatchDraftChangeAction((prev) => ({
                ...prev,
                departmentId: e.target.value,
              }))
            }
            className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none"
          >
            <option value="">Seleziona reparto</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
          <div className="mt-2 text-xs text-white/45">
            Reparti letti automaticamente dalla configurazione operativa.
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <label className="text-sm font-semibold text-white">Persona incaricata</label>
          <select
            value={dispatchDraft.staffId}
            onChange={(e) => {
              const nextStaffId = e.target.value;
              const nextStaff = filteredStaffPeople.find((row) => row.id === nextStaffId) ?? null;
              onDispatchDraftChangeAction((prev) => ({
                ...prev,
                staffId: nextStaffId,
                phone: nextStaff?.phone ?? "",
              }));
            }}
            className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none"
          >
            <option value="">
              {dispatchDraft.departmentId ? "Seleziona persona" : "Prima scegli il reparto"}
            </option>
            {filteredStaffPeople.map((staff) => (
              <option key={staff.id} value={staff.id}>
                {staff.full_name?.trim() || "Persona reparto"}
              </option>
            ))}
          </select>
          <div className="mt-2 text-xs text-white/45">
            Il personale viene filtrato in automatico sul reparto scelto.
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <label className="text-sm font-semibold text-white">Tipo controllo</label>
          <select
            value={dispatchDraft.scope}
            onChange={(e) =>
              onDispatchDraftChangeAction((prev) => ({
                ...prev,
                scope: e.target.value as HaccpDispatchScope,
              }))
            }
            className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none"
          >
            <option value="generic">Controllo HACCP</option>
            <option value="opening_checklist">Checklist apertura</option>
            <option value="closing_checklist">Checklist chiusura</option>
            <option value="temperature_check">Controllo temperature</option>
          </select>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <label className="text-sm font-semibold text-white">Telefono (facoltativo)</label>
          <input
            value={dispatchDraft.phone}
            onChange={(e) =>
              onDispatchDraftChangeAction((prev) => ({
                ...prev,
                phone: e.target.value,
              }))
            }
            placeholder="Usa il numero della persona o inseriscine uno"
            className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
          />
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4">
        <label className="text-sm font-semibold text-white">Messaggio operativo per il reparto</label>
        <textarea
          value={dispatchDraft.notesForDepartment}
          onChange={(e) =>
            onDispatchDraftChangeAction((prev) => ({
              ...prev,
              notesForDepartment: e.target.value,
            }))
          }
          placeholder="Es. Compilare prima dell'inizio servizio e segnalare subito eventuali anomalie."
          className="mt-3 min-h-[110px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-4">
          <input
            type="checkbox"
            checked={dispatchDraft.followupRequested}
            onChange={(e) =>
              onDispatchDraftChangeAction((prev) => ({
                ...prev,
                followupRequested: e.target.checked,
              }))
            }
            className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-emerald-400"
          />
          <div>
            <div className="text-sm font-semibold text-white">Follow-up atteso</div>
            <div className="mt-1 text-xs text-white/55">
              Usa questa opzione se il controllo può richiedere una ripresa o verifica successiva.
            </div>
          </div>
        </label>

        <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-4">
          <input
            type="checkbox"
            checked={dispatchDraft.overrideRequested}
            onChange={(e) =>
              onDispatchDraftChangeAction((prev) => ({
                ...prev,
                overrideRequested: e.target.checked,
              }))
            }
            className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-emerald-400"
          />
          <div>
            <div className="text-sm font-semibold text-white">Presa in carico responsabile</div>
            <div className="mt-1 text-xs text-white/55">
              Attiva se vuoi forzare una risposta più esplicita su eventuale escalation responsabile.
            </div>
          </div>
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-white/50">
          Scope selezionato:{" "}
          <span className="font-medium text-white/80">{selectedDispatchScopeLabel}</span>
          {needsChecklistRun ? (
            <span className="ml-2 text-white/50">
              · {activeChecklistRunId ? "Checklist del giorno pronta" : "Checklist del giorno non ancora avviata"}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => void onCreateDispatchAction()}
          disabled={createDisabled}
          className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {dispatchBusy ? "Creazione link..." : "Crea link reparto HACCP"}
        </button>
      </div>

      {lastDispatchResult?.dispatch_url ? (
        <div className="mt-5 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-4">
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-cyan-100">
            <Link2 className="h-4 w-4" />
            Ultimo link creato in questa sessione
          </div>
          <div className="mt-2 break-all text-sm text-cyan-50/90">
            {lastDispatchResult.dispatch_url}
          </div>
          <div className="mt-2 text-xs text-cyan-50/75">
            Scadenza: {fmtDateTime(lastDispatchResult.dispatch_token_expires_at ?? null)}
          </div>
        </div>
      ) : null}
    </section>
  );
}