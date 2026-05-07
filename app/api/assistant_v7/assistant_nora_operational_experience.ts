import type { TenantRestaurantMemoryItem } from "./assistant_tenant_restaurant_convergence";

export type NoraOperationalExperienceMode =
  | "lived_exception"
  | "silent_signal"
  | "service_rhythm"
  | "precedent_check"
  | "combined_experience"
  | "off";

export type NoraOperationalExperienceSignalKind =
  | "recurring_exception"
  | "missing_update"
  | "service_phase"
  | "similar_precedent";

export type NoraOperationalExperienceSignal = {
  kind: NoraOperationalExperienceSignalKind;
  label: string;
  evidenceCount: number;
  evidenceLines: string[];
  guidanceLine: string;
};

export type NoraOperationalExperienceAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  usesRealEvidenceOnly: boolean;
  avoidsInventedPatterns: boolean;
  treatsSilenceAsQuestionNotFact: boolean;
  keepsRhythmOperational: boolean;
  connectsPrecedentWithoutClaimingOutcome: boolean;
};

export type NoraOperationalExperience = {
  shouldUse: boolean;
  version: "N.memory.operational_experience.1";
  mode: NoraOperationalExperienceMode;
  reason: string;
  signals: NoraOperationalExperienceSignal[];
  rhythmLine: string;
  precedentLine: string;
  silenceLine: string;
  answerDiscipline: string;
  forbiddenMoves: string[];
  audit: NoraOperationalExperienceAudit;
  promptBlock: string;
  summary: string;
};

type BuildNoraOperationalExperienceArgs = {
  userMessage: string;
  memoryContextItems?: TenantRestaurantMemoryItem[] | null;
  memoryDayContextItems?: TenantRestaurantMemoryItem[] | null;
  directorContextUsed?: boolean;
  operationalSignalsUsed?: boolean;
};

type ExperienceEvidence = {
  kind: NoraOperationalExperienceSignalKind;
  line: string;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compact(value: unknown, max = 170) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trim()}…`;
}

function compactUnique(values: string[], max = 4) {
  return Array.from(new Set(values.map((value) => compact(value)).filter(Boolean))).slice(
    0,
    max,
  );
}

function memoryLine(item: TenantRestaurantMemoryItem) {
  const kind = compact(item.kind, 48);
  const date =
    typeof item.service_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.service_date)
      ? item.service_date
      : "";
  const title = compact(item.title, 80);
  const summary = compact(item.summary, 120);
  const merged =
    title && summary && normalizeText(title) !== normalizeText(summary)
      ? `${title} - ${summary}`
      : title || summary;

  return compact([kind, date, merged].filter(Boolean).join(": "), 190);
}

function classifyEvidence(item: TenantRestaurantMemoryItem): ExperienceEvidence[] {
  const line = memoryLine(item);
  const text = normalizeText([item.kind, item.title, item.summary].join(" "));
  if (!line || !text) return [];

  const hits: ExperienceEvidence[] = [];

  if (
    /sempre|ricorrent|di solito|ogni martedi|martedi sera|stesso tavolo|preferisce|vuole sempre|gia successo|problemi tre volte|tre volte|ripetut/.test(
      text,
    )
  ) {
    hits.push({ kind: "recurring_exception", line });
  }

  if (
    /nessun aggiornamento|manca aggiornamento|non ha chiuso|chiusura mancante|feedback mancante|nessun feedback|da verificare entro|controllo non arrivato|haccp non aggiornato|reparto non chiuso/.test(
      text,
    )
  ) {
    hits.push({ kind: "missing_update", line });
  }

  if (
    /picco|servizio pieno|sabato|21:|21 30|fascia piena|servizio caldo|pressione sala|cucina sotto pressione|turno pieno|si sta sgonfiando/.test(
      text,
    )
  ) {
    hits.push({ kind: "service_phase", line });
  }

  if (
    /precedente|gia spostato|ha retto|non ha retto|responsabile nuovo|mario|bar|banco|sala|decisione salvata|nora_persistent_operational_decision/.test(
      text,
    )
  ) {
    hits.push({ kind: "similar_precedent", line });
  }

  return hits;
}

function classifyUserSignals(userMessage: string): ExperienceEvidence[] {
  const text = normalizeText(userMessage);
  const hits: ExperienceEvidence[] = [];

  if (
    /sempre|di solito|ogni martedi|stesso tavolo|gia successo|tre volte|continua a succedere|tende a/.test(
      text,
    )
  ) {
    hits.push({
      kind: "recurring_exception",
      line: compact(`messaggio titolare: ${userMessage}`),
    });
  }

  if (
    /nessun feedback|non arriva|non e arrivato|manca aggiornamento|non ha chiuso|silenzio|nessuno ha detto/.test(
      text,
    )
  ) {
    hits.push({
      kind: "missing_update",
      line: compact(`messaggio titolare: ${userMessage}`),
    });
  }

  if (
    /21 30|21:30|sabato|picco|servizio pieno|servizio caldo|si sta sgonfiando|fine servizio|ancora .*picco/.test(
      text,
    )
  ) {
    hits.push({
      kind: "service_phase",
      line: compact(`messaggio titolare: ${userMessage}`),
    });
  }

  if (/gia fatto|gia spostato|precedente|ha retto|non ha retto|come l altra volta/.test(text)) {
    hits.push({
      kind: "similar_precedent",
      line: compact(`messaggio titolare: ${userMessage}`),
    });
  }

  return hits;
}

function groupedSignals(evidence: ExperienceEvidence[]): NoraOperationalExperienceSignal[] {
  const labels: Record<NoraOperationalExperienceSignalKind, string> = {
    recurring_exception: "eccezione vissuta del locale",
    missing_update: "silenzio operativo da presidiare",
    service_phase: "ritmo del servizio",
    similar_precedent: "precedente simile da controllare",
  };
  const guidance: Record<NoraOperationalExperienceSignalKind, string> = {
    recurring_exception:
      "Trattala come indizio locale, non come regola assoluta: usala se aiuta la mossa di adesso.",
    missing_update:
      "Il silenzio non e una colpa: trasformalo in controllo leggero o domanda interna al reparto.",
    service_phase:
      "Adatta lunghezza e profondita al momento: nel picco dai mossa corta, a valle apri analisi.",
    similar_precedent:
      "Se il precedente e presente in memoria, usalo; se manca l'esito, chiedi o proponi prova controllata.",
  };

  return (Object.keys(labels) as NoraOperationalExperienceSignalKind[])
    .map((kind) => {
      const lines = compactUnique(
        evidence.filter((item) => item.kind === kind).map((item) => item.line),
      );
      return {
        kind,
        label: labels[kind],
        evidenceCount: lines.length,
        evidenceLines: lines,
        guidanceLine: guidance[kind],
      };
    })
    .filter((signal) => signal.evidenceCount > 0);
}

function resolveMode(signals: NoraOperationalExperienceSignal[]): {
  mode: NoraOperationalExperienceMode;
  reason: string;
} {
  if (!signals.length) return { mode: "off", reason: "no_experience_signal" };

  const kinds = new Set(signals.map((signal) => signal.kind));
  if (kinds.size > 1) {
    return { mode: "combined_experience", reason: "multiple_experience_signals" };
  }
  if (kinds.has("recurring_exception")) {
    return { mode: "lived_exception", reason: "recurring_exception_detected" };
  }
  if (kinds.has("missing_update")) {
    return { mode: "silent_signal", reason: "missing_update_detected" };
  }
  if (kinds.has("service_phase")) {
    return { mode: "service_rhythm", reason: "service_phase_detected" };
  }
  return { mode: "precedent_check", reason: "similar_precedent_detected" };
}

function lineForSignal(
  signals: NoraOperationalExperienceSignal[],
  kind: NoraOperationalExperienceSignalKind,
  fallback: string,
) {
  const signal = signals.find((item) => item.kind === kind);
  return signal ? signal.guidanceLine : fallback;
}

function buildAudit(args: {
  shouldUse: boolean;
  signals: NoraOperationalExperienceSignal[];
  rhythmLine: string;
  precedentLine: string;
  silenceLine: string;
}) {
  const warnings: string[] = [];
  const usesRealEvidenceOnly =
    !args.shouldUse || args.signals.every((signal) => signal.evidenceCount > 0);
  const avoidsInventedPatterns =
    !args.shouldUse ||
    args.signals.every((signal) => signal.evidenceLines.every((line) => line.length > 0));
  const treatsSilenceAsQuestionNotFact =
    !args.shouldUse ||
    !args.signals.some((signal) => signal.kind === "missing_update") ||
    /non e una colpa|controllo leggero|domanda/.test(normalizeText(args.silenceLine));
  const keepsRhythmOperational =
    !args.shouldUse ||
    /picco|mossa corta|corta|pressione|analisi|momento|ritmo/.test(
      normalizeText(args.rhythmLine),
    );
  const connectsPrecedentWithoutClaimingOutcome =
    !args.shouldUse ||
    /se .*presente|se manca|prova controllata/.test(normalizeText(args.precedentLine));

  if (!usesRealEvidenceOnly) warnings.push("real_evidence_missing");
  if (!avoidsInventedPatterns) warnings.push("invented_pattern_risk");
  if (!treatsSilenceAsQuestionNotFact) warnings.push("silence_treated_as_fact");
  if (!keepsRhythmOperational) warnings.push("rhythm_not_operational");
  if (!connectsPrecedentWithoutClaimingOutcome) {
    warnings.push("precedent_outcome_claim_risk");
  }

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: [
      "real_evidence_only",
      "no_invented_patterns",
      "silence_as_signal_not_fact",
      "service_rhythm_operational",
      "precedent_without_fake_outcome",
    ],
    warnings,
    usesRealEvidenceOnly,
    avoidsInventedPatterns,
    treatsSilenceAsQuestionNotFact,
    keepsRhythmOperational,
    connectsPrecedentWithoutClaimingOutcome,
  } satisfies NoraOperationalExperienceAudit;
}

function buildPromptBlock(experience: NoraOperationalExperience) {
  if (!experience.shouldUse) return "";

  return [
    "NORA_OPERATIONAL_EXPERIENCE_V1",
    "- Scopo: leggere esperienza vissuta del locale senza inventare abitudini, esiti o criticita.",
    "- Questo blocco non salva memoria, non crea dati e non sostituisce fonti o moduli live.",
    `- mode: ${experience.mode}`,
    `- reason: ${experience.reason}`,
    `RITMO_SERVIZIO: ${experience.rhythmLine}`,
    `PRECEDENTE: ${experience.precedentLine}`,
    `SILENZIO_OPERATIVO: ${experience.silenceLine}`,
    `DISCIPLINA_RISPOSTA: ${experience.answerDiscipline}`,
    "SEGNALI_ESPERIENZA:",
    ...experience.signals.map((signal) =>
      [
        `- ${signal.label}`,
        `  tipo: ${signal.kind}`,
        `  evidenze: ${signal.evidenceCount}`,
        `  guida: ${signal.guidanceLine}`,
        ...signal.evidenceLines.map((line) => `  fonte: ${line}`),
      ].join("\n"),
    ),
    "DA_EVITARE:",
    ...experience.forbiddenMoves.map((line) => `- ${line}`),
    `AUDIT_OPERATIONAL_EXPERIENCE: ${experience.audit.verdict}`,
    experience.audit.warnings.length
      ? `WARNINGS_OPERATIONAL_EXPERIENCE: ${experience.audit.warnings.join(",")}`
      : "WARNINGS_OPERATIONAL_EXPERIENCE: none",
    `SINTESI_OPERATIONAL_EXPERIENCE: ${experience.summary}`,
  ].join("\n");
}

export function buildNoraOperationalExperience(
  args: BuildNoraOperationalExperienceArgs,
): NoraOperationalExperience {
  const memoryEvidence = [
    ...(args.memoryContextItems || []),
    ...(args.memoryDayContextItems || []),
  ].flatMap(classifyEvidence);
  const userEvidence = classifyUserSignals(args.userMessage);
  const signals = groupedSignals([...memoryEvidence, ...userEvidence]);
  const { mode, reason } = resolveMode(signals);
  const shouldUse = mode !== "off";
  const rhythmLine = lineForSignal(
    signals,
    "service_phase",
    args.directorContextUsed || args.operationalSignalsUsed
      ? "Adatta la risposta al servizio vivo: corta durante pressione, piu ragionata quando il turno respira."
      : "Se il ritmo del servizio non e chiaro, non inventarlo: resta sulla mossa utile e corta.",
  );
  const precedentLine = lineForSignal(
    signals,
    "similar_precedent",
    "Se un precedente non e presente in memoria, non dire che e gia successo: proponi prova controllata o verifica esito.",
  );
  const silenceLine = lineForSignal(
    signals,
    "missing_update",
    "Se manca un aggiornamento, trattalo come segnale da controllare, non come prova che qualcosa sia andato male.",
  );
  const answerDiscipline =
    "Quando l'esperienza e utile, Nora deve dire cosa fare adesso e cosa osservare dopo, senza dichiarare abitudini o risultati non confermati.";
  const forbiddenMoves = [
    "non inventare che un cliente, una persona o una fascia si comporti sempre cosi",
    "non trattare il silenzio come errore certo",
    "non dire che una scelta ha gia funzionato o fallito se l'esito non e in memoria",
    "non allungare la risposta durante picco o urgenza di servizio",
    "non promettere salvataggi o apprendimento da questo blocco",
  ];
  const audit = buildAudit({
    shouldUse,
    signals,
    rhythmLine,
    precedentLine,
    silenceLine,
  });
  const summary = shouldUse
    ? `operational_experience:${mode}:${signals.map((signal) => signal.kind).join("+")}:${audit.verdict}`
    : "operational_experience:off";
  const experience: NoraOperationalExperience = {
    shouldUse,
    version: "N.memory.operational_experience.1",
    mode,
    reason,
    signals,
    rhythmLine,
    precedentLine,
    silenceLine,
    answerDiscipline,
    forbiddenMoves,
    audit,
    promptBlock: "",
    summary,
  };

  return {
    ...experience,
    promptBlock: buildPromptBlock(experience),
  };
}
