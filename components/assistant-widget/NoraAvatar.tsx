"use client";

import Image from "next/image";

export default function NoraAvatar({
  className = "",
  priority = false,
}: {
  className?: string;
  priority?: boolean;
}) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <Image
        src="/avatars/nora.png"
        alt="Nora"
        fill
        priority={priority}
        sizes="96px"
        className="scale-[1.26] object-contain object-center"
        draggable={false}
      />
    </div>
  );
}