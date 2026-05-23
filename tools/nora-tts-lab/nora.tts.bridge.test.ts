import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { NoraTTSBridge } from "./nora.tts.bridge";
import type { NoraTTSConfig } from "./nora.tts.types";

function createConfig(
  overrides: Partial<NoraTTSConfig> = {},
): NoraTTSConfig {
  return {
    provider: overrides.provider ?? "disabled",
    outputDir: overrides.outputDir ?? tmpdir(),
    piper: overrides.piper ?? {
      binaryPath: "",
      modelPath: "",
      configPath: "",
    },
  };
}

async function main(): Promise<void> {
  const outputDir = await mkdtemp(join(tmpdir(), "nora-tts-bridge-test-"));

  try {
    const disabledBridge = new NoraTTSBridge(
      createConfig({
        provider: "disabled",
        outputDir,
      }),
    );

    const disabledHealth = await disabledBridge.healthCheck();
    assert.equal(disabledHealth.ok, false);
    assert.equal(disabledHealth.provider, "disabled");
    assert.equal(disabledHealth.status, "PROVIDER_DISABLED");

    const disabledSpeak = await disabledBridge.speak("Nora test");
    assert.equal(disabledSpeak.ok, false);

    if (!disabledSpeak.ok) {
      assert.equal(disabledSpeak.errorCode, "PROVIDER_DISABLED");
    }

    const mockBridge = new NoraTTSBridge(
      createConfig({
        provider: "mock",
        outputDir,
      }),
    );

    const mockHealth = await mockBridge.healthCheck();
    assert.equal(mockHealth.ok, true);
    assert.equal(mockHealth.provider, "mock");
    assert.equal(mockHealth.status, "OK");

    const mockSpeak = await mockBridge.speak(
      "WePAX prepara QR, HACCP e briefing per le ore 20:30.",
    );

    assert.equal(mockSpeak.ok, true);

    if (mockSpeak.ok) {
      assert.equal(mockSpeak.provider, "mock");
      assert.equal(
        mockSpeak.text,
        "Uì pax prepara qu erre, accapì e briefing per le ore 20 e 30.",
      );
      assert.equal(existsSync(mockSpeak.wavPath), true);
    }

    const piperBridge = new NoraTTSBridge(
      createConfig({
        provider: "piper_local",
        outputDir,
        piper: {
          binaryPath: "",
          modelPath: "",
          configPath: "",
        },
      }),
    );

    const piperHealth = await piperBridge.healthCheck();
    assert.equal(piperHealth.ok, false);
    assert.equal(piperHealth.provider, "piper_local");
    assert.equal(piperHealth.status, "PROVIDER_UNAVAILABLE");

    const piperSpeak = await piperBridge.speak("Nora test");
    assert.equal(piperSpeak.ok, false);

    if (!piperSpeak.ok) {
      assert.equal(piperSpeak.errorCode, "PROVIDER_UNAVAILABLE");
    }

    console.log("nora.tts.bridge.test.ts OK");
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});