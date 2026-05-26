
import type { ParsedIntent } from "./2_nlp_and_parsing";
import type { NoraBrainDecision } from "./assistant_brain_core";
import type { DocsAssistSource } from "./assistant_docs_context";
import type { DirectorContextSnapshot } from "./assistant_director_context";
import type { MemoryContextItem } from "./assistant_memory_context";
import type { AssistantUiContext } from "./assistant_nora_prompt";
import type { NoraOperationalSignals } from "./assistant_operational_signals";
import type { OperationalKnowledgePriority } from "./assistant_operational_priority";
import type { OperationalResponseLaneDecision } from "./assistant_operational_response_lane";
import type { RagChunk } from "./assistant_rag_runtime";
import type { TodayOperationalStatus } from "./assistant_today_status";
import type { RagGateDecision } from "./assistant_routing";

import {
  fetchDocsAssistContext,
  shouldUseDocsAssist,
} from "./assistant_docs_context";
import {
  buildDirectorContextText,
  fetchDirectorContextSoft,
  getDirectorContextDate,
} from "./assistant_director_context";
import {
  fetchMemoryContextSoft,
  splitMemoryContext,
} from "./assistant_memory_context";
import {
  sanitizeUiContext,
} from "./assistant_ui_context";
import {
  isOperationalLocalIntent,
  isProceduralIntent,
  shouldUseDirectorContext,
} from "./assistant_operational_context";
import {
  buildOperationalSignalsFromTodayStatus,
} from "./assistant_operational_signals";
import {
  resolveOperationalKnowledgePriority,
} from "./assistant_operational_priority";
import {
  buildOperationalResponseLanePromptDirective,
  decideOperationalResponseLane,
  isStrongOperationalFlowType,
} from "./assistant_operational_response_lane";
import {
  fetchRagContext,
} from "./assistant_rag_runtime";
import {
  getTodayOperationalStatus,
} from "./assistant_today_status";
import {
  buildContextSufficiencyScore,
  computeTodayContextDensity,
  decideKnowledgeRouting,
} from "./assistant_routing";

export type UnifiedTutorContext = {
  ragContextText: string;
  ragChunks: RagChunk[];
  docsContextText: string;
  operationalPriority: OperationalKnowledgePriority;
  operationalPriorityReason: string;
  docsSources: DocsAssistSource[];
  directorSnapshot: DirectorContextSnapshot | null;
  directorContextText: string;
  directorContextUsed: boolean;
  directorContextDate: string | null;
  todayStatus: TodayOperationalStatus | null;
  todayStatusUsed: boolean;
  operationalSignals: NoraOperationalSignals | null;
  operationalSignalsUsed: boolean;
  memoryContextItems: MemoryContextItem[];
  memoryContextText: string;
  memoryContextUsed: boolean;
  noraStyleMemoryText: string;
  noraLocalPreferencesText: string;
  noraRecentCorrectionsText: string;
  noraStyleMemoryItems: MemoryContextItem[];
  noraLocalPreferenceItems: MemoryContextItem[];
  noraRecentCorrectionItems: MemoryContextItem[];
  memoryRecallRankSummary: string;
  memoryDayContextItems: MemoryContextItem[];
  memoryDayContextText: string;
  memoryDayContextUsed: boolean;
  routingDecision: RagGateDecision;
  contextSufficiencyScore: number;
  ragAttempted: boolean;
  ragUsed: boolean;
  ragSkippedReason: string | null;
  docsAttempted: boolean;
  docsUsed: boolean;
  responseLaneDecision: OperationalResponseLaneDecision;
  responseLanePromptDirective: string;
};

function getLocalISODate(d: Date = new Date()): string {
  const tzOffsetMs = d.getTimezoneOffset() * 60_000;
  const local = new Date(d.getTime() - tzOffsetMs);
  return local.toISOString().slice(0, 10);
}

export async function fetchUnifiedTutorContext(opts: {
  userMessage: string;
  parsed: ParsedIntent;
  restaurantId?: string | null;
  uiContext?: AssistantUiContext | null;
  includeTodayStatus?: boolean;
  activeFlowType?: string | null;
  operationalSituationalQuestion?: boolean;
  brainDecision?: NoraBrainDecision | null;
  createEmbedding: (input: string) => Promise<number[] | null>;
}): Promise<UnifiedTutorContext> {
  const restaurantId = opts.restaurantId ?? null;
  const uiContext = sanitizeUiContext(opts.uiContext ?? null);

  const operationalPriorityDecision = opts.brainDecision?.operationalPriority
    ? {
        priority: opts.brainDecision.operationalPriority,
        reason: `brain_core_${opts.brainDecision.decisionType}`,
      }
    : resolveOperationalKnowledgePriority({
        parsed: opts.parsed,
        userMessage: opts.userMessage,
        uiContext,
      });

  const docsAttempted =
    operationalPriorityDecision.priority === "docs_last_resort"
      ? shouldUseDocsAssist(opts.userMessage, opts.parsed, uiContext)
      : false;

  const useDirectorContextProbe =
    operationalPriorityDecision.priority === "director_first"
      ? true
      : shouldUseDirectorContext(opts.userMessage, opts.parsed, uiContext);

  const directorContextDate = useDirectorContextProbe
    ? getDirectorContextDate(uiContext)
    : null;

  const shouldLoadTodayStatus =
    opts.includeTodayStatus === true ||
    opts.operationalSituationalQuestion === true ||
    opts.brainDecision?.shouldPreferOperationalReply === true;

  const memoryServiceDate = directorContextDate || getLocalISODate();

  const [docsAssist, directorSnapshot, todayStatus, memoryItems] =
    await Promise.all([
      docsAttempted
        ? fetchDocsAssistContext({
            question: opts.userMessage,
            restaurantId,
            uiContext,
          })
        : Promise.resolve({
            contextText: "",
            sources: [] as DocsAssistSource[],
          }),
      useDirectorContextProbe && restaurantId && directorContextDate
        ? fetchDirectorContextSoft({
            restaurantId,
            serviceDate: directorContextDate,
            horizonMinutes: 120,
          })
        : Promise.resolve(null),
      shouldLoadTodayStatus
        ? getTodayOperationalStatus(restaurantId)
        : Promise.resolve(null),
      restaurantId
        ? fetchMemoryContextSoft({
            restaurantId,
            serviceDate: memoryServiceDate,
          })
        : Promise.resolve([] as MemoryContextItem[]),
    ]);

  const directorContextText = buildDirectorContextText(directorSnapshot);
  const directorContextUsed = directorContextText.trim().length > 0;

  const operationalSignals = buildOperationalSignalsFromTodayStatus(todayStatus);
  const operationalSignalsUsed = !!operationalSignals;

  const memoryContextSplit = splitMemoryContext(memoryItems, {
    userMessage: opts.userMessage,
    referenceServiceDate: memoryServiceDate,
  });
  const memoryContextText = memoryContextSplit.continuityText;
  const memoryContextUsed = memoryContextText.trim().length > 0;
  const memoryDayContextText = memoryContextSplit.operationalDayText;
  const memoryDayContextUsed = memoryDayContextText.trim().length > 0;

  const docsContextText = docsAssist.contextText || "";
  const docsUsed = docsContextText.trim().length > 0;

  const hasPageContext =
    !!String(uiContext?.pageKey || "").trim() ||
    !!String(uiContext?.moduleKey || "").trim() ||
    !!String(uiContext?.pathname || "").trim();

  const todayContextDensity = computeTodayContextDensity(todayStatus);

  const isOperationalLocal = isOperationalLocalIntent(
    opts.parsed,
    opts.userMessage,
    uiContext,
  );
  const isProcedural = isProceduralIntent(
    opts.parsed,
    opts.userMessage,
    uiContext,
  );

  const contextSufficiencyScore = buildContextSufficiencyScore({
    hasPageContext,
    hasTodayContext: !!todayStatus,
    hasDirectorContext: directorContextUsed,
    hasMemoryContext: memoryContextUsed,
    hasDocsCandidates: docsUsed,
    isOperationalLocal,
    isProcedural,
  });

  let routingDecision = decideKnowledgeRouting({
    message: opts.userMessage,
    pageKey: uiContext?.pageKey || null,
    moduleKey: uiContext?.moduleKey || null,
    parsedIntent: opts.parsed,
    hasDirectorContext: directorContextUsed,
    hasMemoryContext: memoryContextUsed,
    hasDocsCandidates: docsUsed,
    todayContextDensity,
  });

  const responseLaneDecision = decideOperationalResponseLane({
    hasStrongActiveFlow: isStrongOperationalFlowType(opts.activeFlowType),
    hasOperationalSituationalQuestion:
      opts.operationalSituationalQuestion === true,
    operationalPriority: operationalPriorityDecision.priority,
    hasLocalOperationalContext: isOperationalLocal,
    hasDirectorContext: directorContextUsed,
    hasMemoryContext: memoryContextUsed,
    hasDocsContext: docsUsed,
    hasPageContext: Boolean(uiContext?.pageKey),
    hasModuleContext: Boolean(uiContext?.moduleKey),
    pathname: uiContext?.pathname ?? null,
  });

  const responseLanePromptDirective =
    buildOperationalResponseLanePromptDirective(responseLaneDecision);

  const shouldPreferLocalOverRag =
    responseLaneDecision.lane === "local_operational_reply" &&
    hasPageContext &&
    isOperationalLocal &&
    contextSufficiencyScore >= 0.55;

  const shouldPreferDirectorOverRag =
    responseLaneDecision.lane === "director_operational_reply" &&
    directorContextUsed;

  const shouldPreferMemoryOverRag =
    responseLaneDecision.lane === "memory_continuity_reply" &&
    memoryContextUsed;

  if (
    shouldPreferLocalOverRag ||
    shouldPreferDirectorOverRag ||
    shouldPreferMemoryOverRag
  ) {
    routingDecision = {
      ...routingDecision,
      useRag: false,
      reason: routingDecision.reason,
    };
  }

  let ragContextText = "";
  let ragChunks: RagChunk[] = [];
  let ragAttempted = false;
  let ragUsed = false;
  let ragSkippedReason: string | null = null;

  if (routingDecision.useRag) {
    ragAttempted = true;

    const ragResult = await fetchRagContext({
      query: opts.userMessage,
      restaurantId,
      createEmbedding: opts.createEmbedding,
    });

    ragContextText = ragResult.contextText || "";
    ragChunks = ragResult.chunks || [];
    ragUsed = ragChunks.length > 0 && ragContextText.trim().length > 0;

    if (!ragUsed) {
      ragSkippedReason = "rag_empty";
    }
  } else {
    ragSkippedReason = routingDecision.reason;
  }

  return {
    ragContextText,
    ragChunks,
    docsContextText,
    docsSources: docsAssist.sources || [],
    directorSnapshot,
    directorContextText,
    directorContextUsed,
    directorContextDate,
    todayStatus,
    todayStatusUsed: !!todayStatus,
    operationalSignals,
    operationalSignalsUsed,
    memoryContextItems: memoryContextSplit.continuityItems,
    memoryContextText,
    memoryContextUsed,
    noraStyleMemoryText: memoryContextSplit.noraStyleMemoryText,
    noraLocalPreferencesText: memoryContextSplit.noraLocalPreferencesText,
    noraRecentCorrectionsText: memoryContextSplit.noraRecentCorrectionsText,
    noraStyleMemoryItems: memoryContextSplit.noraStyleItems,
    noraLocalPreferenceItems: memoryContextSplit.noraLocalPreferenceItems,
    noraRecentCorrectionItems: memoryContextSplit.noraRecentCorrectionItems,
    memoryRecallRankSummary: memoryContextSplit.recallRankSummary,
    memoryDayContextItems: memoryContextSplit.operationalDayItems,
    memoryDayContextText,
    memoryDayContextUsed,
    operationalPriority: operationalPriorityDecision.priority,
    operationalPriorityReason: operationalPriorityDecision.reason,
    routingDecision,
    contextSufficiencyScore,
    ragAttempted,
    ragUsed,
    ragSkippedReason,
    docsAttempted,
    docsUsed,
    responseLaneDecision,
    responseLanePromptDirective,
  };
}
