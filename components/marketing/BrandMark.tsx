type BrandMarkProps = {
  compact?: boolean;
};

export default function BrandMark({ compact = false }: BrandMarkProps) {
  if (compact) {
    return (
      <div className="flex items-center gap-3">
        <div className="relative grid h-12 w-12 place-items-center overflow-hidden rounded-[1.25rem] bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.9),transparent_55%),linear-gradient(180deg,#2d2a24,#171713)] text-[11px] font-semibold tracking-[0.26em] text-[#f9f1e5] shadow-[0_18px_40px_rgba(64,52,36,0.2)]">
          <span className="relative z-10">WX</span>
          <div className="absolute inset-x-2 top-2 h-px bg-white/20" />
        </div>
        <div>
          <div className="text-lg font-semibold tracking-[0.28em] text-[#171713]">
            WEPAX
          </div>
          <div className="text-[10px] uppercase tracking-[0.26em] text-[#8d744b]">
            Director AI
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[2.5rem] bg-white/70 p-6 shadow-[0_28px_70px_rgba(84,68,43,0.14)]">
      <div className="relative grid h-28 w-28 place-items-center overflow-hidden rounded-[2rem] bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.85),transparent_55%),linear-gradient(180deg,#2d2a24,#171713)] text-[28px] font-semibold tracking-[0.34em] text-[#f9f1e5] shadow-[0_18px_46px_rgba(64,52,36,0.2)]">
        <span className="relative z-10 ml-2">WX</span>
        <div className="absolute left-4 right-4 top-4 h-px bg-white/25" />
        <div className="absolute bottom-4 left-4 right-4 h-px bg-white/10" />
      </div>
      <div className="mt-5 text-[11px] uppercase tracking-[0.28em] text-[#9a7a43]">
        WEPAX
      </div>
      <div className="mt-2 max-w-[220px] text-sm leading-7 text-[#5d554a]">
        Un marchio pensato per portare ordine, regia e controllo nel lavoro del
        ristorante.
      </div>
    </div>
  );
}
