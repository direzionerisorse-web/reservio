"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  buildVoiceRuntimeConfig,
  ensureLocalVoiceRuntime,
  getLocalVoiceAvailability,
  getLocalVoiceRuntime,
  PREMIUM_VOICE_AVAILABLE,
} from "@/lib/voice/localVoiceRuntime";
import type {
  LocalVoiceRuntime,
  SpeechRecognition,
  SpeechRecognitionEvent,
} from "@/lib/voice/localVoiceRuntime";

type NoraMobileVoiceStatus = "idle" | "ready" | "listening" | "error";

type UseNoraMobileVoiceRuntimeArgs = {
  disabled?: boolean;
  voiceOutputEnabled?: boolean;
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

function readSpeechErrorMessage(errorCode: string) {
  if (errorCode === "not-allowed" || errorCode === "service-not-allowed") {
    return "Il microfono non è autorizzato. Controlla i permessi del browser e riprova.";
  }

  if (errorCode === "no-speech") {
    return "Non ho sentito la voce. Premi il microfono e parla vicino al telefono.";
  }

  if (errorCode === "audio-capture") {
    return "Il microfono non risulta disponibile. Controlla il dispositivo e riprova.";
  }

  if (errorCode === "network") {
    return "Il browser non riesce a trascrivere la voce in questo momento. Puoi scrivere a Nora.";
  }

  return "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.";
}

export function useNoraMobileVoiceRuntime({
  disabled = false,
  voiceOutputEnabled = false,
  onTranscriptAction,
}: UseNoraMobileVoiceRuntimeArgs) {
  const [hasSpeechInput, setHasSpeechInput] = useState(false);
  const [localVoiceAvailable, setLocalVoiceAvailable] = useState(false);
  const [localVoiceCanTranscribe, setLocalVoiceCanTranscribe] = useState(false);
  const [localVoiceCanSpeak, setLocalVoiceCanSpeak] = useState(false);
  const [status, setStatus] = useState<NoraMobileVoiceStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [voiceActive, setVoiceActive] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const localVoiceRuntimeRef = useRef<LocalVoiceRuntime | null>(null);
  const browserVoiceListeningRef = useRef(false);
  const receivedTranscriptRef = useRef(false);
  const manualStopRef = useRef(false);
  const noSpeechTimeoutRef = useRef<number | null>(null);
  const onTranscriptRef = useRef(onTranscriptAction);

  useEffect(() => {
    onTranscriptRef.current = onTranscriptAction;
  }, [onTranscriptAction]);

  const clearNoSpeechTimeout = useCallback(() => {
    if (noSpeechTimeoutRef.current === null) return;

    window.clearTimeout(noSpeechTimeoutRef.current);
    noSpeechTimeoutRef.current = null;
  }, []);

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
      clearNoSpeechTimeout();
    };
  }, [clearNoSpeechTimeout]);

  const voiceRuntime = useMemo(() => {
    return buildVoiceRuntimeConfig({
      hasSpeechInput,
      voiceOutputEnabled,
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
    voiceOutputEnabled,
  ]);

  const stopSpeaking = useCallback(async () => {
    const runtime = localVoiceRuntimeRef.current || getLocalVoiceRuntime();

    try {
      await runtime?.stopSpeaking?.();
    } finally {
      setSpeaking(false);
    }
  }, []);

  const stopListening = useCallback(async () => {
    manualStopRef.current = true;
    browserVoiceListeningRef.current = false;
    setVoiceActive(false);
    clearNoSpeechTimeout();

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

    recognitionRef.current = null;

    try {
      const runtime = localVoiceRuntimeRef.current || getLocalVoiceRuntime();
      await runtime?.stopListening?.();
    } catch {
      //
    }

    setStatus((current) => (current === "error" ? current : "idle"));
  }, [clearNoSpeechTimeout]);

  const startListening = useCallback(async () => {
    if (disabled) return;

    await stopSpeaking();

    const SR = getSpeechRecognitionCtor();

    if (!SR) {
      setVoiceActive(false);
      setStatus("error");
      setError(
        "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.",
      );
      return;
    }

    manualStopRef.current = false;
    receivedTranscriptRef.current = false;
    clearNoSpeechTimeout();
    setError(null);
    setStatus("ready");

    const recognition = new SR();
    recognitionRef.current = recognition;

    recognition.lang = "it-IT";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    try {
      recognition.continuous = true;
    } catch {
      //
    }

    recognition.onstart = () => {
      browserVoiceListeningRef.current = true;
      setVoiceActive(true);
      setError(null);
      setStatus("listening");

      clearNoSpeechTimeout();
      noSpeechTimeoutRef.current = window.setTimeout(() => {
        if (receivedTranscriptRef.current) return;

        setStatus("error");
        setError(
          "Il browser ha aperto il microfono, ma non ha restituito testo. Prova Chrome/Edge aggiornato e controlla i permessi del microfono.",
        );
        void stopListening();
      }, 9000);
    };

    recognition.onaudiostart = () => {
      setVoiceActive(true);
      setStatus("listening");
    };

    recognition.onspeechstart = () => {
      setVoiceActive(true);
      setStatus("listening");
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let finalText = "";
      let interimText = "";

      for (let i = 0; i < (event?.results?.length || 0); i += 1) {
        const part = String(event?.results?.[i]?.[0]?.transcript || "").trim();
        if (!part) continue;

        if (event?.results?.[i]?.isFinal) {
          finalText += `${part} `;
        } else {
          interimText += `${part} `;
        }
      }

      const finalTranscript = finalText.trim();
      const liveText = `${finalText}${interimText}`.trim();

      if (!liveText) return;

      receivedTranscriptRef.current = true;
      clearNoSpeechTimeout();
      setError(null);
      setStatus("listening");

      onTranscriptRef.current(liveText, finalTranscript.length > 0);

      if (finalTranscript) {
        window.setTimeout(() => {
          void stopListening();
        }, 350);
      }
    };

    recognition.onnomatch = () => {
      if (receivedTranscriptRef.current) return;

      setStatus("error");
      setError(
        "Non sono riuscita a trasformare la voce in testo. Riprova con una frase breve.",
      );
    };

    recognition.onerror = (event: any) => {
      const code = String(event?.error || "").trim();

      browserVoiceListeningRef.current = false;
      setVoiceActive(false);
      clearNoSpeechTimeout();
      setStatus("error");
      setError(readSpeechErrorMessage(code));
    };

    recognition.onend = () => {
      browserVoiceListeningRef.current = false;
      setVoiceActive(false);
      clearNoSpeechTimeout();

      if (!manualStopRef.current && !receivedTranscriptRef.current) {
        setStatus("error");
        setError(
          "Il browser ha chiuso l’ascolto senza restituire testo. Controlla permessi microfono o prova da Chrome/Edge.",
        );
        return;
      }

      setStatus((current) => (current === "error" ? current : "idle"));
    };

    try {
      recognition.start();
    } catch {
      browserVoiceListeningRef.current = false;
      setVoiceActive(false);
      clearNoSpeechTimeout();
      setStatus("error");
      setError(
        "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.",
      );
    }
  }, [clearNoSpeechTimeout, disabled, stopListening, stopSpeaking]);

  const toggleListening = useCallback(async () => {
    if (voiceActive || browserVoiceListeningRef.current) {
      await stopListening();
      return;
    }

    await startListening();
  }, [startListening, stopListening, voiceActive]);

  const speak = useCallback(
    async (text: string) => {
      const clean = String(text || "").trim();

      if (!clean || !voiceOutputEnabled || !voiceRuntime.canSpeakReplies) {
        return;
      }

      const runtime = localVoiceRuntimeRef.current || getLocalVoiceRuntime();

      if (!runtime?.speak) return;

      await stopListening();
      setSpeaking(true);

      try {
        await runtime.speak(clean, {
          lang: "it-IT",
          profileId: voiceRuntime.profileId,
        });
      } finally {
        setSpeaking(false);
      }
    },
    [
      stopListening,
      voiceOutputEnabled,
      voiceRuntime.canSpeakReplies,
      voiceRuntime.profileId,
    ],
  );

  const statusLabel = useMemo(() => {
    if (error) return error;

    if (speaking) return "Nora sta parlando.";

    if (!hasSpeechInput) {
      return "Il microfono non è disponibile su questo browser. Puoi scrivere a Nora.";
    }

    if (voiceActive && status === "listening") {
      return "Sto ascoltando… parla ora.";
    }

    if (voiceActive && status === "ready") {
      return "Microfono acceso. Parla ora.";
    }

    if (voiceOutputEnabled && voiceRuntime.canSpeakReplies) {
      return "Risposte vocali attive. Puoi leggere o ascoltare Nora.";
    }

    return "Solo lettura. Puoi scrivere a Nora oppure usare la voce.";
  }, [
    error,
    hasSpeechInput,
    speaking,
    status,
    voiceActive,
    voiceOutputEnabled,
    voiceRuntime.canSpeakReplies,
  ]);

  useEffect(() => {
    return () => {
      void stopListening();
      void stopSpeaking();
    };
  }, [stopListening, stopSpeaking]);

  return {
    canSpeak: voiceRuntime.canSpeakReplies,
    error,
    isActive: voiceActive,
    isListening: voiceActive && status === "listening",
    isSpeaking: speaking,
    listenSupported: hasSpeechInput,
    speak,
    status,
    statusLabel,
    stopListening,
    stopSpeaking,
    toggleListening,
    voiceRuntime,
  };
}