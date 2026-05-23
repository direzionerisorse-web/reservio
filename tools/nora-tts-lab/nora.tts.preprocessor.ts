import type { NoraTextPreprocessRule } from "./nora.tts.types";

function verbalizeTime(value: string): string {
  const match = value.match(/\bore\s+([0-2]?\d):([0-5]\d)\b/i);

  if (!match) {
    return value;
  }

  const hour = match[1] ?? "";
  const minutes = match[2] ?? "";

  if (minutes === "00") {
    return `ore ${hour}`;
  }

  return `ore ${hour} e ${minutes}`;
}

const NORA_TTS_PREPROCESS_RULES: NoraTextPreprocessRule[] = [
  {
    pattern: /\bWePAX\b/g,
    replacement: "Uì pax",
  },
  {
    pattern: /\bQR\b/g,
    replacement: "qu erre",
  },
  {
    pattern: /\bHACCP\b/g,
    replacement: "accapì",
  },
  {
    pattern: /\bcheck-in\b/gi,
    replacement: "check in",
  },
  {
    pattern: /\bno-show\b/gi,
    replacement: "no show",
  },
  {
    pattern: /\bore\s+[0-2]?\d:[0-5]\d\b/gi,
    replacement: (substring: string) => verbalizeTime(substring),
  },
];

export function preprocessNoraTTSText(text: string): string {
  return NORA_TTS_PREPROCESS_RULES.reduce((currentText, rule) => {
    if (typeof rule.replacement === "string") {
      return currentText.replace(rule.pattern, rule.replacement);
    }

    return currentText.replace(rule.pattern, rule.replacement);
  }, text.trim());
}