"use client";

import { useEffect, useState, use } from "react";
import { CheckCircle2, Loader2, MailX } from "lucide-react";

type PageParams = Promise<{ token: string }>;

export default function UnsubscribePage({ params }: { params: PageParams }) {
  const { token } = use(params);
  const [status, setStatus] = useState<"idle" | "loading" | "ok" | "err">(
    "idle",
  );

  useEffect(() => {
    const run = async () => {
      setStatus("loading");
      try {
        const r = await fetch("/api/public/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        if (!r.ok) throw new Error("fail");
        setStatus("ok");
      } catch {
        setStatus("err");
      }
    };
    run();
  }, [token]);

  return (
    <div className="min-h-screen bg-[#050712] text-slate-100 flex items-center justify-center px-4">
      <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-8 shadow-[0_0_70px_rgba(0,0,0,0.55)]">
        <div className="text-[11px] uppercase tracking-[0.22em] text-slate-400">
          Gestione comunicazioni
        </div>
        <h1 className="mt-2 text-2xl font-extrabold">Disiscrizione</h1>

        {status === "loading" && (
          <div className="mt-6 flex items-center gap-2 text-slate-300">
            <Loader2 className="w-5 h-5 animate-spin" />
            Sto aggiornando la tua preferenza...
          </div>
        )}

        {status === "ok" && (
          <div className="mt-6 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-200" />
              <div className="font-semibold text-emerald-100">Fatto.</div>
            </div>
            <div className="mt-1 text-sm text-emerald-100/80">
              Non riceverai più comunicazioni promozionali.
            </div>
          </div>
        )}

        {status === "err" && (
          <div className="mt-6 rounded-2xl border border-rose-400/30 bg-rose-500/10 p-4">
            <div className="flex items-center gap-2">
              <MailX className="w-5 h-5 text-rose-200" />
              <div className="font-semibold text-rose-100">
                Link non valido.
              </div>
            </div>
            <div className="mt-1 text-sm text-rose-100/80">
              Se pensi sia un errore, contatta il locale.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
