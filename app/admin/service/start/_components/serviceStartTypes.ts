import type { ComponentType } from "react";

export type DepartmentRow = {
  id: string;
  name: string;
};

export type ShiftRow = {
  id: string;
  restaurant_id: string;
  service_date: string;
  label: string | null;
};

export type OpeningStatus = "regolare" | "con_anomalie";
export type ChecklistRunStatus = "open" | "completed" | "cancelled";
export type HaccpChecklistProgress = "missing" | "open" | "completed";

export type HaccpChecklistRow = {
  id: string;
  restaurant_id: string | null;
  code: string;
  title: string;
  is_active: boolean;
};

export type HaccpChecklistItemRow = {
  id: string;
  checklist_id: string;
  item_order: number;
  label: string;
  requires_note: boolean;
  is_critical: boolean;
};

export type HaccpChecklistRunRow = {
  id: string;
  restaurant_id: string;
  checklist_id: string;
  run_date: string;
  status: ChecklistRunStatus;
  completed_at: string | null;
  completed_by: string | null;
};

export type HaccpChecklistRunItemRow = {
  id: string;
  restaurant_id: string;
  run_id: string;
  item_id: string;
  ok: boolean | null;
  note: string | null;
};

export type HaccpOpeningBridgeState = {
  assetCount: number;
  loggedAssetCount: number;
  missingAssetCount: number;
  outOfRangeAssetCount: number;
  correctiveActionCount: number;
  openingChecklistStatus: HaccpChecklistProgress;
  loading: boolean;
  error: string | null;
};

export type HaccpReadinessTone = "ok" | "warn" | "critical" | "neutral";

export type StartStepKey =
  | "overview"
  | "staff"
  | "departments"
  | "dining"
  | "tools"
  | "briefing"
  | "haccp"
  | "confirmation";

export type DirectorCheckKey =
  | "staff"
  | "departments"
  | "dining"
  | "tools"
  | "briefing"
  | "haccp";

export type WizardStepDef<K extends string> = {
  key: K;
  label: string;
  title: string;
  subtitle: string;
};

export type StepPanelTone = "neutral" | "ok" | "warn" | "critical";

export type ActionChipIcon = ComponentType<{ className?: string }>;

export type ToolCheckKey =
  | "cash"
  | "pos"
  | "devices"
  | "printers"
  | "materials";

export type ToolCheckStatus = "unknown" | "ok" | "ko";

export type ToolCheckState = {
  status: ToolCheckStatus;
  note: string;
};

export type ToolChecksRecord = Record<ToolCheckKey, ToolCheckState>;