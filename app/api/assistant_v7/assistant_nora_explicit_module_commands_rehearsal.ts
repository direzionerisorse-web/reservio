import type { ActiveFlow } from "./1_core";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import {
  buildExplicitModuleNavigationCommand,
  classifyExplicitModuleCommand,
} from "./assistant_nora_explicit_module_commands";
import { detectTaskAgendaDecision } from "./assistant_task_agenda";

export type NoraExplicitModuleCommandsRehearsal = {
  shouldUse: boolean;
  version: "N.explicit_module_commands.rehearsal.1";
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  summary: string;
  promptBlock: string;
};

const MOBILE_NORA_CONTEXT: AssistantUiContext = {
  pathname: "/admin/mobile/nora",
  pageKey: "mobile_nora",
  moduleKey: "mobile",
  source: "mobile_nora",
  inputMode: "text",
};

const CUSTOMER_AGENDA_FLOW: ActiveFlow = {
  type: "generic_operational_support",
  step: 1,
  data: {
    taskAgenda: {
      kind: "reservation_management",
      step: "ready_to_prepare",
      topic: "reservations",
      reservationFocus: "customers",
    },
  },
};

function expect(condition: boolean, warnings: string[], warning: string) {
  if (!condition) warnings.push(warning);
}

export function buildNoraExplicitModuleCommandsRehearsal(): NoraExplicitModuleCommandsRehearsal {
  const warnings: string[] = [];

  const staffPresence = classifyExplicitModuleCommand({
    message: "mi segni presente oggi William dalle 17 alle 02",
    uiContext: MOBILE_NORA_CONTEXT,
  });
  expect(
    staffPresence?.kind === "staff_presence",
    warnings,
    "william_staff_presence_not_classified",
  );

  const staffPresenceWithoutContext = classifyExplicitModuleCommand({
    message: "mi segni presente oggi William dalle 17 alle 02",
  });
  expect(
    staffPresenceWithoutContext?.kind === "staff_presence",
    warnings,
    "william_staff_presence_requires_mobile_context",
  );

  const customersNav = buildExplicitModuleNavigationCommand({
    message: "apri clienti",
    uiContext: MOBILE_NORA_CONTEXT,
  });
  expect(
    customersNav?.kind === "navigation" &&
      customersNav.targetKey === "customers" &&
      customersNav.target === "/admin/mobile/customers",
    warnings,
    "apri_clienti_not_mobile_navigation",
  );

  const noShow = classifyExplicitModuleCommand({
    message: "segna no show Rossi",
    uiContext: MOBILE_NORA_CONTEXT,
  });
  expect(
    noShow?.kind === "reservation_no_show" &&
      noShow.action.type === "navigate" &&
      noShow.action.target === "/admin/mobile/today" &&
      !noShow.answer.toLowerCase().includes("dimmi il punto"),
    warnings,
    "no_show_not_classified_with_mobile_action",
  );

  const eventsNav = buildExplicitModuleNavigationCommand({
    message: "apri eventi",
    uiContext: MOBILE_NORA_CONTEXT,
  });
  expect(
    eventsNav?.kind === "navigation" &&
      eventsNav.targetKey === "events" &&
      eventsNav.target === "/admin/mobile/events",
    warnings,
    "apri_eventi_not_mobile_navigation",
  );

  const agendaOnOpenEvents = detectTaskAgendaDecision({
    userMessage: "apri eventi",
    activeFlow: CUSTOMER_AGENDA_FLOW,
    uiContext: MOBILE_NORA_CONTEXT,
  });
  expect(
    !agendaOnOpenEvents.detected,
    warnings,
    "agenda_consumed_apri_eventi_with_customer_flow",
  );

  const agendaOnNoShow = detectTaskAgendaDecision({
    userMessage: "segna no show Rossi",
    activeFlow: CUSTOMER_AGENDA_FLOW,
    uiContext: MOBILE_NORA_CONTEXT,
  });
  expect(!agendaOnNoShow.detected, warnings, "agenda_consumed_no_show");

  const verdict = warnings.length ? "warning" : "pass";

  return {
    shouldUse: true,
    version: "N.explicit_module_commands.rehearsal.1",
    verdict,
    checkedCases: [
      "william_staff_presence",
      "william_staff_presence_without_mobile_context",
      "apri_clienti_mobile_navigation",
      "no_show_reservation_command",
      "apri_eventi_mobile_navigation",
      "task_agenda_does_not_consume_apri_eventi",
      "task_agenda_does_not_consume_no_show",
    ],
    warnings,
    summary:
      verdict === "pass"
        ? "explicit_module_commands_pass"
        : `explicit_module_commands_warning:${warnings.join(",")}`,
    promptBlock: "",
  };
}
