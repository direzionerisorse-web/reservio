// app/error.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";

function safeErrorSummary(err: unknown) {
  if (!err) return { name: "Error", message: "Unknown error" };
  if (err instanceof Error)
    return { name: err.name || "Error", message: err.message || "Error" };
  if (typeof err === "string") return { name: "Error", message: err };
  try {
    return { name: "Error", message: JSON.stringify(err) };
  } catch {
    return { name: "Error", message: String(err) };
  }
}

function makeErrorId() {
  // non crypto, ma sufficiente per correlare screenshot/log senza PII
  const t = Date.now().toString(36);
  const r = Math.random().toString(36).slice(2, 8);
  return `err_${t}_${r}`;
}

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const errorId = useMemo(() => makeErrorId(), []);
  const info = useMemo(() => safeErrorSummary(error), [error]);

  useEffect(() => {
    // Log minimale, senza dati sensibili
    // In futuro: invio a endpoint di logging (best-effort)
    console.error("[app/error]", {
      errorId,
      digest: (error as any)?.digest,
      name: info.name,
      message: info.message,
    });

    // Best-effort server log (non blocca mai)
    fetch("/api/log/client-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        errorId,
        digest: (error as any)?.digest ?? null,
        name: info.name,
        message: info.message,
        url: typeof window !== "undefined" ? window.location.href : null,
        userAgent:
          typeof navigator !== "undefined" ? navigator.userAgent : null,
        at: new Date().toISOString(),
      }),
    }).catch(() => {});
  }, [errorId, info.name, info.message, error]);

  const copyDetails = async () => {
    const payload = {
      errorId,
      digest: (error as any)?.digest ?? null,
      name: info.name,
      message: info.message,
      at: new Date().toISOString(),
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    } catch {
      // ignore
    }
  };

  return (
    <main className="min-h-[70vh] w-full bg-black text-white">
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-16">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
          <span className="h-1.5 w-1.5 rounded-full bg-red-400/80" />
          Errore applicazione
        </div>

        <h1 className="text-3xl font-semibold tracking-tight">
          Qualcosa si è rotto
        </h1>
        <p className="text-white/70">
          L’app ha incontrato un errore imprevisto. Puoi riprovare subito oppure
          tornare a una sezione sicura.
        </p>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">
              <div className="font-medium">{info.name}</div>
              <div className="mt-1 text-white/70">{info.message}</div>
            </div>

            <div className="text-xs text-white/60">
              <div>
                ID: <span className="font-mono text-white/80">{errorId}</span>
              </div>
              {(error as any)?.digest ? (
                <div>
                  Digest:{" "}
                  <span className="font-mono text-white/80">
                    {String((error as any).digest)}
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              onClick={reset}
              className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-black hover:bg-white/90"
            >
              Riprova
            </button>

            <button
              onClick={copyDetails}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-white hover:bg-white/10"
            >
              Copia dettagli
            </button>

            <Link
              href="/admin/cockpit-live"
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-white hover:bg-white/10"
            >
              Vai al Cockpit Live
            </Link>
          </div>
        </div>

        <p className="text-xs text-white/50">
          Se l’errore è ripetibile, manda uno screenshot includendo ID e digest.
        </p>
      </div>
    </main>
  );
}
