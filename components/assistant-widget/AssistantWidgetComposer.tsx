"use client";

import type { KeyboardEventHandler, RefObject } from "react";
import { Mic, MicOff, SendHorizonal } from "lucide-react";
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
};

export default function AssistantWidgetComposer({
  showUtilityBar,
  quickCommands,
  lastQuickCommandCmd,
  onQuickCommandAction,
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
}: Props) {
  return (
    <footer className="relative border-t border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.042),rgba(255,255,255,0.068))] px-3 pb-3 pt-2.5">
      {showUtilityBar && (
        <div className="mb-2 -mx-1 overflow-x-auto pb-1">
          <div className="flex min-w-max gap-1.5 px-1">
            {quickCommands.map((cmd) => {
              const Icon = cmd.icon;
              const isSelected = lastQuickCommandCmd === cmd.cmd;

              return (
                <button
                  key={cmd.cmd}
                  type="button"
                  onClick={() => onQuickCommandAction(cmd)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-medium whitespace-nowrap transition-all ${
                    isSelected
                      ? "border-cyan-300/40 bg-[linear-gradient(180deg,rgba(56,189,248,0.26),rgba(14,165,233,0.16))] text-white shadow-[0_12px_26px_rgba(56,189,248,0.18)] ring-1 ring-cyan-300/16"
                      : "border-white/10 bg-white/[0.055] text-white/74 hover:border-white/18 hover:bg-white/[0.10] hover:text-white"
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{cmd.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex items-end gap-2.5">
        <button
          type="button"
          onClick={onToggleListenAction}
          disabled={!voiceRuntime.listenSupported}
          className={`group relative flex h-12 w-12 shrink-0 items-center justify-center rounded-[20px] border transition-all ${
            !voiceRuntime.listenSupported
              ? "cursor-not-allowed border-white/8 bg-white/[0.04] text-white/30"
              : autoListen
                ? voiceSessionActive
                  ? "border-emerald-300/40 bg-[linear-gradient(180deg,rgba(16,185,129,0.28),rgba(5,150,105,0.18))] text-emerald-50 shadow-[0_0_30px_rgba(16,185,129,0.22)] ring-1 ring-emerald-300/16"
                  : "border-cyan-300/40 bg-[linear-gradient(180deg,rgba(56,189,248,0.28),rgba(14,165,233,0.18))] text-cyan-50 shadow-[0_0_30px_rgba(56,189,248,0.22)] ring-1 ring-cyan-300/16"
                : "border-white/12 bg-white/[0.06] text-white/84 hover:border-white/18 hover:bg-white/[0.11] hover:text-white"
          }`}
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
            <Mic className="h-[18px] w-[18px]" />
          ) : (
            <MicOff className="h-[18px] w-[18px]" />
          )}
        </button>

        <div className="flex-1">
          <div className="rounded-[28px] border border-white/14 bg-[linear-gradient(180deg,rgba(255,255,255,0.085),rgba(255,255,255,0.04))] p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_18px_40px_rgba(0,0,0,0.24)]">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => onInputChangeAction(e.target.value)}
              onKeyDown={onKeyDownAction}
              placeholder={
                autoListen && voiceRuntime.canUseWakeWord
                  ? `Scrivi oppure di' "${wakeWord}" e poi la richiesta`
                  : "Scrivi una richiesta a Nora"
              }
              rows={2}
              className="min-h-[60px] max-h-[150px] w-full resize-none rounded-[22px] border-0 bg-transparent px-3.5 py-3 text-[14px] leading-6 text-white placeholder:text-white/42 outline-none"
              aria-label="Input chat"
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-3 px-1 text-[10px]">
            <div className="text-white/52">
              {autoListen
                ? voiceSessionActive
                  ? "Nora in ascolto"
                  : voiceRuntime.canUseWakeWord
                    ? `Attendo “${wakeWord}”`
                    : voiceSessionStatusLabel
                : restaurantFooterLabel}
            </div>

            <div className="text-white/48">Enter per inviare</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            void onSendAction();
          }}
          disabled={loading || !input.trim()}
          className="inline-flex h-12 min-w-[132px] shrink-0 items-center justify-center gap-2 rounded-[20px] border border-cyan-200/30 bg-[linear-gradient(135deg,#D8FBFF_0%,#9CF2FF_20%,#53E1FF_52%,#1FB8F4_78%,#0EA5E9_100%)] px-4 text-[13px] font-semibold text-slate-950 shadow-[0_18px_38px_rgba(14,165,233,0.28)] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
          aria-label="Invia"
        >
          <SendHorizonal className="h-4 w-4 shrink-0" />
          <span className="truncate">Invia</span>
        </button>
      </div>
    </footer>
  );
}