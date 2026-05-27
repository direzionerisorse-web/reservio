// components/assistant-widget/AssistantWidgetChatBody.tsx
"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Printer } from "lucide-react";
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

type NoraWebVerificationSource = {
  title?: string | null;
  url?: string | null;
  snippet?: string | null;
  sourceType?: string | null;
  provider?: string | null;
};

type NoraWebVerificationCard = {
  title?: string | null;
  topic?: string | null;
  provider?: string | null;
  internalAnswer?: string | null;
  sources?: NoraWebVerificationSource[];
  suggestedExports?: string[];
};

type AssistantChoiceCardTone = "default" | "positive" | "danger";

type AssistantChoiceCardOptionMeta = {
  label?: string | null;
  name?: string | null;
  title?: string | null;
  subtitle?: string | null;
  description?: string | null;
  detail?: string | null;
  badge?: string | null;
  type?: string | null;
  kind?: string | null;
  target?: string | null;
  href?: string | null;
  url?: string | null;
  quickReply?: string | null;
  reply?: string | null;
  message?: string | null;
  actionLabel?: string | null;
  secondaryTarget?: string | null;
  secondaryHref?: string | null;
  secondaryUrl?: string | null;
  secondaryQuickReply?: string | null;
  secondaryReply?: string | null;
  secondaryMessage?: string | null;
  secondaryActionLabel?: string | null;
  tone?: AssistantChoiceCardTone | string | null;
  key?: string | null;
};

type AssistantChoiceCardMeta = {
  title?: string | null;
  subtitle?: string | null;
  options?: AssistantChoiceCardOptionMeta[] | null;
};

type EventMenuLibraryMenuMeta = {
  id?: string | null;
  name?: string | null;
  kind?: "standard" | "custom" | string | null;
  target?: string | null;
  adultPrice?: number | string | null;
  childPrice?: number | string | null;
  sampleAdults?: number | string | null;
  sampleChildren?: number | string | null;
  useAdults?: number | string | null;
  useChildren?: number | string | null;
  useTotal?: number | string | null;
  useHasGuestSignal?: boolean | null;
  builderTarget?: string | null;
  notes?: string | null;
  items?: string[] | null;
  source?: string | null;
  sortOrder?: number | string | null;
  updatedAt?: string | null;
};

type EventMenuLibraryMeta = {
  status?: string | null;
  mode?: string | null;
  menuCount?: number | null;
  menus?: EventMenuLibraryMenuMeta[];
  menu?: EventMenuLibraryMenuMeta | null;
};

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
    noraWebVerificationCard?: NoraWebVerificationCard;
    assistantChoiceCard?: AssistantChoiceCardMeta;
    noraChoiceCard?: AssistantChoiceCardMeta;
    actionChoiceCard?: AssistantChoiceCardMeta;
    noraFileImport?: unknown;
  };
};

type LaborInterviewExportFormat = "csv" | "docx";

type SalaryEstimateRow = {
  hours: number;
  grossMonthly: number | null;
  netMonthlyValues: number[];
  companyCostValues: number[];
};

type AssistantCtaAction = {
  label: string;
  title?: string;
  icon?: "spreadsheet" | "document" | "print";
  tone?: "default" | "positive" | "danger";
  onClick: () => void;
};

function buildReminderConfirmationCtaActions(args: {
  msg: ChatMessage;
  onSendQuickReplyAction: (text: string) => void;
}): AssistantCtaAction[] {
  const meta = args.msg.meta || {};
  const reminder =
    meta.scheduledReminder && typeof meta.scheduledReminder === "object"
      ? (meta.scheduledReminder as Record<string, unknown>)
      : null;

  if (!reminder || reminder.pendingConfirmation !== true) return [];

  return [
    {
      label: "Conferma promemoria",
      title: "Salva questo promemoria interno WePAX",
      icon: "document",
      tone: "positive",
      onClick: () => {
        args.onSendQuickReplyAction("confermo");
      },
    },
  ];
}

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
  onSendQuickReplyAction: (text: string) => void;
  onLaborInterviewExportAction: (
    msg: ChatMessage,
    format: LaborInterviewExportFormat,
  ) => void;
  onFeedbackAction: (msg: ChatMessage, rating: FeedbackRating) => void;
  onScrollToBottomAction: () => void;
};

function compactText(value: unknown) {
  return String(value || "")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function compactTextMax(value: unknown, max = 220) {
  return compactText(value).slice(0, Math.max(0, max));
}

function normalizeForQuickActions(value: unknown) {
  return compactText(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function textHasAll(text: string, tokens: string[]) {
  return tokens.every((token) => text.includes(normalizeForQuickActions(token)));
}

function textHasAny(text: string, tokens: string[]) {
  return tokens.some((token) => text.includes(normalizeForQuickActions(token)));
}

function sanitizeFilename(value: unknown) {
  const base =
    compactText(value)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "scheda-fonti-nora";

  return base;
}

function csvEscape(value: unknown) {
  const text = compactText(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function parseItalianMoney(value: unknown): number | null {
  const raw = compactText(value);
  if (!raw) return null;

  const normalized = raw.replace(/\./g, "").replace(",", ".");
  const parsed = Number(normalized);

  return Number.isFinite(parsed) ? parsed : null;
}

function readSafeNumber(value: unknown, fallback = 0) {
  const parsed = parseItalianMoney(value);
  return parsed != null && parsed >= 0 ? parsed : fallback;
}

function readSafeInteger(value: unknown, fallback = 0) {
  return Math.max(0, Math.round(readSafeNumber(value, fallback)));
}

function formatEuro(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";

  return value.toLocaleString("it-IT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatEuroCompact(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";

  return value.toLocaleString("it-IT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function formatEuroRange(values: number[]) {
  const cleanValues = values.filter((value) => Number.isFinite(value));

  if (!cleanValues.length) return "—";

  if (cleanValues.length === 1) return formatEuro(cleanValues[0]);

  return cleanValues.map((value) => formatEuro(value)).join(" / ");
}

function extractMoneyValues(segment: string) {
  const matches = Array.from(
    compactText(segment).matchAll(/(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})/g),
  );

  return matches
    .map((match) => parseItalianMoney(match[1]))
    .filter((value): value is number => typeof value === "number");
}

function getSalaryLevelLabel(msg: ChatMessage) {
  const meta = msg.meta as Record<string, unknown> | undefined;
  const level =
    compactText(meta?.noraLaborInterviewBandsLevel) ||
    compactText(meta?.noraLaborLevelSheetLevel);

  if (!level) return "livello indicato";

  return level.toUpperCase();
}

function parseSalaryEstimateRows(content: string): SalaryEstimateRow[] {
  const lines = String(content || "")
    .split("\n")
    .map((line) => compactText(line))
    .filter(Boolean);

  const rows: SalaryEstimateRow[] = [];

  for (const line of lines) {
    const hourMatch = line.match(/^(\d{1,2})\s*ore\s*:/i);
    if (!hourMatch) continue;

    const hours = Number(hourMatch[1]);
    if (!Number.isFinite(hours)) continue;

    const grossMatch = line.match(/lordo\s+tabellare\s+(.+?)(?:\s+euro|;)/i);
    const grossMonthly = grossMatch ? parseItalianMoney(grossMatch[1]) : null;

    const netSegment = line.match(/netto\s+circa\s+(.+?)(?:;\s*costo|$)/i);
    const costSegment = line.match(/costo\s+azienda\s+circa\s+(.+)$/i);

    const netMonthlyValues = netSegment
      ? extractMoneyValues(netSegment[1])
      : [];
    const companyCostValues = costSegment
      ? extractMoneyValues(costSegment[1])
      : [];

    if (!grossMonthly && !netMonthlyValues.length && !companyCostValues.length) {
      continue;
    }

    rows.push({
      hours,
      grossMonthly,
      netMonthlyValues,
      companyCostValues,
    });
  }

  return rows
    .filter((row, index, list) => {
      return list.findIndex((item) => item.hours === row.hours) === index;
    })
    .sort((a, b) => a.hours - b.hours);
}

function shouldShowSalaryEstimateCard(msg: ChatMessage) {
  const meta = msg.meta as Record<string, unknown> | undefined;

  if (msg.role !== "assistant" || msg.kind !== "normal") return false;

  const hasLaborBandMeta =
    meta?.noraLaborInterviewBandsUsed === true ||
    meta?.noraLaborLevelSheetUsed === true;

  if (!hasLaborBandMeta) return false;

  return parseSalaryEstimateRows(msg.content).length > 0;
}

function NoraSalaryEstimateCard({ msg }: { msg: ChatMessage }) {
  const rows = parseSalaryEstimateRows(msg.content);
  if (!rows.length) return null;

  const levelLabel = getSalaryLevelLabel(msg);

  return (
    <div className="ml-10 max-w-[72%] overflow-hidden rounded-[22px] border border-[#e3d2b8]/42 bg-[linear-gradient(180deg,rgba(250,246,238,0.98),rgba(239,246,239,0.96))] text-slate-900 shadow-[0_18px_42px_rgba(0,0,0,0.16)]">
      <div className="border-b border-[#dfcfb8]/55 px-4 py-3">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700/85">
          Stima da colloquio
        </div>
        <div className="mt-1 text-[15px] font-semibold tracking-[-0.01em] text-slate-950">
          Fasce indicative per {levelLabel}
        </div>
        <p className="mt-1 text-[12.5px] leading-5 text-slate-600">
          Lettura utile per parlare con il candidato con numeri sensati, senza
          trattarla come busta paga definitiva.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="bg-[#f1eadf]/80 text-[10.5px] uppercase tracking-[0.11em] text-slate-500">
              <th className="px-4 py-2.5 font-semibold">Ore</th>
              <th className="px-4 py-2.5 font-semibold">Lordo tabellare</th>
              <th className="px-4 py-2.5 font-semibold">Netto indicativo</th>
              <th className="px-4 py-2.5 font-semibold">Costo azienda</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.hours}
                className="border-t border-[#e4d6c1]/60 align-top"
              >
                <td className="px-4 py-3 font-semibold text-slate-950">
                  {row.hours}h
                </td>
                <td className="px-4 py-3 font-medium text-slate-800">
                  {formatEuro(row.grossMonthly)}
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {formatEuroRange(row.netMonthlyValues)}
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {formatEuroRange(row.companyCostValues)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="border-t border-[#dfcfb8]/55 px-4 py-3 text-[12px] leading-5 text-slate-600">
        Il netto cambia con addizionali, detrazioni, carichi familiari,
        eventuali benefit e dati reali del lavoratore. Per contratto e cedolino,
        chiusura finale con consulente.
      </div>
    </div>
  );
}

function escapePrintHtml(value: unknown) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isPrintableChecklistMessage(msg: ChatMessage) {
  if (msg.role !== "assistant" || msg.kind !== "normal") return false;

  const text = compactText(msg.content).toUpperCase();

  return (
    text.includes("CHECKLIST STAMPABILE") ||
    (text.includes("CHECKLIST") &&
      text.includes("ACCOGLIENZA") &&
      text.includes("FIRMA RESPONSABILE"))
  );
}

function getPrintableChecklistTitle(content: string) {
  const lines = String(content || "")
    .split("\n")
    .map((line) => compactText(line))
    .filter(Boolean);

  const titleLine =
    lines.find((line) => /^CHECKLIST\s+STAMPABILE/i.test(line)) ||
    lines.find((line) => /^CHECKLIST/i.test(line)) ||
    "Checklist Nora";

  return titleLine.replace(/\s*-\s*/g, " - ").replace(/\s+/g, " ").trim();
}

function buildPrintableChecklistHtml(args: {
  title: string;
  content: string;
  restaurantDisplayName?: string;
}) {
  const title = escapePrintHtml(args.title || "Checklist Nora");
  const restaurantName = escapePrintHtml(args.restaurantDisplayName || "WePAX");
  const body = escapePrintHtml(args.content || "")
    .split("\n")
    .map((line) => {
      const clean = line.trim();

      if (!clean) return "<br />";

      if (/^CHECKLIST/i.test(clean)) {
        return `<h1>${clean}</h1>`;
      }

      if (
        /^(OBIETTIVO|DATA:|SERVIZIO:|RESPONSABILE|CONTROLLO FINALE|REGOLA DEL SERVIZIO|FIRMA|NOTE:|FRASE GUIDA:)/i.test(
          clean,
        )
      ) {
        return `<div class="section-title">${clean}</div>`;
      }

      if (/^\d+\.\s+/.test(clean)) {
        return `<h2>${clean}</h2>`;
      }

      if (/^□/.test(clean)) {
        return `<div class="check-row">${clean}</div>`;
      }

      if (/^_+$/.test(clean)) {
        return `<div class="write-line">${clean}</div>`;
      }

      return `<p>${clean}</p>`;
    })
    .join("\n");

  return `
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    @page {
      size: A4;
      margin: 8mm;
    }

    * {
      box-sizing: border-box;
    }

    html,
    body {
      margin: 0;
      color: #172033;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10px;
      line-height: 1.18;
      background: #ffffff;
    }

    .sheet {
      width: 100%;
      max-width: 820px;
      margin: 0 auto;
    }

    .brand {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 2px solid #d8c4a7;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }

    .brand-title {
      font-size: 12px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #7a674f;
      font-weight: 700;
    }

    .brand-date {
      font-size: 11px;
      color: #667085;
      text-align: right;
    }

    h1 {
      margin: 8px 0 10px;
      font-size: 17px;
      letter-spacing: 0.02em;
      color: #111827;
      text-transform: uppercase;
    }

    h2 {
      margin: 10px 0 5px;
      padding: 4px 6px;
      border-left: 4px solid #b99767;
      background: #f7f1e8;
      color: #172033;
      font-size: 14px;
      text-transform: uppercase;
    }

    p {
      margin: 3px 0;
      font-size: 10px;
    }

    .section-title {
      margin: 8px 0 4px;
      font-weight: 700;
      font-size: 10px;
      text-transform: uppercase;
      color: #2f3a4a;
    }

    .check-row {
      min-height: 15px;
      margin: 1px 0;
      padding: 2px 5px;
      border-bottom: 1px solid #ece2d2;
      font-size: 12.5px;
    }

    .write-line {
      margin: 3px 0;
      color: #98a2b3;
      letter-spacing: 0.02em;
      font-size: 9.5px;
      white-space: nowrap;
      overflow: hidden;
    }

    .footer {
      margin-top: 18px;
      border-top: 1px solid #e4d6c1;
      padding-top: 8px;
      font-size: 10.5px;
      color: #667085;
    }

    @media print {
      html,
      body {
        background: #ffffff !important;
        print-color-adjust: exact;
        -webkit-print-color-adjust: exact;
      }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="brand">
      <div>
        <div class="brand-title">${restaurantName} · Nora</div>
        <div>${title}</div>
      </div>
      <div class="brand-date">${escapePrintHtml(new Date().toLocaleString("it-IT"))}</div>
    </div>

    ${body}

    <div class="footer">
      Documento operativo generato da Nora per uso interno del servizio.
    </div>
  </div>
</body>
</html>
  `.trim();
}

function printAssistantChecklistMessage(args: {
  msg: ChatMessage;
  restaurantDisplayName: string;
}) {
  if (typeof window === "undefined") return;

  const content = String(args.msg.content || "").trim();
  if (!content) return;

  const title = getPrintableChecklistTitle(content);
  const html = buildPrintableChecklistHtml({
    title,
    content,
    restaurantDisplayName: args.restaurantDisplayName,
  });

  const existingFrame = document.getElementById("nora-checklist-print-frame");
  if (existingFrame) {
    existingFrame.remove();
  }

  const frame = document.createElement("iframe");
  frame.id = "nora-checklist-print-frame";
  frame.title = title;
  frame.setAttribute("aria-hidden", "true");
  frame.style.position = "fixed";
  frame.style.right = "0";
  frame.style.bottom = "0";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  frame.style.opacity = "0";
  frame.style.pointerEvents = "none";

  document.body.appendChild(frame);

  const frameWindow = frame.contentWindow;
  const frameDocument = frame.contentDocument || frameWindow?.document;

  if (!frameWindow || !frameDocument) {
    frame.remove();
    window.dispatchEvent(
      new CustomEvent("reservio:notify", {
        detail: {
          level: "warning",
          message: "Non sono riuscita a preparare la stampa della checklist.",
        },
      }),
    );
    return;
  }

  frameDocument.open();
  frameDocument.write(html);
  frameDocument.close();

  const cleanFrame = () => {
    window.setTimeout(() => {
      try {
        frame.remove();
      } catch {
        //
      }
    }, 1200);
  };

  const launchPrint = () => {
    try {
      frameWindow.focus();
      frameWindow.print();
    } catch {
      window.dispatchEvent(
        new CustomEvent("reservio:notify", {
          detail: {
            level: "warning",
            message:
              "Checklist pronta, ma non sono riuscita ad aprire la finestra di stampa.",
          },
        }),
      );
    } finally {
      cleanFrame();
    }
  };

  window.setTimeout(launchPrint, 250);
}

function downloadTextFile(args: {
  filename: string;
  mimeType: string;
  content: string;
}) {
  const blob = new Blob([args.content], {
    type: args.mimeType,
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = args.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 250);
}

function getNoraWebVerificationCard(msg: ChatMessage) {
  const card = msg.meta?.noraWebVerificationCard;

  if (!card || typeof card !== "object") return null;

  const sources = Array.isArray(card.sources)
    ? card.sources.filter((source) => source && typeof source === "object")
    : [];

  if (!sources.length) return null;

  return {
    title: compactText(card.title) || "Verifica fonti online",
    topic: compactText(card.topic) || compactText(msg.content),
    provider: compactText(card.provider) || "provider non indicato",
    internalAnswer: compactText(card.internalAnswer),
    sources,
  };
}

function buildNoraWebVerificationCsv(
  card: ReturnType<typeof getNoraWebVerificationCard>,
) {
  if (!card) return "";

  const rows = [
    ["Campo", "Valore"],
    ["Titolo", card.title],
    ["Domanda", card.topic],
    ["Provider", card.provider],
    ["Risposta interna Nora", card.internalAnswer],
    ["Data esportazione", new Date().toLocaleString("it-IT")],
    [],
    ["#", "Titolo fonte", "Link", "Tipo fonte", "Provider", "Nota"],
    ...card.sources.map((source, index) => [
      String(index + 1),
      compactText(source.title),
      compactText(source.url),
      compactText(source.sourceType),
      compactText(source.provider),
      compactText(source.snippet),
    ]),
  ];

  return rows.map((row) => row.map(csvEscape).join(";")).join("\n");
}

function buildNoraWebVerificationWordHtml(
  card: ReturnType<typeof getNoraWebVerificationCard>,
) {
  if (!card) return "";

  const esc = (value: unknown) =>
    compactText(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const linkHtml = (url: unknown) => {
    const clean = compactText(url);
    if (!/^https?:\/\//i.test(clean)) return "";
    return `<a href="${esc(clean)}">${esc(clean)}</a>`;
  };

  const sourceRows = card.sources
    .map((source, index) => {
      return `
        <tr>
          <td>${index + 1}</td>
          <td><strong>${esc(source.title || `Fonte ${index + 1}`)}</strong></td>
          <td>${linkHtml(source.url)}</td>
          <td>${esc(source.sourceType)}</td>
          <td>${esc(source.provider)}</td>
          <td>${esc(source.snippet)}</td>
        </tr>
      `;
    })
    .join("");

  return `
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(card.title)}</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      color: #1f2933;
      line-height: 1.45;
    }
    h1 {
      font-size: 22px;
      margin-bottom: 4px;
    }
    h2 {
      font-size: 16px;
      margin-top: 24px;
    }
    .muted {
      color: #5f6b7a;
      font-size: 12px;
    }
    .box {
      border: 1px solid #d7c7ae;
      background: #fbf7ef;
      padding: 12px;
      border-radius: 10px;
      margin: 14px 0;
    }
    table {
      border-collapse: collapse;
      width: 100%;
      margin-top: 12px;
      font-size: 12px;
    }
    th, td {
      border: 1px solid #ddd3c2;
      padding: 8px;
      vertical-align: top;
    }
    th {
      background: #f2eadf;
      text-align: left;
    }
    a {
      color: #047857;
    }
  </style>
</head>
<body>
  <h1>${esc(card.title)}</h1>
  <div class="muted">Esportata da Nora · ${esc(new Date().toLocaleString("it-IT"))}</div>

  <div class="box">
    <p><strong>Domanda:</strong><br />${esc(card.topic)}</p>
    <p><strong>Provider:</strong> ${esc(card.provider)}</p>
    ${
      card.internalAnswer
        ? `<p><strong>Risposta interna Nora:</strong><br />${esc(card.internalAnswer)}</p>`
        : ""
    }
  </div>

  <h2>Fonti trovate</h2>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Fonte</th>
        <th>Link</th>
        <th>Tipo</th>
        <th>Provider</th>
        <th>Nota</th>
      </tr>
    </thead>
    <tbody>
      ${sourceRows}
    </tbody>
  </table>

  <h2>Nota operativa</h2>
  <p>
    Questa scheda raccoglie fonti online di supporto. Per contratti, prova,
    cedolino e applicazione definitiva del CCNL, la conferma finale deve restare
    sul testo primario del contratto collettivo o sul consulente.
  </p>
</body>
</html>
  `.trim();
}

function downloadNoraWebVerificationCard(args: {
  msg: ChatMessage;
  format: "csv" | "doc";
}) {
  const card = getNoraWebVerificationCard(args.msg);
  if (!card) return;

  const baseName = sanitizeFilename(card.title || card.topic);

  if (args.format === "csv") {
    downloadTextFile({
      filename: `${baseName}.csv`,
      mimeType: "text/csv;charset=utf-8",
      content: buildNoraWebVerificationCsv(card),
    });
    return;
  }

  downloadTextFile({
    filename: `${baseName}.doc`,
    mimeType: "application/msword;charset=utf-8",
    content: buildNoraWebVerificationWordHtml(card),
  });
}

function getWhatsAppRecipientCandidates(msg: ChatMessage) {
  const meta = msg.meta as Record<string, unknown> | undefined;
  const resolution =
    meta?.whatsappRecipientResolution &&
    typeof meta.whatsappRecipientResolution === "object"
      ? (meta.whatsappRecipientResolution as Record<string, unknown>)
      : null;

  if (!resolution) return [];

  const status = compactText(resolution.status);
  if (status !== "candidates") return [];

  const candidates = Array.isArray(resolution.candidates)
    ? resolution.candidates
    : [];

  return candidates
    .map((candidate, index) => {
      if (!candidate || typeof candidate !== "object") return null;

      const row = candidate as Record<string, unknown>;
      const label = compactText(row.label) || `Contatto ${index + 1}`;
      const subtitle = compactText(row.subtitle);
      const confidence = compactText(row.confidence);
      const phone = compactText(row.phone);

      if (!phone) return null;

      return {
        index,
        label,
        subtitle,
        confidence,
      };
    })
    .filter(
      (
        candidate,
      ): candidate is {
        index: number;
        label: string;
        subtitle: string;
        confidence: string;
      } => Boolean(candidate),
    )
    .slice(0, 8);
}

function getEventMenuLibraryMeta(msg: ChatMessage): EventMenuLibraryMeta | null {
  const meta = msg.meta as Record<string, unknown> | undefined;
  const raw =
    meta?.eventMenuLibrary && typeof meta.eventMenuLibrary === "object"
      ? (meta.eventMenuLibrary as EventMenuLibraryMeta)
      : null;

  if (!raw) return null;

  return raw;
}

function getEventMenuHref(menu: EventMenuLibraryMenuMeta) {
  const id = compactText(menu.id);
  return `/admin/events/menus${id ? `?menuId=${encodeURIComponent(id)}` : ""}`;
}

function getEventMenuUseSummary(menu: EventMenuLibraryMenuMeta) {
  const adults = readSafeInteger(
    menu.useAdults,
    readSafeInteger(menu.sampleAdults, 0),
  );
  const children = readSafeInteger(
    menu.useChildren,
    readSafeInteger(menu.sampleChildren, 0),
  );
  const total = readSafeInteger(menu.useTotal, adults + children);
  const hasGuestSignal = menu.useHasGuestSignal === true || total > 0;

  return {
    adults,
    children,
    total,
    hasGuestSignal,
  };
}

function getEventMenuBuilderHref(menu: EventMenuLibraryMenuMeta) {
  const explicitTarget = compactText(menu.builderTarget);

  if (explicitTarget.startsWith("/admin/events/menus/builder?")) {
    return explicitTarget;
  }

  const id = compactText(menu.id);
  const name = compactText(menu.name);
  const notes = compactText(menu.notes);
  const items = Array.isArray(menu.items) ? menu.items.join("\n") : "";

  const useSummary = getEventMenuUseSummary(menu);

  const adults =
    useSummary.adults > 0
      ? useSummary.adults
      : readSafeInteger(menu.sampleAdults, 20);

  const children =
    useSummary.children > 0
      ? useSummary.children
      : readSafeInteger(menu.sampleChildren, 0);

  const qp = new URLSearchParams();

  if (id) qp.set("template", id);
  qp.set("mode", "custom");
  qp.set("adultPrice", String(readSafeNumber(menu.adultPrice)));
  qp.set("childPrice", String(readSafeNumber(menu.childPrice)));
  qp.set("adults", String(adults));
  qp.set("children", String(children));
  if (name) qp.set("menuName", name);
  if (notes) qp.set("menuNotes", notes);
  if (items) qp.set("items", items);

  return `/admin/events/menus/builder?${qp.toString()}`;
}

function buildEventMenuLibraryCtaActions(args: {
  msg: ChatMessage;
  onNavigateAction: (target: string) => void;
}) {
  const eventMenuLibrary = getEventMenuLibraryMeta(args.msg);
  if (!eventMenuLibrary) return [];

  const hasRichCard =
    Boolean(eventMenuLibrary.menu) ||
    (Array.isArray(eventMenuLibrary.menus) && eventMenuLibrary.menus.length > 0);

  if (hasRichCard) return [];

  return [];
}

function buildWhatsAppRecipientCtaActions(args: {
  msg: ChatMessage;
  onSendQuickReplyAction: (text: string) => void;
}): AssistantCtaAction[] {
  const candidates = getWhatsAppRecipientCandidates(args.msg);

  return candidates.map((candidate) => {
    const number = candidate.index + 1;
    const subtitle = candidate.subtitle ? ` · ${candidate.subtitle}` : "";
    const confidence =
      candidate.confidence === "medium" ? " · da confermare" : "";

    return {
      label: `${number}. ${candidate.label}`,
      title: `Scegli ${candidate.label}${subtitle}${confidence}`,
      icon: "document" as const,
      onClick: () => {
        args.onSendQuickReplyAction(String(number));
      },
    };
  });
}

function NoraChoiceListCard({
  title,
  subtitle,
  options,
  onChooseAction,
  onSecondaryChooseAction,
}: {
  title: string;
  subtitle?: string;
  options: Array<{
    key: string;
    label: string;
    subtitle?: string;
    badge?: string;
    actionLabel?: string;
    secondaryActionLabel?: string;
    hasSecondaryAction?: boolean;
    tone?: "default" | "positive" | "danger";
  }>;
  onChooseAction: (key: string) => void;
  onSecondaryChooseAction?: (key: string) => void;
}) {
  if (!options.length) return null;

  function buttonClassForTone(
    tone: "default" | "positive" | "danger" = "default",
  ) {
    if (tone === "danger") {
      return "border-rose-700/22 bg-rose-700 text-white shadow-[0_10px_22px_rgba(244,63,94,0.18)] hover:bg-rose-800";
    }

    if (tone === "positive") {
      return "border-emerald-700/22 bg-emerald-700 text-white shadow-[0_10px_22px_rgba(16,185,129,0.18)] hover:bg-emerald-800";
    }

    return "border-emerald-700/22 bg-emerald-700 text-white shadow-[0_10px_22px_rgba(16,185,129,0.18)] hover:bg-emerald-800";
  }

  return (
    <div className="ml-10 max-w-[76%] overflow-hidden rounded-[26px] border border-[#e7d6bd]/60 bg-[linear-gradient(180deg,rgba(255,252,246,0.99),rgba(238,248,241,0.98))] text-slate-950 shadow-[0_22px_52px_rgba(0,0,0,0.22)]">
      <div className="border-b border-[#e2d2bb]/70 bg-[linear-gradient(135deg,rgba(20,83,68,0.12),rgba(188,138,72,0.10))] px-4 py-3.5">
        <div className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-emerald-800">
          Scelta rapida
        </div>

        <div className="mt-1 text-[17px] font-black tracking-[-0.01em] text-slate-950">
          {title}
        </div>

        {subtitle ? (
          <p className="mt-1 text-[12.5px] leading-5 text-slate-600">
            {subtitle}
          </p>
        ) : null}
      </div>

      <div className="divide-y divide-[#e2d2bb]/70">
        {options.map((option, index) => (
          <div
            key={option.key}
            className="grid gap-3 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] font-black text-emerald-800">
                  {index + 1}
                </span>

                <span className="truncate text-[14px] font-black text-slate-950">
                  {option.label}
                </span>

                {option.badge ? (
                  <span className="rounded-full bg-slate-900/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-600">
                    {option.badge}
                  </span>
                ) : null}
              </div>

              {option.subtitle ? (
                <div className="mt-1 text-[12px] leading-5 text-slate-600">
                  {option.subtitle}
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-1.5 sm:justify-end">
              <button
                type="button"
                onClick={() => onChooseAction(option.key)}
                className={`rounded-full border px-3 py-1.5 text-[12px] font-bold transition ${buttonClassForTone(option.tone)}`}
              >
                {option.actionLabel || "Scegli"}
              </button>

              {option.hasSecondaryAction && onSecondaryChooseAction ? (
                <button
                  type="button"
                  onClick={() => onSecondaryChooseAction(option.key)}
                  className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-[12px] font-bold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50"
                >
                  {option.secondaryActionLabel || "Apri controllo live"}
                </button>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function NoraWhatsAppRecipientChoiceCard({
  msg,
  onSendQuickReplyAction,
}: {
  msg: ChatMessage;
  onSendQuickReplyAction: (text: string) => void;
}) {
  const candidates = getWhatsAppRecipientCandidates(msg);

  if (!candidates.length) return null;

  return (
    <NoraChoiceListCard
      title="A chi mando il messaggio?"
      subtitle="Scegli il contatto giusto e continuo da lì."
      options={candidates.map((candidate) => {
        const number = candidate.index + 1;
        const confidence =
          candidate.confidence === "medium" ? "Da confermare" : "";

        return {
          key: String(number),
          label: candidate.label,
          subtitle: candidate.subtitle,
          badge: confidence,
          actionLabel: "Usa questo",
        };
      })}
      onChooseAction={onSendQuickReplyAction}
    />
  );
}

function NoraQuickActionChoiceCard({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions: AssistantCtaAction[];
}) {
  if (actions.length < 2) return null;

  return (
    <NoraChoiceListCard
      title={title}
      subtitle={subtitle}
      options={actions.map((action, index) => ({
        key: String(index),
        label: action.label,
        subtitle:
          action.title && action.title !== action.label
            ? action.title
            : undefined,
        actionLabel: "Apri",
        tone: action.tone,
      }))}
      onChooseAction={(key) => {
        const index = Number(key);
        const action = actions[index];

        if (!action) return;

        action.onClick();
      }}
    />
  );
}

function normalizeChoiceTone(value: unknown): AssistantChoiceCardTone {
  const raw = compactText(value);

  if (raw === "positive" || raw === "danger") return raw;

  return "default";
}

function getChoiceCardRaw(msg: ChatMessage) {
  const meta = msg.meta as Record<string, unknown> | undefined;

  if (meta?.assistantChoiceCard && typeof meta.assistantChoiceCard === "object") {
    return meta.assistantChoiceCard as AssistantChoiceCardMeta;
  }

  if (meta?.noraChoiceCard && typeof meta.noraChoiceCard === "object") {
    return meta.noraChoiceCard as AssistantChoiceCardMeta;
  }

  if (meta?.actionChoiceCard && typeof meta.actionChoiceCard === "object") {
    return meta.actionChoiceCard as AssistantChoiceCardMeta;
  }

  return null;
}

function hasNoraFileImportMeta(msg: ChatMessage) {
  const meta = msg.meta as Record<string, unknown> | undefined;
  return Boolean(meta?.noraFileImport);
}

function isNoraFileImportReviewTarget(value: unknown) {
  const target = compactTextMax(value, 260);

  return (
    target === "/admin/events/menus/import-review" ||
    target.startsWith("/admin/events/menus/import-review?") ||
    target === "/admin/menu/import-review" ||
    target.startsWith("/admin/menu/import-review?")
  );
}

type NormalizedAssistantChoiceOption = {
  key: string;
  label: string;
  subtitle?: string;
  badge?: string;
  actionLabel: string;
  secondaryActionLabel?: string;
  tone: AssistantChoiceCardTone;
  target?: string;
  quickReply?: string;
  secondaryTarget?: string;
  secondaryQuickReply?: string;
};

function isNormalizedAssistantChoiceOption(
  value: NormalizedAssistantChoiceOption | null,
): value is NormalizedAssistantChoiceOption {
  return value !== null;
}

function getGenericAssistantChoiceCard(msg: ChatMessage) {
  const raw = getChoiceCardRaw(msg);

  if (!raw || typeof raw !== "object") return null;

  const isFileImport = hasNoraFileImportMeta(msg);
  const rawOptions = Array.isArray(raw.options) ? raw.options : [];

  const options = rawOptions
    .map((item, index): NormalizedAssistantChoiceOption | null => {
      if (!item || typeof item !== "object") return null;

      const row = item as AssistantChoiceCardOptionMeta;
      const label = compactTextMax(row.label || row.name || row.title, 120);
      const target = compactTextMax(row.target || row.href || row.url, 260);
      const quickReply = compactTextMax(
        row.quickReply || row.reply || row.message,
        220,
      );
      const secondaryTarget = compactTextMax(
        row.secondaryTarget || row.secondaryHref || row.secondaryUrl,
        260,
      );
      const secondaryQuickReply = compactTextMax(
        row.secondaryQuickReply || row.secondaryReply || row.secondaryMessage,
        220,
      );

      if (!label || (!target && !quickReply && !secondaryTarget && !secondaryQuickReply)) {
        return null;
      }

      if (isFileImport) {
        const hasSafeReviewTarget = isNoraFileImportReviewTarget(target);
        const hasSafeSecondaryReviewTarget =
          isNoraFileImportReviewTarget(secondaryTarget);

        if (!hasSafeReviewTarget && !hasSafeSecondaryReviewTarget) {
          return null;
        }
      }

      if (isFileImport && quickReply && !target && !secondaryTarget) {
        return null;
      }

      const primaryTarget = isFileImport
        ? isNoraFileImportReviewTarget(target)
          ? target
          : isNoraFileImportReviewTarget(secondaryTarget)
            ? secondaryTarget
            : ""
        : target;
      const primaryQuickReply = isFileImport ? "" : quickReply;
      const nextSecondaryTarget = isFileImport ? "" : secondaryTarget;
      const nextSecondaryQuickReply = isFileImport ? "" : secondaryQuickReply;

      const fallbackKey = compactTextMax(row.key, 120);
      const keySeed = primaryTarget || primaryQuickReply || fallbackKey || label;
      const key = `${index}:${keySeed}`;

      return {
        key,
        label,
        subtitle:
          compactTextMax(row.subtitle || row.description || row.detail, 180) ||
          undefined,
        badge:
          compactTextMax(row.badge || row.type || row.kind, 60) || undefined,
        actionLabel:
          compactTextMax(row.actionLabel, 40) ||
          (primaryTarget ? "Apri" : "Scegli"),
        secondaryActionLabel:
          compactTextMax(row.secondaryActionLabel, 40) || undefined,
        tone: normalizeChoiceTone(row.tone),
        target: primaryTarget || undefined,
        quickReply: primaryQuickReply || undefined,
        secondaryTarget: nextSecondaryTarget || undefined,
        secondaryQuickReply: nextSecondaryQuickReply || undefined,
      };
    })
    .filter(isNormalizedAssistantChoiceOption);

  if (!options.length) return null;

  return {
    title: compactTextMax(raw.title, 120) || "Scegli cosa aprire",
    subtitle:
      compactTextMax(raw.subtitle, 220) ||
      "Ho trovato più opzioni. Scegli quella giusta e continuo da lì.",
    options,
  };
}

function NoraGenericAssistantChoiceCard({
  msg,
  onNavigateAction,
  onSendQuickReplyAction,
}: {
  msg: ChatMessage;
  onNavigateAction: (target: string) => void;
  onSendQuickReplyAction: (text: string) => void;
}) {
  const card = getGenericAssistantChoiceCard(msg);

  if (!card) return null;

  return (
    <NoraChoiceListCard
      title={card.title}
      subtitle={card.subtitle}
      options={card.options.map((option) => ({
        key: option.key,
        label: option.label,
        subtitle: option.subtitle,
        badge: option.badge,
        actionLabel: option.actionLabel,
        secondaryActionLabel: option.secondaryActionLabel,
        hasSecondaryAction: Boolean(
          option.secondaryTarget || option.secondaryQuickReply,
        ),
        tone: option.tone,
      }))}
      onChooseAction={(key) => {
        const option = card.options.find((item) => item.key === key);

        if (!option) return;

        if (option.target) {
          onNavigateAction(option.target);
          return;
        }

        if (option.quickReply) {
          onSendQuickReplyAction(option.quickReply);
        }
      }}
      onSecondaryChooseAction={(key) => {
        const option = card.options.find((item) => item.key === key);

        if (!option) return;

        if (option.secondaryTarget) {
          onNavigateAction(option.secondaryTarget);
          return;
        }

        if (option.secondaryQuickReply) {
          onSendQuickReplyAction(option.secondaryQuickReply);
        }
      }}
    />
  );
}

function shouldShowEventPaxInlineForm(msg: ChatMessage) {
  if (msg.role !== "assistant" || msg.kind !== "normal") return false;

  const text = normalizeForQuickActions(msg.content);

  const asksAdults =
    text.includes("quanti adulti partecipano") || text.includes("quanti adulti");

  const asksChildren =
    text.includes("quanti bambini partecipano") ||
    text.includes("quanti bambini");

  const asksInlineGuestBox =
    text.includes("scrivi nel box sotto quanti ospiti sono previsti") ||
    text.includes("box sotto quanti ospiti");

  const hasEventContext =
    text.includes("ho capito") ||
    text.includes("battesimo") ||
    text.includes("compleanno") ||
    text.includes("comunione") ||
    text.includes("cresima") ||
    text.includes("laurea") ||
    text.includes("evento aziendale");

  return hasEventContext && (asksAdults || asksChildren || asksInlineGuestBox);
}

function NoraEventPaxInlineForm({
  msg,
  onSendQuickReplyAction,
}: {
  msg: ChatMessage;
  onSendQuickReplyAction: (text: string) => void;
}) {
  const [adults, setAdults] = useState("");
  const [children, setChildren] = useState("");

  const totals = useMemo(() => {
    const adultsValue = Number(adults);
    const childrenValue = Number(children);

    const safeAdults =
      Number.isFinite(adultsValue) && adultsValue >= 0 ? adultsValue : 0;
    const safeChildren =
      Number.isFinite(childrenValue) && childrenValue >= 0 ? childrenValue : 0;

    return {
      adults: safeAdults,
      children: safeChildren,
      total: safeAdults + safeChildren,
    };
  }, [adults, children]);

  if (!shouldShowEventPaxInlineForm(msg)) return null;

  const canSubmit =
    adults.trim() !== "" && children.trim() !== "" && totals.total > 0;

  return (
    <div className="ml-10 flex max-w-[76%] flex-wrap items-end gap-2 rounded-[22px] border border-[#e3d2b8]/46 bg-[linear-gradient(180deg,rgba(250,246,238,0.98),rgba(239,246,239,0.96))] px-3.5 py-3 text-slate-900 shadow-[0_12px_26px_rgba(0,0,0,0.14)]">
      <label className="flex min-w-[92px] flex-col gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
        Adulti
        <input
          type="number"
          min={0}
          inputMode="numeric"
          value={adults}
          onChange={(event) => setAdults(event.target.value)}
          className="h-9 rounded-xl border border-[#d6c5ad]/70 bg-white px-3 text-[14px] font-semibold text-slate-950 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
          placeholder="0"
        />
      </label>

      <label className="flex min-w-[92px] flex-col gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
        Bambini
        <input
          type="number"
          min={0}
          inputMode="numeric"
          value={children}
          onChange={(event) => setChildren(event.target.value)}
          className="h-9 rounded-xl border border-[#d6c5ad]/70 bg-white px-3 text-[14px] font-semibold text-slate-950 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
          placeholder="0"
        />
      </label>

      <div className="flex h-9 items-center rounded-xl border border-emerald-500/25 bg-emerald-50 px-3 text-[13px] font-bold text-emerald-800">
        TOTALE: {totals.total}
      </div>

      <button
        type="button"
        disabled={!canSubmit}
        onClick={() => {
          onSendQuickReplyAction(
            `${totals.adults} adulti e ${totals.children} bambini`,
          );
        }}
        className="h-9 rounded-xl border border-emerald-500/40 bg-emerald-600 px-3 text-[12px] font-bold text-white shadow-[0_10px_20px_rgba(16,185,129,0.22)] transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
      >
        Conferma persone
      </button>
    </div>
  );
}

function getPrimaryEventMenuForCard(msg: ChatMessage) {
  const meta = getEventMenuLibraryMeta(msg);
  if (!meta?.menu) return null;

  const id = compactText(meta.menu.id);
  const name = compactText(meta.menu.name);

  if (!id || !name) return null;

  const useSummary = getEventMenuUseSummary(meta.menu);

  return {
    id,
    name,
    kind: meta.menu.kind === "custom" ? "custom" : "standard",
    target: compactText(meta.menu.target) || "Evento su misura",
    adultPrice: readSafeNumber(meta.menu.adultPrice),
    childPrice: readSafeNumber(meta.menu.childPrice),
    sampleAdults: useSummary.adults,
    sampleChildren: useSummary.children,
    useTotal: useSummary.total,
    useHasGuestSignal: useSummary.hasGuestSignal,
    notes: compactText(meta.menu.notes),
    items: Array.isArray(meta.menu.items)
      ? meta.menu.items.map((item) => compactText(item)).filter(Boolean)
      : [],
    raw: meta.menu,
  };
}

function getEventMenuListForCard(msg: ChatMessage) {
  const meta = getEventMenuLibraryMeta(msg);
  const menus = Array.isArray(meta?.menus) ? meta.menus : [];

  return menus
    .map((menu) => {
      const id = compactText(menu.id);
      const name = compactText(menu.name);
      if (!id || !name) return null;

      const useSummary = getEventMenuUseSummary(menu);

      return {
        id,
        name,
        kind: menu.kind === "custom" ? "custom" : "standard",
        target: compactText(menu.target) || "Evento su misura",
        adultPrice: readSafeNumber(menu.adultPrice),
        childPrice: readSafeNumber(menu.childPrice),
        sampleAdults: useSummary.adults,
        sampleChildren: useSummary.children,
        useTotal: useSummary.total,
        useHasGuestSignal: useSummary.hasGuestSignal,
        notes: compactText(menu.notes),
        items: Array.isArray(menu.items)
          ? menu.items.map((item) => compactText(item)).filter(Boolean)
          : [],
        raw: menu,
      };
    })
    .filter(
      (
        menu,
      ): menu is {
        id: string;
        name: string;
        kind: "standard" | "custom";
        target: string;
        adultPrice: number;
        childPrice: number;
        sampleAdults: number;
        sampleChildren: number;
        useTotal: number;
        useHasGuestSignal: boolean;
        notes: string;
        items: string[];
        raw: EventMenuLibraryMenuMeta;
      } => Boolean(menu),
    )
    .slice(0, 8);
}

function getEventMenuCompactLead(msg: ChatMessage) {
  const meta = getEventMenuLibraryMeta(msg);
  if (!meta) return msg.content;

  if (meta.status === "created") {
    return "Menu creato. Te lo metto in scheda qui sotto.";
  }

  if (meta.menu) {
    return "Ho trovato il menu. Te lo metto in scheda qui sotto.";
  }

  if (Array.isArray(meta.menus) && meta.menus.length > 0) {
    return "Ecco la libreria menu eventi del locale.";
  }

  return msg.content;
}

function NoraEventMenuCard({
  msg,
  onNavigateAction,
  onSendQuickReplyAction,
}: {
  msg: ChatMessage;
  onNavigateAction: (target: string) => void;
  onSendQuickReplyAction: (text: string) => void;
}) {
  const menu = getPrimaryEventMenuForCard(msg);
  if (!menu) return null;

  const sampleTotal =
    menu.sampleAdults * menu.adultPrice + menu.sampleChildren * menu.childPrice;

  const useTotal =
    "useTotal" in menu && typeof menu.useTotal === "number"
      ? menu.useTotal
      : menu.sampleAdults + menu.sampleChildren;

  const hasGuestSignal =
    "useHasGuestSignal" in menu && menu.useHasGuestSignal === true;

  const kindLabel = menu.kind === "custom" ? "Su misura" : "Pronto";
  const visibleItems = menu.items.slice(0, 6);

  return (
    <div className="ml-10 max-w-[76%] overflow-hidden rounded-[26px] border border-[#e7d6bd]/60 bg-[linear-gradient(180deg,rgba(255,252,246,0.99),rgba(238,248,241,0.98))] text-slate-950 shadow-[0_22px_52px_rgba(0,0,0,0.22)]">
      <div className="border-b border-[#e2d2bb]/70 bg-[linear-gradient(135deg,rgba(20,83,68,0.12),rgba(188,138,72,0.10))] px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-emerald-700/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-emerald-800 ring-1 ring-emerald-700/15">
            Menu eventi
          </span>
          <span className="rounded-full bg-amber-600/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-amber-800 ring-1 ring-amber-700/15">
            {kindLabel}
          </span>
        </div>

        <div className="mt-2 text-[18px] font-black tracking-[-0.02em] text-slate-950">
          {menu.name}
        </div>
        <p className="mt-1 text-[12.5px] leading-5 text-slate-600">
          {menu.target}
        </p>
      </div>

      <div className="grid gap-2 px-4 py-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#e2d2bb]/70 bg-white/76 px-3 py-2.5">
          <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
            Adulto
          </div>
          <div className="mt-1 text-[16px] font-black text-slate-950">
            {formatEuroCompact(menu.adultPrice)}
          </div>
        </div>

        <div className="rounded-2xl border border-[#e2d2bb]/70 bg-white/76 px-3 py-2.5">
          <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
            Bambino
          </div>
          <div className="mt-1 text-[16px] font-black text-slate-950">
            {menu.childPrice > 0
              ? formatEuroCompact(menu.childPrice)
              : "Non previsto"}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-600/18 bg-emerald-50 px-3 py-2.5">
          <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-700">
            {hasGuestSignal ? "Preventivo" : "Esempio"}
          </div>
          <div className="mt-1 text-[16px] font-black text-emerald-900">
            {sampleTotal > 0 ? formatEuroCompact(sampleTotal) : "Da impostare"}
          </div>
          {useTotal > 0 ? (
            <div className="mt-0.5 text-[11px] font-semibold text-emerald-800/80">
              {menu.sampleAdults} adulti
              {menu.sampleChildren > 0
                ? ` · ${menu.sampleChildren} bambini`
                : ""}{" "}
              · {useTotal} pax
            </div>
          ) : null}
        </div>
      </div>

      {visibleItems.length ? (
        <div className="px-4 pb-3">
          <div className="rounded-2xl border border-[#e2d2bb]/70 bg-white/70 p-3">
            <div className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate-500">
              Portate principali
            </div>
            <ul className="mt-2 space-y-1.5 text-[13px] leading-5 text-slate-700">
              {visibleItems.map((item, index) => (
                <li key={`${menu.id}:item:${index}`} className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {menu.notes ? (
        <div className="border-t border-[#e2d2bb]/70 px-4 py-3 text-[12.5px] leading-5 text-slate-600">
          <span className="font-bold text-slate-800">Nota operativa: </span>
          {menu.notes}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 border-t border-[#e2d2bb]/70 bg-white/50 px-4 py-3">
        <button
          type="button"
          onClick={() => onNavigateAction(getEventMenuHref(menu.raw))}
          className="rounded-full border border-emerald-700/22 bg-emerald-700 px-3 py-1.5 text-[12px] font-bold text-white shadow-[0_10px_22px_rgba(16,185,129,0.22)] transition hover:bg-emerald-800"
        >
          Apri menu
        </button>

        <button
          type="button"
          onClick={() => onSendQuickReplyAction(`rivediamo ${menu.name}`)}
          className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-[12px] font-bold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50"
        >
          Rivedi con Nora
        </button>

        <button
          type="button"
          onClick={() => onNavigateAction(getEventMenuBuilderHref(menu.raw))}
          className="rounded-full border border-amber-700/20 bg-amber-100 px-3 py-1.5 text-[12px] font-bold text-amber-900 transition hover:bg-amber-200"
        >
          Usa per preventivo
        </button>
      </div>
    </div>
  );
}

function NoraEventMenuListCard({
  msg,
  onNavigateAction,
  onSendQuickReplyAction,
}: {
  msg: ChatMessage;
  onNavigateAction: (target: string) => void;
  onSendQuickReplyAction: (text: string) => void;
}) {
  const menus = getEventMenuListForCard(msg);
  const meta = getEventMenuLibraryMeta(msg);

  if (!menus.length || meta?.menu) return null;

  return (
    <div className="ml-10 max-w-[76%] overflow-hidden rounded-[26px] border border-[#e7d6bd]/60 bg-[linear-gradient(180deg,rgba(255,252,246,0.99),rgba(238,248,241,0.98))] text-slate-950 shadow-[0_22px_52px_rgba(0,0,0,0.22)]">
      <div className="border-b border-[#e2d2bb]/70 bg-[linear-gradient(135deg,rgba(20,83,68,0.12),rgba(188,138,72,0.10))] px-4 py-3.5">
        <div className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-emerald-800">
          Libreria menu eventi
        </div>
        <div className="mt-1 text-[17px] font-black tracking-[-0.01em] text-slate-950">
          Menu disponibili
        </div>
        <p className="mt-1 text-[12.5px] leading-5 text-slate-600">
          Apri una base, rivedila con Nora oppure usala per costruire il
          preventivo.
        </p>
      </div>

      <div className="divide-y divide-[#e2d2bb]/70">
        {menus.map((menu, index) => (
          <div
            key={menu.id}
            className="grid gap-3 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] font-black text-emerald-800">
                  {index + 1}
                </span>
                <span className="truncate text-[14px] font-black text-slate-950">
                  {menu.name}
                </span>
                <span className="rounded-full bg-slate-900/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-600">
                  {menu.kind === "custom" ? "Su misura" : "Pronto"}
                </span>
              </div>
              <div className="mt-1 text-[12px] leading-5 text-slate-600">
                {menu.target}
              </div>
              <div className="mt-1 text-[12px] font-semibold text-slate-700">
                Adulto {formatEuroCompact(menu.adultPrice)}
                {menu.childPrice > 0
                  ? ` · Bambino ${formatEuroCompact(menu.childPrice)}`
                  : ""}
              </div>

              {menu.useHasGuestSignal && menu.useTotal > 0 ? (
                <div className="mt-1 text-[12px] font-bold text-emerald-800">
                  Preventivo: {menu.sampleAdults} adulti
                  {menu.sampleChildren > 0
                    ? ` · ${menu.sampleChildren} bambini`
                    : ""}{" "}
                  · {menu.useTotal} pax
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-1.5 sm:justify-end">
              <button
                type="button"
                onClick={() => onNavigateAction(getEventMenuHref(menu.raw))}
                className="rounded-full border border-emerald-700/22 bg-emerald-700 px-3 py-1.5 text-[12px] font-bold text-white shadow-[0_10px_22px_rgba(16,185,129,0.18)] transition hover:bg-emerald-800"
              >
                Apri
              </button>

              <button
                type="button"
                onClick={() => onSendQuickReplyAction(`rivediamo ${menu.name}`)}
                className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-[12px] font-bold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50"
              >
                Rivedi
              </button>

              <button
                type="button"
                onClick={() => onNavigateAction(getEventMenuBuilderHref(menu.raw))}
                className="rounded-full border border-amber-700/20 bg-amber-100 px-3 py-1.5 text-[12px] font-bold text-amber-900 transition hover:bg-amber-200"
              >
                Usa
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function buildMenuOperationalCtaActions(args: {
  msg: ChatMessage;
  onSendQuickReplyAction: (text: string) => void;
}): AssistantCtaAction[] {
  if (args.msg.role !== "assistant" || args.msg.kind !== "normal") return [];

  const text = normalizeForQuickActions(args.msg.content);
  if (!text) return [];

  const send = (message: string) => {
    args.onSendQuickReplyAction(message);
  };

  const action = (
    label: string,
    message: string,
    title?: string,
    tone: AssistantCtaAction["tone"] = "default",
  ) => ({
    label,
    title: title || label,
    icon: "document" as const,
    tone,
    onClick: () => send(message),
  });

  const actions: AssistantCtaAction[] = [];

  const asksInitialMenuChoice =
    textHasAny(text, ["da dove parti", "da dove vuoi partire"]) &&
    textHasAny(text, [
      "carta del ristorante",
      "menu evento",
      "proposta weekend",
      "menu degustazione",
      "carta vini",
      "beverage",
      "food cost",
    ]);

  if (asksInitialMenuChoice) {
    actions.push(
      action("📋 Carta ristorante", "carta del ristorante"),
      action("🎉 Menu evento", "menu evento"),
      action("🌿 Weekend", "proposta weekend"),
      action("🍽️ Degustazione", "menu degustazione"),
      action("🍷 Vini / beverage", "carta vini o beverage"),
      action("🧮 Struttura e costi", "struttura e food cost"),
    );
  }

  const asksEventType =
    textHasAny(text, ["che tipo di evento", "tipo di evento"]) ||
    textHasAll(text, ["quante persone", "che tipo di evento"]);

  if (asksEventType) {
    actions.push(
      action("🎂 Compleanno", "compleanno"),
      action("👶 Battesimo", "battesimo"),
      action("🕊️ Comunione", "comunione"),
      action("✨ Cresima", "cresima"),
      action("🎓 Laurea", "laurea"),
      action("💼 Aziendale", "evento aziendale"),
    );
  }

  const asksMenuStyle =
    textHasAny(text, [
      "tradizionale premium o familiare",
      "piu tradizionale piu premium o piu adatta a famiglie",
      "tradizionale",
    ]) && textHasAny(text, ["premium", "familiare", "famiglie"]);

  if (asksMenuStyle) {
    actions.push(
      action("🍝 Tradizionale", "tradizionale"),
      action("✨ Premium", "premium"),
      action("👨‍👩‍👧 Famiglie", "familiare"),
    );
  }

  const asksBeverageChoice =
    textHasAny(text, ["vuoi partire dai vini", "dai cocktail", "intera carta"]);

  if (asksBeverageChoice) {
    actions.push(
      action("🍷 Vini", "partiamo dai vini"),
      action("🍸 Cocktail", "partiamo dai cocktail"),
      action("📖 Carta completa", "facciamo l'intera carta beverage"),
    );
  }

  const asksFoodCostChoice =
    textHasAny(text, ["costruire solo la carta", "carta tabella food cost"]) ||
    textHasAll(text, ["solo la carta", "food cost"]);

  if (asksFoodCostChoice) {
    actions.push(
      action("📋 Solo carta", "costruiamo solo la carta"),
      action("🧮 Carta + costi", "costruiamo carta e tabella food cost"),
    );
  }

  const asksGuidelineSave =
    textHasAny(text, [
      "vuoi che tenga questa come linea guida",
      "linea guida per i prossimi menu",
    ]);

  if (asksGuidelineSave) {
    actions.push(
      action(
        "✅ Tieni come linea guida",
        "sì, tienila come linea guida",
        "Salva questa linea per i prossimi menu",
        "positive",
      ),
      action(
        "❌ No, lascia stare",
        "no, lascia stare",
        "Non salvare questa linea",
        "danger",
      ),
    );
  }

  const unique = new Map<string, AssistantCtaAction>();

  for (const item of actions) {
    const key = `${item.label}|${item.title || ""}`;
    if (!unique.has(key)) unique.set(key, item);
  }

  return Array.from(unique.values()).slice(0, 10);
}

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
  onSendQuickReplyAction,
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
          const hasFileImportMeta =
            isAssistantNormal && hasNoraFileImportMeta(msg);
          const canFeedback =
            isAssistantNormal && msg.id !== "welcome" && msg.id !== "help";
          const fbVal: FeedbackRating = feedbackByMsgId[msg.id] ?? 0;

          const suggested = isAssistantNormal && !hasFileImportMeta
            ? deriveSuggestedTargetAction(msg)
            : null;
          const ctaLabel = suggested
            ? labelForSuggestedNavAction(suggested)
            : null;
          const meta = msg.meta as Record<string, unknown> | undefined;
          const webVerificationCard = isAssistantNormal
            ? getNoraWebVerificationCard(msg)
            : null;
          const canExportWebVerificationCard =
            !!webVerificationCard && !hasFileImportMeta;
          const canPrintChecklist = isAssistantNormal && !hasFileImportMeta
            ? isPrintableChecklistMessage(msg)
            : false;
          const canExportLaborInterviewBand =
            isAssistantNormal &&
            !hasFileImportMeta &&
            meta?.noraLaborInterviewBandsUsed === true &&
            meta?.noraLaborInterviewBandsSourceState === "ready" &&
            meta?.noraLaborInterviewBandsExportable !== false &&
            typeof meta?.noraLaborInterviewBandsLevel === "string" &&
            String(meta.noraLaborInterviewBandsLevel).trim().length > 0 &&
            Number(meta?.noraLaborInterviewBandsRowsCount || 0) > 0;

          const hasEventMenuRichCard =
            isAssistantNormal &&
            !hasFileImportMeta &&
            (Boolean(getPrimaryEventMenuForCard(msg)) ||
              (getEventMenuListForCard(msg).length > 0 &&
                !getEventMenuLibraryMeta(msg)?.menu));

          const hasWhatsAppRecipientRichCard =
            isAssistantNormal &&
            !hasFileImportMeta &&
            getWhatsAppRecipientCandidates(msg).length > 0;

          const hasGenericAssistantChoiceCard =
            isAssistantNormal && Boolean(getGenericAssistantChoiceCard(msg));

          const whatsappRecipientCtaActions =
            isAssistantNormal &&
            !hasFileImportMeta &&
            !hasWhatsAppRecipientRichCard &&
            !hasGenericAssistantChoiceCard
              ? buildWhatsAppRecipientCtaActions({
                  msg,
                  onSendQuickReplyAction,
                })
              : [];

          const eventMenuLibraryCtaActions =
            isAssistantNormal && !hasFileImportMeta && !hasEventMenuRichCard
              ? buildEventMenuLibraryCtaActions({
                  msg,
                  onNavigateAction,
                })
              : [];

          const menuOperationalCtaActions =
            isAssistantNormal &&
            !hasFileImportMeta &&
            !hasGenericAssistantChoiceCard
              ? buildMenuOperationalCtaActions({
                  msg,
                  onSendQuickReplyAction,
                })
              : [];

          const hasMenuOperationalRichCard = menuOperationalCtaActions.length >= 2;

          const bubbleMenuOperationalCtaActions = hasMenuOperationalRichCard
            ? []
            : menuOperationalCtaActions;

          const showSalaryEstimateCard = shouldShowSalaryEstimateCard(msg);
          const reminderConfirmationCtaActions =
            isAssistantNormal && !hasFileImportMeta
              ? buildReminderConfirmationCtaActions({
                  msg,
                  onSendQuickReplyAction,
                })
              : [];

          const previousTs =
            index > 0 ? messages[index - 1]?.timestamp : undefined;
          const showDivider = shouldShowConversationDividerAction(
            msg.timestamp,
            previousTs,
          );

          const ctaActions = [
            ...eventMenuLibraryCtaActions,
            ...reminderConfirmationCtaActions,
            ...whatsappRecipientCtaActions,
            ...bubbleMenuOperationalCtaActions,
            ...(canExportLaborInterviewBand
              ? [
                  {
                    label: "Excel",
                    title: "Scarica scheda assunzione CSV per Excel",
                    icon: "spreadsheet" as const,
                    onClick: () => {
                      onLaborInterviewExportAction(msg, "csv");
                    },
                  },
                  {
                    label: "Word",
                    title: "Scarica scheda assunzione DOCX per Word",
                    icon: "document" as const,
                    onClick: () => {
                      onLaborInterviewExportAction(msg, "docx");
                    },
                  },
                ]
              : []),
            ...(canExportWebVerificationCard
              ? [
                  {
                    label: "Fonti Excel",
                    title: "Scarica scheda fonti CSV per Excel",
                    icon: "spreadsheet" as const,
                    onClick: () => {
                      downloadNoraWebVerificationCard({
                        msg,
                        format: "csv",
                      });
                    },
                  },
                  {
                    label: "Fonti Word",
                    title: "Scarica scheda fonti per Word",
                    icon: "document" as const,
                    onClick: () => {
                      downloadNoraWebVerificationCard({
                        msg,
                        format: "doc",
                      });
                    },
                  },
                ]
              : []),
          ];

          const messageBubbleContent =
            isAssistantNormal && hasEventMenuRichCard
              ? getEventMenuCompactLead(msg)
              : msg.content;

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
                  ctaActions={ctaActions.length > 0 ? ctaActions : undefined}
                  onCtaClick={
                    suggested
                      ? () => {
                          onNavigateAction(suggested);
                        }
                      : undefined
                  }
                >
                  {messageBubbleContent}
                </MessageBubble>
              </div>

              {isAssistantNormal && !hasFileImportMeta ? (
                <NoraEventMenuListCard
                  msg={msg}
                  onNavigateAction={onNavigateAction}
                  onSendQuickReplyAction={onSendQuickReplyAction}
                />
              ) : null}

              {isAssistantNormal && !hasFileImportMeta ? (
                <NoraEventMenuCard
                  msg={msg}
                  onNavigateAction={onNavigateAction}
                  onSendQuickReplyAction={onSendQuickReplyAction}
                />
              ) : null}

              {isAssistantNormal && !hasFileImportMeta ? (
                <NoraWhatsAppRecipientChoiceCard
                  msg={msg}
                  onSendQuickReplyAction={onSendQuickReplyAction}
                />
              ) : null}

              {isAssistantNormal ? (
                <NoraGenericAssistantChoiceCard
                  msg={msg}
                  onNavigateAction={onNavigateAction}
                  onSendQuickReplyAction={onSendQuickReplyAction}
                />
              ) : null}

              {isAssistantNormal && hasMenuOperationalRichCard ? (
                <NoraQuickActionChoiceCard
                  title="Come vuoi proseguire?"
                  subtitle="Scegli una strada e Nora continua da lì."
                  actions={menuOperationalCtaActions}
                />
              ) : null}

              {isAssistantNormal && shouldShowEventPaxInlineForm(msg) ? (
                <NoraEventPaxInlineForm
                  msg={msg}
                  onSendQuickReplyAction={onSendQuickReplyAction}
                />
              ) : null}

              {canPrintChecklist ? (
                <div className="ml-10 flex max-w-[76%] justify-start">
                  <button
                    type="button"
                    onClick={() => {
                      printAssistantChecklistMessage({
                        msg,
                        restaurantDisplayName,
                      });
                    }}
                    className="inline-flex items-center gap-2 rounded-full border border-[#e3d2b8]/46 bg-[linear-gradient(180deg,rgba(250,246,238,0.98),rgba(239,246,239,0.96))] px-3.5 py-2 text-[12px] font-semibold text-slate-800 shadow-[0_12px_26px_rgba(0,0,0,0.14)] transition-all hover:border-emerald-500/35 hover:bg-white hover:text-slate-950"
                    title="Stampa questa checklist"
                  >
                    <Printer className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Stampa checklist</span>
                  </button>
                </div>
              ) : null}

              {showSalaryEstimateCard ? (
                <NoraSalaryEstimateCard msg={msg} />
              ) : null}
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
