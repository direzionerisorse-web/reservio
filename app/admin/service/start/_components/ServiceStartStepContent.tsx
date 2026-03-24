"use client";

import {
  BookOpen,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  MessageCircle,
  Package,
  Save,
  ShieldCheck,
  Sparkles,
  Store,
  Users2,
  UtensilsCrossed,
  Wallet,
  AlertTriangle,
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
};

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
      className={`rounded-3xl border p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur ${toneClasses}`}
    >
      <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/45">
        {props.kicker}
      </div>
      <h3 className="mt-2 text-lg font-semibold text-white">{props.title}</h3>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-white/65">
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
    <div className={`rounded-2xl border p-4 text-sm leading-6 ${toneClasses}`}>
      <div className="text-sm font-semibold text-white">{props.title}</div>
      <div className="mt-1">{props.children}</div>
    </div>
  );
}

export default function ServiceStartStepContent(
  props: ServiceStartStepContentProps,
) {
  switch (props.activeStepKey) {
    case "overview":
      return (
        <div className="space-y-6">
          <StepFocusStrip
            kicker="Command Snapshot"
            title="Leggi il quadro e scegli da dove partire"
            summary="Questo non è uno step da compilare. È il punto da cui il direttore legge il servizio, individua i punti sensibili e decide l’ordine operativo del giro."
          />

          <ServiceOpeningRadar
            departmentCount={props.departmentNames.length}
            departmentsLoading={props.departmentsLoading}
            departmentsError={props.departmentsError}
            haccpState={props.haccpOpeningBridge}
          />

          <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <StepPanel
              icon={Users2}
              title="Squadra e presenze"
              description="Parti dalle persone. Se qui c’è una crepa, tutto il servizio si trascina dietro il problema."
              bullets={[
                "Controlla chi c’è davvero sul turno",
                "Individua assenze, ritardi e ruoli scoperti",
                "Capisci subito cosa va ridistribuito o comunicato",
              ]}
              primaryActionLabel="Apri staff"
              primaryHref="/admin/staff"
            />

            <StepPanel
              icon={Package}
              title="Reparti e merci"
              description="Qui scopri cosa manca davvero prima dell’apertura: stock, assetti, materiali e richieste urgenti."
              bullets={[
                "Fai il giro reparti e verifica le mancanze",
                "Controlla riordini, richieste e punti scoperti",
                "Segnala subito ciò che impatta servizio e menu",
              ]}
              primaryActionLabel="Apri riordini reparti"
              primaryHref="/admin/reorders"
              secondaryActionLabel="Apri service orders"
              secondaryHref="/admin/service-orders"
            />

            <StepPanel
              icon={Store}
              title="Sala, tavoli, prenotazioni, eventi"
              description="Qui leggi la parte visibile del servizio: carico sala, assetto tavoli, richieste speciali ed eventuali eventi."
              bullets={[
                "Verifica prenotazioni del giorno e carico sala",
                "Controlla tavoli, aree e assetto operativo",
                "Allinea setup ed esigenze speciali prima dell’accoglienza",
              ]}
              primaryActionLabel="Apri prenotazioni di oggi"
              primaryHref="/admin/reservations/oggi"
              secondaryActionLabel="Apri gestione tavoli"
              secondaryHref="/admin/tables/advanced-page"
            />

            <StepPanel
              icon={Wallet}
              title="Strumenti di servizio"
              description="Ultimo controllo materiale: cassa, POS, palmari, stampanti e tutto ciò che può inceppare il servizio appena parte."
              bullets={[
                "Controlla cassa, cambio cash e POS",
                "Verifica palmari, batterie, stampanti e rotoli",
                "Assicurati che gli strumenti siano davvero pronti",
              ]}
              primaryActionLabel="Apri service orders"
              primaryHref="/admin/service-orders"
            />
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] backdrop-blur">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Sparkles className="h-4 w-4 text-sky-300" />
                  Supporto rapido
                </div>
                <div className="mt-1 max-w-3xl text-sm text-white/65">
                  Se vuoi, puoi farti preparare un giro operativo o una bozza
                  briefing prima di entrare nei moduli veri.
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <ActionChip
                  icon={BookOpen}
                  label="Apri procedura"
                  onClickAction={() =>
                    props.openDocsAction(
                      "Procedura operativa di apertura servizio, controllo squadra, reparti, sala ed eventi.",
                    )
                  }
                />
                <ActionChip
                  icon={MessageCircle}
                  label="Chiedi all’assistente"
                  onClickAction={() =>
                    props.openAssistantAction(
                      "Aiutami a fare il giro direttivo di apertura: squadra, merci, reparti, sala, eventi, strumenti e briefing finale.",
                    )
                  }
                />
              </div>
            </div>
          </section>
        </div>
      );

    case "staff":
      return (
        <div className="space-y-5">
          <StepFocusStrip
            kicker="Verifica operativa"
            title="Controlla la squadra prima di controllare il resto"
            summary="Questo step serve a capire se il servizio ha davvero copertura sufficiente. Prima leggi le persone, poi il resto del locale."
            tone={props.directorChecks.staff ? "ok" : "warn"}
          />

          <StepPanel
            icon={Users2}
            title="Squadra e presenze"
            description="Verifica presenze reali, ruoli scoperti e criticità da redistribuire subito."
            statusLabel={props.directorChecks.staff ? "Controllato" : "Da verificare"}
            statusTone={props.directorChecks.staff ? "ok" : "warn"}
            bullets={[
              "Controlla le presenze reali del turno",
              "Verifica assenze, ritardi e ruoli scoperti",
              "Capisci se serve ribilanciare reparti o funzioni",
            ]}
            primaryActionLabel="Apri staff"
            primaryHref="/admin/staff"
          >
            <StepChecklistToggle
              checked={props.directorChecks.staff}
              onChangeAction={(next) =>
                props.setDirectorCheckAction("staff", next)
              }
              label="Segna squadra verificata"
              hint="Usa questa spunta quando hai letto presenze e criticità e sai già cosa va comunicato nel briefing."
            />
          </StepPanel>
        </div>
      );

    case "departments":
      return (
        <div className="space-y-5">
          <StepFocusStrip
            kicker="Verifica operativa"
            title="Fai il giro reparti e scopri cosa manca davvero"
            summary="Qui il direttore intercetta mancanze, rotture stock e reparti fragili prima che il problema arrivi in sala."
            tone={props.directorChecks.departments ? "ok" : "warn"}
          />

          <StepPanel
            icon={Package}
            title="Reparti, merci e mancanze"
            description="Leggi la tenuta dei reparti e segnala subito ciò che può impattare servizio, menu o tempistiche."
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
            primaryActionLabel="Apri riordini reparti"
            primaryHref="/admin/reorders"
            secondaryActionLabel="Apri service orders"
            secondaryHref="/admin/service-orders"
          >
            <StepChecklistToggle
              checked={props.directorChecks.departments}
              onChangeAction={(next) =>
                props.setDirectorCheckAction("departments", next)
              }
              label="Segna giro reparti completato"
              hint="Usa questa spunta quando hai capito cosa manca davvero e cosa va riportato al team."
            />
          </StepPanel>
        </div>
      );

    case "dining":
      return (
        <div className="space-y-5">
          <StepFocusStrip
            kicker="Verifica operativa"
            title="Allinea sala, tavoli, prenotazioni ed eventi"
            summary="Questo step controlla la superficie visibile del servizio: carico sala, assetto tavoli, richieste particolari ed eventi."
            tone={props.directorChecks.dining ? "ok" : "warn"}
          />

          <StepPanel
            icon={UtensilsCrossed}
            title="Sala, prenotazioni, tavoli ed eventi"
            description="Controlla assetto sala, distribuzione carico e punti sensibili prima dell’accoglienza."
            statusLabel={props.directorChecks.dining ? "Controllato" : "Da verificare"}
            statusTone={props.directorChecks.dining ? "ok" : "warn"}
            bullets={[
              "Verifica prenotazioni del giorno e carico previsto",
              "Controlla tavoli, aree e assegnazioni operative",
              "Allinea setup, eventi e richieste particolari",
            ]}
            primaryActionLabel="Apri prenotazioni di oggi"
            primaryHref="/admin/reservations/oggi"
            secondaryActionLabel="Apri eventi"
            secondaryHref="/admin/events/manage"
          >
            <div className="flex flex-wrap gap-2">
              <ActionChip
                icon={CalendarClock}
                label="Apri gestione tavoli"
                href="/admin/tables/advanced-page"
              />
            </div>

            <div className="mt-4">
              <StepChecklistToggle
                checked={props.directorChecks.dining}
                onChangeAction={(next) =>
                  props.setDirectorCheckAction("dining", next)
                }
                label="Segna sala e prenotazioni verificate"
                hint="Usa questa spunta quando assetto sala, tavoli, prenotazioni ed eventi del giorno sono stati davvero controllati."
              />
            </div>
          </StepPanel>
        </div>
      );

    case "tools":
      return (
        <div className="space-y-5">
          <StepFocusStrip
            kicker="Verifica operativa"
            title="Togli le sabbie nelle ruote prima dell’apertura"
            summary="Questo step intercetta i blocchi piccoli ma pericolosi: POS, cassa, palmari, carta, batterie e materiali di servizio."
            tone={props.directorChecks.tools ? "ok" : "warn"}
          />

          <StepPanel
            icon={Wallet}
            title="Strumenti di servizio"
            description="Controlla gli strumenti che devono funzionare senza attrito appena il locale apre."
            statusLabel={props.directorChecks.tools ? "Controllato" : "Da verificare"}
            statusTone={props.directorChecks.tools ? "ok" : "warn"}
            bullets={[
              "Controlla cassa, cambio cash e POS",
              "Verifica palmari, batterie, stampanti e rotoli carta",
              "Assicurati che gli strumenti di servizio siano pronti davvero",
            ]}
            primaryActionLabel="Apri service orders"
            primaryHref="/admin/service-orders"
          >
            <StepChecklistToggle
              checked={props.directorChecks.tools}
              onChangeAction={(next) =>
                props.setDirectorCheckAction("tools", next)
              }
              label="Segna strumenti verificati"
              hint="Usa questa spunta quando cassa, POS, palmari e materiali di servizio non rischiano di fermarti a locale aperto."
            />
          </StepPanel>
        </div>
      );

    case "briefing":
      return (
        <div className="space-y-5">
          <StepFocusStrip
            kicker="Allineamento finale"
            title="Chiudi il giro e prepara il briefing"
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
            primaryActionLabel="Apri briefing"
            primaryHref="/admin/ops/briefing"
          >
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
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
        </div>
      );

    case "haccp": {
      const haccpBullets = props.haccpOpeningBridge.loading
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
            ];

      return (
        <div className="space-y-5">
          <StepFocusStrip
            kicker="Controllo specialistico"
            title="Chiudi il quadro HACCP prima dell’avvio"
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
            bullets={haccpBullets}
            primaryActionLabel="Apri centro HACCP"
            primaryHref={props.haccpHubHref}
          >
            <div className="flex flex-wrap gap-2">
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
        </div>
      );
    }

    case "confirmation":
      return (
        <div className="space-y-5">
          <StepFocusStrip
            kicker="Conferma ufficiale"
            title="Rileggi il giro e salva l’avvio del turno"
            summary="Questa è la chiusura operativa del percorso. Prima rileggi cosa è stato davvero verificato, poi conferma l’inizio servizio."
            tone="ok"
          />

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
                <CheckSquare className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white">
                    Quadro finale del giro direttivo
                  </h2>
                  <span className="rounded-full border border-sky-400/20 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200">
                    Review
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60">
                  Ogni blocco qui sotto riporta a uno step reale del percorso.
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

          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur">
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-4">
                <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
                  <Save className="h-5 w-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-white">
                      Conferma reale inizio servizio
                    </h2>
                    <span className="rounded-full border border-sky-400/20 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200">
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

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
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

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4 xl:col-span-2">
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
                  <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4 xl:col-span-3">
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

                        <label className="mt-4 flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                          <input
                            type="checkbox"
                            checked={props.haccpOverrideEnabled}
                            onChange={(e) =>
                              props.setHaccpOverrideEnabledAction(
                                e.target.checked,
                              )
                            }
                            className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-500"
                          />
                          <div>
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

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={props.onConfirmStartAction}
                  disabled={props.savingOpening || !props.restaurantId}
                  className="inline-flex items-center gap-2 rounded-2xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {props.savingOpening
                    ? "Salvataggio in corso..."
                    : "Conferma inizio servizio"}
                </button>

                <div className="text-xs text-white/50">
                  Salva su shift del giorno {props.serviceDate} usando la memoria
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