"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type AnimatedNumberProps = {
  value: number | null | undefined;
  fallback?: string;
  durationMs?: number;
  formatAction?: (n: number) => string;

  className?: string;
  title?: string;
};

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    // matchMedia esiste solo in browser
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;

    const onChange = () => setReduced(!!mq.matches);
    onChange();

    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    }

    // Safari legacy
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return reduced;
}

export function AnimatedNumber({
  value,
  fallback = "–",
  durationMs = 520,
  formatAction,
  className,
  title,
}: AnimatedNumberProps) {
  const reducedMotion = usePrefersReducedMotion();

  const safeValue = useMemo(() => {
    if (value === null || value === undefined) return null;
    const n = Number(value);
    if (!Number.isFinite(n)) return null;
    return n;
  }, [value]);

  const fmt = useMemo(
    () => formatAction ?? ((n: number) => String(n)),
    [formatAction],
  );

  const [rendered, setRendered] = useState<number | null>(safeValue);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const fromRef = useRef<number | null>(null);
  const toRef = useRef<number | null>(null);

  useEffect(() => {
    // cleanup RAF
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    // se null -> fallback immediato
    if (safeValue === null) {
      setRendered(null);
      return;
    }

    // reduced motion: niente animazione
    if (reducedMotion) {
      setRendered(safeValue);
      return;
    }

    const from = rendered ?? safeValue;
    const to = safeValue;

    // se uguale, non animare
    if (from === to) {
      setRendered(to);
      return;
    }

    // reset animazione
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    startRef.current = null;
    fromRef.current = from;
    toRef.current = to;

    const tick = (ts: number) => {
      if (startRef.current === null) startRef.current = ts;
      const elapsed = ts - (startRef.current ?? ts);
      const t = clamp(elapsed / durationMs, 0, 1);

      // easing soft (premium feel)
      const eased = 1 - Math.pow(1 - t, 3);

      const a = fromRef.current ?? 0;
      const b = toRef.current ?? 0;
      const next = a + (b - a) * eased;

      // se stiamo animando interi: arrotonda, altrimenti lascia float
      const isInt = Number.isInteger(a) && Number.isInteger(b);
      setRendered(isInt ? Math.round(next) : next);

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setRendered(b);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeValue, reducedMotion, durationMs]);

  if (safeValue === null) {
    return (
      <span className={className} title={title} aria-label={fallback}>
        {fallback}
      </span>
    );
  }

  const out = rendered === null ? safeValue : rendered;
  return (
    <span className={className} title={title} aria-label={fmt(safeValue)}>
      {fmt(out)}
    </span>
  );
}

type KPISkeletonProps = {
  rows?: number;
  className?: string;
};

export function KPISkeleton({ rows = 4, className }: KPISkeletonProps) {
  const items = useMemo(
    () => Array.from({ length: Math.max(1, rows) }),
    [rows],
  );

  return (
    <div className={className}>
      <div className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.04)_inset]">
        <div className="mb-3 flex items-center justify-between">
          <div className="h-4 w-28 rounded-full bg-white/10" />
          <div className="h-4 w-16 rounded-full bg-white/10" />
        </div>

        <div className="space-y-3">
          {items.map((_, i) => (
            <div
              // eslint-disable-next-line react/no-array-index-key
              key={i}
              className="flex items-center justify-between"
            >
              <div className="h-3 w-36 rounded-full bg-white/10" />
              <div className="h-6 w-14 rounded-xl bg-white/10" />
            </div>
          ))}
        </div>

        {/* shimmer overlay */}
        <div className="pointer-events-none relative mt-3 h-[1px] overflow-hidden">
          <div className="absolute inset-0 opacity-60">
            <div className="h-full w-1/3 animate-[shimmer_1.2s_linear_infinite] rounded-full bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          </div>
        </div>

        {/* keyframes locali via tailwind arbitrary: richiede che shimmer sia definito? fallback safe: se non c’è, non spacca */}
        <style jsx>{`
          @keyframes shimmer {
            0% {
              transform: translateX(-40%);
            }
            100% {
              transform: translateX(240%);
            }
          }
        `}</style>
      </div>
    </div>
  );
}
