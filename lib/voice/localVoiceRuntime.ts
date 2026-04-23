// lib/voice/localVoiceRuntime.ts

export type SpeechRecognitionEvent = any;
export type SpeechRecognition = any;

export type VoiceEngine = "browser" | "local" | "premium";
export type VoiceTier = "fallback" | "local" | "premium";
export type VoiceInputMode =
  | "manual_text"
  | "wake_word_browser"
  | "local_runtime"
  | "premium_realtime";
export type VoiceOutputMode =
  | "muted"
  | "browser_tts"
  | "local_tts"
  | "premium_tts";
export type VoiceProfileId =
  | "browser_italian_natural"
  | "nora_italian_warm_serious"
  | "wepax_local_italian"
  | "wepax_premium_italian";

export type VoiceRuntimeConfig = {
  tier: VoiceTier;
  engine: VoiceEngine;
  profileId: VoiceProfileId;
  inputMode: VoiceInputMode;
  outputMode: VoiceOutputMode;
  listenSupported: boolean;
  canUseWakeWord: boolean;
  canSpeakReplies: boolean;
  premiumAvailable: boolean;
  localAvailable: boolean;
  statusLabel: string;
};

export type LocalVoiceRuntimeStartArgs = {
  lang: string;
  wakeWord: string;
  onStatus?: (status: "ready" | "listening" | "processing" | "idle") => void;
  onResult?: (payload: { transcript: string; isFinal?: boolean }) => void;
  onError?: (error: { message?: string; code?: string }) => void;
};

export type LocalVoiceRuntime = {
  isAvailable?: () => boolean;
  canTranscribe?: () => boolean;
  canSpeak?: () => boolean;
  startListening?: (
    args: LocalVoiceRuntimeStartArgs,
  ) => Promise<void> | void;
  stopListening?: () => Promise<void> | void;
  speak?: (
    text: string,
    args?: { lang?: string; profileId?: string; voiceName?: string },
  ) => Promise<void> | void;
  stopSpeaking?: () => Promise<void> | void;
};

declare global {
  interface Window {
    __WEPAX_LOCAL_VOICE__?: LocalVoiceRuntime;
  }
}

export const WAKE_WORD = "nora";
export const PREMIUM_VOICE_AVAILABLE = false;

const SPEECH_LOOP_GUARD_MS = 1200;

type SpeechVoiceProfile = {
  rate: number;
  pitch: number;
  volume: number;
  preferredVoiceHints: string[];
  feminineVoiceHints: string[];
  avoidVoiceHints: string[];
};

const NORA_WARM_SERIOUS_PROFILE: SpeechVoiceProfile = {
  rate: 0.9,
  pitch: 1.02,
  volume: 0.96,
  preferredVoiceHints: [
    "microsoft elsa online",
    "elsa",
    "isabella",
    "federica",
    "google italiano",
    "italiano",
    "italian",
    "natural",
    "neural",
  ],
  feminineVoiceHints: [
    "elsa",
    "isabella",
    "federica",
    "giulia",
    "bianca",
    "alice",
    "sara",
    "sofia",
    "serena",
    "paola",
    "female",
    "woman",
  ],
  avoidVoiceHints: [
    "luca",
    "cosimo",
    "diego",
    "male",
    "man",
    "boy",
    "compact",
  ],
};

const DEFAULT_SPEECH_PROFILE: SpeechVoiceProfile = {
  rate: 0.94,
  pitch: 1.08,
  volume: 1,
  preferredVoiceHints: ["google", "microsoft", "natural", "neural", "premium"],
  feminineVoiceHints: [
    "elsa",
    "isabella",
    "federica",
    "giulia",
    "bianca",
    "alice",
    "sara",
    "sofia",
    "serena",
    "female",
    "woman",
    "girl",
  ],
  avoidVoiceHints: ["luca", "cosimo", "male", "man", "boy"],
};

function resolveSpeechVoiceProfile(profileId?: string): SpeechVoiceProfile {
  if (
    profileId === "nora_italian_warm_serious" ||
    profileId === "wepax_local_italian" ||
    profileId === "wepax_premium_italian"
  ) {
    return NORA_WARM_SERIOUS_PROFILE;
  }

  return DEFAULT_SPEECH_PROFILE;
}

function pickBestItalianVoice(
  voices: SpeechSynthesisVoice[],
  profile: SpeechVoiceProfile = DEFAULT_SPEECH_PROFILE,
  preferredVoiceName?: string,
): SpeechSynthesisVoice | null {
  if (!Array.isArray(voices) || !voices.length) return null;

  const preferredName = String(preferredVoiceName || "").trim().toLowerCase();
  if (preferredName) {
    const exact = voices.find(
      (voice) => String(voice.name || "").trim().toLowerCase() === preferredName,
    );
    if (exact) return exact;
  }

  const italianVoices = voices.filter((v) => {
    const lang = String(v.lang || "").toLowerCase();
    const name = String(v.name || "").toLowerCase();
    return lang.startsWith("it") || name.includes("ital");
  });

  const pool = italianVoices.length ? italianVoices : voices;

  const scored = pool
    .map((voice) => {
      const name = String(voice.name || "").toLowerCase();
      const lang = String(voice.lang || "").toLowerCase();

      let score = 0;
      if (lang.startsWith("it")) score += 10;
      if (voice.default) score += 4;
      if (name.includes("google")) score += 4;
      if (name.includes("microsoft")) score += 4;
      if (name.includes("natural")) score += 8;
      if (name.includes("neural")) score += 7;
      if (name.includes("online")) score += 3;
      if (name.includes("premium")) score += 4;
      if (name.includes("enhanced")) score += 3;
      profile.preferredVoiceHints.forEach((hint, index) => {
        if (name.includes(hint)) score += Math.max(2, 12 - index);
      });
      if (profile.feminineVoiceHints.some((hint) => name.includes(hint))) {
        score += 9;
      }
      if (profile.avoidVoiceHints.some((hint) => name.includes(hint))) {
        score -= 6;
      }

      return { voice, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored[0]?.voice || null;
}

export function getLocalVoiceRuntime(): LocalVoiceRuntime | null {
  if (typeof window === "undefined") return null;
  const runtime = window.__WEPAX_LOCAL_VOICE__;
  if (!runtime || typeof runtime !== "object") return null;
  return runtime;
}

export function getLocalVoiceAvailability(runtime?: LocalVoiceRuntime | null) {
  const r = runtime || getLocalVoiceRuntime();
  if (!r) {
    return {
      available: false,
      canTranscribe: false,
      canSpeak: false,
    };
  }

  const available =
    typeof r.isAvailable === "function" ? Boolean(r.isAvailable()) : true;

  const canTranscribe =
    available &&
    (typeof r.canTranscribe === "function"
      ? Boolean(r.canTranscribe())
      : typeof r.startListening === "function");

  const canSpeak =
    available &&
    (typeof r.canSpeak === "function"
      ? Boolean(r.canSpeak())
      : typeof r.speak === "function");

  return {
    available,
    canTranscribe,
    canSpeak,
  };
}

export function buildVoiceRuntimeConfig(opts: {
  hasSpeechInput: boolean;
  voiceOutputEnabled: boolean;
  localAvailable?: boolean;
  premiumAvailable?: boolean;
  localCanTranscribe?: boolean;
  localCanSpeak?: boolean;
}): VoiceRuntimeConfig {
  const premiumAvailable = Boolean(opts.premiumAvailable);
  const localAvailable = Boolean(opts.localAvailable);
  const localCanTranscribe = Boolean(opts.localCanTranscribe);
  const localCanSpeak = Boolean(opts.localCanSpeak);
  const hasSpeechInput = Boolean(opts.hasSpeechInput);
  const voiceOutputEnabled = Boolean(opts.voiceOutputEnabled);

  if (premiumAvailable) {
    return {
      tier: "premium",
      engine: "premium",
      profileId: "wepax_premium_italian",
      inputMode: "premium_realtime",
      outputMode: voiceOutputEnabled ? "premium_tts" : "muted",
      listenSupported: true,
      canUseWakeWord: true,
      canSpeakReplies: voiceOutputEnabled,
      premiumAvailable: true,
      localAvailable,
      statusLabel: voiceOutputEnabled ? "Voce attiva" : "Voce pronta",
    };
  }

  if (localAvailable) {
    return {
      tier: "local",
      engine: "local",
      profileId: "nora_italian_warm_serious",
      inputMode: localCanTranscribe ? "local_runtime" : "manual_text",
      outputMode:
        voiceOutputEnabled && localCanSpeak ? "local_tts" : "muted",
      listenSupported: localCanTranscribe,
      canUseWakeWord: localCanTranscribe,
      canSpeakReplies: voiceOutputEnabled && localCanSpeak,
      premiumAvailable: false,
      localAvailable: true,
      statusLabel: voiceOutputEnabled ? "Voce Nora attiva" : "Voce Nora pronta",
    };
  }

  return {
    tier: "fallback",
    engine: "browser",
    profileId: "nora_italian_warm_serious",
    inputMode: hasSpeechInput ? "wake_word_browser" : "manual_text",
    outputMode: voiceOutputEnabled ? "browser_tts" : "muted",
    listenSupported: hasSpeechInput,
    canUseWakeWord: hasSpeechInput,
    canSpeakReplies: voiceOutputEnabled,
    premiumAvailable: false,
    localAvailable: false,
    statusLabel: voiceOutputEnabled ? "Voce Nora attiva" : "Voce Nora pronta",
  };
}

function createDefaultLocalVoiceRuntime(): LocalVoiceRuntime {
  let recognition: SpeechRecognition | null = null;
  let started = false;
  let isSpeaking = false;
  let suppressRecognitionUntil = 0;

  function now() {
    return Date.now();
  }

  function extendSuppressionWindow(extraMs = SPEECH_LOOP_GUARD_MS) {
    suppressRecognitionUntil = now() + extraMs;
  }

  function isRecognitionSuppressed() {
    return isSpeaking || now() < suppressRecognitionUntil;
  }

  function getSpeechRecognitionCtor() {
    if (typeof window === "undefined") return null;
    return (
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition ||
      null
    );
  }

  function ensureRecognition() {
    const SR = getSpeechRecognitionCtor();
    if (!SR) return null;

    if (!recognition) {
      recognition = new SR();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
    }

    return recognition;
  }

  return {
    isAvailable() {
      if (typeof window === "undefined") return false;
      const hasSpeechRecognition = Boolean(getSpeechRecognitionCtor());
      const hasSpeechSynthesis = Boolean(window.speechSynthesis);
      return hasSpeechRecognition || hasSpeechSynthesis;
    },

    canTranscribe() {
      return Boolean(getSpeechRecognitionCtor());
    },

    canSpeak() {
      if (typeof window === "undefined") return false;
      return Boolean(window.speechSynthesis);
    },

    async startListening(args: LocalVoiceRuntimeStartArgs) {
      const rec = ensureRecognition();
      if (!rec) {
        args.onError?.({
          code: "speech_recognition_unavailable",
          message: "Speech recognition non disponibile.",
        });
        return;
      }

      rec.lang = args.lang || "it-IT";

      rec.onstart = () => {
        started = true;
        args.onStatus?.("ready");
      };

      rec.onresult = (event: SpeechRecognitionEvent) => {
        if (isRecognitionSuppressed()) return;

        let finalText = "";
        let interimText = "";

        for (let i = 0; i < (event?.results?.length || 0); i += 1) {
          const part = String(event?.results?.[i]?.[0]?.transcript || "").trim();
          if (!part) continue;

          if (event?.results?.[i]?.isFinal) finalText += `${part} `;
          else interimText += `${part} `;
        }

        const liveText = `${finalText}${interimText}`.trim();
        if (!liveText) return;

        args.onStatus?.("listening");
        args.onResult?.({
          transcript: liveText,
          isFinal: finalText.trim().length > 0,
        });
      };

      rec.onerror = (event: any) => {
        const code = String(event?.error || "").trim();

        if (isRecognitionSuppressed()) return;

        args.onError?.({
          code: code || "speech_recognition_error",
          message: code
            ? `Microfono non disponibile (${code}).`
            : "Microfono non disponibile.",
        });
      };

      rec.onend = () => {
        started = false;
        args.onStatus?.("idle");
      };

      try {
        if (started) {
          try {
            rec.abort?.();
          } catch {
            //
          }
        }

        if (isRecognitionSuppressed()) {
          window.setTimeout(() => {
            void this.startListening?.(args);
          }, Math.max(120, suppressRecognitionUntil - now()));
          return;
        }

        rec.start();
      } catch (err: any) {
        args.onError?.({
          code: "speech_recognition_start_failed",
          message:
            String(err?.message || "").trim() ||
            "Voce locale non avviabile.",
        });
      }
    },

    async stopListening() {
      extendSuppressionWindow(500);

      try {
        recognition?.abort?.();
      } catch {
        //
      }

      try {
        recognition?.stop?.();
      } catch {
        //
      }

      started = false;
    },

    async speak(
      text: string,
      args?: { lang?: string; profileId?: string; voiceName?: string },
    ) {
      if (typeof window === "undefined") return;
      const synth = window.speechSynthesis;
      if (!synth) return;

      const clean = String(text || "").trim();
      if (!clean) return;

      isSpeaking = true;
      extendSuppressionWindow();

      try {
        try {
          recognition?.abort?.();
        } catch {
          //
        }

        try {
          recognition?.stop?.();
        } catch {
          //
        }

        started = false;
        synth.cancel();

        await new Promise<void>((resolve) => {
          const utterance = new SpeechSynthesisUtterance(clean);
          const speechProfile = resolveSpeechVoiceProfile(args?.profileId);
          const bestVoice = pickBestItalianVoice(
            synth.getVoices(),
            speechProfile,
            args?.voiceName,
          );

          if (bestVoice) utterance.voice = bestVoice;
          utterance.lang = args?.lang || bestVoice?.lang || "it-IT";
          utterance.rate = speechProfile.rate;
          utterance.pitch = speechProfile.pitch;
          utterance.volume = speechProfile.volume;

          utterance.onend = () => resolve();
          utterance.onerror = () => resolve();

          synth.speak(utterance);
        });
      } finally {
        isSpeaking = false;
        extendSuppressionWindow();
      }
    },

    async stopSpeaking() {
      if (typeof window === "undefined") return;
      isSpeaking = false;
      extendSuppressionWindow(700);
      window.speechSynthesis?.cancel?.();
    },
  };
}

export function ensureLocalVoiceRuntime(): LocalVoiceRuntime | null {
  if (typeof window === "undefined") return null;

  if (window.__WEPAX_LOCAL_VOICE__) {
    return window.__WEPAX_LOCAL_VOICE__ || null;
  }

  const runtime = createDefaultLocalVoiceRuntime();
  window.__WEPAX_LOCAL_VOICE__ = runtime;

  window.dispatchEvent(new CustomEvent("wepax:local-voice-ready"));
  return runtime;
}
