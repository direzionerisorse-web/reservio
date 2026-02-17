"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function WePaxNavigateBridge() {
  const router = useRouter();

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<{ to?: string }>;
      const target = custom.detail?.to;
      if (target) {
        router.push(target);
      }
    };

    window.addEventListener(
      "reservio:navigate",
      handler as unknown as EventListener,
    );

    return () => {
      window.removeEventListener(
        "reservio:navigate",
        handler as unknown as EventListener,
      );
    };
  }, [router]);

  return null;
}
