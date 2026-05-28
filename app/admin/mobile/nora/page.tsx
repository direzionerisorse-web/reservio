import Link from "next/link";

const quickPrompts = [
  "Com’è messa la sala adesso?",
  "Fammi vedere le prenotazioni di oggi",
  "Ci sono tavoli critici?",
  "Preparami un riepilogo servizio",
];

function BackIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3l1.8 4.7L18.5 9l-4.7 1.3L12 15l-1.8-4.7L5.5 9l4.7-1.3L12 3z" />
      <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M22 2L11 13" />
      <path d="M22 2l-7 20-4-9-9-4 20-7z" />
    </svg>
  );
}

export default function AdminMobileNoraPage() {
  return (
    <main className="mx-auto flex h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950 text-white shadow-2xl shadow-black/40">
      <header className="shrink-0 border-b border-white/10 bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.14),transparent_32%),linear-gradient(180deg,rgba(2,6,23,0.98),rgba(15,23,42,0.96))] px-4 pb-4 pt-4 backdrop-blur">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/mobile"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white transition hover:bg-white/10"
            aria-label="Torna al mobile hub"
          >
            <BackIcon />
          </Link>

          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-emerald-300/30 bg-slate-900">
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-300/20 to-sky-300/10 text-emerald-100">
              <SparkIcon />
            </div>
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-slate-950 bg-emerald-300" />
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-semibold leading-tight text-white">
              Nora
            </h1>
            <p className="truncate text-xs text-emerald-100/85">
              collegata al ristorante attivo
            </p>
          </div>

          <div className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-emerald-100">
            Mobile
          </div>
        </div>

        <div className="mt-4 rounded-[1.4rem] border border-white/10 bg-white/[0.04] px-4 py-3">
          <div className="flex items-center gap-2 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-slate-300">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-300" />
            Prima shell operativa
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-200">
            Nora Mobile sta prendendo forma. Il prossimo blocco la collegherà alle letture reali del servizio.
          </p>
        </div>
      </header>

      <section className="flex-1 overflow-y-auto bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.10),transparent_34%),linear-gradient(180deg,rgba(15,23,42,1),rgba(2,6,23,1))] px-4 py-5">
        <div className="space-y-4 pb-3">
          <div className="max-w-[86%] rounded-[1.7rem] rounded-tl-md border border-white/10 bg-white/[0.06] px-4 py-3.5 text-sm leading-6 text-slate-100 shadow-lg shadow-black/15">
            Benissimo, sono pronta. Da dove vuoi partire?
            <div className="mt-2 text-[0.68rem] text-slate-400">Adesso</div>
          </div>

          <div className="ml-auto max-w-[82%] rounded-[1.7rem] rounded-tr-md bg-gradient-to-br from-emerald-300 to-emerald-200 px-4 py-3.5 text-sm font-medium leading-6 text-slate-950 shadow-xl shadow-emerald-950/20">
            Com’è messa la sala stasera?
            <div className="mt-2 text-right text-[0.68rem] text-slate-700">
              inviato
            </div>
          </div>

          <div className="max-w-[92%] rounded-[1.7rem] rounded-tl-md border border-white/10 bg-white/[0.06] px-4 py-3.5 text-sm leading-6 text-slate-100 shadow-lg shadow-black/15">
            Per ora questa è la prima shell mobile. Il prossimo passo sarà
            collegarmi allo stato reale del servizio, così potrò risponderti su
            prenotazioni, tavoli, sala e criticità senza farti cercare nei menu.
          </div>

          <div className="rounded-[1.7rem] border border-emerald-300/20 bg-gradient-to-br from-emerald-300/10 via-cyan-300/6 to-white/[0.03] p-4 shadow-xl shadow-black/15">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-100">
              <SparkIcon />
              Prossimo passo
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-100">
              Collegare questa chat alle letture già sicure di WePAX, senza
              inventare scorciatoie e senza saltare conferme.
            </p>
          </div>
        </div>
      </section>

      <section className="shrink-0 border-t border-white/10 bg-[linear-gradient(180deg,rgba(2,6,23,0.96),rgba(2,6,23,1))] px-4 pb-[calc(0.875rem+env(safe-area-inset-bottom))] pt-3">
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="shrink-0 rounded-full border border-white/10 bg-white/[0.05] px-3 py-2 text-xs text-slate-200 transition hover:bg-white/10"
            >
              {prompt}
            </button>
          ))}
        </div>

        <div className="flex items-end gap-2 rounded-[1.6rem] border border-white/10 bg-white/[0.05] p-2 shadow-xl shadow-black/20 backdrop-blur">
          <button
            type="button"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white transition hover:bg-white/10"
            aria-label="Aggiungi"
          >
            <PlusIcon />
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
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-300 to-emerald-200 text-slate-950 transition hover:from-emerald-200 hover:to-emerald-100"
            aria-label="Invia"
          >
            <SendIcon />
          </button>
        </div>

        <p className="mt-2 text-center text-[0.68rem] text-slate-500">
          Prima di salvare azioni importanti Nora ti chiederà conferma.
        </p>
      </section>
    </main>
  );
}