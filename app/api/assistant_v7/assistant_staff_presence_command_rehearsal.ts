import { buildStaffPresenceCommandDraftForRehearsal } from "./assistant_staff_presence_command";

export type NoraStaffPresenceCommandRehearsal = {
  shouldUse: boolean;
  version: "N.staff_presence_command.rehearsal.1";
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  summary: string;
  promptBlock: string;
};

function expect(condition: boolean, warnings: string[], warning: string) {
  if (!condition) warnings.push(warning);
}

export function buildNoraStaffPresenceCommandRehearsal(): NoraStaffPresenceCommandRehearsal {
  const warnings: string[] = [];

  const william = buildStaffPresenceCommandDraftForRehearsal(
    "mi segni presente oggi William dalle 17 alle 02",
  );

  expect(william.shouldUse, warnings, "william_presence_not_detected");
  expect(william.nameHint === "William", warnings, "william_name_not_extracted");
  expect(/^20\d{2}-\d{2}-\d{2}$/.test(william.serviceDate), warnings, "service_date_not_extracted");
  expect(william.startTime === "17:00", warnings, "start_time_not_extracted");
  expect(william.endTime === "02:00", warnings, "end_time_not_extracted");
  expect(william.missing.length === 0, warnings, "complete_presence_has_missing_fields");

  const missingTime = buildStaffPresenceCommandDraftForRehearsal(
    "mi segni presente oggi William",
  );
  expect(
    missingTime.missing.includes("fascia oraria"),
    warnings,
    "presence_without_time_does_not_request_time",
  );

  const verdict = warnings.length ? "warning" : "pass";

  return {
    shouldUse: true,
    version: "N.staff_presence_command.rehearsal.1",
    verdict,
    checkedCases: [
      "william_presence_command_extracts_name_date_time",
      "staff_presence_missing_time_stays_unwritten",
    ],
    warnings,
    summary:
      verdict === "pass"
        ? "staff_presence_command_pass"
        : `staff_presence_command_warning:${warnings.join(",")}`,
    promptBlock: "",
  };
}