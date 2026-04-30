// app/not-found.tsx

import Link from "next/link";

export const dynamic = "force-static";

export default function NotFound() {
  return (
    <main className="min-h-[70vh] w-full bg-black text-white">
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-16">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
          <span className="h-1.5 w-1.5 rounded-full bg-white/40" />
          WEPAX Director AI
        </div>

        <h1 className="text-3xl font-semibold tracking-tight">
          Pagina non trovata
        </h1>
        <p className="text-white/70">
          La route che hai richiesto non esiste oppure è stata spostata. Nessun
          dramma: rientriamo in cockpit.
        </p>

        <div className="mt-2 flex flex-wrap gap-3">
          <Link
            href="/admin/cockpit-live"
            className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-black hover:bg-white/90"
          >
            Vai al Cockpit Live
          </Link>

          <Link
            href="/"
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-white hover:bg-white/10"
          >
            Home
          </Link>
        </div>

        <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-white/70">
          <div className="font-medium text-white/80">Suggerimenti rapidi</div>
          <ul className="mt-2 list-inside list-disc space-y-1">
            <li>Controlla l’URL e riprova.</li>
            <li>
              Se arrivavi da un link interno, potrebbe essere cambiato un path.
            </li>
            <li>
              Se il problema è ricorrente, segnala l’evento al team tecnico.
            </li>
          </ul>
        </div>
      </div>
    </main>
  );
}
