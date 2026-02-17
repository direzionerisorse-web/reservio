export type OpsSeverity = "info" | "warn" | "danger";

export type StaffRoleKey =
  | "chef_de_rang"
  | "commis"
  | "beverage"
  | "bar"
  | "pass"
  | "floating_support"
  | "host"
  | "runner"
  | "other";

export interface ShiftPlanJSON {
  shift_id: string;
  date: string; // YYYY-MM-DD
  expected_load?: {
    expected_pax?: number | null;
    peak_window?: [string, string] | null; // HH:MM
    risk_level?: "low" | "medium" | "high" | "critical";
  };
  staffing?: {
    planned_headcount?: number;
    present_headcount?: number;
    by_role?: Record<string, number>;
    floating?: string[];
    constraints?: string[];
  };
  staff_assignment?: Array<{
    staff_id?: string;
    name: string;
    role: string;
    area?: string | null;
    area_id?: string | null;
    start_time?: string | null;
    end_time?: string | null;
    is_floating?: boolean;
    notes?: string | null;
  }>;
  service_rules?: {
    behavioral?: {
      never_say_no?: boolean;
      escalate_to_director_on_issue?: boolean;
      tone?: string;
    };
    breaks?: {
      allowed_after?: string;
      controlled_by_director?: boolean;
    };
  };
  operational_priorities?: string[];
  procedures?: Record<string, boolean>;
  transitions?: Array<{ time: string; actions: string[] }>;
  director_style?: {
    rules_are_binding?: boolean;
    tactics_are_flexible?: boolean;
  };
  source?: {
    input_text?: string;
  };
}

export interface ShiftOutcomeJSON {
  shift_id: string;
  overall_outcome?: "positive" | "mixed" | "negative";
  what_worked?: string[];
  what_failed?: string[];
  critical_events?: Array<{
    type: string;
    time?: string;
    impact?: "low" | "medium" | "high";
  }>;
  decisions_taken?: Array<{
    decision: string;
    time?: string;
    result?: "positive" | "neutral" | "negative";
  }>;
  kpi_feedback?: Record<string, "ok" | "warn" | "critical" | "unknown">;
  director_notes?: string;
  source?: { input_text?: string };
}
