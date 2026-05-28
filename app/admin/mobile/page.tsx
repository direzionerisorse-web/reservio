import Link from "next/link";

type MobileCard = {
  title: string;
  description: string;
  href: string;
  tone: string;
  icon: JSX.Element;
  badge?: string;
};

function NoraSparkIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3l1.8 4.7L18.5 9l-4.7 1.3L12 15l-1.8-4.7L5.5 9l4.7-1.3L12 3z" />
      <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
      <path d="M5 14l.7 1.6L7.3 16l-1.6.7L5 18.3l-.7-1.6L2.7 16l1.6-.4L5 14z" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </svg>
  );
}

function TableIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 10h16" />
      <path d="M6 10V7a2 2 0 012-2h8a2 2 0 012 2v3" />
      <path d="M7 10v8M17 10v8M10 18h4" />
    </svg>
  );
}

function PulseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 12h4l2.2-4 3.2 8 2.4-5H21" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1A19.3 19.3 0 015.2 13 19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7l.4 2.8a2 2 0 01-.6 1.8l-1.6 1.6a16 16 0 006.2 6.2l1.6-1.6a2 2 0 011.8-.6l2.8.4A2 2 0 0122 16.9z" />
    </svg>
  );
}

function PartyIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M6 4v6a3 3 0 003 3h6" />
      <path d="M18 4l-4 4" />
      <path d="M10 14l-6 6" />
      <path d="M14 10l6 6" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3l7 3v5c0 5-3.4 8.8-7 10-3.6-1.2-7-5-7-10V6l7-3z" />
      <path d="M9.5 12.5l1.7 1.7 3.8-4.2" />
    </svg>
  );
}

const mobileCards: MobileCard[] = [
  {
    title: "Prenotazioni",
    description: "Scorciatoia veloce alla pagina esistente, in attesa della vista mobile dedicata.",
    href: "/admin/prenotazioni",
    tone: "from-sky-500/18 via-cyan-400/10 to-slate-900",
    icon: <CalendarIcon />,
    badge: "Oggi",
  },
  {
    title: "Tavoli",
    description: "Vai alla planimetria attuale. La versione mobile vera arriverà in un blocco dedicato.",
    href: "/admin/tables/advanced-page",
    tone: "from-emerald-500/18 via-teal-400/10 to-slate-900",
    icon: <TableIcon />,
  },
  {
    title: "Sala live",
    description: "Apri il cockpit attuale per controllare la situazione del servizio.",
    href: "/admin/cockpit-live",
    tone: "from-violet-500/18 via-fuchsia-400/10 to-slate-900",
    icon: <PulseIcon />,
    badge: "Live",
  },
  {
    title: "Richiami",
    description: "Controlla telefonate, note e prossime azioni da gestire.",
    href: "/admin/customers",
    tone: "from-amber-500/18 via-orange-400/10 to-slate-900",
    icon: <PhoneIcon />,
  },
  {
    title: "Eventi",
    description: "Apri richieste, feste, preventivi e lavori ancora da seguire.",
    href: "/admin/events/inquiries",
    tone: "from-rose-500/18 via-pink-400/10 to-slate-900",
    icon: <PartyIcon />,
  },
  {
    title: "HACCP",
    description: "Vai ai controlli e alle attività importanti per il servizio.",
    href: "/admin/haccp",
    tone: "from-cyan-500/18 via-emerald-400/10 to-slate-900",
    icon: <ShieldIcon />,
  },
];

export default function AdminMobilePage() {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col gap-4 text-white">
      <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.16),transparent_28%),radial-gradient(circle_at_80%_10%,rgba(16,185,129,0.18),transparent_22%),linear-gradient(180deg,rgba(2,6,23,1),rgba(15,23,42,1))] shadow-2xl shadow-black/30">
        <div className="px-4 pb-5 pt-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-slate-200">
              WePAX Mobile
            </div>
            <div className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-emerald-100">
              attivo
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-emerald-300/25 bg-gradient-to-br from-emerald-300/20 to-sky-300/10 text-emerald-100 shadow-lg shadow-emerald-950/20">
              <NoraSparkIcon />
            </div>

            <div className="min-w-0 flex-1">
              <h1 className="text-[1.65rem] font-semibold leading-tight tracking-tight text-white">
                Nora Mobile
              </h1>
              <p className="mt-1 text-sm leading-6 text-slate-300">
                Il tuo accesso rapido al ristorante: Nora, prenotazioni, tavoli, servizio e richiami.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2">
              <div className="text-[0.68rem] uppercase tracking-[0.16em] text-slate-400">Stato</div>
              <div className="mt-1 text-sm font-medium text-white">Pronto</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2">
              <div className="text-[0.68rem] uppercase tracking-[0.16em] text-slate-400">Vista</div>
              <div className="mt-1 text-sm font-medium text-white">Mobile</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2">
              <div className="text-[0.68rem] uppercase tracking-[0.16em] text-slate-400">Focus</div>
              <div className="mt-1 text-sm font-medium text-white">Servizio</div>
            </div>
          </div>

          <Link
            href="/admin/mobile/nora"
            className="mt-4 flex items-center justify-between gap-3 rounded-[1.7rem] border border-emerald-300/20 bg-gradient-to-br from-emerald-300/14 via-cyan-300/8 to-white/[0.03] px-4 py-4 shadow-xl shadow-black/20 transition active:scale-[0.99]"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-300/15 text-emerald-100">
                  <NoraSparkIcon />
                </div>
                <div>
                  <div className="text-base font-semibold text-white">Apri Nora</div>
                  <div className="text-xs uppercase tracking-[0.16em] text-emerald-100/80">
                    assistente operativo
                  </div>
                </div>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-200">
                Chiedi come è messa la sala, controlla il servizio e fatti guidare senza girare nei menu.
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-300 text-xl font-bold text-slate-950 shadow-lg shadow-emerald-950/30">
              ›
            </div>
          </Link>
        </div>
      </section>

      <section className="space-y-3">
        <div className="px-1">
          <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-400">
            Accessi rapidi
          </h2>
        </div>

        {mobileCards.map((card) => (
          <Link
            key={card.title}
            href={card.href}
            className={`relative overflow-hidden rounded-[1.7rem] border border-white/10 bg-gradient-to-br ${card.tone} p-4 shadow-xl shadow-black/20 transition active:scale-[0.99]`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] text-slate-100 backdrop-blur">
                  {card.icon}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-semibold leading-tight text-white">
                      {card.title}
                    </h3>
                    {card.badge ? (
                      <span className="rounded-full border border-white/10 bg-white/[0.08] px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-slate-200">
                        {card.badge}
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-2 text-sm leading-6 text-slate-200">
                    {card.description}
                  </p>
                </div>
              </div>

              <div className="rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-white">
                Apri
              </div>
            </div>
          </Link>
        ))}
      </section>
    </main>
  );
}