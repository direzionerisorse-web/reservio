"use client";

import {
  ClipboardCheck,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

type ChecklistCode = "opening" | "closing";

type HaccpChecklistItemRow = {
  id: string;
  checklist_id: string;
  item_order: number;
  label: string;
  requires_note: boolean;
  is_critical: boolean;
};

type HaccpChecklistRunItemRow = {
  id: string;
  restaurant_id: string;
  run_id: string;
  item_id: string;
  ok: boolean | null;
  note: string | null;
};

type HaccpChecklistRow = {
  id: string;
  restaurant_id: string | null;
  code: string;
  title: string;
  is_active: boolean;
};

type HaccpChecklistRunRow = {
  id: string;
  restaurant_id: string;
  checklist_id: string;
  run_date: string;
  status: "open" | "completed" | "cancelled";
  completed_at: string | null;
  completed_by: string | null;
};

type ChecklistBundle = {
  checklist: HaccpChecklistRow | null;
  items: HaccpChecklistItemRow[];
  run: HaccpChecklistRunRow | null;
  runItemsByItemId: Record<string, HaccpChecklistRunItemRow>;
};

type UiStatus = {
  label: "Non iniziata" | "In corso" | "Completata";
  tone: "slate" | "amber" | "emerald";
};

type Props = {
  id: string;
  code: ChecklistCode;
  title: string;
  subtitle: string;
  tone: "emerald" | "violet";
  bundle: ChecklistBundle;
  uiStatus: UiStatus;
  checklistError: string | null;
  checklistSuccess: string | null;
  checklistBusyKey: string | null;
  checklistNoteDrafts: Record<string, string>;
  onChecklistNoteDraftChangeAction: (key: string, value: string) => void;
  onChecklistItemUpdateAction: (
    code: ChecklistCode,
    item: HaccpChecklistItemRow,
    okValue: boolean,
    noteValue: string,
  ) => void | Promise<void>;
};

function pillClasses(
  tone: "slate" | "amber" | "emerald" | "rose" | "violet",
) {
  switch (tone) {
    case "amber":
      return "border-amber-400/20 bg-amber-500/15 text-amber-200";
    case "emerald":
      return "border-emerald-400/20 bg-emerald-500/15 text-emerald-200";
    case "rose":
      return "border-rose-400/20 bg-rose-500/15 text-rose-200";
    case "violet":
      return "border-violet-400/20 bg-violet-500/15 text-violet-200";
    case "slate":
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

export default function HaccpChecklistSectionCard({
  id,
  code,
  title,
  subtitle,
  tone,
  bundle,
  uiStatus,
  checklistError,
  checklistSuccess,
  checklistBusyKey,
  checklistNoteDrafts,
  onChecklistNoteDraftChangeAction,
  onChecklistItemUpdateAction,
}: Props) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-white/10 backdrop-blur print:border-slate-200 print:bg-white print:shadow-none"
    >
      <div className="flex items-start gap-4">
        <div
          className={`rounded-2xl p-3 ${
            tone === "emerald"
              ? "bg-emerald-500/15 text-emerald-300 print:bg-slate-100 print:text-slate-700"
              : "bg-violet-500/15 text-violet-300 print:bg-slate-100 print:text-slate-700"
          }`}
        >
          <ClipboardCheck className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-white print:text-slate-950">
              {title}
            </h2>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                uiStatus.tone,
              )}`}
            >
              {uiStatus.label}
            </span>
          </div>
          <p className="mt-1 text-sm text-white/60 print:text-slate-600">
            {subtitle}
          </p>
        </div>
      </div>

      {checklistError ? (
        <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100 print:border-slate-300 print:bg-white print:text-slate-800">
          {checklistError}
        </div>
      ) : null}

      {checklistSuccess ? (
        <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100 print:border-slate-300 print:bg-white print:text-slate-800">
          {checklistSuccess}
        </div>
      ) : null}

      <div className="mt-5 space-y-3">
        {!bundle.checklist ? (
          <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70 print:border-slate-200 print:bg-white print:text-slate-700">
            Checklist non trovata per questo ristorante. Verifica seed o configurazione HACCP.
          </div>
        ) : bundle.items.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70 print:border-slate-200 print:bg-white print:text-slate-700">
            Nessun item presente nella checklist {bundle.checklist.title}.
          </div>
        ) : (
          bundle.items.map((item) => {
            const runItem = bundle.runItemsByItemId[item.id];
            const currentOk =
              typeof runItem?.ok === "boolean" ? runItem.ok : null;
            const currentNote =
              typeof runItem?.note === "string" ? runItem.note : "";

            const localDraftKey = `${code}:${item.id}`;
            const localDraft = checklistNoteDrafts[localDraftKey] ?? currentNote;

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-white/10 bg-black/20 p-4 print:border-slate-200 print:bg-white"
              >
                <div className="flex flex-wrap items-start gap-3">
                  <div className="mt-0.5">
                    {currentOk === true ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-300 print:text-emerald-700" />
                    ) : currentOk === false ? (
                      <AlertTriangle className="h-5 w-5 text-rose-300 print:text-rose-700" />
                    ) : (
                      <ClipboardCheck className="h-5 w-5 text-white/45 print:text-slate-400" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="text-sm font-medium text-white print:text-slate-950">
                        {item.label}
                      </div>

                      {item.is_critical ? (
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                            "rose",
                          )}`}
                        >
                          Critico
                        </span>
                      ) : null}

                      {item.requires_note ? (
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillClasses(
                            "amber",
                          )}`}
                        >
                          Nota richiesta
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3">
                      <div className="flex flex-wrap gap-2 print:hidden">
                        <button
                          type="button"
                          onClick={() =>
                            void onChecklistItemUpdateAction(
                              code,
                              item,
                              true,
                              localDraft,
                            )
                          }
                          disabled={checklistBusyKey === `${code}:${item.id}`}
                          className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-100 transition hover:bg-emerald-500/15 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Segna OK
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void onChecklistItemUpdateAction(
                              code,
                              item,
                              false,
                              localDraft,
                            )
                          }
                          disabled={checklistBusyKey === `${code}:${item.id}`}
                          className="inline-flex items-center gap-2 rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-100 transition hover:bg-rose-500/15 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Segna KO
                        </button>
                      </div>

                      <textarea
                        value={localDraft}
                        onChange={(e) =>
                          onChecklistNoteDraftChangeAction(
                            localDraftKey,
                            e.target.value,
                          )
                        }
                        placeholder={
                          item.requires_note
                            ? "Nota obbligatoria per questo controllo..."
                            : "Nota facoltativa..."
                        }
                        className="min-h-[92px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35 print:border-slate-300 print:bg-white print:text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}