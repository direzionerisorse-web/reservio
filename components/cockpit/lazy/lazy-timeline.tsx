"use client";

import dynamic from "next/dynamic";

export const LazyTimeline = dynamic(
  () => import("@/components/cockpit/Timeline").then((m) => m.Timeline),
  {
    ssr: false,
    loading: () => (
      <div className="w-full space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={`tl-skel-${i}`}
            className="h-4 w-full rounded bg-muted/20 animate-pulse"
          />
        ))}
      </div>
    ),
  },
);
