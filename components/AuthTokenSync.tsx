"use client";

import { useEffect, useRef } from "react";
import { type AuthChangeEvent, type Session } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase/browser";

function writeAuthCookie(token: string | null) {
  if (typeof document === "undefined") return;

  const base = "Path=/; SameSite=Lax";
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";

  if (!token) {
    document.cookie = `auth-token=; ${base}; Max-Age=0${secure}`;
    return;
  }

  // session cookie (niente Max-Age) per evitare persistenze “strane”
  document.cookie = `auth-token=${encodeURIComponent(token)}; ${base}${secure}`;
}

export default function AuthTokenSync() {
  const lastTokenRef = useRef<string | null>(null);

  useEffect(() => {
    const sb = supabaseBrowser();

    const writeIfChanged = (token: string | null) => {
      if (lastTokenRef.current === token) return;
      lastTokenRef.current = token;
      writeAuthCookie(token);
    };

    // 1) sync immediato (best-effort)
    sb.auth.getSession().then(({ data }) => {
      writeIfChanged(data?.session?.access_token ?? null);
    });

    // 2) sync su ogni cambio sessione
    const { data } = sb.auth.onAuthStateChange(
      (_event: AuthChangeEvent, session: Session | null) => {
        writeIfChanged(session?.access_token ?? null);
      },
    );

    return () => {
      data?.subscription?.unsubscribe();
    };
  }, []);

  return null;
}
