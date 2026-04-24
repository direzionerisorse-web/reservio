import type { TenantRestaurantMemoryItem } from "./assistant_tenant_restaurant_convergence";

export type NoraLocalVoiceTheme =
  | "alignment_pressure"
  | "service_chaos"
  | "difficult_guest"
  | "calm_under_fire";

export type NoraLocalVoiceAnchor = {
  theme: NoraLocalVoiceTheme;
  label: string;
  reason: string;
  evidenceCount: number;
  evidenceLines: string[];
  softLine: string;
  allowedRegisters: string[];
};

export type NoraLocalVoiceAudit = {
  verdict: "pass" | "warning";
  checkedCases: string[];
  warnings: string[];
  usesRealSignalsOnly: boolean;
  avoidsCaricature: boolean;
  keepsContextLimits: boolean;
  staysSoftNotAbsolute: boolean;
};

export type NoraLocalVoice = {
  shouldUse: boolean;
  version: "N.human.voice.local.1";
  mode: "off" | "soft_local_voice";
  reason: string;
  anchors: NoraLocalVoiceAnchor[];
  summary: string;
  audit: NoraLocalVoiceAudit;
  promptBlock: string;
};

type BuildNoraLocalVoiceArgs = {
  userMessage: string;
  memoryContextItems?: TenantRestaurantMemoryItem[] | null;
  memoryDayContextItems?: TenantRestaurantMemoryItem[] | null;
};

type LocalVoiceEvidence = {
  theme: NoraLocalVoiceTheme;
  line: string;
};

function normalizeText(value: unknown) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function compact(value: unknown, max = 160) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trim()}…`;
}

function compactUnique(values: string[], max = 8) {
  return Array.from(
    new Set(values.map((value) => compact(value)).filter(Boolean)),
  ).slice(0, max);
}

function buildItemLine(item: TenantRestaurantMemoryItem) {
  const title = compact(item.title, 90);
  const summary = compact(item.summary, 120);
  const kind = compact(item.kind, 48);
  const merged =
    title && summary && normalizeText(title) !== normalizeText(summary)
      ? `${title} - ${summary}`
      : title || summary;

  return compact([kind, merged].filter(Boolean).join(": "), 180);
}

function classifyLocalVoiceEvidence(item: TenantRestaurantMemoryItem) {
  const line = buildItemLine(item);
  const text = normalizeText(
    [item.kind, item.title, item.summary].filter(Boolean).join(" "),
  );
  if (!line || !text) return [] as LocalVoiceEvidence[];

  const hits: LocalVoiceEvidence[] = [];

  if (/allineat|fuori allineamento|non siamo allineat/.test(text)) {
    hits.push({ theme: "alignment_pressure", line });
  }

  if (
    /incasinat|casino|siamo in merda|stretti|pass scoperto|andati lunghi|scopert/.test(
      text,
    )
  ) {
    hits.push({ theme: "service_chaos", line });
  }

  if (
    /cliente difficile|cliente nervoso|rompicoglion|rompiscatole|reclamo duro/.test(
      text,
    )
  ) {
    hits.push({ theme: "difficult_guest", line });
  }

  if (/non ti incazzare|calma|non andare di pancia|restiamo lucidi/.test(text)) {
    hits.push({ theme: "calm_under_fire", line });
  }

  return hits;
}

function themeLabel(theme: NoraLocalVoiceTheme) {
  switch (theme) {
    case "alignment_pressure":
      return "il locale parla spesso di allineamento e punto fuori asse";
    case "service_chaos":
      return "il locale descrive il servizio con parole vive e strette";
    case "difficult_guest":
      return "il locale usa un lessico piu ruvido sui clienti difficili";
    case "calm_under_fire":
    default:
      return "il locale stempera il fuoco con frasi corte da tenuta";
  }
}

function softLineFor(theme: NoraLocalVoiceTheme) {
  switch (theme) {
    case "alignment_pressure":
      return "Se il contesto e interno e coerente, puoi usare formule come allinearci, fuori allineamento o rimettere in asse invece di parlare da manuale.";
    case "service_chaos":
      return "Se il contesto e interno e coerente, puoi usare un registro piu da locale vero come incastrati, stretti o nel casino, ma senza fare la macchietta.";
    case "difficult_guest":
      return "Se il contesto e interno e coerente, puoi leggere un cliente difficile con parole piu vere del locale, ma senza sporcare la gestione delicata del cliente.";
    case "calm_under_fire":
    default:
      return "Se il contesto e sotto pressione, puoi tenere un tono corto e fermo tipo restiamo lucidi o non andare di pancia, senza fare la terapeuta.";
  }
}

function allowedRegistersFor(theme: NoraLocalVoiceTheme) {
  switch (theme) {
    case "alignment_pressure":
      return ["allinearci", "fuori allineamento", "rimettere in asse"];
    case "service_chaos":
      return ["siamo stretti", "siamo incastrati", "siamo nel casino"];
    case "difficult_guest":
      return ["cliente difficile", "cliente pesante", "cliente ingestibile"];
    case "calm_under_fire":
    default:
      return ["restiamo lucidi", "non andare di pancia", "teniamo il punto"];
  }
}

function anchorReason(evidenceCount: number) {
  const countLabel =
    evidenceCount === 1 ? "un segnale utile" : `${evidenceCount} segnali coerenti`;
  return `${countLabel} nella memoria operativa e nel modo in cui il locale si racconta`;
}

function buildAudit(anchors: NoraLocalVoiceAnchor[]) {
  const warnings: string[] = [];
  const checkedCases = [
    "uses_real_signals_only",
    "avoids_caricature",
    "keeps_context_limits",
    "stays_soft_not_absolute",
  ];
  const combined = anchors
    .flatMap((anchor) => [
      anchor.label,
      anchor.reason,
      anchor.softLine,
      ...anchor.evidenceLines,
      ...anchor.allowedRegisters,
    ])
    .join(" ")
    .toLowerCase();
  const usesRealSignalsOnly = anchors.every((anchor) => anchor.evidenceCount > 0);
  const avoidsCaricature =
    combined.includes("senza fare la macchietta") ||
    combined.includes("senza sporcare");
  const keepsContextLimits =
    combined.includes("contesto e interno") || combined.includes("gestione delicata");
  const staysSoftNotAbsolute =
    combined.includes("se il contesto e") &&
    !combined.includes("sempre") &&
    !combined.includes("devi usare");

  if (!usesRealSignalsOnly) warnings.push("voice_evidence_missing");
  if (!avoidsCaricature) warnings.push("caricature_guard_missing");
  if (!keepsContextLimits) warnings.push("context_limit_guard_missing");
  if (!staysSoftNotAbsolute) warnings.push("voice_tone_too_absolute");

  return {
    verdict: warnings.length ? ("warning" as const) : ("pass" as const),
    checkedCases,
    warnings,
    usesRealSignalsOnly,
    avoidsCaricature,
    keepsContextLimits,
    staysSoftNotAbsolute,
  };
}

function buildPromptBlock(args: NoraLocalVoice) {
  const anchorLines = args.anchors.flatMap((anchor) => [
    `TEMA: ${anchor.theme}`,
    `- label: ${anchor.label}`,
    `- reason: ${anchor.reason}`,
    `- soft_line: ${anchor.softLine}`,
    `- allowed_registers: ${anchor.allowedRegisters.join(", ")}`,
    ...anchor.evidenceLines.map((line) => `- evidence: ${line}`),
  ]);

  return [
    "NORA_LOCAL_VOICE",
    "- version: N.human.voice.local.1",
    "- Scopo: far sentire a Nora il lessico vero del locale gia emerso in memoria, senza imitazione finta o volgarita gratuita.",
    "- Non inventare modi di dire del ristorante: usa solo tracce ricorrenti gia presenti in memoria.",
    "- Tratta questo lessico come segnale morbido: puo colorare la voce quando il contesto e interno e coerente, ma non deve invadere clienti, formazione o messaggi delicati.",
    "- Se lo usi, resta un mezzo per capirsi meglio nel locale, non una posa.",
    `- mode: ${args.mode}`,
    `- reason: ${args.reason}`,
    ...anchorLines,
    `AUDIT_LOCAL_VOICE: ${args.audit.verdict}`,
    args.audit.warnings.length
      ? `WARNINGS_LOCAL_VOICE: ${args.audit.warnings.join(",")}`
      : "WARNINGS_LOCAL_VOICE: none",
    `SINTESI_LOCAL_VOICE: ${args.summary}`,
  ].join("\n");
}

export function buildNoraLocalVoice(
  args: BuildNoraLocalVoiceArgs,
): NoraLocalVoice {
  const sourceItems = [
    ...(args.memoryContextItems || []),
    ...(args.memoryDayContextItems || []),
  ];
  const message = normalizeText(args.userMessage);

  const byTheme = new Map<
    NoraLocalVoiceTheme,
    { count: number; evidenceLines: string[] }
  >();

  for (const item of sourceItems) {
    const evidences = classifyLocalVoiceEvidence(item);
    for (const evidence of evidences) {
      const hit = byTheme.get(evidence.theme) || { count: 0, evidenceLines: [] };
      hit.count += 1;
      hit.evidenceLines.push(evidence.line);
      byTheme.set(evidence.theme, hit);
    }
  }

  const anchors = Array.from(byTheme.entries())
    .filter(([, value]) => value.count >= 2)
    .sort((a, b) => {
      const relevanceA = message.includes(a[0].split("_")[0]) ? 1 : 0;
      const relevanceB = message.includes(b[0].split("_")[0]) ? 1 : 0;
      return relevanceB - relevanceA || b[1].count - a[1].count;
    })
    .slice(0, 3)
    .map(([theme, value]) => ({
      theme,
      label: themeLabel(theme),
      reason: anchorReason(value.count),
      evidenceCount: value.count,
      evidenceLines: compactUnique(value.evidenceLines, 3),
      softLine: softLineFor(theme),
      allowedRegisters: allowedRegistersFor(theme),
    }));

  if (!anchors.length) {
    return {
      shouldUse: false,
      version: "N.human.voice.local.1",
      mode: "off",
      reason: "no_recurring_local_voice_detected",
      anchors: [],
      summary: "local_voice:off",
      audit: {
        verdict: "pass",
        checkedCases: [
          "uses_real_signals_only",
          "avoids_caricature",
          "keeps_context_limits",
          "stays_soft_not_absolute",
        ],
        warnings: [],
        usesRealSignalsOnly: true,
        avoidsCaricature: true,
        keepsContextLimits: true,
        staysSoftNotAbsolute: true,
      },
      promptBlock: "",
    };
  }

  const audit = buildAudit(anchors);
  const localVoice: NoraLocalVoice = {
    shouldUse: true,
    version: "N.human.voice.local.1",
    mode: "soft_local_voice",
    reason: "recurring_local_voice_detected",
    anchors,
    summary: `local_voice:${anchors.map((anchor) => anchor.theme).join(",")}`,
    audit,
    promptBlock: "",
  };

  return {
    ...localVoice,
    promptBlock: buildPromptBlock(localVoice),
  };
}
