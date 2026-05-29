"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  buildVoiceRuntimeConfig,
  ensureLocalVoiceRuntime,
  getLocalVoiceAvailability,
  getLocalVoiceRuntime,
  PREMIUM_VOICE_AVAILABLE,
  WAKE_WORD,
} from "@/lib/voice/localVoiceRuntime";
import type {
  LocalVoiceRuntime,
  SpeechRecognition,
  SpeechRecognitionEvent,
} from "@/lib/voice/localVoiceRuntime";

type NoraMobileVoiceStatus = "idle" | "ready" | "listening" | "error";

type UseNoraMobileVoiceRuntimeArgs = {
  disabled?: boolean;
  onTranscriptAction: (text: string, isFinal: boolean) => void;
};

function getSpeechRecognitionCtor() {
  if (typeof window === "undefined") return null;

  return (
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition ||
    null
  );
}

export function useNoraMobileVoiceRuntime({
  disabled = false,
  onTranscriptAction,
}: UseNoraMobileVoiceRuntimeArgs) {
  const [hasSpeechInput, setHasSpeechInput] = useState(false);
  const [localVoiceAvailable, setLocalVoiceAvailable] = useState(false);
  const [localVoiceCanTranscribe, setLocalVoiceCanTranscribe] = useState(false);
  const [localVoiceCanSpeak, setLocalVoiceCanSpeak] = useState(false);
  const [status, setStatus] = useState<NoraMobileVoiceStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [voiceActive, setVoiceActive] = useState(false);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const localVoiceRuntimeRef = useRef<LocalVoiceRuntime | null>(null);
  const localVoiceListeningRef = useRef(false);
  const browserVoiceListeningRef = useRef(false);
  const onTranscriptRef = useRef(onTranscriptAction);

  useEffect(() => {
    onTranscriptRef.current = onTranscriptAction;
  }, [onTranscriptAction]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    ensureLocalVoiceRuntime();

    const syncVoiceRuntime = () => {
      const runtime = getLocalVoiceRuntime();
      localVoiceRuntimeRef.current = runtime;

      const localInfo = getLocalVoiceAvailability(runtime);
      setLocalVoiceAvailable(localInfo.available);
      setLocalVoiceCanTranscribe(localInfo.canTranscribe);
      setLocalVoiceCanSpeak(localInfo.canSpeak);
      setHasSpeechInput(Boolean(getSpeechRecognitionCtor()));
    };

    syncVoiceRuntime();

    const onVoiceChanged = () => {
      syncVoiceRuntime();
    };

    window.addEventListener(
      "wepax:local-voice-ready",
      onVoiceChanged as EventListener,
    );
    window.addEventListener(
      "wepax:local-voice-changed",
      onVoiceChanged as EventListener,
    );
    window.addEventListener(
      "wepax:local-voice-unavailable",
      onVoiceChanged as EventListener,
    );

    return () => {
      window.removeEventListener(
        "wepax:local-voice-ready",
        onVoiceChanged as EventListener,
      );
      window.removeEventListener(
        "wepax:local-voice-changed",
        onVoiceChanged as EventListener,
      );
      window.removeEventListener(
        "wepax:local-voice-unavailable",
        onVoiceChanged as EventListener,
      );
    };
  }, []);

  const voiceRuntime = useMemo(() => {
    return buildVoiceRuntimeConfig({
      hasSpeechInput,
      voiceOutputEnabled: false,
      localAvailable: localVoiceAvailable,
      premiumAvailable: PREMIUM_VOICE_AVAILABLE,
      localCanTranscribe: localVoiceCanTranscribe,
      localCanSpeak: localVoiceCanSpeak,
    });
  }, [
    hasSpeechInput,
    localVoiceAvailable,
    localVoiceCanTranscribe,
    localVoiceCanSpeak,
  ]);

  const stopListening = useCallback(async () => {
    browserVoiceListeningRef.current = false;
    localVoiceListeningRef.current = false;
    setVoiceActive(false);

    try {
      recognitionRef.current?.abort?.();
    } catch {
      //
    }

    try {
      recognitionRef.current?.stop?.();
    } catch {
      //
    }

    try {
      const runtime = localVoiceRuntimeRef.current || getLocalVoiceRuntime();
      await runtime?.stopListening?.();
    } catch {
      //
    }

    setStatus((current) => (current === "error" ? current : "idle"));
  }, []);

  const scheduleStopAfterTranscript = useCallback(() => {
    window.setTimeout(() => {
      void stopListening();
    }, 300);
  }, [stopListening]);

  const startBrowserListening = useCallback(async () => {
    const SR = getSpeechRecognitionCtor();

    if (!SR) {
      setVoiceActive(false);
      setStatus("error");
      setError(
        "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.",
      );
      return;
    }

    const recognition = new SR();
    recognitionRef.current = recognition;
    recognition.lang = "it-IT";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    recognition.onstart = () => {
      browserVoiceListeningRef.current = true;
      setVoiceActive(true);
      setError(null);
      setStatus("listening");
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let finalText = "";
      let interimText = "";

      for (let i = 0; i < (event?.results?.length || 0); i += 1) {
        const part = String(event?.results?.[i]?.[0]?.transcript || "").trim();
        if (!part) continue;

        if (event?.results?.[i]?.isFinal) finalText += `${part} `;
        else interimText += `${part} `;
      }

      const finalTranscript = finalText.trim();
      const liveText = `${finalText}${interimText}`.trim();

      if (!liveText) return;

      onTranscriptRef.current(liveText, finalTranscript.length > 0);
      setStatus("listening");

      if (finalTranscript) {
        scheduleStopAfterTranscript();
      }
    };

    recognition.onerror = () => {
      browserVoiceListeningRef.current = false;
      setVoiceActive(false);
      setStatus("error");
      setError(
        "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.",
      );
    };

    recognition.onend = () => {
      browserVoiceListeningRef.current = false;
      setVoiceActive(false);
      setStatus((current) => (current === "error" ? current : "idle"));
    };

    try {
      recognition.start();
    } catch {
      browserVoiceListeningRef.current = false;
      setVoiceActive(false);
      setStatus("error");
      setError(
        "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.",
      );
    }
  }, [scheduleStopAfterTranscript]);

  const startListening = useCallback(async () => {
    if (disabled) return;

    if (!voiceRuntime.listenSupported) {
      setVoiceActive(false);
      setStatus("error");
      setError(
        "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.",
      );
      return;
    }

    setError(null);
    setStatus("ready");

    if (voiceRuntime.engine === "local") {
      const runtime = localVoiceRuntimeRef.current || getLocalVoiceRuntime();

      if (!runtime?.startListening) {
        setVoiceActive(false);
        setStatus("error");
        setError(
          "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.",
        );
        return;
      }

      try {
        await runtime.startListening({
          lang: "it-IT",
          wakeWord: WAKE_WORD,
          onStatus: (nextStatus) => {
            if (nextStatus === "listening") {
              setVoiceActive(true);
              setStatus("listening");
              return;
            }

            if (nextStatus === "ready") {
              setVoiceActive(true);
              setStatus("ready");
              return;
            }

            setVoiceActive(false);
            setStatus("idle");
          },
          onResult: (payload) => {
            const transcript = String(payload?.transcript || "").trim();
            if (!transcript) return;

            const isFinal = Boolean(payload?.isFinal);
            onTranscriptRef.current(transcript, isFinal);
            setVoiceActive(true);
            setStatus("listening");

            if (isFinal) {
              scheduleStopAfterTranscript();
            }
          },
          onError: () => {
            localVoiceListeningRef.current = false;
            setVoiceActive(false);
            setStatus("error");
            setError(
              "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.",
            );
          },
        });

        localVoiceListeningRef.current = true;
        setVoiceActive(true);
        setStatus("listening");
        return;
      } catch {
        localVoiceListeningRef.current = false;
        setVoiceActive(false);
        setStatus("error");
        setError(
          "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.",
        );
        return;
      }
    }

    await startBrowserListening();
  }, [
    disabled,
    scheduleStopAfterTranscript,
    startBrowserListening,
    voiceRuntime.engine,
    voiceRuntime.listenSupported,
  ]);

  const toggleListening = useCallback(async () => {
    if (voiceActive || localVoiceListeningRef.current || browserVoiceListeningRef.current) {
      await stopListening();
      return;
    }

    await startListening();
  }, [startListening, stopListening, voiceActive]);

  const statusLabel = useMemo(() => {
    if (error) return error;

    if (!voiceRuntime.listenSupported) {
      return "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.";
    }

    if (voiceActive && status === "listening") return "Sto ascoltando…";
    if (voiceActive && status === "ready") return "Microfono acceso.";

    return "Microfono spento. Puoi scrivere a Nora oppure usare la voce.";
  }, [error, status, voiceActive, voiceRuntime.listenSupported]);

  useEffect(() => {
    return () => {
      void stopListening();
    };
  }, [stopListening]);

  return {
    error,
    isActive: voiceActive,
    isListening: voiceActive && status === "listening",
    listenSupported: voiceRuntime.listenSupported,
    status,
    statusLabel,
    stopListening,
    toggleListening,
    voiceRuntime,
  };
}