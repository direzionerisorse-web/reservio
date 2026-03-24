"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import ServiceEndHeader from "./_components/ServiceEndHeader";
import ServiceEndStepContent from "./_components/ServiceEndStepContent";
import {
  WizardStepFooter,
  WizardStepIntro,
  WizardStepsNav,
} from "./_components/ServiceWizardPrimitives";
import type {
  ChecklistRunStatus,
  ClosingStatus,
  DepartmentRow,
  DirectorClosingCheckKey,
  EndStepKey,
  HaccpChecklistItemRow,
  HaccpChecklistProgress,
  HaccpChecklistRow,
  HaccpChecklistRunItemRow,
  HaccpChecklistRunRow,
  HaccpClosingBridgeState,
  ShiftRow,
  WizardStepDef,
} from "./_components/serviceEndTypes";

function getTodayISO() {
  try {
    const s = new Date().toLocaleDateString("en-CA", {
      timeZone: "Europe/Rome",
    });
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  } catch {}
  const now = new Date();
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  const day = `${now.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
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

export default function ServiceEndPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const todayISO = getTodayISO();
  const staffServiceOrdersHref = `/admin/staff/service-orders?date=${encodeURIComponent(todayISO)}`;
  const staffServiceOrdersPrintHref = `/admin/staff/service-orders/print?date=${encodeURIComponent(todayISO)}`;
  const reorderPrintHref = "/admin/reorders/print";
  const reorderCenterHref = "/admin/reorders";
  const haccpHubHref = `/admin/haccp?date=${encodeURIComponent(todayISO)}`;

  const { restaurantId } = useRestaurantStore();

  const [reorderDepartments, setReorderDepartments] = useState<DepartmentRow[]>(
    [],
  );
  const [loadingReorderDepartments, setLoadingReorderDepartments] =
    useState(true);
  const [reorderDepartmentsError, setReorderDepartmentsError] = useState<
    string | null
  >(null);

  const [closingStatus, setClosingStatus] =
    useState<ClosingStatus>("regolare");
  const [closingNote, setClosingNote] = useState("");
  const [debriefNote, setDebriefNote] = useState("");
  const [handoverNote, setHandoverNote] = useState("");
  const [haccpOverrideEnabled, setHaccpOverrideEnabled] = useState(false);
  const [haccpOverrideNote, setHaccpOverrideNote] = useState("");
  const [savingClosing, setSavingClosing] = useState(false);
  const [closingSaveError, setClosingSaveError] = useState<string | null>(null);
  const [closingSaveSuccess, setClosingSaveSuccess] = useState<string | null>(
    null,
  );

  const [directorChecks, setDirectorChecks] = useState<
    Record<DirectorClosingCheckKey, boolean>
  >({
    closure: false,
    operations: false,
    handover: false,
    haccp: false,
  });

  const [haccpClosingBridge, setHaccpClosingBridge] =
    useState<HaccpClosingBridgeState>({
      closingChecklistStatus: "missing",
      assetCount: 0,
      loggedAssetCount: 0,
      missingAssetCount: 0,
      outOfRangeAssetCount: 0,
      correctiveActionCount: 0,
      loading: true,
      error: null,
    });

  const endSteps = useMemo<Array<WizardStepDef<EndStepKey>>>(
    () => [
      {
        key: "overview",
        label: "Quadro turno",
        title: "Leggi la chiusura prima di archiviare il turno",
        subtitle:
          "Qui il direttore vede lo stato finale della giornata e decide l'ordine corretto con cui chiudere il servizio senza lasciare scorie operative.",
      },
      {
        key: "closure",
        label: "Locale",
        title: "Chiudi locale, sala e basi operative",
        subtitle:
          "Qui controlli ultimi tavoli, ripristino sala, aree clienti, lavaggi, materiali e sicurezza base della chiusura.",
      },
      {
        key: "operations",
        label: "Ordini e domani",
        title: "Lascia ordine a ciò che deve vivere domani",
        subtitle:
          "In questo passaggio sistemi service orders, riordini reparti, invii e ciò che deve arrivare chiaro al giorno successivo.",
      },
      {
        key: "handover",
        label: "Debrief e consegne",
        title: "Chiudi il turno con debrief e passaggio consegne",
        subtitle:
          "Dopo aver chiuso il concreto, qui lasci memoria utile: cosa è successo, cosa va ricordato e cosa chi riceve domani deve trovare già chiaro.",
      },
      {
        key: "haccp",
        label: "HACCP",
        title: "Controllo HACCP finale prima di archiviare la giornata",
        subtitle:
          "HACCP resta fondamentale, ma in chiusura sta come controllo specialistico finale, non come contenitore principale della pagina.",
      },
      {
        key: "confirmation",
        label: "Conferma",
        title: "Conferma ufficiale di fine servizio",
        subtitle:
          "Ultimo passaggio: rileggi il riepilogo, annota ciò che conta davvero e salva la chiusura del turno con memoria operativa reale.",
      },
    ],
    [],
  );

  const stepFromQuery = searchParams.get("step");
  const activeStepKey = useMemo<EndStepKey>(() => {
    return endSteps.some((step) => step.key === stepFromQuery)
      ? (stepFromQuery as EndStepKey)
      : "overview";
  }, [endSteps, stepFromQuery]);

  const activeStep = useMemo(
    () => endSteps.find((step) => step.key === stepFromQuery) ?? endSteps[0],
    [endSteps, stepFromQuery],
  );

  const setActiveStepAction = useCallback(
    (stepKey: EndStepKey) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("step", stepKey);
      router.replace(`/admin/service/end?${params.toString()}`, {
        scroll: false,
      });
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [router, searchParams],
  );

  useEffect(() => {
    if (!stepFromQuery || !endSteps.some((step) => step.key === stepFromQuery)) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("step", "overview");
      router.replace(`/admin/service/end?${params.toString()}`, {
        scroll: false,
      });
    }
  }, [endSteps, router, searchParams, stepFromQuery]);

  const openAssistantAction = useCallback((prefill: string) => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("wepax:assistant:open", {
        detail: { prefill },
      }),
    );
  }, []);

  const openDocsAction = useCallback((question: string) => {
    if (typeof window === "undefined") return;
    const href = `/admin/docs?q=${encodeURIComponent(question)}`;
    window.location.href = href;
  }, []);

  const setDirectorCheckAction = useCallback(
    (key: DirectorClosingCheckKey, next: boolean) => {
      setDirectorChecks((prev) => ({
        ...prev,
        [key]: next,
      }));
    },
    [],
  );

  const hasClosingHaccpIssue = useMemo(() => {
    if (haccpClosingBridge.loading || !!haccpClosingBridge.error) return false;
    return (
      haccpClosingBridge.closingChecklistStatus !== "completed" ||
      haccpClosingBridge.missingAssetCount > 0 ||
      haccpClosingBridge.outOfRangeAssetCount > 0
    );
  }, [
    haccpClosingBridge.closingChecklistStatus,
    haccpClosingBridge.error,
    haccpClosingBridge.loading,
    haccpClosingBridge.missingAssetCount,
    haccpClosingBridge.outOfRangeAssetCount,
  ]);

  useEffect(() => {
    if (!haccpClosingBridge.loading && !haccpClosingBridge.error) {
      const isReady =
        haccpClosingBridge.closingChecklistStatus === "completed" &&
        haccpClosingBridge.missingAssetCount === 0 &&
        haccpClosingBridge.outOfRangeAssetCount === 0;

      setDirectorChecks((prev) => ({
        ...prev,
        haccp: isReady ? true : prev.haccp,
      }));
    }
  }, [
    haccpClosingBridge.closingChecklistStatus,
    haccpClosingBridge.error,
    haccpClosingBridge.loading,
    haccpClosingBridge.missingAssetCount,
    haccpClosingBridge.outOfRangeAssetCount,
  ]);

  const handleConfirmEndAction = useCallback(async () => {
    if (!restaurantId) {
      setClosingSaveError(
        "Seleziona un ristorante prima di confermare la fine servizio.",
      );
      setClosingSaveSuccess(null);
      return;
    }

    setSavingClosing(true);
    setClosingSaveError(null);
    setClosingSaveSuccess(null);

    try {
      const shift = await ensureShift(restaurantId, todayISO);

      const cleanClosingNote = closingNote.trim();
      const cleanDebriefNote = debriefNote.trim();
      const cleanHandoverNote = handoverNote.trim();
      const cleanOverrideNote = haccpOverrideNote.trim();

      const hasHaccpIssue =
        haccpClosingBridge.closingChecklistStatus !== "completed" ||
        haccpClosingBridge.missingAssetCount > 0 ||
        haccpClosingBridge.outOfRangeAssetCount > 0;

      if (hasHaccpIssue && haccpOverrideEnabled && !cleanOverrideNote) {
        throw new Error(
          "Scrivi una nota obbligatoria prima di procedere con presa in carico responsabile HACCP.",
        );
      }

      const completionLines = [
        `Chiusura locale verificata: ${directorChecks.closure ? "sì" : "no"}.`,
        `Ordini, riordini e lavoro per domani verificati: ${directorChecks.operations ? "sì" : "no"}.`,
        `Debrief e passaggio consegne verificati: ${directorChecks.handover ? "sì" : "no"}.`,
        `Controllo HACCP finale preso in carico: ${directorChecks.haccp ? "sì" : "no"}.`,
      ].join("\n");

      const closingSummary =
        closingStatus === "con_anomalie"
          ? "Fine servizio registrata con anomalie."
          : "Fine servizio registrata regolarmente.";

      const detailsParts = [
        `Stato chiusura: ${closingStatus === "con_anomalie" ? "con anomalie" : "regolare"}.`,
        completionLines,
        cleanClosingNote ? `Nota responsabile: ${cleanClosingNote}` : "",
        cleanDebriefNote ? `Debrief: ${cleanDebriefNote}` : "",
        cleanHandoverNote ? `Passaggio consegne: ${cleanHandoverNote}` : "",
        hasHaccpIssue && haccpOverrideEnabled
          ? "Presa in carico responsabile HACCP: sì."
          : "",
        hasHaccpIssue && haccpOverrideEnabled && cleanOverrideNote
          ? `Motivo override HACCP: ${cleanOverrideNote}`
          : "",
      ].filter(Boolean);

      const memoryRows: Array<{
        restaurant_id: string;
        shift_id: string;
        service_date: string;
        kind: string;
        category: string;
        scope: string;
        source: string;
        title: string;
        summary: string;
        details: string;
        entity_type: string;
        entity_id: string;
        entity_label: string;
      }> = [
        {
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: todayISO,
          kind: "shift_closed",
          category: "operations",
          scope: "service_end",
          source: "service_end_page",
          title: "Fine servizio confermata",
          summary: closingSummary,
          details: detailsParts.join("\n") || closingSummary,
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: todayISO,
        },
      ];

      if (cleanDebriefNote) {
        memoryRows.push({
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: todayISO,
          kind: "debrief",
          category: "operations",
          scope: "service_end",
          source: "service_end_page",
          title: "Debrief fine servizio",
          summary:
            cleanDebriefNote.length > 160
              ? `${cleanDebriefNote.slice(0, 157)}...`
              : cleanDebriefNote,
          details: cleanDebriefNote,
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: todayISO,
        });
      }

      if (cleanHandoverNote) {
        memoryRows.push({
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: todayISO,
          kind: "handover_note",
          category: "operations",
          scope: "service_end",
          source: "service_end_page",
          title: "Passaggio consegne",
          summary:
            cleanHandoverNote.length > 160
              ? `${cleanHandoverNote.slice(0, 157)}...`
              : cleanHandoverNote,
          details: cleanHandoverNote,
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: todayISO,
        });
      }

      if (hasHaccpIssue) {
        const haccpAlertDetails = [
          `Checklist chiusura: ${haccpClosingBridge.closingChecklistStatus}.`,
          `Asset con temperatura registrata: ${haccpClosingBridge.loggedAssetCount}/${haccpClosingBridge.assetCount}.`,
          haccpClosingBridge.missingAssetCount > 0
            ? `Asset senza temperatura del giorno: ${haccpClosingBridge.missingAssetCount}.`
            : "",
          haccpClosingBridge.outOfRangeAssetCount > 0
            ? `Asset fuori range: ${haccpClosingBridge.outOfRangeAssetCount}.`
            : "",
          haccpClosingBridge.correctiveActionCount > 0
            ? `Azioni correttive registrate: ${haccpClosingBridge.correctiveActionCount}.`
            : "",
          cleanClosingNote ? `Nota responsabile: ${cleanClosingNote}` : "",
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
          service_date: todayISO,
          kind: "haccp_alert",
          category: "haccp",
          scope: "service_end",
          source: "service_end_page",
          title: "Criticità HACCP rilevata in chiusura",
          summary:
            haccpClosingBridge.outOfRangeAssetCount > 0
              ? "Chiusura con asset HACCP fuori range."
              : haccpClosingBridge.missingAssetCount > 0
                ? "Chiusura con controlli temperatura HACCP incompleti."
                : "Chiusura con checklist HACCP non completata.",
          details: haccpAlertDetails,
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: todayISO,
        });

        memoryRows.push({
          restaurant_id: restaurantId,
          shift_id: shift.id,
          service_date: todayISO,
          kind: "haccp_followup",
          category: "haccp",
          scope: "service_end",
          source: "service_end_page",
          title: "Follow-up HACCP aperto per il turno successivo",
          summary:
            "Verificare a inizio turno checklist chiusura, copertura temperature e eventuali fuori range rimasti aperti.",
          details: [
            "Aprire il centro HACCP e chiudere i punti rimasti incompleti.",
            haccpClosingBridge.closingChecklistStatus !== "completed"
              ? "Checklist chiusura da verificare o completare."
              : "",
            haccpClosingBridge.missingAssetCount > 0
              ? `Recuperare temperature mancanti su ${haccpClosingBridge.missingAssetCount} asset.`
              : "",
            haccpClosingBridge.outOfRangeAssetCount > 0
              ? `Verificare stabilità e causa su ${haccpClosingBridge.outOfRangeAssetCount} asset fuori range.`
              : "",
            haccpClosingBridge.correctiveActionCount > 0
              ? `Controllare coerenza delle ${haccpClosingBridge.correctiveActionCount} azioni correttive registrate.`
              : "",
            cleanHandoverNote
              ? `Passaggio consegne collegato: ${cleanHandoverNote}`
              : "",
            haccpOverrideEnabled
              ? "Presa in carico responsabile già registrata in chiusura."
              : "",
          ]
            .filter(Boolean)
            .join("\n"),
          entity_type: "service_shift",
          entity_id: shift.id,
          entity_label: todayISO,
        });

        if (haccpOverrideEnabled) {
          memoryRows.push({
            restaurant_id: restaurantId,
            shift_id: shift.id,
            service_date: todayISO,
            kind: "haccp_override",
            category: "haccp",
            scope: "service_end",
            source: "service_end_page",
            title: "Presa in carico responsabile HACCP in chiusura",
            summary:
              "La chiusura turno è stata confermata con criticità HACCP ancora aperte e presa in carico formale del responsabile.",
            details: [
              "Override HACCP registrato in chiusura turno.",
              `Checklist chiusura: ${haccpClosingBridge.closingChecklistStatus}.`,
              `Asset con temperatura registrata: ${haccpClosingBridge.loggedAssetCount}/${haccpClosingBridge.assetCount}.`,
              haccpClosingBridge.missingAssetCount > 0
                ? `Asset senza temperatura del giorno: ${haccpClosingBridge.missingAssetCount}.`
                : "",
              haccpClosingBridge.outOfRangeAssetCount > 0
                ? `Asset fuori range: ${haccpClosingBridge.outOfRangeAssetCount}.`
                : "",
              haccpClosingBridge.correctiveActionCount > 0
                ? `Azioni correttive registrate: ${haccpClosingBridge.correctiveActionCount}.`
                : "",
              cleanOverrideNote ? `Motivo override: ${cleanOverrideNote}` : "",
              cleanClosingNote ? `Nota responsabile collegata: ${cleanClosingNote}` : "",
              cleanHandoverNote
                ? `Passaggio consegne collegato: ${cleanHandoverNote}`
                : "",
            ]
              .filter(Boolean)
              .join("\n"),
            entity_type: "service_shift",
            entity_id: shift.id,
            entity_label: todayISO,
          });
        }
      }

      const { error } = await supabase.from("ops_memory_items").insert(memoryRows);

      if (error) throw error;

      setClosingSaveSuccess("Fine servizio salvata correttamente.");
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Impossibile salvare la fine servizio.";
      setClosingSaveError(message);
      setClosingSaveSuccess(null);
    } finally {
      setSavingClosing(false);
    }
  }, [
    closingNote,
    closingStatus,
    debriefNote,
    directorChecks.closure,
    directorChecks.haccp,
    directorChecks.handover,
    directorChecks.operations,
    handoverNote,
    haccpClosingBridge.assetCount,
    haccpClosingBridge.closingChecklistStatus,
    haccpClosingBridge.correctiveActionCount,
    haccpClosingBridge.loggedAssetCount,
    haccpClosingBridge.missingAssetCount,
    haccpClosingBridge.outOfRangeAssetCount,
    haccpOverrideEnabled,
    haccpOverrideNote,
    restaurantId,
    todayISO,
  ]);

  useEffect(() => {
    let cancelled = false;

    async function loadDepartments() {
      if (!restaurantId) {
        setReorderDepartments([]);
        setReorderDepartmentsError(null);
        setLoadingReorderDepartments(false);
        return;
      }

      setLoadingReorderDepartments(true);
      setReorderDepartmentsError(null);

      const { data, error } = await supabase
        .from("ops_departments")
        .select("id,name")
        .eq("restaurant_id", restaurantId)
        .order("name", { ascending: true });

      if (cancelled) return;

      if (error) {
        setReorderDepartments([]);
        setReorderDepartmentsError("Impossibile leggere i reparti operativi.");
        setLoadingReorderDepartments(false);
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

      setReorderDepartments(nextDepartments);
      setLoadingReorderDepartments(false);
    }

    void loadDepartments();

    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  useEffect(() => {
    let cancelled = false;

    async function loadHaccpClosingBridge() {
      if (!restaurantId) {
        setHaccpClosingBridge({
          closingChecklistStatus: "missing",
          assetCount: 0,
          loggedAssetCount: 0,
          missingAssetCount: 0,
          outOfRangeAssetCount: 0,
          correctiveActionCount: 0,
          loading: false,
          error: null,
        });
        return;
      }

      setHaccpClosingBridge((prev: HaccpClosingBridgeState) => ({
        ...prev,
        loading: true,
        error: null,
      }));

      try {
        const startIso = `${todayISO}T00:00:00`;
        const endIso = `${addDaysISO(todayISO, 1)}T00:00:00`;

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
        const missingAssetCount = Math.max(assets.length - loggedAssetIds.length, 0);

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
          .eq("code", "closing")
          .eq("is_active", true)
          .or(`restaurant_id.eq.${restaurantId},restaurant_id.is.null`)
          .order("restaurant_id", { ascending: false })
          .limit(1);

        if (checklistError) throw checklistError;

        const checklistRaw = Array.isArray(checklistData) ? checklistData[0] : null;

        let closingChecklistStatus: HaccpChecklistProgress = "missing";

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
            .eq("run_date", todayISO)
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
              closingChecklistStatus = "completed";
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

              closingChecklistStatus = answeredCount > 0 ? "open" : "missing";
            }
          }
        }

        if (cancelled) return;

        setHaccpClosingBridge({
          closingChecklistStatus,
          assetCount: assets.length,
          loggedAssetCount: loggedAssetIds.length,
          missingAssetCount,
          outOfRangeAssetCount,
          correctiveActionCount,
          loading: false,
          error: null,
        });
      } catch (error: unknown) {
        if (cancelled) return;

        const message =
          error instanceof Error
            ? error.message
            : "Impossibile leggere lo stato HACCP di chiusura.";

        setHaccpClosingBridge({
          closingChecklistStatus: "missing",
          assetCount: 0,
          loggedAssetCount: 0,
          missingAssetCount: 0,
          outOfRangeAssetCount: 0,
          correctiveActionCount: 0,
          loading: false,
          error: message,
        });
      }
    }

    void loadHaccpClosingBridge();

    return () => {
      cancelled = true;
    };
  }, [restaurantId, todayISO]);

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(168,85,247,0.10),transparent_28%),radial-gradient(circle_at_right,rgba(59,130,246,0.10),transparent_24%),linear-gradient(to_bottom,#0a0f1c,#090d18,#070b14)] text-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <ServiceEndHeader />

        {reorderDepartmentsError ? (
          <section className="rounded-3xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100 shadow-[0_20px_70px_rgba(0,0,0,0.25)]">
            <div className="font-semibold">Attenzione dati operativi</div>
            <div className="mt-1 text-rose-100/85">
              {reorderDepartmentsError} La pagina resta visibile, ma il flusso
              reparti va verificato.
            </div>
          </section>
        ) : null}

        <WizardStepsNav
          steps={endSteps}
          activeStepKey={activeStepKey}
          onChangeAction={setActiveStepAction}
        />

        <WizardStepIntro
          eyebrow={`Step attivo · ${activeStep.label}`}
          title={activeStep.title}
          subtitle={activeStep.subtitle}
        />

        <ServiceEndStepContent
          activeStepKey={activeStepKey}
          todayISO={todayISO}
          reorderDepartments={reorderDepartments}
          loadingReorderDepartments={loadingReorderDepartments}
          reorderDepartmentsError={reorderDepartmentsError}
          directorChecks={directorChecks}
          setDirectorCheckAction={setDirectorCheckAction}
          haccpClosingBridge={haccpClosingBridge}
          reorderCenterHref={reorderCenterHref}
          reorderPrintHref={reorderPrintHref}
          haccpHubHref={haccpHubHref}
          staffServiceOrdersHref={staffServiceOrdersHref}
          staffServiceOrdersPrintHref={staffServiceOrdersPrintHref}
          openAssistantAction={openAssistantAction}
          openDocsAction={openDocsAction}
          setActiveStepAction={setActiveStepAction}
          debriefNote={debriefNote}
          setDebriefNoteAction={setDebriefNote}
          handoverNote={handoverNote}
          setHandoverNoteAction={setHandoverNote}
          closingStatus={closingStatus}
          setClosingStatusAction={setClosingStatus}
          closingNote={closingNote}
          setClosingNoteAction={setClosingNote}
          haccpOverrideEnabled={haccpOverrideEnabled}
          setHaccpOverrideEnabledAction={setHaccpOverrideEnabled}
          haccpOverrideNote={haccpOverrideNote}
          setHaccpOverrideNoteAction={setHaccpOverrideNote}
          hasClosingHaccpIssue={hasClosingHaccpIssue}
          closingSaveError={closingSaveError}
          closingSaveSuccess={closingSaveSuccess}
          savingClosing={savingClosing}
          restaurantId={restaurantId}
          onConfirmEndAction={() => void handleConfirmEndAction()}
        />

        <WizardStepFooter
          steps={endSteps}
          activeStepKey={activeStepKey}
          onChangeAction={setActiveStepAction}
        />
      </div>
    </main>
  );
}