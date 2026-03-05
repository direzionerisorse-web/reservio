"use client";

import { useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { useRestaurantStore } from "@/lib/store";

type AnyJson = any;

function nowIso() {
  return new Date().toISOString();
}

export default function DirectorLabPage() {
  const storeRestaurantId = useRestaurantStore((s) => (s as any)?.restaurantId) || "";
  const [restaurantId, setRestaurantId] = useState<string>(storeRestaurantId || "");
  const [busy, setBusy] = useState(false);
  const [lastRunAt, setLastRunAt] = useState<string>("");
  const [result, setResult] = useState<AnyJson>(null);
  const [error, setError] = useState<string>("");

  const canRun = useMemo(() => !!restaurantId.trim() && !busy, [restaurantId, busy]);

  async function runNotifier(force: boolean) {
    setBusy(true);
    setError("");
    setResult(null);
    setLastRunAt(nowIso());

    try {
      const supabase = supabaseBrowser();
      const { data, error: sessErr } = await supabase.auth.getSession();

      if (sessErr) {
        setError(`Session error: ${sessErr.message}`);
        return;
      }

      const token = data?.session?.access_token || "";
      if (!token) {
        setError(
          "Nessun access_token trovato. Risultato: il client non ha una sessione attiva (o non è inizializzata). Rifai login e riprova.",
        );
        return;
      }

      const qs =
        `restaurantId=${encodeURIComponent(restaurantId.trim())}` +
        `&limit=10&debug=1` +
        (force ? "&force=1" : "");

      const res = await fetch(`/api/director/notifier-run?${qs}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      const text = await res.text();
      let payload: AnyJson;
      try {
        payload = text ? JSON.parse(text) : null;
      } catch {
        payload = { raw: text };
      }

      setResult({
        httpStatus: res.status,
        ok: res.ok,
        restaurantId: restaurantId.trim(),
        force,
        payload,
      });
    } catch (e: any) {
      setError(e?.message || "unknown error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl p-6">
      <div className="mb-4">
        <h1 className="text-xl font-semibold">Director Lab</h1>
        <p className="text-sm text-neutral-400">
          Pannello test interno (Enterprise). Nessuna console, output leggibile, zero “developerese”.
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <div className="text-xs text-neutral-400">Restaurant ID</div>
            <input
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none focus:border-white/20"
              value={restaurantId}
              onChange={(e) => setRestaurantId(e.target.value)}
              placeholder="incolla restaurant_id..."
            />
            {!storeRestaurantId ? (
              <div className="mt-1 text-xs text-amber-300">
                Nota: store restaurantId non trovato. Puoi incollarlo qui manualmente (ok per Lab).
              </div>
            ) : null}
          </div>

          <div className="flex gap-2">
            <button
              className="rounded-xl border border-white/10 bg-white/10 px-4 py-2 text-sm hover:bg-white/15 disabled:opacity-50"
              disabled={!canRun}
              onClick={() => runNotifier(false)}
            >
              {busy ? "Eseguo..." : "Esegui Notifier"}
            </button>
            <button
              className="rounded-xl border border-white/10 bg-amber-500/20 px-4 py-2 text-sm hover:bg-amber-500/25 disabled:opacity-50"
              disabled={!canRun}
              onClick={() => runNotifier(true)}
            >
              {busy ? "Eseguo..." : "Esegui (FORZA)"}
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <div className="text-xs text-neutral-400">Ultima esecuzione</div>
            <div className="mt-1 text-sm">{lastRunAt || "—"}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <div className="text-xs text-neutral-400">Stato</div>
            <div className="mt-1 text-sm">
              {error ? (
                <span className="text-red-300">{error}</span>
              ) : result ? (
                <span className={result.ok ? "text-emerald-300" : "text-amber-300"}>
                  HTTP {result.httpStatus} {result.ok ? "OK" : "KO"}
                </span>
              ) : (
                "—"
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-black/30 p-3">
          <div className="flex items-center justify-between">
            <div className="text-xs text-neutral-400">Output</div>
            <button
              className="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs hover:bg-white/10 disabled:opacity-50"
              disabled={!result}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
                } catch {
                  // ignore
                }
              }}
            >
              Copia JSON
            </button>
          </div>

          <pre className="mt-2 max-h-[420px] overflow-auto text-xs text-neutral-200">
            {result ? JSON.stringify(result, null, 2) : "Nessun output."}
          </pre>
        </div>
      </div>
    </div>
  );
}