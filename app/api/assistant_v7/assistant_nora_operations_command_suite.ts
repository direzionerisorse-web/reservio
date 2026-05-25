type CommandLine = string | null | undefined | false;

export type NoraOperationsCommandOutcome = {
  done?: CommandLine[];
  prepared?: CommandLine[];
  needsConfirmation?: CommandLine[];
  blocked?: CommandLine[];
  criticalities?: CommandLine[];
  nextMove?: string | null;
};

function cleanLines(lines?: CommandLine[]) {
  return (lines || [])
    .map((line) => String(line || "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, 8);
}

function pushSection(out: string[], title: string, lines?: CommandLine[]) {
  const cleaned = cleanLines(lines);
  if (!cleaned.length) return;

  if (out.length) out.push("");
  out.push(`${title}:`);
  for (const line of cleaned) out.push(`- ${line}`);
}

export function buildNoraOperationsCommandAnswer(
  outcome: NoraOperationsCommandOutcome,
) {
  const out: string[] = [];

  pushSection(out, "Fatto davvero", outcome.done);
  pushSection(out, "Preparato", outcome.prepared);
  pushSection(out, "Da confermare", outcome.needsConfirmation);
  pushSection(out, "Non posso farlo adesso", outcome.blocked);
  pushSection(out, "Criticita", outcome.criticalities);

  const nextMove = String(outcome.nextMove || "").replace(/\s+/g, " ").trim();
  if (nextMove) {
    if (out.length) out.push("");
    out.push(`Prossima mossa: ${nextMove}`);
  }

  return out.join("\n").trim();
}
