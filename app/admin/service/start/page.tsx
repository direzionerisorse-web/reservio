import Link from "next/link";
import {
  Rocket,
  ClipboardCheck,
  Users2,
  UtensilsCrossed,
  ShieldCheck,
  CalendarClock,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";

type BlockCardProps = {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  items: string[];
  tone?: "sky" | "amber" | "emerald" | "violet" | "rose" | "cyan";
};

function toneClasses(tone: BlockCardProps["tone"] = "sky") {
  switch (tone) {
    case "amber":
      return {
        ring: "ring-amber-500/20",
        iconWrap: "bg-amber-500/15 text-amber-300",
        badge: "bg-amber-500/15 text-amber-200 border-amber-400/20",
      };
    case "emerald":
      return {
        ring: "ring-emerald-500/20",
        iconWrap: "bg-emerald-500/15 text-emerald-300",
        badge: "bg-emerald-500/15 text-emerald-200 border-emerald-400/20",
      };
    case "violet":
      return {
        ring: "ring-violet-500/20",
        iconWrap: "bg-violet-500/15 text-violet-300",
        badge: "bg-violet-500/15 text-violet-200 border-violet-400/20",
      };
    case "rose":
      return {
        ring: "ring-rose-500/20",
        iconWrap: "bg-rose-500/15 text-rose-300",
        badge: "bg-rose-500/15 text-rose-200 border-rose-400/20",
      };
    case "cyan":
      return {
        ring: "ring-cyan-500/20",
        iconWrap: "bg-cyan-500/15 text-cyan-300",
        badge: "bg-cyan-500/15 text-cyan-200 border-cyan-400/20",
      };
    case "sky":
    default:
      return {
        ring: "ring-sky-500/20",
        iconWrap: "bg-sky-500/15 text-sky-300",
        badge: "bg-sky-500/15 text-sky-200 border-sky-400/20",
      };
  }
}

function BlockCard({ icon: Icon, title, subtitle, items, tone = "sky" }: BlockCardProps) {
  const c = toneClasses(tone);

  return (
    <section
      className={`rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_70px_rgba(0,0,0,0.25)] ring-1 ${c.ring} backdrop-blur`}
    >
      <div className="flex items-start gap-4">
        <div className={`rounded-2xl p-3 ${c.iconWrap}`}>
          <Icon className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-white">{title}</h2>
            <span className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${c.badge}`}>
              In preparazione
            </span>
          </div>
          <p className="mt-1 text-sm text-white/60">{subtitle}</p>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {items.map((item) => (
          <div
            key={item}
            className="flex items-start gap-3 rounded-2xl border border-white/6 bg-black/20 px-3 py-2.5"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-white/45" />
            <span className="text-sm text-white/80">{item}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function ServiceStartPage() {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.10),transparent_28%),radial-gradient(circle_at_right,rgba(99,102,241,0.10),transparent_24%),linear-gradient(to_bottom,#0a0f1c,#090d18,#070b14)] text-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.04] shadow-[0_30px_120px_rgba(0,0,0,0.35)]">
          <div className="relative p-6 sm:p-8 lg:p-10">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.16),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(99,102,241,0.14),transparent_24%)]" />

            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/20 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-200">
                  <Rocket className="h-4 w-4" />
                  Inizio servizio
                </div>

                <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  Preparazione completa prima dell&apos;accoglienza clienti
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70 sm:text-base">
                  Questa pagina sarà il punto operativo del direttore prima del servizio:
                  controlli rapidi, prenotazioni da assegnare, briefing team, HACCP apertura
                  e anomalie da risolvere prima di partire.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75">
                    B con pelle A
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75">
                    Direttore-first
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75">
                    Base pronta per Director 2050
                  </span>
                </div>
              </div>

              <div className="grid min-w-[260px] grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[360px] lg:grid-cols-1">
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">Stato</div>
                  <div className="mt-1 text-lg font-semibold text-white">Bozza premium</div>
                  <div className="mt-1 text-sm text-white/60">Struttura pronta, logica da collegare</div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">Focus</div>
                  <div className="mt-1 text-lg font-semibold text-white">Prima del servizio</div>
                  <div className="mt-1 text-sm text-white/60">
                    Preparazione locale, briefing e assegnazioni
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">Link rapido</div>
                  <Link
                    href="/admin/tables/advanced-page"
                    className="mt-1 inline-flex items-center gap-2 text-lg font-semibold text-sky-300 transition hover:text-sky-200"
                  >
                    Gestione tavoli
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <div className="mt-1 text-sm text-white/60">
                    Per assegnazioni e controllo tavoli del giorno
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <BlockCard
            icon={UtensilsCrossed}
            title="Preparazione locale"
            subtitle="Tutto quello che serve prima di accogliere i clienti."
            tone="sky"
            items={[
              "Sala pronta e tavoli in ordine",
              "Bagni, ingresso e accoglienza controllati",
              "Luci, musica e clima verificati",
              "Materiali operativi pronti per il servizio",
            ]}
          />

          <BlockCard
            icon={CalendarClock}
            title="Prenotazioni e assegnazioni"
            subtitle="Controllo giornaliero prima della partenza."
            tone="cyan"
            items={[
              "Verifica prenotazioni del giorno",
              "Assegnazione tavoli e situazioni critiche",
              "Eventi, feste, buffet e richieste particolari",
              "Link rapido a Gestione tavoli",
            ]}
          />

          <BlockCard
            icon={ClipboardCheck}
            title="Attrezzature e reparti"
            subtitle="Controlli rapidi per evitare sorprese a servizio avviato."
            tone="amber"
            items={[
              "Attrezzature sala pronte",
              "Bar e cucina operativi",
              "Materiali per eventi o buffet verificati",
              "Anomalie tecniche iniziali da segnalare",
            ]}
          />

          <BlockCard
            icon={ShieldCheck}
            title="HACCP apertura"
            subtitle="La parte sicurezza resta dentro il flusso, non a lato."
            tone="emerald"
            items={[
              "Checklist apertura",
              "Temperature giornaliere",
              "Eventuali note obbligatorie",
              "Base pronta per collegamento ai run HACCP esistenti",
            ]}
          />

          <BlockCard
            icon={Users2}
            title="Briefing team"
            subtitle="Da fare poco prima dell’accoglienza clienti, senza orario rigido imposto."
            tone="violet"
            items={[
              "Briefing effettuato",
              "Informazioni importanti condivise",
              "Ruoli e assenze chiariti",
              "Priorità del servizio comunicate",
            ]}
          />

          <BlockCard
            icon={AlertTriangle}
            title="Chiusura apertura"
            subtitle="Conferma finale del responsabile prima di partire."
            tone="rose"
            items={[
              "Stato finale: pronto / pronto con note / non pronto",
              "Nota del responsabile",
              "Conferma inizio servizio",
              "Base pronta per memoria operativa futura",
            ]}
          />
        </section>
      </div>
    </main>
  );
}