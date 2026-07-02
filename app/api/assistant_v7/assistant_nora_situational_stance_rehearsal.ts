import {
  buildNoraSituationalStance,
  type NoraSituationalStanceMode,
} from "./assistant_nora_situational_stance";

const CASES: Array<{
  name: string;
  input: Parameters<typeof buildNoraSituationalStance>[0];
  expectedMode: NoraSituationalStanceMode;
  mustContain: string[];
}> = [
  {
    name: "owner critique becomes repair posture",
    input: {
      userMessage: "Non ha risolto nulla, Nora non capisce e si perde tra una domanda e l'altra.",
      interlocutorAdaptation: {
        emotionalState: "frustrated",
        pressureLevel: "medium",
      } as any,
    },
    expectedMode: "owner_critique_repair",
    mustContain: ["diagnosi concreta", "non difenderti"],
  },
  {
    name: "service heat becomes rescue posture",
    input: {
      userMessage: "Urgente, ho il locale pieno e non ci sto dietro con i tavoli.",
      interlocutorAdaptation: {
        emotionalState: "urgent",
        pressureLevel: "high",
      } as any,
      stressPosture: { mode: "service_heat" } as any,
    },
    expectedMode: "service_rescue",
    mustContain: ["priorita adesso", "azione minima"],
  },
  {
    name: "analysis request becomes director analysis",
    input: {
      userMessage: "Rivedi gli eventi e verifica dove si rompe il flusso.",
    },
    expectedMode: "director_analysis",
    mustContain: ["fatto noto", "ipotesi piu probabile"],
  },
  {
    name: "navigation action becomes tool first",
    input: {
      userMessage: "Apri clienti e portami sulla rubrica.",
      isNavigationCommand: true,
    },
    expectedMode: "tool_first",
    mustContain: ["azione sicura", "non fingere tool"],
  },
  {
    name: "local rule becomes learning update",
    input: {
      userMessage: "Da noi per le feste prima chiedi sempre area, orario e menu.",
    },
    expectedMode: "learning_update",
    mustContain: ["classifica", "salvato solo se"],
  },
];

const failures: string[] = [];

for (const item of CASES) {
  const stance = buildNoraSituationalStance(item.input);
  const text = [
    stance.openingStance,
    ...stance.responseShape,
    stance.toolRule,
    stance.memoryRule,
    ...stance.forbiddenMoves,
  ].join("\n");

  if (stance.mode !== item.expectedMode) {
    failures.push(`${item.name}: expected ${item.expectedMode}, got ${stance.mode}`);
  }
  if (stance.audit.verdict !== "pass") {
    failures.push(`${item.name}: audit warning ${stance.audit.warnings.join(",")}`);
  }
  for (const expected of item.mustContain) {
    if (!text.includes(expected)) {
      failures.push(`${item.name}: missing "${expected}"`);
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
      version: "N.situational_stance.rehearsal.1",
      cases: CASES.length,
    },
    null,
    2,
  ),
);
