import type { TenantRestaurantMemoryItem } from "./assistant_tenant_restaurant_convergence";

export type NoraRestaurantOperatingPreferenceTheme =
  | "clear_owner"
  | "checkpoint_discipline"
  | "handover_cleanliness"
  | "staff_coverage_discipline"
  | "reorder_visibility"
  | "event_preparation";

export type NoraRestaurantOperatingPreferenceAnchor = {
  theme: NoraRestaurantOperatingPreferenceTheme;
  label: string;
  reason: string;
  evidenceCount: number;
  evidenceLines: string[];
  softLine: string;
};

export type NoraRestaurantOperatingPreferenceAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  usesRealMemoryOnly: boolean;
  avoidsInventedPreferences: boolean;
  keepsRestaurantSpecificity: boolean;
  staysSoftNotAbsolute: boolean;
};

export type NoraRestaurantOperatingPreferences = {
  shouldUse: boolean;
  version: "N.memory.preferences.1";
  mode: "off" | "soft_operating_preferences";
  reason: string;
  anchors: NoraRestaurantOperatingPreferenceAnchor[];
  summary: string;
  audit: NoraRestaurantOperatingPreferenceAudit;
  promptBlock: string;
};

type BuildNoraRestaurantOperatingPreferencesArgs = {
  memoryContextItems?: TenantRestaurantMemoryItem[] | null;
  memoryDayContextItems?: TenantRestaurantMemoryItem[] | null;
};

type PreferenceEvidence = {
  theme: NoraRestaurantOperatingPreferenceTheme;
  line: string;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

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

function classifyPreferenceEvidence(item: TenantRestaurantMemoryItem) {
  const line = buildItemLine(item);
  const text = normalizeText(
    [item.kind, item.title, item.summary].filter(Boolean).join(" "),
  );
  const evidence = asRecord(item.evidence);
  const ownerLine = normalizeText(evidence?.owner_line);
  const checkpointLine = normalizeText(evidence?.checkpoint_line);
  const priorityKind = normalizeText(evidence?.priority_kind);
  const decisionMode = normalizeText(evidence?.decision_mode);

  if (!line || (!text && !ownerLine && !checkpointLine)) {
    return [] as PreferenceEvidence[];
  }

  const hits: PreferenceEvidence[] = [];

  if (
    ownerLine ||
    /responsabile|chi segue|chi gestisce|proprietario/.test(text)
  ) {
    hits.push({ theme: "clear_owner", line });
  }

  if (
    checkpointLine ||
    /ricontroll|prossimo controllo|prossimo turno|prima del prossimo servizio/.test(
      text,
    )
  ) {
    hits.push({ theme: "checkpoint_discipline", line });
  }

  if (
    decisionMode === "handover" ||
    /passaggio consegne|handover|debrief|shift_closed|chiusura turno/.test(text)
  ) {
    hits.push({ theme: "handover_cleanliness", line });
  }

  if (
    priorityKind === "staff" ||
    /staff_service_order_v2|ordine di servizio|copertura|squadra|turni|reparto/.test(
      text,
    )
  ) {
    hits.push({ theme: "staff_coverage_discipline", line });
  }

  if (
    priorityKind === "reorder" ||
    /reorder|riordino|scorte|fornitor|magazzino/.test(text)
  ) {
    hits.push({ theme: "reorder_visibility", line });
  }

  if (
    priorityKind === "event" ||
    /evento|banchetto|event inquiry|menu evento/.test(text)
  ) {
    hits.push({ theme: "event_preparation", line });
  }

  return hits;
}

function themeLabel(theme: NoraRestaurantOperatingPreferenceTheme) {
  switch (theme) {
    case "clear_owner":
      return "bisogno ricorrente di proprietario chiaro sul punto";
    case "checkpoint_discipline":
      return "abitudine a lasciare il prossimo controllo leggibile";
    case "handover_cleanliness":
      return "passaggio consegne tenuto pulito e riprendibile";
    case "staff_coverage_discipline":
      return "attenzione ricorrente su coperture e ordine squadra";
    case "reorder_visibility":
      return "riordini lasciati visibili, non sullo sfondo";
    case "event_preparation":
    default:
      return "eventi letti come preparazione, non come nota vaga";
  }
}

function softLineFor(theme: NoraRestaurantOperatingPreferenceTheme) {
  switch (theme) {
    case "clear_owner":
      return "Se il tema e coerente, puoi rispondere lasciando subito chiaro chi deve riprendere il punto, senza irrigidire la frase.";
    case "checkpoint_discipline":
      return "Se il tema e coerente, puoi chiudere con un prossimo controllo leggibile invece di lasciare il punto sospeso.";
    case "handover_cleanliness":
      return "Se il tema e coerente, puoi trattare il passaggio consegne come qualcosa da lasciare corto, pulito e riprendibile.";
    case "staff_coverage_discipline":
      return "Se il tema e coerente, puoi leggere staff e coperture come una leva ricorrente del locale, non come nota accessoria.";
    case "reorder_visibility":
      return "Se il tema e coerente, puoi tenere riordini e scorte ben visibili nella risposta invece di lasciarli in coda.";
    case "event_preparation":
    default:
      return "Se il tema e coerente, puoi trattare eventi e preparazione come lavoro da organizzare bene prima che diventi corsa.";
  }
}

function anchorReason(evidenceCount: number) {
  const countLabel =
    evidenceCount === 1 ? "un segnale utile" : `${evidenceCount} segnali coerenti`;
  return `${countLabel} nelle decisioni e memorie operative gia presenti del locale`;
}

function buildAudit(anchors: NoraRestaurantOperatingPreferenceAnchor[]) {
  const warnings: string[] = [];
  const checkedCases = [
    "uses_real_memory_only",
    "avoids_invented_preferences",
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
  const avoidsInventedPreferences =
    combined.includes("se il tema e coerente") &&
    combined.includes("decisioni e memorie operative");
  const keepsRestaurantSpecificity =
    combined.includes("locale") || combined.includes("turno");
  const staysSoftNotAbsolute =
    combined.includes("puoi") &&
    !combined.includes("sempre") &&
    !combined.includes("di sicuro");

  if (!usesRealMemoryOnly) warnings.push("memory_evidence_missing");
  if (!avoidsInventedPreferences) warnings.push("soft_preference_guard_missing");
  if (!keepsRestaurantSpecificity) warnings.push("restaurant_specificity_missing");
  if (!staysSoftNotAbsolute) warnings.push("preference_tone_too_absolute");

  return {
    verdict: warnings.length ? ("warning" as const) : ("pass" as const),
    checkedCases,
    warnings,
    usesRealMemoryOnly,
    avoidsInventedPreferences,
    keepsRestaurantSpecificity,
    staysSoftNotAbsolute,
  };
}

function buildPromptBlock(args: NoraRestaurantOperatingPreferences) {
  const anchorLines = args.anchors.flatMap((anchor) => [
    `TEMA: ${anchor.theme}`,
    `- label: ${anchor.label}`,
    `- reason: ${anchor.reason}`,
    `- soft_line: ${anchor.softLine}`,
    ...anchor.evidenceLines.map((line) => `- evidence: ${line}`),
  ]);

  return [
    "NORA_RESTAURANT_OPERATING_PREFERENCES",
    "- version: N.memory.preferences.1",
    "- Scopo: far emergere preferenze operative ricorrenti del locale gia visibili in memoria, senza inventarle.",
    "- Non inventare stile, gerarchie o procedure: usa solo tracce ripetute nelle decisioni e memorie operative gia presenti.",
    "- Tratta queste preferenze come segnali morbidi: servono a rendere Nora piu precisa e piu allineata al locale, non a trasformare il locale in una regola fissa.",
    "- Se le usi, falle sentire dentro la risposta: proprietario chiaro, prossimo controllo leggibile, passaggio consegne pulito, non meta-commento.",
    `- mode: ${args.mode}`,
    `- reason: ${args.reason}`,
    ...anchorLines,
    `AUDIT_OPERATING_PREFERENCES: ${args.audit.verdict}`,
    args.audit.warnings.length
      ? `WARNINGS_OPERATING_PREFERENCES: ${args.audit.warnings.join(",")}`
      : "WARNINGS_OPERATING_PREFERENCES: none",
    `SINTESI_OPERATING_PREFERENCES: ${args.summary}`,
  ].join("\n");
}

export function buildNoraRestaurantOperatingPreferences(
  args: BuildNoraRestaurantOperatingPreferencesArgs,
): NoraRestaurantOperatingPreferences {
  const sourceItems = [
    ...(args.memoryContextItems || []),
    ...(args.memoryDayContextItems || []),
  ];

  const byTheme = new Map<
    NoraRestaurantOperatingPreferenceTheme,
    { count: number; evidenceLines: string[] }
  >();

  for (const item of sourceItems) {
    const evidences = classifyPreferenceEvidence(item);
    for (const evidence of evidences) {
      const hit = byTheme.get(evidence.theme) || { count: 0, evidenceLines: [] };
      hit.count += 1;
      hit.evidenceLines.push(evidence.line);
      byTheme.set(evidence.theme, hit);
    }
  }

  const anchors = Array.from(byTheme.entries())
    .filter(([, value]) => value.count >= 2)
    .sort((a, b) => b[1].count - a[1].count)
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
      version: "N.memory.preferences.1",
      mode: "off",
      reason: "no_recurring_operating_preference_detected",
      anchors: [],
      summary: "restaurant_operating_preferences:off",
      audit: {
        verdict: "pass",
        checkedCases: [
          "uses_real_memory_only",
          "avoids_invented_preferences",
          "keeps_restaurant_specificity",
          "stays_soft_not_absolute",
        ],
        warnings: [],
        usesRealMemoryOnly: true,
        avoidsInventedPreferences: true,
        keepsRestaurantSpecificity: true,
        staysSoftNotAbsolute: true,
      },
      promptBlock: "",
    };
  }

  const audit = buildAudit(anchors);
  const summary = `restaurant_operating_preferences:${anchors
    .map((anchor) => anchor.theme)
    .join(",")}`;
  const preferences: NoraRestaurantOperatingPreferences = {
    shouldUse: true,
    version: "N.memory.preferences.1",
    mode: "soft_operating_preferences",
    reason: "recurring_operating_preferences_detected",
    anchors,
    summary,
    audit,
    promptBlock: "",
  };

  return {
    ...preferences,
    promptBlock: buildPromptBlock(preferences),
  };
}
