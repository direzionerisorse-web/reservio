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

export type HaccpWizardStep = {
  key: HaccpWizardStepKey;
  title: string;
  subtitle: string;
  href: string;
  completed: boolean;
  metric: string;
};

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

  return [
    {
      key: "day-status",
      title: "1. Stato del giorno",
      subtitle: "Quadro generale del turno e ponte rapido con inizio/fine servizio.",
      href: "#step-day-status",
      completed: !loadingPage,
      metric: `${Math.max(assetCount, 0)} asset`,
    },
    {
      key: "temperatures",
      title: "2. Temperature",
      subtitle: "Registrazioni del giorno, mancanti e fuori range.",
      href: "#step-temperatures",
      completed: assetCount > 0 && loggedAssetCount === assetCount && outOfRangeAssetCount === 0,
      metric: `${loggedAssetCount}/${assetCount || 0} registrate`,
    },
    {
      key: "opening",
      title: "3. Checklist apertura",
      subtitle: "Controlli iniziali prima del servizio.",
      href: "#step-opening",
      completed: openingStatus.label === "Completata",
      metric: openingStatus.label,
    },
    {
      key: "closing",
      title: "4. Checklist chiusura",
      subtitle: "Controlli finali del turno e base pulita per domani.",
      href: "#step-closing",
      completed: closingStatus.label === "Completata",
      metric: closingStatus.label,
    },
    {
      key: "dispatch",
      title: "5. Invio ai reparti",
      subtitle: "Lancio link tokenizzato senza aprire l’intero programma.",
      href: "#step-dispatch",
      completed: recentDispatchCount > 0,
      metric: `${recentDispatchCount} invii`,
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
    },
    {
      key: "final-check",
      title: "7. Riepilogo finale e stampa",
      subtitle: "Check veloce del manager, chiusura e stampa del giorno.",
      href: "#step-final-check",
      completed: completedFinalChecks === finalCheckCount && finalCheckCount > 0,
      metric: `${completedFinalChecks}/${finalCheckCount} check`,
    },
  ];
}