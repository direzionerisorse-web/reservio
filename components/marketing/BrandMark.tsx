import Image from "next/image";

type BrandMarkProps = {
  compact?: boolean;
};

export default function BrandMark({ compact = false }: BrandMarkProps) {
  if (compact) {
    return (
      <div className="flex items-center gap-5">
        <div className="h-[92px] w-[74px] overflow-hidden rounded-[1.35rem] bg-[#f7f1e8] shadow-[0_18px_44px_rgba(64,52,36,0.18)]">
          <Image
            src="/brand/wepax-director-ai-logo.svg"
            alt="WEPAX Director AI"
            width={420}
            height={520}
            className="h-full w-full object-cover object-top"
            priority
          />
        </div>
        <div>
          <div className="text-[1.45rem] font-semibold tracking-[0.28em] text-[#171713]">
            WEPAX
          </div>
          <div className="mt-1 text-[11px] uppercase tracking-[0.28em] text-[#8d744b]">
            Director AI
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[250px] overflow-hidden rounded-[2.2rem] bg-[#f7f1e8] shadow-[0_26px_80px_rgba(84,68,43,0.17)]">
      <Image
        src="/brand/wepax-director-ai-logo.svg"
        alt="WEPAX Director AI"
        width={420}
        height={520}
        className="h-auto w-full"
      />
    </div>
  );
}
