"use client";

import type { LucideIcon } from "lucide-react";
import { ChevronsUpDown, LayoutGrid } from "lucide-react";
import NoraAvatar from "./NoraAvatar";
import {
  type QuickCategoryKey,
  headerButtonClass,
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

function splitTitle(title: string) {
  const text = String(title || "").trim();
  const marker = " per ";
  const idx = text.toLowerCase().indexOf(marker);

  if (idx === -1) {
    return {
      assistant: text || "Nora",
      restaurant: "",
    };
  }

  return {
    assistant: text.slice(0, idx).trim() || "Nora",
    restaurant: text.slice(idx + marker.length).trim(),
  };
}

function categoryTone(category: QuickCategoryKey) {
  switch (category) {
    case "reservations":
      return {
        tabActive: "text-cyan-200 border-b border-cyan-400",
        tabIdle: "text-white/42 border-b border-transparent hover:text-cyan-100",
        chipActive:
          "border-cyan-400/34 bg-cyan-500/18 text-cyan-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_8px_20px_rgba(34,211,238,0.10)]",
        chipIdle:
          "border-cyan-400/20 bg-cyan-500/[0.08] text-cyan-50 hover:border-cyan-300/32 hover:bg-cyan-400/[0.14] hover:text-white",
      };
    case "service":
      return {
        tabActive: "text-amber-200 border-b border-amber-400",
        tabIdle: "text-white/42 border-b border-transparent hover:text-amber-100",
        chipActive:
          "border-amber-400/34 bg-amber-500/18 text-amber-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_8px_20px_rgba(245,158,11,0.10)]",
        chipIdle:
          "border-amber-400/20 bg-amber-500/[0.08] text-amber-50 hover:border-amber-300/32 hover:bg-amber-400/[0.14] hover:text-white",
      };
    case "control":
      return {
        tabActive: "text-emerald-200 border-b border-emerald-400",
        tabIdle:
          "text-white/42 border-b border-transparent hover:text-emerald-100",
        chipActive:
          "border-emerald-400/34 bg-emerald-500/18 text-emerald-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_8px_20px_rgba(16,185,129,0.10)]",
        chipIdle:
          "border-emerald-400/20 bg-emerald-500/[0.08] text-emerald-50 hover:border-emerald-300/32 hover:bg-emerald-400/[0.14] hover:text-white",
      };
    case "staff":
      return {
        tabActive: "text-violet-200 border-b border-violet-400",
        tabIdle:
          "text-white/42 border-b border-transparent hover:text-violet-100",
        chipActive:
          "border-violet-400/34 bg-violet-500/18 text-violet-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_8px_20px_rgba(139,92,246,0.10)]",
        chipIdle:
          "border-violet-400/20 bg-violet-500/[0.08] text-violet-50 hover:border-violet-300/32 hover:bg-violet-400/[0.14] hover:text-white",
      };
    case "events":
      return {
        tabActive: "text-fuchsia-200 border-b border-fuchsia-400",
        tabIdle:
          "text-white/42 border-b border-transparent hover:text-fuchsia-100",
        chipActive:
          "border-fuchsia-400/34 bg-fuchsia-500/18 text-fuchsia-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_8px_20px_rgba(217,70,239,0.10)]",
        chipIdle:
          "border-fuchsia-400/20 bg-fuchsia-500/[0.08] text-fuchsia-50 hover:border-fuchsia-300/32 hover:bg-fuchsia-400/[0.14] hover:text-white",
      };
    default:
      return {
        tabActive: "text-white border-b border-white/70",
        tabIdle:
          "text-white/42 border-b border-transparent hover:text-white/76",
        chipActive:
          "border-white/12 bg-white/[0.05] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]",
        chipIdle:
          "border-white/[0.08] bg-white/[0.015] text-white/74 hover:border-white/[0.12] hover:bg-white/[0.03] hover:text-white/92",
      };
  }
}

function categoryTabClass(category: QuickCategoryKey, active: boolean) {
  const tone = categoryTone(category);
  return active ? tone.tabActive : tone.tabIdle;
}

function actionChipClass(category: QuickCategoryKey, active: boolean) {
  const tone = categoryTone(category);
  return active ? tone.chipActive : tone.chipIdle;
}

export default function AssistantWidgetHeader({
  title,
  subtitle,
  currentPageLabel,
  voiceHint,
  viewMode,
  showUtilityBar,
  utilityToggleLabel,
  activeQuickCategory,
  lastQuickActionTo,
  accentRingClass,
  quickActionsByCategory,
  headerButtons,
  onToggleUtilityBarAction,
  onSelectQuickCategoryAction,
  onQuickActionAction,
}: AssistantWidgetHeaderProps) {
  const titleParts = splitTitle(title);
  const assistantLabel = titleParts.assistant || "Nora";
  const restaurantLabel = titleParts.restaurant || subtitle || "";

  return (
    <header className="relative overflow-hidden border-b border-white/[0.05] bg-[linear-gradient(180deg,rgba(5,10,18,0.99),rgba(7,12,22,0.94))] px-5 pb-3 pt-4">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.05),transparent_24%),radial-gradient(circle_at_top_right,rgba(59,130,246,0.04),transparent_22%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/10" />

      <div className="relative flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4.5">
        <div className={`relative shrink-0 ${accentRingClass || ""}`}>
  <div className="absolute inset-[-16px] rounded-[32px] bg-emerald-400/10 blur-2xl" />
  <NoraAvatar className="relative h-[84px] w-[84px] shrink-0 p-0 shadow-none" />
</div>

          <div className="min-w-0 pt-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="shrink-0 text-[13px] font-semibold tracking-[0.08em] text-white/90">
                {assistantLabel}
              </span>

              {restaurantLabel ? (
                <>
                  <span className="text-white/18">•</span>
                  <span className="min-w-0 truncate text-[17px] font-medium tracking-[-0.01em] text-white/78">
                    {restaurantLabel}
                  </span>
                </>
              ) : null}
            </div>

            <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2 text-[13px]">
              <span className="text-white/38">Ora sei in</span>
              <span className="inline-flex items-center rounded-full border border-emerald-400/16 bg-emerald-400/[0.08] px-2.5 py-0.5 font-semibold text-emerald-300">
                {currentPageLabel}
              </span>

              {viewMode === "focus" ? (
                <span className="text-white/22">· focus</span>
              ) : null}
            </div>

            {voiceHint ? (
              <div className="mt-1.5 max-w-[460px] truncate text-[11px] text-white/24">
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
            className={`inline-flex h-10 w-10 items-center justify-center rounded-[14px] border transition-all ${headerButtonClass(
              "utility",
              showUtilityBar,
            )}`}
          >
            <LayoutGrid className="h-[15px] w-[15px]" />
            <ChevronsUpDown className="ml-[-2px] h-[12px] w-[12px] opacity-65" />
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
                className={`flex h-10 w-10 items-center justify-center rounded-[14px] border transition-all ${headerButtonClass(
                  btn.tone,
                  Boolean(btn.active),
                )}`}
              >
                <Icon className="h-[16px] w-[16px]" />
              </button>
            );
          })}
        </div>
      </div>

      {showUtilityBar ? (
        <div className="mt-4 border-t border-white/[0.04] pt-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-0.5">
            {QUICK_CATEGORY_ORDER.map((key) => {
              const openCat = activeQuickCategory === key;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectQuickCategoryAction(key)}
                  className={`pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] transition-all ${categoryTabClass(
                    key,
                    openCat,
                  )}`}
                >
                  {quickCategoryLabel(key)}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {quickActionsByCategory[activeQuickCategory].map((act) => {
              const Icon = act.icon;
              const isSelected = lastQuickActionTo === act.to;

              return (
                <button
                  key={act.label}
                  type="button"
                  onClick={() => onQuickActionAction(act)}
                  title={act.hint}
                  className={`inline-flex h-10 items-center gap-2 rounded-[14px] border px-3.5 text-[11px] font-semibold transition-all ${actionChipClass(
                    activeQuickCategory,
                    isSelected,
                  )}`}
                >
                  <Icon className="h-3.5 w-3.5 opacity-90" />
                  <span className="whitespace-nowrap">{act.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </header>
  );
}