"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

type NavigateDetail = { to?: string; replace?: boolean };

export function WePaxNavigateBridge() {
  const router = useRouter();

  useEffect(() => {
    const onNavigate = (e: Event) => {
      const ce = e as CustomEvent<NavigateDetail>;
      const to = ce?.detail?.to;
      if (!to || typeof to !== "string") return;

      // evita push “strani” con stringhe vuote
      const target = to.trim();
      if (!target) return;

      if (ce.detail?.replace) router.replace(target);
      else router.push(target);
    };

    // compat: ascolta sia reservio:navigate sia wepax:navigate
    window.addEventListener("reservio:navigate", onNavigate as EventListener);
    window.addEventListener("wepax:navigate", onNavigate as EventListener);

    return () => {
      window.removeEventListener(
        "reservio:navigate",
        onNavigate as EventListener,
      );
      window.removeEventListener("wepax:navigate", onNavigate as EventListener);
    };
  }, [router]);

  return null;
}

// ✅ default export per chi importa senza { }
export default WePaxNavigateBridge;
