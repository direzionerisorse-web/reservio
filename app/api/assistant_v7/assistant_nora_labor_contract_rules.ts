type SupabaseLike = {
  from: (table: string) => any;
};

export type NoraLaborContractRuleRow = {
  rule_key: string;
  contract_family: string;
  rule_type: string;
  level_code: string | null;
  employment_shape: string | null;
  valid_from: string;
  valid_to: string | null;
  rule_label: string;
  rule_value_text: string | null;
  duration_days_min: number | null;
  duration_days_max: number | null;
  duration_months: number | null;
  accrual_value: number | null;
  accrual_unit: string | null;
  paid: boolean | null;
  source_key: string;
  article_reference: string | null;
  page_reference: string | null;
  notes: string | null;
  owner_phrase: string | null;
  not_to_decide_line: string | null;
  confidence: string;
  review_status: string | null;
};

type LaborRuleType =
  | "trial_period"
  | "paid_leave"
  | "rol_permits"
  | "holiday"
  | "tfr"
  | "thirteenth_month"
  | "fourteenth_month"
  | "sick_leave"
  | "notice_period"
  | "disciplinary"
  | "overtime"
  | "night_work"
  | "sunday_holiday_work";

export type NoraLaborContractRulesContext = {
  shouldUse: boolean;
  version: "N.labor.rules.1";
  reason: string;
  ruleTypes: LaborRuleType[];
  level: string | null;
  sourceState: "off" | "missing_admin" | "missing_rule" | "no_reviewed_rule" | "ready";
  rows: NoraLaborContractRuleRow[];
  trialDurationCandidate: NoraLaborContractRuleRow | null;
  summary: string;
  directAnswer: string | null;
};

const RULE_LABELS: Record<LaborRuleType, string> = {
  trial_period: "periodo di prova",
  paid_leave: "ferie",
  rol_permits: "permessi/ROL",
  holiday: "festività",
  tfr: "TFR",
  thirteenth_month: "tredicesima",
  fourteenth_month: "quattordicesima",
  sick_leave: "malattia",
  notice_period: "preavviso",
  disciplinary: "sanzioni disciplinari",
  overtime: "straordinari",
  night_work: "lavoro notturno",
  sunday_holiday_work: "domeniche e festivi",
};

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function detectRuleTypes(message: string): LaborRuleType[] {
  const text = message.toLowerCase();
  const detected: LaborRuleType[] = [];
  const add = (type: LaborRuleType, pattern: RegExp) => {
    if (pattern.test(text)) detected.push(type);
  };

  add("trial_period", /\b(periodo\s+di\s+prova|prova|giorni\s+di\s+prova)\b/i);
  add("paid_leave", /\b(ferie|feriale|giorni\s+di\s+ferie)\b/i);
  add("rol_permits", /\b(rol|permessi|permesso|riduzione\s+orario)\b/i);
  add("tfr", /\b(tfr|trattamento\s+di\s+fine\s+rapporto|liquidazione)\b/i);
  add("thirteenth_month", /\b(13a|13ª|13esima|tredicesima)\b/i);
  add("fourteenth_month", /\b(14a|14ª|14esima|quattordicesima)\b/i);
  add("sick_leave", /\b(malattia|mutua|assenza\s+per\s+malattia)\b/i);
  add("notice_period", /\b(preavviso|dimissioni|licenziamento)\b/i);
  add("disciplinary", /\b(sanzion\w*|disciplinar\w*|richiamo|ammonizione|multa|sospensione)\b/i);
  add("overtime", /\b(straordinari|straordinario|ore\s+extra)\b/i);
  add("night_work", /\b(notturno|notte|lavoro\s+notturno)\b/i);
  add("sunday_holiday_work", /\b(domenic\w*|festiv\w*|giorni\s+festivi)\b/i);

  return Array.from(new Set(detected));
}

function detectIntent(message: string): boolean {
  const text = message.toLowerCase();
  return (
    detectRuleTypes(message).length > 0 ||
    /\b(ccnl|contratto|assunzion\w*|colloquio|candidato|dipendente|cameriere|cuoco|chef\s+de\s+rang|livello)\b/i.test(
      text,
    ) &&
      /\b(prova|ferie|permessi|rol|tfr|13a|13ª|tredicesima|14a|14ª|quattordicesima|malattia|preavviso|sanzion\w*|disciplinar\w*)\b/i.test(
        text,
      )
  );
}

function extractLevel(message: string): string | null {
  const normalized = message.toLowerCase();
  const digitLevel =
    normalized.match(/\b([1-7])\s*(?:°|º|o|a)?\s*livello\b/) ||
    normalized.match(/\blivello\s*([1-7])\b/) ||
    normalized.match(/\bliv\.?\s*([1-7])\b/);
  if (digitLevel?.[1]) return digitLevel[1];

  const wordLevels: Array<[RegExp, string]> = [
    [/\bprimo\s+livello\b|\bun\s+primo\b/, "1"],
    [/\bsecondo\s+livello\b|\bun\s+secondo\b/, "2"],
    [/\bterzo\s+livello\b|\bun\s+terzo\b/, "3"],
    [/\bquarto\s+livello\b|\bun\s+quarto\b/, "4"],
    [/\bquinto\s+livello\b|\bun\s+quinto\b/, "5"],
    [/\bsesto\s+super\b|\bsesto\s+s\b|\b6\s*super\b/, "6s"],
    [/\bsesto\s+livello\b|\bun\s+sesto\b/, "6"],
    [/\bsettimo\s+livello\b|\bun\s+settimo\b/, "7"],
  ];
  for (const [pattern, value] of wordLevels) {
    if (pattern.test(normalized)) return value;
  }

  if (/\b6\s*(?:super|s)\b/.test(normalized) || /\bliv(?:ello)?\s*6s\b/.test(normalized)) {
    return "6s";
  }
  if (/\bqa\b|\bquadro\s*a\b/.test(normalized)) return "qa";
  if (/\bqb\b|\bquadro\s*b\b/.test(normalized)) return "qb";
  return null;
}

function formatRuleTypeList(ruleTypes: LaborRuleType[]): string {
  return ruleTypes.map((type) => RULE_LABELS[type]).join(", ");
}

function formatLevel(level: string | null): string {
  if (!level) return "livello da confermare";
  if (level === "qa") return "quadro A";
  if (level === "qb") return "quadro B";
  if (level === "6s") return "6° super";
  return `${level}° livello`;
}

function buildRowLine(row: NoraLaborContractRuleRow): string {
  const details = [
    row.rule_value_text || row.owner_phrase || row.rule_label,
    row.duration_days_min !== null && row.duration_days_max !== null
      ? row.duration_days_min === row.duration_days_max
        ? `${row.duration_days_min} giorni`
        : `${row.duration_days_min}-${row.duration_days_max} giorni`
      : "",
    row.duration_months !== null ? `${row.duration_months} mesi` : "",
    row.accrual_value !== null && row.accrual_unit
      ? `${row.accrual_value} ${row.accrual_unit}`
      : "",
  ].filter(Boolean);
  const source = [row.article_reference, row.page_reference].filter(Boolean).join(", ");
  return [
    `- ${RULE_LABELS[row.rule_type as LaborRuleType] || row.rule_label}: ${details.join("; ") || "regola presente"}`,
    source ? `Fonte: ${source}` : "",
    row.not_to_decide_line ? `Attenzione: ${row.not_to_decide_line}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function formatDurationDays(row: NoraLaborContractRuleRow): string | null {
  if (row.duration_days_min === null || row.duration_days_max === null) return null;
  return row.duration_days_min === row.duration_days_max
    ? `${row.duration_days_min} giorni`
    : `${row.duration_days_min}-${row.duration_days_max} giorni`;
}

function buildTrialDurationCandidateLine(row: NoraLaborContractRuleRow, level: string): string {
  const duration = formatDurationDays(row);
  return [
    `Per il ${formatLevel(level)}, il riferimento pratico che ho ora è ${duration || "da verificare"}.`,
    "Lo userei per orientare colloquio e bozza, poi lo farei confermare prima di scriverlo nella lettera di assunzione.",
  ]
    .join("\n");
}

function buildDirectAnswer(context: NoraLaborContractRulesContext): string | null {
  if (!context.shouldUse) return null;

  if (!context.ruleTypes.length) {
    return "Sì, ti aiuto. Dimmi solo il punto preciso: periodo di prova, ferie, TFR, 13ª/14ª, malattia, preavviso o sanzioni disciplinari?";
  }

  if (
    context.ruleTypes.length === 1 &&
    context.ruleTypes[0] === "trial_period" &&
    context.trialDurationCandidate &&
    context.level
  ) {
    const duration = formatDurationDays(context.trialDurationCandidate) || "da verificare";
    return [
      `Per il ${formatLevel(context.level)}: **${duration} di prova**.`,
      "",
      "Puoi usarlo per orientarti in colloquio e nella bozza di assunzione. Prima di metterlo nella lettera, però, lo farei confermare dal consulente o dalla tabella CCNL primaria.",
    ].join("\n");
  }

  if (context.rows.length) {
    const candidateBlock =
      context.trialDurationCandidate && context.level
        ? [
            buildTrialDurationCandidateLine(context.trialDurationCandidate, context.level),
            "",
          ]
        : [];
    return [
      `Per ${formatRuleTypeList(context.ruleTypes)}${context.level ? ` sul ${formatLevel(context.level)}` : ""}, tieni questo riferimento:`,
      "",
      ...candidateBlock,
      ...context.rows.map(buildRowLine),
      "",
      "Per decidere cosa scrivere in contratto, lettera di assunzione o contestazione disciplinare, fai comunque l'ultimo passaggio con il consulente del lavoro.",
    ].join("\n");
  }

  if (context.trialDurationCandidate && context.level) {
    return [
      `Per periodo di prova sul ${formatLevel(context.level)}, ho una durata indicativa ma non ancora verificata come dato finale:`,
      "",
      buildTrialDurationCandidateLine(context.trialDurationCandidate, context.level),
      "",
      "Quindi puoi usarla per orientarti nel colloquio o nella bozza, ma prima di firmare va confermata dal consulente o dalla tabella CCNL primaria.",
    ].join("\n");
  }

  const levelLine = context.level
    ? `Ho preso il ${formatLevel(context.level)}.`
    : "Mi manca anche il livello, se la regola cambia per inquadramento.";
  return [
    `Su ${formatRuleTypeList(context.ruleTypes)} non ho ancora un riferimento CCNL verificato dentro WePAX.`,
    levelLine,
    "Non ti invento giorni o regole: serve verificare quella voce dal CCNL o dal consulente.",
    "Intanto posso prepararti la scheda con: livello, ruolo, contratto applicato, fonte da verificare e domanda precisa da fare al consulente.",
  ].join("\n");
}

function emptyContext(
  args: Pick<
    NoraLaborContractRulesContext,
    "shouldUse" | "reason" | "ruleTypes" | "level" | "sourceState" | "rows"
  > & {
    trialDurationCandidate?: NoraLaborContractRuleRow | null;
  },
): NoraLaborContractRulesContext {
  const base: NoraLaborContractRulesContext = {
    version: "N.labor.rules.1",
    directAnswer: null,
    summary: args.shouldUse
      ? `labor_contract_rules:${args.sourceState}:${args.ruleTypes.join(",") || "missing_rule"}${
          args.trialDurationCandidate ? ":trial_duration_candidate" : ""
        }`
      : "labor_contract_rules:off",
    trialDurationCandidate: args.trialDurationCandidate || null,
    ...args,
  };
  return {
    ...base,
    directAnswer: buildDirectAnswer(base),
  };
}

export async function fetchNoraLaborContractRulesContext(args: {
  admin: SupabaseLike | null;
  userMessage: string;
  previousUserMessage?: string | null;
}): Promise<NoraLaborContractRulesContext> {
  const message = normalizeText(args.userMessage);
  const previousMessage = normalizeText(args.previousUserMessage || "");
  const shouldUse = detectIntent(message);
  const ruleTypes = shouldUse ? detectRuleTypes(message) : [];
  const level = shouldUse ? extractLevel(message) || extractLevel(previousMessage) : null;

  if (!shouldUse) {
    return emptyContext({
      shouldUse,
      reason: "no_labor_contract_rule_intent",
      ruleTypes,
      level,
      sourceState: "off",
      rows: [],
    });
  }

  if (!args.admin) {
    return emptyContext({
      shouldUse,
      reason: "missing_supabase_admin",
      ruleTypes,
      level,
      sourceState: "missing_admin",
      rows: [],
    });
  }

  if (!ruleTypes.length) {
    return emptyContext({
      shouldUse,
      reason: "missing_rule_type",
      ruleTypes,
      level,
      sourceState: "missing_rule",
      rows: [],
    });
  }

  try {
    const selectColumns =
      "rule_key,contract_family,rule_type,level_code,employment_shape,valid_from,valid_to,rule_label,rule_value_text,duration_days_min,duration_days_max,duration_months,accrual_value,accrual_unit,paid,source_key,article_reference,page_reference,notes,owner_phrase,not_to_decide_line,confidence,review_status";

    let trialDurationCandidate: NoraLaborContractRuleRow | null = null;
    if (ruleTypes.includes("trial_period") && level) {
      const { data: candidateData, error: candidateError } = await args.admin
        .from("labor_contract_rules")
        .select(selectColumns)
        .eq("contract_family", "pubblici_esercizi_confcommercio")
        .eq("rule_type", "trial_period")
        .eq("level_code", level)
        .eq("source_key", "SRC-FILCAMS-SINTESI-2025")
        .eq("review_status", "draft")
        .eq("confidence", "candidate")
        .eq("use_context", "labor_rule")
        .lte("valid_from", new Date().toISOString().slice(0, 10))
        .or(`valid_to.is.null,valid_to.gte.${new Date().toISOString().slice(0, 10)}`)
        .limit(1);

      if (candidateError) {
        console.warn("fetchNoraLaborContractRulesContext trial duration candidate error:", candidateError);
      } else if (candidateData?.[0]) {
        trialDurationCandidate = normalizeRuleRow(candidateData[0] as NoraLaborContractRuleRow);
      }
    }

    let query = args.admin
      .from("v_nora_labor_contract_rules")
      .select(selectColumns)
      .eq("contract_family", "pubblici_esercizi_confcommercio")
      .in("rule_type", ruleTypes)
      .order("rule_type", { ascending: true })
      .order("level_code", { ascending: true });

    if (level) {
      query = query.or(`level_code.is.null,level_code.eq.${level}`);
    }

    const { data, error } = await query;

    if (error) {
      console.warn("fetchNoraLaborContractRulesContext error:", error);
      return emptyContext({
        shouldUse,
        reason: "query_error",
        ruleTypes,
        level,
        sourceState: "no_reviewed_rule",
        rows: [],
        trialDurationCandidate,
      });
    }

    const rows = ((data || []) as NoraLaborContractRuleRow[]).map(normalizeRuleRow);

    return emptyContext({
      shouldUse,
      reason: rows.length ? "reviewed_rule_found" : "no_reviewed_rule_found",
      ruleTypes,
      level,
      sourceState: rows.length ? "ready" : "no_reviewed_rule",
      rows,
      trialDurationCandidate,
    });
  } catch (err) {
    console.warn("fetchNoraLaborContractRulesContext exception:", err);
    return emptyContext({
      shouldUse,
      reason: "query_exception",
      ruleTypes,
      level,
      sourceState: "no_reviewed_rule",
      rows: [],
    });
  }
}

function normalizeRuleRow(row: NoraLaborContractRuleRow): NoraLaborContractRuleRow {
  return {
    ...row,
    duration_days_min:
      row.duration_days_min === null ? null : Number(row.duration_days_min),
    duration_days_max:
      row.duration_days_max === null ? null : Number(row.duration_days_max),
    duration_months:
      row.duration_months === null ? null : Number(row.duration_months),
    accrual_value: row.accrual_value === null ? null : Number(row.accrual_value),
  };
}
