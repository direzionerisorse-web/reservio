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

function pillClasses(tone: "emerald" | "sky" | "slate" | "amber" | "rose") {
  switch (tone) {
    case "emerald":
      return "border-emerald-400/20 bg-emerald-500/15 text-emerald-200";
    case "sky":
      return "border-sky-400/20 bg-sky-500/15 text-sky-200";
    case "amber":
      return "border-amber-400/20 bg-amber-500/15 text-amber-200";
    case "rose":
      return "border-rose-400/20 bg-rose-500/15 text-rose-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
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
    <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-emerald-500/20 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300 print:bg-slate-100 print:text-slate-700">
          <Send className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-white print:text-slate-950">
              Invio controllo reparto
            </h2>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses("emerald")}`}
            >
              Reparto-first
            </span>
          </div>
          <p className="mt-1 text-sm text-white/60 print:text-slate-600">
            Seleziona reparto, incaricato e tipo controllo. Poi genera il link operativo del giorno.
          </p>
        </div>
      </div>

      {dispatchError ? (
        <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100 print:border-slate-300 print:bg-white print:text-slate-800">
          {dispatchError}
        </div>
      ) : null}

      {dispatchSuccess ? (
        <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100 print:border-slate-300 print:bg-white print:text-slate-800">
          {dispatchSuccess}
        </div>
      ) : null}

      {missingChecklistRun && checklistHelpMessage ? (
        <div className="mt-4 rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4 text-sm text-amber-100 print:border-slate-300 print:bg-white print:text-slate-800">
          {checklistHelpMessage}
        </div>
      ) : null}

      <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="text-sm font-semibold text-white print:text-slate-950">
                1. Destinatario
              </div>
              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                  dispatchDraft.departmentId && dispatchDraft.staffId ? "emerald" : "slate",
                )}`}
              >
                {dispatchDraft.departmentId && dispatchDraft.staffId ? "Pronto" : "Da completare"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="text-sm font-medium text-white print:text-slate-900">
                  Reparto destinatario
                </label>
                <select
                  value={dispatchDraft.departmentId}
                  onChange={(e) =>
                    onDispatchDraftChangeAction((prev) => ({
                      ...prev,
                      departmentId: e.target.value,
                    }))
                  }
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none print:border-slate-300 print:bg-white print:text-slate-950"
                >
                  <option value="">Seleziona reparto</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
                <div className="mt-2 text-xs text-white/45 print:text-slate-500">
                  Reparti letti automaticamente dalla configurazione operativa.
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-white print:text-slate-900">
                  Persona incaricata
                </label>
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
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none print:border-slate-300 print:bg-white print:text-slate-950"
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
                <div className="mt-2 text-xs text-white/45 print:text-slate-500">
                  Il personale viene filtrato automaticamente sul reparto scelto.
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="text-sm font-semibold text-white print:text-slate-950">
                2. Tipo controllo
              </div>
              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                  needsChecklistRun ? "amber" : "sky",
                )}`}
              >
                {selectedDispatchScopeLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="text-sm font-medium text-white print:text-slate-900">
                  Controllo da inviare
                </label>
                <select
                  value={dispatchDraft.scope}
                  onChange={(e) =>
                    onDispatchDraftChangeAction((prev) => ({
                      ...prev,
                      scope: e.target.value as HaccpDispatchScope,
                    }))
                  }
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none print:border-slate-300 print:bg-white print:text-slate-950"
                >
                  <option value="generic">Controllo HACCP</option>
                  <option value="opening_checklist">Checklist apertura</option>
                  <option value="closing_checklist">Checklist chiusura</option>
                  <option value="temperature_check">Controllo temperature</option>
                </select>
              </div>

              <div>
                <label className="text-sm font-medium text-white print:text-slate-900">
                  Telefono (facoltativo)
                </label>
                <input
                  value={dispatchDraft.phone}
                  onChange={(e) =>
                    onDispatchDraftChangeAction((prev) => ({
                      ...prev,
                      phone: e.target.value,
                    }))
                  }
                  placeholder="Usa il numero della persona o inseriscine uno"
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-950 print:placeholder:text-slate-400"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-white/50 print:text-slate-500">
              <span>Scope selezionato:</span>
              <span className="font-medium text-white/80 print:text-slate-800">
                {selectedDispatchScopeLabel}
              </span>
              {needsChecklistRun ? (
                <span>
                  · {activeChecklistRunId ? "Checklist del giorno pronta" : "Checklist del giorno non ancora avviata"}
                </span>
              ) : null}
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
            <div className="mb-3 text-sm font-semibold text-white print:text-slate-950">
              3. Istruzioni al reparto
            </div>

            <label className="text-sm font-medium text-white print:text-slate-900">
              Messaggio operativo
            </label>
            <textarea
              value={dispatchDraft.notesForDepartment}
              onChange={(e) =>
                onDispatchDraftChangeAction((prev) => ({
                  ...prev,
                  notesForDepartment: e.target.value,
                }))
              }
              placeholder="Es. Compilare prima dell'inizio servizio e segnalare subito eventuali anomalie."
              className="mt-2 min-h-[110px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-950 print:placeholder:text-slate-400"
            />

            <div className="mt-4 grid grid-cols-1 gap-3">
              <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 print:border-slate-200 print:bg-white">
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
                  <div className="text-sm font-semibold text-white print:text-slate-950">
                    Follow-up atteso
                  </div>
                  <div className="mt-1 text-xs text-white/55 print:text-slate-500">
                    Attivalo se il controllo può richiedere una verifica successiva.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 print:border-slate-200 print:bg-white">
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
                  <div className="text-sm font-semibold text-white print:text-slate-950">
                    Presa in carico responsabile
                  </div>
                  <div className="mt-1 text-xs text-white/55 print:text-slate-500">
                    Usala se vuoi una risposta più esplicita in caso di escalation.
                  </div>
                </div>
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="text-sm font-semibold text-white print:text-slate-950">
                4. Crea link reparto
              </div>
              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                  createDisabled ? "slate" : "emerald",
                )}`}
              >
                {createDisabled ? "Dati incompleti" : "Pronto invio"}
              </span>
            </div>

            <button
              type="button"
              onClick={() => void onCreateDispatchAction()}
              disabled={createDisabled}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {dispatchBusy ? "Creazione link..." : "Crea link reparto HACCP"}
            </button>

            <div className="mt-3 text-xs text-white/45 print:text-slate-500">
              Il link generato resta separato dal gestionale completo e porta il reparto solo nella pagina essenziale di compilazione.
            </div>

            {lastDispatchResult?.dispatch_url ? (
              <div className="mt-4 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-4 print:border-slate-300 print:bg-slate-50">
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-cyan-100 print:text-slate-900">
                  <Link2 className="h-4 w-4" />
                  Ultimo link creato in questa sessione
                </div>
                <div className="mt-2 break-all text-sm text-cyan-50/90 print:text-slate-700">
                  {lastDispatchResult.dispatch_url}
                </div>
                <div className="mt-2 text-xs text-cyan-50/75 print:text-slate-500">
                  Scadenza: {fmtDateTime(lastDispatchResult.dispatch_token_expires_at ?? null)}
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </section>
  );
}