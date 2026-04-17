"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import type { Database } from "@/lib/supabase/database.types";
import { useRestaurantStore } from "@/lib/store";
import ServiceStartHeader from "./_components/ServiceStartHeader";
import ServiceStartStepContent from "./_components/ServiceStartStepContent";
import {
  WizardStepsNav,
  WizardStepIntro,
  WizardStepFooter,
} from "./_components/ServiceWizardPrimitives";
import type {
  DepartmentRow,
  ShiftRow,
  OpeningStatus,
  ChecklistRunStatus,
  HaccpChecklistProgress,
  HaccpChecklistRow,
  HaccpChecklistItemRow,
  HaccpChecklistRunRow,
  HaccpChecklistRunItemRow,
  HaccpOpeningBridgeState,
  HaccpReadinessTone,
  StartStepKey,
  DirectorCheckKey,
  WizardStepDef,
  ToolCheckKey,
  ToolCheckState,
  ToolChecksRecord,
} from "./_components/serviceStartTypes";

type OpsMemoryInsert = Database["public"]["Tables"]["ops_memory_items"]["Insert"];

function getRomeISODate() {
  try {
    const s = new Date().toLocaleDateString("en-CA", {
      timeZone: "Europe/Rome",
    });
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  } catch {}
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function addDaysISO(dateISO: string, days: number) {
  const [year, month, day] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

async function ensureShift(
  restaurantId: string,
  serviceDate: string,
): Promise<ShiftRow> {
  const payload = {
    restaurant_id: restaurantId,
    service_date: serviceDate,
    label: "Servizio",
  };

  const { data, error } = await supabase
    .from("service_shifts")
    .upsert(payload, { onConflict: "restaurant_id,service_date" })
    .select("id,restaurant_id,service_date,label")
    .single();

  if (error) throw error;

  if (
    !data ||
    typeof data.id !== "string" ||
    typeof data.restaurant_id !== "string" ||
    typeof data.service_date !== "string"
  ) {
    throw new Error("Shift del giorno non valido.");
  }

  return {
    id: data.id,
    restaurant_id: data.restaurant_id,
    service_date: data.service_date,
    label: typeof data.label === "string" ? data.label : null,
  };
}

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
  state: HaccpOpeningBridgeState,
): HaccpReadinessTone {
  if (state.loading || state.error) return "neutral";
  if (state.outOfRangeAssetCount > 0) return "critical";
  if (state.openingChecklistStatus !== "completed") return "warn";
  if (state.missingAssetCount > 0) return "warn";
  return "ok";
}

function getHaccpReadinessLabel(state: HaccpOpeningBridgeState) {
  if (state.loading) return "In lettura";
  if (state.error) return "Verifica dati";
  if (state.outOfRangeAssetCount > 0) return "Blocco da verificare";
  if (state.openingChecklistStatus !== "completed") return "Da completare";
  if (state.missingAssetCount > 0) return "Controlli mancanti";
  return "Pronto";
}

function getToolCheckLabel(key: ToolCheckKey) {
  switch (key) {
    case "cash":
      return "Cassa e cambio";
    case "pos":
      return "POS";
    case "devices":
      return "Palmari e dispositivi";
    case "printers":
      return "Stampanti";
    case "materials":
      return "Rotoli carta e materiali";
    default:
      return key;
  }
}

function buildToolChecksSummary(toolChecks: ToolChecksRecord) {
  const orderedKeys: ToolCheckKey[] = [
    "cash",
    "pos",
    "devices",
    "printers",
    "materials",
  ];

  return orderedKeys
    .map((key) => {
      const item = toolChecks[key];
      const label = getToolCheckLabel(key);
      const statusLabel =
        item.status === "ok"
          ? "OK"
          : item.status === "ko"
            ? "KO"
            : "non verificato";

      const note = item.status === "ko" && item.note.trim()
        ? ` Nota: ${item.note.trim()}`
        : "";

      return `${label}: ${statusLabel}.${note}`;
    })
    .join("\n");
}

function countCompletedDirectorChecks(
  directorChecks: Record<DirectorCheckKey, boolean>,
) {
  return (Object.values(directorChecks) || []).filter(Boolean).length;
}

function buildServiceStartEvidence(args: {
  serviceDate: string;
  openingStatus: OpeningStatus;
  directorChecks: Record<DirectorCheckKey, boolean>;
  toolChecks: ToolChecksRecord;
  toolAnsweredCount: number;
  toolKoCount: number;
  openingNote: string;
  briefingNote: string;
  haccpOverrideEnabled: boolean;
  haccpOverrideNote: string;
  haccpOpeningBridge: HaccpOpeningBridgeState;
}) {
  const toolIssueKeys = ([
    "cash",
    "pos",
    "devices",
    "printers",
    "materials",
  ] as ToolCheckKey[]).filter((key) => args.toolChecks[key].status === "ko");

  return {
    schema_version: "service_start_wizard_v1",
    bridge_targets: ["director", "assistant", "memory", "nora"],
    source_flow: "service_start_page",
    service_date: args.serviceDate,
    opening: {
      status: args.openingStatus,
      note: args.openingNote || null,
      briefing_note: args.briefingNote || null,
    },
    director_checks: {
      total: 6,
      completed: countCompletedDirectorChecks(args.directorChecks),
      values: args.directorChecks,
    },
    tool_checks: {
      total: 5,
      answered: args.toolAnsweredCount,
      ko_count: args.toolKoCount,
      values: args.toolChecks,
      issue_keys: toolIssueKeys,
    },
    haccp: {
      opening_checklist_status: args.haccpOpeningBridge.openingChecklistStatus,
      asset_count: args.haccpOpeningBridge.assetCount,
      logged_asset_count: args.haccpOpeningBridge.loggedAssetCount,
      missing_asset_count: args.haccpOpeningBridge.missingAssetCount,
      out_of_range_asset_count: args.haccpOpeningBridge.outOfRangeAssetCount,
      corrective_action_count: args.haccpOpeningBridge.correctiveActionCount,
      override_enabled: args.haccpOverrideEnabled,
      override_note: args.haccpOverrideNote || null,
    },
  };
}

export default function ServiceStartPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { restaurantId } = useRestaurantStore();

  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(true);
  const [departmentsError, setDepartmentsError] = useState<string | null>(null);

  const [openingStatus, setOpeningStatus] =
    useState<OpeningStatus>("regolare");
  const [openingNote, setOpeningNote] = useState("");
  const [briefingNote, setBriefingNote] = useState("");
  const [haccpOverrideEnabled, setHaccpOverrideEnabled] = useState(false);
  const [haccpOverrideNote, setHaccpOverrideNote] = useState("");
  const [savingOpening, setSavingOpening] = useState(false);
  const [openingSaveError, setOpeningSaveError] = useState<string | null>(null);
  const [openingSaveSuccess, setOpeningSaveSuccess] = useState<string | null>(
    null,
  );

  const [directorChecks, setDirectorChecks] = useState<
    Record<DirectorCheckKey, boolean>
  >({
    staff: false,
    departments: false,
    dining: false,
    tools: false,
    briefing: false,
    haccp: false,
  });

  const [toolChecks, setToolChecks] = useState<ToolChecksRecord>({
    cash: { status: "unknown", note: "" },
    pos: { status: "unknown", note: "" },
    devices: { status: "unknown", note: "" },
    printers: { status: "unknown", note: "" },
    materials: { status: "unknown", note: "" },
  });

  const [haccpOpeningBridge, setHaccpOpeningBridge] =
    useState<HaccpOpeningBridgeState>({
      assetCount: 0,
      loggedAssetCount: 0,
      missingAssetCount: 0,
      outOfRangeAssetCount: 0,
      correctiveActionCount: 0,
      openingChecklistStatus: "missing",
      loading: true,
      error: null,
    });

  const serviceDate = useMemo(() => getRomeISODate(), []);
  const haccpHubHref = useMemo(
    () => `/admin/haccp?date=${encodeURIComponent(serviceDate)}`,
    [serviceDate],
  );

  const startSteps = useMemo<Array<WizardStepDef<StartStepKey>>>(
    () => [
      {
        key: "overview",
        label: "Quadro turno",
        title: "Leggi la giornata prima di far partire il locale",
        subtitle:
          "Qui il direttore vede il quadro iniziale e decide l'ordine dei controlli. Non è il posto dove fare tutto, è il punto da cui parte il giro operativo.",
      },
      {
        key: "staff",
        label: "Squadra",
        title: "Verifica squadra e presenze",
        subtitle:
          "Prima di tutto controlla se il servizio ha davvero le persone giuste al posto giusto: presenze, ruoli scoperti, ritardi e criticità staff.",
      },
      {
        key: "departments",
        label: "Reparti e merci",
        title: "Fai il giro reparti e controlla cosa manca",
        subtitle:
          "Qui verifichi se i reparti sono pronti, se ci sono rotture stock, mancanze operative o attrezzature da sistemare prima di aprire.",
      },
      {
        key: "dining",
        label: "Sala, prenotazioni, eventi",
        title: "Allinea sala, tavoli, prenotazioni ed eventi",
        subtitle:
          "In questo passaggio controlli mise en place, assetto aree, prenotazioni del giorno, assegnazioni e allestimenti legati agli eventi.",
      },
      {
        key: "tools",
        label: "Strumenti",
        title: "Verifica cassa, POS, palmari e materiali di servizio",
        subtitle:
          "Qui controlli gli strumenti che fanno girare il servizio: cassa, cambio, POS, rotoli carta, palmari, stampanti e ciò che serve davvero in apertura.",
      },
      {
        key: "briefing",
        label: "Briefing",
        title: "Chiudi il giro e prepara il briefing del team",
        subtitle:
          "Dopo il giro direttivo, qui riassumi cosa manca, cosa si vende, cosa si segnala e cosa tutti devono sapere prima di partire.",
      },
      {
        key: "haccp",
        label: "HACCP",
        title: "Controllo HACCP finale prima dell'apertura",
        subtitle:
          "HACCP resta collegato al turno e va verificato, ma qui è un controllo specialistico finale, non il centro del pre-servizio.",
      },
      {
        key: "confirmation",
        label: "Conferma",
        title: "Conferma ufficialmente l'inizio servizio",
        subtitle:
          "Ultimo passaggio: rileggi il riepilogo, annota ciò che serve davvero e salva l'apertura del turno con memoria operativa reale.",
      },
    ],
    [],
  );

  const stepFromQuery = searchParams.get("step");
  const activeStepKey = useMemo<StartStepKey>(() => {
    return startSteps.some((step) => step.key === stepFromQuery)
      ? (stepFromQuery as StartStepKey)
      : "overview";
  }, [startSteps, stepFromQuery]);

  const activeStep = useMemo(
    () => startSteps.find((step) => step.key === activeStepKey) ?? startSteps[0],
    [activeStepKey, startSteps],
  );

  const setActiveStep = useCallback(
    (stepKey: StartStepKey) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("step", stepKey);
      router.replace(`/admin/service/start?${params.toString()}`, {
        scroll: false,
      });
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [router, searchParams],
  );

  useEffect(() => {
    if (
      !stepFromQuery ||
      !startSteps.some((step) => step.key === stepFromQuery)
    ) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("step", "overview");
      router.replace(`/admin/service/start?${params.toString()}`, {
        scroll: false,
      });
    }
  }, [router, searchParams, startSteps, stepFromQuery]);

  const openAssistant = useCallback((prefill: string) => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("wepax:assistant:open", {
        detail: { prefill },
      }),
    );
  }, []);

  const openDocs = useCallback((question: string) => {
    if (typeof window === "undefined") return;
    const href = `/admin/docs?q=${encodeURIComponent(question)}`;
    window.location.href = href;
  }, []);

  const setDirectorCheck = useCallback(
    (key: DirectorCheckKey, next: boolean) => {
      setDirectorChecks((prev) => ({
        ...prev,
        [key]: next,
      }));
    },
    [],
  );

  const setToolCheckStatus = useCallback(
    (key: ToolCheckKey, status: ToolCheckState["status"]) => {
      setToolChecks((prev) => ({
        ...prev,
        [key]: {
          ...prev[key],
          status,
          note: status === "ko" ? prev[key].note : "",
        },
      }));
    },
    [],
  );

  const setToolCheckNote = useCallback((key: ToolCheckKey, note: string) => {
    setToolChecks((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        note,
      },
    }));
  }, []);

  const toolKoCount = useMemo(
    () => Object.values(toolChecks).filter((item) => item.status === "ko").length,
    [toolChecks],
  );

  const toolAnsweredCount = useMemo(
    () =>
      Object.values(toolChecks).filter((item) => item.status !== "unknown")
        .length,
    [toolChecks],
  );

  const hasOpeningHaccpIssue = useMemo(() => {
    if (haccpOpeningBridge.loading || !!haccpOpeningBridge.error) return false;
    return (
      haccpOpeningBridge.openingChecklistStatus !== "completed" ||
      haccpOpeningBridge.missingAssetCount > 0 ||
      haccpOpeningBridge.outOfRangeAssetCount > 0
    );
  }, [
    haccpOpeningBridge.error,
    haccpOpeningBridge.loading,
    haccpOpeningBridge.missingAssetCount,
    haccpOpeningBridge.openingChecklistStatus,
    haccpOpeningBridge.outOfRangeAssetCount,
  ]);

  useEffect(() => {
    if (!haccpOpeningBridge.loading && !haccpOpeningBridge.error) {
      const isReady =
        haccpOpeningBridge.openingChecklistStatus === "completed" &&
        haccpOpeningBridge.missingAssetCount === 0 &&
        haccpOpeningBridge.outOfRangeAssetCount === 0;

      setDirectorChecks((prev) => ({
        ...prev,
        haccp: isReady ? true : prev.haccp,
      }));
    }
  }, [
    haccpOpeningBridge.error,
    haccpOpeningBridge.loading,
    haccpOpeningBridge.missingAssetCount,
    haccpOpeningBridge.openingChecklistStatus,
    haccpOpeningBridge.outOfRangeAssetCount,
  ]);

  const handleConfirmStart = useCallback(async () => {
    if (!restaurantId) {
      setOpeningSaveError(
        "Seleziona un ristorante prima di confermare l'inizio servizio.",
      );
      setOpeningSaveSuccess(null);
      return;
    }

    setSavingOpening(true);
    setOpeningSaveError(null);
    setOpeningSaveSuccess(null);

    try {
      const shift = await ensureShift(restaurantId, serviceDate);

      const cleanOpeningNote = openingNote.trim();
      const cleanBriefingNote = briefingNote.trim();
      const cleanOverrideNote = haccpOverrideNote.trim();

      const hasHaccpIssue =
        haccpOpeningBridge.openingChecklistStatus !== "completed" ||
        haccpOpeningBridge.missingAssetCount > 0 ||
        haccpOpeningBridge.outOfRangeAssetCount > 0;

      if (hasHaccpIssue && haccpOverrideEnabled && !cleanOverrideNote) {
        throw new Error(
          "Scrivi una nota obbligatoria prima di procedere con presa in carico responsabile HACCP.",
        );
      }

      const toolChecksSummary = buildToolChecksSummary(toolChecks);

      const toolIssueLines = ([
        "cash",
        "pos",
        "devices",
        "printers",
        "materials",
      ] as ToolCheckKey[])
        .filter((key) => toolChecks[key].status === "ko")
        .map((key) => {
          const item = toolChecks[key];
          const note = item.note.trim();
          return note
            ? `${getToolCheckLabel(key)}: KO. Nota: ${note}`
            : `${getToolCheckLabel(key)}: KO.`;
        });

      const completionLines = [
        `Squadra verificata: ${directorChecks.staff ? "sì" : "no"}.`,
        `Reparti e merci verificati: ${directorChecks.departments ? "sì" : "no"}.`,
        `Sala, prenotazioni ed eventi verificati: ${directorChecks.dining ? "sì" : "no"}.`,
        `Strumenti di servizio verificati: ${directorChecks.tools ? "sì" : "no"}.`,
        `Briefing chiuso o pronto: ${directorChecks.briefing ? "sì" : "no"}.`,
        `Controllo HACCP preso in carico: ${directorChecks.haccp ? "sì" : "no"}.`,
      ].join("\n");

      const openingSummary =
        openingStatus === "con_anomalie"
          ? "Inizio servizio confermato con anomalie."
          : "Inizio servizio confermato regolarmente.";

      const openingDetails = [
        `Stato apertura: ${openingStatus === "con_anomalie" ? "con anomalie" : "regolare"}.`,
        completionLines,
        `Controlli strumenti completati: ${toolAnsweredCount}/5.`,
        `Controlli strumenti KO: ${toolKoCount}.`,
        "Quadro strumenti:",
        toolChecksSummary,
        cleanOpeningNote ? `Nota responsabile: ${cleanOpeningNote}` : "",
        hasHaccpIssue && haccpOverrideEnabled
          ? "Presa in carico responsabile HACCP: sì."
          : "",
        hasHaccpIssue && haccpOverrideEnabled && cleanOverrideNote
          ? `Motivo override HACCP: ${cleanOverrideNote}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      const startEvidence = buildServiceStartEvidence({
        serviceDate,
        openingStatus,
        directorChecks,
        toolChecks,
        toolAnsweredCount,
        toolKoCount,
        openingNote: cleanOpeningNote,
        briefingNote: cleanBriefingNote,
        haccpOverrideEnabled,
        haccpOverrideNote: cleanOverrideNote,
        haccpOpeningBridge,
      });

      const memoryRows: OpsMemoryInsert[] = [
        {
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: serviceDate,
          kind: "shift_opened",
          category: "operations",
          scope: "service_start",
          source: "service_start_page",
          title: "Inizio servizio confermato",
          summary: openingSummary,
          details: openingDetails || openingSummary,
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: serviceDate,
          evidence: startEvidence,
        },
      ];

      if (cleanBriefingNote) {
        memoryRows.push({
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: serviceDate,
          kind: "briefing",
          category: "operations",
          scope: "service_start",
          source: "service_start_page",
          title: "Briefing apertura",
          summary:
            cleanBriefingNote.length > 160
              ? `${cleanBriefingNote.slice(0, 157)}...`
              : cleanBriefingNote,
          details: cleanBriefingNote,
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: serviceDate,
          evidence: {
            schema_version: "service_start_briefing_v1",
            bridge_targets: ["director", "assistant", "memory", "nora"],
            source_flow: "service_start_page",
            service_date: serviceDate,
            briefing_note: cleanBriefingNote,
          },
        });
      }

      if (hasHaccpIssue) {
        const haccpAlertDetails = [
          `Checklist apertura: ${haccpOpeningBridge.openingChecklistStatus}.`,
          `Asset con temperatura registrata: ${haccpOpeningBridge.loggedAssetCount}/${haccpOpeningBridge.assetCount}.`,
          haccpOpeningBridge.missingAssetCount > 0
            ? `Asset senza temperatura del giorno: ${haccpOpeningBridge.missingAssetCount}.`
            : "",
          haccpOpeningBridge.outOfRangeAssetCount > 0
            ? `Asset fuori range: ${haccpOpeningBridge.outOfRangeAssetCount}.`
            : "",
          haccpOpeningBridge.correctiveActionCount > 0
            ? `Azioni correttive registrate: ${haccpOpeningBridge.correctiveActionCount}.`
            : "",
          `Controlli strumenti completati: ${toolAnsweredCount}/5.`,
          toolKoCount > 0
            ? `Criticità strumenti aperte in parallelo: ${toolKoCount}.`
            : "",
          cleanOpeningNote ? `Nota responsabile: ${cleanOpeningNote}` : "",
          cleanBriefingNote ? `Briefing collegato: ${cleanBriefingNote}` : "",
          haccpOverrideEnabled ? "Presa in carico responsabile attivata." : "",
          haccpOverrideEnabled && cleanOverrideNote
            ? `Motivo override HACCP: ${cleanOverrideNote}`
            : "",
        ]
          .filter(Boolean)
          .join("\n");

        memoryRows.push({
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: serviceDate,
          kind: "haccp_alert",
          category: "haccp",
          scope: "service_start",
          source: "service_start_page",
          title: "Criticità HACCP rilevata in apertura",
          summary:
            haccpOpeningBridge.outOfRangeAssetCount > 0
              ? "Apertura con asset HACCP fuori range."
              : haccpOpeningBridge.missingAssetCount > 0
                ? "Apertura con controlli temperatura HACCP incompleti."
                : "Apertura con checklist HACCP non completata.",
          details: haccpAlertDetails,
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: serviceDate,
          evidence: {
            ...startEvidence,
            schema_version: "service_start_haccp_alert_v1",
            tool_issue_lines: toolIssueLines,
          },
        });

        memoryRows.push({
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: serviceDate,
          kind: "haccp_followup",
          category: "haccp",
          scope: "service_start",
          source: "service_start_page",
          title: "Follow-up HACCP aperto per il servizio corrente",
          summary:
            "Verificare subito checklist apertura, copertura temperature e eventuali fuori range prima di considerare il turno davvero pronto.",
          details: [
            "Aprire il centro HACCP e chiudere i punti rimasti incompleti prima del servizio.",
            haccpOpeningBridge.openingChecklistStatus !== "completed"
              ? "Checklist apertura da verificare o completare."
              : "",
            haccpOpeningBridge.missingAssetCount > 0
              ? `Recuperare temperature mancanti su ${haccpOpeningBridge.missingAssetCount} asset.`
              : "",
            haccpOpeningBridge.outOfRangeAssetCount > 0
              ? `Verificare stabilità e causa su ${haccpOpeningBridge.outOfRangeAssetCount} asset fuori range.`
              : "",
            haccpOpeningBridge.correctiveActionCount > 0
              ? `Controllare coerenza delle ${haccpOpeningBridge.correctiveActionCount} azioni correttive registrate.`
              : "",
            toolKoCount > 0
              ? `Sono presenti anche ${toolKoCount} criticità strumenti da gestire in apertura.`
              : "",
            cleanOpeningNote
              ? `Nota responsabile collegata: ${cleanOpeningNote}`
              : "",
            haccpOverrideEnabled
              ? "Presa in carico responsabile già registrata in apertura."
              : "",
          ]
            .filter(Boolean)
            .join("\n"),
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: serviceDate,
          evidence: {
            ...startEvidence,
            schema_version: "service_start_haccp_followup_v1",
            tool_issue_lines: toolIssueLines,
          },
        });

        if (haccpOverrideEnabled) {
          memoryRows.push({
            restaurant_id: restaurantId,
            shift_id: shift.id,
            service_date: serviceDate,
            kind: "haccp_override",
            category: "haccp",
            scope: "service_start",
            source: "service_start_page",
            title: "Presa in carico responsabile HACCP in apertura",
            summary:
              "L'apertura turno è stata confermata con criticità HACCP ancora aperte e presa in carico formale del responsabile.",
            details: [
              "Override HACCP registrato in apertura turno.",
              `Checklist apertura: ${haccpOpeningBridge.openingChecklistStatus}.`,
              `Asset con temperatura registrata: ${haccpOpeningBridge.loggedAssetCount}/${haccpOpeningBridge.assetCount}.`,
              haccpOpeningBridge.missingAssetCount > 0
                ? `Asset senza temperatura del giorno: ${haccpOpeningBridge.missingAssetCount}.`
                : "",
              haccpOpeningBridge.outOfRangeAssetCount > 0
                ? `Asset fuori range: ${haccpOpeningBridge.outOfRangeAssetCount}.`
                : "",
              haccpOpeningBridge.correctiveActionCount > 0
                ? `Azioni correttive registrate: ${haccpOpeningBridge.correctiveActionCount}.`
                : "",
              `Controlli strumenti completati: ${toolAnsweredCount}/5.`,
              toolKoCount > 0
                ? `Criticità strumenti rilevate: ${toolKoCount}.`
                : "",
              cleanOverrideNote ? `Motivo override: ${cleanOverrideNote}` : "",
              cleanOpeningNote
                ? `Nota responsabile collegata: ${cleanOpeningNote}`
                : "",
              cleanBriefingNote
                ? `Briefing collegato: ${cleanBriefingNote}`
                : "",
            ]
              .filter(Boolean)
              .join("\n"),
            entity_type: "service_shift",
            entity_id: shift.id,
            entity_label: serviceDate,
            evidence: {
              ...startEvidence,
              schema_version: "service_start_haccp_override_v1",
              tool_issue_lines: toolIssueLines,
            },
          });
        }
      }

      const { error } = await supabase.from("ops_memory_items").insert(memoryRows);

      if (error) throw error;

      setOpeningSaveSuccess("Inizio servizio salvato correttamente.");
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Impossibile salvare l'inizio servizio.";
      setOpeningSaveError(message);
      setOpeningSaveSuccess(null);
    } finally {
      setSavingOpening(false);
    }
  }, [
    briefingNote,
    directorChecks,
    haccpOpeningBridge,
    haccpOverrideEnabled,
    haccpOverrideNote,
    openingNote,
    openingStatus,
    restaurantId,
    serviceDate,
    toolAnsweredCount,
    toolChecks,
    toolKoCount,
  ]);

  useEffect(() => {
    let cancelled = false;

    async function loadDepartments() {
      if (!restaurantId) {
        setDepartments([]);
        setDepartmentsError(null);
        setDepartmentsLoading(false);
        return;
      }

      setDepartmentsLoading(true);
      setDepartmentsError(null);

      const { data, error } = await supabase
        .from("ops_departments")
        .select("id,name")
        .eq("restaurant_id", restaurantId)
        .order("name", { ascending: true });

      if (cancelled) return;

      if (error) {
        setDepartments([]);
        setDepartmentsError("Impossibile leggere i reparti operativi.");
        setDepartmentsLoading(false);
        return;
      }

      const nextDepartments: DepartmentRow[] = Array.isArray(data)
        ? data
            .filter(
              (row): row is DepartmentRow =>
                !!row &&
                typeof row.id === "string" &&
                typeof row.name === "string" &&
                !!row.name.trim(),
            )
            .map((row) => ({
              id: row.id,
              name: row.name.trim(),
            }))
        : [];

      setDepartments(nextDepartments);
      setDepartmentsLoading(false);
    }

    void loadDepartments();

    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  useEffect(() => {
    let cancelled = false;

    async function loadHaccpOpeningBridge() {
      if (!restaurantId) {
        setHaccpOpeningBridge({
          assetCount: 0,
          loggedAssetCount: 0,
          missingAssetCount: 0,
          outOfRangeAssetCount: 0,
          correctiveActionCount: 0,
          openingChecklistStatus: "missing",
          loading: false,
          error: null,
        });
        return;
      }

      setHaccpOpeningBridge((prev) => ({
        ...prev,
        loading: true,
        error: null,
      }));

      try {
        const startIso = `${serviceDate}T00:00:00`;
        const endIso = `${addDaysISO(serviceDate, 1)}T00:00:00`;

        const { data: assetData, error: assetError } = await supabase
          .from("haccp_assets")
          .select("id,min_temp_c,max_temp_c")
          .eq("restaurant_id", restaurantId)
          .eq("is_active", true);

        if (assetError) throw assetError;

        const assets = Array.isArray(assetData)
          ? assetData
              .filter(
                (
                  row,
                ): row is {
                  id: string;
                  min_temp_c: number | null;
                  max_temp_c: number | null;
                } => !!row && typeof row.id === "string",
              )
              .map((row) => ({
                id: row.id,
                min_temp_c:
                  typeof row.min_temp_c === "number" ? row.min_temp_c : null,
                max_temp_c:
                  typeof row.max_temp_c === "number" ? row.max_temp_c : null,
              }))
          : [];

        const { data: tempData, error: tempError } = await supabase
          .from("haccp_temperature_logs")
          .select("asset_id,temperature_c,corrective_action,measured_at")
          .eq("restaurant_id", restaurantId)
          .gte("measured_at", startIso)
          .lt("measured_at", endIso)
          .order("measured_at", { ascending: false });

        if (tempError) throw tempError;

        const latestLogByAsset = Array.isArray(tempData)
          ? tempData.reduce<
              Record<
                string,
                { temperature_c: number; corrective_action: string | null }
              >
            >((acc, row) => {
              if (
                row &&
                typeof row.asset_id === "string" &&
                typeof row.temperature_c === "number" &&
                !acc[row.asset_id]
              ) {
                acc[row.asset_id] = {
                  temperature_c: row.temperature_c,
                  corrective_action:
                    typeof row.corrective_action === "string"
                      ? row.corrective_action
                      : null,
                };
              }
              return acc;
            }, {})
          : {};

        const loggedAssetIds = Object.keys(latestLogByAsset);
        const missingAssetCount = Math.max(
          assets.length - loggedAssetIds.length,
          0,
        );

        const outOfRangeAssetCount = assets.filter((asset) => {
          const latest = latestLogByAsset[asset.id];
          if (!latest) return false;
          if (
            typeof asset.min_temp_c === "number" &&
            latest.temperature_c < asset.min_temp_c
          ) {
            return true;
          }
          if (
            typeof asset.max_temp_c === "number" &&
            latest.temperature_c > asset.max_temp_c
          ) {
            return true;
          }
          return false;
        }).length;

        const correctiveActionCount = Object.values(latestLogByAsset).filter(
          (row) => !!row.corrective_action?.trim(),
        ).length;

        const { data: checklistData, error: checklistError } = await supabase
          .from("haccp_checklists")
          .select("id,restaurant_id,code,title,is_active")
          .eq("code", "opening")
          .eq("is_active", true)
          .or(`restaurant_id.eq.${restaurantId},restaurant_id.is.null`)
          .order("restaurant_id", { ascending: false })
          .limit(1);

        if (checklistError) throw checklistError;

        const checklistRaw = Array.isArray(checklistData)
          ? checklistData[0]
          : null;

        let openingChecklistStatus: HaccpChecklistProgress = "missing";

        if (
          checklistRaw &&
          typeof checklistRaw.id === "string" &&
          typeof checklistRaw.code === "string" &&
          typeof checklistRaw.title === "string"
        ) {
          const checklist: HaccpChecklistRow = {
            id: checklistRaw.id,
            restaurant_id:
              typeof checklistRaw.restaurant_id === "string"
                ? checklistRaw.restaurant_id
                : null,
            code: checklistRaw.code,
            title: checklistRaw.title,
            is_active: !!checklistRaw.is_active,
          };

          const { data: runData, error: runError } = await supabase
            .from("haccp_checklist_runs")
            .select(
              "id,restaurant_id,checklist_id,run_date,status,completed_at,completed_by",
            )
            .eq("restaurant_id", restaurantId)
            .eq("checklist_id", checklist.id)
            .eq("run_date", serviceDate)
            .maybeSingle();

          if (runError) throw runError;

          if (
            runData &&
            typeof runData.id === "string" &&
            typeof runData.restaurant_id === "string" &&
            typeof runData.checklist_id === "string" &&
            typeof runData.run_date === "string" &&
            typeof runData.status === "string"
          ) {
            const run: HaccpChecklistRunRow = {
              id: runData.id,
              restaurant_id: runData.restaurant_id,
              checklist_id: runData.checklist_id,
              run_date: runData.run_date,
              status: runData.status as ChecklistRunStatus,
              completed_at:
                typeof runData.completed_at === "string"
                  ? runData.completed_at
                  : null,
              completed_by:
                typeof runData.completed_by === "string"
                  ? runData.completed_by
                  : null,
            };

            if (run.status === "completed") {
              openingChecklistStatus = "completed";
            } else {
              const { data: itemsData, error: itemsError } = await supabase
                .from("haccp_checklist_items")
                .select(
                  "id,checklist_id,item_order,label,requires_note,is_critical",
                )
                .eq("checklist_id", checklist.id)
                .order("item_order", { ascending: true });

              if (itemsError) throw itemsError;

              const items: HaccpChecklistItemRow[] = Array.isArray(itemsData)
                ? itemsData
                    .filter(
                      (row): row is HaccpChecklistItemRow =>
                        !!row &&
                        typeof row.id === "string" &&
                        typeof row.checklist_id === "string" &&
                        typeof row.item_order === "number" &&
                        typeof row.label === "string",
                    )
                    .map((row) => ({
                      id: row.id,
                      checklist_id: row.checklist_id,
                      item_order: row.item_order,
                      label: row.label,
                      requires_note: !!row.requires_note,
                      is_critical: !!row.is_critical,
                    }))
                : [];

              const { data: runItemsData, error: runItemsError } = await supabase
                .from("haccp_checklist_run_items")
                .select("id,restaurant_id,run_id,item_id,ok,note")
                .eq("run_id", run.id);

              if (runItemsError) throw runItemsError;

              const runItemsByItemId = Array.isArray(runItemsData)
                ? runItemsData.reduce<Record<string, HaccpChecklistRunItemRow>>(
                    (acc, row) => {
                      if (
                        row &&
                        typeof row.id === "string" &&
                        typeof row.restaurant_id === "string" &&
                        typeof row.run_id === "string" &&
                        typeof row.item_id === "string"
                      ) {
                        acc[row.item_id] = {
                          id: row.id,
                          restaurant_id: row.restaurant_id,
                          run_id: row.run_id,
                          item_id: row.item_id,
                          ok: typeof row.ok === "boolean" ? row.ok : null,
                          note: typeof row.note === "string" ? row.note : null,
                        };
                      }
                      return acc;
                    },
                    {},
                  )
                : {};

              const answeredCount = items.filter(
                (item) => typeof runItemsByItemId[item.id]?.ok === "boolean",
              ).length;

              openingChecklistStatus = answeredCount > 0 ? "open" : "missing";
            }
          }
        }

        if (cancelled) return;

        setHaccpOpeningBridge({
          assetCount: assets.length,
          loggedAssetCount: loggedAssetIds.length,
          missingAssetCount,
          outOfRangeAssetCount,
          correctiveActionCount,
          openingChecklistStatus,
          loading: false,
          error: null,
        });
      } catch (error: unknown) {
        if (cancelled) return;

        const message =
          error instanceof Error
            ? error.message
            : "Impossibile leggere lo stato HACCP del giorno.";

        setHaccpOpeningBridge({
          assetCount: 0,
          loggedAssetCount: 0,
          missingAssetCount: 0,
          outOfRangeAssetCount: 0,
          correctiveActionCount: 0,
          openingChecklistStatus: "missing",
          loading: false,
          error: message,
        });
      }
    }

    void loadHaccpOpeningBridge();

    return () => {
      cancelled = true;
    };
  }, [restaurantId, serviceDate]);

  const departmentNames = useMemo(
    () => departments.map((dept) => dept.name),
    [departments],
  );

  const haccpOpeningUi = useMemo(
    () => checklistStatusUi(haccpOpeningBridge.openingChecklistStatus),
    [haccpOpeningBridge.openingChecklistStatus],
  );

  const haccpReadinessTone = useMemo(
    () => getHaccpReadinessTone(haccpOpeningBridge),
    [haccpOpeningBridge],
  );

  const haccpReadinessLabel = useMemo(
    () => getHaccpReadinessLabel(haccpOpeningBridge),
    [haccpOpeningBridge],
  );

  const completionItems = useMemo(
    () => [
      {
        key: "staff" as const,
        label: "Squadra e presenze",
        done: directorChecks.staff,
      },
      {
        key: "departments" as const,
        label: "Reparti, merci e criticità operative",
        done: directorChecks.departments,
      },
      {
        key: "dining" as const,
        label: "Sala, prenotazioni ed eventi",
        done: directorChecks.dining,
      },
      {
        key: "tools" as const,
        label: "Strumenti di servizio",
        done: directorChecks.tools,
      },
      {
        key: "briefing" as const,
        label: "Briefing del team",
        done: directorChecks.briefing,
      },
      {
        key: "haccp" as const,
        label: "Controllo HACCP finale",
        done: directorChecks.haccp,
      },
    ],
    [directorChecks],
  );

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.10),transparent_28%),radial-gradient(circle_at_right,rgba(99,102,241,0.10),transparent_24%),linear-gradient(to_bottom,#0a0f1c,#090d18,#070b14)] text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-col gap-4 px-3 py-4 sm:gap-5 sm:px-4 sm:py-5 lg:gap-6 lg:px-6 lg:py-6 xl:px-8 2xl:px-10">
        <div className="w-full">
          <ServiceStartHeader />
        </div>

        {departmentsError ? (
          <section className="w-full rounded-3xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100 shadow-[0_20px_70px_rgba(0,0,0,0.25)] sm:p-5">
            <div className="font-semibold">Attenzione dati operativi</div>
            <div className="mt-1 text-rose-100/85">
              {departmentsError} La pagina resta visibile, ma il flusso reparti
              va verificato.
            </div>
          </section>
        ) : null}

        <section className="w-full">
          <WizardStepsNav
            steps={startSteps}
            activeStepKey={activeStepKey}
            onChangeAction={setActiveStep}
            title="Giro direttivo di apertura"
            description="Un passo alla volta. Qui apri i moduli veri, chiudi i punti critici e poi confermi il turno."
          />
        </section>

        <section className="w-full">
          <WizardStepIntro
            eyebrow={`Step attivo · ${activeStep.label}`}
            title={activeStep.title}
            subtitle={activeStep.subtitle}
          />
        </section>

        <section className="w-full min-w-0">
          <ServiceStartStepContent
            activeStepKey={activeStepKey}
            departmentNames={departmentNames}
            departmentsLoading={departmentsLoading}
            departmentsError={departmentsError}
            directorChecks={directorChecks}
            setDirectorCheckAction={setDirectorCheck}
            briefingNote={briefingNote}
            setBriefingNoteAction={setBriefingNote}
            haccpOpeningBridge={haccpOpeningBridge}
            haccpOpeningUiValue={haccpOpeningUi.value}
            haccpReadinessTone={haccpReadinessTone}
            haccpReadinessLabel={haccpReadinessLabel}
            haccpHubHref={haccpHubHref}
            openAssistantAction={openAssistant}
            openDocsAction={openDocs}
            completionItems={completionItems}
            setActiveStepAction={setActiveStep}
            openingStatus={openingStatus}
            setOpeningStatusAction={setOpeningStatus}
            openingNote={openingNote}
            setOpeningNoteAction={setOpeningNote}
            hasOpeningHaccpIssue={hasOpeningHaccpIssue}
            haccpOverrideEnabled={haccpOverrideEnabled}
            setHaccpOverrideEnabledAction={setHaccpOverrideEnabled}
            haccpOverrideNote={haccpOverrideNote}
            setHaccpOverrideNoteAction={setHaccpOverrideNote}
            openingSaveError={openingSaveError}
            openingSaveSuccess={openingSaveSuccess}
            savingOpening={savingOpening}
            restaurantId={restaurantId}
            serviceDate={serviceDate}
            onConfirmStartAction={() => void handleConfirmStart()}
            toolChecks={toolChecks}
            setToolCheckStatusAction={setToolCheckStatus}
            setToolCheckNoteAction={setToolCheckNote}
          />
        </section>

        <section className="w-full pb-2 sm:pb-4">
          <WizardStepFooter
            steps={startSteps}
            activeStepKey={activeStepKey}
            onChangeAction={setActiveStep}
          />
        </section>
      </div>
    </main>
  );
}
