type BrandMarkProps = {
  compact?: boolean;
};

export default function BrandMark({ compact = false }: BrandMarkProps) {
  if (compact) {
    return (
      <div className="flex items-center gap-3">
        <div className="relative grid h-12 w-12 place-items-center overflow-hidden rounded-[1.15rem] border border-white/12 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.18),transparent_55%),linear-gradient(180deg,rgba(255,255,255,0.1),rgba(255,255,255,0.04))] text-[11px] font-semibold tracking-[0.26em] text-white shadow-[0_10px_30px_rgba(0,0,0,0.25)]">
          <span className="relative z-10">WX</span>
          <div className="absolute inset-x-2 top-2 h-px bg-white/20" />
        </div>
        <div>
          <div className="text-lg font-semibold tracking-[0.24em] text-white">
            WEPAX
          </div>
          <div className="text-[10px] uppercase tracking-[0.26em] text-white/44">
            Director AI
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[2rem] border border-white/12 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(255,255,255,0.03))] p-5 shadow-[0_20px_60px_rgba(0,0,0,0.28)]">
      <div className="relative grid h-28 w-28 place-items-center overflow-hidden rounded-[1.8rem] border border-white/12 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.18),transparent_55%),linear-gradient(180deg,rgba(255,255,255,0.1),rgba(255,255,255,0.04))] text-[28px] font-semibold tracking-[0.34em] text-white">
        <span className="relative z-10 ml-2">WX</span>
        <div className="absolute left-4 right-4 top-4 h-px bg-white/20" />
        <div className="absolute bottom-4 left-4 right-4 h-px bg-white/10" />
      </div>
      <div className="mt-5 text-[11px] uppercase tracking-[0.28em] text-white/42">
        WEPAX
      </div>
      <div className="mt-2 max-w-[220px] text-sm leading-7 text-white/68">
        Un marchio pensato per portare ordine, regia e controllo nel lavoro del
        ristorante.
      </div>
    </div>
  );
}
