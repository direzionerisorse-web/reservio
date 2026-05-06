import type {
  NoraWebNeedDecision,
  NoraWebSourceMeta,
} from "./assistant_nora_web_context";

export type NoraWebKnowledgeCandidateStatus =
  | "off"
  | "skipped"
  | "saved"
  | "failed";

export type NoraWebKnowledgeCandidateWriteResult = {
  status: NoraWebKnowledgeCandidateStatus;
  candidateKey: string | null;
  reason: string;
};

export type NoraWebKnowledgeCandidateDbClient = {
  from(table: string): unknown;
};

type MethodRecord = Record<string, (...args: unknown[]) => unknown>;

type NoraWebKnowledgeCandidatePayload = {
  candidate_key: string;
  cache_key: string;
  topic: string;
  policy_domain: string;
  policy_lane: string;
  risk_level: string;
  candidate_kind: string;
  title: string;
  summary: string;
  source_count: number;
  source_urls: string[];
  source_titles: string[];
  source_payload: NoraWebSourceMeta[];
  review_status: "candidate";
  updated_at: string;
  last_seen_at: string;
};

function compactText(value: unknown, max = 500) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function normalizeText(value: unknown) {
  return compactText(value, 500)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stableHash(value: string) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}

function methodRecord(value: unknown): MethodRecord | null {
  if (!value || typeof value !== "object") return null;
  return value as MethodRecord;
}

function callMethod(
  value: unknown,
  methodName: string,
  ...args: unknown[]
): unknown {
  const record = methodRecord(value);
  const method = record?.[methodName];
  if (typeof method !== "function") return null;
  return Reflect.apply(method, value, args);
}

function readRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readDbError(value: unknown) {
  const record = readRecord(value);
  const error = readRecord(record?.error);
  return error ? compactText(error.message, 180) || "db_write_failed" : null;
}

function copySources(sources: NoraWebSourceMeta[]) {
  return sources
    .map((source) => ({
      title: compactText(source.title, 180),
      url: compactText(source.url, 500) || undefined,
      snippet: compactText(source.snippet, 700) || undefined,
      sourceType: source.sourceType,
      provider: compactText(source.provider, 80) || undefined,
    }))
    .filter((source) => source.title || source.url || source.snippet);
}

function candidateKindFor(decision: NoraWebNeedDecision) {
  if (decision.preferredSourceType === "official") {
    return "official_source_bundle";
  }

  if (decision.preferredSourceType === "hospitality_practice") {
    return "hospitality_practice_bundle";
  }

  if (decision.lane === "web_verify") {
    return "verification_source_bundle";
  }

  return "public_research_bundle";
}

function buildCandidatePayload(args: {
  cacheKey: string;
  decision: NoraWebNeedDecision;
  sources: NoraWebSourceMeta[];
}): NoraWebKnowledgeCandidatePayload | null {
  const sources = copySources(args.sources);
  if (!sources.length) return null;

  const topic = compactText(args.decision.query, 260);
  if (!topic) return null;

  const sourceUrls = sources
    .map((source) => compactText(source.url, 500))
    .filter(Boolean)
    .slice(0, 8);
  const sourceTitles = sources
    .map((source) => compactText(source.title, 180))
    .filter(Boolean)
    .slice(0, 8);
  const summary = sources
    .map((source) => compactText(source.snippet || source.title, 180))
    .filter(Boolean)
    .slice(0, 4)
    .join(" | ");
  const candidateKind = candidateKindFor(args.decision);
  const candidateKey = stableHash(
    [
      "nora-web-candidate",
      args.cacheKey,
      args.decision.domain,
      args.decision.lane,
      candidateKind,
      normalizeText(topic),
    ].join(":"),
  );
  const now = new Date().toISOString();

  return {
    candidate_key: candidateKey,
    cache_key: args.cacheKey,
    topic,
    policy_domain: args.decision.domain,
    policy_lane: args.decision.lane,
    risk_level: args.decision.riskLevel,
    candidate_kind: candidateKind,
    title: `Fonti esterne candidate: ${topic}`,
    summary: compactText(summary, 900),
    source_count: sources.length,
    source_urls: sourceUrls,
    source_titles: sourceTitles,
    source_payload: sources,
    review_status: "candidate",
    updated_at: now,
    last_seen_at: now,
  };
}

export async function writeNoraWebKnowledgeCandidateSoft(args: {
  admin?: NoraWebKnowledgeCandidateDbClient | null;
  cacheKey?: string | null;
  decision: NoraWebNeedDecision;
  sources: NoraWebSourceMeta[];
}): Promise<NoraWebKnowledgeCandidateWriteResult> {
  if (!args.admin) {
    return {
      status: "off",
      candidateKey: null,
      reason: "missing_supabase_admin",
    };
  }

  if (!args.cacheKey) {
    return {
      status: "skipped",
      candidateKey: null,
      reason: "missing_cache_key",
    };
  }

  const payload = buildCandidatePayload({
    cacheKey: args.cacheKey,
    decision: args.decision,
    sources: args.sources,
  });

  if (!payload) {
    return {
      status: "skipped",
      candidateKey: null,
      reason: "no_candidate_payload",
    };
  }

  try {
    const table = args.admin.from("nora_web_knowledge_candidates");
    const upserted = callMethod(table, "upsert", payload, {
      onConflict: "candidate_key",
    });
    const selected = callMethod(upserted, "select", "candidate_key");
    const result = await callMethod(selected, "maybeSingle");
    const error = readDbError(result);

    if (error) {
      return {
        status: "failed",
        candidateKey: payload.candidate_key,
        reason: `candidate_write_failed:${error}`,
      };
    }

    return {
      status: "saved",
      candidateKey: payload.candidate_key,
      reason: "web_knowledge_candidate_saved",
    };
  } catch {
    return {
      status: "failed",
      candidateKey: payload.candidate_key,
      reason: "candidate_write_failed",
    };
  }
}
