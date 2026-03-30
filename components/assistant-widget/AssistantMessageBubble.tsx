"use client";

import {
  ArrowRight,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import NoraAvatar from "./NoraAvatar";
import { formatMessageTime } from "./ui-helpers";

export type FeedbackRating = -1 | 0 | 1;

export interface MessageBubbleProps {
  role: "user" | "assistant";
  isSystem?: boolean;
  children: any;
  showFeedback?: boolean;
  feedbackValue?: FeedbackRating;
  onFeedback?: (rating: FeedbackRating) => void;
  ctaLabel?: string;
  onCtaClick?: () => void;
  timestamp?: number;
  restaurantName?: string;
  cleanAssistantTextForDisplay?: (input: string) => string;
}

export function TimeDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 py-1">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      <div className="rounded-full border border-white/10 bg-[rgba(9,14,27,0.86)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/56 backdrop-blur-md">
        {label}
      </div>
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
    </div>
  );
}

export function MessageBubble({
  role,
  isSystem = false,
  children,
  showFeedback = false,
  feedbackValue = 0,
  onFeedback,
  ctaLabel,
  onCtaClick,
  timestamp,
  cleanAssistantTextForDisplay,
}: MessageBubbleProps) {
  const isUser = role === "user";

  const renderedContent =
    typeof children === "string" && !isUser && cleanAssistantTextForDisplay
      ? cleanAssistantTextForDisplay(children)
      : children;

  const timeLabel = timestamp ? formatMessageTime(timestamp) : "";

  if (isSystem) {
    return (
      <div className="flex justify-center py-1.5">
        <div className="max-w-[72%] rounded-[16px] border border-white/[0.07] bg-[rgba(14,20,32,0.82)] px-4 py-2.5 text-center text-[13px] leading-5 text-white/82 shadow-[0_6px_18px_rgba(0,0,0,0.10)] backdrop-blur-sm">
          <div>{renderedContent}</div>
          {timeLabel ? (
            <div className="mt-1.5 text-[10px] text-white/36">{timeLabel}</div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={isUser ? "max-w-[72%]" : "max-w-[68%]"}>
        {!isUser && (
          <div className="mb-1.5 pl-1">
            <NoraAvatar className="h-[20px] w-[20px] shrink-0" />
          </div>
        )}

        <div
          className={`px-4 py-3 text-[14px] leading-[1.8] shadow-[0_6px_16px_rgba(0,0,0,0.10)] ${
            isUser
              ? "rounded-[18px] rounded-br-[5px] bg-[linear-gradient(180deg,rgba(52,211,153,0.98),rgba(16,185,129,0.94))] text-slate-950"
              : "rounded-[18px] rounded-bl-[5px] border border-white/[0.04] bg-[rgba(12,18,31,0.92)] text-white/92"
          }`}
        >
          <div className="whitespace-pre-wrap break-words">{renderedContent}</div>

          <div
            className={`mt-2.5 flex items-end ${
              !isUser && !!ctaLabel && typeof onCtaClick === "function"
                ? "justify-between gap-3"
                : "justify-end"
            }`}
          >
            {!isUser && !!ctaLabel && typeof onCtaClick === "function" ? (
              <button
                type="button"
                onClick={onCtaClick}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium text-white/66 transition-all hover:bg-white/[0.08] hover:text-white/88"
                title={ctaLabel}
              >
                <ArrowRight className="h-3 w-3" />
                <span>{ctaLabel}</span>
              </button>
            ) : (
              <span />
            )}

            {timeLabel ? (
              <div
                className={`shrink-0 text-[10px] ${
                  isUser ? "text-slate-900/52" : "text-white/34"
                }`}
              >
                {timeLabel}
              </div>
            ) : null}
          </div>
        </div>

        {showFeedback && !isUser && (
          <div className="mt-1.5 flex items-center justify-end gap-1.5 pr-1">
            <button
              type="button"
              onClick={() => onFeedback?.(1)}
              title="Utile"
              className={`flex h-7 w-7 items-center justify-center rounded-full border transition-all ${
                feedbackValue === 1
                  ? "border-emerald-300/24 bg-emerald-400/12 text-emerald-100"
                  : "border-white/8 bg-white/[0.04] text-white/54 hover:bg-white/[0.08] hover:text-white/84"
              }`}
            >
              <ThumbsUp className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onFeedback?.(-1)}
              title="Non utile"
              className={`flex h-7 w-7 items-center justify-center rounded-full border transition-all ${
                feedbackValue === -1
                  ? "border-rose-300/24 bg-rose-400/12 text-rose-100"
                  : "border-white/8 bg-white/[0.04] text-white/54 hover:bg-white/[0.08] hover:text-white/84"
              }`}
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>

            {feedbackValue !== 0 && (
              <button
                type="button"
                onClick={() => onFeedback?.(0)}
                title="Annulla"
                className="inline-flex h-7 items-center gap-1 rounded-full border border-white/8 bg-white/[0.04] px-2 text-[10px] text-white/66 transition-all hover:bg-white/[0.08] hover:text-white/88"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Annulla</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}