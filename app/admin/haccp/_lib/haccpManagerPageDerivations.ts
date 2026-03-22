export type HaccpManagerOverviewLike = {
  criticalCount: number;
  missingCount: number;
  readyCount: number;
  totalCount: number;
};

export type HaccpChecklistUiStatusLike = {
  label: "Non iniziata" | "In corso" | "Completata";
};

export type HaccpFinalCheckItem = {
  label: string;
  done: boolean;
};

export type HaccpWizardStepKey =
  | "day-status"
  | "temperatures"
  | "opening"
  | "closing"
  | "dispatch"
  | "responses"
  | "final-check";

export type HaccpWizardStepResponsibility = "auto" | "manager";

export type HaccpWizardStepReasonCode =
  | "loading-page"
  | "no-assets"
  | "missing-temperatures"
  | "out-of-range-temperatures"
  | "opening-not-started"
  | "opening-in-progress"
  | "closing-not-started"
  | "closing-in-progress"
  | "no-dispatches"
  | "departments-not-ready"
  | "departments-critical"
  | "departments-missing"
  | "final-checks-incomplete";

export type HaccpWizardStepIncompleteReason = {
  code: HaccpWizardStepReasonCode;
  label: string;
};

export type HaccpWizardStep = {
  key: HaccpWizardStepKey;
  title: string;
  subtitle: string;
  href: string;
  completed: boolean;
  metric: string;
  responsibility: HaccpWizardStepResponsibility;
  incompleteSummary: string | null;
  incompleteReasons: HaccpWizardStepIncompleteReason[];
  focusTargetId: string | null;
};

function getChecklistIncompleteReason(
  step: "opening" | "closing",
  status: HaccpChecklistUiStatusLike,
): HaccpWizardStepIncompleteReason[] {
  if (status.label === "Completata") return [];

  if (status.label === "In corso") {
    return [
      {
        code: step === "opening" ? "opening-in-progress" : "closing-in-progress",
        label:
          step === "opening"
            ? "Checklist apertura ancora in corso."
            : "Checklist chiusura ancora in corso.",
      },
    ];
  }

  return [
    {
      code: step === "opening" ? "opening-not-started" : "closing-not-started",
      label:
        step === "opening"
          ? "Checklist apertura non ancora iniziata."
          : "Checklist chiusura non ancora iniziata.",
    },
  ];
}

function buildStepIncompleteSummary(
  reasons: HaccpWizardStepIncompleteReason[],
  fallback: string,
): string | null {
  if (reasons.length === 0) return null;
  if (reasons.length === 1) return reasons[0]?.label ?? fallback;
  return fallback;
}

export function buildHaccpFinalCheckItems(params: {
  assetCount: number;
  loggedAssetCount: number;
  outOfRangeAssetCount: number;
  openingStatus: HaccpChecklistUiStatusLike;
  closingStatus: HaccpChecklistUiStatusLike;
  recentDispatchCount: number;
  managerOverview: HaccpManagerOverviewLike;
}): HaccpFinalCheckItem[] {
  const {
    assetCount,
    loggedAssetCount,
    outOfRangeAssetCount,
    openingStatus,
    closingStatus,
    recentDispatchCount,
    managerOverview,
  } = params;

  return [
    {
      label: "Temperature del giorno registrate",
      done: assetCount > 0 && loggedAssetCount === assetCount,
    },
    {
      label: "Temperature fuori range gestite",
      done: outOfRangeAssetCount === 0,
    },
    {
      label: "Checklist apertura completata",
      done: openingStatus.label === "Completata",
    },
    {
      label: "Checklist chiusura completata",
      done: closingStatus.label === "Completata",
    },
    {
      label: "Invii reparto tracciati",
      done: recentDispatchCount > 0,
    },
    {
      label: "Reparti con quadro finale leggibile",
      done:
        managerOverview.totalCount > 0 &&
        managerOverview.criticalCount === 0 &&
        managerOverview.missingCount === 0,
    },
    {
      label: "Reparti già pronti per validazione manager",
      done:
        managerOverview.totalCount > 0 &&
        managerOverview.readyCount === managerOverview.totalCount,
    },
  ];
}

export function buildHaccpWizardSteps(params: {
  loadingPage: boolean;
  assetCount: number;
  loggedAssetCount: number;
  outOfRangeAssetCount: number;
  openingStatus: HaccpChecklistUiStatusLike;
  closingStatus: HaccpChecklistUiStatusLike;
  recentDispatchCount: number;
  managerOverview: HaccpManagerOverviewLike;
  completedFinalChecks: number;
  finalCheckCount: number;
}): HaccpWizardStep[] {
  const {
    loadingPage,
    assetCount,
    loggedAssetCount,
    outOfRangeAssetCount,
    openingStatus,
    closingStatus,
    recentDispatchCount,
    managerOverview,
    completedFinalChecks,
    finalCheckCount,
  } = params;

  const dayStatusReasons: HaccpWizardStepIncompleteReason[] = loadingPage
    ? [
        {
          code: "loading-page",
          label: "Il quadro del giorno è ancora in caricamento.",
        },
      ]
    : [];

  const temperaturesReasons: HaccpWizardStepIncompleteReason[] = [];
  if (assetCount === 0) {
    temperaturesReasons.push({
      code: "no-assets",
      label: "Nessun asset HACCP attivo da controllare.",
    });
  }
  if (assetCount > 0 && loggedAssetCount < assetCount) {
    temperaturesReasons.push({
      code: "missing-temperatures",
      label: "Mancano alcune temperature del giorno.",
    });
  }
  if (outOfRangeAssetCount > 0) {
    temperaturesReasons.push({
      code: "out-of-range-temperatures",
      label: "Sono presenti temperature fuori range.",
    });
  }

  const openingReasons = getChecklistIncompleteReason("opening", openingStatus);
  const closingReasons = getChecklistIncompleteReason("closing", closingStatus);

  const dispatchReasons: HaccpWizardStepIncompleteReason[] =
    recentDispatchCount > 0
      ? []
      : [
          {
            code: "no-dispatches",
            label: "Non risultano ancora invii reparto per oggi.",
          },
        ];

  const responsesReasons: HaccpWizardStepIncompleteReason[] = [];
  if (managerOverview.totalCount === 0) {
    responsesReasons.push({
      code: "departments-not-ready",
      label: "Il quadro reparti non è ancora disponibile.",
    });
  } else {
    if (managerOverview.criticalCount > 0) {
      responsesReasons.push({
        code: "departments-critical",
        label: "Ci sono reparti con criticità aperte.",
      });
    }
    if (managerOverview.missingCount > 0) {
      responsesReasons.push({
        code: "departments-missing",
        label: "Mancano ancora dati o risposte da alcuni reparti.",
      });
    }
  }

  const finalCheckReasons: HaccpWizardStepIncompleteReason[] =
    completedFinalChecks === finalCheckCount && finalCheckCount > 0
      ? []
      : [
          {
            code: "final-checks-incomplete",
            label: "Il riepilogo finale non è ancora completo.",
          },
        ];

  return [
    {
      key: "day-status",
      title: "1. Stato del giorno",
      subtitle: "Quadro generale del turno e ponte rapido con inizio/fine servizio.",
      href: "#step-day-status",
      completed: !loadingPage,
      metric: `${Math.max(assetCount, 0)} asset`,
      responsibility: "auto",
      incompleteSummary: buildStepIncompleteSummary(
        dayStatusReasons,
        "Il quadro iniziale del giorno non è ancora pronto.",
      ),
      incompleteReasons: dayStatusReasons,
      focusTargetId: "step-day-status",
    },
    {
      key: "temperatures",
      title: "2. Temperature",
      subtitle: "Registrazioni del giorno, mancanti e fuori range.",
      href: "#step-temperatures",
      completed: assetCount > 0 && loggedAssetCount === assetCount && outOfRangeAssetCount === 0,
      metric: `${loggedAssetCount}/${assetCount || 0} registrate`,
      responsibility: "manager",
      incompleteSummary: buildStepIncompleteSummary(
        temperaturesReasons,
        "Le temperature del giorno richiedono ancora attenzione.",
      ),
      incompleteReasons: temperaturesReasons,
      focusTargetId: "step-temperatures",
    },
    {
      key: "opening",
      title: "3. Checklist apertura",
      subtitle: "Controlli iniziali prima del servizio.",
      href: "#step-opening",
      completed: openingStatus.label === "Completata",
      metric: openingStatus.label,
      responsibility: "manager",
      incompleteSummary: buildStepIncompleteSummary(
        openingReasons,
        "La checklist apertura richiede ancora completamento.",
      ),
      incompleteReasons: openingReasons,
      focusTargetId: "step-opening",
    },
    {
      key: "closing",
      title: "4. Checklist chiusura",
      subtitle: "Controlli finali del turno e base pulita per domani.",
      href: "#step-closing",
      completed: closingStatus.label === "Completata",
      metric: closingStatus.label,
      responsibility: "manager",
      incompleteSummary: buildStepIncompleteSummary(
        closingReasons,
        "La checklist chiusura richiede ancora completamento.",
      ),
      incompleteReasons: closingReasons,
      focusTargetId: "step-closing",
    },
    {
      key: "dispatch",
      title: "5. Invio ai reparti",
      subtitle: "Lancio link tokenizzato senza aprire l’intero programma.",
      href: "#step-dispatch",
      completed: recentDispatchCount > 0,
      metric: `${recentDispatchCount} invii`,
      responsibility: "manager",
      incompleteSummary: buildStepIncompleteSummary(
        dispatchReasons,
        "L’invio ai reparti non è ancora stato completato.",
      ),
      incompleteReasons: dispatchReasons,
      focusTargetId: "step-dispatch",
    },
    {
      key: "responses",
      title: "6. Risposte dei reparti",
      subtitle: "Chi ha aperto, chi ha compilato e cosa è già arrivato.",
      href: "#step-responses",
      completed:
        managerOverview.totalCount > 0 &&
        managerOverview.criticalCount === 0 &&
        managerOverview.missingCount === 0,
      metric: `${managerOverview.readyCount}/${managerOverview.totalCount || 0} validabili`,
      responsibility: "auto",
      incompleteSummary: buildStepIncompleteSummary(
        responsesReasons,
        "Il quadro delle risposte reparto non è ancora completo.",
      ),
      incompleteReasons: responsesReasons,
      focusTargetId: "step-responses",
    },
    {
      key: "final-check",
      title: "7. Riepilogo finale e stampa",
      subtitle: "Check veloce del manager, chiusura e stampa del giorno.",
      href: "#step-final-check",
      completed: completedFinalChecks === finalCheckCount && finalCheckCount > 0,
      metric: `${completedFinalChecks}/${finalCheckCount} check`,
      responsibility: "manager",
      incompleteSummary: buildStepIncompleteSummary(
        finalCheckReasons,
        "Il riepilogo finale richiede ancora una verifica.",
      ),
      incompleteReasons: finalCheckReasons,
      focusTargetId: "step-final-check",
    },
  ];
}