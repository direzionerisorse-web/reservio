import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

import { loadNoraTTSConfig } from "./nora.tts.config";
import { preprocessNoraTTSText } from "./nora.tts.preprocessor";
import { createPiperLocalProvider, writeSilentWavFile } from "./nora.tts.provider.piper";
import type {
  NoraTTSConfig,
  NoraTTSHealthCheckResult,
  NoraTTSProvider,
  NoraTTSSpeakResult,
} from "./nora.tts.types";

function createDisabledProvider(config: NoraTTSConfig): NoraTTSProvider {
  return {
    name: "disabled",
    async healthCheck(): Promise<NoraTTSHealthCheckResult> {
      return {
        ok: false,
        provider: "disabled",
        status: "PROVIDER_DISABLED",
        message: "Voce Nora disattivata: Nora resta testuale.",
        details: {
          outputDir: config.outputDir,
        },
      };
    },
    async speak(): Promise<NoraTTSSpeakResult> {
      return {
        ok: false,
        provider: "disabled",
        errorCode: "PROVIDER_DISABLED",
        message: "Voce Nora disattivata: Nora resta testuale.",
      };
    },
  };
}

function createMockProvider(config: NoraTTSConfig): NoraTTSProvider {
  return {
    name: "mock",
    async healthCheck(): Promise<NoraTTSHealthCheckResult> {
      return {
        ok: true,
        provider: "mock",
        status: "OK",
        message: "Provider mock disponibile.",
        details: {
          outputDir: config.outputDir,
        },
      };
    },
    async speak(text: string): Promise<NoraTTSSpeakResult> {
      const startedAt = Date.now();
      const normalizedText = preprocessNoraTTSText(text);
      const wavPath = join(
        config.outputDir,
        `nora-tts-mock-${Date.now()}-${randomUUID()}.wav`,
      );

      await mkdir(config.outputDir, { recursive: true });
      await writeSilentWavFile(wavPath);

      return {
        ok: true,
        provider: "mock",
        wavPath,
        text: normalizedText,
        durationMs: Date.now() - startedAt,
      };
    },
  };
}

function createFutureProvider(config: NoraTTSConfig): NoraTTSProvider {
  return {
    name: config.provider,
    async healthCheck(): Promise<NoraTTSHealthCheckResult> {
      return {
        ok: false,
        provider: config.provider,
        status: "PROVIDER_UNAVAILABLE",
        message: "Provider voce futuro non ancora abilitato.",
      };
    },
    async speak(): Promise<NoraTTSSpeakResult> {
      return {
        ok: false,
        provider: config.provider,
        errorCode: "PROVIDER_UNAVAILABLE",
        message: "Provider voce futuro non ancora abilitato.",
      };
    },
  };
}

export class NoraTTSBridge {
  private readonly provider: NoraTTSProvider;

  constructor(config: NoraTTSConfig = loadNoraTTSConfig()) {
    this.provider = this.createProvider(config);
  }

  healthCheck(): Promise<NoraTTSHealthCheckResult> {
    return this.provider.healthCheck();
  }

  speak(text: string): Promise<NoraTTSSpeakResult> {
    return this.provider.speak(text);
  }

  private createProvider(config: NoraTTSConfig): NoraTTSProvider {
    if (config.provider === "disabled") {
      return createDisabledProvider(config);
    }

    if (config.provider === "mock") {
      return createMockProvider(config);
    }

    if (config.provider === "piper_local") {
      return createPiperLocalProvider(config);
    }

    return createFutureProvider(config);
  }
}