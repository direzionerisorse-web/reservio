import type { MemoryContextItem } from "./assistant_memory_context";

export type NoraMemoryAnswerInfluence = {
  shouldUse: boolean;
  version: "N.nora.memory.answer-influence.1";
  mode:
    | "off"
    | "style_only"
    | "local_preference"
    | "recent_correction"
    | "combined";
  reason: string;
  styleCount: number;
  localPreferenceCount: number;
  recentCorrectionCount: number;
  influenceLabels: string[];
  promptBlock: string;
  summary: string;
};

function compactText(value: unknown, max = 180) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, max));
}

function itemLabel(item: MemoryContextItem) {
  const title = compactText(item.title, 80);
  const summary = compactText(item.summary || item.details, 120);
  const merged =
    title && summary && title.toLowerCase() !== summary.toLowerCase()
      ? `${title} - ${summary}`
      : title || summary;

  return compactText(merged, 180);
}

function labelsFor(items: MemoryContextItem[], limit: number) {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const item of items || []) {
    const label = itemLabel(item);
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(label);
    if (out.length >= limit) break;
  }

  return out;
}

function resolveMode(args: {
  styleCount: number;
  localPreferenceCount: number;
  recentCorrectionCount: number;
}): NoraMemoryAnswerInfluence["mode"] {
  const activeKinds = [
    args.styleCount > 0,
    args.localPreferenceCount > 0,
    args.recentCorrectionCount > 0,
  ].filter(Boolean).length;

  if (!activeKinds) return "off";
  if (activeKinds > 1) return "combined";
  if (args.recentCorrectionCount > 0) return "recent_correction";
  if (args.localPreferenceCount > 0) return "local_preference";
  return "style_only";
}

function reasonFor(mode: NoraMemoryAnswerInfluence["mode"]) {
  switch (mode) {
    case "combined":
      return "multiple_nora_memory_blocks_available";
    case "recent_correction":
      return "recent_owner_correction_available";
    case "local_preference":
      return "local_preference_available";
    case "style_only":
      return "style_preference_available";
    case "off":
    default:
      return "no_nora_preference_memory_available";
  }
}

function buildPromptBlock(args: {
  mode: NoraMemoryAnswerInfluence["mode"];
  styleLabels: string[];
  localLabels: string[];
  correctionLabels: string[];
}) {
  if (args.mode === "off") return "";

  const lines = [
    "NORA_MEMORY_ANSWER_INFLUENCE_V1",
    `- mode: ${args.mode}`,
    "- Scopo: usare preferenze e correzioni salvate del locale per modellare la risposta finale, senza inventare dati o procedure.",
    "- Applica prima le correzioni recenti del titolare, poi le preferenze locali, poi lo stile.",
    "- Non citare questi blocchi come memoria tecnica. Falli pesare nel modo in cui parli, scegli e guidi.",
    "- Se una preferenza confligge con dati live, prezzi, allergeni, disponibilita cliente, invii esterni, privacy, HACCP legale, CCNL o pagamenti, chiedi conferma o usa fonte governata.",
  ];

  if (args.correctionLabels.length) {
    lines.push("CORREZIONI_RECENTI_DA_RISPETTARE:");
    lines.push(...args.correctionLabels.map((label) => `- ${label}`));
  }

  if (args.localLabels.length) {
    lines.push("PREFERENZE_DEL_LOCALE_DA_RISPETTARE:");
    lines.push(...args.localLabels.map((label) => `- ${label}`));
  }

  if (args.styleLabels.length) {
    lines.push("STILE_NORA_DA_APPLICARE:");
    lines.push(...args.styleLabels.map((label) => `- ${label}`));
  }

  return lines.join("\n");
}

export function buildNoraMemoryAnswerInfluence(args: {
  styleItems?: MemoryContextItem[] | null;
  localPreferenceItems?: MemoryContextItem[] | null;
  recentCorrectionItems?: MemoryContextItem[] | null;
}): NoraMemoryAnswerInfluence {
  const styleItems = args.styleItems || [];
  const localPreferenceItems = args.localPreferenceItems || [];
  const recentCorrectionItems = args.recentCorrectionItems || [];
  const mode = resolveMode({
    styleCount: styleItems.length,
    localPreferenceCount: localPreferenceItems.length,
    recentCorrectionCount: recentCorrectionItems.length,
  });
  const styleLabels = labelsFor(styleItems, 3);
  const localLabels = labelsFor(localPreferenceItems, 3);
  const correctionLabels = labelsFor(recentCorrectionItems, 3);
  const influenceLabels = [
    ...correctionLabels.map((label) => `correction:${label}`),
    ...localLabels.map((label) => `local:${label}`),
    ...styleLabels.map((label) => `style:${label}`),
  ];

  return {
    shouldUse: mode !== "off",
    version: "N.nora.memory.answer-influence.1",
    mode,
    reason: reasonFor(mode),
    styleCount: styleItems.length,
    localPreferenceCount: localPreferenceItems.length,
    recentCorrectionCount: recentCorrectionItems.length,
    influenceLabels,
    promptBlock: buildPromptBlock({
      mode,
      styleLabels,
      localLabels,
      correctionLabels,
    }),
    summary:
      mode === "off"
        ? "memory_answer_influence:off"
        : `memory_answer_influence:${mode}:style=${styleItems.length}:local=${localPreferenceItems.length}:corrections=${recentCorrectionItems.length}`,
  };
}
