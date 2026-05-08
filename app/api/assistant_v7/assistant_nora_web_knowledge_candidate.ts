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

type NoraWebKnowledgeCandidateReviewStatus =
  | "candidate"
  | "reviewed"
  | "rejected"
  | "superseded";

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
  seen_count: number;
};

type ExistingKnowledgeCandidateRow = {
  candidate_key: string;
  review_status: NoraWebKnowledgeCandidateReviewStatus | null;
  seen_count: number | null;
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

function readDbData(value: unknown): unknown {
  const record = readRecord(value);
  return record?.data ?? null;
}

function normalizeReviewStatus(
  value: unknown,
): NoraWebKnowledgeCandidateReviewStatus | null {
  const raw = compactText(value, 40).toLowerCase();

  if (
    raw === "candidate" ||
    raw === "reviewed" ||
    raw === "rejected" ||
    raw === "superseded"
  ) {
    return raw;
  }

  return null;
}

function asSafeInteger(value: unknown, fallback = 0) {
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) return fallback;
  return Math.max(0, Math.floor(numberValue));
}

function readExistingKnowledgeCandidateRow(
  value: unknown,
): ExistingKnowledgeCandidateRow | null {
  const record = readRecord(value);
  if (!record) return null;

  const candidateKey = compactText(record.candidate_key, 120);
  if (!candidateKey) return null;

  return {
    candidate_key: candidateKey,
    review_status: normalizeReviewStatus(record.review_status),
    seen_count: asSafeInteger(record.seen_count, 0),
  };
}

function isHumanReviewedStatus(
  status: NoraWebKnowledgeCandidateReviewStatus | null,
) {
  return status === "reviewed" || status === "rejected" || status === "superseded";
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
    seen_count: 1,
  };
}

async function readExistingCandidate(args: {
  admin: NoraWebKnowledgeCandidateDbClient;
  candidateKey: string;
}): Promise<{
  row: ExistingKnowledgeCandidateRow | null;
  error: string | null;
}> {
  const table = args.admin.from("nora_web_knowledge_candidates");
  const selected = callMethod(
    table,
    "select",
    "candidate_key,review_status,seen_count",
  );
  const filtered = callMethod(selected, "eq", "candidate_key", args.candidateKey);
  const limited = callMethod(filtered, "limit", 1);
  const result = await callMethod(limited, "maybeSingle");
  const error = readDbError(result);

  if (error) {
    return {
      row: null,
      error,
    };
  }

  return {
    row: readExistingKnowledgeCandidateRow(readDbData(result)),
    error: null,
  };
}

async function updateExistingCandidateSeenCount(args: {
  admin: NoraWebKnowledgeCandidateDbClient;
  candidateKey: string;
  seenCount: number;
}): Promise<string | null> {
  const now = new Date().toISOString();
  const table = args.admin.from("nora_web_knowledge_candidates");
  const updated = callMethod(table, "update", {
    last_seen_at: now,
    updated_at: now,
    seen_count: args.seenCount + 1,
  });
  const filtered = callMethod(updated, "eq", "candidate_key", args.candidateKey);
  const selected = callMethod(filtered, "select", "candidate_key");
  const result = await callMethod(selected, "maybeSingle");

  return readDbError(result);
}

async function updateCandidatePayload(args: {
  admin: NoraWebKnowledgeCandidateDbClient;
  payload: NoraWebKnowledgeCandidatePayload;
  seenCount: number;
}): Promise<string | null> {
  const table = args.admin.from("nora_web_knowledge_candidates");
  const updated = callMethod(table, "update", {
    cache_key: args.payload.cache_key,
    topic: args.payload.topic,
    policy_domain: args.payload.policy_domain,
    policy_lane: args.payload.policy_lane,
    risk_level: args.payload.risk_level,
    candidate_kind: args.payload.candidate_kind,
    title: args.payload.title,
    summary: args.payload.summary,
    source_count: args.payload.source_count,
    source_urls: args.payload.source_urls,
    source_titles: args.payload.source_titles,
    source_payload: args.payload.source_payload,
    review_status: "candidate",
    updated_at: args.payload.updated_at,
    last_seen_at: args.payload.last_seen_at,
    seen_count: args.seenCount + 1,
  });
  const filtered = callMethod(
    updated,
    "eq",
    "candidate_key",
    args.payload.candidate_key,
  );
  const selected = callMethod(filtered, "select", "candidate_key");
  const result = await callMethod(selected, "maybeSingle");

  return readDbError(result);
}

async function insertCandidatePayload(args: {
  admin: NoraWebKnowledgeCandidateDbClient;
  payload: NoraWebKnowledgeCandidatePayload;
}): Promise<string | null> {
  const table = args.admin.from("nora_web_knowledge_candidates");
  const inserted = callMethod(table, "insert", args.payload);
  const selected = callMethod(inserted, "select", "candidate_key");
  const result = await callMethod(selected, "maybeSingle");

  return readDbError(result);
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
    const existing = await readExistingCandidate({
      admin: args.admin,
      candidateKey: payload.candidate_key,
    });

    if (existing.error) {
      return {
        status: "failed",
        candidateKey: payload.candidate_key,
        reason: `candidate_lookup_failed:${existing.error}`,
      };
    }

    if (existing.row && isHumanReviewedStatus(existing.row.review_status)) {
      const seenUpdateError = await updateExistingCandidateSeenCount({
        admin: args.admin,
        candidateKey: payload.candidate_key,
        seenCount: existing.row.seen_count ?? 0,
      });

      if (seenUpdateError) {
        return {
          status: "failed",
          candidateKey: payload.candidate_key,
          reason: `candidate_seen_update_failed:${seenUpdateError}`,
        };
      }

      return {
        status: "skipped",
        candidateKey: payload.candidate_key,
        reason: `candidate_review_locked:${existing.row.review_status}`,
      };
    }

    if (existing.row) {
      const updateError = await updateCandidatePayload({
        admin: args.admin,
        payload,
        seenCount: existing.row.seen_count ?? 0,
      });

      if (updateError) {
        return {
          status: "failed",
          candidateKey: payload.candidate_key,
          reason: `candidate_update_failed:${updateError}`,
        };
      }

      return {
        status: "saved",
        candidateKey: payload.candidate_key,
        reason: "web_knowledge_candidate_updated",
      };
    }

    const insertError = await insertCandidatePayload({
      admin: args.admin,
      payload,
    });

    if (insertError) {
      return {
        status: "failed",
        candidateKey: payload.candidate_key,
        reason: `candidate_insert_failed:${insertError}`,
      };
    }

    return {
      status: "saved",
      candidateKey: payload.candidate_key,
      reason: "web_knowledge_candidate_inserted",
    };
  } catch {
    return {
      status: "failed",
      candidateKey: payload.candidate_key,
      reason: "candidate_write_failed",
    };
  }
}