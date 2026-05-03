"use client";

import { ChevronDown } from "lucide-react";
import {
  MessageBubble,
  TimeDivider,
  type FeedbackRating,
} from "./AssistantMessageBubble";

type AssistantAction =
  | { type: "navigate"; target: string }
  | { type: "open_new_reservation" }
  | { type: "open_tables" }
  | { type: "open_calendar" }
  | {
      type: "inject_notification";
      level: "success" | "error" | "info" | "warning";
      message: string;
    }
  | { type: "none" };

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  kind?: "welcome" | "help" | "normal";
  content: string;
  timestamp: number;
  action?: AssistantAction;
  navigateTo?: string | null;
  meta?: Record<string, unknown> & {
    usedLLM?: boolean;
    usedRAG?: boolean;
    parsedIntent?: string;
    confidence?: number;
    latencyMs?: number;
  };
};

type LaborInterviewExportFormat = "csv" | "docx";

type Props = {
  scrollRef: React.RefObject<HTMLDivElement>;
  messages: ChatMessage[];
  loading: boolean;
  unseenCount: number;
  isAtBottom: boolean;
  feedbackByMsgId: Record<string, FeedbackRating>;
  restaurantDisplayName: string;
  cleanAssistantTextForDisplayAction: (input: string) => string;
  formatConversationDividerAction: (timestamp: number) => string;
  shouldShowConversationDividerAction: (
    currentTimestamp: number,
    previousTimestamp?: number,
  ) => boolean;
  deriveSuggestedTargetAction: (msg: ChatMessage) => string | null;
  labelForSuggestedNavAction: (target: string) => string;
  onNavigateAction: (target: string) => void;
  onLaborInterviewExportAction: (
    msg: ChatMessage,
    format: LaborInterviewExportFormat,
  ) => void;
  onFeedbackAction: (msg: ChatMessage, rating: FeedbackRating) => void;
  onScrollToBottomAction: () => void;
};

export default function AssistantWidgetChatBody({
  scrollRef,
  messages,
  loading,
  unseenCount,
  isAtBottom,
  feedbackByMsgId,
  restaurantDisplayName,
  cleanAssistantTextForDisplayAction,
  formatConversationDividerAction,
  shouldShowConversationDividerAction,
  deriveSuggestedTargetAction,
  labelForSuggestedNavAction,
  onNavigateAction,
  onLaborInterviewExportAction,
  onFeedbackAction,
  onScrollToBottomAction,
}: Props) {
  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[linear-gradient(180deg,rgba(9,15,22,0.12),rgba(255,248,239,0.035))] px-3 py-3">
      <div className="pointer-events-none absolute inset-x-3 top-3 h-24 rounded-[26px] bg-[radial-gradient(circle_at_top,rgba(221,197,158,0.12),transparent_72%)] blur-2xl" />
      <div className="pointer-events-none absolute inset-3 rounded-[26px] border border-[#f0dfc5]/8" />
      <div className="pointer-events-none absolute inset-3 opacity-[0.045] [background-image:radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.78)_1px,transparent_0)] [background-size:22px_22px]" />

      <div
        ref={scrollRef}
        className="custom-scroll relative min-w-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden px-1 pr-1 text-[14px] leading-relaxed"
        role="log"
        aria-live="polite"
        aria-label="Messaggi della chat"
      >
        {messages.map((msg, index) => {
          const isAssistantNormal =
            msg.role === "assistant" &&
            msg.kind === "normal" &&
            !!msg.content?.trim();
          const canFeedback =
            isAssistantNormal && msg.id !== "welcome" && msg.id !== "help";
          const fbVal: FeedbackRating = feedbackByMsgId[msg.id] ?? 0;

          const suggested = isAssistantNormal
            ? deriveSuggestedTargetAction(msg)
            : null;
          const ctaLabel = suggested
            ? labelForSuggestedNavAction(suggested)
            : null;
          const meta = msg.meta as Record<string, unknown> | undefined;
          const canExportLaborInterviewBand =
            isAssistantNormal &&
            meta?.noraLaborInterviewBandsUsed === true &&
            meta?.noraLaborInterviewBandsSourceState === "ready" &&
            meta?.noraLaborInterviewBandsExportable !== false &&
            typeof meta?.noraLaborInterviewBandsLevel === "string" &&
            String(meta.noraLaborInterviewBandsLevel).trim().length > 0 &&
            Number(meta?.noraLaborInterviewBandsRowsCount || 0) > 0;

          const previousTs =
            index > 0 ? messages[index - 1]?.timestamp : undefined;
          const showDivider = shouldShowConversationDividerAction(
            msg.timestamp,
            previousTs,
          );

          return (
            <div key={msg.id} className="min-w-0 max-w-full space-y-2">
              {showDivider && (
                <TimeDivider
                  label={formatConversationDividerAction(msg.timestamp)}
                />
              )}

              <div className="min-w-0 max-w-full overflow-hidden">
                <MessageBubble
                  role={msg.role}
                  isSystem={msg.kind !== "normal"}
                  showFeedback={canFeedback}
                  feedbackValue={fbVal}
                  onFeedback={(rating) => onFeedbackAction(msg, rating)}
                  ctaLabel={ctaLabel || undefined}
                  timestamp={msg.timestamp}
                  restaurantName={restaurantDisplayName}
                  cleanAssistantTextForDisplay={
                    cleanAssistantTextForDisplayAction
                  }
                  ctaActions={
                    canExportLaborInterviewBand
                      ? [
                          {
                            label: "Excel",
                            title: "Scarica scheda assunzione CSV per Excel",
                            icon: "spreadsheet",
                            onClick: () => {
                              onLaborInterviewExportAction(msg, "csv");
                            },
                          },
                          {
                            label: "Word",
                            title: "Scarica scheda assunzione DOCX per Word",
                            icon: "document",
                            onClick: () => {
                              onLaborInterviewExportAction(msg, "docx");
                            },
                          },
                        ]
                      : undefined
                  }
                  onCtaClick={
                    suggested
                      ? () => {
                          onNavigateAction(suggested);
                        }
                      : undefined
                  }
                >
                  {msg.content}
                </MessageBubble>
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex min-w-0 max-w-full justify-start overflow-hidden">
            <div className="inline-flex max-w-[88%] items-center gap-2 rounded-[24px] rounded-bl-[10px] border border-[#d9c2a4]/30 bg-[linear-gradient(180deg,rgba(241,233,219,0.94),rgba(225,239,229,0.92))] px-3.5 py-2.5 text-[13px] text-slate-700 shadow-[0_16px_34px_rgba(0,0,0,0.10)] backdrop-blur-md">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-70" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
              </span>
              <span className="min-w-0 break-words">
                Sto preparando la risposta…
              </span>
            </div>
          </div>
        )}

        {unseenCount > 0 && !isAtBottom && (
          <button
            type="button"
            onClick={onScrollToBottomAction}
            className="sticky bottom-3 ml-auto mr-1 block max-w-full rounded-full border border-[#ead7bd]/26 bg-[rgba(17,24,32,0.82)] px-3 py-1.5 text-[11px] text-[#f4e9d8] shadow-[0_18px_50px_rgba(0,0,0,0.28)] backdrop-blur-xl transition-all hover:bg-[rgba(17,24,32,0.92)]"
            title="Vai all’ultima risposta"
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <ChevronDown className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                Nuove risposte {unseenCount > 1 ? `(${unseenCount})` : ""}
              </span>
            </span>
          </button>
        )}
      </div>
    </div>
  );
}