import assert from "node:assert/strict";

import { preprocessNoraTTSText } from "./nora.tts.preprocessor";

const result = preprocessNoraTTSText(
  "WePAX controlla QR, HACCP, check-in e briefing alle ore 20:30.",
);

assert.equal(
  result,
  "Uì pax controlla qu erre, accapì, check in e briefing alle ore 20 e 30.",
);

console.log("nora.tts.preprocessor.test.ts OK");