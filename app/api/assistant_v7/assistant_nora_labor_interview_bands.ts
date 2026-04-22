type SupabaseLike = {
  from: (table: string) => any;
};

export type NoraLaborInterviewBandRow = {
  level_code: string;
  hours_per_week: number;
  gross_monthly_table: number | null;
  net_low_monthly: number | null;
  net_mid_monthly: number | null;
  net_high_monthly: number | null;
  employer_cost_low_monthly: number | null;
  employer_cost_mid_monthly: number | null;
  employer_cost_high_monthly: number | null;
  confidence: string;
  candidate_phrase: string | null;
  not_to_promise_line: string | null;
};

export type NoraLaborInterviewBandsContext = {
  shouldUse: boolean;
  version: "N.labor.negotiation.2";
  reason: string;
  level: string | null;
  weeklyHours: number | null;
  sourceState: "off" | "missing_admin" | "missing_level" | "no_band" | "ready";
  rows: NoraLaborInterviewBandRow[];
  promptBlock: string;
  summary: string;
};

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function detectIntent(message: string): boolean {
  return /\b(assumere|assunzion\w*|colloquio|candidato|stipendio|netto|costo azienda|costo lavoro|livello|ccnl|chef de rang|cameriere|cuoco|commis)\b/i.test(
    message,
  );
}

function extractLevel(message: string): string | null {
  const normalized = message.toLowerCase();

  const digitLevel =
    normalized.match(/\b([1-7])\s*(?:°|º|o|a)?\s*livello\b/) ||
    normalized.match(/\blivello\s*([1-7])\b/) ||
    normalized.match(/\bliv\.?\s*([1-7])\b/);
  if (digitLevel?.[1]) return digitLevel[1];

  if (/\b6\s*(?:super|s)\b/.test(normalized) || /\bliv(?:ello)?\s*6s\b/.test(normalized)) {
    return "6s";
  }

  if (/\bqa\b|\bquadro\s*a\b/.test(normalized)) return "qa";
  if (/\bqb\b|\bquadro\s*b\b/.test(normalized)) return "qb";

  return null;
}

function extractWeeklyHours(message: string): number | null {
  if (/\bfull\s*time\b/i.test(message)) return 40;

  const match = message.match(/\b(20|30|40)\s*(?:ore|h)\b/i);
  if (!match?.[1]) return null;

  return Number(match[1]);
}

function formatMoney(value: number | null): string {
  if (typeof value !== "number" || Number.isNaN(value)) return "n/d";
  return `${value.toFixed(2)} euro`;
}

function buildPromptBlock(context: NoraLaborInterviewBandsContext): string {
  if (!context.shouldUse) {
    return "NORA_LABOR_INTERVIEW_BANDS:\n- version: N.labor.negotiation.2\n- mode: off";
  }

  const rows = context.rows.slice(0, 3);
  const rowLines = rows.length
    ? rows.flatMap((row) => [
        `- livello ${row.level_code}, ${row.hours_per_week} ore: lordo tabellare ${formatMoney(row.gross_monthly_table)}, netto indicativo ${formatMoney(row.net_low_monthly)} - ${formatMoney(row.net_high_monthly)} (centro ${formatMoney(row.net_mid_monthly)}), costo azienda indicativo ${formatMoney(row.employer_cost_low_monthly)} - ${formatMoney(row.employer_cost_high_monthly)} (centro ${formatMoney(row.employer_cost_mid_monthly)}), confidence ${row.confidence}`,
        row.candidate_phrase
          ? `  frase_colloquio: ${row.candidate_phrase}`
          : "",
        row.not_to_promise_line
          ? `  limite: ${row.not_to_promise_line}`
          : "",
      ]).filter(Boolean)
    : ["- nessuna fascia reviewed/practice_band trovata nella vista governata"];

  return [
    "NORA_LABOR_INTERVIEW_BANDS",
    "- version: N.labor.negotiation.2",
    "- Scopo: quando il titolare e in colloquio o trattativa, Nora usa fasce pratiche reviewed/practice_band per parlare con sicurezza senza promettere un cedolino.",
    `- source_state: ${context.sourceState}`,
    `- level: ${context.level || "mancante"}`,
    `- weekly_hours: ${context.weeklyHours ? `${context.weeklyHours} ore` : "mancante"}`,
    "FASCE_TROVATE:",
    ...rowLines,
    "REGOLE_RISPOSTA:",
    "- apri con una fascia concreta, non con 'devo chiedere al consulente'",
    "- separa sempre lordo tabellare, netto indicativo e costo azienda indicativo",
    "- dichiara che possono esserci scostamenti per addizionali, detrazioni, INAIL, agevolazioni, contratto finale e situazione personale",
    "- il consulente resta conferma finale per cedolino/contratto, non blocco quotidiano per parlare col candidato",
    "- se il titolare vuole portarsela via, puoi proporre una scheda assunzione scaricabile in formato Excel/CSV o Word/DOCX quando l'interfaccia espone l'azione",
    "- se manca il livello chiedi solo il livello; se manca l'orario mostra le fasce disponibili per 20/30/40 ore o chiedi l'orario se serve stringere",
    `SINTESI_LABOR_INTERVIEW_BANDS: ${context.summary}`,
  ].join("\n");
}

function emptyContext(
  args: Pick<NoraLaborInterviewBandsContext, "shouldUse" | "reason" | "level" | "weeklyHours" | "sourceState" | "rows">,
): NoraLaborInterviewBandsContext {
  const base: NoraLaborInterviewBandsContext = {
    version: "N.labor.negotiation.2",
    summary: args.shouldUse
      ? `labor_interview_bands:${args.sourceState}`
      : "labor_interview_bands:off",
    promptBlock: "",
    ...args,
  };

  return {
    ...base,
    promptBlock: buildPromptBlock(base),
  };
}

export async function fetchNoraLaborInterviewBandsContext(args: {
  admin: SupabaseLike | null;
  userMessage: string;
}): Promise<NoraLaborInterviewBandsContext> {
  const message = normalizeText(args.userMessage);
  const shouldUse = detectIntent(message);
  const level = shouldUse ? extractLevel(message) : null;
  const weeklyHours = shouldUse ? extractWeeklyHours(message) : null;

  if (!shouldUse) {
    return emptyContext({
      shouldUse,
      reason: "no_labor_interview_intent",
      level,
      weeklyHours,
      sourceState: "off",
      rows: [],
    });
  }

  if (!args.admin) {
    return emptyContext({
      shouldUse,
      reason: "missing_supabase_admin",
      level,
      weeklyHours,
      sourceState: "missing_admin",
      rows: [],
    });
  }

  if (!level) {
    return emptyContext({
      shouldUse,
      reason: "missing_level",
      level,
      weeklyHours,
      sourceState: "missing_level",
      rows: [],
    });
  }

  try {
    let query = args.admin
      .from("v_nora_labor_interview_bands")
      .select(
        "level_code,hours_per_week,gross_monthly_table,net_low_monthly,net_mid_monthly,net_high_monthly,employer_cost_low_monthly,employer_cost_mid_monthly,employer_cost_high_monthly,confidence,candidate_phrase,not_to_promise_line",
      )
      .eq("level_code", level)
      .order("hours_per_week", { ascending: true });

    if (weeklyHours) query = query.eq("hours_per_week", weeklyHours);

    const { data, error } = await query;

    if (error) {
      console.warn("fetchNoraLaborInterviewBandsContext error:", error);
      return emptyContext({
        shouldUse,
        reason: "query_error",
        level,
        weeklyHours,
        sourceState: "no_band",
        rows: [],
      });
    }

    const rows = ((data || []) as NoraLaborInterviewBandRow[]).map((row) => ({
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
    }));

    return emptyContext({
      shouldUse,
      reason: rows.length ? "reviewed_practice_band_rows_found" : "no_rows_found",
      level,
      weeklyHours,
      sourceState: rows.length ? "ready" : "no_band",
      rows,
    });
  } catch (error) {
    console.warn("fetchNoraLaborInterviewBandsContext failed:", error);
    return emptyContext({
      shouldUse,
      reason: "unexpected_error",
      level,
      weeklyHours,
      sourceState: "no_band",
      rows: [],
    });
  }
}
