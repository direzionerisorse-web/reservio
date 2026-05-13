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
    ? "cursor-not-allowed border-[#f0dfc5]/10 bg-white/[0.03] text-[#f0e3d0]/24"
    : autoListen
      ? voiceSessionActive
        ? "border-emerald-300/26 bg-emerald-300/[0.14] text-emerald-50"
        : "border-[#d9c2a4]/24 bg-[#d9c2a4]/[0.12] text-[#fff2df]"
      : "border-[#f0dfc5]/12 bg-white/[0.04] text-[#f4e9d8]/78 hover:border-[#f0dfc5]/22 hover:bg-white/[0.06] hover:text-white";

  const sendButtonClass = canSend
    ? "border-emerald-400/16 bg-[linear-gradient(180deg,rgba(38,211,120,0.96),rgba(20,184,90,0.94))] text-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_10px_20px_rgba(22,163,74,0.18)] hover:brightness-110"
    : "cursor-not-allowed border-[#f0dfc5]/10 bg-white/[0.03] text-[#f0e3d0]/28 shadow-none";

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
    <footer className="relative border-t border-[#f0dfc5]/10 bg-[linear-gradient(180deg,rgba(255,248,239,0.02),rgba(255,248,239,0.05))] px-4 pb-4 pt-3">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-[linear-gradient(180deg,rgba(255,248,239,0.05),transparent)]" />

      <div className="rounded-[30px] border border-[#f0dfc5]/14 bg-[linear-gradient(180deg,rgba(255,255,255,0.045),rgba(255,255,255,0.02))] px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_12px_28px_rgba(0,0,0,0.14)]">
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
              className="nora-ui-sans min-h-[46px] max-h-[132px] w-full resize-none border-0 bg-transparent px-2 py-[10px] text-[15px] leading-6 text-[#fff5e9] placeholder:text-[#efe3cf]/40 outline-none"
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
            <div className="truncate text-[10px] text-[#efe3cf]/54">
              {secondaryText}
            </div>
            <div className="mt-0.5 text-[11px] leading-4 text-[#efe3cf]/38">
              {helperText}
            </div>
          </div>

          <div className="shrink-0 pt-[1px] text-[10px] text-[#efe3cf]/28">
            Enter per inviare
          </div>
        </div>
      </div>
    </footer>
  );
}
