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
    description: "Vedi subito arrivi, coperti e richieste della giornata.",
    href: "/admin/prenotazioni",
    action: "Apri prenotazioni",
    accent: "from-sky-400/20 to-cyan-300/10 border-sky-300/20",
  },
  {
    title: "Tavoli",
    description: "Controlla la sala e vai rapidamente alla planimetria.",
    href: "/admin/tables/advanced-page",
    action: "Apri tavoli",
    accent: "from-emerald-400/20 to-lime-300/10 border-emerald-300/20",
  },
  {
    title: "Sala live",
    description: "Guarda il servizio in movimento, tavoli e situazione reale.",
    href: "/admin/cockpit-live",
    action: "Apri sala live",
    accent: "from-violet-400/20 to-fuchsia-300/10 border-violet-300/20",
  },
  {
    title: "Richiami",
    description: "Tieni sotto controllo telefonate, note e prossime azioni.",
    href: "/admin/phone-calls",
    action: "Apri richiami",
    accent: "from-amber-400/20 to-orange-300/10 border-amber-300/20",
  },
  {
    title: "Eventi",
    description: "Controlla richieste, feste, preventivi e lavori aperti.",
    href: "/admin/events",
    action: "Apri eventi",
    accent: "from-rose-400/20 to-pink-300/10 border-rose-300/20",
  },
  {
    title: "HACCP",
    description: "Vai ai controlli e alle attività importanti per il servizio.",
    href: "/admin/haccp",
    action: "Apri HACCP",
    accent: "from-teal-400/20 to-emerald-300/10 border-teal-300/20",
  },
];

export default function AdminMobilePage() {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col gap-6 pb-10">
      <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-slate-900 via-slate-950 to-black shadow-2xl shadow-black/40">
        <div className="relative px-5 py-6 sm:px-7 sm:py-8">
          <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-emerald-400/10 blur-3xl" />
          <div className="absolute bottom-0 left-0 h-40 w-40 rounded-full bg-sky-400/10 blur-3xl" />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-4">
              <div className="inline-flex rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-100">
                WePAX mobile
              </div>

              <div className="space-y-3">
                <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  Nora pronta per il servizio
                </h1>

                <p className="max-w-xl text-base leading-7 text-slate-300">
                  Dal telefono devi arrivare subito alle cose che contano:
                  prenotazioni, tavoli, sala, richiami e servizio. Nora diventa
                  il punto naturale da cui partire.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/admin/cockpit-live"
                  className="inline-flex items-center justify-center rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-white/10 transition hover:bg-slate-100"
                >
                  Apri sala live
                </Link>

                <Link
                  href="/admin/prenotazioni"
                  className="inline-flex items-center justify-center rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Vai alle prenotazioni
                </Link>
              </div>
            </div>

            <div className="relative rounded-[1.6rem] border border-white/10 bg-white/[0.04] p-4 shadow-xl shadow-black/30 lg:w-[22rem]">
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
                <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white/10 px-4 py-3 text-sm leading-6 text-slate-100">
                  Dimmi cosa ti serve per il servizio.
                </div>
                <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-emerald-300 px-4 py-3 text-sm font-medium leading-6 text-slate-950">
                  Com’è messa la sala stasera?
                </div>
                <div className="max-w-[90%] rounded-2xl rounded-tl-sm bg-white/10 px-4 py-3 text-sm leading-6 text-slate-100">
                  Ti porto subito su sala live o sulle prenotazioni di oggi.
                </div>
              </div>

              <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-400">
                Scrivi a Nora...
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {quickActions.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`group rounded-[1.6rem] border bg-gradient-to-br ${item.accent} p-5 transition hover:-translate-y-0.5 hover:bg-white/[0.06] hover:shadow-xl hover:shadow-black/20`}
          >
            <div className="flex min-h-40 flex-col justify-between gap-5">
              <div className="space-y-2">
                <h2 className="text-xl font-semibold text-white">
                  {item.title}
                </h2>
                <p className="text-sm leading-6 text-slate-300">
                  {item.description}
                </p>
              </div>

              <div className="inline-flex items-center text-sm font-semibold text-white/90">
                {item.action}
                <span className="ml-2 transition group-hover:translate-x-1">
                  →
                </span>
              </div>
            </div>
          </Link>
        ))}
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/admin/service/start"
          className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] p-5 transition hover:bg-white/[0.07]"
        >
          <div className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-200">
            Servizio
          </div>
          <h2 className="mt-3 text-xl font-semibold text-white">
            Apri servizio
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            Vai alla preparazione operativa prima di iniziare.
          </p>
        </Link>

        <Link
          href="/admin/service/end"
          className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] p-5 transition hover:bg-white/[0.07]"
        >
          <div className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-200">
            Chiusura
          </div>
          <h2 className="mt-3 text-xl font-semibold text-white">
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
