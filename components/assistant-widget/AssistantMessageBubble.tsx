"use client";

import { ArrowRight, RotateCcw, Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";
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
    <div className="flex items-center gap-3 py-1.5">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-cyan-300/18 to-white/5" />
      <div className="rounded-full border border-white/12 bg-[rgba(8,14,28,0.94)] px-3 py-1 text-[10px] font-semibold tracking-[0.14em] text-white/58 uppercase shadow-[0_12px_28px_rgba(0,0,0,0.22)] backdrop-blur-md">
        {label}
      </div>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-cyan-300/18 to-white/5" />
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
  restaurantName,
  cleanAssistantTextForDisplay,
}: MessageBubbleProps) {
  const isUser = role === "user";

  const userClasses =
    "border border-emerald-300/16 bg-[linear-gradient(135deg,rgba(59,211,170,0.98),rgba(34,197,94,0.93))] text-slate-950 shadow-[0_18px_28px_rgba(20,184,166,0.18)] rounded-[23px] rounded-br-[9px]";
  const assistantClasses = isSystem
    ? "border border-white/12 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(255,255,255,0.045))] text-white/92 backdrop-blur-md rounded-[22px] shadow-[0_14px_32px_rgba(0,0,0,0.20)]"
    : "border border-cyan-300/16 bg-[linear-gradient(180deg,rgba(18,33,66,0.99),rgba(10,18,38,0.99))] text-slate-50 shadow-[0_18px_38px_rgba(34,211,238,0.12)] backdrop-blur-md rounded-[24px] rounded-bl-[10px]";

  const renderedContent =
    typeof children === "string" && !isUser && cleanAssistantTextForDisplay
      ? cleanAssistantTextForDisplay(children)
      : children;

  const timeLabel = formatMessageTime(timestamp || 0);
  const noraLabel = restaurantName ? `Nora • ${restaurantName}` : "Nora";

  if (isSystem) {
    return (
      <div className="flex justify-center py-1">
        <div className="max-w-[92%]">
          <div className="rounded-[24px] border border-white/12 bg-[linear-gradient(180deg,rgba(17,27,48,0.97),rgba(12,18,34,0.96))] px-4 py-3 text-center text-[13px] leading-5 text-white/93 shadow-[0_18px_34px_rgba(0,0,0,0.24)]">
            <div>{renderedContent}</div>
            {timeLabel && (
              <div className="mt-2 text-[10px] text-white/54">{timeLabel}</div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className="max-w-[84%]">
        <div
          className={`whitespace-pre-wrap px-4 py-3.5 text-[14px] leading-6 ${
            isUser ? userClasses : assistantClasses
          }`}
        >
          {!isUser && (
            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-100/70">
              <Sparkles className="h-3 w-3" />
              <span>{noraLabel}</span>
            </div>
          )}

          <div>{renderedContent}</div>

          {!isUser && !!ctaLabel && typeof onCtaClick === "function" && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={onCtaClick}
                className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/18 bg-cyan-300/14 px-2.5 py-1 text-[11px] text-cyan-50 transition-all hover:bg-cyan-300/20"
                title={ctaLabel}
              >
                <ArrowRight className="h-3 w-3" />
                <span className="font-medium">{ctaLabel}</span>
              </button>
            </div>
          )}

          {timeLabel && (
            <div
              className={`mt-2 text-[10px] ${
                isUser ? "text-slate-900/62 text-right" : "text-slate-300/52 text-left"
              }`}
            >
              {timeLabel}
            </div>
          )}
        </div>

        {showFeedback && !isUser && (
          <div className="mt-1.5 flex items-center justify-end gap-1.5 pr-1">
            <button
              type="button"
              onClick={() => onFeedback?.(1)}
              title="Utile"
              className={`flex h-7 w-7 items-center justify-center rounded-full transition-all ${
                feedbackValue === 1
                  ? "bg-emerald-400/14 text-emerald-100 shadow-[0_0_14px_rgba(16,185,129,0.14)]"
                  : "bg-white/[0.05] text-white/64 hover:bg-white/[0.10] hover:text-white"
              }`}
            >
              <ThumbsUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onFeedback?.(-1)}
              title="Non utile"
              className={`flex h-7 w-7 items-center justify-center rounded-full transition-all ${
                feedbackValue === -1
                  ? "bg-rose-400/14 text-rose-100 shadow-[0_0_14px_rgba(244,63,94,0.14)]"
                  : "bg-white/[0.05] text-white/64 hover:bg-white/[0.10] hover:text-white"
              }`}
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>
            {feedbackValue !== 0 && (
              <button
                type="button"
                onClick={() => onFeedback?.(0)}
                title="Annulla"
                className="inline-flex h-7 items-center gap-1 rounded-full bg-white/[0.05] px-2 text-[10px] text-white/72 transition-all hover:bg-white/[0.10] hover:text-white"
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