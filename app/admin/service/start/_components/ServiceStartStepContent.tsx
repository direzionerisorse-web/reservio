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

export default function ServiceStartStepContent(
  props: ServiceStartStepContentProps,
) {
  switch (props.activeStepKey) {
    case "overview":
      return (
        <div className="space-y-6">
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
              description="Il primo giro è sulle persone. Verifica chi c'è davvero, chi manca, chi è in ritardo e quali ruoli possono creare buche in servizio."
              bullets={[
                "Controlla le presenze reali del turno",
                "Verifica ruoli scoperti, ritardi o assenze",
                "Individua subito criticità staff da comunicare",
              ]}
              primaryActionLabel="Apri staff"
              primaryHref="/admin/staff"
            />

            <StepPanel
              icon={Package}
              title="Reparti e merci"
              description="Prima del briefing devi capire cosa manca davvero: rotture stock, reparti non pronti, materiali assenti o problemi da rimettere in riga."
              bullets={[
                "Fai il giro reparti e verifica cosa manca",
                "Controlla riordini, richieste e criticità aperte",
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
              description="Qui il direttore guarda l'assetto fisico e commerciale del servizio: mise en place, assegnazioni per area, tavoli, eventi e richieste particolari."
              bullets={[
                "Verifica prenotazioni del giorno e carico sala",
                "Controlla tavoli, aree ed eventuali eventi",
                "Allinea preparazione sala e allestimenti necessari",
              ]}
              primaryActionLabel="Apri prenotazioni di oggi"
              primaryHref="/admin/reservations/oggi"
              secondaryActionLabel="Apri gestione tavoli"
              secondaryHref="/admin/tables/advanced-page"
            />

            <StepPanel
              icon={Wallet}
              title="Strumenti di servizio"
              description="Ultimo controllo materiale prima del briefing: cassa, cambio, POS, palmari, carta stampanti, batterie e strumenti che bloccano il servizio se mancano."
              bullets={[
                "Controlla cassa, cambio cash e POS",
                "Verifica palmari, stampanti e rotoli carta",
                "Assicurati che i materiali di servizio siano pronti",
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
                  Assistente e Docs
                </div>
                <div className="mt-1 max-w-3xl text-sm text-white/65">
                  Se vuoi una rilettura veloce prima del giro, puoi farti
                  preparare un percorso di apertura o il briefing del team.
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
          <StepPanel
            icon={Users2}
            title="Verifica squadra e presenze"
            description="Il direttore parte da qui: senza persone giuste al posto giusto, tutto il resto si piega. Questo step serve per vedere chi c'è, chi manca e cosa va ridistribuito subito."
            statusLabel={props.directorChecks.staff ? "Controllato" : "Da verificare"}
            statusTone={props.directorChecks.staff ? "ok" : "warn"}
            bullets={[
              "Controlla le presenze reali del turno",
              "Verifica eventuali assenze, ritardi o ruoli scoperti",
              "Capisci se serve ribilanciare reparti o comunicare criticità",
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
              hint="Usa questa spunta quando hai controllato presenze e criticità staff e sai già cosa dire nel briefing."
            />
          </StepPanel>
        </div>
      );

    case "departments":
      return (
        <div className="space-y-5">
          <StepPanel
            icon={Package}
            title="Giro reparti, merci e mancanze"
            description="Questo è uno dei passaggi più veri del pre-servizio. Qui devi scoprire cosa manca, cosa si sta rompendo, cosa non è pronto e quali reparti vanno sostenuti subito."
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
              "Verifica attrezzature, materiali e situazioni che impattano il servizio",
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
              hint="Usa questa spunta quando hai capito cosa manca davvero e cosa va comunicato al team prima dell'apertura."
            />
          </StepPanel>
        </div>
      );

    case "dining":
      return (
        <div className="space-y-5">
          <StepPanel
            icon={UtensilsCrossed}
            title="Sala, prenotazioni, tavoli ed eventi"
            description="Qui controlli la parte visibile del servizio: assetto sala, mise en place, distribuzione prenotazioni, aree, tavoli ed eventuali preparazioni legate a eventi o richieste particolari."
            statusLabel={props.directorChecks.dining ? "Controllato" : "Da verificare"}
            statusTone={props.directorChecks.dining ? "ok" : "warn"}
            bullets={[
              "Verifica prenotazioni del giorno e carico previsto",
              "Controlla tavoli, aree e assegnazioni per sala",
              "Allinea eventi, setup e richieste particolari prima dell'accoglienza",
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
          <StepPanel
            icon={Wallet}
            title="Strumenti che fanno partire davvero il servizio"
            description="Questo step serve per togliere le classiche sabbie nelle ruote del locale: cassa senza cambio, POS in affanno, palmari scarichi, stampanti senza carta, materiali mancanti."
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
          <StepPanel
            icon={Briefcase}
            title="Briefing prima dell'apertura"
            description="Il briefing arriva qui, non all'inizio. Prima fai il giro, poi dici al team cosa c'è da sapere: chi manca, cosa manca, cosa si vende, quali tavoli attenzionare e quali eventi richiedono disciplina."
            statusLabel={
              props.directorChecks.briefing ? "Pronto o chiuso" : "Da preparare"
            }
            statusTone={props.directorChecks.briefing ? "ok" : "warn"}
            bullets={[
              "Riporta criticità staff, merci mancanti e piatti da sospendere",
              "Condividi tavoli, aree ed eventi da attenzionare",
              "Chiudi le priorità operative prima dell'accoglienza clienti",
            ]}
            primaryActionLabel="Apri briefing"
            primaryHref="/admin/ops/briefing"
          >
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <label className="text-sm font-semibold text-white">
                  Appunti briefing da portare nel turno
                </label>
                <textarea
                  value={props.briefingNote}
                  onChange={(e) => props.setBriefingNoteAction(e.target.value)}
                  placeholder="Scrivi qui le cose davvero utili da dire: mancanze, attenzioni, tavoli, eventi, personale, menu, priorità..."
                  className="mt-3 min-h-[140px] w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-white/35"
                />
                <div className="mt-2 text-xs leading-5 text-white/50">
                  Questo testo, se lasciato compilato, viene salvato anche come
                  briefing dello shift nel momento della conferma finale.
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

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/70">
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
                </div>
              </div>
            </div>
          </StepPanel>
        </div>
      );

    case "haccp": {
      const haccpBullets = props.haccpOpeningBridge.loading
        ? [
            "Lettura in corso dello stato HACCP del giorno",
            "Checklist apertura e temperature stanno arrivando dal modulo reale",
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
          <StepPanel
            icon={ShieldCheck}
            title="Controllo HACCP finale"
            description="Qui fai l'ultimo controllo specialistico prima di aprire. HACCP resta importante, ma nel percorso del direttore arriva dopo squadra, reparti, sala e briefing."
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
                hint="Usa questa spunta quando hai verificato il quadro HACCP e sai se il turno è pronto oppure richiede presa in carico responsabile."
              />
            </div>
          </StepPanel>
        </div>
      );
    }

    case "confirmation":
      return (
        <div className="space-y-5">
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ring-sky-500/20 backdrop-blur">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
                <CheckSquare className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white">
                    Riepilogo finale prima dell'apertura
                  </h2>
                  <span className="rounded-full border border-sky-400/20 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200">
                    Controllo finale
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/60">
                  Qui rileggi il giro del direttore. La conferma finale deve
                  arrivare solo dopo aver capito cosa è pronto, cosa manca e
                  cosa stai prendendo in carico davvero.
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
                    Qui salvi davvero l'apertura del turno. La conferma crea
                    memoria operativa sullo shift del giorno e include anche il
                    riepilogo delle verifiche fatte.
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
                          Criticità HACCP ancora aperte in apertura
                        </div>
                        <div className="mt-1 text-sm leading-6 text-amber-100/85">
                          Puoi comunque confermare l'avvio solo se il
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
                            className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-500"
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