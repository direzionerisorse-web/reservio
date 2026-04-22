"use client";

import {
  ArrowRight,
  FileSpreadsheet,
  FileText,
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
  ctaActions?: Array<{
    label: string;
    title?: string;
    icon?: "spreadsheet" | "document";
    onClick: () => void;
  }>;
  timestamp?: number;
  restaurantName?: string;
  cleanAssistantTextForDisplay?: (input: string) => string;
}

export function TimeDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 py-1">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#ebd7bb]/20 to-transparent" />
      <div className="rounded-full border border-[#f0dec5]/16 bg-[rgba(16,22,30,0.84)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#f2e6d3]/58 backdrop-blur-md">
        {label}
      </div>
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#ebd7bb]/20 to-transparent" />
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
  ctaActions,
  timestamp,
  cleanAssistantTextForDisplay,
}: MessageBubbleProps) {
  const isUser = role === "user";

  const renderedContent =
    typeof children === "string" && !isUser && cleanAssistantTextForDisplay
      ? cleanAssistantTextForDisplay(children)
      : children;

  const timeLabel = timestamp ? formatMessageTime(timestamp) : "";
  const hasPrimaryCta = !isUser && !!ctaLabel && typeof onCtaClick === "function";
  const visibleCtaActions = !isUser && Array.isArray(ctaActions) ? ctaActions : [];
  const hasCtaArea = hasPrimaryCta || visibleCtaActions.length > 0;

  if (isSystem) {
    return (
      <div className="flex justify-center py-1.5">
        <div className="max-w-[72%] rounded-[18px] border border-[#f0dec4]/16 bg-[linear-gradient(180deg,rgba(34,42,52,0.84),rgba(17,23,31,0.88))] px-4 py-2.5 text-center text-[13px] leading-5 text-[#f2e8d8]/82 shadow-[0_10px_28px_rgba(0,0,0,0.14)] backdrop-blur-sm">
          <div>{renderedContent}</div>
          {timeLabel ? (
            <div className="mt-1.5 text-[10px] text-[#f2e8d8]/36">
              {timeLabel}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={isUser ? "max-w-[72%]" : "max-w-[74%]"}>
        <div
          className={`flex items-end gap-2.5 ${
            isUser ? "justify-end" : "justify-start"
          }`}
        >
          {!isUser ? (
            <div className="mb-1 shrink-0">
              <NoraAvatar className="h-[36px] w-[36px] shrink-0 rounded-full ring-1 ring-[#f4dfc2]/20 shadow-[0_10px_22px_rgba(0,0,0,0.16)]" />
            </div>
          ) : null}

          <div
            className={`relative px-4 py-3 text-[14px] leading-[1.8] shadow-[0_12px_24px_rgba(0,0,0,0.10)] ${
              isUser
                ? "rounded-[20px] rounded-br-[6px] bg-[linear-gradient(180deg,rgba(52,211,153,0.98),rgba(16,185,129,0.94))] text-slate-950"
                : "rounded-[20px] rounded-bl-[6px] border border-[#d9c2a4]/34 bg-[linear-gradient(180deg,rgba(241,233,219,0.98),rgba(225,239,229,0.96))] text-slate-800"
            }`}
          >
            {!isUser ? (
              <div className="pointer-events-none absolute left-[-6px] top-[22px] h-3.5 w-3.5 rotate-45 border-b border-l border-[#d9c2a4]/34 bg-[rgba(233,238,226,0.96)]" />
            ) : null}

            <div className="whitespace-pre-wrap break-words">
              {renderedContent}
            </div>

            <div
              className={`mt-2.5 flex items-end ${
                hasCtaArea
                  ? "justify-between gap-3"
                  : "justify-end"
              }`}
            >
              {hasCtaArea ? (
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {hasPrimaryCta ? (
                    <button
                      type="button"
                      onClick={onCtaClick}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#cdb79c]/60 bg-white/38 px-2.5 py-1 text-[10px] font-semibold text-slate-700 transition-all hover:bg-white/62 hover:text-slate-900"
                      title={ctaLabel}
                    >
                      <ArrowRight className="h-3 w-3" />
                      <span>{ctaLabel}</span>
                    </button>
                  ) : null}

                  {visibleCtaActions.map((action) => {
                    const Icon =
                      action.icon === "document" ? FileText : FileSpreadsheet;
                    return (
                      <button
                        key={action.label}
                        type="button"
                        onClick={action.onClick}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#cdb79c]/60 bg-white/38 px-2.5 py-1 text-[10px] font-semibold text-slate-700 transition-all hover:bg-white/62 hover:text-slate-900"
                        title={action.title || action.label}
                      >
                        <Icon className="h-3 w-3" />
                        <span>{action.label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span />
              )}

              {timeLabel ? (
                <div
                  className={`shrink-0 text-[10px] ${
                    isUser ? "text-slate-900/50" : "text-slate-500/78"
                  }`}
                >
                  {timeLabel}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {showFeedback && !isUser && (
          <div className="mt-1.5 flex items-center justify-start gap-1.5 pl-11">
            <button
              type="button"
              onClick={() => onFeedback?.(1)}
              title="Utile"
              className={`flex h-7 w-7 items-center justify-center rounded-full border transition-all ${
                feedbackValue === 1
                  ? "border-emerald-400/30 bg-emerald-500/12 text-emerald-700"
                  : "border-[#e0cdb4]/40 bg-[rgba(255,249,241,0.26)] text-slate-500 hover:bg-[rgba(255,249,241,0.5)] hover:text-slate-700"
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
                  ? "border-rose-400/30 bg-rose-500/12 text-rose-700"
                  : "border-[#e0cdb4]/40 bg-[rgba(255,249,241,0.26)] text-slate-500 hover:bg-[rgba(255,249,241,0.5)] hover:text-slate-700"
              }`}
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>

            {feedbackValue !== 0 && (
              <button
                type="button"
                onClick={() => onFeedback?.(0)}
                title="Annulla"
                className="inline-flex h-7 items-center gap-1 rounded-full border border-[#e0cdb4]/40 bg-[rgba(255,249,241,0.26)] px-2 text-[10px] text-slate-600 transition-all hover:bg-[rgba(255,249,241,0.5)] hover:text-slate-800"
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
