import {
  inferPreResolverDeterministicTurnDomain,
  type NoraPreResolverDeterministicDomain,
} from "./assistant_nora_pre_resolver_deterministic_domain";

type NoraPreResolverDeterministicDomainRehearsalVerdict = "pass" | "warning";

export type NoraPreResolverDeterministicDomainRehearsal = {
  shouldUse: true;
  version: "N.pre_resolver_deterministic_domain.rehearsal.1";
  verdict: NoraPreResolverDeterministicDomainRehearsalVerdict;
  checkedCases: string[];
  warnings: string[];
  summary: string;
  promptBlock: string;
};

const CASES: Array<{
  id: string;
  input: Parameters<typeof inferPreResolverDeterministicTurnDomain>[0];
  expected: NoraPreResolverDeterministicDomain;
}> = [
  {
    id: "mobile_staff_presence_intake_preempts_reservation_context",
    input: {
      reason: "mobile_staff_presence_intake_preempt_continuity",
      activeFlowType: "create_reservation",
      operationalPriority: "reservation",
    },
    expected: "staff",
  },
  {
    id: "mobile_reservation_intake_keeps_front_office",
    input: {
      reason: "mobile_reservation_intake",
      activeFlowType: "create_reservation",
      taskDomain: "reservations",
    },
    expected: "front_office",
  },
  {
    id: "explicit_web_verification_goes_research",
    input: {
      reason: "explicit_web_verification",
      operationalPriority: "staff",
    },
    expected: "research",
  },
  {
    id: "area_query_goes_front_office",
    input: {
      reason: "area_status_not_found",
      activeFlowType: "generic_operational_support",
    },
    expected: "front_office",
  },
  {
    id: "generic_capability_falls_to_conversation",
    input: {
      reason: "nora_capabilities_direct_map",
    },
    expected: "conversation",
  },
];

export function buildNoraPreResolverDeterministicDomainRehearsal(): NoraPreResolverDeterministicDomainRehearsal {
  const warnings: string[] = [];

  for (const item of CASES) {
    const actual = inferPreResolverDeterministicTurnDomain(item.input);
    if (actual !== item.expected) {
      warnings.push(`${item.id}:expected_${item.expected}_got_${actual}`);
    }
  }

  const verdict: NoraPreResolverDeterministicDomainRehearsalVerdict = warnings.length
    ? "warning"
    : "pass";
  const checkedCases = CASES.map((item) => item.id);
  const summary =
    verdict === "pass"
      ? "pre_resolver_deterministic_domain_pass"
      : `pre_resolver_deterministic_domain_warning:${warnings.join(",")}`;

  return {
    shouldUse: true,
    version: "N.pre_resolver_deterministic_domain.rehearsal.1",
    verdict,
    checkedCases,
    warnings,
    summary,
    promptBlock: [
      "NORA_PRE_RESOLVER_DETERMINISTIC_DOMAIN_REHEARSAL",
      "- version: N.pre_resolver_deterministic_domain.rehearsal.1",
      "- Scopo: impedire che i rami deterministici pre-resolver ereditino domini stantii nella memoria del turno successivo.",
      "- Caso critico: presenza staff mobile deve scrivere staff anche se il flow precedente era prenotazioni.",
      `- verdict: ${verdict}`,
      `- checked_cases: ${checkedCases.join(", ")}`,
      warnings.length ? `WARNINGS: ${warnings.join(",")}` : "WARNINGS: none",
      `SINTESI: ${summary}`,
    ].join("\n"),
  };
}
