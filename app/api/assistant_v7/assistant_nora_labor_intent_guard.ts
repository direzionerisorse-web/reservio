export type NoraLaborIntentGuardResult = {
  shouldUseLaborLane: boolean;
  reason: string;
  currentHasLaborEconomics: boolean;
  currentHasEmploymentAction: boolean;
  currentHasLaborRule: boolean;
  currentHasOperationalServiceBlocker: boolean;
  currentHasMixedServiceEmploymentBoundary: boolean;
  previousWasLaborLane: boolean;
  currentContinuesLaborLane: boolean;
};

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasLaborEconomics(text: string): boolean {
  return /\b(ccnl|contratto|assunzion\w*|assumere|colloquio|candidato|retribuzion\w*|stipendio|paga|lordo|netto|costo azienda|costo lavoro|quanto costa|quanto mi costa|quanto gli do|quanto le do|contributi|cedolino|busta paga|13a|13esima|tredicesima|14a|14esima|quattordicesima|tfr|periodo di prova|ferie|rol|permessi|preavviso)\b/i.test(
    text,
  );
}

function hasExplicitLaborEconomics(text: string): boolean {
  return /\b(ccnl|contratto|retribuzion\w*|stipendio|paga|lordo|netto|costo azienda|costo lavoro|quanto costa|quanto mi costa|quanto gli do|quanto le do|contributi|cedolino|busta paga|offerta economica|proposta economica|13a|13esima|tredicesima|14a|14esima|quattordicesima|tfr|periodo di prova|ferie|rol|permessi|preavviso)\b/i.test(
    text,
  );
}

function hasEmploymentAction(text: string): boolean {
  return /\b(assumo|assumere|assunzion\w*|contrattualizz\w*|prendo|colloquio|candidato|offerta economica|proposta economica)\b/i.test(
    text,
  );
}

function hasLaborRule(text: string): boolean {
  return /\b(periodo di prova|prova|ferie|rol|permessi|tfr|13a|13esima|tredicesima|14a|14esima|quattordicesima|malattia|preavviso|dimissioni|licenziamento|sanzion\w*|disciplinar\w*|straordinari|notturno|domenic\w*|festiv\w*)\b/i.test(
    text,
  );
}

function hasRoleOrLevel(text: string): boolean {
  return /\b(chef de rang|cameriere|cameriera|cuoco|cuoca|commis|barista|barman|bartender|maitre|maitre|lavapiatti|responsabile di sala|capo sala|dipendente|collaboratore|collaboratrice|livello|qa|qb|6s)\b/i.test(
    text,
  ) || /\b([1-7])\s*(?:livello|ore)?\b/i.test(text);
}

function hasContractLevel(text: string): boolean {
  return /\b([1-7])\s*(?:livello|ore)\b|\blivello\s*([1-7])\b|\bqa\b|\bqb\b|\b6s\b/i.test(
    text,
  );
}

function hasWeeklyHours(text: string): boolean {
  return /\b(20|30|40)\s*(?:ore|h)\b/i.test(text);
}

function hasImmediateServiceTiming(text: string): boolean {
  return /\b(stasera|questa sera|oggi|adesso|ora|subito|nel servizio|durante il servizio|per il turno|turno di oggi|turno di stasera)\b/i.test(
    text,
  );
}

function asksOwnerDecision(text: string): boolean {
  return /\b(tu cosa faresti|cosa faresti|che faccio|cosa faccio|secondo te|mi conviene|lo faccio|procedo|come mi muovo)\b/i.test(
    text,
  );
}

function hasMixedServiceEmploymentBoundary(text: string): boolean {
  return (
    hasImmediateServiceTiming(text) &&
    hasEmploymentAction(text) &&
    asksOwnerDecision(text) &&
    !hasExplicitLaborEconomics(text) &&
    !hasLaborRule(text) &&
    !(hasContractLevel(text) && hasWeeklyHours(text))
  );
}

function hasOperationalServiceBlocker(text: string): boolean {
  const serviceSituation =
    /\b(tavolo|cliente|clienti|prenotazion\w*|sala piena|servizio|turno|stasera|adesso|ora|subito|questa sera|21|20|19|cucina|bar|banco|menu|degustazione|food cost|piatto|ricetta|riordino|fornitore|haccp|check in|check-in|tavoli)\b/i.test(
      text,
    );
  const laborSpecific = hasLaborEconomics(text) || hasEmploymentAction(text) || hasLaborRule(text);

  return serviceSituation && !laborSpecific;
}

function previousWasLaborLane(text: string): boolean {
  if (!text) return false;
  return (
    hasLaborEconomics(text) ||
    (hasEmploymentAction(text) && hasRoleOrLevel(text)) ||
    (hasLaborRule(text) && hasRoleOrLevel(text))
  );
}

function currentContinuesLaborLane(text: string): boolean {
  if (!text) return false;
  if (/^(qa|qb|6s|[1-7]|20|30|40)\s*(?:ore|h)?$/.test(text)) return true;
  return /\b(e se|invece|allora|ok|va bene|perfetto|procedi|prepara|preparami|fammi|quanto|costo|costa|netto|lordo|ore|livello|fascia)\b/i.test(
    text,
  );
}

export function evaluateNoraLaborIntentGuard(args: {
  userMessage: string;
  previousUserMessage?: string | null;
}): NoraLaborIntentGuardResult {
  const current = normalize(args.userMessage || "");
  const previous = normalize(args.previousUserMessage || "");
  const currentHasLaborEconomics = hasLaborEconomics(current);
  const currentHasEmploymentAction = hasEmploymentAction(current);
  const currentHasLaborRule = hasLaborRule(current);
  const currentHasOperationalServiceBlocker = hasOperationalServiceBlocker(current);
  const currentHasMixedServiceEmploymentBoundary =
    hasMixedServiceEmploymentBoundary(current);
  const wasLaborLane = previousWasLaborLane(previous);
  const continuesLaborLane = currentContinuesLaborLane(current);

  if (!current) {
    return {
      shouldUseLaborLane: false,
      reason: "empty_message",
      currentHasLaborEconomics,
      currentHasEmploymentAction,
      currentHasLaborRule,
      currentHasOperationalServiceBlocker,
      currentHasMixedServiceEmploymentBoundary,
      previousWasLaborLane: wasLaborLane,
      currentContinuesLaborLane: continuesLaborLane,
    };
  }

  if (currentHasMixedServiceEmploymentBoundary) {
    return {
      shouldUseLaborLane: false,
      reason: "mixed_service_employment_boundary",
      currentHasLaborEconomics,
      currentHasEmploymentAction,
      currentHasLaborRule,
      currentHasOperationalServiceBlocker,
      currentHasMixedServiceEmploymentBoundary,
      previousWasLaborLane: wasLaborLane,
      currentContinuesLaborLane: continuesLaborLane,
    };
  }

  if (currentHasOperationalServiceBlocker) {
    return {
      shouldUseLaborLane: false,
      reason: "operational_service_context_wins",
      currentHasLaborEconomics,
      currentHasEmploymentAction,
      currentHasLaborRule,
      currentHasOperationalServiceBlocker,
      currentHasMixedServiceEmploymentBoundary,
      previousWasLaborLane: wasLaborLane,
      currentContinuesLaborLane: continuesLaborLane,
    };
  }

  const directLabor =
    currentHasLaborEconomics ||
    (currentHasEmploymentAction && hasRoleOrLevel(current)) ||
    (currentHasLaborRule && hasRoleOrLevel(current)) ||
    (hasContractLevel(current) && hasWeeklyHours(current));
  const continuationLabor = wasLaborLane && continuesLaborLane;

  return {
    shouldUseLaborLane: directLabor || continuationLabor,
    reason: directLabor
      ? "current_labor_request"
      : continuationLabor
        ? "labor_followup"
        : "no_labor_request",
    currentHasLaborEconomics,
    currentHasEmploymentAction,
    currentHasLaborRule,
    currentHasOperationalServiceBlocker,
    currentHasMixedServiceEmploymentBoundary,
    previousWasLaborLane: wasLaborLane,
    currentContinuesLaborLane: continuesLaborLane,
  };
}
