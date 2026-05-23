export type NoraTTSProviderName =
  | "disabled"
  | "mock"
  | "piper_local"
  | "future_custom"
  | "future_external";

export type NoraTTSHealthStatus =
  | "OK"
  | "PROVIDER_DISABLED"
  | "PROVIDER_UNAVAILABLE"
  | "CONFIGURATION_ERROR";

export type NoraTTSErrorCode =
  | "PROVIDER_DISABLED"
  | "PROVIDER_UNAVAILABLE"
  | "CONFIGURATION_ERROR"
  | "SYNTHESIS_FAILED"
  | "UNSUPPORTED_PROVIDER";

export type NoraTTSHealthCheckResult = {
  ok: boolean;
  provider: NoraTTSProviderName;
  status: NoraTTSHealthStatus;
  message: string;
  details?: Record<string, string | boolean | number | null>;
};

export type NoraTTSSpeakSuccess = {
  ok: true;
  provider: NoraTTSProviderName;
  wavPath: string;
  text: string;
  durationMs: number;
};

export type NoraTTSSpeakFailure = {
  ok: false;
  provider: NoraTTSProviderName;
  errorCode: NoraTTSErrorCode;
  message: string;
  details?: Record<string, string | boolean | number | null>;
};

export type NoraTTSSpeakResult = NoraTTSSpeakSuccess | NoraTTSSpeakFailure;

export type NoraTTSConfig = {
  provider: NoraTTSProviderName;
  outputDir: string;
  piper: {
    binaryPath: string;
    modelPath: string;
    configPath: string;
  };
};

export type NoraTTSProvider = {
  name: NoraTTSProviderName;
  healthCheck: () => Promise<NoraTTSHealthCheckResult>;
  speak: (text: string) => Promise<NoraTTSSpeakResult>;
};

export type NoraTextReplacement =
  | string
  | ((substring: string, ...args: string[]) => string);

export type NoraTextPreprocessRule = {
  pattern: RegExp;
  replacement: NoraTextReplacement;
};