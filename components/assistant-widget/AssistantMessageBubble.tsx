// components/assistant-widget/AssistantMessageBubble.tsx
"use client";

import type { ReactNode } from "react";
import {
  ArrowRight,
  FileSpreadsheet,
  FileText,
  Printer,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import NoraAvatar from "./NoraAvatar";
import { formatMessageTime } from "./ui-helpers";

export type FeedbackRating = -1 | 0 | 1;

export type MessageBubbleCtaAction = {
  label: string;
  title?: string;
  icon?: "spreadsheet" | "document" | "print";
  tone?: "default" | "positive" | "danger";
  onClick: () => void;
};

export interface MessageBubbleProps {
  role: "user" | "assistant";
  isSystem?: boolean;
  children: ReactNode;
  showFeedback?: boolean;
  feedbackValue?: FeedbackRating;
  onFeedback?: (rating: FeedbackRating) => void;
  ctaLabel?: string;
  onCtaClick?: () => void;
  ctaActions?: MessageBubbleCtaAction[];
  timestamp?: number;
  restaurantName?: string;
  cleanAssistantTextForDisplay?: (input: string) => string;
}

export function TimeDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#ebd7bb]/16 to-transparent" />
      <div className="rounded-full border border-[#f0dec5]/14 bg-[rgba(16,22,30,0.72)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#f2e6d3]/54 backdrop-blur-md">
        {label}
      </div>
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#ebd7bb]/16 to-transparent" />
    </div>
  );
}

function isSafeExternalUrl(value: string) {
  return /^https?:\/\//i.test(String(value || "").trim());
}

function cleanReadableText(value: string) {
  return String(value || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}

function trimTrailingUrlPunctuation(url: string) {
  const trimmed = String(url || "").trim();
  const match = trimmed.match(/^(.+?)([.,;:!?)]*)$/);

  return {
    url: match?.[1] || trimmed,
    trailing: match?.[2] || "",
  };
}

function renderLink(label: string, url: string, key: string) {
  const safeUrl = String(url || "").trim();

  if (!isSafeExternalUrl(safeUrl)) {
    return <span key={key}>{label || safeUrl}</span>;
  }

  return (
    <a
      key={key}
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold text-emerald-700 underline decoration-emerald-500/45 underline-offset-2 transition-colors hover:text-emerald-950 hover:decoration-emerald-800"
      title={safeUrl}
    >
      {label || safeUrl}
    </a>
  );
}

function renderInlineAssistantText(text: string) {
  const raw = String(text || "");
  const parts: ReactNode[] = [];

  const markdownLinkPattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = markdownLinkPattern.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        ...renderPlainTextWithBareUrls(raw.slice(lastIndex, match.index)),
      );
    }

    const label = String(match[1] || "").replace(/\*\*/g, "").trim();
    const url = String(match[2] || "").trim();

    parts.push(renderLink(label || url, url, `md-link-${match.index}`));
    lastIndex = markdownLinkPattern.lastIndex;
  }

  if (lastIndex < raw.length) {
    parts.push(...renderPlainTextWithBareUrls(raw.slice(lastIndex)));
  }

  return parts;
}

function renderPlainTextWithBareUrls(text: string) {
  const raw = String(text || "");
  const parts: ReactNode[] = [];
  const urlPattern = /(https?:\/\/[^\s<]+)/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = urlPattern.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <span key={`txt-${match.index}-${lastIndex}`}>
          {raw.slice(lastIndex, match.index).replace(/\*\*/g, "")}
        </span>,
      );
    }

    const { url, trailing } = trimTrailingUrlPunctuation(match[0]);
    parts.push(renderLink(url, url, `bare-link-${match.index}`));

    if (trailing) {
      parts.push(<span key={`trail-${match.index}`}>{trailing}</span>);
    }

    lastIndex = urlPattern.lastIndex;
  }

  if (lastIndex < raw.length) {
    parts.push(
      <span key={`txt-end-${lastIndex}`}>
        {raw.slice(lastIndex).replace(/\*\*/g, "")}
      </span>,
    );
  }

  return parts;
}

function AssistantReadableText({ value }: { value: string }) {
  const cleanedValue = cleanReadableText(value);

  const lines = cleanedValue
    .split("\n")
    .map((line) => line.trim())
    .filter((line, index, list) => {
      if (line) return true;
      return Boolean(list[index - 1] || list[index + 1]);
    });

  if (!lines.length) return null;

  return (
    <div className="space-y-2.5">
      {lines.map((line, index) => {
        const isBullet = /^[-•]\s+/.test(line);
        const isNumbered = /^\d+\.\s+/.test(line);
        const cleanedLine = isBullet
          ? line.replace(/^[-•]\s+/, "").trim()
          : line;

        const headingCandidate = cleanedLine.replace(/\*\*/g, "");
        const isShortHeading =
          !isBullet &&
          !isNumbered &&
          headingCandidate.length <= 74 &&
          /[:：]$/.test(headingCandidate);

        if (!cleanedLine) {
          return <div key={`gap-${index}`} className="h-1" />;
        }

        if (isBullet) {
          return (
            <div
              key={`${cleanedLine}-${index}`}
              className="flex gap-2.5 leading-[1.65]"
            >
              <span className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500/80" />
              <span className="min-w-0 break-words">
                {renderInlineAssistantText(cleanedLine)}
              </span>
            </div>
          );
        }

        return (
          <p
            key={`${cleanedLine}-${index}`}
            className={[
              "break-words leading-[1.72]",
              isShortHeading ? "font-semibold text-slate-900" : "",
            ].join(" ")}
          >
            {renderInlineAssistantText(cleanedLine)}
          </p>
        );
      })}
    </div>
  );
}

function getCtaActionIcon(action: MessageBubbleCtaAction) {
  if (action.icon === "print") return Printer;
  if (action.icon === "document") return FileText;

  return FileSpreadsheet;
}

function getCtaActionToneClass(action: MessageBubbleCtaAction) {
  if (action.tone === "positive") {
    return "border-emerald-500/45 bg-emerald-50/90 text-emerald-800 hover:border-emerald-600/70 hover:bg-emerald-100 hover:text-emerald-950";
  }

  if (action.tone === "danger") {
    return "border-rose-400/45 bg-rose-50/90 text-rose-700 hover:border-rose-500/70 hover:bg-rose-100 hover:text-rose-900";
  }

  return "border-[#d1bfa6]/60 bg-white/48 text-slate-700 hover:bg-white/75 hover:text-slate-950";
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
}: MessageBubbleProps) {
  const isUser = role === "user";

  const renderedContent = children;

  const assistantTextContent =
    !isUser && typeof renderedContent === "string" ? renderedContent : "";

  const timeLabel = timestamp ? formatMessageTime(timestamp) : "";
  const hasPrimaryCta =
    !isUser && !!ctaLabel && typeof onCtaClick === "function";
  const visibleCtaActions = !isUser && Array.isArray(ctaActions) ? ctaActions : [];
  const hasCtaArea = hasPrimaryCta || visibleCtaActions.length > 0;

  if (isSystem) {
    return (
      <div className="flex justify-center py-1.5">
        <div className="max-w-[74%] rounded-2xl border border-[#f0dec4]/14 bg-[rgba(16,22,30,0.72)] px-4 py-2 text-center text-[12.5px] leading-5 text-[#f2e8d8]/76 shadow-[0_8px_24px_rgba(0,0,0,0.12)] backdrop-blur-sm">
          <div>{renderedContent}</div>
          {timeLabel ? (
            <div className="mt-1 text-[10px] text-[#f2e8d8]/34">
              {timeLabel}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={isUser ? "max-w-[74%]" : "max-w-[76%]"}>
        <div
          className={`flex items-end gap-2 ${
            isUser ? "justify-end" : "justify-start"
          }`}
        >
          {!isUser ? (
            <div className="mb-0.5 shrink-0">
              <NoraAvatar className="h-[32px] w-[32px] shrink-0 rounded-full ring-1 ring-[#f4dfc2]/18 shadow-[0_8px_18px_rgba(0,0,0,0.14)]" />
            </div>
          ) : null}

          <div
            className={[
              "relative px-3.5 py-2.5 text-[15px] leading-[1.55]",
              "shadow-[0_8px_20px_rgba(0,0,0,0.10)]",
              "font-[system-ui,-apple-system,BlinkMacSystemFont,'Segoe_UI',sans-serif]",
              isUser
                ? "rounded-[18px] rounded-br-[5px] bg-[#20c78a] text-[#07140f]"
                : "rounded-[18px] rounded-bl-[5px] border border-[#e5d8c5]/38 bg-[#f3efe6] text-[#202833]",
            ].join(" ")}
          >
            {!isUser ? (
              <div className="pointer-events-none absolute left-[-5px] bottom-[8px] h-3 w-3 rotate-45 border-b border-l border-[#e5d8c5]/38 bg-[#f3efe6]" />
            ) : null}

            {isUser ? (
              <div className="pointer-events-none absolute right-[-5px] bottom-[8px] h-3 w-3 rotate-45 bg-[#20c78a]" />
            ) : null}

            <div
              className={[
                "break-words",
                isUser
                  ? "whitespace-pre-wrap text-[15px] font-medium tracking-[-0.01em]"
                  : "text-[15px] font-normal tracking-[-0.01em]",
              ].join(" ")}
            >
              {assistantTextContent ? (
                <AssistantReadableText value={assistantTextContent} />
              ) : (
                renderedContent
              )}
            </div>

            <div
              className={`mt-1.5 flex items-end ${
                hasCtaArea ? "justify-between gap-3" : "justify-end"
              }`}
            >
              {hasCtaArea ? (
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {hasPrimaryCta ? (
                    <button
                      type="button"
                      onClick={onCtaClick}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#d1bfa6]/60 bg-white/48 px-2.5 py-1 text-[10.5px] font-semibold text-slate-700 transition-all hover:bg-white/75 hover:text-slate-950"
                      title={ctaLabel}
                    >
                      <ArrowRight className="h-3 w-3" />
                      <span>{ctaLabel}</span>
                    </button>
                  ) : null}

                  {visibleCtaActions.map((action, index) => {
                    const Icon = getCtaActionIcon(action);
                    const toneClass = getCtaActionToneClass(action);

                    return (
                      <button
                        key={`${action.label}-${index}`}
                        type="button"
                        onClick={action.onClick}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition-all ${toneClass}`}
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
                  className={`ml-2 shrink-0 translate-y-[1px] text-[10.5px] leading-none ${
                    isUser ? "text-[#073527]/48" : "text-slate-500/72"
                  }`}
                >
                  {timeLabel}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {showFeedback && !isUser ? (
          <div className="mt-1.5 flex items-center justify-start gap-1.5 pl-10">
            <button
              type="button"
              onClick={() => onFeedback?.(1)}
              title="Utile"
              className={`flex h-7 w-7 items-center justify-center rounded-full border transition-all ${
                feedbackValue === 1
                  ? "border-emerald-400/35 bg-emerald-500/14 text-emerald-700"
                  : "border-[#e0cdb4]/32 bg-[rgba(255,249,241,0.18)] text-slate-500 hover:bg-[rgba(255,249,241,0.42)] hover:text-slate-700"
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
                  ? "border-rose-400/35 bg-rose-500/14 text-rose-700"
                  : "border-[#e0cdb4]/32 bg-[rgba(255,249,241,0.18)] text-slate-500 hover:bg-[rgba(255,249,241,0.42)] hover:text-slate-700"
              }`}
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>

            {feedbackValue !== 0 ? (
              <button
                type="button"
                onClick={() => onFeedback?.(0)}
                title="Annulla"
                className="inline-flex h-7 items-center gap-1 rounded-full border border-[#e0cdb4]/32 bg-[rgba(255,249,241,0.18)] px-2 text-[10px] text-slate-600 transition-all hover:bg-[rgba(255,249,241,0.42)] hover:text-slate-800"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Annulla</span>
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
