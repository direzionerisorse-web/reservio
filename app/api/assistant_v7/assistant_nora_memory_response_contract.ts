import type { MemoryContextItem } from "./assistant_memory_context";
import type { NoraMemoryAnswerInfluence } from "./assistant_nora_memory_answer_influence";

export type NoraMemoryResponseDomain =
  | "event_quote"
  | "customer_reply"
  | "service_order"
  | "staff"
  | "menu"
  | "food_cost"
  | "phone"
  | "general";

export type NoraMemoryResponseContract = {
  shouldUse: boolean;
  version: "N.nora.memory.response-contract.1";
  mode: "off" | "style_guard" | "local_guard" | "correction_guard" | "combined_guard";
  reason: string;
  domain: NoraMemoryResponseDomain;
  forbiddenPhrases: string[];
  memoryLines: string[];
  promptBlock: string;
  summary: string;
};

export type NoraMemoryResponseContractFinalAudit = {
  version: "N.nora.memory.response-contract.1";
  applied: boolean;
  reasons: string[];
  domain: NoraMemoryResponseDomain;
  forbiddenPhrasesRemoved: string[];
  finalAnswer: string;
  summary: string;
};

function compactText(value: unknown, max = 220) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function normalizeText(value: unknown) {
  return compactText(value, 1200)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function itemLine(item: MemoryContextItem) {
  const title = compactText(item.title, 90);
  const summary = compactText(item.summary || item.details, 160);
  if (title && summary && title.toLowerCase() !== summary.toLowerCase()) {
    return compactText(`${title} - ${summary}`, 220);
  }
  return title || summary;
}

function itemLines(items: MemoryContextItem[], limit: number) {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const item of items || []) {
    const line = itemLine(item);
    const key = normalizeText(line);
    if (!line || seen.has(key)) continue;
    seen.add(key);
    out.push(line);
    if (out.length >= limit) break;
  }

  return out;
}

function extractQuotedPhrases(text: string) {
  const phrases: string[] = [];
  const quoted = text.match(/["']([^"']{2,80})["']/g) || [];

  for (const q of quoted) {
    const cleaned = q.replace(/^["']|["']$/g, "").trim();
    if (cleaned) phrases.push(cleaned);
  }

  return phrases;
}

function extractForbiddenPhrases(items: MemoryContextItem[]) {
  const phrases: string[] = [];

  for (const item of items || []) {
    const raw = [item.title, item.summary, item.details]
      .filter(Boolean)
      .join(" ");
    const text = normalizeText(raw);

    if (!text) continue;
    phrases.push(...extractQuotedPhrases(raw));

    const direct = text.match(
      /(?:non dire|non usare|non aprire con|non iniziare con|evita di dire)\s+(.{2,60})/,
    );
    if (direct?.[1]) {
      phrases.push(
        direct[1]
          .replace(/[.,;:!?].*$/, "")
          .replace(/\bquando\b.*$/, "")
          .trim(),
      );
    }

    if (text.includes("non aprire con certo") || text.includes("non iniziare con certo")) {
      phrases.push("certo", "certamente");
    }
    if (text.includes("non usare termini tecnici") || text.includes("evita termini tecnici")) {
      phrases.push("payload", "runtime", "debug", "builder", "canonico");
    }
  }

  const seen = new Set<string>();
  return phrases
    .map((phrase) => compactText(phrase, 60))
    .filter((phrase) => phrase.length >= 2)
    .filter((phrase) => {
      const key = normalizeText(phrase);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);
}

function resolveDomain(userMessage: string): NoraMemoryResponseDomain {
  const text = normalizeText(userMessage);

  if (/\bfood\s*cost\b|margine|costo piatto|costo ricetta/.test(text)) {
    return "food_cost";
  }
  if (/preventiv|festa|evento|banchetto|compleanno|cerimonia/.test(text)) {
    return "event_quote";
  }
  if (/whatsapp|messaggio cliente|rispond.*cliente|scriv.*cliente/.test(text)) {
    return "customer_reply";
  }
  if (/ordine di servizio|consegna reparto|briefing/.test(text)) {
    return "service_order";
  }
  if (/staff|turni|squadra|camerier|reparto/.test(text)) {
    return "staff";
  }
  if (/menu|piatto|carta|allergen|prezzo/.test(text)) {
    return "menu";
  }
  if (/telefonat|chiamat|telefono|centralino/.test(text)) {
    return "phone";
  }

  return "general";
}

function resolveMode(args: {
  styleItems: MemoryContextItem[];
  localPreferenceItems: MemoryContextItem[];
  recentCorrectionItems: MemoryContextItem[];
}): NoraMemoryResponseContract["mode"] {
  const hasStyle = args.styleItems.length > 0;
  const hasLocal = args.localPreferenceItems.length > 0;
  const hasCorrection = args.recentCorrectionItems.length > 0;
  const count = [hasStyle, hasLocal, hasCorrection].filter(Boolean).length;

  if (!count) return "off";
  if (count > 1) return "combined_guard";
  if (hasCorrection) return "correction_guard";
  if (hasLocal) return "local_guard";
  return "style_guard";
}

function buildPromptBlock(contract: Omit<NoraMemoryResponseContract, "promptBlock">) {
  if (!contract.shouldUse) return "";

  const lines = [
    "NORA_MEMORY_RESPONSE_CONTRACT_V1",
    `- mode: ${contract.mode}`,
    `- domain_focus: ${contract.domain}`,
    "- Regola: le memorie del titolare devono cambiare la risposta visibile, non restare solo contesto.",
    "- Apri sul punto operativo chiesto dal ristoratore. Non cambiare binario verso teoria, food cost, manualistica o spiegazioni se non richieste.",
    "- Se il ristoratore chiede di fare/preparare/aprire/continuare, rispondi con: cosa faccio o preparo, cosa manca se manca, cosa resta da confermare.",
    "- Se c'e una correzione recente, applicala prima delle preferenze generiche.",
    "- Non nominare memoria, prompt, blocchi o regole tecniche nella risposta visibile.",
  ];

  if (contract.forbiddenPhrases.length) {
    lines.push("FRASI_DA_NON_USARE:");
    lines.push(...contract.forbiddenPhrases.map((phrase) => `- ${phrase}`));
  }

  if (contract.memoryLines.length) {
    lines.push("REGOLE_DEL_LOCALE_DA_APPLICARE:");
    lines.push(...contract.memoryLines.map((line) => `- ${line}`));
  }

  return lines.join("\n");
}

export function buildNoraMemoryResponseContract(args: {
  userMessage: string;
  styleItems?: MemoryContextItem[] | null;
  localPreferenceItems?: MemoryContextItem[] | null;
  recentCorrectionItems?: MemoryContextItem[] | null;
  answerInfluence?: NoraMemoryAnswerInfluence | null;
}): NoraMemoryResponseContract {
  const styleItems = args.styleItems || [];
  const localPreferenceItems = args.localPreferenceItems || [];
  const recentCorrectionItems = args.recentCorrectionItems || [];
  const mode = resolveMode({
    styleItems,
    localPreferenceItems,
    recentCorrectionItems,
  });
  const domain = resolveDomain(args.userMessage);
  const memoryLines = [
    ...itemLines(recentCorrectionItems, 3),
    ...itemLines(localPreferenceItems, 3),
    ...itemLines(styleItems, 3),
  ].slice(0, 7);
  const forbiddenPhrases = extractForbiddenPhrases([
    ...recentCorrectionItems,
    ...styleItems,
  ]);
  const shouldUse =
    mode !== "off" ||
    args.answerInfluence?.shouldUse === true ||
    forbiddenPhrases.length > 0;

  const withoutPrompt: Omit<NoraMemoryResponseContract, "promptBlock"> = {
    shouldUse,
    version: "N.nora.memory.response-contract.1",
    mode,
    reason: shouldUse
      ? "nora_memory_must_shape_visible_answer"
      : "no_response_memory_contract_needed",
    domain,
    forbiddenPhrases,
    memoryLines,
    summary: shouldUse
      ? `memory_response_contract:${mode}:${domain}:rules=${memoryLines.length}:forbidden=${forbiddenPhrases.length}`
      : "memory_response_contract:off",
  };

  return {
    ...withoutPrompt,
    promptBlock: buildPromptBlock(withoutPrompt),
  };
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function removeForbiddenLead(text: string, phrases: string[]) {
  let next = text;
  const removed: string[] = [];

  for (const phrase of phrases) {
    const clean = compactText(phrase, 60);
    if (!clean) continue;

    const leadPattern = new RegExp(`^\\s*${escapeRegExp(clean)}[,.!:\\s-]+`, "iu");
    if (leadPattern.test(next)) {
      next = next.replace(leadPattern, "");
      removed.push(clean);
      continue;
    }

    const quotedPattern = new RegExp(`[“"']${escapeRegExp(clean)}[”"']`, "giu");
    if (quotedPattern.test(next)) {
      next = next.replace(quotedPattern, clean);
    }
  }

  return { text: next.trim(), removed };
}

function removeGenericYesLead(text: string) {
  return text.replace(/^\s*(?:si|sì|ok|va bene)[,!.:\s]+/iu, "").trim();
}

function firstBlock(text: string) {
  return compactText(String(text || "").split(/\n{2,}/)[0] || "", 260);
}

function shouldCorrectEventQuoteDrift(answer: string, contract: NoraMemoryResponseContract) {
  if (contract.domain !== "event_quote") return false;

  const first = normalizeText(firstBlock(answer));
  if (!first.includes("food cost")) return false;

  return !/preventiv|evento|festa|cliente|bozza|menu/.test(first);
}

export function applyNoraMemoryResponseContractToFinalAnswer(args: {
  answer: string;
  contract: NoraMemoryResponseContract;
}): NoraMemoryResponseContractFinalAudit {
  const original = String(args.answer || "").trim();
  let finalAnswer = original;
  const reasons: string[] = [];

  if (!args.contract.shouldUse || !original) {
    return {
      version: "N.nora.memory.response-contract.1",
      applied: false,
      reasons: [],
      domain: args.contract.domain,
      forbiddenPhrasesRemoved: [],
      finalAnswer: original,
      summary: "memory_response_contract_final:off",
    };
  }

  const withoutForbidden = removeForbiddenLead(
    finalAnswer,
    args.contract.forbiddenPhrases,
  );
  finalAnswer = withoutForbidden.text || finalAnswer;
  const forbiddenPhrasesRemoved = withoutForbidden.removed;
  if (forbiddenPhrasesRemoved.length) reasons.push("removed_forbidden_lead");

  const withoutGenericLead = removeGenericYesLead(finalAnswer);
  if (withoutGenericLead !== finalAnswer) {
    finalAnswer = withoutGenericLead;
    reasons.push("removed_generic_yes_lead");
  }

  if (shouldCorrectEventQuoteDrift(finalAnswer, args.contract)) {
    finalAnswer = `Restiamo sul preventivo/evento: ${finalAnswer}`;
    reasons.push("corrected_event_quote_domain_drift");
  }

  const applied = finalAnswer !== original || reasons.length > 0;

  return {
    version: "N.nora.memory.response-contract.1",
    applied,
    reasons: Array.from(new Set(reasons)),
    domain: args.contract.domain,
    forbiddenPhrasesRemoved,
    finalAnswer,
    summary: applied
      ? `memory_response_contract_final:applied:${reasons.join("+")}`
      : "memory_response_contract_final:no_change",
  };
}
