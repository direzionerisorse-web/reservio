"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function DirectorAutoRefresh() {
  const router = useRouter();

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      router.refresh();
    }, 15000);

    return () => window.clearInterval(interval);
  }, [router]);

  return null;
}
