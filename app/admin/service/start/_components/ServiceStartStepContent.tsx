"use client";

import { useMemo, useState } from "react";
import {
  BookOpen,
  Briefcase,
  CheckCircle2,
  CheckSquare,
  Package,
  Save,
  ShieldCheck,
  Users2,
  UtensilsCrossed,
  Wallet,
  AlertTriangle,
  X,
  ExternalLink,
  Check,
} from "lucide-react";
import {
  ActionChip,
  ServiceOpeningRadar,
  StepChecklistToggle,
  StepPanel,
  type CompletionItem,
} from "./ServiceWizardPrimitives";
import type {
  DirectorCheckKey,
  HaccpOpeningBridgeState,
  HaccpReadinessTone,
  OpeningStatus,
  StartStepKey,
  ToolCheckKey,
  ToolCheckState,
  ToolChecksRecord,
} from "./serviceStartTypes";

type ServiceStartStepContentProps = {
  activeStepKey: StartStepKey;
  departmentNames: string[];
  departmentsLoading: boolean;
  departmentsError: string | null;
  directorChecks: Record<DirectorCheckKey, boolean>;
  setDirectorCheckAction: (key: DirectorCheckKey, next: boolean) => void;
  briefingNote: string;
  setBriefingNoteAction: (value: string) => void;
  haccpOpeningBridge: HaccpOpeningBridgeState;
  haccpOpeningUiValue: string;
  haccpReadinessTone: HaccpReadinessTone;
  haccpReadinessLabel: string;
  haccpHubHref: string;
  openAssistantAction: (prefill: string) => void;
  openDocsAction: (question: string) => void;
  completionItems: CompletionItem[];
  setActiveStepAction: (key: StartStepKey) => void;
  openingStatus: OpeningStatus;
  setOpeningStatusAction: (value: OpeningStatus) => void;
  openingNote: string;
  setOpeningNoteAction: (value: string) => void;
  hasOpeningHaccpIssue: boolean;
  haccpOverrideEnabled: boolean;
  setHaccpOverrideEnabledAction: (value: boolean) => void;
  haccpOverrideNote: string;
  setHaccpOverrideNoteAction: (value: string) => void;
  openingSaveError: string | null;
  openingSaveSuccess: string | null;
  savingOpening: boolean;
  restaurantId: string | null | undefined;
  serviceDate: string;
  onConfirmStartAction: () => void;
  toolChecks: ToolChecksRecord;
  setToolCheckStatusAction: (
    key: ToolCheckKey,
    status: ToolCheckState["status"],
  ) => void;
  setToolCheckNoteAction: (key: ToolCheckKey, note: string) => void;
};

type WizardWorkspace = {
  title: string;
  href: string;
  stepLabel: string;
};

function buildReturnHref(
  targetPath: string,
  step: StartStepKey,
  label: string,
): string {
  const params = new URLSearchParams({
    returnTo: `/admin/service/start?step=${step}`,
    returnStep: step,
    returnLabel: label,
  });

  return `${targetPath}?${params.toString()}`;
}

function StepFocusStrip(props: {
  kicker: string;
  title: string;
  summary: string;
  tone?: "default" | "ok" | "warn" | "critical";
}) {
  const toneClasses =
    props.tone === "ok"
      ? "border-emerald-400/20 bg-emerald-500/10"
      : props.tone === "warn"
        ? "border-amber-400/20 bg-amber-500/10"
        : props.tone === "critical"
          ? "border-rose-400/20 bg-rose-500/10"
          : "border-white/10 bg-white/[0.03]";

  return (
    <section
      className={`rounded-3xl border p-4 shadow-[0_16px_50px_rgba(0,0,0,0.22)] backdrop-blur sm:p-5 lg:p-6 ${toneClasses}`}
    >
      <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/40 sm:text-[11px] sm:tracking-[0.2em]">
        {props.kicker}
      </div>
      <h3 className="mt-2 text-sm font-semibold text-white sm:text-base lg:text-lg">
        {props.title}
      </h3>
      <p className="mt-1 max-w-4xl text-sm leading-6 text-white/65">
        {props.summary}
      </p>
    </section>
  );
}

function CommandNote(props: {
  title: string;
  children: React.ReactNode;
  tone?: "default" | "warn" | "critical";
}) {
  const toneClasses =
    props.tone === "warn"
      ? "border-amber-400/20 bg-amber-500/10 text-amber-100/90"
      : props.tone === "critical"
        ? "border-rose-400/20 bg-rose-500/10 text-rose-100/90"
        : "border-white/10 bg-black/20 text-white/70";

  return (
    <div
      className={`rounded-2xl border p-4 text-sm leading-6 sm:p-5 ${toneClasses}`}
    >
      <div className="text-sm font-semibold text-white">{props.title}</div>
      <div className="mt-1">{props.children}</div>
    </div>
  );
}

function PrimaryActionButton(props: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-cyan-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
    >
      {props.label}
    </button>
  );
}

function SecondaryActionButton(props: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
    >
      {props.label}
    </button>
  );
}

function WorkspaceDrawer(props: {
  workspace: WizardWorkspace | null;
  onClose: () => void;
}) {
  if (!props.workspace) return null;

  return (
    <section className="overflow-hidden rounded-3xl border border-cyan-400/20 bg-slate-950/95 shadow-[0_24px_90px_rgba(0,0,0,0.35)] backdrop-blur">
      <div className="flex flex-col gap-4 border-b border-white/10 p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between lg:p-6">
        <div className="min-w-0">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-cyan-100/70 sm:text-[11px] sm:tracking-[0.18em]">
            Modulo aperto nel wizard
          </div>
          <h3 className="mt-1 text-sm font-semibold text-white sm:text-base">
            {props.workspace.title}
          </h3>
          <p className="mt-1 max-w-3xl text-sm text-white/60">
            Stai lavorando nello step{" "}
            <span className="font-semibold text-white">
              {props.workspace.stepLabel}
            </span>
            . Chiudi qui e torni subito al percorso.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap lg:w-auto lg:justify-end">
          <a
            href={props.workspace.href}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            <ExternalLink className="h-4 w-4" />
            Apri pagina completa
          </a>

          <button
            type="button"
            onClick={props.onClose}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-cyan-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
          >
            <X className="h-4 w-4" />
            Torna al wizard
          </button>
        </div>
      </div>

      <div className="h-[62vh] min-h-[420px] w-full overflow-hidden bg-slate-950 sm:h-[68vh] lg:h-[72vh] lg:min-h-[560px]">
        <iframe
          title={props.workspace.title}
          src={props.workspace.href}
          className="h-full w-full border-0"
        />
      </div>
    </section>
  );
}

function ToolDecisionRow(props: {
  title: string;
  hint: string;
  value: ToolCheckState;
  onSetStatus: (status: ToolCheckState["status"]) => void;
  onSetNote: (value: string) => void;
}) {
  const badgeTone =
    props.value.status === "ok"
      ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-200"
      : props.value.status === "ko"
        ? "border-rose-400/20 bg-rose-500/10 text-rose-200"
        : "border-white/10 bg-white/5 text-white/60";

  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 p-4 sm:p-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-sm font-semibold text-white">{props.title}</div>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${badgeTone}`}
            >
              {props.value.status === "ok"
                ? "OK"
                : props.value.status === "ko"
                  ? "KO"
                  : "Da verificare"}
            </span>
          </div>
          <div className="mt-1 text-xs leading-5 text-white/60">
            {props.hint}
          </div>
        </div>

        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 xl:w-auto xl:min-w-[220px]">
          <button
            type="button"
            onClick={() => props.onSetStatus("ok")}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm transition ${
              props.value.status === "ok"
                ? "border-emerald-400/20 bg-emerald-500/15 text-emerald-100"
                : "border-white/10 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Check className="h-4 w-4" />
            OK
          </button>

          <button
            type="button"
            onClick={() => props.onSetStatus("ko")}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm transition ${
              props.value.status === "ko"
                ? "border-rose-400/20 bg-rose-500/15 text-rose-100"
                : "border-white/10 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white"
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            KO
          </button>
        </div>
      </div>

      {props.value.status === "ko" ? (
        <div className="mt-4">
          <label className="text-sm font-semibold text-white">
            Nota operativa
          </label>
          <textarea
            value={props.value.note}
            onChange={(e) => props.onSetNote(e.target.value)}
            placeholder="Descrivi il problema, chi lo prende in carico e cosa serve fare subito..."
            className="mt-3 min-h-[96px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
          />
        </div>
      ) : null}
    </div>
  );
}

export default function ServiceStartStepContent(
  props: ServiceStartStepContentProps,
) {
  const [workspace, setWorkspace] = useState<WizardWorkspace | null>(null);

  const staffScheduleHref = buildReturnHref(
    "/admin/staff/schedule",
    "staff",
    "Squadra",
  );

  const reordersHref = buildReturnHref(
    "/admin/reorders",
    "departments",
    "Reparti",
  );

  const serviceOrdersHref = buildReturnHref(
    "/admin/service-orders",
    "departments",
    "Reparti",
  );

  const toolsServiceOrdersHref = buildReturnHref(
    "/admin/service-orders",
    "tools",
    "Strumenti",
  );

  const reservationsTodayHref = buildReturnHref(
    "/admin/reservations/oggi",
    "dining",
    "Sala",
  );

  const eventsManageHref = buildReturnHref(
    "/admin/events/manage",
    "dining",
    "Sala",
  );

  const tablesAdvancedHref = buildReturnHref(
    "/admin/tables/advanced-page",
    "dining",
    "Sala",
  );

  const briefingHref = buildReturnHref(
    "/admin/ops/briefing",
    "briefing",
    "Briefing",
  );

  const haccpReturnHref = buildReturnHref(
    props.haccpHubHref,
    "haccp",
    "HACCP",
  );

  const toolKoCount = useMemo(
    () =>
      Object.values(props.toolChecks).filter((item) => item.status === "ko")
        .length,
    [props.toolChecks],
  );

  const toolAnsweredCount = useMemo(
    () =>
      Object.values(props.toolChecks).filter((item) => item.status !== "unknown")
        .length,
    [props.toolChecks],
  );

  const openWorkspace = (title: string, href: string, stepLabel: string) => {
    setWorkspace({ title, href, stepLabel });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 lg:space-y-6">
      <WorkspaceDrawer
        workspace={workspace}
        onClose={() => setWorkspace(null)}
      />

      {props.activeStepKey === "overview" && (
        <>
          <StepFocusStrip
            kicker="Quadro iniziale"
            title="Guarda lo stato del locale e parti dal primo controllo"
            summary="Qui non devi fare tutto. Devi solo leggere il quadro iniziale e iniziare dal primo passaggio operativo."
          />

          <ServiceOpeningRadar
            departmentCount={props.departmentNames.length}
            departmentsLoading={props.departmentsLoading}
            departmentsError={props.departmentsError}
            haccpState={props.haccpOpeningBridge}
          />

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur sm:p-5 lg:p-6">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
              <div className="max-w-3xl">
                <div className="text-sm font-semibold text-white">
                  Primo passaggio consigliato
                </div>
                <p className="mt-1 text-sm leading-6 text-white/65">
                  Parti dalla squadra. Prima controlla chi c&apos;è davvero sul
                  turno, poi prosegui con reparti, sala, strumenti, briefing e
                  HACCP finale.
                </p>
              </div>

              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={() => props.setActiveStepAction("staff")}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-cyan-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
                >
                  Vai a Squadra
                  <Users2 className="h-4 w-4" />
                </button>

                <ActionChip
                  icon={BookOpen}
                  label="Apri procedura"
                  onClickAction={() =>
                    props.openDocsAction(
                      "Procedura operativa di apertura servizio, controllo squadra, reparti, sala ed eventi.",
                    )
                  }
                />
              </div>
            </div>
          </section>
        </>
      )}

      {props.activeStepKey === "staff" && (
        <>
          <StepFocusStrip
            kicker="Verifica operativa"
            title="Controlla la squadra"
            summary="Prima di tutto verifica presenze, ritardi e ruoli scoperti."
            tone={props.directorChecks.staff ? "ok" : "warn"}
          />

          <StepPanel
            icon={Users2}
            title="Squadra e presenze"
            description="Leggi le presenze reali e capisci subito se serve redistribuire persone o segnalare criticità."
            statusLabel={
              props.directorChecks.staff ? "Controllato" : "Da verificare"
            }
            statusTone={props.directorChecks.staff ? "ok" : "warn"}
            bullets={[
              "Controlla le presenze reali del turno",
              "Verifica assenze, ritardi e ruoli scoperti",
              "Capisci se serve ribilanciare reparti o funzioni",
            ]}
          >
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <PrimaryActionButton
                label="Apri planning staff"
                onClick={() =>
                  openWorkspace(
                    "Planning staff",
                    staffScheduleHref,
                    "Squadra",
                  )
                }
              />
              <SecondaryActionButton
                label="Apri pagina completa"
                onClick={() => window.open(staffScheduleHref, "_self")}
              />
            </div>

            <div className="mt-4">
              <StepChecklistToggle
                checked={props.directorChecks.staff}
                onChangeAction={(next) =>
                  props.setDirectorCheckAction("staff", next)
                }
                label="Segna squadra verificata"
                hint="Usa questa spunta quando hai controllato presenze e criticità del turno."
              />
            </div>
          </StepPanel>
        </>
      )}

      {props.activeStepKey === "departments" && (
        <>
          <StepFocusStrip
            kicker="Verifica operativa"
            title="Fai il giro reparti"
            summary="Qui intercetti mancanze, rotture stock e reparti fragili prima che il problema arrivi in sala."
            tone={props.directorChecks.departments ? "ok" : "warn"}
          />

          <StepPanel
            icon={Package}
            title="Reparti, merci e mancanze"
            description="Controlla la tenuta dei reparti e segnala subito ciò che può impattare servizio, menu o tempistiche."
            statusLabel={
              props.directorChecks.departments ? "Controllato" : "Da verificare"
            }
            statusTone={props.directorChecks.departments ? "ok" : "warn"}
            bullets={[
              props.departmentsLoading
                ? "Reparti operativi in caricamento"
                : props.departmentNames.length > 0
                  ? `Reparti configurati: ${props.departmentNames.join(", ")}`
                  : "Nessun reparto operativo configurato",
              "Controlla rotture stock, mancanze e richieste urgenti",
              "Verifica attrezzature, materiali e criticità che impattano il servizio",
            ]}
          >
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <PrimaryActionButton
                label="Apri riordini reparti"
                onClick={() =>
                  openWorkspace(
                    "Riordini reparti",
                    reordersHref,
                    "Reparti",
                  )
                }
              />
              <SecondaryActionButton
                label="Apri Ordine di Servizio"
                onClick={() =>
                  openWorkspace(
                    "Ordine di Servizio",
                    serviceOrdersHref,
                    "Reparti",
                  )
                }
              />
              <SecondaryActionButton
                label="Apri pagina completa"
                onClick={() => window.open(reordersHref, "_self")}
              />
            </div>

            <div className="mt-4">
              <StepChecklistToggle
                checked={props.directorChecks.departments}
                onChangeAction={(next) =>
                  props.setDirectorCheckAction("departments", next)
                }
                label="Segna giro reparti completato"
                hint="Usa questa spunta quando hai capito cosa manca davvero e cosa va riportato al team."
              />
            </div>
          </StepPanel>
        </>
      )}

      {props.activeStepKey === "dining" && (
        <>
          <StepFocusStrip
            kicker="Verifica operativa"
            title="Controlla sala, tavoli ed eventi"
            summary="Qui leggi la superficie visibile del servizio: carico sala, assetto tavoli, assegnazioni e richieste particolari."
            tone={props.directorChecks.dining ? "ok" : "warn"}
          />

          <StepPanel
            icon={UtensilsCrossed}
            title="Sala, prenotazioni, tavoli ed eventi"
            description="Controlla assetto sala, distribuzione carico, eventi e assegnazione tavoli alle prenotazioni prima dell’accoglienza."
            statusLabel={
              props.directorChecks.dining ? "Controllato" : "Da verificare"
            }
            statusTone={props.directorChecks.dining ? "ok" : "warn"}
            bullets={[
              "Verifica prenotazioni del giorno e carico previsto",
              "Controlla tavoli, aree e assegnazioni operative",
              "Verifica assegnazione tavoli alle prenotazioni del giorno",
              "Allinea setup, eventi e richieste particolari",
            ]}
          >
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <PrimaryActionButton
                label="Apri prenotazioni di oggi"
                onClick={() =>
                  openWorkspace(
                    "Prenotazioni di oggi",
                    reservationsTodayHref,
                    "Sala",
                  )
                }
              />
              <PrimaryActionButton
                label="Assegna tavoli alle prenotazioni"
                onClick={() =>
                  openWorkspace(
                    "Assegnazione tavoli alle prenotazioni",
                    tablesAdvancedHref,
                    "Sala",
                  )
                }
              />
              <SecondaryActionButton
                label="Apri eventi"
                onClick={() =>
                  openWorkspace(
                    "Eventi",
                    eventsManageHref,
                    "Sala",
                  )
                }
              />
            </div>

            <div className="mt-4">
              <StepChecklistToggle
                checked={props.directorChecks.dining}
                onChangeAction={(next) =>
                  props.setDirectorCheckAction("dining", next)
                }
                label="Segna sala e prenotazioni verificate"
                hint="Usa questa spunta quando assetto sala, tavoli, assegnazioni, prenotazioni ed eventi del giorno sono stati davvero controllati."
              />
            </div>
          </StepPanel>
        </>
      )}

      {props.activeStepKey === "tools" && (
        <>
          <StepFocusStrip
            kicker="Verifica operativa"
            title="Controlla gli strumenti di servizio"
            summary="Qui togli i blocchi piccoli ma pericolosi: POS, cassa, palmari, carta, batterie e materiali."
            tone={
              props.directorChecks.tools
                ? "ok"
                : toolKoCount > 0
                  ? "critical"
                  : toolAnsweredCount > 0
                    ? "warn"
                    : "warn"
            }
          />

          <StepPanel
            icon={Wallet}
            title="Strumenti di servizio"
            description="Segna ogni controllo come OK oppure KO. Se qualcosa non va, annota subito il problema."
            statusLabel={
              props.directorChecks.tools
                ? "Controllato"
                : toolKoCount > 0
                  ? "KO presenti"
                  : toolAnsweredCount > 0
                    ? "In verifica"
                    : "Da verificare"
            }
            statusTone={
              props.directorChecks.tools
                ? "ok"
                : toolKoCount > 0
                  ? "critical"
                  : "warn"
            }
            bullets={[]}
          >
            <div className="mt-4 space-y-3 sm:space-y-4">
              <ToolDecisionRow
                title="Cassa e cambio"
                hint="Verifica apertura cassa, fondo e disponibilità operativa."
                value={props.toolChecks.cash}
                onSetStatus={(status) =>
                  props.setToolCheckStatusAction("cash", status)
                }
                onSetNote={(value) =>
                  props.setToolCheckNoteAction("cash", value)
                }
              />

              <ToolDecisionRow
                title="POS"
                hint="Controlla che i terminali siano disponibili e funzionanti."
                value={props.toolChecks.pos}
                onSetStatus={(status) =>
                  props.setToolCheckStatusAction("pos", status)
                }
                onSetNote={(value) =>
                  props.setToolCheckNoteAction("pos", value)
                }
              />

              <ToolDecisionRow
                title="Palmari e dispositivi"
                hint="Verifica batterie, accesso e disponibilità dei dispositivi."
                value={props.toolChecks.devices}
                onSetStatus={(status) =>
                  props.setToolCheckStatusAction("devices", status)
                }
                onSetNote={(value) =>
                  props.setToolCheckNoteAction("devices", value)
                }
              />

              <ToolDecisionRow
                title="Stampanti"
                hint="Controlla stampa comande, connessioni e stato operativo."
                value={props.toolChecks.printers}
                onSetStatus={(status) =>
                  props.setToolCheckStatusAction("printers", status)
                }
                onSetNote={(value) =>
                  props.setToolCheckNoteAction("printers", value)
                }
              />

              <ToolDecisionRow
                title="Rotoli carta e materiali"
                hint="Verifica scorte minime pronte all’apertura."
                value={props.toolChecks.materials}
                onSetStatus={(status) =>
                  props.setToolCheckStatusAction("materials", status)
                }
                onSetNote={(value) =>
                  props.setToolCheckNoteAction("materials", value)
                }
              />
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <SecondaryActionButton
                label="Apri Ordine di Servizio"
                onClick={() =>
                  openWorkspace(
                    "Ordine di Servizio",
                    toolsServiceOrdersHref,
                    "Strumenti",
                  )
                }
              />
            </div>

            {toolKoCount > 0 ? (
              <div className="mt-4">
                <CommandNote title="Anomalie strumenti rilevate" tone="warn">
                  Sono presenti{" "}
                  <span className="font-semibold text-white">
                    {toolKoCount}
                  </span>{" "}
                  controlli KO. Queste criticità entrano nel riepilogo reale di
                  apertura e vengono salvate nella memoria operativa del turno.
                </CommandNote>
              </div>
            ) : null}

            <div className="mt-4">
              <StepChecklistToggle
                checked={props.directorChecks.tools}
                onChangeAction={(next) =>
                  props.setDirectorCheckAction("tools", next)
                }
                label="Segna strumenti verificati"
                hint="Usa questa spunta quando i controlli strumenti sono chiusi oppure le anomalie sono state prese in carico."
              />
            </div>
          </StepPanel>
        </>
      )}

      {props.activeStepKey === "briefing" && (
        <>
          <StepFocusStrip
            kicker="Allineamento finale"
            title="Prepara il briefing"
            summary="Il briefing arriva adesso, dopo il giro. Prima raccogli i segnali, poi dai al team una direzione chiara."
            tone={props.directorChecks.briefing ? "ok" : "warn"}
          />

          <StepPanel
            icon={Briefcase}
            title="Briefing prima dell’apertura"
            description="Qui sintetizzi ciò che il team deve sapere davvero: mancanze, attenzioni, tavoli sensibili, eventi e priorità."
            statusLabel={
              props.directorChecks.briefing ? "Pronto o chiuso" : "Da preparare"
            }
            statusTone={props.directorChecks.briefing ? "ok" : "warn"}
            bullets={[
              "Riporta criticità staff, merci mancanti e piatti da sospendere",
              "Condividi tavoli, aree ed eventi da attenzionare",
              "Chiudi le priorità operative prima dell’accoglienza clienti",
            ]}
          >
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <PrimaryActionButton
                label="Apri briefing"
                onClick={() =>
                  openWorkspace(
                    "Briefing",
                    briefingHref,
                    "Briefing",
                  )
                }
              />
              <SecondaryActionButton
                label="Apri pagina completa"
                onClick={() => window.open(briefingHref, "_self")}
              />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 2xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.85fr)]">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4 sm:p-5">
                <label className="text-sm font-semibold text-white">
                  Appunti briefing del turno
                </label>
                <textarea
                  value={props.briefingNote}
                  onChange={(e) => props.setBriefingNoteAction(e.target.value)}
                  placeholder="Scrivi qui solo le cose utili da dire: mancanze, attenzioni, tavoli, eventi, personale, menu, priorità..."
                  className="mt-3 min-h-[140px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                />
                <div className="mt-2 text-xs leading-5 text-white/50">
                  Se lasciato compilato, questo testo viene salvato anche come
                  briefing dello shift nella conferma finale.
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <StepChecklistToggle
                  checked={props.directorChecks.briefing}
                  onChangeAction={(next) =>
                    props.setDirectorCheckAction("briefing", next)
                  }
                  label="Segna briefing pronto o già fatto"
                  hint="Usa questa spunta quando sai già cosa comunicare al team oppure hai già chiuso il briefing operativo."
                />

                <CommandNote title="Regola pratica">
                  Un briefing buono deve dire tre cose:{" "}
                  <span className="font-semibold text-white">cosa manca</span>,{" "}
                  <span className="font-semibold text-white">
                    cosa va attenzionato
                  </span>{" "}
                  e{" "}
                  <span className="font-semibold text-white">
                    come affrontiamo il servizio di oggi
                  </span>
                  .
                </CommandNote>
              </div>
            </div>
          </StepPanel>
        </>
      )}

      {props.activeStepKey === "haccp" && (
        <>
          <StepFocusStrip
            kicker="Controllo specialistico"
            title="Chiudi il quadro HACCP"
            summary="HACCP resta fondamentale, ma nel percorso del direttore arriva qui: dopo squadra, reparti, sala e briefing."
            tone={
              props.haccpReadinessTone === "ok"
                ? "ok"
                : props.haccpReadinessTone === "warn"
                  ? "warn"
                  : props.haccpReadinessTone === "critical"
                    ? "critical"
                    : "default"
            }
          />

          <StepPanel
            icon={ShieldCheck}
            title="Controllo HACCP finale"
            description="Verifica checklist apertura, temperature e punti ancora aperti prima di autorizzare davvero il turno."
            statusLabel={props.haccpReadinessLabel}
            statusTone={
              props.haccpReadinessTone === "ok"
                ? "ok"
                : props.haccpReadinessTone === "warn"
                  ? "warn"
                  : props.haccpReadinessTone === "critical"
                    ? "critical"
                    : "neutral"
            }
            bullets={[
              ...(props.haccpOpeningBridge.loading
                ? [
                    "Lettura in corso dello stato HACCP del giorno",
                    "Checklist apertura e temperature in arrivo dal modulo reale",
                    "Apri il centro HACCP per lavorare direttamente sui controlli",
                  ]
                : props.haccpOpeningBridge.error
                  ? [
                      "Stato HACCP del giorno non leggibile in questo momento",
                      "Verifica checklist apertura e temperature nel centro HACCP",
                      "Controlla che run del giorno e dati base siano accessibili",
                    ]
                  : [
                      `Checklist apertura: ${props.haccpOpeningUiValue}`,
                      props.haccpOpeningBridge.assetCount > 0
                        ? `Temperature registrate oggi: ${props.haccpOpeningBridge.loggedAssetCount}/${props.haccpOpeningBridge.assetCount} asset`
                        : "Nessun asset HACCP attivo configurato",
                      props.haccpOpeningBridge.outOfRangeAssetCount > 0
                        ? `Asset fuori range da verificare subito: ${props.haccpOpeningBridge.outOfRangeAssetCount}`
                        : "Nessun asset fuori range rilevato",
                      props.haccpOpeningBridge.assetCount > 0 &&
                      props.haccpOpeningBridge.missingAssetCount > 0
                        ? `Asset senza temperatura del giorno: ${props.haccpOpeningBridge.missingAssetCount}`
                        : "Nessuna temperatura del giorno mancante",
                    ]),
            ]}
          >
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <PrimaryActionButton
                label="Apri centro HACCP"
                onClick={() =>
                  openWorkspace(
                    "Centro HACCP",
                    haccpReturnHref,
                    "HACCP",
                  )
                }
              />
              <ActionChip
                icon={BookOpen}
                label="Procedura HACCP"
                onClickAction={() =>
                  props.openDocsAction(
                    "Procedura HACCP di apertura servizio: checklist apertura, temperature giornaliere e controlli iniziali.",
                  )
                }
              />
            </div>

            {props.haccpOpeningBridge.error ? (
              <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
                {props.haccpOpeningBridge.error}
              </div>
            ) : null}

            <div className="mt-4">
              <StepChecklistToggle
                checked={props.directorChecks.haccp}
                onChangeAction={(next) =>
                  props.setDirectorCheckAction("haccp", next)
                }
                label="Segna controllo HACCP preso in carico"
                hint="Usa questa spunta quando hai letto il quadro HACCP e sai se il turno è pronto oppure richiede presa in carico responsabile."
              />
            </div>
          </StepPanel>
        </>
      )}

      {props.activeStepKey === "confirmation" && (
        <>
          <StepFocusStrip
            kicker="Conferma ufficiale"
            title="Rileggi il giro e salva l’avvio del turno"
            summary="Prima rileggi cosa è stato davvero verificato, poi conferma l’inizio servizio."
            tone="ok"
          />

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-cyan-400/20 backdrop-blur sm:p-5 lg:p-6">
            <div className="flex items-start gap-3 sm:gap-4">
              <div className="rounded-2xl bg-cyan-500/15 p-3 text-cyan-300">
                <CheckSquare className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-white sm:text-base">
                    Quadro finale del giro
                  </h2>
                  <span className="rounded-full border border-cyan-400/20 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-100">
                    Review
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60">
                  Se qualcosa non ti convince, rientra nello step giusto e
                  sistemalo prima di confermare.
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 xl:grid-cols-2">
              {props.completionItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => props.setActiveStepAction(item.key)}
                  className={`rounded-2xl border px-4 py-4 text-left transition ${
                    item.done
                      ? "border-emerald-400/20 bg-emerald-500/10"
                      : "border-amber-400/20 bg-amber-500/10 hover:bg-amber-500/15"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2
                      className={`mt-0.5 h-5 w-5 shrink-0 ${
                        item.done ? "text-emerald-300" : "text-amber-300"
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">
                        {item.label}
                      </div>
                      <div className="mt-1 text-xs text-white/60">
                        {item.done ? "Controllato" : "Da rivedere"}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-cyan-400/20 backdrop-blur sm:p-5 lg:p-6">
            <div className="flex flex-col gap-4 sm:gap-5">
              <div className="flex items-start gap-3 sm:gap-4">
                <div className="rounded-2xl bg-cyan-500/15 p-3 text-cyan-300">
                  <Save className="h-5 w-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-white sm:text-base">
                      Conferma reale inizio servizio
                    </h2>
                    <span className="rounded-full border border-cyan-400/20 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-100">
                      Persistenza attiva
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-white/60">
                    Qui salvi davvero l’apertura del turno. La conferma scrive
                    memoria operativa sullo shift del giorno e registra il
                    riepilogo delle verifiche.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 2xl:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4 sm:p-5">
                  <label className="text-sm font-semibold text-white">
                    Stato apertura
                  </label>
                  <select
                    value={props.openingStatus}
                    onChange={(e) =>
                      props.setOpeningStatusAction(
                        e.target.value as OpeningStatus,
                      )
                    }
                    className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none"
                  >
                    <option value="regolare">Regolare</option>
                    <option value="con_anomalie">Con anomalie</option>
                  </select>

                  <div className="mt-3 text-xs leading-5 text-white/50">
                    Questo valore viene salvato nella memoria operativa del
                    turno.
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4 sm:p-5 2xl:col-span-2">
                  <label className="text-sm font-semibold text-white">
                    Nota responsabile
                  </label>
                  <textarea
                    value={props.openingNote}
                    onChange={(e) =>
                      props.setOpeningNoteAction(e.target.value)
                    }
                    placeholder="Scrivi qui anomalie vere, mancanze, attenzioni da tenere in apertura o decisioni prese dal direttore..."
                    className="mt-3 min-h-[110px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                  />
                </div>

                {props.hasOpeningHaccpIssue ? (
                  <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4 sm:p-5 2xl:col-span-3">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-amber-100">
                          Criticità HACCP ancora aperte
                        </div>
                        <div className="mt-1 text-sm leading-6 text-amber-100/85">
                          Puoi confermare l’avvio solo se il responsabile prende
                          formalmente in carico la situazione. In quel caso
                          viene salvato anche un evento memoria{" "}
                          <span className="font-semibold">haccp_override</span>.
                        </div>

                        <label className="mt-4 flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-3 sm:p-4">
                          <input
                            type="checkbox"
                            checked={props.haccpOverrideEnabled}
                            onChange={(e) =>
                              props.setHaccpOverrideEnabledAction(
                                e.target.checked,
                              )
                            }
                            className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-cyan-400"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white">
                              Procedi con presa in carico responsabile
                            </div>
                            <div className="mt-1 text-xs leading-5 text-white/60">
                              Usa questo solo se la criticità è stata capita,
                              tracciata e affidata a una presa in carico reale.
                            </div>
                          </div>
                        </label>

                        {props.haccpOverrideEnabled ? (
                          <div className="mt-4">
                            <label className="text-sm font-semibold text-white">
                              Motivo override HACCP
                            </label>
                            <textarea
                              value={props.haccpOverrideNote}
                              onChange={(e) =>
                                props.setHaccpOverrideNoteAction(
                                  e.target.value,
                                )
                              }
                              placeholder="Scrivi perché stai aprendo il turno nonostante la criticità HACCP, chi la prende in carico e cosa va fatto subito..."
                              className="mt-3 min-h-[120px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                            />
                            <div className="mt-2 text-xs leading-5 text-white/55">
                              Questa nota è obbligatoria e serve per Director,
                              memoria operativa e follow-up immediato del turno.
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>

              {props.openingSaveError ? (
                <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
                  {props.openingSaveError}
                </div>
              ) : null}

              {props.openingSaveSuccess ? (
                <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100">
                  {props.openingSaveSuccess}
                </div>
              ) : null}

              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={props.onConfirmStartAction}
                  disabled={props.savingOpening || !props.restaurantId}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-cyan-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {props.savingOpening
                    ? "Salvataggio in corso..."
                    : "Conferma inizio servizio"}
                </button>

                <div className="text-xs leading-5 text-white/50">
                  Salva su shift del giorno {props.serviceDate} usando la memoria
                  operativa WePAX.
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}