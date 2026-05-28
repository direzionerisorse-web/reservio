import Link from "next/link";

type QuickAction = {
  title: string;
  description: string;
  href: string;
  action: string;
  accent: string;
};

const quickActions: QuickAction[] = [
  {
    title: "Prenotazioni",
    description: "Scorciatoia verso la pagina esistente, in attesa della vista mobile dedicata.",
    href: "/admin/prenotazioni",
    action: "Apri",
    accent: "from-sky-400/20 to-cyan-300/10 border-sky-300/20",
  },
  {
    title: "Tavoli",
    description: "Vai alla planimetria attuale. La versione mobile vera arriverà in un blocco dedicato.",
    href: "/admin/tables/advanced-page",
    action: "Apri",
    accent: "from-emerald-400/20 to-lime-300/10 border-emerald-300/20",
  },
  {
    title: "Sala live",
    description: "Apri il cockpit attuale per controllare la situazione del servizio.",
    href: "/admin/cockpit-live",
    action: "Apri",
    accent: "from-violet-400/20 to-fuchsia-300/10 border-violet-300/20",
  },
  {
    title: "Richiami",
    description: "Controlla telefonate, note e prossime azioni da gestire.",
    href: "/admin/phone-calls",
    action: "Apri",
    accent: "from-amber-400/20 to-orange-300/10 border-amber-300/20",
  },
  {
    title: "Eventi",
    description: "Apri richieste, feste, preventivi e lavori ancora da seguire.",
    href: "/admin/events",
    action: "Apri",
    accent: "from-rose-400/20 to-pink-300/10 border-rose-300/20",
  },
  {
    title: "HACCP",
    description: "Vai ai controlli e alle attività importanti per il servizio.",
    href: "/admin/haccp",
    action: "Apri",
    accent: "from-teal-400/20 to-emerald-300/10 border-teal-300/20",
  },
];

export default function AdminMobilePage() {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-4 pb-8">
      <section className="overflow-hidden rounded-[2rem] border border-emerald-300/20 bg-gradient-to-br from-slate-900 via-slate-950 to-black shadow-2xl shadow-black/40">
        <div className="relative px-5 py-6">
          <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-emerald-400/10 blur-3xl" />
          <div className="absolute bottom-0 left-0 h-44 w-44 rounded-full bg-sky-400/10 blur-3xl" />

          <div className="relative space-y-5">
            <div className="inline-flex rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-100">
              WePAX mobile
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl font-semibold tracking-tight text-white">
                Nora pronta per il servizio
              </h1>

              <p className="text-base leading-7 text-slate-300">
                Dal telefono non devi cercare in mezzo al gestionale. Apri Nora,
                chiedi cosa ti serve e arrivi subito al punto giusto.
              </p>
            </div>

            <Link
              href="/admin/mobile/nora"
              className="flex w-full items-center justify-center rounded-2xl bg-emerald-300 px-5 py-4 text-base font-bold text-slate-950 shadow-lg shadow-emerald-300/10 transition hover:bg-emerald-200"
            >
              Apri Nora
            </Link>

            <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-white">Nora</div>
                  <div className="text-xs text-emerald-200">
                    collegata al ristorante attivo
                  </div>
                </div>
                <div className="h-3 w-3 rounded-full bg-emerald-300 shadow-lg shadow-emerald-300/40" />
              </div>

              <div className="space-y-3">
                <div className="max-w-[88%] rounded-2xl rounded-tl-sm bg-white/10 px-4 py-3 text-sm leading-6 text-slate-100">
                  Dimmi cosa ti serve per il servizio.
                </div>
                <div className="ml-auto max-w-[86%] rounded-2xl rounded-tr-sm bg-emerald-300 px-4 py-3 text-sm font-medium leading-6 text-slate-950">
                  Com’è messa la sala stasera?
                </div>
              </div>

              <Link
                href="/admin/mobile/nora"
                className="mt-4 flex rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-300 transition hover:bg-white/10"
              >
                Scrivi a Nora...
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[1.5rem] border border-amber-300/20 bg-amber-300/10 px-4 py-3 text-sm leading-6 text-amber-50">
        Le schede sotto aprono ancora le pagine esistenti. Le viste mobile vere
        verranno create una alla volta, senza rompere il lavoro già stabile.
      </section>

      <section className="grid gap-3">
        {quickActions.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`group rounded-[1.4rem] border bg-gradient-to-br ${item.accent} p-4 transition hover:bg-white/[0.06]`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <h2 className="text-lg font-semibold text-white">
                  {item.title}
                </h2>
                <p className="text-sm leading-6 text-slate-300">
                  {item.description}
                </p>
              </div>

              <div className="shrink-0 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-xs font-semibold text-white">
                {item.action}
              </div>
            </div>
          </Link>
        ))}
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/admin/service/start"
          className="rounded-[1.4rem] border border-white/10 bg-white/[0.04] p-4 transition hover:bg-white/[0.07]"
        >
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-200">
            Servizio
          </div>
          <h2 className="mt-3 text-lg font-semibold text-white">
            Apri servizio
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            Vai alla preparazione operativa prima di iniziare.
          </p>
        </Link>

        <Link
          href="/admin/service/end"
          className="rounded-[1.4rem] border border-white/10 bg-white/[0.04] p-4 transition hover:bg-white/[0.07]"
        >
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-200">
            Chiusura
          </div>
          <h2 className="mt-3 text-lg font-semibold text-white">
            Chiudi servizio
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            Controlla note, chiusure e attività da lasciare in ordine.
          </p>
        </Link>
      </section>
    </div>
  );
}
