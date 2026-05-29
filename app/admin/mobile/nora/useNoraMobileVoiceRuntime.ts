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
      if (localVoiceListeningRef.current) {
        const runtime = localVoiceRuntimeRef.current || getLocalVoiceRuntime();
        await runtime?.stopListening?.();
      }
    } catch {
      //
    }

    localVoiceListeningRef.current = false;
    setStatus((current) => (current === "error" ? current : "idle"));
  }, []);

  const startBrowserListening = useCallback(async () => {
    const SR = getSpeechRecognitionCtor();

    if (!SR) {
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

      const liveText = `${finalText}${interimText}`.trim();
      if (!liveText) return;

      onTranscriptRef.current(liveText, finalText.trim().length > 0);
      setStatus("listening");
    };

    recognition.onerror = () => {
      browserVoiceListeningRef.current = false;
      setStatus("error");
      setError(
        "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.",
      );
    };

    recognition.onend = () => {
      browserVoiceListeningRef.current = false;
      setStatus((current) => (current === "error" ? current : "ready"));
    };

    try {
      recognition.start();
    } catch {
      browserVoiceListeningRef.current = false;
      setStatus("error");
      setError(
        "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.",
      );
    }
  }, []);

  const startListening = useCallback(async () => {
    if (disabled) return;

    if (!voiceRuntime.listenSupported) {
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
              setStatus("listening");
              return;
            }

            if (nextStatus === "ready") {
              setStatus("ready");
              return;
            }

            setStatus("idle");
          },
          onResult: (payload) => {
            const transcript = String(payload?.transcript || "").trim();
            if (!transcript) return;

            onTranscriptRef.current(transcript, Boolean(payload?.isFinal));
            setStatus("listening");
          },
          onError: () => {
            localVoiceListeningRef.current = false;
            setStatus("error");
            setError(
              "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.",
            );
          },
        });

        localVoiceListeningRef.current = true;
        setStatus("listening");
        return;
      } catch {
        localVoiceListeningRef.current = false;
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
    startBrowserListening,
    voiceRuntime.engine,
    voiceRuntime.listenSupported,
  ]);

  const toggleListening = useCallback(async () => {
    if (localVoiceListeningRef.current || browserVoiceListeningRef.current) {
      await stopListening();
      return;
    }

    await startListening();
  }, [startListening, stopListening]);

  const statusLabel = useMemo(() => {
    if (error) return error;

    if (!voiceRuntime.listenSupported) {
      return "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.";
    }

    if (status === "listening") return "Sto ascoltando…";
    if (status === "ready") return "Microfono pronto.";

    return "Puoi scrivere a Nora oppure usare il microfono.";
  }, [error, status, voiceRuntime.listenSupported]);

  useEffect(() => {
    return () => {
      void stopListening();
    };
  }, [stopListening]);

  return {
    error,
    isListening: status === "listening",
    listenSupported: voiceRuntime.listenSupported,
    status,
    statusLabel,
    stopListening,
    toggleListening,
    voiceRuntime,
  };
}