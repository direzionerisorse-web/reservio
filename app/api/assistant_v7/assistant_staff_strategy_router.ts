import type { AssistantUiContext } from "./assistant_nora_prompt";

export type NoraStaffStrategyIntent = {
  detected: boolean;
  reason: string;
  timeframe: "today" | "tomorrow" | "week" | null;
  serviceMoment: "lunch" | "dinner" | "full_day" | null;
  planningBasis: "booked" | "standard" | null;
  departments: Array<"dining_room" | "kitchen" | "bar" | "hosting">;
  allDepartments: boolean;
  stressSignal: boolean;
  asksStrategy: boolean;
};

function normalizeStaffStrategyText(input: unknown) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeUiText(input: unknown) {
  return normalizeStaffStrategyText(input);
}

function uniqueDepartments(
  departments: Array<"dining_room" | "kitchen" | "bar" | "hosting">,
) {
  return Array.from(new Set(departments));
}

export function detectNoraStaffStrategyIntent(
  userMessage: string,
): NoraStaffStrategyIntent {
  const text = normalizeStaffStrategyText(userMessage);
  const departments: Array<"dining_room" | "kitchen" | "bar" | "hosting"> = [];

  if (/\bsala\b/.test(text)) departments.push("dining_room");
  if (/\bcucina\b|\bpizzeria\b|\bpass\b/.test(text)) departments.push("kitchen");
  if (/\bbar\b/.test(text)) departments.push("bar");
  if (/\baccoglienza\b|\bhost\b|\breception\b/.test(text)) departments.push("hosting");

  const timeframe =
    /\b(settimana|settimanale|prossima settimana|questa settimana)\b/.test(text)
      ? "week"
      : /\bdomani\b/.test(text)
        ? "tomorrow"
        : /\boggi\b/.test(text)
          ? "today"
          : null;
  const serviceMoment =
    /\b(pranzo e cena|cena e pranzo|tutta la giornata|giornata intera)\b/.test(text)
      ? "full_day"
      : /\bpranzo\b/.test(text)
        ? "lunch"
        : /\bcena\b|\bsera\b|\bserale\b/.test(text)
          ? "dinner"
          : null;
  const planningBasis =
    /\bprenotat|coperti|eventi\b/.test(text)
      ? "booked"
      : /\bstandard|copertura minima|base fissa\b/.test(text)
        ? "standard"
        : null;
  const stressSignal =
    /\b(incasinat|casino|merda|scopert|buco|buchi|non ci stiamo|non reggiamo|sotto organico|sotto personale)\b/.test(
      text,
    );
  const asksStrategy =
    /\b(studiamo|strategia|organizzami|organizziamo|organizzare|preparami|prepariamo|costruiamo|impostiamo|fare|coprire|copertura)\b/.test(
      text,
    );
  const hasStaffSurface =
    /\b(turni|turno|orari|orario|staff|squadra|personale|reparti|reparto|copertura)\b/.test(
      text,
    ) || departments.length > 0;
  const allDepartments =
    /\btutti i reparti\b|\btutti reparti\b|\btutta la squadra\b|\bsala cucina bar\b|\bsala cucina bar e accoglienza\b/.test(
      text,
    ) || departments.length >= 3;
  const hiringOnly =
    /\b(assumere|assunzione|contratto|ccnl|livello|netto|costo azienda|colloquio)\b/.test(
      text,
    ) && !/\b(turni|orari|copertura|reparti|squadra)\b/.test(text);

  const detected =
    !!text &&
    !hiringOnly &&
    hasStaffSurface &&
    (asksStrategy ||
      stressSignal ||
      timeframe === "week" ||
      allDepartments ||
      /\b(devo coprire|coprimi|organizzami i turni|fare i turni)\b/.test(text));

  return {
    detected,
    reason: detected ? "owner_staff_strategy_request_detected" : "no_staff_strategy_request",
    timeframe,
    serviceMoment,
    planningBasis,
    departments: uniqueDepartments(departments),
    allDepartments,
    stressSignal,
    asksStrategy,
  };
}

export function staffStrategyUiLooksDistracting(
  uiContext?: AssistantUiContext | null,
) {
  const pageKey = normalizeUiText(uiContext?.pageKey);
  const moduleKey = normalizeUiText(uiContext?.moduleKey);
  const pathname = normalizeUiText(uiContext?.pathname);
  const combined = [pageKey, moduleKey, pathname].filter(Boolean).join(" ");

  return (
    combined.includes("events") ||
    combined.includes("eventi") ||
    combined.includes("docs") ||
    combined.includes("analytics") ||
    combined.includes("director")
  );
}

function departmentsLabel(intent: NoraStaffStrategyIntent) {
  if (intent.allDepartments) return "sala, cucina, bar e accoglienza";
  const labels = intent.departments.map((department) =>
    department === "dining_room"
      ? "sala"
      : department === "kitchen"
        ? "cucina"
        : department === "bar"
          ? "bar"
          : "accoglienza",
  );
  return labels.length ? labels.join(", ") : "i reparti";
}

export function buildNoraStaffStrategyOpeningReply(args: {
  intent: NoraStaffStrategyIntent;
  uiContext?: AssistantUiContext | null;
}) {
  const intent = args.intent;
  const distractingUi = staffStrategyUiLooksDistracting(args.uiContext);
  const firstLine = distractingUi
    ? "Sì. Qui parliamo della squadra, quindi non partirei dalla pagina aperta: partirei da copertura reparti e carico previsto."
    : intent.stressSignal
      ? "Sì. Rimettiamo ordine sulla squadra senza farci tirare dal caos."
      : "Sì. Qui il punto sono turni, copertura reparti e carico previsto.";
  const period =
    intent.timeframe === "week"
      ? "la settimana"
      : intent.timeframe === "tomorrow"
        ? "domani"
        : intent.timeframe === "today"
          ? "oggi"
          : "il periodo da coprire";
  const basis =
    intent.planningBasis === "booked"
      ? "prenotazioni, coperti ed eventi già previsti"
      : intent.planningBasis === "standard"
        ? "una copertura minima standard"
        : "prenotazioni/coperti se ci sono, oppure copertura standard";
  const service =
    intent.serviceMoment === "lunch"
      ? "pranzo"
      : intent.serviceMoment === "dinner"
        ? "cena"
        : intent.serviceMoment === "full_day"
          ? "pranzo e cena"
          : "pranzo e cena";

  return [
    firstLine,
    `Io la imposterei cosi: dividiamo ${period} tra ${service}, guardiamo ${basis}, poi mettiamo una base minima per ${departmentsLabel(intent)}.`,
    "Per partire mi servono due cose: settimana o giorni da coprire, e se vuoi usare i coperti prenotati oppure una copertura standard.",
    "Poi, a fine servizio, ti ricordo di segnare chi era davvero presente: il turno non deve diventare una presenza finta.",
  ].join("\n\n");
}

export function buildNoraConcreteHelpReply() {
  return "Sì. Dimmi cosa ti pesa adesso: prenotazioni, sala, squadra, cucina, clienti, evento o conti. Se vuoi, partiamo dal casino più urgente e lo mettiamo in ordine.";
}
