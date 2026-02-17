// app/global-error.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";

function makeErrorId() {
  const t = Date.now().toString(36);
  const r = Math.random().toString(36).slice(2, 8);
  return `gerr_${t}_${r}`;
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const errorId = useMemo(() => makeErrorId(), []);

  useEffect(() => {
    console.error("[app/global-error]", {
      errorId,
      digest: (error as any)?.digest,
      message: error?.message,
    });

    // Best-effort server log (non blocca mai)
    fetch("/api/log/client-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        errorId,
        digest: (error as any)?.digest ?? null,
        name: error?.name ?? "Error",
        message: error?.message ?? "Unknown error",
        url: typeof window !== "undefined" ? window.location.href : null,
        userAgent:
          typeof navigator !== "undefined" ? navigator.userAgent : null,
        at: new Date().toISOString(),
      }),
    }).catch(() => {});
  }, [errorId, error]);

  return (
    <html lang="it">
      <body className="bg-black text-white">
        <main className="min-h-screen w-full">
          <div className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-16">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
              <span className="h-1.5 w-1.5 rounded-full bg-red-400/80" />
              Errore critico
            </div>

            <h1 className="text-3xl font-semibold tracking-tight">
              Recupero in corso
            </h1>
            <p className="text-white/70">
              È avvenuto un errore a livello globale. Puoi riprovare oppure
              tornare al punto di ingresso.
            </p>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="text-sm">
                <div className="font-medium">Dettagli</div>
                <div className="mt-2 text-xs text-white/70">
                  ID: <span className="font-mono text-white/85">{errorId}</span>
                  {(error as any)?.digest ? (
                    <>
                      {" "}
                      • Digest:{" "}
                      <span className="font-mono text-white/85">
                        {String((error as any).digest)}
                      </span>
                    </>
                  ) : null}
                </div>
                <div className="mt-2 text-white/70">
                  {error?.message || "Unknown error"}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  onClick={reset}
                  className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-black hover:bg-white/90"
                >
                  Riprova
                </button>

                <Link
                  href="/"
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-white hover:bg-white/10"
                >
                  Home
                </Link>

                <Link
                  href="/admin/cockpit-live"
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-white hover:bg-white/10"
                >
                  Cockpit Live
                </Link>
              </div>
            </div>

            <p className="text-xs text-white/50">
              Questo è un fallback globale. Se lo vedi spesso, serve
              investigazione mirata.
            </p>
          </div>
        </main>
      </body>
    </html>
  );
}
