import Link from "next/link";
import {
  MoonStar,
  ClipboardList,
  Users2,
  UtensilsCrossed,
  ShieldCheck,
  GlassWater,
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

export default function ServiceEndPage() {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(168,85,247,0.10),transparent_28%),radial-gradient(circle_at_right,rgba(59,130,246,0.10),transparent_24%),linear-gradient(to_bottom,#0a0f1c,#090d18,#070b14)] text-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.04] shadow-[0_30px_120px_rgba(0,0,0,0.35)]">
          <div className="relative p-6 sm:p-8 lg:p-10">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(168,85,247,0.16),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.14),transparent_24%)]" />

            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-200">
                  <MoonStar className="h-4 w-4" />
                  Fine servizio
                </div>

                <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  Chiusura operativa pulita, senza lasciare cose sospese
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70 sm:text-base">
                  Questa pagina sarà il punto finale del direttore: ultime verifiche in sala,
                  lavaggio e ripristino, controlli HACCP di chiusura, note per domani e
                  conferma completa di fine servizio.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75">
                    B con pelle A
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/75">
                    Chiusura direttore-first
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
                  <div className="mt-1 text-lg font-semibold text-white">Dopo il picco</div>
                  <div className="mt-1 text-sm text-white/60">
                    Chiusura sala, ripristino e consegne per domani
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-wide text-white/45">Link rapido</div>
                  <Link
                    href="/admin/tables/advanced-page"
                    className="mt-1 inline-flex items-center gap-2 text-lg font-semibold text-violet-300 transition hover:text-violet-200"
                  >
                    Gestione tavoli
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <div className="mt-1 text-sm text-white/60">
                    Per controllare ultimi tavoli attivi e chiusura operativa
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <BlockCard
            icon={UtensilsCrossed}
            title="Sala in chiusura"
            subtitle="Le ultime verifiche quando i tavoli attivi stanno finendo."
            tone="sky"
            items={[
              "Ultimi tavoli gestiti senza lasciare situazioni sospese",
              "Riordino sala e controllo aree clienti",
              "Bagni e spazi esterni verificati",
              "Base pronta per chiusura ordinata del locale",
            ]}
          />

          <BlockCard
            icon={GlassWater}
            title="Lavaggio e ripristino"
            subtitle="Una parte concreta del lavoro che non va lasciata nel buio."
            tone="cyan"
            items={[
              "Lavaggio bicchieri bar",
              "Lavaggio bicchieri sala",
              "Lavaggio posate",
              "Materiale pronto per il servizio successivo",
            ]}
          />

          <BlockCard
            icon={ClipboardList}
            title="Cucina, bar e attrezzature"
            subtitle="Controlli rapidi per chiudere bene senza trascinarsi problemi al giorno dopo."
            tone="amber"
            items={[
              "Superfici pulite",
              "Attrezzature in sicurezza",
              "Conservazione prodotti verificata",
              "Rifiuti e anomalie tecniche gestiti",
            ]}
          />

          <BlockCard
            icon={ShieldCheck}
            title="HACCP chiusura"
            subtitle="Sicurezza e chiusura entrano nello stesso flusso operativo."
            tone="emerald"
            items={[
              "Checklist chiusura",
              "Registrazioni obbligatorie",
              "Note critiche finali",
              "Base pronta per collegamento ai run HACCP esistenti",
            ]}
          />

          <BlockCard
            icon={Users2}
            title="Debrief rapido"
            subtitle="Qui il direttore lascia il filo per il turno successivo."
            tone="violet"
            items={[
              "Problemi emersi durante il servizio",
              "Clienti o situazioni da ricordare",
              "Note per domani",
              "Priorità del turno successivo",
            ]}
          />

          <BlockCard
            icon={AlertTriangle}
            title="Chiusura finale"
            subtitle="Conferma ufficiale prima di archiviare la giornata."
            tone="rose"
            items={[
              "Stato finale: chiuso / chiuso con anomalie",
              "Nota conclusiva del responsabile",
              "Conferma fine servizio",
              "Base pronta per memoria operativa futura",
            ]}
          />
        </section>
      </div>
    </main>
  );
}