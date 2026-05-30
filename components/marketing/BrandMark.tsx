import Image from "next/image";

type BrandMarkProps = {
  compact?: boolean;
};

const brandLogoSrc = "/brand/wepax-director-ai.svg";

export default function BrandMark({ compact = false }: BrandMarkProps) {
  if (compact) {
    return (
      <div className="flex items-center gap-4 sm:gap-5">
        <div className="flex h-[76px] w-[76px] items-center justify-center rounded-[1.45rem] bg-[#fbf7f0] p-3 shadow-[0_16px_40px_rgba(84,68,43,0.12)]">
          <Image
            src={brandLogoSrc}
            alt="WEPAX Director AI"
            width={420}
            height={520}
            className="h-full w-full object-contain"
            priority
          />
        </div>

        <div className="min-w-0">
          <div className="text-[1.02rem] font-semibold tracking-[0.32em] text-[#171713] sm:text-[1.1rem]">
            WEPAX
          </div>
          <div className="mt-1 text-[10px] uppercase tracking-[0.28em] text-[#8d744b]">
            Director AI
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[220px] rounded-[2rem] bg-[#fbf7f0] p-4 shadow-[0_22px_60px_rgba(84,68,43,0.12)]">
      <div className="overflow-hidden rounded-[1.4rem] bg-white/45 p-3">
        <Image
          src={brandLogoSrc}
          alt="WEPAX Director AI"
          width={420}
          height={520}
          className="h-auto w-full object-contain"
          priority
        />
      </div>
    </div>
  );
}