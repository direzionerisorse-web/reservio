type NoraTruthClaimKind = "save" | "send" | "publish" | "confirm" | "done";

export type NoraFinalTruthGateResult = {
  version: "N.nora.final.truth_gate.1";
  text: string;
  changed: boolean;
  changedReasons: string[];
  blockedClaims: NoraTruthClaimKind[];
};

type Evidence = Record<NoraTruthClaimKind, boolean>;

const RISK_PATTERNS: Array<{
  kind: NoraTruthClaimKind;
  pattern: RegExp;
  fallback: string;
}> = [
  {
    kind: "send",
    pattern:
      /\b(?:ho\s+)?(?:inviat[oaie]|mandat[oaie]|spedito|notificat[oaie])\b|\b(?:messaggio|telegram|whatsapp|email)\s+(?:inviat[oaie]|mandat[oaie])\b/iu,
    fallback:
      "Ho preparato il messaggio, ma non lo considero inviato finche il sistema o il canale esterno non lo conferma.",
  },
  {
    kind: "publish",
    pattern:
      /\b(?:ho\s+)?(?:pubblicat[oaie]|messo online|reso visibile)\b|\b(?:menu|carta|pagina|qr)\s+(?:pubblicat[oaie]|visibile)\b/iu,
    fallback:
      "Ho preparato la pubblicazione, ma non la considero visibile al cliente finche il sistema non la conferma.",
  },
  {
    kind: "save",
    pattern:
      /\b(?:ho\s+)?(?:salvat[oaie]|registrat[oaie]|memorizzat[oaie])\b|\b(?:bozza|ordine|memoria|preferenza|promemoria|prenotazione|scheda)\s+(?:salvat[aoie]|registrat[aoie])\b/iu,
    fallback:
      "Ho preparato il punto, ma non lo considero salvato finche il sistema non conferma il salvataggio.",
  },
  {
    kind: "confirm",
    pattern:
      /\b(?:ho\s+)?(?:confermat[oaie]|approvat[oaie])\b|\b(?:prenotazione|preventivo|disponibilita|allergeni|prezzo)\s+(?:confermat[oaie]|approvat[oaie])\b/iu,
    fallback:
      "Lo tengo pronto per conferma, ma non lo considero confermato finche il sistema o il ristoratore non lo conferma.",
  },
  {
    kind: "done",
    pattern:
      /\b(?:ho\s+)?(?:fatto|eseguito|completato|applicato|aggiornat[oaie])\b|\b(?:tavolo|cliente|prenotazione|turno|stato)\s+(?:aggiornat[oaie]|liberat[oaie]|assegnat[oaie]|segnat[oaie])\b/iu,
    fallback:
      "Ho preparato l'azione, ma non la considero completata finche il sistema non la conferma.",
  },
];

const NEGATION_OR_CAUTION_PATTERN =
  /\b(?:non|senza|da\s+confermare|da\s+salvare|da\s+inviare|non\s+automatico|non\s+inviat|non\s+salvat|non\s+pubblicat|non\s+confermat|non\s+considero|solo\s+dopo\s+conferma|serve\s+conferma|resta\s+da)\b/iu;

function normalizeKey(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

function isPositiveEvidenceValue(key: string, value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) && value > 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (!normalized) return false;
    if (/^(false|no|off|failed|error|null|undefined|none)$/i.test(normalized)) {
      return false;
    }
    if (/(^|_)(id|url|token)($|_)/.test(key)) return true;
    return /^(true|yes|ok|sent|saved|published|confirmed|applied|success|created|updated|completed)$/i.test(
      normalized,
    );
  }
  return false;
}

function hasTruthyPath(value: unknown, patterns: RegExp[], depth = 0): boolean {
  if (depth > 5 || value == null) return false;

  if (Array.isArray(value)) {
    return value.some((item) => hasTruthyPath(item, patterns, depth + 1));
  }
  if (typeof value !== "object") return false;

  for (const [rawKey, rawValue] of Object.entries(value as Record<string, unknown>)) {
    const key = normalizeKey(rawKey);
    if (
      patterns.some((pattern) => pattern.test(key)) &&
      (isPositiveEvidenceValue(key, rawValue) ||
        hasTruthyPath(rawValue, patterns, depth + 1))
    ) {
      return true;
    }
    if (rawValue && typeof rawValue === "object" && hasTruthyPath(rawValue, patterns, depth + 1)) {
      return true;
    }
  }

  return false;
}

function buildEvidence(meta: Record<string, unknown>): Evidence {
  return {
    save: hasTruthyPath(meta, [
      /(^|_)saved($|_)/,
      /(^|_)write_applied($|_)/,
      /(^|_)created(_|$)/,
      /(^|_)created_.*id($|_)/,
      /(^|_)service_order_prepared_action_applied($|_)/,
      /(^|_)scheduled_reminder_id($|_)/,
    ]),
    send: hasTruthyPath(meta, [
      /(^|_)sent($|_)/,
      /(^|_)external_send_applied($|_)/,
      /(^|_)telegram_sent($|_)/,
      /(^|_)whatsapp_message_id($|_)/,
      /(^|_)message_sent($|_)/,
    ]),
    publish: hasTruthyPath(meta, [
      /(^|_)published($|_)/,
      /(^|_)publication_applied($|_)/,
      /(^|_)publication_status($|_)/,
      /(^|_)public_url($|_)/,
    ]),
    confirm: hasTruthyPath(meta, [
      /(^|_)confirmed($|_)/,
      /(^|_)confirmation_applied($|_)/,
      /(^|_)created_reservation_id($|_)/,
      /(^|_)write_applied($|_)/,
    ]),
    done: hasTruthyPath(meta, [
      /(^|_)applied($|_)/,
      /(^|_)updated($|_)/,
      /(^|_)completed($|_)/,
      /(^|_)write_applied($|_)/,
      /(^|_)created(_|$)/,
    ]),
  };
}

function splitSentences(text: string) {
  return text
    .split(/(?<=[.!?])\s+|\n{2,}/u)
    .map((part) => part.trim())
    .filter(Boolean);
}

function cleanSpacing(value: string) {
  return value
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function applyNoraFinalTruthGate(args: {
  answer: unknown;
  meta?: Record<string, unknown> | null;
}): NoraFinalTruthGateResult {
  const original = String(args.answer || "").trim();
  if (!original) {
    return {
      version: "N.nora.final.truth_gate.1",
      text: "",
      changed: false,
      changedReasons: [],
      blockedClaims: [],
    };
  }

  const meta = args.meta && typeof args.meta === "object" ? args.meta : {};
  const evidence = buildEvidence(meta);
  const blockedClaims = new Set<NoraTruthClaimKind>();
  const changedReasons = new Set<string>();

  const rewritten = splitSentences(original).map((sentence) => {
    if (NEGATION_OR_CAUTION_PATTERN.test(sentence)) return sentence;

    const risk = RISK_PATTERNS.find((item) => item.pattern.test(sentence));
    if (!risk || evidence[risk.kind]) return sentence;

    blockedClaims.add(risk.kind);
    changedReasons.add(`softened_unverified_${risk.kind}_claim`);
    return risk.fallback;
  });

  const text = cleanSpacing(rewritten.join("\n\n")) || original;

  return {
    version: "N.nora.final.truth_gate.1",
    text,
    changed: text !== original,
    changedReasons: Array.from(changedReasons),
    blockedClaims: Array.from(blockedClaims),
  };
}
