export type HaccpAssetRow = {
  id: string;
  restaurant_id: string;
  asset_type: "fridge" | "freezer" | "blast_chiller" | "hot_holding" | "other";
  label: string;
  location: string | null;
  serial_number: string | null;
  min_temp_c: number | null;
  max_temp_c: number | null;
  is_active: boolean;
};

export type HaccpTemperatureLogRow = {
  id: string;
  restaurant_id: string;
  asset_id: string;
  measured_at: string;
  temperature_c: number;
  method: string | null;
  notes: string | null;
  corrective_action: string | null;
  recorded_by: string | null;
};

export type HaccpDeliveryRow = {
  id: string;
  restaurant_id: string;
  department_id: string;
  staff_id: string | null;
  phone: string | null;
  status: string;
  opened_at: string | null;
  sent_at: string | null;
  submitted_at: string | null;
  dispatch_token_expires_at: string | null;
  meta: Record<string, unknown>;
  created_at: string | null;
  updated_at: string | null;
};

export type OpsDepartmentRow = {
  id: string;
  restaurant_id: string;
  name: string;
  is_active: boolean;
};

export type TemperatureGroupView = {
  groupName: string;
  groupAssets: HaccpAssetRow[];
  loggedCount: number;
  missingCount: number;
  outOfRangeCount: number;
};

export type HaccpDepartmentDailyManagerSummary = {
  departmentId: string;
  departmentName: string;
  dispatchCount: number;
  dispatchSent: boolean;
  openedCount: number;
  submittedCount: number;
  hasChecklistData: boolean;
  hasTemperatureData: boolean;
  temperatureLoggedCount: number;
  temperatureTotalCount: number;
  temperatureOutOfRangeCount: number;
  openAlertCount: number;
  openFollowupCount: number;
  lastDispatchAt: string | null;
  lastDispatcherName: string | null;
  managerStatus: "ok" | "partial" | "critical" | "missing";
  managerOutcomeLabel: string;
  managerOutcomeReason: string[];
  readyForManagerValidation: boolean;
};

export type HaccpManagerOverview = {
  okCount: number;
  partialCount: number;
  criticalCount: number;
  missingCount: number;
  readyCount: number;
  totalCount: number;
  canCloseDay: boolean;
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function getDepartmentMatchKey(value: string | null | undefined) {
  return (value || "").trim().toLowerCase();
}

function getDispatchScope(meta: Record<string, unknown>) {
  const dispatch = isPlainObject(meta.dispatch) ? meta.dispatch : null;
  const scope = dispatch?.haccp_scope;
  if (
    scope === "opening_checklist" ||
    scope === "closing_checklist" ||
    scope === "temperature_check" ||
    scope === "generic"
  ) {
    return scope;
  }
  return null;
}

function getDispatchBooleanFlag(meta: Record<string, unknown>, key: string) {
  const dispatch = isPlainObject(meta.dispatch) ? meta.dispatch : null;
  const response = isPlainObject(meta.response) ? meta.response : null;

  const dispatchValue = dispatch?.[key];
  if (typeof dispatchValue === "boolean") return dispatchValue;

  const responseValue = response?.[key];
  if (typeof responseValue === "boolean") return responseValue;

  return false;
}

function getDeliveryBestTimestamp(row: HaccpDeliveryRow) {
  return row.submitted_at || row.opened_at || row.sent_at || row.updated_at || row.created_at || null;
}

function buildTemperatureGroupByDepartmentKey(temperatureGroups: TemperatureGroupView[]) {
  return temperatureGroups.reduce<Record<string, TemperatureGroupView>>((acc, group) => {
    const key = getDepartmentMatchKey(group.groupName);
    if (key) acc[key] = group;
    return acc;
  }, {});
}

export function buildDepartmentDailyManagerSummaries(params: {
  departments: OpsDepartmentRow[];
  recentDispatches: HaccpDeliveryRow[];
  temperatureGroups: TemperatureGroupView[];
  staffNameById: Record<string, string>;
}): HaccpDepartmentDailyManagerSummary[] {
  const { departments, recentDispatches, temperatureGroups, staffNameById } = params;
  const temperatureGroupByDepartmentKey = buildTemperatureGroupByDepartmentKey(temperatureGroups);

  return departments.map((department) => {
    const departmentDispatches = recentDispatches
      .filter((row) => row.department_id === department.id)
      .sort((a, b) => {
        const aTime = getDeliveryBestTimestamp(a) || "";
        const bTime = getDeliveryBestTimestamp(b) || "";
        return bTime.localeCompare(aTime);
      });

    const latestDispatch = departmentDispatches[0] ?? null;
    const temperatureGroup =
      temperatureGroupByDepartmentKey[getDepartmentMatchKey(department.name)] ?? null;

    const openedCount = departmentDispatches.filter(
      (row) => !!row.opened_at || row.status === "opened" || row.status === "submitted",
    ).length;

    const submittedCount = departmentDispatches.filter(
      (row) => !!row.submitted_at || row.status === "submitted",
    ).length;

    const dispatchSent = departmentDispatches.length > 0;

    const openingChecklistSubmitted = departmentDispatches.some((row) => {
      const scope = getDispatchScope(row.meta);
      return scope === "opening_checklist" && (!!row.submitted_at || row.status === "submitted");
    });

    const closingChecklistSubmitted = departmentDispatches.some((row) => {
      const scope = getDispatchScope(row.meta);
      return scope === "closing_checklist" && (!!row.submitted_at || row.status === "submitted");
    });

    const hasChecklistData = openingChecklistSubmitted || closingChecklistSubmitted;

    const temperatureLoggedCount = temperatureGroup?.loggedCount ?? 0;
    const temperatureTotalCount = temperatureGroup?.groupAssets.length ?? 0;
    const temperatureOutOfRangeCount = temperatureGroup?.outOfRangeCount ?? 0;
    const hasTemperatureData = temperatureLoggedCount > 0;

    const openFollowupCount = departmentDispatches.filter((row) => {
      const requested =
        getDispatchBooleanFlag(row.meta, "followupRequested") ||
        getDispatchBooleanFlag(row.meta, "followup_requested") ||
        getDispatchBooleanFlag(row.meta, "followupNeeded") ||
        getDispatchBooleanFlag(row.meta, "followup_needed");
      return requested && row.status !== "submitted";
    }).length;

    const openAlertCount =
      temperatureOutOfRangeCount +
      departmentDispatches.filter((row) => {
        const requested =
          getDispatchBooleanFlag(row.meta, "overrideRequested") ||
          getDispatchBooleanFlag(row.meta, "override_requested");
        return requested && row.status !== "submitted";
      }).length;

    const reasons: string[] = [];
    if (dispatchSent) {
      reasons.push(`${departmentDispatches.length} invio/i tracciati`);
    } else {
      reasons.push("Nessun invio reparto registrato");
    }

    if (openedCount > 0) {
      reasons.push(`${openedCount} apertura/e del link reparto`);
    }

    if (submittedCount > 0) {
      reasons.push(`${submittedCount} risposta/e già consegnate`);
    }

    if (temperatureTotalCount > 0) {
      reasons.push(`Temperature ${temperatureLoggedCount}/${temperatureTotalCount}`);
    } else {
      reasons.push("Nessun asset temperatura associato al reparto");
    }

    if (hasChecklistData) {
      reasons.push("Checklist reparto arrivate dal flusso pubblico");
    }

    if (temperatureOutOfRangeCount > 0) {
      reasons.push(`${temperatureOutOfRangeCount} temperatura/e fuori range`);
    }

    if (openFollowupCount > 0) {
      reasons.push(`${openFollowupCount} follow-up ancora aperti`);
    }

    const hasAnyData =
      dispatchSent ||
      hasChecklistData ||
      hasTemperatureData ||
      openAlertCount > 0 ||
      openFollowupCount > 0;

    const managerStatus: HaccpDepartmentDailyManagerSummary["managerStatus"] = !hasAnyData
      ? "missing"
      : openAlertCount > 0 || openFollowupCount > 0
        ? "critical"
        : !dispatchSent || !hasTemperatureData || submittedCount === 0
          ? "partial"
          : "ok";

    const managerOutcomeLabel =
      managerStatus === "ok"
        ? "Pronto per verifica manager"
        : managerStatus === "partial"
          ? "Quadro parziale"
          : managerStatus === "critical"
            ? "Da verificare subito"
            : "Nessun dato del giorno";

    const readyForManagerValidation =
      dispatchSent &&
      hasTemperatureData &&
      submittedCount > 0 &&
      openAlertCount === 0 &&
      openFollowupCount === 0;

    return {
      departmentId: department.id,
      departmentName: department.name,
      dispatchCount: departmentDispatches.length,
      dispatchSent,
      openedCount,
      submittedCount,
      hasChecklistData,
      hasTemperatureData,
      temperatureLoggedCount,
      temperatureTotalCount,
      temperatureOutOfRangeCount,
      openAlertCount,
      openFollowupCount,
      lastDispatchAt: latestDispatch ? getDeliveryBestTimestamp(latestDispatch) : null,
      lastDispatcherName:
        latestDispatch?.staff_id ? staffNameById[latestDispatch.staff_id] || null : null,
      managerStatus,
      managerOutcomeLabel,
      managerOutcomeReason: reasons,
      readyForManagerValidation,
    };
  });
}

export function buildHaccpManagerOverview(
  summaries: HaccpDepartmentDailyManagerSummary[],
): HaccpManagerOverview {
  const okCount = summaries.filter((item) => item.managerStatus === "ok").length;
  const partialCount = summaries.filter((item) => item.managerStatus === "partial").length;
  const criticalCount = summaries.filter((item) => item.managerStatus === "critical").length;
  const missingCount = summaries.filter((item) => item.managerStatus === "missing").length;
  const readyCount = summaries.filter((item) => item.readyForManagerValidation).length;

  const canCloseDay = summaries.length > 0 && criticalCount === 0 && missingCount === 0;

  return {
    okCount,
    partialCount,
    criticalCount,
    missingCount,
    readyCount,
    totalCount: summaries.length,
    canCloseDay,
  };
}

export function formatHaccpManagerDateTime(value: string | null) {
  if (!value) return "Nessun invio";
  try {
    return new Intl.DateTimeFormat("it-IT", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "Europe/Rome",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

export function getHaccpManagerStatusTone(
  status: HaccpDepartmentDailyManagerSummary["managerStatus"],
) {
  switch (status) {
    case "ok":
      return "emerald" as const;
    case "partial":
      return "amber" as const;
    case "critical":
      return "rose" as const;
    case "missing":
    default:
      return "slate" as const;
  }
}