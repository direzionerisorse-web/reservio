import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { preprocessNoraTTSText } from "./nora.tts.preprocessor";
import type {
  NoraTTSConfig,
  NoraTTSHealthCheckResult,
  NoraTTSProvider,
  NoraTTSSpeakResult,
} from "./nora.tts.types";


function createUnavailableResult(
  config: NoraTTSConfig,
): NoraTTSHealthCheckResult {
  return {
    ok: false,
    provider: "piper_local",
    status: "PROVIDER_UNAVAILABLE",
    message: "Piper locale non è pronto per la sintesi.",
    details: {
      binaryReady: Boolean(config.piper.binaryPath && existsSync(config.piper.binaryPath)),
      modelReady: Boolean(config.piper.modelPath && existsSync(config.piper.modelPath)),
      configReady: Boolean(config.piper.configPath && existsSync(config.piper.configPath)),
      binaryPath: config.piper.binaryPath || null,
      modelPath: config.piper.modelPath || null,
      configPath: config.piper.configPath || null,
    },
  };
}

async function runPiperSynthesis(params: {
  binaryPath: string;
  modelPath: string;
  configPath: string;
  wavPath: string;
  text: string;
}): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      params.binaryPath,
      [
        "--model",
        params.modelPath,
        "--config",
        params.configPath,
        "--output_file",
        params.wavPath,
      ],
      {
        windowsHide: true,
      },
    );

    let stderr = "";

    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });

    child.on("error", reject);

    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(
        new Error(
          stderr.trim() ||
            `Piper ha chiuso la sintesi con codice ${code ?? "sconosciuto"}.`,
        ),
      );
    });

    child.stdin.write(params.text);
    child.stdin.end();
  });
}

export function createPiperLocalProvider(config: NoraTTSConfig): NoraTTSProvider {
  async function healthCheck(): Promise<NoraTTSHealthCheckResult> {
    const hasAllPaths =
      config.piper.binaryPath &&
      config.piper.modelPath &&
      config.piper.configPath;

    if (!hasAllPaths) {
      return createUnavailableResult(config);
    }

    const filesExist =
      existsSync(config.piper.binaryPath) &&
      existsSync(config.piper.modelPath) &&
      existsSync(config.piper.configPath);

    if (!filesExist) {
      return createUnavailableResult(config);
    }

    return {
      ok: true,
      provider: "piper_local",
      status: "OK",
      message: "Piper locale disponibile.",
      details: {
        binaryPath: config.piper.binaryPath,
        modelPath: config.piper.modelPath,
        configPath: config.piper.configPath,
      },
    };
  }

  async function speak(text: string): Promise<NoraTTSSpeakResult> {
    const startedAt = Date.now();
    const health = await healthCheck();

    if (!health.ok) {
      return {
        ok: false,
        provider: "piper_local",
        errorCode: "PROVIDER_UNAVAILABLE",
        message: health.message,
        details: health.details,
      };
    }

    const normalizedText = preprocessNoraTTSText(text);
    const wavPath = join(
      config.outputDir,
      `nora-tts-${Date.now()}-${randomUUID()}.wav`,
    );

    try {
      await mkdir(config.outputDir, { recursive: true });

      await runPiperSynthesis({
        binaryPath: config.piper.binaryPath,
        modelPath: config.piper.modelPath,
        configPath: config.piper.configPath,
        wavPath,
        text: normalizedText,
      });

      return {
        ok: true,
        provider: "piper_local",
        wavPath,
        text: normalizedText,
        durationMs: Date.now() - startedAt,
      };
    } catch (error) {
      return {
        ok: false,
        provider: "piper_local",
        errorCode: "SYNTHESIS_FAILED",
        message: "La sintesi Piper non è riuscita.",
        details: {
          error: error instanceof Error ? error.message : String(error),
        },
      };
    }
  }

  return {
    name: "piper_local",
    healthCheck,
    speak,
  };
}

export async function writeSilentWavFile(wavPath: string): Promise<void> {
  const silentWav = Buffer.from([
    0x52, 0x49, 0x46, 0x46,
    0x24, 0x00, 0x00, 0x00,
    0x57, 0x41, 0x56, 0x45,
    0x66, 0x6d, 0x74, 0x20,
    0x10, 0x00, 0x00, 0x00,
    0x01, 0x00,
    0x01, 0x00,
    0x40, 0x1f, 0x00, 0x00,
    0x80, 0x3e, 0x00, 0x00,
    0x02, 0x00,
    0x10, 0x00,
    0x64, 0x61, 0x74, 0x61,
    0x00, 0x00, 0x00, 0x00,
  ]);

  await writeFile(wavPath, silentWav);
}