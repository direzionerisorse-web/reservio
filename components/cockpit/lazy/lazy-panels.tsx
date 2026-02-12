import dynamic from 'next/dynamic'

export const LazyLiveMainGrid = dynamic(
  () => import('@/components/cockpit/panels/LiveMainGrid').then((m) => m.LiveMainGrid),
  {
    ssr: false,
    loading: () => (
      <div className="h-48 w-full rounded-3xl bg-muted/10 animate-pulse" />
    ),
  }
)
