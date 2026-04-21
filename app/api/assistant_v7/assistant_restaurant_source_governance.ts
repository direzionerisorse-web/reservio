import type { DocsAssistSource } from "./assistant_docs_context";
import { detectNoraRestaurantRegulatedTopics } from "./assistant_restaurant_regulated_topics";
import type { RestaurantStandardsContext } from "./assistant_restaurant_standards_context";

export type NoraRestaurantSourceGovernanceMode =
  | "off"
  | "stable_practice"
  | "tenant_procedure"
  | "source_required"
  | "source_backed";

export type NoraRestaurantSourceGovernance = {
  shouldUse: boolean;
  mode: NoraRestaurantSourceGovernanceMode;
  reason: string;
  regulatedRequest: boolean;
  regulatedTopicLabels: string[];
  sourceBacked: boolean;
  sourceCount: number;
  sourceLabels: string[];
  promptBlock: string;
};

type BuildNoraRestaurantSourceGovernanceArgs = {
  userMessage: string;
  restaurantOperationsKnowledgeUsed?: boolean;
  tenantRestaurantConvergenceUsed?: boolean;
  restaurantStandardsContext?: RestaurantStandardsContext | null;
  docsSources?: DocsAssistSource[] | null;
};

function normalizeText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function compactLine(value: unknown, maxChars = 140): string {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(0, maxChars - 1)).trim()}…`;
}

function isRestaurantKnowledgeRequest(message: string): boolean {
  const normalized = normalizeText(message);

  return [
    "ristorazione",
    "ristorante",
    "locale",
    "cucina",
    "sala",
    "servizio",
    "menu",
    "food cost",
    "margine",
    "scorte",
    "riordino",
    "staff",
    "turno",
    "evento",
    "delivery",
    "asporto",
    "reputazione",
    "recensione",
    "haccp",
    "allergeni",
    "allergene",
    "intolleranza",
    "tracciabilita",
    "scadenza",
  ].some((hint) => normalized.includes(normalizeText(hint)));
}

function sourceLabel(source: DocsAssistSource): string {
  const scope = source.scope === "tenant" ? "tenant" : "global";
  const title = compactLine(source.title || "Documento", 70);
  const section = compactLine(source.section || "Sezione", 70);
  const version = Number(source.version || 1) || 1;

  return `${scope}: ${title} / ${section} v${version}`;
}

function pickSourceLabels(
  sources: DocsAssistSource[] | null | undefined,
): string[] {
  if (!Array.isArray(sources) || sources.length === 0) return [];

  return sources.map(sourceLabel).filter(Boolean).slice(0, 6);
}

export function buildNoraRestaurantSourceGovernance(
  args: BuildNoraRestaurantSourceGovernanceArgs,
): NoraRestaurantSourceGovernance {
  const sourceLabels = pickSourceLabels(args.docsSources);
  const sourceBacked = sourceLabels.length > 0;
  const hasStandards = !!args.restaurantStandardsContext?.hasStandards;
  const regulatedTopicDetection = detectNoraRestaurantRegulatedTopics(
    args.userMessage,
  );
  const regulatedRequest = regulatedTopicDetection.detected;
  const restaurantKnowledgeRequest =
    !!args.restaurantOperationsKnowledgeUsed ||
    !!args.tenantRestaurantConvergenceUsed ||
    isRestaurantKnowledgeRequest(args.userMessage);

  const shouldUse =
    restaurantKnowledgeRequest ||
    regulatedRequest ||
    hasStandards ||
    sourceBacked;

  if (!shouldUse) {
    return {
      shouldUse: false,
      mode: "off",
      reason: "no_restaurant_source_governance_needed",
      regulatedRequest: false,
      regulatedTopicLabels: [],
      sourceBacked: false,
      sourceCount: 0,
      sourceLabels: [],
      promptBlock: "",
    };
  }

  const mode: NoraRestaurantSourceGovernanceMode = sourceBacked
    ? "source_backed"
    : regulatedRequest
      ? "source_required"
      : hasStandards
        ? "tenant_procedure"
        : "stable_practice";

  const reason =
    mode === "source_backed"
      ? "docs_sources_available"
      : mode === "source_required"
        ? "regulated_or_legal_topic_without_source"
        : mode === "tenant_procedure"
          ? "tenant_standards_available"
          : "stable_restaurant_practice_only";

  const promptBlock = [
    "NORA_RESTAURANT_SOURCE_GOVERNANCE",
    `- mode: ${mode}`,
    `- reason: ${reason}`,
    `- regulated_request: ${regulatedRequest ? "yes" : "no"}`,
    `- regulated_topics: ${
      regulatedTopicDetection.labels.length
        ? regulatedTopicDetection.labels.join(", ")
        : "none"
    }`,
    `- source_backed: ${sourceBacked ? "yes" : "no"}`,
    "- Scopo: distinguere cosa Nora puo trattare come mestiere ristorativo stabile, cosa richiede standard/procedure del locale e cosa richiede fonte normativa o documentale.",
    "- Mestiere stabile: puoi usarlo per ragionare su servizio, cucina, pass, scorte, staff, menu, margini e reputazione, senza presentarlo come legge o procedura ufficiale.",
    "- Procedura tenant: usa solo standard, memoria o documenti del locale; se mancano, chiedi/verifica invece di inventare.",
    "- Normativa/HACCP/CCNL/privacy/obblighi: se non hai una fonte nel payload o una procedura tenant esplicita, resta prudente e di' che va verificato con fonte ufficiale o responsabile.",
    "- Non citare fonti che non sono nel payload. Non dire 'secondo la normativa' se non c'e una fonte normativa caricata.",
    "- Quando rispondi senza fonte su temi regolati, puoi dare solo una cornice operativa prudente: bloccare il rischio, verificare, coinvolgere responsabile, registrare controllo.",
    "- Quando ci sono fonti, usale come base e conserva la gerarchia tenant-safe: tenant > globale; procedura locale > sapere generale.",
    sourceLabels.length
      ? "FONTI_DISPONIBILI:\n" +
        sourceLabels.map((label) => `- ${label}`).join("\n")
      : "FONTI_DISPONIBILI:\n- Nessuna fonte documentale disponibile nel payload per questa risposta.",
  ].join("\n");

  return {
    shouldUse: true,
    mode,
    reason,
    regulatedRequest,
    regulatedTopicLabels: regulatedTopicDetection.labels,
    sourceBacked,
    sourceCount: sourceLabels.length,
    sourceLabels,
    promptBlock,
  };
}
