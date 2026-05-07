import { evaluateNoraLaborIntentGuard } from "./assistant_nora_labor_intent_guard";

type SupabaseLike = {
  from: (table: string) => any;
};

export type NoraLaborInterviewBandRow = {
  contract_family?: string | null;
  level_code: string;
  hours_per_week: number;
  gross_monthly_table: number | null;
  net_low_monthly: number | null;
  net_mid_monthly: number | null;
  net_high_monthly: number | null;
  employer_cost_low_monthly: number | null;
  employer_cost_mid_monthly: number | null;
  employer_cost_high_monthly: number | null;
  net_expected_variance_pct?: number | null;
  employer_cost_expected_variance_pct?: number | null;
  confidence: string;
  review_status?: string | null;
  source_key?: string | null;
  notes_missing?: string | null;
  candidate_phrase: string | null;
  not_to_promise_line: string | null;
  use_context?: string | null;
};

export type NoraLaborInterviewBandsContext = {
  shouldUse: boolean;
  version: "N.labor.negotiation.3";
  lane: "off" | "labor_interview_negotiation";
  reason: string;
  level: string | null;
  weeklyHours: number | null;
  sourceState: "off" | "missing_admin" | "missing_level" | "no_band" | "ready";
  exportable: boolean;
  rows: NoraLaborInterviewBandRow[];
  promptBlock: string;
  summary: string;
  directAnswer: string | null;
};

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function detectIntent(message: string, previousMessage = ""): boolean {
  const guard = evaluateNoraLaborIntentGuard({
    userMessage: message,
    previousUserMessage: previousMessage,
  });
  if (!guard.shouldUseLaborLane) return false;

  const text = message.toLowerCase();
  const previous = previousMessage.toLowerCase();
  const hasLaborSignal =
    /\b(colloquio|candidato|retribuzion\w*|stipendio|netto|lordo|paga|costo azienda|quanto mi costa|quanto gli do|quanto le do|costo lavoro|fascia economica|fascia retributiva|offerta economica|proposta economica|livello|ccnl|contratto|cedolino|busta paga)\b/i.test(
      text,
    );
  const previousWasInterview =
    /\b(colloquio|assunzion\w*|retribuzion\w*|candidato|hiring)\b/i.test(
      previous,
    ) ||
    /^(qa|qb|[1-7]|6s)$/i.test(previous.trim()) ||
    /\b([1-7])\s*(?:°|º|o|a)?\s*livello\b|\blivello\s*([1-7])\b|\bqa\b|\bqb\b|\b6s\b/i.test(
      previous,
    );
  const currentContinuesInterview =
    /\b(ok|aiutami|costo|costa|netto|ore|livello|fascia|quanto|retribuzion\w*|assunzion\w*)\b/i.test(
      message,
    ) || /^(qa|qb|6s|[1-7]|20|30|40)$/i.test(message.trim());

  return hasLaborSignal || (previousWasInterview && currentContinuesInterview);
}

function shouldCarryPreviousLaborDetail(message: string): boolean {
  const text = message.toLowerCase().trim();
  if (/^(qa|qb|6s|[1-7]|20|30|40)\s*(?:ore|h)?$/.test(text)) return true;
  if (/^(ok|va bene|perfetto)?\s*(?:e\s*)?(?:a\s*)?(20|30|40)\s*(?:ore|h)?\??$/.test(text)) {
    return true;
  }
  if (/^(ok|va bene|perfetto)?\s*(?:livello\s*)?(qa|qb|6s|[1-7])\??$/.test(text)) {
    return true;
  }
  return /\b(e se|invece|allora)\b/i.test(message);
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

function extractWeeklyHours(message: string): number | null {
  if (/\bfull\s*time\b/i.test(message)) return 40;
  if (/\b4\s+0\s*(?:ore|h)?\b/i.test(message)) return 40;

  const match =
    message.match(/\b(20|30|40)\s*(?:ore|h)\b/i) ||
    message.match(/^\s*(20|30|40)\s*$/);
  if (!match?.[1]) return null;

  return Number(match[1]);
}

function formatMoney(value: number | null): string {
  if (typeof value !== "number" || Number.isNaN(value)) return "n/d";
  return `${new Intl.NumberFormat("it-IT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} euro`;
}

function cleanHumanNote(value: string | null | undefined): string {
  return String(value || "")
    .replace(/\bMANCANTE:\s*/gi, "")
    .replace(/\bDA_CONFERMARE_CONSULENTE\b/gi, "da confermare")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanBoundaryLine(value: string | null | undefined): string {
  const text = cleanHumanNote(value);
  if (!text) return "";
  if (/non promettere il netto scritto in cedolino/i.test(text)) {
    return "Trattala come fascia indicativa, non come netto garantito in busta.";
  }
  return text
    .replace(/^non promettere\b/i, "Non fissare")
    .replace(/prometti una fascia indicativa\.?$/i, "usa una fascia indicativa.");
}

function cleanCandidatePhrase(value: string | null | undefined): string {
  const text = cleanHumanNote(value);
  if (!text) {
    return "puoi stare su questa fascia, spiegando che il numero preciso dipende dai dati personali e dal contratto finale.";
  }
  if (/indicativamente siamo in questa fascia/i.test(text)) {
    return "puoi stare su questa fascia, spiegando che il numero preciso dipende dai dati personali e dal contratto finale.";
  }
  return text.replace(/^indicativamente/i, "indicativamente");
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function buildRowAnswerLine(row: NoraLaborInterviewBandRow): string {
  return [
    `- ${row.hours_per_week.toFixed(0)} ore: lordo tabellare ${formatMoney(row.gross_monthly_table)}`,
    `netto circa ${formatMoney(row.net_low_monthly)} / ${formatMoney(row.net_mid_monthly)} / ${formatMoney(row.net_high_monthly)}`,
    `costo azienda circa ${formatMoney(row.employer_cost_low_monthly)} / ${formatMoney(row.employer_cost_mid_monthly)} / ${formatMoney(row.employer_cost_high_monthly)}`,
  ].join("; ");
}

function buildDirectAnswer(context: NoraLaborInterviewBandsContext): string | null {
  if (!context.shouldUse) return null;

  if (!context.level) {
    return [
      "Sì, ti aiuto io. Per darti una fascia utile mi manca solo il livello: QA, QB, oppure 1, 2, 3, 4, 5, 6S, 6 o 7.",
      "",
      "Appena me lo dici ti preparo lordo tabellare, netto indicativo e costo azienda indicativo, senza venderlo come busta paga definitiva.",
    ].join("\n");
  }

  if (!context.rows.length) {
    if (!context.weeklyHours) {
      return "Perfetto, livello preso. Mi manca solo l'orario: 20, 30 o 40 ore settimanali?";
    }

    return "Per quel livello e quell'orario non ho una fascia pronta. Dimmi se vuoi guardare 20, 30 o 40 ore, oppure cambiamo livello e te la preparo subito.";
  }

  const first = context.rows[0];
  const phraseRow =
    context.weeklyHours && context.rows.length > 1
      ? context.rows.find((row) => row.hours_per_week === context.weeklyHours) || first
      : first;
  const heading = context.weeklyHours
    ? `Per un ${context.level} livello a ${context.weeklyHours} ore, terrei questo riferimento da colloquio:`
    : `Per il ${context.level} livello ho queste fasce da colloquio:`;
  const cleanNotes = cleanHumanNote(phraseRow.notes_missing || first.notes_missing);
  const notes = cleanNotes
    ? `Da tenere presente: ${cleanNotes}`
    : "Da tenere presente: detrazioni personali, addizionali, INAIL, eventuali agevolazioni e impostazione finale del consulente possono spostare il numero.";
  const varianceParts = [
    typeof first.net_expected_variance_pct === "number"
      ? `netto circa +/- ${first.net_expected_variance_pct.toFixed(1)}%`
      : "",
    typeof first.employer_cost_expected_variance_pct === "number"
      ? `costo azienda circa +/- ${first.employer_cost_expected_variance_pct.toFixed(1)}%`
      : "",
  ].filter(Boolean);

  return [
    heading,
    "",
    ...context.rows.map(buildRowAnswerLine),
    "",
    phraseRow.candidate_phrase
      ? `Al candidato puoi dire che ${cleanCandidatePhrase(phraseRow.candidate_phrase)}`
      : "Al candidato puoi dire che puoi stare su questa fascia, poi il numero preciso lo chiudi sui dati personali e contrattuali.",
    cleanBoundaryLine(phraseRow.not_to_promise_line)
      ? `Attenzione: ${cleanBoundaryLine(phraseRow.not_to_promise_line)}`
      : "Attenzione: non fissare il netto esatto scritto in busta.",
    varianceParts.length ? `Scostamento atteso: ${varianceParts.join(", ")}.` : "",
    notes,
    "",
    "Questa è una fascia da colloquio, non una busta paga definitiva. Il consulente serve per chiudere contratto e cedolino, ma intanto puoi parlare col candidato con un numero sensato in mano.",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildPromptBlock(context: NoraLaborInterviewBandsContext): string {
  if (!context.shouldUse) {
    return "NORA_LABOR_INTERVIEW_BANDS:\n- version: N.labor.negotiation.3\n- mode: off";
  }

  const rows = context.rows.slice(0, 3);
  const rowLines = rows.length
    ? rows.flatMap((row) => [
        `- livello ${row.level_code}, ${row.hours_per_week} ore: lordo tabellare ${formatMoney(row.gross_monthly_table)}, netto indicativo basso/centro/alto ${formatMoney(row.net_low_monthly)} / ${formatMoney(row.net_mid_monthly)} / ${formatMoney(row.net_high_monthly)}, costo azienda basso/centro/alto ${formatMoney(row.employer_cost_low_monthly)} / ${formatMoney(row.employer_cost_mid_monthly)} / ${formatMoney(row.employer_cost_high_monthly)}, scostamento netto ${row.net_expected_variance_pct ?? "n/d"}%, scostamento costo ${row.employer_cost_expected_variance_pct ?? "n/d"}%`,
        row.notes_missing ? `  da_verificare: ${cleanHumanNote(row.notes_missing)}` : "",
        row.candidate_phrase
          ? `  frase_per_candidato: ${cleanCandidatePhrase(row.candidate_phrase)}`
          : "",
        row.not_to_promise_line
          ? `  attenzione: ${cleanBoundaryLine(row.not_to_promise_line)}`
          : "",
      ]).filter(Boolean)
    : ["- nessuna fascia pronta per questo livello e questo orario"];

  return [
    "NORA_LABOR_INTERVIEW_BANDS",
    "- version: N.labor.negotiation.3",
    "- Scopo: quando il titolare e in colloquio o trattativa, Nora usa fasce da colloquio per parlare con sicurezza senza promettere un cedolino.",
    "- Separazione: queste fasce servono solo per colloquio; non sono busta paga finale e non sostituiscono i parametri paghe definitivi.",
    `- source_state: ${context.sourceState}`,
    `- exportable: ${context.exportable ? "true" : "false"}`,
    `- level: ${context.level || "mancante"}`,
    `- weekly_hours: ${context.weeklyHours ? `${context.weeklyHours} ore` : "mancante"}`,
    "FASCE_TROVATE:",
    ...rowLines,
    "REGOLE_RISPOSTA:",
    "- apri con una fascia concreta e utile, non con 'serve il consulente'",
    "- separa sempre lordo tabellare, netto indicativo basso/centro/alto e costo azienda basso/centro/alto",
    "- includi scostamento atteso, frase da dire al candidato, attenzione da non promettere e dati da verificare",
    "- dichiara che possono esserci scostamenti per addizionali, detrazioni, INAIL, agevolazioni, contratto finale e situazione personale",
    "- il consulente resta conferma finale per cedolino/contratto, non blocco iniziale per parlare col candidato",
    "- non proporre export Excel/Word se la riga non e ancora pronta per la scheda scaricabile",
    "- se manca il livello chiedi solo il livello; se manca l'orario mostra le fasce disponibili per 20/30/40 ore",
    `SINTESI_LABOR_INTERVIEW_BANDS: ${context.summary}`,
  ].join("\n");
}

function emptyContext(
  args: Pick<NoraLaborInterviewBandsContext, "shouldUse" | "reason" | "level" | "weeklyHours" | "sourceState" | "rows">,
): NoraLaborInterviewBandsContext {
  const exportable = args.rows.some(
    (row) =>
      row.review_status === "reviewed" &&
      ["practice_band", "governed_estimate", "consultant_validated"].includes(
        row.confidence,
      ),
  );
  const base: NoraLaborInterviewBandsContext = {
    version: "N.labor.negotiation.3",
    lane: args.shouldUse ? "labor_interview_negotiation" : "off",
    exportable,
    directAnswer: null,
    summary: args.shouldUse
      ? `labor_interview_bands:${args.sourceState}`
      : "labor_interview_bands:off",
    promptBlock: "",
    ...args,
  };

  return {
    ...base,
    directAnswer: buildDirectAnswer(base),
    promptBlock: buildPromptBlock(base),
  };
}

export async function fetchNoraLaborInterviewBandsContext(args: {
  admin: SupabaseLike | null;
  userMessage: string;
  previousUserMessage?: string | null;
}): Promise<NoraLaborInterviewBandsContext> {
  const message = normalizeText(args.userMessage);
  const previousMessage = normalizeText(args.previousUserMessage || "");
  const shouldUse = detectIntent(message, previousMessage);
  const currentLevel = extractLevel(message);
  const currentWeeklyHours = extractWeeklyHours(message);
  const canCarryPreviousDetail = shouldCarryPreviousLaborDetail(message);
  const level = shouldUse
    ? currentLevel || (currentWeeklyHours || canCarryPreviousDetail ? extractLevel(previousMessage) : null)
    : null;
  const weeklyHours = shouldUse
    ? currentWeeklyHours || (currentLevel || canCarryPreviousDetail ? extractWeeklyHours(previousMessage) : null)
    : null;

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
      .from("labor_interview_bands")
      .select(
        "contract_family,level_code,hours_per_week,gross_monthly_table,net_low_monthly,net_mid_monthly,net_high_monthly,employer_cost_low_monthly,employer_cost_mid_monthly,employer_cost_high_monthly,net_expected_variance_pct,employer_cost_expected_variance_pct,confidence,review_status,source_key,notes_missing,candidate_phrase,not_to_promise_line,use_context",
      )
      .eq("contract_family", "pubblici_esercizi_confcommercio")
      .eq("level_code", level)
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
      .order("hours_per_week", { ascending: true });

    if (weeklyHours) query = query.eq("hours_per_week", weeklyHours);
    else query = query.in("hours_per_week", [20, 30, 40]);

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
      net_expected_variance_pct:
        row.net_expected_variance_pct === null || row.net_expected_variance_pct === undefined
          ? null
          : Number(row.net_expected_variance_pct),
      employer_cost_expected_variance_pct:
        row.employer_cost_expected_variance_pct === null ||
        row.employer_cost_expected_variance_pct === undefined
          ? null
          : Number(row.employer_cost_expected_variance_pct),
    }));

    return emptyContext({
      shouldUse,
      reason: rows.length ? "interview_band_rows_found" : "no_rows_found",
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
