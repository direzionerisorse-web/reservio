"use client";

import { useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Maximize2, Mic, MicOff, MoreHorizontal, X } from "lucide-react";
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
  voiceOutputEnabled: boolean;
  availableVoiceNames: string[];
  selectedVoiceName: string;
  onToggleUtilityBarAction: () => void;
  onSelectQuickCategoryAction: (key: QuickCategoryKey) => void;
  onQuickActionAction: (action: QuickAction) => void;
  onSelectVoiceAction: (voiceName: string) => void;
  onTestVoiceAction: () => void;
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
        tabActive: "text-[#f8e6ca] border-b border-[#d6b483]",
        tabIdle:
          "text-white/42 border-b border-transparent hover:text-[#f3dfc4]",
        chipActive:
          "border-[#d7b486]/38 bg-[#d9c3a2]/18 text-[#fff4e3] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_24px_rgba(214,180,131,0.12)]",
        chipIdle:
          "border-[#d7b486]/20 bg-[#d9c3a2]/[0.08] text-[#f5ead8] hover:border-[#d7b486]/34 hover:bg-[#d9c3a2]/[0.14] hover:text-white",
      };
    case "service":
      return {
        tabActive: "text-[#f8e6ca] border-b border-[#d6b483]",
        tabIdle:
          "text-white/42 border-b border-transparent hover:text-[#f3dfc4]",
        chipActive:
          "border-emerald-200/30 bg-emerald-300/16 text-emerald-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_24px_rgba(110,231,183,0.10)]",
        chipIdle:
          "border-emerald-200/16 bg-emerald-300/[0.08] text-[#eaf8f0] hover:border-emerald-200/28 hover:bg-emerald-300/[0.14] hover:text-white",
      };
    case "control":
      return {
        tabActive: "text-[#f8e6ca] border-b border-[#d6b483]",
        tabIdle:
          "text-white/42 border-b border-transparent hover:text-[#f3dfc4]",
        chipActive:
          "border-[#e2d2bc]/34 bg-white/[0.08] text-[#fff6eb] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_24px_rgba(255,255,255,0.06)]",
        chipIdle:
          "border-white/[0.10] bg-white/[0.03] text-[#f3e8d7] hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-white",
      };
    case "staff":
      return {
        tabActive: "text-[#f8e6ca] border-b border-[#d6b483]",
        tabIdle:
          "text-white/42 border-b border-transparent hover:text-[#f3dfc4]",
        chipActive:
          "border-[#b9d4be]/34 bg-[#b9d4be]/16 text-[#eff8f1] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_24px_rgba(185,212,190,0.10)]",
        chipIdle:
          "border-[#b9d4be]/20 bg-[#b9d4be]/[0.08] text-[#eff8f1] hover:border-[#b9d4be]/32 hover:bg-[#b9d4be]/[0.14] hover:text-white",
      };
    case "events":
      return {
        tabActive: "text-[#f8e6ca] border-b border-[#d6b483]",
        tabIdle:
          "text-white/42 border-b border-transparent hover:text-[#f3dfc4]",
        chipActive:
          "border-[#e4c6b6]/34 bg-[#e4c6b6]/18 text-[#fff2ea] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_24px_rgba(228,198,182,0.10)]",
        chipIdle:
          "border-[#e4c6b6]/20 bg-[#e4c6b6]/[0.08] text-[#fff2ea] hover:border-[#e4c6b6]/32 hover:bg-[#e4c6b6]/[0.14] hover:text-white",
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
  voiceOutputEnabled,
  availableVoiceNames,
  selectedVoiceName,
  onToggleUtilityBarAction,
  onSelectQuickCategoryAction,
  onQuickActionAction,
  onSelectVoiceAction,
  onTestVoiceAction,
}: AssistantWidgetHeaderProps) {
  const titleParts = splitTitle(title);
  const assistantLabel = titleParts.assistant || "Nora";
  const restaurantLabel = titleParts.restaurant || subtitle || "";
  const [showMoreMenu, setShowMoreMenu] = useState(false);

const visibleHeaderButtons = useMemo(() => {
  return headerButtons.filter((btn) => {
    return (
      btn.title === "Nora in ascolto" ||
      btn.title === "Attiva ascolto vocale" ||
      btn.title === "Apri in solo assistente" ||
      btn.title === "Torna al pannello laterale" ||
      btn.title === "Nascondi Nora"
    );
  });
}, [headerButtons]);

const hiddenHeaderButtons = useMemo(() => {
  const visibleTitles = new Set(visibleHeaderButtons.map((btn) => btn.title));
  return headerButtons.filter((btn) => !visibleTitles.has(btn.title));
}, [headerButtons, visibleHeaderButtons]);

const visibleButtonIcon = (button: AssistantHeaderButton) => {
  if (button.title === "Nora in ascolto") return Mic;
  if (button.title === "Attiva ascolto vocale") return MicOff;
  if (
    button.title === "Apri in solo assistente" ||
    button.title === "Torna al pannello laterale"
  ) {
    return Maximize2;
  }
  if (button.title === "Nascondi Nora") return X;

  return button.icon;
};

  return (
    <header className="relative z-30 overflow-visible border-b border-white/8 bg-[#070A0C] px-5 pb-3 pt-4">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(45,212,191,0.10),transparent_28%),radial-gradient(circle_at_top_right,rgba(255,255,255,0.06),transparent_24%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[#f0dfc5]/28" />

      <div className="relative flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4.5">
          <div className={`relative shrink-0 ${accentRingClass || ""}`}>
            <div className="absolute inset-[-10px] rounded-[28px] bg-[#2DD4BF]/12 blur-xl" />
<NoraAvatar className="relative h-[64px] w-[64px] shrink-0 rounded-full bg-[#155E63] p-0 ring-2 ring-white/10 shadow-[0_14px_28px_rgba(0,0,0,0.22)]" />
          </div>

          <div className="min-w-0 pt-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="nora-ui-serif shrink-0 text-[23px] font-semibold leading-none tracking-[0.01em] text-white">
                {assistantLabel}
              </span>

              {restaurantLabel ? (
                <>
                  <span className="text-[#f1dfc6]/24">•</span>
                  <span className="min-w-0 truncate text-[15px] font-semibold tracking-[0.01em] text-white/72">
                    {restaurantLabel}
                  </span>
                </>
              ) : null}
            </div>

            <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2 text-[13px]">
              <span className="text-white/42">Ora sei in</span>
              <span className="inline-flex items-center rounded-full border border-[#2DD4BF]/24 bg-[#2DD4BF]/12 px-2.5 py-0.5 font-semibold text-[#DDFCF5]">
                {currentPageLabel}
              </span>

              {viewMode === "focus" ? (
                <span className="text-[#efe3cf]/24">· focus</span>
              ) : null}
            </div>

            {voiceHint ? (
              <div className="mt-1.5 max-w-[460px] truncate text-[11px] text-[#efe3cf]/34">
                {voiceHint}
              </div>
            ) : null}
          </div>
        </div>

        <div className="relative ml-2 flex shrink-0 items-center justify-end gap-1.5">
  <button
    type="button"
    onClick={() => setShowMoreMenu((prev) => !prev)}
    title="Altre azioni"
    aria-label="Altre azioni"
    className="inline-flex h-10 w-10 items-center justify-center rounded-[14px] border border-white/14 bg-white/[0.04] text-white/82 transition-all hover:border-[#2DD4BF]/34 hover:bg-[#2DD4BF]/10 hover:text-[#DDFCF5]"
  >
    <MoreHorizontal className="h-[18px] w-[18px]" />
  </button>

  {visibleHeaderButtons.map((btn, idx) => {
    const Icon = visibleButtonIcon(btn);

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

  {showMoreMenu ? (
    <div className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-2xl border border-white/12 bg-[#0B0F12] py-1.5 shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
      <button
        type="button"
        onClick={() => {
          onToggleUtilityBarAction();
          setShowMoreMenu(false);
        }}
        className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-[12px] font-semibold text-white/78 transition hover:bg-white/[0.06] hover:text-white"
      >
        <MoreHorizontal className="h-4 w-4 text-[#2DD4BF]" />
        <span>{utilityToggleLabel}</span>
      </button>

      {hiddenHeaderButtons.map((btn, idx) => {
        const Icon = btn.icon;

        return (
          <button
            key={`${btn.title}-menu-${idx}`}
            type="button"
            onClick={() => {
              btn.onClick();
              setShowMoreMenu(false);
            }}
            className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-[12px] font-semibold text-white/78 transition hover:bg-white/[0.06] hover:text-white"
            title={btn.title}
          >
            <Icon className="h-4 w-4 text-[#2DD4BF]" />
            <span>{btn.title}</span>
          </button>
        );
      })}
    </div>
  ) : null}
</div>
      </div>

      {showUtilityBar ? (
        <div className="mt-4 border-t border-[#f0dfc5]/10 pt-3">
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

          {voiceOutputEnabled && availableVoiceNames.length ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#f0dfc5]/10 pt-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f4e9d8]/48">
                Voce Nora
              </span>
              <select
                value={selectedVoiceName}
                onChange={(event) => onSelectVoiceAction(event.target.value)}
                className="h-9 max-w-[320px] rounded-[12px] border border-[#f0dfc5]/14 bg-[#101824] px-3 text-[12px] text-[#fff4e3] outline-none transition-all hover:border-[#d6b483]/32 focus:border-[#d6b483]/46"
                aria-label="Scegli voce Nora"
              >
                <option value="">Automatica migliore</option>
                {availableVoiceNames.map((voiceName) => (
                  <option key={voiceName} value={voiceName}>
                    {voiceName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onTestVoiceAction}
                className="inline-flex h-9 items-center rounded-[12px] border border-[#b9d4be]/24 bg-[#b9d4be]/12 px-3 text-[12px] font-semibold text-[#ebf7ee] transition-all hover:border-[#b9d4be]/38 hover:bg-[#b9d4be]/18"
              >
                Prova voce
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
