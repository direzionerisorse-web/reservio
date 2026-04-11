import type { OperationalKnowledgePriority } from "./assistant_operational_priority";

export type OperationalResponseLane =
  | "local_operational_reply"
  | "director_operational_reply"
  | "memory_continuity_reply"
  | "docs_help_reply"
  | "llm_general_reply";

export type OperationalResponseLaneReason =
  | "strong_active_flow"
  | "situational_question_overrides_active_flow"
  | "local_operational_priority"
  | "director_priority_with_context"
  | "memory_priority_with_context"
  | "docs_last_resort"
  | "local_context_available"
  | "director_context_available"
  | "memory_context_available"
  | "docs_context_available"
  | "fallback_general";

export type OperationalResponseLaneInput = {
  hasStrongActiveFlow: boolean;
  hasOperationalSituationalQuestion?: boolean;
  operationalPriority: OperationalKnowledgePriority | null | undefined;

  hasLocalOperationalContext?: boolean;
  hasDirectorContext?: boolean;
  hasMemoryContext?: boolean;
  hasDocsContext?: boolean;

  hasPageContext?: boolean;
  hasModuleContext?: boolean;
  pathname?: string | null;
};

export type OperationalResponseLaneDecision = {
  lane: OperationalResponseLane;
  reason: OperationalResponseLaneReason;
};

function hasRealLocalContext(input: OperationalResponseLaneInput) {
  return Boolean(
    input.hasLocalOperationalContext ||
      input.hasPageContext ||
      input.hasModuleContext,
  );
}

function hasStrongLocalOperationalContext(input: OperationalResponseLaneInput) {
  return Boolean(input.hasLocalOperationalContext);
}

export function isStrongOperationalFlowType(flowType?: string | null) {
  const v = String(flowType || "").trim().toLowerCase();

  return [
    "create_reservation",
    "confirm_reservation_update",
    "select_reservation_to_modify",
    "confirm_reservation_cancel",
    "select_reservation_to_cancel",
    "confirm_duplicate_reservation_create",
  ].includes(v);
}

export function decideOperationalResponseLane(
  input: OperationalResponseLaneInput,
): OperationalResponseLaneDecision {
  if (
    input.hasStrongActiveFlow &&
    !input.hasOperationalSituationalQuestion
  ) {
    return {
      lane: "llm_general_reply",
      reason: "strong_active_flow",
    };
  }

  const hasLocal = hasRealLocalContext(input);
  const hasStrongLocal = hasStrongLocalOperationalContext(input);
  const hasDirector = Boolean(input.hasDirectorContext);
  const hasMemory = Boolean(input.hasMemoryContext);
  const hasDocs = Boolean(input.hasDocsContext);

  if (input.hasStrongActiveFlow && input.hasOperationalSituationalQuestion) {
    if (hasDirector && input.operationalPriority === "director_first") {
      return {
        lane: "director_operational_reply",
        reason: "situational_question_overrides_active_flow",
      };
    }

    if (hasLocal) {
      return {
        lane: "local_operational_reply",
        reason: "situational_question_overrides_active_flow",
      };
    }
  }

  switch (input.operationalPriority) {
    case "local_operational":
      if (hasLocal) {
        return {
          lane: "local_operational_reply",
          reason: "local_operational_priority",
        };
      }
      break;

    case "director_first":
      if (hasDirector) {
        return {
          lane: "director_operational_reply",
          reason: "director_priority_with_context",
        };
      }
      if (hasLocal) {
        return {
          lane: "local_operational_reply",
          reason: "local_context_available",
        };
      }
      break;

    case "memory_first":
      if (hasMemory) {
        if (!hasStrongLocal) {
          return {
            lane: "memory_continuity_reply",
            reason: "memory_priority_with_context",
          };
        }
      }
      if (hasMemory && !hasLocal) {
        return {
          lane: "memory_continuity_reply",
          reason: "memory_priority_with_context",
        };
      }
      if (hasLocal) {
        return {
          lane: "local_operational_reply",
          reason: "local_context_available",
        };
      }
      break;

    case "docs_last_resort":
      if (hasLocal) {
        return {
          lane: "local_operational_reply",
          reason: "local_context_available",
        };
      }
      if (hasDirector) {
        return {
          lane: "director_operational_reply",
          reason: "director_context_available",
        };
      }
      if (hasMemory) {
        return {
          lane: "memory_continuity_reply",
          reason: "memory_context_available",
        };
      }
      if (hasDocs) {
        return {
          lane: "docs_help_reply",
          reason: "docs_last_resort",
        };
      }
      break;

    default:
      break;
  }

  if (hasLocal) {
    if (hasMemory && !hasStrongLocal) {
      return {
        lane: "memory_continuity_reply",
        reason: "memory_context_available",
      };
    }
    return {
      lane: "local_operational_reply",
      reason: "local_context_available",
    };
  }

  if (hasDirector) {
    return {
      lane: "director_operational_reply",
      reason: "director_context_available",
    };
  }

  if (hasMemory) {
    return {
      lane: "memory_continuity_reply",
      reason: "memory_context_available",
    };
  }

  if (hasDocs) {
    return {
      lane: "docs_help_reply",
      reason: "docs_context_available",
    };
  }

  return {
    lane: "llm_general_reply",
    reason: "fallback_general",
  };
}

export function buildOperationalResponseLanePromptDirective(
  decision: OperationalResponseLaneDecision,
) {
  const lines: string[] = [
    "OPERATIVE_RESPONSE_LANE",
    `- Lane: ${decision.lane}`,
    `- Reason: ${decision.reason}`,
    "- Rispondi in modo operativo, concreto e aderente al contesto reale del momento.",
    "- Dai priorità alla prossima azione utile e non all'esposizione generica.",
    "- Non inventare dati mancanti.",
    "- Non usare frasi universali astratte da chatbot generico.",
    "- Se il contesto reale basta, indica prima priorità concreta e poi prossima azione utile.",
  ];

  switch (decision.lane) {
    case "local_operational_reply":
      lines.push(
        "- Parti dal contesto locale della pagina o del modulo aperto.",
        "- Se il contesto locale basta, non allargarti a manuali o spiegazioni inutili.",
        "- Guida l'utente sulla prossima azione concreta nel modulo attuale.",
        "- Rispondi da caposervizio operativo, non da assistente generico.",
        "- Evita formule vaghe tipo 'garantire un'esperienza ottimale' o frasi da manuale.",
      );
      break;

    case "director_operational_reply":
      lines.push(
        "- Parti dai segnali Director e dalla situazione del servizio.",
        "- Metti in evidenza priorità operative, criticità e prossima azione consigliata.",
        "- Evita di scendere su manuali se il contesto Director è già sufficiente.",
        "- Rispondi con taglio regia servizio: prima cosa da presidiare, poi perché, poi cosa fare adesso.",
        "- Non usare copy motivazionale o astratta.",
      );
      break;

    case "memory_continuity_reply":
      lines.push(
        "- Mantieni continuità con il passato recente utile.",
        "- Non ripartire da zero se la memoria del giorno basta a proseguire bene.",
        "- Usa la memoria come continuità operativa, non come prova assoluta.",
        "- Non lasciare che il solo pathname o la sola pagina aperta schiaccino una continuità recente più utile.",
        "- Richiama prima il fatto recente piu utile e, se presente, il suo giorno.",
        "- Trasforma la memoria in prossimo passo concreto, non in riassunto storico.",
      );
      break;

    case "docs_help_reply":
      lines.push(
        "- Usa il contesto docs solo perché le altre corsie non bastano davvero.",
        "- Se citi procedure, tienile pratiche e orientate all'azione.",
        "- Non trasformare la risposta in manuale lungo o teorico.",
      );
      break;

    case "llm_general_reply":
    default:
      lines.push(
        "- Mantieni risposta utile, breve e situazionale.",
        "- Se mancano segnali forti, non fingere certezze operative.",
      );
      break;
  }

  return lines.join("\n");
}
