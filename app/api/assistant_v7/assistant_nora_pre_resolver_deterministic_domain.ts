export type NoraPreResolverDeterministicDomain =
  | "conversation"
  | "events"
  | "front_office"
  | "haccp"
  | "menu"
  | "operations"
  | "reorders"
  | "research"
  | "staff";

function compactLower(input: unknown) {
  return String(input || "").trim().toLowerCase();
}

export function inferPreResolverDeterministicTurnDomain(args: {
  reason: string;
  activeFlowType?: string | null;
  operationalPriority?: string | null;
  taskDomain?: string | null;
  taskKind?: string | null;
}): NoraPreResolverDeterministicDomain {
  const joined = [
    args.reason,
    args.activeFlowType,
    args.operationalPriority,
    args.taskDomain,
    args.taskKind,
  ]
    .map(compactLower)
    .filter(Boolean)
    .join(" ");

  if (/web|source|research|verifica fonti|fonti online/.test(joined)) {
    return "research";
  }
  if (/staff|labor|presenz|turn|squadra|repart|contratt|colloqui/.test(joined)) {
    return "staff";
  }
  if (
    /reservation|prenot|checkin|front|area_query|area_status|today_status|tavol|customers/.test(
      joined,
    )
  ) {
    return "front_office";
  }
  if (/event|festa|preventiv/.test(joined)) {
    return "events";
  }
  if (/menu|food_cost|carta|piatt/.test(joined)) {
    return "menu";
  }
  if (/haccp|temperatur|pulizi/.test(joined)) {
    return "haccp";
  }
  if (/riordin|scort|fornitor|magazz/.test(joined)) {
    return "reorders";
  }
  if (/setup|service_order|ordine|servizio|operation|operational|fallback/.test(joined)) {
    return "operations";
  }
  return "conversation";
}
