import type { MemoryContextItem } from "./assistant_memory_context";
import type {
  NoraRecentInterlocutorReuseMeta,
} from "./assistant_interlocutor_memory";
import type {
  NoraInterlocutorAdaptation,
} from "./assistant_interlocutor_adaptation";
import type {
  RestaurantStandardsContext,
} from "./assistant_restaurant_standards_context";

export function buildInterlocutorMeta(
  adaptation: NoraInterlocutorAdaptation | null | undefined,
  recentMemory?: {
    lastRoleGuess?: string | null;
    lastPressureLevel?: string | null;
    lastEmotionalState?: string | null;
    lastGuidanceStyle?: string | null;
    updatedAt?: number;
  } | null,
  recentMemoryBias?: NoraRecentInterlocutorReuseMeta | null,
) {
  if (!adaptation) return null;

  return {
    roleGuess: adaptation.roleGuess,
    pressureLevel: adaptation.pressureLevel,
    emotionalState: adaptation.emotionalState,
    guidanceStyle: adaptation.guidanceStyle,
    shouldDeEscalate: adaptation.shouldDeEscalate,
    shouldBeMoreDirective: adaptation.shouldBeMoreDirective,
    shouldAnticipateRisks: adaptation.shouldAnticipateRisks,
    shouldKeepItShort: adaptation.shouldKeepItShort,
    adaptationSummary: adaptation.adaptationSummary,
    recentMemoryBias: recentMemoryBias
      ? {
          reused: !!recentMemoryBias.reused,
          confidence: recentMemoryBias.confidence || "low",
          reason: recentMemoryBias.reason || "not_reused",
          ageMs:
            typeof recentMemoryBias.ageMs === "number"
              ? recentMemoryBias.ageMs
              : null,
          sameSession: !!recentMemoryBias.sameSession,
          degraded: !!recentMemoryBias.degraded,
        }
      : adaptation.recentMemoryBias
        ? {
            reused: !!adaptation.recentMemoryBias.reused,
            confidence: adaptation.recentMemoryBias.confidence || "low",
            reason: adaptation.recentMemoryBias.reason || "not_reused",
            ageMs:
              typeof adaptation.recentMemoryBias.ageMs === "number"
                ? adaptation.recentMemoryBias.ageMs
                : null,
            sameSession: !!adaptation.recentMemoryBias.sameSession,
            degraded: !!adaptation.recentMemoryBias.degraded,
          }
        : null,
    recentMemory: recentMemory
      ? {
          lastRoleGuess: recentMemory.lastRoleGuess || null,
          lastPressureLevel: recentMemory.lastPressureLevel || null,
          lastEmotionalState: recentMemory.lastEmotionalState || null,
          lastGuidanceStyle: recentMemory.lastGuidanceStyle || null,
          updatedAt: recentMemory.updatedAt || null,
        }
      : null,
  };
}

export function buildRestaurantStandardsMeta(
  context: RestaurantStandardsContext | null | undefined,
) {
  if (!context) return null;

  return {
    used: !!context.hasStandards,
    enabled: !!context.enabled,
    confidence: context.confidence || "low",
    sourceCount:
      typeof context.sourceCount === "number" ? context.sourceCount : 0,
    typedSourceCount:
      typeof context.typedSourceCount === "number"
        ? context.typedSourceCount
        : 0,
    dominantType: context.dominantType || null,
    topTypes: Array.isArray(context.topTypes)
      ? context.topTypes.slice(0, 3)
      : [],
    sourceLabels: Array.isArray(context.sourceLabels)
      ? context.sourceLabels.slice(0, 8)
      : [],
    tenantConstitution: context.tenantConstitution
      ? {
          used: !!context.tenantConstitution.used,
          reason: context.tenantConstitution.reason || "not_loaded",
          constitutionId: context.tenantConstitution.constitutionId || null,
          version:
            typeof context.tenantConstitution.version === "number"
              ? context.tenantConstitution.version
              : null,
          itemCount:
            typeof context.tenantConstitution.itemCount === "number"
              ? context.tenantConstitution.itemCount
              : 0,
          blockingCount:
            typeof context.tenantConstitution.blockingCount === "number"
              ? context.tenantConstitution.blockingCount
              : 0,
          importantCount:
            typeof context.tenantConstitution.importantCount === "number"
              ? context.tenantConstitution.importantCount
              : 0,
          areas: Array.isArray(context.tenantConstitution.areas)
            ? context.tenantConstitution.areas.slice(0, 8)
            : [],
        }
      : null,
  };
}

export function buildMemoryContinuityPromptBlock(
  lane: string | null | undefined,
  items: MemoryContextItem[] | null | undefined,
) {
  if (lane !== "memory_continuity_reply" || !Array.isArray(items) || !items.length) {
    return "";
  }

  const leads = items
    .slice(0, 2)
    .map((item) => {
      const kind = String(item.kind || "").trim() || "memory";
      const date =
        typeof item.service_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.service_date)
          ? item.service_date.slice(5)
          : "";
      const title = String(item.title || "").trim();
      const summary = String(item.summary || "").trim();
      const merged =
        title && summary && title.toLowerCase() !== summary.toLowerCase()
          ? `${title} - ${summary}`
          : title || summary;
      const compact = merged.replace(/\s+/g, " ").trim();
      if (!compact) return "";
      return `- ${[kind, date, compact].filter(Boolean).join(": ")}`;
    })
    .filter(Boolean);

  if (!leads.length) return "";

  return [
    "MEMORY_CONTINUITY_FOCUS",
    "- Parti dal fatto recente piu utile prima di allargarti.",
    "- Se la memoria basta, proponi subito il prossimo passo operativo coerente.",
    "- Se dalla memoria emerge un filo aperto che pesa anche dopo, dillo in modo concreto.",
    "- Se serve, chiudi con cosa conviene ricordare per il turno dopo o per il prossimo passaggio operativo.",
    ...leads,
  ].join("\n");
}
