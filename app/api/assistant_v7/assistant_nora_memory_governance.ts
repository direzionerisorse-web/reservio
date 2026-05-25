import type { NoraDomainWorkingMemoryDecision } from "./assistant_nora_domain_working_memory";
import type { NoraCorrectionCapture } from "./assistant_nora_correction_capture";
import type { NoraMemoryIdentity } from "./assistant_nora_memory_identity";
import type { NoraPersistentOperationalMemoryCandidate } from "./assistant_persistent_operational_memory_candidate";

export type NoraMemoryGovernanceMode =
  | "allow_persistent_candidate"
  | "session_only"
  | "regulated_review_only"
  | "source_external_only"
  | "food_cost_guarded"
  | "discard_noise";

export type NoraMemoryGovernance = {
  shouldUse: true;
  version: "N.memory.governance.1";
  mode: NoraMemoryGovernanceMode;
  allowPersistentWrite: boolean;
  reason: string;
  memoryIdentityKind: NoraMemoryIdentity["kind"];
  memoryIdentityClass: NoraMemoryIdentity["persistenceClass"];
  memoryLine: string;
  visibleBoundaryLine: string;
  promptBlock: string;
  summary: string;
};

function buildBlockedCandidate(args: {
  candidate: NoraPersistentOperationalMemoryCandidate;
  governance: NoraMemoryGovernance;
}): NoraPersistentOperationalMemoryCandidate {
  return {
    shouldRemember: false,
    reason: args.governance.reason,
    confidence: "off",
    memoryKind: null,
    priorityKind: args.candidate.priorityKind,
    decisionMode: args.candidate.decisionMode,
    title: null,
    summary: null,
    details: null,
    promptBlock: "",
    facts: [
      ...args.candidate.facts,
      `memory_governance=${args.governance.mode}`,
      `memory_governance_reason=${args.governance.reason}`,
      "memory_governance_persistent_write=blocked",
    ],
  };
}

function resolveMode(args: {
  domainWorkingMemory?: NoraDomainWorkingMemoryDecision | null;
  memoryIdentity?: NoraMemoryIdentity | null;
  correctionCapture?: NoraCorrectionCapture | null;
  candidate: NoraPersistentOperationalMemoryCandidate;
}): {
  mode: NoraMemoryGovernanceMode;
  allowPersistentWrite: boolean;
  reason: string;
} {
  const item = args.domainWorkingMemory?.active || null;
  const identity = args.memoryIdentity || null;
  const correctionCapture = args.correctionCapture ?? null;

  if (correctionCapture?.shouldUse) {
    if (correctionCapture.blockedRegulated) {
      return {
        mode: "regulated_review_only",
        allowPersistentWrite: false,
        reason: "correction_capture_blocked_regulated",
      };
    }

    if (correctionCapture.decision === "persistent_candidate") {
      return {
        mode: "allow_persistent_candidate",
        allowPersistentWrite: true,
        reason: `correction_capture:${correctionCapture.classification}:${correctionCapture.reason}`,
      };
    }

    if (
      correctionCapture.decision === "session_only" ||
      correctionCapture.decision === "suggested"
    ) {
      return {
        mode: "session_only",
        allowPersistentWrite: false,
        reason: `correction_capture:${correctionCapture.decision}:${correctionCapture.reason}`,
      };
    }
  }

  if (!args.candidate.shouldRemember && identity) {
    switch (identity.persistenceClass) {
      case "regulated_review":
        return {
          mode: "regulated_review_only",
          allowPersistentWrite: false,
          reason: `memory_identity:${identity.kind}`,
        };
      case "external_only":
        return {
          mode: "source_external_only",
          allowPersistentWrite: false,
          reason: `memory_identity:${identity.kind}`,
        };
      case "verified_numeric_only":
        return {
          mode: "food_cost_guarded",
          allowPersistentWrite: false,
          reason: `memory_identity:${identity.kind}`,
        };
      case "session_only":
        return {
          mode: "session_only",
          allowPersistentWrite: false,
          reason: `memory_identity:${identity.kind}`,
        };
      case "persistent_candidate":
      case "discard":
        break;
    }
  }

  if (!item && !args.candidate.shouldRemember) {
    return {
      mode: "discard_noise",
      allowPersistentWrite: false,
      reason: "no_domain_memory_and_no_persistent_candidate",
    };
  }

  if (item?.regulated) {
    return {
      mode: "regulated_review_only",
      allowPersistentWrite: false,
      reason: `regulated_domain:${item.domain}`,
    };
  }

  if (item?.domain === "food_cost_menu") {
    return {
      mode: "food_cost_guarded",
      allowPersistentWrite: false,
      reason: "food_cost_numbers_need_verified_inputs",
    };
  }

  if (item?.needsSources || item?.kind === "source_research") {
    return {
      mode: "source_external_only",
      allowPersistentWrite: false,
      reason: "external_source_not_restaurant_memory",
    };
  }

  if (args.candidate.shouldRemember) {
    if (
      identity?.persistenceClass &&
      identity.persistenceClass !== "persistent_candidate"
    ) {
      const blockedMode =
        identity.persistenceClass === "verified_numeric_only"
          ? "food_cost_guarded"
          : identity.persistenceClass === "regulated_review"
            ? "regulated_review_only"
            : identity.persistenceClass === "external_only"
              ? "source_external_only"
              : "session_only";

      return {
        mode: blockedMode,
        allowPersistentWrite: false,
        reason: `memory_identity_blocks_persistent:${identity.kind}`,
      };
    }

    return {
      mode: "allow_persistent_candidate",
      allowPersistentWrite: true,
      reason: args.candidate.reason,
    };
  }

  if (item) {
    return {
      mode: "session_only",
      allowPersistentWrite: false,
      reason: `domain_working_memory:${item.domain}`,
    };
  }

  return {
    mode: "discard_noise",
    allowPersistentWrite: false,
    reason: "weak_memory_signal",
  };
}

function memoryLineFor(mode: NoraMemoryGovernanceMode) {
  switch (mode) {
    case "allow_persistent_candidate":
      return "La traccia puo diventare memoria operativa solo se passa anche il salvataggio verificato.";
    case "regulated_review_only":
      return "Tema regolato: resta presidio o materiale da verificare, non memoria stabile del locale.";
    case "source_external_only":
      return "Fonte esterna: resta riferimento esterno, non regola interna o abitudine del locale.";
    case "food_cost_guarded":
      return "Food cost: numeri e margini diventano memoria solo con dati reali e verificati.";
    case "session_only":
      return "Usa questa traccia solo nella conversazione corrente.";
    case "discard_noise":
    default:
      return "Non salvare: segnale troppo debole o rumoroso.";
  }
}

function visibleBoundaryLineFor(mode: NoraMemoryGovernanceMode) {
  switch (mode) {
    case "allow_persistent_candidate":
      return "Parla di memoria salvata solo se il sistema conferma davvero il salvataggio; vale anche per correzioni di tono, stile e procedura.";
    case "regulated_review_only":
      return "Non dire che e una regola del locale: indica cosa va verificato.";
    case "source_external_only":
      return "Se citi il web, trattalo come fonte esterna dichiarata.";
    case "food_cost_guarded":
      return "Non trasformare stime o formule in dati storici del ristorante.";
    case "session_only":
      return "Puoi continuare il discorso, ma non dire che lo ricorderai in futuro.";
    case "discard_noise":
    default:
      return "Non annunciare memoria o apprendimento.";
  }
}

function buildPromptBlock(governance: Omit<NoraMemoryGovernance, "promptBlock">) {
  return [
    "NORA_MEMORY_GOVERNANCE_V1",
    `- mode: ${governance.mode}`,
    `- memory_identity: ${governance.memoryIdentityKind}`,
    `- memory_identity_class: ${governance.memoryIdentityClass}`,
    `- persistent_write: ${governance.allowPersistentWrite ? "allowed" : "blocked"}`,
    `- reason: ${governance.reason}`,
    `- Memoria: ${governance.memoryLine}`,
    `- Confine visibile: ${governance.visibleBoundaryLine}`,
    "- Regola: Nora non deve dire che ha salvato o imparato qualcosa se non c'e conferma verificata dal sistema.",
    "- Fonti esterne, normative, food cost senza dati e segnali deboli non diventano memoria stabile del locale.",
  ].join("\n");
}

export function buildNoraMemoryGovernance(args: {
  domainWorkingMemory?: NoraDomainWorkingMemoryDecision | null;
  memoryIdentity?: NoraMemoryIdentity | null;
  correctionCapture?: NoraCorrectionCapture | null;
  candidate: NoraPersistentOperationalMemoryCandidate;
}): NoraMemoryGovernance {
  const resolved = resolveMode(args);
  const memoryIdentityKind = args.memoryIdentity?.kind || "discardable_noise";
  const memoryIdentityClass = args.memoryIdentity?.persistenceClass || "discard";
  const governanceWithoutPrompt: Omit<NoraMemoryGovernance, "promptBlock"> = {
    shouldUse: true,
    version: "N.memory.governance.1",
    mode: resolved.mode,
    allowPersistentWrite: resolved.allowPersistentWrite,
    reason: resolved.reason,
    memoryIdentityKind,
    memoryIdentityClass,
    memoryLine: memoryLineFor(resolved.mode),
    visibleBoundaryLine: visibleBoundaryLineFor(resolved.mode),
    summary: `memory_governance:${resolved.mode}:${memoryIdentityKind}:${resolved.reason}`,
  };

  return {
    ...governanceWithoutPrompt,
    promptBlock: buildPromptBlock(governanceWithoutPrompt),
  };
}

export function applyNoraMemoryGovernanceToPersistentCandidate(args: {
  candidate: NoraPersistentOperationalMemoryCandidate;
  governance: NoraMemoryGovernance;
}): NoraPersistentOperationalMemoryCandidate {
  if (!args.candidate.shouldRemember || args.governance.allowPersistentWrite) {
    return args.candidate;
  }

  return buildBlockedCandidate(args);
}
