"use client";

import dynamic from "next/dynamic";

// Lazy main KPI grid
export const LazyLiveMainGrid = dynamic(
  () =>
    import("@/components/cockpit/panels/LiveMainGrid").then(
      (m) => m.LiveMainGrid,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-48 w-full rounded-3xl bg-muted/10 animate-pulse" />
    ),
  },
);

// Lazy table filters
export const LazyTableFiltersPanel = dynamic(
  () =>
    import("@/components/cockpit/panels/TableFiltersPanel").then(
      (m) => m.TableFiltersPanel,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-28 w-full rounded-3xl bg-muted/10 animate-pulse" />
    ),
  },
);
