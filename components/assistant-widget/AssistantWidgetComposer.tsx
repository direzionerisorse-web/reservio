"use client";

import type { KeyboardEventHandler, RefObject } from "react";
import { Mic, MicOff, SendHorizonal } from "lucide-react";
import {
  AssistantWidgetFileAttachButton,
  type NoraFileImportResult,
} from "./AssistantWidgetFileAttachButton";
import type { QuickCommand } from "./config";
import type { VoiceRuntimeConfig } from "@/lib/voice/localVoiceRuntime";

type Props = {
  showUtilityBar: boolean;
  quickCommands: QuickCommand[];
  lastQuickCommandCmd: string | null;
  onQuickCommandAction: (cmd: QuickCommand) => void;
  onToggleListenAction: () => void;
  voiceRuntime: VoiceRuntimeConfig;
  autoListen: boolean;
  voiceSessionActive: boolean;
  voiceSessionStatusLabel: string;
  restaurantFooterLabel: string;
  wakeWord: string;
  loading: boolean;
  input: string;
  inputRef: RefObject<HTMLTextAreaElement>;
  onInputChangeAction: (value: string) => void;
  onKeyDownAction: KeyboardEventHandler<HTMLTextAreaElement>;
  onSendAction: () => void | Promise<void>;
  onFileImportResultAction?: (result: NoraFileImportResult) => void;
};

export default function AssistantWidgetComposer({
  onToggleListenAction,
  voiceRuntime,
  autoListen,
  voiceSessionActive,
  voiceSessionStatusLabel,
  restaurantFooterLabel,
  wakeWord,
  loading,
  input,
  inputRef,
  onInputChangeAction,
  onKeyDownAction,
  onSendAction,
  onFileImportResultAction,
}: Props) {
  const canSend = !loading && !!input.trim();

  const micButtonClass = !voiceRuntime.listenSupported
  ? "cursor-not-allowed border-[#DDE5E7] bg-[#F2F5F6] text-[#9AA7AD]"
  : autoListen
    ? voiceSessionActive
      ? "border-[#2DD4BF]/40 bg-[#E2FBF4] text-[#155E63]"
      : "border-[#2DD4BF]/28 bg-[#E2FBF4] text-[#155E63]"
    : "border-[#DDE5E7] bg-white text-[#155E63] hover:border-[#2DD4BF]/45 hover:bg-[#F7FDFC]";

  const sendButtonClass = canSend
  ? "border-[#2DD4BF] bg-[#2DD4BF] text-[#172026] shadow-[0_10px_22px_rgba(45,212,191,0.22)] hover:brightness-105"
  : "cursor-not-allowed border-[#DDE5E7] bg-[#F2F5F6] text-[#A7B3B8] shadow-none";

  const helperText = autoListen
    ? voiceSessionActive
      ? "Ti ascolto. Parla oppure continua a scrivere qui sotto."
      : voiceRuntime.canUseWakeWord
        ? `Puoi scrivere oppure dire “${wakeWord}” e poi la richiesta.`
        : voiceSessionStatusLabel || "Puoi usare la voce oppure scrivere una richiesta."
    : input.trim()
      ? "Invia la richiesta e Nora ti guiderà nel prossimo passo operativo."
      : "Chiedi un riepilogo, una priorità, una criticità oppure cosa controllare adesso.";

  const secondaryText = autoListen
    ? voiceSessionActive
      ? "Modalità voce attiva"
      : voiceRuntime.canUseWakeWord
        ? `In attesa di “${wakeWord}”`
        : "Voce pronta"
    : restaurantFooterLabel;

  return (
    <footer className="relative border-t border-[#EAE4D8] bg-[#F7F3EA] px-4 pb-4 pt-3">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-[linear-gradient(180deg,rgba(255,255,255,0.55),transparent)]" />

      <div className="rounded-[30px] border border-[#E5E9EA] bg-white px-3 py-2.5 shadow-[0_12px_28px_rgba(23,32,38,0.08)]">
        <div className="flex items-end gap-2.5">
                    <AssistantWidgetFileAttachButton
            onImportResultAction={onFileImportResultAction}
          />
          <button
            type="button"
            onClick={onToggleListenAction}
            disabled={!voiceRuntime.listenSupported}
            className={`inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full border transition-all ${micButtonClass}`}
            title={
              !voiceRuntime.listenSupported
                ? "Voce non disponibile in questo ambiente"
                : autoListen
                  ? voiceSessionActive
                    ? "Nora in ascolto"
                    : voiceRuntime.canUseWakeWord
                      ? `Voice mode pronto. Di' "${wakeWord}"`
                      : "Voice mode pronto"
                  : "Attiva voice mode"
            }
            aria-label="Microfono"
          >
            {autoListen ? (
              <Mic className="h-[17px] w-[17px]" />
            ) : (
              <MicOff className="h-[17px] w-[17px]" />
            )}
          </button>

          <div className="min-w-0 flex-1">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => onInputChangeAction(e.target.value)}
              onKeyDown={onKeyDownAction}
              placeholder={
                autoListen && voiceRuntime.canUseWakeWord
                  ? `Scrivi oppure di' "${wakeWord}" e poi la richiesta`
                  : "Scrivi a Nora cosa ti serve adesso"
              }
              rows={1}
              className="nora-ui-sans min-h-[46px] max-h-[132px] w-full resize-none border-0 bg-transparent px-2 py-[10px] text-[15px] leading-6 text-[#172026] placeholder:text-[#7B8A90] outline-none"
              aria-label="Input chat"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              void onSendAction();
            }}
            disabled={!canSend}
            className={`inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full border transition-all ${sendButtonClass}`}
            aria-label="Invia"
            title="Invia"
          >
            <SendHorizonal className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="mt-1.5 flex items-start justify-between gap-3 px-2">
          <div className="min-w-0">
            <div className="truncate text-[10px] text-[#6B7A80]">
              {secondaryText}
            </div>
            <div className="mt-0.5 text-[11px] leading-4 text-[#6B7A80]/82">
              {helperText}
            </div>
          </div>

          <div className="shrink-0 pt-[1px] text-[10px] text-[#9AA7AD]">
            Enter per inviare
          </div>
        </div>
      </div>
    </footer>
  );
}
