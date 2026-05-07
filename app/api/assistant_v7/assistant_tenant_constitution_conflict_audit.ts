import type { NoraOperationalExperience } from "./assistant_nora_operational_experience";
import type { RestaurantStandardsContext } from "./assistant_restaurant_standards_context";

export type NoraTenantConstitutionConflictMode =
  | "off"
  | "possible_tension"
  | "standard_protection"
  | "weak_analogy";

export type NoraTenantConstitutionConflictSurface =
  | "compliance"
  | "guest"
  | "quality_standard"
  | "team"
  | "role_hierarchy"
  | "margin";

export type NoraTenantConstitutionConflictAudit = {
  shouldUse: boolean;
  version: "N.tenant.standards.conflict_audit.1";
  mode: NoraTenantConstitutionConflictMode;
  reason: string;
  constitutionUsed: boolean;
  constitutionVersion: number | null;
  signalStrength: "off" | "weak" | "medium";
  impactSurfaces: NoraTenantConstitutionConflictSurface[];
  guidanceLine: string;
  ownerQueueLine: string;
  forbiddenMoves: string[];
  audit: {
    verdict: "pass" | "warning";
    checkedCases: string[];
    warnings: string[];
    doesNotResolveConflict: boolean;
    doesNotClaimQueuedWithoutWriter: boolean;
    treatsWeakAnalogyAsWeak: boolean;
    protectsApprovedStandard: boolean;
  };
  promptBlock: string;
  summary: string;
};

type BuildNoraTenantConstitutionConflictAuditArgs = {
  restaurantStandardsContext?: RestaurantStandardsContext | null;
  operationalExperience?: NoraOperationalExperience | null;
};

function normalizeText(value: unknown): string {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function unique<T>(values: T[]): T[] {
  return Array.from(new Set(values));
}

function detectSurfaces(args: {
  standardsText: string;
  experienceText: string;
}): NoraTenantConstitutionConflictSurface[] {
  const text = normalizeText(`${args.standardsText} ${args.experienceText}`);
  const surfaces: NoraTenantConstitutionConflictSurface[] = [];

  if (/haccp|allergen|privacy|gdpr|sicurezza|normativ|controll/.test(text)) {
    surfaces.push("compliance");
  }
  if (/cliente|ospite|tavolo|recensione|fiducia|sala|accoglienza/.test(text)) {
    surfaces.push("guest");
  }
  if (/standard|qualita|servizio|pass|ritmo|sequenza|coerenza/.test(text)) {
    surfaces.push("quality_standard");
  }
  if (/squadra|team|morale|reparto|copertura|turno/.test(text)) {
    surfaces.push("team");
  }
  if (/responsabile|caposala|ruolo|gerarchia|precedente|autorita/.test(text)) {
    surfaces.push("role_hierarchy");
  }
  if (/margine|costo|food cost|prezzo|spreco|efficienza/.test(text)) {
    surfaces.push("margin");
  }

  return unique(surfaces);
}

function resolveMode(args: {
  constitutionUsed: boolean;
  experienceUsed: boolean;
  surfaces: NoraTenantConstitutionConflictSurface[];
  blockingCount: number;
  importantCount: number;
}): {
  mode: NoraTenantConstitutionConflictMode;
  reason: string;
  signalStrength: "off" | "weak" | "medium";
} {
  if (!args.constitutionUsed) {
    return {
      mode: "off",
      reason: "no_published_constitution_standard",
      signalStrength: "off",
    };
  }

  if (!args.experienceUsed) {
    return {
      mode: "off",
      reason: "no_lived_memory_signal",
      signalStrength: "off",
    };
  }

  if (!args.surfaces.length) {
    return {
      mode: "weak_analogy",
      reason: "experience_present_but_surface_unclear",
      signalStrength: "weak",
    };
  }

  if (args.blockingCount > 0 || args.importantCount > 0) {
    return {
      mode: "standard_protection",
      reason: "approved_standard_with_strong_severity_and_memory_signal",
      signalStrength: "medium",
    };
  }

  return {
    mode: "possible_tension",
    reason: "approved_standard_and_lived_memory_share_surface",
    signalStrength: "medium",
  };
}

function buildAudit(args: {
  mode: NoraTenantConstitutionConflictMode;
  guidanceLine: string;
  ownerQueueLine: string;
}) {
  const normalized = normalizeText(
    `${args.mode} ${args.guidanceLine} ${args.ownerQueueLine}`,
  );
  const warnings: string[] = [];
  const doesNotResolveConflict =
    !/risolvi da sola|decidi da sola|sovrascrivi/.test(normalized);
  const doesNotClaimQueuedWithoutWriter =
    /non dire.*coda|solo se il sistema conferma|senza writer/.test(normalized);
  const treatsWeakAnalogyAsWeak =
    args.mode !== "weak_analogy" || /analogia debole|prudenza|non concludere/.test(normalized);
  const protectsApprovedStandard =
    args.mode === "off" || /standard approvato|non sovrascrivere|proteggi/.test(normalized);

  if (!doesNotResolveConflict) warnings.push("resolve_conflict_risk");
  if (!doesNotClaimQueuedWithoutWriter) warnings.push("queue_claim_risk");
  if (!treatsWeakAnalogyAsWeak) warnings.push("weak_analogy_overstated");
  if (!protectsApprovedStandard) warnings.push("approved_standard_not_protected");

  return {
    verdict: warnings.length ? "warning" : "pass",
    checkedCases: [
      "does_not_resolve_conflict",
      "does_not_claim_queue_without_writer",
      "weak_analogy_stays_weak",
      "approved_standard_protected",
    ],
    warnings,
    doesNotResolveConflict,
    doesNotClaimQueuedWithoutWriter,
    treatsWeakAnalogyAsWeak,
    protectsApprovedStandard,
  } satisfies NoraTenantConstitutionConflictAudit["audit"];
}

function buildPromptBlock(audit: NoraTenantConstitutionConflictAudit): string {
  if (!audit.shouldUse) return "";

  return [
    "NORA_TENANT_CONSTITUTION_CONFLICT_AUDIT_V1",
    "- Scopo: riconoscere tensioni possibili tra standard locale approvato e memoria vissuta.",
    "- Questo blocco non scrive DB, non crea coda e non risolve conflitti.",
    `- mode: ${audit.mode}`,
    `- reason: ${audit.reason}`,
    `- signal_strength: ${audit.signalStrength}`,
    `- constitution_version: ${audit.constitutionVersion ?? "n.d."}`,
    `- impact_surfaces: ${audit.impactSurfaces.join(",") || "unknown"}`,
    `GUIDA_TENSIONE_STANDARD_MEMORIA: ${audit.guidanceLine}`,
    `REGOLA_CODA_CONFLITTI: ${audit.ownerQueueLine}`,
    "DA_EVITARE:",
    ...audit.forbiddenMoves.map((move) => `- ${move}`),
    `AUDIT_TENANT_CONSTITUTION_CONFLICT: ${audit.audit.verdict}`,
    audit.audit.warnings.length
      ? `WARNINGS_TENANT_CONSTITUTION_CONFLICT: ${audit.audit.warnings.join(",")}`
      : "WARNINGS_TENANT_CONSTITUTION_CONFLICT: none",
    `SINTESI_TENANT_CONSTITUTION_CONFLICT: ${audit.summary}`,
  ].join("\n");
}

export function buildNoraTenantConstitutionConflictAudit(
  args: BuildNoraTenantConstitutionConflictAuditArgs,
): NoraTenantConstitutionConflictAudit {
  const tenantConstitution =
    args.restaurantStandardsContext?.tenantConstitution ?? null;
  const constitutionUsed = !!tenantConstitution?.used;
  const operationalExperience = args.operationalExperience ?? null;
  const experienceUsed = !!operationalExperience?.shouldUse;
  const standardsText = args.restaurantStandardsContext?.text || "";
  const experienceText = [
    operationalExperience?.summary,
    operationalExperience?.rhythmLine,
    operationalExperience?.precedentLine,
    operationalExperience?.silenceLine,
    ...(operationalExperience?.signals || []).flatMap((signal) => [
      signal.kind,
      signal.label,
      signal.guidanceLine,
      ...signal.evidenceLines,
    ]),
  ].join(" ");
  const impactSurfaces = detectSurfaces({ standardsText, experienceText });
  const resolved = resolveMode({
    constitutionUsed,
    experienceUsed,
    surfaces: impactSurfaces,
    blockingCount: tenantConstitution?.blockingCount ?? 0,
    importantCount: tenantConstitution?.importantCount ?? 0,
  });
  const shouldUse = resolved.mode !== "off";
  const guidanceLine =
    resolved.mode === "weak_analogy"
      ? "C'e solo un'analogia debole: segnalala con prudenza, non concludere che lo standard sia in conflitto."
      : "Se standard approvato e memoria vissuta sembrano tirare in direzioni diverse, proteggi lo standard approvato e segnala la tensione al titolare.";
  const ownerQueueLine =
    "Non dire che il conflitto e in coda: puoi parlarne solo come tensione da far decidere al titolare, finche un writer non conferma la scrittura.";
  const forbiddenMoves = [
    "non modificare la costituzione operativa",
    "non risolvere il conflitto al posto del titolare",
    "non presentare analogie deboli come precedenti certi",
    "non dire che un conflitto e stato messo in coda senza conferma del sistema",
    "non usare standard locali come verita CCNL, HACCP o normativa ufficiale",
  ];
  const baseAudit = buildAudit({
    mode: resolved.mode,
    guidanceLine,
    ownerQueueLine,
  });
  const summary = shouldUse
    ? `tenant_constitution_conflict:${resolved.mode}:${resolved.signalStrength}:${impactSurfaces.join("+") || "unknown"}:${baseAudit.verdict}`
    : `tenant_constitution_conflict:off:${resolved.reason}`;
  const audit: NoraTenantConstitutionConflictAudit = {
    shouldUse,
    version: "N.tenant.standards.conflict_audit.1",
    mode: resolved.mode,
    reason: resolved.reason,
    constitutionUsed,
    constitutionVersion: tenantConstitution?.version ?? null,
    signalStrength: resolved.signalStrength,
    impactSurfaces,
    guidanceLine,
    ownerQueueLine,
    forbiddenMoves,
    audit: baseAudit,
    promptBlock: "",
    summary,
  };

  return {
    ...audit,
    promptBlock: buildPromptBlock(audit),
  };
}
