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
  meta?: {
    usedLLM?: boolean;
    usedRAG?: boolean;
    parsedIntent?: string;
    confidence?: number;
    latencyMs?: number;
  };
};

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
  onFeedbackAction,
  onScrollToBottomAction,
}: Props) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-[linear-gradient(180deg,rgba(5,10,20,0.38),rgba(255,255,255,0.02))] px-3 py-3">
      <div className="pointer-events-none absolute inset-x-3 top-3 h-20 rounded-[24px] bg-[radial-gradient(circle_at_top,rgba(103,232,249,0.085),transparent_70%)] blur-2xl" />
      <div className="pointer-events-none absolute inset-3 rounded-[26px] border border-white/[0.03]" />

      <div
        ref={scrollRef}
        className="custom-scroll relative flex-1 space-y-3 overflow-y-auto px-1 pr-1 text-[14px] leading-relaxed"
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

          const previousTs =
            index > 0 ? messages[index - 1]?.timestamp : undefined;
          const showDivider = shouldShowConversationDividerAction(
            msg.timestamp,
            previousTs,
          );

          return (
            <div key={msg.id} className="space-y-2">
              {showDivider && (
                <TimeDivider
                  label={formatConversationDividerAction(msg.timestamp)}
                />
              )}

              <MessageBubble
                role={msg.role}
                isSystem={msg.kind !== "normal"}
                showFeedback={canFeedback}
                feedbackValue={fbVal}
                onFeedback={(rating) => onFeedbackAction(msg, rating)}
                ctaLabel={ctaLabel || undefined}
                timestamp={msg.timestamp}
                restaurantName={restaurantDisplayName}
                cleanAssistantTextForDisplay={cleanAssistantTextForDisplayAction}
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
          );
        })}

        {loading && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-[24px] rounded-bl-[10px] border border-cyan-300/20 bg-[linear-gradient(180deg,rgba(16,29,57,0.99),rgba(10,18,38,0.99))] px-3.5 py-2.5 text-[13px] text-cyan-50/98 shadow-[0_16px_34px_rgba(14,165,233,0.13)] backdrop-blur-md">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-300 opacity-70" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-cyan-200" />
              </span>
              <span>Sto preparando la risposta…</span>
            </div>
          </div>
        )}

        {unseenCount > 0 && !isAtBottom && (
          <button
            type="button"
            onClick={onScrollToBottomAction}
            className="sticky bottom-3 ml-auto mr-1 block rounded-full border border-white/16 bg-black/56 px-3 py-1.5 text-[11px] text-white shadow-[0_18px_50px_rgba(0,0,0,0.35)] backdrop-blur-xl transition-all hover:bg-black/68"
            title="Vai all’ultima risposta"
          >
            <span className="inline-flex items-center gap-2">
              <ChevronDown className="h-3.5 w-3.5" />
              Nuove risposte {unseenCount > 1 ? `(${unseenCount})` : ""}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}