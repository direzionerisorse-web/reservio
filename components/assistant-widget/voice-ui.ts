export type VoiceSessionStatus =
  | "idle"
  | "ready"
  | "listening"
  | "processing"
  | "autosending"
  | "error";

export type AssistantVoiceUi = {
  label: string;
  shortLabel: string;
  hint: string;
  dotClass: string;
  pillClass: string;
  footerBadgeClass: string;
};

type BuildAssistantVoiceUiInput = {
  assistantName: string;
  wakeWordLabel: string;
  listenSupported: boolean;
  engine: "local" | "browser" | "none" | "premium";
  voiceSessionStatus: VoiceSessionStatus;
  voiceSessionActive: boolean;
  autoListen: boolean;
  isAssistantSpeaking: boolean;
};

export function buildAssistantVoiceUi({
  assistantName,
  wakeWordLabel,
  listenSupported,
  engine,
  voiceSessionStatus,
  voiceSessionActive,
  autoListen,
  isAssistantSpeaking,
}: BuildAssistantVoiceUiInput): AssistantVoiceUi {
  if (!listenSupported) {
    return {
      label: "Solo testo",
      shortLabel: "",
      hint: "",
      dotClass: "bg-white/35",
      pillClass: "border-white/12 bg-white/[0.06] text-white/76",
      footerBadgeClass: "border-white/12 bg-white/[0.06] text-white/78",
    };
  }

  if (voiceSessionStatus === "error") {
    return {
      label: "Microfono da controllare",
      shortLabel: "",
      hint:
        engine === "local" || engine === "premium"
          ? "Controlla la voce."
          : "Controlla i permessi del browser.",
      dotClass:
        "bg-rose-400 shadow-[0_0_14px_rgba(244,63,94,0.6)]",
      pillClass:
        "border-rose-300/24 bg-rose-400/14 text-rose-100",
      footerBadgeClass:
        "border-rose-300/24 bg-rose-400/14 text-rose-100",
    };
  }

  if (voiceSessionStatus === "processing" && isAssistantSpeaking) {
    return {
      label: `${assistantName} sta parlando`,
      shortLabel: "",
      hint: "Ti rispondo e poi torno pronta.",
      dotClass:
        "bg-violet-300 shadow-[0_0_14px_rgba(196,181,253,0.55)]",
      pillClass:
        "border-violet-300/24 bg-violet-400/14 text-violet-100",
      footerBadgeClass:
        "border-violet-300/24 bg-violet-400/14 text-violet-100",
    };
  }

  if (voiceSessionStatus === "processing") {
    return {
      label: "Sto preparando la risposta",
      shortLabel: "",
      hint: "Sto leggendo la richiesta sulla schermata attiva.",
      dotClass:
        "bg-violet-300 shadow-[0_0_14px_rgba(196,181,253,0.55)]",
      pillClass:
        "border-violet-300/24 bg-violet-400/14 text-violet-100",
      footerBadgeClass:
        "border-violet-300/24 bg-violet-400/14 text-violet-100",
    };
  }

  if (voiceSessionStatus === "autosending") {
    return {
      label: "Richiesta in partenza",
      shortLabel: "",
      hint: "Comando raccolto e inviato.",
      dotClass:
        "bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.75)]",
      pillClass:
        "border-emerald-300/24 bg-emerald-400/14 text-emerald-100",
      footerBadgeClass:
        "border-emerald-300/24 bg-emerald-400/14 text-emerald-100",
    };
  }

  if (voiceSessionStatus === "listening" || voiceSessionActive) {
    return {
      label: `${assistantName} in ascolto`,
      shortLabel: "",
      hint: "Parla con calma. Quando ti fermi preparo l’invio.",
      dotClass:
        "bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.75)]",
      pillClass:
        "border-emerald-300/24 bg-emerald-400/14 text-emerald-100",
      footerBadgeClass:
        "border-emerald-300/24 bg-emerald-400/14 text-emerald-100",
    };
  }

  if (autoListen) {
    return {
      label: `${assistantName} pronta`,
      shortLabel: "",
      hint: `Di' “${wakeWordLabel}” e poi la richiesta.`,
      dotClass:
        "bg-cyan-300 shadow-[0_0_14px_rgba(103,232,249,0.45)]",
      pillClass:
        "border-cyan-300/24 bg-cyan-400/14 text-cyan-100",
      footerBadgeClass:
        "border-cyan-300/24 bg-cyan-400/14 text-cyan-100",
    };
  }

  return {
    label: "",
    shortLabel: "",
    hint: "",
    dotClass: "bg-white/45",
    pillClass: "border-white/12 bg-white/[0.06] text-white/78",
    footerBadgeClass: "border-white/12 bg-white/[0.06] text-white/78",
  };
}