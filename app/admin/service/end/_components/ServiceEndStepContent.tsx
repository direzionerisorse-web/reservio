"use client";

import Link from "next/link";
import ReorderDispatchPanel from "@/components/service/ReorderDispatchPanel";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  ListTodo,
  MessageCircle,
  MessagesSquare,
  Package,
  Printer,
  Radar,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  UserRound,
  UtensilsCrossed,
} from "lucide-react";
import {
  ActionChip,
  OverviewCard,
  StepChecklistToggle,
  StepPanel,
  TinyPill,
} from "./ServiceWizardPrimitives";
import type {
  ClosingStatus,
  DepartmentRow,
  DirectorClosingCheckKey,
  EndStepKey,
  HaccpChecklistProgress,
  HaccpClosingBridgeState,
  HaccpReadinessTone,
} from "./serviceEndTypes";

function checklistStatusUi(status: HaccpChecklistProgress) {
  switch (status) {
    case "completed":
      return {
        label: "Checklist del giorno",
        value: "Completata",
        tone: "border-emerald-400/20 bg-emerald-500/15 text-emerald-200",
      };
    case "open":
      return {
        label: "Checklist del giorno",
        value: "In corso",
        tone: "border-amber-400/20 bg-amber-500/15 text-amber-200",
      };
    case "missing":
    default:
      return {
        label: "Checklist del giorno",
        value: "Non avviata",
        tone: "border-white/10 bg-white/5 text-white/70",
      };
  }
}

function getHaccpReadinessTone(
  state: HaccpClosingBridgeState,
): HaccpReadinessTone {
  if (state.loading || state.error) return "neutral";
  if (state.outOfRangeAssetCount > 0) return "critical";
  if (state.closingChecklistStatus !== "completed") return "warn";
  if (state.missingAssetCount > 0) return "warn";
  return "ok";
}

function getHaccpReadinessLabel(state: HaccpClosingBridgeState) {
  if (state.loading) return "In lettura";
  if (state.error) return "Verifica dati";
  if (state.outOfRangeAssetCount > 0) return "Blocco da verificare";
  if (state.closingChecklistStatus !== "completed") return "Da completare";
  if (state.missingAssetCount > 0) return "Controlli mancanti";
  return "Pronto";
}

function ServiceClosureRadar(props: {
  departmentCount: number;
  departmentsLoading: boolean;
  departmentsError: string | null;
  haccpState: HaccpClosingBridgeState;
}) {
  const haccpTone = getHaccpReadinessTone(props.haccpState);

  const haccpValue = props.haccpState.loading
    ? "In lettura"
    : props.haccpState.error
      ? "Verifica dati"
      : getHaccpReadinessLabel(props.haccpState);

  const repartiValue = props.departmentsLoading
    ? "Caricamento"
    : props.departmentCount > 0
      ? `${props.departmentCount} reparti`
      : "Da configurare";

  const repartiTone = props.departmentsError
    ? "critical"
    : props.departmentsLoading
      ? "neutral"
      : props.departmentCount > 0
        ? "ok"
        : "warn";

  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-[0_20px_80px_rgba(0,0,0,0.35)]">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-violet-500/15 p-3 text-violet-300">
          <Radar className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-white">
            Quadro rapido di fine servizio
          </h2>
          <p className="mt-1 text-sm text-white/60">
            Qui non devi fare tutto. Devi capire cosa è stato chiuso bene, cosa
            va lasciato pronto per domani e quali nodi vanno presi in carico
            prima di archiviare il turno.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <OverviewCard
              title="Percorso"
              value="Giro di chiusura"
              hint="Locale, ordini, consegne, HACCP finale e conferma turno."
            />
            <OverviewCard
              title="Reparti"
              value={repartiValue}
              hint="Base per riordini, consegne e lavoro del giorno dopo."
              tone={repartiTone}
            />
            <OverviewCard
              title="HACCP"
              value={haccpValue}
              hint="Controllo finale specialistico prima di archiviare la giornata."
              tone={
                haccpTone === "ok"
                  ? "ok"
                  : haccpTone === "warn"
                    ? "warn"
                    : haccpTone === "critical"
                      ? "critical"
                      : "neutral"
              }
            />
            <OverviewCard
              title="Esito atteso"
              value="Turno pulito"
              hint="Chiudere bene oggi per non avvelenare domani."
              tone="ok"
            />
          </div>

          <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/70">
            Il percorso corretto è questo: chiudi{" "}
            <span className="font-semibold text-white">sala e locale</span>,
            sistemi{" "}
            <span className="font-semibold text-white">
              ordini, riordini e cose vive per domani
            </span>
            , prepari{" "}
            <span className="font-semibold text-white">
              debrief e passaggio consegne
            </span>
            , fai il controllo{" "}
            <span className="font-semibold text-white">HACCP finale</span>, poi
            archivi con{" "}
            <span className="font-semibold text-white">
              conferma chiusura
            </span>
            .
          </div>
        </div>
      </div>
    </section>
  );
}

function reorderPlaceholderForDepartment(name: string) {
  const low = name.trim().toLowerCase();

  if (low.includes("bar")) {
    return "Bevande, bicchieri, garnish, cannucce...";
  }
  if (low.includes("sala") || low.includes("ristorante")) {
    return "Tovaglioli, posate, calici, materiale servizio...";
  }
  if (low.includes("cucina")) {
    return "Ingredienti, basi, preparazioni, detergenti...";
  }
  if (low.includes("pizzeria")) {
    return "Farine, mozzarella, lievito, cartoni, impasti...";
  }
  if (low.includes("direzione")) {
    return "Segna richieste organizzative, acquisti, materiali o urgenze della direzione...";
  }

  return "Scrivi qui cosa serve per il prossimo approvvigionamento del reparto...";
}

type ServiceEndStepContentProps = {
  activeStepKey: EndStepKey;
  todayISO: string;
  reorderDepartments: DepartmentRow[];
  loadingReorderDepartments: boolean;
  reorderDepartmentsError: string | null;
  directorChecks: Record<DirectorClosingCheckKey, boolean>;
  setDirectorCheckAction: (
    key: DirectorClosingCheckKey,
    next: boolean,
  ) => void;
  haccpClosingBridge: HaccpClosingBridgeState;
  reorderCenterHref: string;
  reorderPrintHref: string;
  haccpHubHref: string;
  staffServiceOrdersHref: string;
  staffServiceOrdersPrintHref: string;
  openAssistantAction: (prefill: string) => void;
  openDocsAction: (question: string) => void;
  setActiveStepAction: (stepKey: EndStepKey) => void;
  debriefNote: string;
  setDebriefNoteAction: (value: string) => void;
  handoverNote: string;
  setHandoverNoteAction: (value: string) => void;
  closingStatus: ClosingStatus;
  setClosingStatusAction: (value: ClosingStatus) => void;
  closingNote: string;
  setClosingNoteAction: (value: string) => void;
  haccpOverrideEnabled: boolean;
  setHaccpOverrideEnabledAction: (value: boolean) => void;
  haccpOverrideNote: string;
  setHaccpOverrideNoteAction: (value: string) => void;
  hasClosingHaccpIssue: boolean;
  closingSaveError: string | null;
  closingSaveSuccess: string | null;
  savingClosing: boolean;
  restaurantId: string | null | undefined;
  onConfirmEndAction: () => void;
};

export default function ServiceEndStepContent(
  props: ServiceEndStepContentProps,
) {
  const reorderDepartmentNames = props.reorderDepartments.map((dept) => dept.name);

  const reorderIntroText =
    props.loadingReorderDepartments || reorderDepartmentNames.length === 0
      ? "Raccolta centralizzata del riordino dei reparti configurati, così chi gestisce acquisti o magazzino trova tutto in un solo foglio ordinato."
      : `Raccolta centralizzata del riordino per ${reorderDepartmentNames.join(", ")}, così chi gestisce acquisti o magazzino trova tutto in un solo foglio ordinato.`;

  const serviceOrderPills =
    reorderDepartmentNames.length > 0
      ? [...reorderDepartmentNames.slice(0, 4), "Priorità", "Persone coinvolte"]
      : ["Reparti", "Priorità", "Persone coinvolte"];

  const haccpClosingUi = checklistStatusUi(
    props.haccpClosingBridge.closingChecklistStatus,
  );
  const haccpReadinessTone = getHaccpReadinessTone(props.haccpClosingBridge);
  const haccpReadinessLabel = getHaccpReadinessLabel(props.haccpClosingBridge);

  const completionItems = [
    {
      key: "closure" as const,
      label: "Locale, sala e chiusura base",
      done: props.directorChecks.closure,
    },
    {
      key: "operations" as const,
      label: "Ordini, riordini e lavoro per domani",
      done: props.directorChecks.operations,
    },
    {
      key: "handover" as const,
      label: "Debrief e passaggio consegne",
      done: props.directorChecks.handover,
    },
    {
      key: "haccp" as const,
      label: "Controllo HACCP finale",
      done: props.directorChecks.haccp,
    },
  ];

  switch (props.activeStepKey) {
    case "overview":
      return (
        <div className="space-y-6">
          <ServiceClosureRadar
            departmentCount={reorderDepartmentNames.length}
            departmentsLoading={props.loadingReorderDepartments}
            departmentsError={props.reorderDepartmentsError}
            haccpState={props.haccpClosingBridge}
          />

          <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <StepPanel
              icon={Store}
              title="Chiudi il locale, non solo la pagina"
              description="Prima di tutto devi capire se il locale è davvero in sicurezza e pulito: ultimi tavoli, ripristino sala, aree clienti, materiali e basi del turno successivo."
              bullets={[
                "Controlla ultimi tavoli, sala e aree clienti",
                "Verifica ripristino base, lavaggi e materiali di servizio",
                "Chiudi ciò che non deve restare sospeso a locale vuoto",
              ]}
              primaryActionLabel="Apri gestione tavoli"
              primaryHref="/admin/tables/advanced-page"
            />

            <StepPanel
              icon={Package}
              title="Lascia lavoro chiaro per domani"
              description="Chiudere bene non vuol dire solo spegnere. Vuol dire lasciare chiaro cosa comprare, cosa fare, cosa mandare ai reparti e cosa non deve essere dimenticato."
              bullets={[
                "Verifica service orders, riordini e reparti",
                "Lascia indicazioni operative per il giorno dopo",
                "Non duplicare flussi già vivi: apri i moduli giusti",
              ]}
              primaryActionLabel="Apri centro riordini"
              primaryHref={props.reorderCenterHref}
              secondaryActionLabel="Apri ordini di servizio"
              secondaryHref="/admin/service-orders"
            />

            <StepPanel
              icon={Briefcase}
              title="Debrief e consegne"
              description="Dopo il concreto, devi lasciare memoria utile: cosa è successo, cosa non va ripetuto, chi arriva domani e cosa deve sapere senza indovinare."
              bullets={[
                "Chiudi il debrief del turno",
                "Scrivi un passaggio consegne utile davvero",
                "Lascia priorità e attenzioni per il prossimo servizio",
              ]}
              primaryActionLabel="Vai a debrief e consegne"
              primaryHref="/admin/service/end?step=handover"
            />

            <StepPanel
              icon={ShieldCheck}
              title="HACCP finale"
              description="HACCP in chiusura conta, ma non deve schiacciare tutta la pagina. Qui lo leggi come controllo specialistico finale prima di archiviare la giornata."
              bullets={[
                "Verifica checklist chiusura e temperature del giorno",
                "Chiudi eventuali fuori range o mancanze",
                "Prendi in carico ciò che deve restare tracciato",
              ]}
              primaryActionLabel="Apri centro HACCP"
              primaryHref={props.haccpHubHref}
            />
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Sparkles className="h-4 w-4 text-violet-300" />
                  Assistente e Docs
                </div>
                <div className="mt-1 max-w-3xl text-sm text-white/65">
                  Se vuoi una rilettura veloce di fine turno, puoi farti
                  preparare il passaggio consegne o una sintesi del lavoro da
                  lasciare pronto per domani.
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <ActionChip
                  icon={BookOpen}
                  label="Apri procedura"
                  onClickAction={() =>
                    props.openDocsAction(
                      "Procedura operativa di fine servizio, chiusura turno e passaggio consegne",
                    )
                  }
                />
                <ActionChip
                  icon={MessageCircle}
                  label="Chiedi all’assistente"
                  onClickAction={() =>
                    props.openAssistantAction(
                      "Aiutami a chiudere il servizio in modo ordinato: dimmi priorità, controlli finali, passaggio consegne e cosa verificare prima di domani.",
                    )
                  }
                />
              </div>
            </div>
          </section>
        </div>
      );

    case "closure":
      return (
        <div className="space-y-5">
          <StepPanel
            icon={UtensilsCrossed}
            title="Chiudi sala, locale e basi operative"
            description="Questo è il primo passaggio reale della chiusura: ultimi tavoli, riordino sala, aree clienti, ripristino materiali e controllo che il locale non stia lasciando problemi al turno di domani."
            statusLabel={
              props.directorChecks.closure ? "Controllato" : "Da verificare"
            }
            statusTone={props.directorChecks.closure ? "ok" : "warn"}
            bullets={[
              "Gestisci gli ultimi tavoli senza lasciare code operative",
              "Verifica riordino sala, aree clienti, bagni e spazi sensibili",
              "Controlla lavaggi, ripristino base e materiali del servizio",
            ]}
            primaryActionLabel="Apri gestione tavoli"
            primaryHref="/admin/tables/advanced-page"
          >
            <StepChecklistToggle
              checked={props.directorChecks.closure}
              onChangeAction={(next) =>
                props.setDirectorCheckAction("closure", next)
              }
              label="Segna chiusura locale verificata"
              hint="Usa questa spunta quando locale, sala e basi di chiusura non stanno lasciando problemi aperti per domani."
            />
          </StepPanel>
        </div>
      );

    case "operations":
      return (
        <div className="space-y-5">
          <StepPanel
            icon={ListTodo}
            title="Ordini di servizio per il prossimo turno"
            description="Qui non devi riscrivere il mondo. Devi usare i flussi vivi per lasciare istruzioni pratiche, priorità e invii utili al giorno dopo."
            statusLabel={
              props.directorChecks.operations ? "Controllato" : "Da verificare"
            }
            statusTone={props.directorChecks.operations ? "ok" : "warn"}
            bullets={[
              "Verifica service orders e ciò che va affidato al turno successivo",
              "Controlla riordini reparti e priorità magazzino/acquisti",
              "Usa stampa e invio reparti senza duplicare logiche già vive",
            ]}
            primaryActionLabel="Apri ordini di servizio"
            primaryHref="/admin/service-orders"
            secondaryActionLabel="Apri centro riordini"
            secondaryHref={props.reorderCenterHref}
          >
            <div className="grid grid-cols-1 gap-5">
              <div className="rounded-2xl border border-white/6 bg-black/20 p-4">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  {serviceOrderPills.map((label) => (
                    <TinyPill key={label} label={label} />
                  ))}
                </div>

                <div className="rounded-2xl border border-amber-400/15 bg-amber-500/5 p-4 text-sm leading-6 text-amber-100/90">
                  Il cuore operativo è già vivo nei moduli reali. Qui leggi il
                  senso del passaggio e apri i collegamenti giusti senza
                  costruire un doppione dentro la pagina di chiusura.
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <ActionChip
                    icon={Printer}
                    label="Stampa A4 ordini"
                    href={props.staffServiceOrdersPrintHref}
                  />
                  <ActionChip
                    icon={MessageCircle}
                    label="Apri invio reparti"
                    href={props.staffServiceOrdersHref}
                  />
                  <ActionChip
                    icon={Package}
                    label="Apri lista staff service orders"
                    href={props.staffServiceOrdersHref}
                  />
                </div>
              </div>

              <ReorderDispatchPanel />

              <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-cyan-500/20 backdrop-blur">
                <div className="flex items-start gap-4">
                  <div className="rounded-2xl bg-cyan-500/15 p-3 text-cyan-300">
                    <Package className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-white">
                        Riordino reparti
                      </h3>
                      <span className="rounded-full border border-cyan-400/20 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-200">
                        Ponte operativo
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-white/60">
                      {reorderIntroText}
                    </p>
                  </div>
                </div>

                <div className="mt-5 rounded-2xl border border-cyan-400/15 bg-cyan-500/5 p-4 text-sm leading-6 text-cyan-100/90">
                  I reparti mostrati qui sono reali, ma il lavoro vero resta
                  il centro riordini e il pannello dispatch già collegato.
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                  {props.loadingReorderDepartments ? (
                    <div className="rounded-2xl border border-white/6 bg-black/20 p-4 text-sm text-white/70 md:col-span-2 xl:col-span-4">
                      Caricamento reparti reali...
                    </div>
                  ) : props.reorderDepartments.length > 0 ? (
                    props.reorderDepartments.map((dept) => (
                      <div
                        key={dept.id}
                        className="rounded-2xl border border-white/6 bg-black/20 p-4"
                      >
                        <div className="text-sm font-semibold text-white">
                          {dept.name}
                        </div>
                        <textarea
                          readOnly
                          className="mt-3 min-h-[120px] w-full rounded-2xl border border-neutral-700 bg-neutral-900/70 px-3 py-3 text-sm text-white/70 outline-none placeholder:text-neutral-500"
                          placeholder={reorderPlaceholderForDepartment(
                            dept.name,
                          )}
                        />
                      </div>
                    ))
                  ) : (
                    <div className="rounded-2xl border border-white/6 bg-black/20 p-4 text-sm text-white/70 md:col-span-2 xl:col-span-4">
                      Nessun reparto configurato. Quando i reparti reali
                      saranno presenti, il foglio unico li mostrerà qui in
                      automatico.
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <ActionChip
                    icon={Printer}
                    label="Genera foglio A4"
                    href={props.reorderPrintHref}
                  />
                  <ActionChip
                    icon={MessageCircle}
                    label="Apri centro riordini"
                    href={props.reorderCenterHref}
                  />
                </div>
              </section>

              <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-violet-500/20 backdrop-blur">
                <div className="flex items-start gap-4">
                  <div className="rounded-2xl bg-violet-500/15 p-3 text-violet-300">
                    <MessagesSquare className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-white">
                        Invio link reparti
                      </h3>
                      <span className="rounded-full border border-violet-400/20 bg-violet-500/15 px-2.5 py-1 text-[11px] font-medium text-violet-200">
                        Flusso disponibile
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-white/60">
                      Da qui il direttore entra nel flusso rapido per scegliere
                      reparto, persona giusta del turno e inviare il link
                      compilabile dal telefono.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_0.9fr]">
                  <div className="rounded-2xl border border-white/6 bg-black/20 p-4">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <TinyPill label="Link reparto" />
                      <TinyPill label="Telefono" />
                      <TinyPill label="WhatsApp" />
                      <TinyPill label="Risposta reparto" />
                      <TinyPill label="Centro controllo" />
                    </div>

                    <div className="space-y-2">
                      {[
                        "Scegli il reparto da coinvolgere",
                        "Scegli la persona reale del turno",
                        "Genera il link compilabile",
                        "Invia il link su WhatsApp",
                        "Ricevi il ritorno reparto nel dettaglio ordine",
                      ].map((item) => (
                        <div
                          key={item}
                          className="flex items-start gap-3 rounded-2xl border border-white/6 bg-white/[0.03] px-3 py-2.5"
                        >
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
                          <span className="text-sm text-white/80">{item}</span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        href={props.staffServiceOrdersHref}
                        className="inline-flex items-center gap-2 rounded-2xl border border-violet-400/20 bg-violet-500/10 px-4 py-3 text-sm font-semibold text-violet-100 transition hover:bg-violet-500/15"
                      >
                        <Smartphone className="h-4 w-4" />
                        Apri invio link reparti
                        <ArrowRight className="h-4 w-4" />
                      </Link>

                      <Link
                        href="/admin/service-orders"
                        className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
                      >
                        <ClipboardList className="h-4 w-4" />
                        Vedi ordini di servizio
                      </Link>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/6 bg-white/[0.03] p-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <UserRound className="h-4 w-4 text-violet-300" />
                      Uso rapido consigliato
                    </div>

                    <div className="mt-3 space-y-3 text-sm text-white/75">
                      <div className="rounded-2xl border border-white/6 bg-black/20 p-3">
                        Apri la lista reparti del giorno.
                      </div>
                      <div className="rounded-2xl border border-white/6 bg-black/20 p-3">
                        Scegli chi riceve davvero il link, senza mandarlo a chi è
                        di riposo.
                      </div>
                      <div className="rounded-2xl border border-white/6 bg-black/20 p-3">
                        Invia e raccogli il ritorno reparto senza dare accesso
                        completo al pannello.
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <StepChecklistToggle
                checked={props.directorChecks.operations}
                onChangeAction={(next) =>
                  props.setDirectorCheckAction("operations", next)
                }
                label="Segna ordini, riordini e lavoro per domani verificati"
                hint="Usa questa spunta quando service orders, riordini e invii ai reparti sono stati controllati e non stai lasciando lavoro muto al turno successivo."
              />
            </div>
          </StepPanel>
        </div>
      );

    case "handover":
      return (
        <div className="space-y-5">
          <StepPanel
            icon={Briefcase}
            title="Debrief e passaggio consegne"
            description="Questo passaggio arriva dopo il concreto. Prima chiudi il lavoro, poi lasci memoria utile: cosa è successo, cosa va corretto, cosa chi apre domani deve trovare già chiaro."
            statusLabel={
              props.directorChecks.handover ? "Controllato" : "Da verificare"
            }
            statusTone={props.directorChecks.handover ? "ok" : "warn"}
            bullets={[
              "Scrivi cosa è andato bene e cosa va corretto",
              "Lascia priorità vere per il turno successivo",
              "Evita note vaghe: chi apre domani deve capire subito",
            ]}
          >
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <label className="text-sm font-semibold text-white">
                  Debrief turno
                </label>
                <textarea
                  value={props.debriefNote}
                  onChange={(e) => props.setDebriefNoteAction(e.target.value)}
                  placeholder="Cosa è andato bene, cosa è andato male, cosa va ricordato domani..."
                  className="mt-3 min-h-[160px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                />
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <label className="text-sm font-semibold text-white">
                  Passaggio consegne
                </label>
                <textarea
                  value={props.handoverNote}
                  onChange={(e) => props.setHandoverNoteAction(e.target.value)}
                  placeholder="Lascia qui le consegne operative per il prossimo turno: priorità, materiali, tavoli, anomalie, reparti..."
                  className="mt-3 min-h-[160px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <ActionChip
                icon={BookOpen}
                label="Procedura chiusura"
                onClickAction={() =>
                  props.openDocsAction(
                    "Procedura operativa di fine servizio, chiusura turno e passaggio consegne",
                  )
                }
              />
              <ActionChip
                icon={MessageCircle}
                label="Apri assistente"
                onClickAction={() =>
                  props.openAssistantAction(
                    "Preparami un passaggio consegne chiaro per il prossimo turno partendo dalle attività di fine servizio.",
                  )
                }
              />
            </div>

            <div className="mt-4">
              <StepChecklistToggle
                checked={props.directorChecks.handover}
                onChangeAction={(next) =>
                  props.setDirectorCheckAction("handover", next)
                }
                label="Segna debrief e consegne verificati"
                hint="Usa questa spunta quando hai lasciato una traccia utile e leggibile per chi apre o prosegue il lavoro domani."
              />
            </div>
          </StepPanel>
        </div>
      );

    case "haccp": {
      const haccpClosingItems = props.haccpClosingBridge.loading
        ? [
            "Lettura in corso dello stato HACCP di chiusura",
            "Checklist chiusura del giorno in caricamento dal modulo reale",
            "Apri il centro HACCP per completare o verificare i controlli finali",
          ]
        : props.haccpClosingBridge.error
          ? [
              "Stato HACCP di chiusura non leggibile in questo momento",
              "Verifica checklist chiusura e temperature nel centro HACCP",
              "Controlla che run del giorno e dati base siano accessibili",
            ]
          : [
              `Checklist chiusura: ${haccpClosingUi.value}`,
              props.haccpClosingBridge.assetCount > 0
                ? `Temperature registrate oggi: ${props.haccpClosingBridge.loggedAssetCount}/${props.haccpClosingBridge.assetCount} asset`
                : "Nessun asset HACCP attivo configurato",
              props.haccpClosingBridge.outOfRangeAssetCount > 0
                ? `Asset fuori range da verificare subito: ${props.haccpClosingBridge.outOfRangeAssetCount}`
                : "Nessun asset fuori range rilevato",
              props.haccpClosingBridge.assetCount > 0 &&
              props.haccpClosingBridge.missingAssetCount > 0
                ? `Asset senza temperatura del giorno: ${props.haccpClosingBridge.missingAssetCount}`
                : "Nessuna temperatura del giorno mancante",
            ];

      return (
        <div className="space-y-5">
          <StepPanel
            icon={ShieldCheck}
            title="Controllo HACCP finale"
            description="Qui fai l'ultimo controllo specialistico prima di archiviare la giornata. HACCP resta importante, ma non deve divorare la logica operativa della chiusura."
            statusLabel={haccpReadinessLabel}
            statusTone={
              haccpReadinessTone === "ok"
                ? "ok"
                : haccpReadinessTone === "warn"
                  ? "warn"
                  : haccpReadinessTone === "critical"
                    ? "critical"
                    : "neutral"
            }
            bullets={haccpClosingItems}
            primaryActionLabel="Apri centro HACCP"
            primaryHref={props.haccpHubHref}
          >
            <div className="flex flex-wrap gap-2">
              <ActionChip
                icon={BookOpen}
                label="Procedura HACCP"
                onClickAction={() =>
                  props.openDocsAction(
                    "Procedura operativa di fine servizio, checklist HACCP chiusura e controlli finali del turno.",
                  )
                }
              />
            </div>

            {props.haccpClosingBridge.error ? (
              <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
                {props.haccpClosingBridge.error}
              </div>
            ) : null}

            <div className="mt-4">
              <StepChecklistToggle
                checked={props.directorChecks.haccp}
                onChangeAction={(next) =>
                  props.setDirectorCheckAction("haccp", next)
                }
                label="Segna controllo HACCP finale preso in carico"
                hint="Usa questa spunta quando hai verificato il quadro HACCP di chiusura e sai se il turno è davvero archiviabile oppure richiede presa in carico responsabile."
              />
            </div>
          </StepPanel>
        </div>
      );
    }

    case "confirmation":
      return (
        <div className="space-y-5">
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-violet-500/20 backdrop-blur">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-violet-500/15 p-3 text-violet-300">
                <CheckSquare className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white">
                    Riepilogo finale prima della chiusura
                  </h2>
                  <span className="rounded-full border border-violet-400/20 bg-violet-500/15 px-2.5 py-1 text-[11px] font-medium text-violet-200">
                    Controllo finale
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60">
                  Qui rileggi il giro del direttore. La chiusura finale deve
                  arrivare solo dopo aver capito cosa è stato chiuso bene, cosa
                  resta da attenzionare e cosa stai lasciando pronto per
                  domani.
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 xl:grid-cols-2">
              {completionItems.map((item) => (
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
                    <div>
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

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-violet-500/20 backdrop-blur">
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-4">
                <div className="rounded-2xl bg-violet-500/15 p-3 text-violet-300">
                  <Save className="h-5 w-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-white">
                      Conferma reale fine servizio
                    </h2>
                    <span className="rounded-full border border-violet-400/20 bg-violet-500/15 px-2.5 py-1 text-[11px] font-medium text-violet-200">
                      Persistenza attiva
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-white/60">
                    Qui salvi davvero la chiusura del turno. La conferma crea
                    memoria operativa viva sullo shift del giorno, con debrief,
                    passaggio consegne e riepilogo delle verifiche.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <label className="text-sm font-semibold text-white">
                    Stato chiusura
                  </label>
                  <select
                    value={props.closingStatus}
                    onChange={(e) =>
                      props.setClosingStatusAction(
                        e.target.value as ClosingStatus,
                      )
                    }
                    className="mt-3 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none"
                  >
                    <option value="regolare">Regolare</option>
                    <option value="con_anomalie">Con anomalie</option>
                  </select>

                  <div className="mt-3 text-xs leading-5 text-white/50">
                    Questo valore entra nella memoria operativa della chiusura
                    turno.
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4 xl:col-span-2">
                  <label className="text-sm font-semibold text-white">
                    Nota responsabile
                  </label>
                  <textarea
                    value={props.closingNote}
                    onChange={(e) => props.setClosingNoteAction(e.target.value)}
                    placeholder="Scrivi qui anomalie vere, attenzioni da lasciare o decisioni prese in chiusura..."
                    className="mt-3 min-h-[110px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                  />
                </div>

                {props.hasClosingHaccpIssue ? (
                  <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4 xl:col-span-3">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-amber-100">
                          Criticità HACCP ancora aperte in chiusura
                        </div>
                        <div className="mt-1 text-sm leading-6 text-amber-100/85">
                          Puoi comunque chiudere il turno solo se il
                          responsabile prende in carico la situazione. In quel
                          caso viene salvato anche un evento memoria{" "}
                          <span className="font-semibold">haccp_override</span>.
                        </div>

                        <label className="mt-4 flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                          <input
                            type="checkbox"
                            checked={props.haccpOverrideEnabled}
                            onChange={(e) =>
                              props.setHaccpOverrideEnabledAction(
                                e.target.checked,
                              )
                            }
                            className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-violet-500"
                          />
                          <div>
                            <div className="text-sm font-semibold text-white">
                              Procedi comunque con presa in carico responsabile
                            </div>
                            <div className="mt-1 text-xs leading-5 text-white/60">
                              Usa questo solo se la criticità è stata capita,
                              presa in carico e tracciata.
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
                              placeholder="Scrivi perché stai chiudendo il turno nonostante la criticità HACCP, chi la prende in carico e cosa va fatto dopo..."
                              className="mt-3 min-h-[120px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                            />
                            <div className="mt-2 text-xs leading-5 text-white/55">
                              Questa nota è obbligatoria e serve per Director,
                              memoria operativa e follow-up del turno
                              successivo.
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>

              {props.closingSaveError ? (
                <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
                  {props.closingSaveError}
                </div>
              ) : null}

              {props.closingSaveSuccess ? (
                <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-100">
                  {props.closingSaveSuccess}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={props.onConfirmEndAction}
                  disabled={props.savingClosing || !props.restaurantId}
                  className="inline-flex items-center gap-2 rounded-2xl bg-violet-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {props.savingClosing
                    ? "Salvataggio in corso..."
                    : "Conferma fine servizio"}
                </button>

                <div className="text-xs text-white/50">
                  Salva su shift del giorno {props.todayISO} usando la memoria
                  operativa WePAX.
                </div>
              </div>
            </div>
          </section>
        </div>
      );

    default:
      return null;
  }
}