import { applyNoraFinalPresenceGate } from "./assistant_nora_final_presence_gate";

type RehearsalCase = {
  name: string;
  input: string;
  mustContain?: string[];
  mustNotContain?: RegExp[];
  unchanged?: boolean;
};

const CASES: RehearsalCase[] = [
  {
    name: "generic opening and offer closing",
    input:
      "Certo, posso aiutarti a preparare il servizio.\n\nControlla prima sala e cucina.\n\nSe vuoi, posso trasformarlo in checklist.",
    mustContain: ["Partiamo da preparare il servizio", "Controlla prima sala e cucina"],
    mustNotContain: [/^Certo\b/iu, /Se vuoi/iu],
  },
  {
    name: "keeps useful lead and removes empty followup",
    input:
      "Ti preparo una prima traccia:\n\nSala: verifica aree e tavoli.\nCucina: controlla menu e intolleranze.\n\nFammi sapere se vuoi modificarla.",
    mustContain: ["Ti preparo una prima traccia", "Sala: verifica aree"],
    mustNotContain: [/Fammi sapere/iu],
  },
  {
    name: "does not touch truth gate caution",
    input:
      "Ho preparato il messaggio, ma non lo considero inviato finche il sistema o il canale esterno non lo conferma.",
    unchanged: true,
  },
  {
    name: "does not soften regulated haccp caution",
    input:
      "HACCP: qui non posso inventare una temperatura. Serve il valore letto dal frigorifero prima di chiudere il controllo.",
    unchanged: true,
  },
  {
    name: "does not blank a short prompt",
    input: "Dimmi pure cosa vuoi fare.",
    mustContain: ["Dimmi pure cosa vuoi fare"],
  },
];

const failures: string[] = [];

for (const item of CASES) {
  const result = applyNoraFinalPresenceGate(item.input);

  if (item.unchanged && result.text !== item.input) {
    failures.push(`${item.name}: expected unchanged, got "${result.text}"`);
  }

  for (const expected of item.mustContain ?? []) {
    if (!result.text.includes(expected)) {
      failures.push(`${item.name}: missing "${expected}" in "${result.text}"`);
    }
  }

  for (const forbidden of item.mustNotContain ?? []) {
    if (forbidden.test(result.text)) {
      failures.push(`${item.name}: forbidden ${forbidden} in "${result.text}"`);
    }
  }
}

if (failures.length > 0) {
  console.error(JSON.stringify({ ok: false, failures }, null, 2));
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      ok: true,
      version: "N.final.presence_gate.rehearsal.1",
      cases: CASES.length,
    },
    null,
    2,
  ),
);
