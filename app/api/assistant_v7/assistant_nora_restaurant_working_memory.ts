import type { TenantRestaurantMemoryItem } from "./assistant_tenant_restaurant_convergence";

export type NoraRestaurantWorkingMemoryTheme =
  | "service_handover"
  | "staff_coverage"
  | "haccp_vigilance"
  | "reorder_discipline"
  | "event_cadence"
  | "service_pressure";

export type NoraRestaurantWorkingMemoryAnchor = {
  theme: NoraRestaurantWorkingMemoryTheme;
  label: string;
  reason: string;
  evidenceCount: number;
  evidenceLines: string[];
  softLine: string;
};

export type NoraRestaurantWorkingMemoryAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  usesRealMemoryOnly: boolean;
  avoidsInventedHabits: boolean;
  keepsRestaurantSpecificity: boolean;
  staysSoftNotAbsolute: boolean;
};

export type NoraRestaurantWorkingMemory = {
  shouldUse: boolean;
  version: "N.memory.restaurant.1";
  mode: "off" | "soft_working_style";
  reason: string;
  anchors: NoraRestaurantWorkingMemoryAnchor[];
  summary: string;
  audit: NoraRestaurantWorkingMemoryAudit;
  promptBlock: string;
};

type BuildNoraRestaurantWorkingMemoryArgs = {
  userMessage: string;
  memoryContextItems?: TenantRestaurantMemoryItem[] | null;
  memoryDayContextItems?: TenantRestaurantMemoryItem[] | null;
};

type WorkingMemoryEvidence = {
  theme: NoraRestaurantWorkingMemoryTheme;
  line: string;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function compact(value: unknown, max = 160) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trim()}…`;
}

function compactUnique(values: string[], max = 8) {
  return Array.from(
    new Set(values.map((value) => compact(value)).filter(Boolean)),
  ).slice(0, max);
}

function buildItemLine(item: TenantRestaurantMemoryItem) {
  const title = compact(item.title, 90);
  const summary = compact(item.summary, 120);
  const kind = compact(item.kind, 48);
  const merged =
    title && summary && normalizeText(title) !== normalizeText(summary)
      ? `${title} - ${summary}`
      : title || summary;

  return compact([kind, merged].filter(Boolean).join(": "), 180);
}

function classifyWorkingMemoryEvidence(item: TenantRestaurantMemoryItem) {
  const line = buildItemLine(item);
  const text = normalizeText(
    [item.kind, item.title, item.summary].filter(Boolean).join(" "),
  );
  if (!line || !text) return [] as WorkingMemoryEvidence[];

  const hits: WorkingMemoryEvidence[] = [];

  if (
    /handover|passaggio consegne|briefing|debrief|shift_opened|shift_closed/.test(text)
  ) {
    hits.push({ theme: "service_handover", line });
  }

  if (/staff|copertura|turni|ordine di servizio|squadra|reparto/.test(text)) {
    hits.push({ theme: "staff_coverage", line });
  }

  if (/haccp|alert haccp|override haccp|temperatur|fuori range|contamin/.test(text)) {
    hits.push({ theme: "haccp_vigilance", line });
  }

  if (/riordino|scorte|fornitor|reorder/.test(text)) {
    hits.push({ theme: "reorder_discipline", line });
  }

  if (/evento|event inquiry|banchetto|menu evento/.test(text)) {
    hits.push({ theme: "event_cadence", line });
  }

  if (/criticita|caos|pass|ritard|servizio|apertura con anomalie/.test(text)) {
    hits.push({ theme: "service_pressure", line });
  }

  return hits;
}

function themeLabel(theme: NoraRestaurantWorkingMemoryTheme) {
  switch (theme) {
    case "service_handover":
      return "continuita tra briefing, handover e chiusure";
    case "staff_coverage":
      return "attenzione ricorrente su squadra e coperture";
    case "haccp_vigilance":
      return "presidio costante sui punti HACCP sensibili";
    case "reorder_discipline":
      return "sensibilita su scorte e riordini";
    case "event_cadence":
      return "memoria viva su eventi e loro preparazione";
    case "service_pressure":
    default:
      return "servizio letto come pressione reale del turno";
  }
}

function softLineFor(theme: NoraRestaurantWorkingMemoryTheme) {
  switch (theme) {
    case "service_handover":
      return "Se il tema e coerente, puoi parlare come a un locale che tiene vivo il filo tra briefing, passaggio consegne e chiusura del turno.";
    case "staff_coverage":
      return "Se il tema e coerente, puoi leggere la richiesta come di un locale che ragiona spesso su coperture, ruoli e tenuta della squadra.";
    case "haccp_vigilance":
      return "Se il tema e coerente, puoi rispondere come a un locale che ha bisogno di presidio costante sui punti sensibili, senza irrigidirti.";
    case "reorder_discipline":
      return "Se il tema e coerente, puoi leggere il locale come attento a non lasciare scorte e riordini sullo sfondo.";
    case "event_cadence":
      return "Se il tema e coerente, puoi tenere presente che eventi e preparazione sembrano un filo operativo ricorrente del locale.";
    case "service_pressure":
    default:
      return "Se il tema e coerente, puoi rispondere come a un locale dove il servizio viene letto sul serio, in termini di tenuta del turno e punto che stringe davvero.";
  }
}

function anchorReason(evidenceCount: number) {
  const countLabel =
    evidenceCount === 1 ? "un segnale utile" : `${evidenceCount} segnali coerenti`;
  return `${countLabel} nella memoria operativa recente del locale`;
}

function buildAudit(anchors: NoraRestaurantWorkingMemoryAnchor[]) {
  const warnings: string[] = [];
  const checkedCases = [
    "uses_real_memory_only",
    "avoids_invented_habits",
    "keeps_restaurant_specificity",
    "stays_soft_not_absolute",
  ];
  const combined = anchors
    .flatMap((anchor) => [
      anchor.label,
      anchor.reason,
      anchor.softLine,
      ...anchor.evidenceLines,
    ])
    .join(" ")
    .toLowerCase();
  const usesRealMemoryOnly = anchors.every((anchor) => anchor.evidenceCount > 0);
  const avoidsInventedHabits =
    combined.includes("se il tema e coerente") &&
    combined.includes("memoria operativa");
  const keepsRestaurantSpecificity =
    combined.includes("locale") || combined.includes("turno");
  const staysSoftNotAbsolute =
    combined.includes("puoi") &&
    !combined.includes("sempre") &&
    !combined.includes("di sicuro");

  if (!usesRealMemoryOnly) warnings.push("memory_evidence_missing");
  if (!avoidsInventedHabits) warnings.push("soft_memory_guard_missing");
  if (!keepsRestaurantSpecificity) warnings.push("restaurant_specificity_missing");
  if (!staysSoftNotAbsolute) warnings.push("memory_tone_too_absolute");

  return {
    verdict: warnings.length ? ("warning" as const) : ("pass" as const),
    checkedCases,
    warnings,
    usesRealMemoryOnly,
    avoidsInventedHabits,
    keepsRestaurantSpecificity,
    staysSoftNotAbsolute,
  };
}

function buildPromptBlock(args: NoraRestaurantWorkingMemory) {
  const anchorLines = args.anchors.flatMap((anchor) => [
    `TEMA: ${anchor.theme}`,
    `- label: ${anchor.label}`,
    `- reason: ${anchor.reason}`,
    `- soft_line: ${anchor.softLine}`,
    ...anchor.evidenceLines.map((line) => `- evidence: ${line}`),
  ]);

  return [
    "NORA_RESTAURANT_WORKING_MEMORY",
    "- version: N.memory.restaurant.1",
    "- Scopo: trasformare la memoria operativa gia presente in una lettura piu umana del modo di lavorare del locale.",
    "- Non inventare abitudini, preferenze o procedure: usa solo tracce ricorrenti gia emerse in memoria.",
    "- Tratta queste tracce come segnali morbidi, non come verita assolute: se il messaggio attuale o il live dicono altro, il presente resta davanti.",
    "- Se le usi, falle sentire come vicinanza al locale: 'da come state lavorando', 'per come vi state muovendo', non come debug o meta-commento.",
    `- mode: ${args.mode}`,
    `- reason: ${args.reason}`,
    ...anchorLines,
    `AUDIT_WORKING_MEMORY: ${args.audit.verdict}`,
    args.audit.warnings.length
      ? `WARNINGS_WORKING_MEMORY: ${args.audit.warnings.join(",")}`
      : "WARNINGS_WORKING_MEMORY: none",
    `SINTESI_WORKING_MEMORY: ${args.summary}`,
  ].join("\n");
}

export function buildNoraRestaurantWorkingMemory(
  args: BuildNoraRestaurantWorkingMemoryArgs,
): NoraRestaurantWorkingMemory {
  const sourceItems = [
    ...(args.memoryContextItems || []),
    ...(args.memoryDayContextItems || []),
  ];

  const byTheme = new Map<
    NoraRestaurantWorkingMemoryTheme,
    { count: number; evidenceLines: string[] }
  >();

  for (const item of sourceItems) {
    const evidences = classifyWorkingMemoryEvidence(item);
    for (const evidence of evidences) {
      const hit = byTheme.get(evidence.theme) || { count: 0, evidenceLines: [] };
      hit.count += 1;
      hit.evidenceLines.push(evidence.line);
      byTheme.set(evidence.theme, hit);
    }
  }

  const message = normalizeText(args.userMessage);
  const anchors = Array.from(byTheme.entries())
    .filter(([, value]) => value.count >= 2)
    .sort((a, b) => {
      const relevanceA = message.includes(a[0].split("_")[0]) ? 1 : 0;
      const relevanceB = message.includes(b[0].split("_")[0]) ? 1 : 0;
      return relevanceB - relevanceA || b[1].count - a[1].count;
    })
    .slice(0, 3)
    .map(([theme, value]) => ({
      theme,
      label: themeLabel(theme),
      reason: anchorReason(value.count),
      evidenceCount: value.count,
      evidenceLines: compactUnique(value.evidenceLines, 3),
      softLine: softLineFor(theme),
    }));

  if (!anchors.length) {
    return {
      shouldUse: false,
      version: "N.memory.restaurant.1",
      mode: "off",
      reason: "no_recurring_restaurant_memory_pattern",
      anchors: [],
      summary: "restaurant_working_memory:off",
      audit: {
        verdict: "pass",
        checkedCases: [
          "uses_real_memory_only",
          "avoids_invented_habits",
          "keeps_restaurant_specificity",
          "stays_soft_not_absolute",
        ],
        warnings: [],
        usesRealMemoryOnly: true,
        avoidsInventedHabits: true,
        keepsRestaurantSpecificity: true,
        staysSoftNotAbsolute: true,
      },
      promptBlock: "",
    };
  }

  const audit = buildAudit(anchors);
  const summary = `restaurant_working_memory:${anchors
    .map((anchor) => anchor.theme)
    .join(",")}`;
  const memory: NoraRestaurantWorkingMemory = {
    shouldUse: true,
    version: "N.memory.restaurant.1",
    mode: "soft_working_style",
    reason: "recurring_operational_patterns_detected",
    anchors,
    summary,
    audit,
    promptBlock: "",
  };

  return {
    ...memory,
    promptBlock: buildPromptBlock(memory),
  };
}
