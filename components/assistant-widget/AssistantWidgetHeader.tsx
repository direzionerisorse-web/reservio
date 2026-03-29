"use client";

import type { LucideIcon } from "lucide-react";
import {
  CheckCircle2,
  ChevronsUpDown,
  LayoutGrid,
  MessageCircle,
} from "lucide-react";
import NoraAvatar from "./NoraAvatar";
import {
  type QuickCategoryKey,
  headerButtonClass,
  isPathSelected,
  quickCategoryClass,
  quickCategoryLabel,
} from "./ui-helpers";
import type { QuickAction } from "./config";

export type AssistantHeaderButton = {
  icon: LucideIcon;
  title: string;
  onClick: () => void;
  active?: boolean;
  tone: "utility" | "voice" | "listen" | "layout" | "neutral" | "danger";
};

type AssistantWidgetHeaderProps = {
  title: string;
  subtitle: string;
  currentPageLabel: string;
  voiceHint?: string;
  viewMode: "dock" | "focus";
  showUtilityBar: boolean;
  utilityToggleLabel: string;
  activeQuickCategory: QuickCategoryKey;
  pathname: string;
  lastQuickActionTo: string | null;
  accentRingClass: string;
  quickActionsByCategory: Record<QuickCategoryKey, QuickAction[]>;
  headerButtons: AssistantHeaderButton[];
  onToggleUtilityBarAction: () => void;
  onSelectQuickCategoryAction: (key: QuickCategoryKey) => void;
  onQuickActionAction: (action: QuickAction) => void;
};

const QUICK_CATEGORY_ORDER: QuickCategoryKey[] = [
  "reservations",
  "service",
  "control",
  "staff",
  "events",
];

export default function AssistantWidgetHeader({
  title,
  subtitle,
  currentPageLabel,
  voiceHint,
  viewMode,
  showUtilityBar,
  utilityToggleLabel,
  activeQuickCategory,
  pathname,
  lastQuickActionTo,
  accentRingClass,
  quickActionsByCategory,
  headerButtons,
  onToggleUtilityBarAction,
  onSelectQuickCategoryAction,
  onQuickActionAction,
}: AssistantWidgetHeaderProps) {
  return (
    <header className="relative border-b border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.095),rgba(255,255,255,0.03))] px-4 py-4">
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-r ${accentRingClass}`}
      />

      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3.5">
          <div className="relative shrink-0">
            <div className="absolute inset-0 rounded-[26px] bg-[radial-gradient(circle_at_35%_35%,rgba(125,211,252,0.42),transparent_58%)] blur-md" />
            <div className="absolute -inset-[2px] rounded-[26px] bg-[linear-gradient(135deg,rgba(255,255,255,0.16),rgba(56,189,248,0.24),rgba(16,185,129,0.14),rgba(255,255,255,0.08))] opacity-100" />
            <NoraAvatar className="relative h-[62px] w-[62px] shrink-0 rounded-[24px] border border-white/16 bg-white/[0.06] p-1.5 drop-shadow-[0_16px_34px_rgba(0,0,0,0.42)]" />
          </div>

          <div className="min-w-0 pt-0.5">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h2 className="truncate text-[24px] font-semibold tracking-[0.005em] text-white [text-shadow:0_1px_24px_rgba(255,255,255,0.14)]">
                {title}
              </h2>

              {viewMode === "focus" && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/22 bg-cyan-300/10 px-2.5 py-1 text-[10px] font-semibold text-cyan-100/90 shadow-[0_10px_24px_rgba(56,189,248,0.10)]">
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>Solo assistente</span>
                </span>
              )}
            </div>

            <div className="mt-1 text-[13px] text-white/88">{subtitle}</div>

            <div className="mt-2 text-[12px] text-white/70">
              Ora sei in:{" "}
              <span className="font-semibold text-emerald-200 [text-shadow:0_0_14px_rgba(74,222,128,0.18)]">
                {currentPageLabel}
              </span>
            </div>

            {voiceHint ? (
              <div className="mt-1.5 text-[11px] text-white/58">
                {voiceHint}
              </div>
            ) : null}
          </div>
        </div>

        <div className="ml-2 flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={onToggleUtilityBarAction}
            title={utilityToggleLabel}
            aria-label={utilityToggleLabel}
            className={`inline-flex h-10 items-center gap-1.5 rounded-[18px] border px-3 text-[11px] font-semibold transition-all ${headerButtonClass(
              "utility",
              showUtilityBar,
            )}`}
          >
            <LayoutGrid className="h-[15px] w-[15px]" />
            <span className="hidden sm:inline">Scorciatoie</span>
            <ChevronsUpDown className="h-[13px] w-[13px]" />
          </button>

          {headerButtons.map((btn, idx) => {
            const Icon = btn.icon;
            return (
              <button
                key={`${btn.title}-${idx}`}
                type="button"
                onClick={btn.onClick}
                title={btn.title}
                aria-label={btn.title}
                className={`flex h-10 w-10 items-center justify-center rounded-[18px] border transition-all ${headerButtonClass(
                  btn.tone,
                  Boolean(btn.active),
                )}`}
              >
                <Icon className="h-[17px] w-[17px]" />
              </button>
            );
          })}
        </div>
      </div>

      {showUtilityBar && (
        <div className="mt-3 space-y-2.5 rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.03))] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03),0_18px_36px_rgba(0,0,0,0.18)]">
          <div className="-mx-1 overflow-x-auto pb-1">
            <div className="flex min-w-max gap-1.5 px-1">
              {QUICK_CATEGORY_ORDER.map((key) => {
                const openCat = activeQuickCategory === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onSelectQuickCategoryAction(key)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-all ${quickCategoryClass(
                      key,
                      openCat,
                    )}`}
                  >
                    <span>{quickCategoryLabel(key)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="-mx-1 overflow-x-auto pb-1">
            <div className="flex min-w-max gap-1.5 px-1">
              {quickActionsByCategory[activeQuickCategory].map((act) => {
                const Icon = act.icon;
                const isCurrent = isPathSelected(pathname, act.to);
                const isSelected = lastQuickActionTo === act.to || isCurrent;

                return (
                  <button
                    key={act.label}
                    type="button"
                    onClick={() => onQuickActionAction(act)}
                    title={act.hint}
                    className={`group inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium whitespace-nowrap transition-all ${
                      isSelected
                        ? "border-cyan-300/42 bg-[linear-gradient(180deg,rgba(56,189,248,0.28),rgba(14,165,233,0.18))] text-white shadow-[0_14px_30px_rgba(56,189,248,0.22)] ring-1 ring-cyan-300/18"
                        : "border-white/10 bg-white/[0.055] text-white/76 hover:border-white/18 hover:bg-white/[0.10] hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{act.label}</span>
                    {isCurrent && (
                      <span className="inline-flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-200 shadow-[0_0_12px_rgba(103,232,249,0.85)]" />
                        <CheckCircle2 className="h-3.5 w-3.5 text-cyan-100/92" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}