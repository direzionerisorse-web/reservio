import Image from "next/image";

type BrandMarkProps = {
  compact?: boolean;
};

export default function BrandMark({ compact = false }: BrandMarkProps) {
  if (compact) {
    return (
      <div className="flex items-center gap-4">
        <div className="h-16 w-14 overflow-hidden rounded-[1rem] bg-[#f7f1e8] shadow-[0_14px_34px_rgba(64,52,36,0.16)]">
          <Image
            src="/brand/wepax-director-ai-logo.svg"
            alt="WEPAX Director AI"
            width={420}
            height={520}
            className="h-full w-full object-cover object-top"
          />
        </div>
        <div>
          <div className="text-xl font-semibold tracking-[0.26em] text-[#171713]">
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
    <div className="w-full max-w-[220px] overflow-hidden rounded-[2rem] bg-[#f7f1e8] shadow-[0_24px_70px_rgba(84,68,43,0.16)]">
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
