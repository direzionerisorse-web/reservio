"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Brain, X, Copy, Check, AlertTriangle } from "lucide-react";

interface AIAnalysisModalProps {
  analysis: string | null;
  onClose: () => void;
  isLoading: boolean;
  title?: string;
}

type Node =
  | { kind: "h3"; text: string }
  | { kind: "h4"; text: string }
  | { kind: "strong"; text: string }
  | { kind: "code"; text: string }
  | { kind: "p"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "spacer" };

function parseAnalysisToNodes(analysis: string): Node[] {
  const lines = analysis.split("\n");
  const out: Node[] = [];
  let pendingList: string[] = [];

  const flushList = () => {
    if (pendingList.length) {
      out.push({ kind: "ul", items: pendingList });
      pendingList = [];
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();

    if (!line.trim()) {
      flushList();
      out.push({ kind: "spacer" });
      continue;
    }

    if (line.startsWith("- ")) {
      pendingList.push(line.slice(2).trim());
      continue;
    }

    flushList();

    if (line.startsWith("## ")) {
      out.push({ kind: "h3", text: line.slice(3).trim() });
      continue;
    }

    if (line.startsWith("### ")) {
      out.push({ kind: "h4", text: line.slice(4).trim() });
      continue;
    }

    if (line.startsWith("`") && line.endsWith("`") && line.length >= 2) {
      out.push({ kind: "code", text: line.slice(1, -1).trim() });
      continue;
    }

    if (line.startsWith("**") && line.endsWith("**") && line.length >= 4) {
      out.push({ kind: "strong", text: line.slice(2, -2).trim() });
      continue;
    }

    out.push({ kind: "p", text: line.trim() });
  }

  flushList();
  return out;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback sotto
  }

  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "true");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function AIAnalysisModal({
  analysis,
  onClose,
  isLoading,
  title = "Analisi IA del Centro Controllo",
}: AIAnalysisModalProps) {
  const isOpen = !!analysis || isLoading;

  const titleId = useId();
  const descId = useId();

  const modalRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const [toast, setToast] = useState<{
    msg: string;
    kind: "ok" | "error";
  } | null>(null);

  const showToast = (msg: string, kind: "ok" | "error" = "ok") => {
    setToast({ msg, kind });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 1800);
  };

  // ✅ Parsing memo (solo quando cambia analysis)
  const nodes = useMemo(() => {
    if (!analysis) return null;
    return parseAnalysisToNodes(analysis);
  }, [analysis]);

  // ✅ ESC + Focus Trap (Tab) quando aperta
  useEffect(() => {
    if (!isOpen) return;

    const getFocusable = () => {
      const root = modalRef.current;
      if (!root) return [] as HTMLElement[];

      const selectors = [
        "a[href]",
        "button:not([disabled])",
        "textarea:not([disabled])",
        "input:not([disabled])",
        "select:not([disabled])",
        '[tabindex]:not([tabindex="-1"])',
      ].join(",");

      return Array.from(root.querySelectorAll<HTMLElement>(selectors)).filter(
        (el) => {
          // escludi elementi invisibili
          const style = window.getComputedStyle(el);
          return style.visibility !== "hidden" && style.display !== "none";
        },
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key !== "Tab") return;

      const focusables = getFocusable();
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const inModal = !!active && modalRef.current?.contains(active);

      // Se il focus è fuori, riportalo dentro
      if (!inModal) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }

      if (e.shiftKey) {
        // Shift+Tab: se sei sul first, vai al last
        if (active === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        // Tab: se sei sul last, vai al first
        if (active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // ✅ Lock scroll + restore
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // ✅ Focus: salva focus precedente, poi focus su Chiudi; restore quando chiude
  useEffect(() => {
    if (!isOpen) return;

    lastFocusedRef.current = document.activeElement as HTMLElement | null;

    queueMicrotask(() => closeBtnRef.current?.focus());

    return () => {
      lastFocusedRef.current?.focus?.();
      lastFocusedRef.current = null;
    };
  }, [isOpen]);

  // ✅ Cleanup toast timer
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // ✅ Return dopo hooks: hook order stabile
  if (!isOpen) return null;

  const canCopy = !!analysis && !isLoading;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-[9999] animate-in fade-in slide-in-from-right-4 duration-200">
          <div
            className={[
              "rounded-2xl border px-4 py-3 text-xs shadow-[0_0_26px_rgba(0,0,0,0.35)]",
              toast.kind === "ok"
                ? "border-emerald-500/45 bg-emerald-950/25 text-emerald-100"
                : "border-rose-500/55 bg-rose-950/30 text-rose-100",
            ].join(" ")}
          >
            <div className="flex items-start gap-2">
              {toast.kind === "ok" ? (
                <Check className="w-4 h-4 text-emerald-300 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-300 mt-0.5" />
              )}
              <div className="flex-1">{toast.msg}</div>
            </div>
          </div>
        </div>
      )}

      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm cursor-pointer"
        onMouseDown={onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <div
        ref={modalRef}
        className="relative w-full sm:max-w-2xl mx-4 bg-slate-950 border border-purple-500/55 rounded-3xl shadow-[0_0_40px_rgba(168,85,247,0.30)] animate-in slide-in-from-bottom-4 duration-300 max-h-[80vh] flex flex-col"
      >
        {/* Header */}
        <div className="border-b border-slate-800 px-6 py-4 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-purple-400" />
            <h2 id={titleId} className="text-lg font-semibold text-purple-200">
              {title}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!canCopy}
              onClick={async () => {
                if (!analysis) return;
                const ok = await copyToClipboard(analysis);
                if (ok) showToast("Copiato negli appunti ✅", "ok");
                else
                  showToast(
                    "Impossibile copiare (permessi/clipboard)",
                    "error",
                  );
              }}
              className={[
                "rounded-lg p-2 transition focus:outline-none focus:ring-2 focus:ring-purple-500/40",
                canCopy
                  ? "hover:bg-slate-800 text-slate-300 hover:text-white"
                  : "opacity-50 text-slate-500",
              ].join(" ")}
              aria-label="Copia analisi"
              title={
                canCopy
                  ? "Copia analisi"
                  : "Copia disponibile quando finisce il loading"
              }
            >
              <Copy className="w-5 h-5" />
            </button>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              className="rounded-lg hover:bg-slate-800 p-2 transition text-slate-300 hover:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/40"
              aria-label="Chiudi"
              title="Chiudi (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div id={descId} className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="animate-spin mb-4">
                <Brain className="w-8 h-8 text-purple-400" />
              </div>
              <p className="text-slate-300 text-sm">
                L'IA sta analizzando i dati...
              </p>
              <p className="text-slate-500 text-xs mt-2">
                Questo richiede alcuni secondi
              </p>
            </div>
          ) : (
            <div className="text-sm text-slate-300 space-y-2">
              {nodes?.map((n, i) => {
                if (n.kind === "spacer") return <div key={i} className="h-1" />;

                if (n.kind === "h3")
                  return (
                    <h3
                      key={i}
                      className="text-purple-300 font-bold text-base mt-4 mb-2 pt-2"
                    >
                      {n.text}
                    </h3>
                  );

                if (n.kind === "h4")
                  return (
                    <h4
                      key={i}
                      className="text-purple-200 font-semibold text-sm mt-3 mb-1"
                    >
                      {n.text}
                    </h4>
                  );

                if (n.kind === "strong")
                  return (
                    <p key={i} className="font-semibold text-slate-100 mt-2">
                      {n.text}
                    </p>
                  );

                if (n.kind === "code")
                  return (
                    <code
                      key={i}
                      className="inline-block bg-slate-900/50 text-purple-300 px-2 py-1 rounded text-xs font-mono"
                    >
                      {n.text}
                    </code>
                  );

                if (n.kind === "ul")
                  return (
                    <ul
                      key={i}
                      className="ml-5 list-disc space-y-1 text-slate-300"
                    >
                      {n.items.map((it, idx) => (
                        <li key={idx}>{it}</li>
                      ))}
                    </ul>
                  );

                return (
                  <p key={i} className="text-slate-300 leading-relaxed">
                    {n.text}
                  </p>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-800 px-6 py-3 flex gap-2 justify-end flex-shrink-0">
          <button
            type="button"
            disabled={!canCopy}
            onClick={async () => {
              if (!analysis) return;
              const ok = await copyToClipboard(analysis);
              if (ok) showToast("Copiato negli appunti ✅", "ok");
              else
                showToast("Impossibile copiare (permessi/clipboard)", "error");
            }}
            className={[
              "px-4 py-2 rounded-lg border transition text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-500/40",
              canCopy
                ? "border-purple-500/60 bg-purple-950/30 text-purple-200 hover:bg-purple-500/10"
                : "border-slate-700 bg-slate-950/40 text-slate-500 opacity-60",
            ].join(" ")}
          >
            Copia
          </button>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-purple-500/60 bg-purple-950/30 text-purple-200 hover:bg-purple-500/10 transition text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-500/40"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}
