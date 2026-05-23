import { tmpdir } from "node:os";
import { join } from "node:path";

import type { NoraTTSConfig, NoraTTSProviderName } from "./nora.tts.types";

function readProviderFromEnv(): NoraTTSProviderName {
  const value = process.env.NORA_TTS_PROVIDER;

  if (
    value === "disabled" ||
    value === "mock" ||
    value === "piper_local" ||
    value === "future_custom" ||
    value === "future_external"
  ) {
    return value;
  }

  return "disabled";
}

export function loadNoraTTSConfig(): NoraTTSConfig {
  return {
    provider: readProviderFromEnv(),
    outputDir:
      process.env.NORA_TTS_OUTPUT_DIR ||
      join(tmpdir(), "nora_tts_output"),
    piper: {
      binaryPath: process.env.NORA_TTS_PIPER_BINARY || "",
      modelPath: process.env.NORA_TTS_PIPER_MODEL || "",
      configPath: process.env.NORA_TTS_PIPER_CONFIG || "",
    },
  };
}