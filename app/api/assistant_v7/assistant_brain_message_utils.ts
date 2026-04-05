// app/api/assistant_v7/assistant_brain_message_utils.ts
function stripControlCharacters(value: string): string {
  let result = "";

  for (const char of value) {
    const code = char.charCodeAt(0);
    result += code <= 31 || code === 127 ? " " : char;
  }

  return result;
}

export function normalizeUserMessageForBrain(input: string): string {
  const text = String(input ?? "").trim();

  if (!text) {
    return "";
  }

  return stripControlCharacters(text)
    .replace(/[‐-‒–—]+/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}