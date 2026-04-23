type SupabaseLike = {
  from: (table: string) => any;
};

type BandRow = {
  level_code: string;
  hours_per_week: number;
  gross_monthly_table: number | null;
  net_low_monthly: number | null;
  net_mid_monthly: number | null;
  net_high_monthly: number | null;
  employer_cost_low_monthly: number | null;
  employer_cost_mid_monthly: number | null;
  employer_cost_high_monthly: number | null;
  review_status?: string | null;
  confidence: string;
};

type RuleRow = {
  rule_key: string;
  rule_type: string;
  level_code: string | null;
  rule_label: string;
  rule_value_text: string | null;
  duration_days_min: number | null;
  duration_days_max: number | null;
  accrual_value: number | null;
  accrual_unit: string | null;
  article_reference: string | null;
  page_reference: string | null;
  source_key: string;
  confidence: string;
  review_status: string | null;
};

export type NoraLaborLevelSheetContext = {
  shouldUse: boolean;
  version: "N.labor.level_sheet.1";
  reason: string;
  level: string | null;
  weeklyHours: number | null;
  sourceState: "off" | "missing_admin" | "missing_level" | "missing_hours" | "no_band" | "ready";
  exportable: boolean;
  band: BandRow | null;
  rules: RuleRow[];
  directAnswer: string | null;
  summary: string;
};

const SHEET_RULE_TYPES = [
  "trial_period",
  "holiday",
  "rol_permits",
  "thirteenth_month",
  "fourteenth_month",
  "tfr",
  "sick_leave",
  "notice_period",
  "overtime",
  "night_work",
  "sunday_holiday_work",
];

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function detectIntent(message: string): boolean {
  const text = message.toLowerCase();
  const wantsSheet =
    /\b(scheda|prospetto|riepilogo|preparami|prepara|fammi|dammi|completo|tutto|assunzione|colloquio)\b/i.test(
      text,
    );
  const hasLaborLevel =
    /\b([1-7])\s*(?:°|º|o|a)?\s*livello\b|\blivello\s*([1-7])\b|\bqa\b|\bqb\b|\b6s\b/i.test(
      text,
    ) ||
    /\b(primo|secondo|terzo|quarto|quinto|sesto|settimo)\s+livello\b/i.test(text);
  const hasSheetTopic =
    /\b(retribuzion\w*|netto|lordo|costo|ferie|rol|permessi|prova|tfr|13a|13ª|tredicesima|14a|14ª|quattordicesima|40\s*ore|30\s*ore|20\s*ore)\b/i.test(
      text,
    );
  return wantsSheet && hasLaborLevel && hasSheetTopic;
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
  if (/\bqa\b|\bquadro\s*a\b/.test(normalized)) return "qa";
  if (/\bqb\b|\bquadro\s*b\b/.test(normalized)) return "qb";
  return null;
}

function extractWeeklyHours(message: string): number | null {
  if (/\bfull\s*time\b/i.test(message)) return 40;
  if (/\b4\s+0\s*(?:ore|h)?\b/i.test(message)) return 40;
  const match =
    message.match(/\b(20|30|40)\s*(?:ore|h)\b/i) ||
    message.match(/^\s*(20|30|40)\s*$/);
  return match?.[1] ? Number(match[1]) : null;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatMoney(value: number | null): string {
  if (typeof value !== "number" || Number.isNaN(value)) return "n/d";
  return `${new Intl.NumberFormat("it-IT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} euro`;
}

function formatLevel(level: string | null): string {
  if (!level) return "livello da confermare";
  if (level === "qa") return "quadro A";
  if (level === "qb") return "quadro B";
  if (level === "6s") return "6° super";
  return `${level}° livello`;
}

function normalizeBand(row: BandRow): BandRow {
  return {
    ...row,
    hours_per_week: Number(row.hours_per_week),
    gross_monthly_table:
      row.gross_monthly_table === null ? null : Number(row.gross_monthly_table),
    net_low_monthly:
      row.net_low_monthly === null ? null : Number(row.net_low_monthly),
    net_mid_monthly:
      row.net_mid_monthly === null ? null : Number(row.net_mid_monthly),
    net_high_monthly:
      row.net_high_monthly === null ? null : Number(row.net_high_monthly),
    employer_cost_low_monthly:
      row.employer_cost_low_monthly === null
        ? null
        : Number(row.employer_cost_low_monthly),
    employer_cost_mid_monthly:
      row.employer_cost_mid_monthly === null
        ? null
        : Number(row.employer_cost_mid_monthly),
    employer_cost_high_monthly:
      row.employer_cost_high_monthly === null
        ? null
        : Number(row.employer_cost_high_monthly),
  };
}

function normalizeRule(row: RuleRow): RuleRow {
  return {
    ...row,
    duration_days_min:
      row.duration_days_min === null ? null : Number(row.duration_days_min),
    duration_days_max:
      row.duration_days_max === null ? null : Number(row.duration_days_max),
    accrual_value: row.accrual_value === null ? null : Number(row.accrual_value),
  };
}

function findRule(rules: RuleRow[], predicate: (row: RuleRow) => boolean): RuleRow | null {
  return rules.find(predicate) || null;
}

function durationDays(row: RuleRow | null): string | null {
  if (!row || row.duration_days_min === null || row.duration_days_max === null) return null;
  return row.duration_days_min === row.duration_days_max
    ? `${row.duration_days_min} giorni`
    : `${row.duration_days_min}-${row.duration_days_max} giorni`;
}

function accrual(row: RuleRow | null): string | null {
  if (!row || row.accrual_value === null || !row.accrual_unit) return null;
  if (row.accrual_unit === "ore_anno") return `${row.accrual_value.toFixed(0)} ore annue`;
  if (row.accrual_unit === "percentuale_maggiorazione") {
    return `${row.accrual_value.toFixed(0)}%`;
  }
  return `${row.accrual_value} ${row.accrual_unit}`;
}

function buildDirectAnswer(context: NoraLaborLevelSheetContext): string | null {
  if (!context.shouldUse) return null;
  if (!context.level) {
    return "Certo. Per prepararti la scheda mi manca solo il livello: QA, QB, oppure 1, 2, 3, 4, 5, 6S, 6 o 7.";
  }
  if (!context.weeklyHours) {
    return `Certo. Ho preso il ${formatLevel(context.level)}: per chiudere la scheda mi manca solo l'orario, 20, 30 o 40 ore settimanali?`;
  }
  if (!context.band) {
    return `Per il ${formatLevel(context.level)} a ${context.weeklyHours} ore non ho ancora una fascia retributiva pronta. Posso comunque prepararti la parte contrattuale, ma per lordo/netto/costo serve prima la fascia del livello.`;
  }

  const trialCandidate = findRule(
    context.rules,
    (row) => row.rule_type === "trial_period" && row.level_code === context.level,
  );
  const holidayAnnual = findRule(
    context.rules,
    (row) => row.rule_type === "holiday" && row.rule_key.includes("HOL-ANNUAL-26D"),
  );
  const rolAnnual = findRule(
    context.rules,
    (row) => row.rule_type === "rol_permits" && row.rule_key.includes("ROL-ANNUAL-104H"),
  );
  const sickConservation = findRule(
    context.rules,
    (row) => row.rule_type === "sick_leave" && row.rule_key.includes("SICK-CONSERVATION"),
  );
  const tfrRight = findRule(
    context.rules,
    (row) => row.rule_type === "tfr" && row.rule_key.includes("TFR-RIGHT"),
  );
  const nightMajoration = findRule(
    context.rules,
    (row) => row.rule_type === "night_work" && row.rule_key.includes("NIGHT-MAJ"),
  );
  const sundayMajoration = findRule(
    context.rules,
    (row) => row.rule_type === "sunday_holiday_work" && row.rule_key.includes("SUNDAY"),
  );
  const festiveMajoration = findRule(
    context.rules,
    (row) => row.rule_type === "sunday_holiday_work" && row.rule_key.includes("FESTIVE"),
  );

  const thirteenthAmount = context.band.gross_monthly_table;
  const fourteenthAmount = context.band.gross_monthly_table;
  const trialDays = durationDays(trialCandidate) || "durata non ancora caricata";
  const netRange = `${formatMoney(context.band.net_low_monthly)} / ${formatMoney(context.band.net_mid_monthly)} / ${formatMoney(context.band.net_high_monthly)}`;

  return [
    `Scheda assunzione - ${formatLevel(context.level)}, ${context.weeklyHours} ore`,
    "",
    "Retribuzione mensile",
    `- Lordo tabellare: ${formatMoney(context.band.gross_monthly_table)}`,
    `- **Netto indicativo: ${netRange}**`,
    `- Costo azienda indicativo: ${formatMoney(context.band.employer_cost_low_monthly)} / ${formatMoney(context.band.employer_cost_mid_monthly)} / ${formatMoney(context.band.employer_cost_high_monthly)}`,
    "",
    "Istituti da mettere in scheda:",
    `- **Periodo di prova: ${trialDays}**${trialCandidate ? " indicativi, da confermare prima della lettera di assunzione" : ""}`,
    `- Ferie: ${durationDays(holidayAnnual) || "numero annuo non ancora verificato"}${holidayAnnual ? " annui" : ""}`,
    `- ROL/riduzione orario: ${accrual(rolAnnual) || "ore annue non ancora verificate"}`,
    `- 13ª: importo lordo tabellare orientativo ${formatMoney(thirteenthAmount)}; il netto dipende dal cedolino`,
    `- 14ª: importo lordo tabellare orientativo ${formatMoney(fourteenthAmount)}; il netto dipende dal cedolino`,
    `- TFR: ${tfrRight ? "spetta alla cessazione del rapporto; importo da calcolare con paghe" : "regola TFR non ancora pronta in scheda"}`,
    `- Malattia/comporto: ${durationDays(sickConservation) || "dato non ancora pronto"}${sickConservation ? " per anno civile, con conteggio puntuale degli eventi" : ""}`,
    `- Notturno: ${accrual(nightMajoration) || "maggiorazione non pronta in scheda"}`,
    `- Domenica con riposo in altro giorno: ${accrual(sundayMajoration) || "maggiorazione non pronta in scheda"}`,
    `- Festivo lavorato: ${accrual(festiveMajoration) || "maggiorazione non pronta in scheda"}`,
    "",
    "Da dire chiaro: questa è una scheda operativa per colloquio e bozza assunzione. Lordo, netto e costo sono fasce utili; contratto finale, cedolino, TFR, agevolazioni, INAIL, addizionali e dati personali li chiude il consulente.",
  ].join("\n");
}

function emptyContext(args: Omit<NoraLaborLevelSheetContext, "version" | "directAnswer" | "summary" | "exportable"> & {
  exportable?: boolean;
}): NoraLaborLevelSheetContext {
  const base: NoraLaborLevelSheetContext = {
    version: "N.labor.level_sheet.1",
    directAnswer: null,
    exportable: args.exportable ?? !!args.band,
    summary: args.shouldUse
      ? `labor_level_sheet:${args.sourceState}:${args.level || "missing_level"}:${args.weeklyHours || "missing_hours"}`
      : "labor_level_sheet:off",
    ...args,
  };
  return {
    ...base,
    directAnswer: buildDirectAnswer(base),
  };
}

export async function fetchNoraLaborLevelSheetContext(args: {
  admin: SupabaseLike | null;
  userMessage: string;
  previousUserMessage?: string | null;
}): Promise<NoraLaborLevelSheetContext> {
  const message = normalizeText(args.userMessage);
  const previousMessage = normalizeText(args.previousUserMessage || "");
  const shouldUse = detectIntent(message);
  const level = shouldUse ? extractLevel(message) || extractLevel(previousMessage) : null;
  const weeklyHours = shouldUse
    ? extractWeeklyHours(message) || extractWeeklyHours(previousMessage)
    : null;

  if (!shouldUse) {
    return emptyContext({
      shouldUse,
      reason: "no_labor_level_sheet_intent",
      level,
      weeklyHours,
      sourceState: "off",
      band: null,
      rules: [],
    });
  }
  if (!args.admin) {
    return emptyContext({
      shouldUse,
      reason: "missing_supabase_admin",
      level,
      weeklyHours,
      sourceState: "missing_admin",
      band: null,
      rules: [],
    });
  }
  if (!level) {
    return emptyContext({
      shouldUse,
      reason: "missing_level",
      level,
      weeklyHours,
      sourceState: "missing_level",
      band: null,
      rules: [],
    });
  }
  if (!weeklyHours) {
    return emptyContext({
      shouldUse,
      reason: "missing_hours",
      level,
      weeklyHours,
      sourceState: "missing_hours",
      band: null,
      rules: [],
    });
  }

  const selectRuleColumns =
    "rule_key,rule_type,level_code,rule_label,rule_value_text,duration_days_min,duration_days_max,accrual_value,accrual_unit,article_reference,page_reference,source_key,confidence,review_status";

  try {
    const { data: bandData, error: bandError } = await args.admin
      .from("labor_interview_bands")
      .select(
        "level_code,hours_per_week,gross_monthly_table,net_low_monthly,net_mid_monthly,net_high_monthly,employer_cost_low_monthly,employer_cost_mid_monthly,employer_cost_high_monthly,review_status,confidence",
      )
      .eq("contract_family", "pubblici_esercizi_confcommercio")
      .eq("level_code", level)
      .eq("hours_per_week", weeklyHours)
      .in("review_status", ["draft", "reviewed"])
      .in("confidence", [
        "candidate",
        "practice_band",
        "governed_estimate",
        "consultant_validated",
      ])
      .eq("source_key", "SRC-FIPE-TAB-2024")
      .eq("use_context", "interview")
      .lte("valid_from", todayISO())
      .or(`valid_to.is.null,valid_to.gte.${todayISO()}`)
      .limit(1);

    if (bandError) {
      console.warn("fetchNoraLaborLevelSheetContext band error:", bandError);
    }

    const band = bandData?.[0] ? normalizeBand(bandData[0] as BandRow) : null;

    const { data: reviewedRules, error: reviewedError } = await args.admin
      .from("v_nora_labor_contract_rules")
      .select(selectRuleColumns)
      .eq("contract_family", "pubblici_esercizi_confcommercio")
      .in("rule_type", SHEET_RULE_TYPES)
      .or(`level_code.is.null,level_code.eq.${level}`)
      .order("rule_type", { ascending: true });

    if (reviewedError) {
      console.warn("fetchNoraLaborLevelSheetContext rules error:", reviewedError);
    }

    const { data: trialCandidate, error: trialError } = await args.admin
      .from("labor_contract_rules")
      .select(selectRuleColumns)
      .eq("contract_family", "pubblici_esercizi_confcommercio")
      .eq("rule_type", "trial_period")
      .eq("level_code", level)
      .eq("source_key", "SRC-FILCAMS-SINTESI-2025")
      .eq("review_status", "draft")
      .eq("confidence", "candidate")
      .eq("use_context", "labor_rule")
      .lte("valid_from", todayISO())
      .or(`valid_to.is.null,valid_to.gte.${todayISO()}`)
      .limit(1);

    if (trialError) {
      console.warn("fetchNoraLaborLevelSheetContext trial error:", trialError);
    }

    const rules = [
      ...(((reviewedRules || []) as RuleRow[]).map(normalizeRule)),
      ...(((trialCandidate || []) as RuleRow[]).map(normalizeRule)),
    ];

    return emptyContext({
      shouldUse,
      reason: band ? "labor_level_sheet_ready" : "missing_band",
      level,
      weeklyHours,
      sourceState: band ? "ready" : "no_band",
      band,
      rules,
      exportable:
        !!band &&
        band.review_status === "reviewed" &&
        ["practice_band", "governed_estimate", "consultant_validated"].includes(
          band.confidence,
        ),
    });
  } catch (error) {
    console.warn("fetchNoraLaborLevelSheetContext failed:", error);
    return emptyContext({
      shouldUse,
      reason: "unexpected_error",
      level,
      weeklyHours,
      sourceState: "no_band",
      band: null,
      rules: [],
    });
  }
}
