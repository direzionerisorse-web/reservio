import Link from "next/link";

const quickPrompts = [
  "Com’è messa la sala adesso?",
  "Fammi vedere le prenotazioni di oggi",
  "Ci sono tavoli critici?",
  "Preparami un riepilogo servizio",
];

export default function AdminMobileNoraPage() {
  return (
    <main className="mx-auto flex h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-[1.75rem] border border-white/10 bg-slate-950 text-white shadow-2xl shadow-black/40">
      <header className="shrink-0 border-b border-white/10 bg-slate-950/95 px-4 py-4 backdrop-blur">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/mobile"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-lg text-white transition hover:bg-white/10"
            aria-label="Torna al mobile hub"
          >
            ‹
          </Link>

          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border border-emerald-300/30 bg-slate-900">
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-300/20 to-sky-300/10 text-lg font-bold text-emerald-100">
              N
            </div>
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-slate-950 bg-emerald-300" />
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-semibold leading-tight text-white">
              Nora
            </h1>
            <p className="truncate text-xs text-emerald-200">
              collegata al ristorante attivo
            </p>
          </div>

          <div className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-emerald-100">
            Mobile
          </div>
        </div>
      </header>

      <section className="flex-1 overflow-y-auto bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.10),transparent_34%),linear-gradient(180deg,rgba(15,23,42,1),rgba(2,6,23,1))] px-4 py-5">
        <div className="space-y-4 pb-2">
          <div className="max-w-[86%] rounded-3xl rounded-tl-md border border-white/10 bg-white/[0.06] px-4 py-3 text-sm leading-6 text-slate-100">
            Benissimo, sono pronta. Da dove vuoi partire?
            <div className="mt-1 text-[0.68rem] text-slate-400">Adesso</div>
          </div>

          <div className="ml-auto max-w-[82%] rounded-3xl rounded-tr-md bg-emerald-300 px-4 py-3 text-sm font-medium leading-6 text-slate-950">
            Com’è messa la sala stasera?
            <div className="mt-1 text-right text-[0.68rem] text-slate-700">
              inviato
            </div>
          </div>

          <div className="max-w-[92%] rounded-3xl rounded-tl-md border border-white/10 bg-white/[0.06] px-4 py-3 text-sm leading-6 text-slate-100">
            Per ora questa è la prima shell mobile. Il prossimo passo sarà
            collegarmi allo stato reale del servizio, così potrò risponderti su
            prenotazioni, tavoli, sala e criticità senza farti cercare nei menu.
          </div>

          <div className="rounded-3xl border border-emerald-300/20 bg-emerald-300/10 p-4">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-100">
              Prossimo passo
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-100">
              Collegare questa chat alle letture già sicure di WePAX, senza
              inventare scorciatoie e senza saltare conferme.
            </p>
          </div>
        </div>
      </section>

      <section className="shrink-0 border-t border-white/10 bg-slate-950 px-4 pb-[calc(0.875rem+env(safe-area-inset-bottom))] pt-3">
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-slate-200 transition hover:bg-white/10"
            >
              {prompt}
            </button>
          ))}
        </div>

        <div className="flex items-end gap-2 rounded-[1.5rem] border border-white/10 bg-white/[0.05] p-2 shadow-lg shadow-black/20">
          <button
            type="button"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-2xl text-white transition hover:bg-white/10"
            aria-label="Aggiungi"
          >
            +
          </button>

          <label className="sr-only" htmlFor="nora-mobile-message">
            Scrivi a Nora
          </label>
          <textarea
            id="nora-mobile-message"
            rows={1}
            placeholder="Scrivi a Nora cosa ti serve per il servizio..."
            className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-1 py-3 text-sm text-white outline-none placeholder:text-slate-500"
          />

          <button
            type="button"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-300 text-lg font-bold text-slate-950 transition hover:bg-emerald-200"
            aria-label="Invia"
          >
            ›
          </button>
        </div>

        <p className="mt-2 text-center text-[0.68rem] text-slate-500">
          Prima di salvare azioni importanti Nora ti chiederà conferma.
        </p>
      </section>
    </main>
  );
}