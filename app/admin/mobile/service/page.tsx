"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  Utensils,
} from "lucide-react";

import { MobileQuickNav } from "../_components/MobileQuickNav";
import { NoraMobilePromptLink } from "../_components/NoraMobilePromptLink";
import { useActiveRestaurantDisplayName } from "../_components/useActiveRestaurantDisplayName";

type ServiceSummary = {
  reservations: number;
  guests: number;
  pendingReservations: number;
  unassignedReservations: number;
  checkedInReservations: number;
  tables: number;
  occupiedTables: number;
  blockedTables: number;
  haccpAssets: number;
  haccpLoggedAssets: number;
  haccpMissingAssets: number;
  haccpOutOfRangeAssets: number;
  openingChecklistStatus: string;
  closingChecklistStatus: string;
  openingIssueCount: number;
  closingIssueCount: number;
};

type ServiceIssue = {
  id: string;
  label: string;
  href: string;
  actionLabel: string;
  tone: "amber" | "rose" | "slate";
};

type ServiceBlock = {
  title: string;
  nextAction: string;
  issues: ServiceIssue[];
};

type ServiceMemoryItem = {
  id: string;
  title: string;
  summary: string;
  category: string;
  scope: string;
  kind: string;
  createdAt: string;
};

type MobileServiceResponse = {
  ok: boolean;
  dateIso?: string;
  shift?: {
    id: string;
    label: string;
    notes: string;
    expectedPax: number;
    peakStart: string;
    peakEnd: string;
  } | null;
  summary?: ServiceSummary;
  opening?: ServiceBlock;
  closing?: ServiceBlock;
  memoryItems?: ServiceMemoryItem[];
  error?: string;
};

function todayRomeIso() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function isDateIso(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function checklistLabel(status: string | undefined) {
  if (status === "completed") return "completa";
  if (status === "open") return "aperta";
  return "da fare";
}

function formatMemoryTime(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function buildNoraPrompt(kind: "opening" | "closing", data: MobileServiceResponse) {
  const summary = data.summary;
  const block = kind === "opening" ? data.opening : data.closing;
  const label = kind === "opening" ? "apertura" : "chiusura";

  if (!summary || !block) {
    return `Aiutami a controllare ${label} servizio da telefono, senza salvare nulla.`;
  }

  return [
    `Controlliamo ${label} servizio del ${data.dateIso || "giorno corrente"}.`,
    `Prenotazioni: ${summary.reservations}, coperti: ${summary.guests}.`,
    `Tavoli occupati: ${summary.occupiedTables}, tavoli bloccati: ${summary.blockedTables}.`,
    `HACCP temperature mancanti: ${summary.haccpMissingAssets}, fuori range: ${summary.haccpOutOfRangeAssets}.`,
    `Checklist apertura: ${checklistLabel(summary.openingChecklistStatus)}.`,
    `Checklist chiusura: ${checklistLabel(summary.closingChecklistStatus)}.`,
    block.issues.length
      ? `Cose da controllare: ${block.issues.map((issue) => issue.label).join(", ")}.`
      : "",
    "Dimmi la prossima mossa prudente e non registrare apertura o chiusura.",
  ]
    .filter(Boolean)
    .join(" ");
}

function toneForIssues(count: number) {
  if (count > 0) return "border-amber-200 bg-amber-50 text-amber-950";
  return "border-emerald-200 bg-emerald-50 text-emerald-950";
}

function issueToneClasses(tone: ServiceIssue["tone"]) {
  if (tone === "rose") return "border-rose-200 bg-rose-50 text-rose-900";
  if (tone === "slate") return "border-slate-200 bg-slate-50 text-slate-800";
  return "border-amber-200 bg-white/70 text-amber-950";
}

function ServiceActionCard({
  kind,
  block,
  data,
  date,
}: {
  kind: "opening" | "closing";
  block: ServiceBlock | undefined;
  data: MobileServiceResponse;
  date: string;
}) {
  const issueCount = block?.issues.length ?? 0;
  const fullHref =
    kind === "opening"
      ? `/admin/service/start?date=${encodeURIComponent(date)}`
      : `/admin/service/end?date=${encodeURIComponent(date)}`;
  const title = kind === "opening" ? "Preparare apertura" : "Chiudere turno";
  const cta = kind === "opening" ? "Apri apertura" : "Apri chiusura";

  return (
    <article className={`rounded-[1.7rem] border p-4 shadow-sm ${toneForIssues(issueCount)}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {issueCount ? (
              <AlertTriangle className="h-5 w-5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-5 w-5 shrink-0" />
            )}
            <h2 className="text-xl font-black">{title}</h2>
          </div>
          <p className="mt-2 text-sm font-semibold leading-5 opacity-80">
            {block?.title || "Servizio da controllare"}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-white/70 px-3 py-1 text-xs font-black">
          {issueCount ? `${issueCount} cose` : "pronto"}
        </span>
      </div>

      <p className="mt-4 rounded-2xl bg-white/70 px-3 py-3 text-sm font-semibold leading-5">
        {block?.nextAction || "Apri il flusso completo quando devi salvare."}
      </p>

      {block?.issues.length ? (
        <ul className="mt-3 space-y-2">
          {block.issues.slice(0, 4).map((issue) => (
            <li
              key={issue.id}
              className={`rounded-2xl border px-3 py-2 text-sm font-semibold ${issueToneClasses(issue.tone)}`}
            >
              <div className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
                <span className="min-w-0 flex-1">{issue.label}</span>
              </div>
              <Link
                href={issue.href}
                className="mt-2 inline-flex min-h-9 w-full items-center justify-center gap-1 rounded-xl bg-white/75 px-3 text-xs font-black active:bg-white"
              >
                {issue.actionLabel}
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link
          href={fullHref}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#071012] px-3 text-sm font-black text-white active:bg-[#122024]"
        >
          <ClipboardCheck className="h-4 w-4" />
          {cta}
        </Link>
        <NoraMobilePromptLink
          prompt={buildNoraPrompt(kind, data)}
          source="mobile-service"
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-current/20 bg-white/65 px-3 text-sm font-black active:bg-white"
        >
          <MessageCircle className="h-4 w-4" />
          Nora
        </NoraMobilePromptLink>
      </div>
    </article>
  );
}

export default function MobileServicePage() {
  const restaurantDisplayName = useActiveRestaurantDisplayName();
  const [date, setDate] = useState(todayRomeIso());
  const [data, setData] = useState<MobileServiceResponse>({ ok: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadService = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ date });
      const response = await fetch(`/api/admin/mobile/service?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as MobileServiceResponse;

      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "Servizio mobile non disponibile.");
      }

      setData(payload);
    } catch (err) {
      setData({ ok: false });
      setError(err instanceof Error ? err.message : "Servizio mobile non disponibile.");
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    void loadService();
  }, [loadService]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedDate = params.get("date") || "";
    if (isDateIso(requestedDate)) setDate(requestedDate);
  }, []);

  const summary = data.summary;
  const memoryItems = useMemo(() => data.memoryItems ?? [], [data.memoryItems]);
  const totalIssues = (summary?.openingIssueCount ?? 0) + (summary?.closingIssueCount ?? 0);

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col bg-[#F6F8F7] text-[#172026]">
      <header className="sticky top-0 z-20 border-b border-[#DDE5E1] bg-[#071012] px-4 pb-4 pt-4 text-white shadow-lg shadow-black/15">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/admin/mobile"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] active:bg-white/[0.14]"
            aria-label="Torna al mobile hub"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold uppercase tracking-[0.18em] text-[#8DE7D7]">
              {restaurantDisplayName}
            </p>
            <h1 className="mt-1 truncate text-2xl font-bold">Servizio</h1>
          </div>

          <button
            type="button"
            onClick={() => void loadService()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] active:bg-white/[0.14]"
            aria-label="Aggiorna servizio"
          >
            <RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/[0.08] px-3 py-2 text-sm text-white/78">
          <Sparkles className="h-4 w-4 text-[#8DE7D7]" />
          <span>Quadro rapido apertura e chiusura, senza salvataggi automatici</span>
        </div>
      </header>

      <MobileQuickNav />

      <section className="space-y-3 border-b border-[#E7ECE9] bg-white px-4 py-3">
        <label className="flex min-h-12 items-center gap-2 rounded-2xl border border-[#DDE5E1] bg-[#F8FAF9] px-3">
          <CalendarDays className="h-5 w-5 text-[#155E63]" />
          <span className="sr-only">Data servizio</span>
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value || todayRomeIso())}
            className="min-w-0 flex-1 bg-transparent text-base font-black text-[#172026] outline-none"
          />
        </label>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <div className="rounded-2xl bg-[#0B3B3F] px-4 py-3 text-white">
            <div className="text-xl font-bold">{summary?.reservations ?? 0}</div>
            <div className="whitespace-nowrap text-xs font-semibold text-white/74">
              Prenotazioni
            </div>
          </div>
          <div className="rounded-2xl bg-[#E7F8F2] px-4 py-3 text-[#0B5F4A]">
            <div className="text-xl font-bold">{summary?.guests ?? 0}</div>
            <div className="whitespace-nowrap text-xs font-semibold">Coperti</div>
          </div>
          <div className="rounded-2xl bg-[#EEF2FF] px-4 py-3 text-[#33408A]">
            <div className="text-xl font-bold">{summary?.occupiedTables ?? 0}</div>
            <div className="whitespace-nowrap text-xs font-semibold">Tavoli occupati</div>
          </div>
          <div className="rounded-2xl bg-[#FFF3D7] px-4 py-3 text-[#8A5300]">
            <div className="text-xl font-bold">{totalIssues}</div>
            <div className="whitespace-nowrap text-xs font-semibold">Da controllare</div>
          </div>
        </div>
      </section>

      <section className="flex-1 space-y-4 overflow-y-auto px-4 pb-28 pt-4">
        {error ? (
          <div className="rounded-[1.4rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900">
            {error}
          </div>
        ) : null}

        {data.shift ? (
          <section className="rounded-[1.5rem] border border-[#DDE5E1] bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-black uppercase tracking-[0.16em] text-[#6B7A80]">
                  Turno
                </p>
                <h2 className="mt-1 truncate text-xl font-black">{data.shift.label}</h2>
              </div>
              <span className="rounded-full bg-[#E2FBF4] px-3 py-1 text-xs font-black text-[#155E63]">
                {data.shift.expectedPax || summary?.guests || 0} coperti
              </span>
            </div>
            {data.shift.notes ? (
              <p className="mt-3 rounded-2xl bg-[#F8FAF9] px-3 py-3 text-sm font-semibold leading-5 text-[#3B4A50]">
                {data.shift.notes}
              </p>
            ) : null}
          </section>
        ) : null}

        <ServiceActionCard kind="opening" block={data.opening} data={data} date={date} />
        <ServiceActionCard kind="closing" block={data.closing} data={data} date={date} />

        <section className="rounded-[1.5rem] border border-[#DDE5E1] bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <Utensils className="h-5 w-5 text-[#155E63]" />
            <h2 className="text-lg font-black">Collegamenti rapidi</h2>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            {[
              { label: "Oggi", href: "/admin/mobile/today", icon: Users },
              { label: "Tavoli", href: "/admin/mobile/tables", icon: Utensils },
              { label: "Sala live", href: "/admin/mobile/live", icon: Sparkles },
              { label: "HACCP", href: "/admin/mobile/haccp", icon: ShieldCheck },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex min-h-14 items-center justify-between gap-2 rounded-2xl border border-[#E1E7E4] bg-[#F8FAF9] px-3 text-sm font-black active:bg-[#EEF4F1]"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0 text-[#155E63]" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#9BA8AD]" />
                </Link>
              );
            })}
          </div>
        </section>

        <section className="rounded-[1.5rem] border border-[#DDE5E1] bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-[#155E63]" />
            <h2 className="text-lg font-black">Note servizio</h2>
          </div>

          {memoryItems.length ? (
            <div className="mt-3 space-y-2">
              {memoryItems.slice(0, 5).map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-[#E7ECE9] bg-[#F8FAF9] px-3 py-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="min-w-0 text-sm font-black">{item.title}</h3>
                    <span className="shrink-0 text-xs font-bold text-[#6B7A80]">
                      {formatMemoryTime(item.createdAt)}
                    </span>
                  </div>
                  {item.summary ? (
                    <p className="mt-1 text-sm font-semibold leading-5 text-[#53636A]">
                      {item.summary}
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-3 rounded-2xl bg-[#F8FAF9] px-3 py-3 text-sm font-semibold text-[#53636A]">
              Nessuna nota servizio registrata per questa data.
            </p>
          )}
        </section>
      </section>

      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-3xl border-t border-[#DDE5E1] bg-white/96 px-4 py-3 shadow-2xl shadow-black/20 backdrop-blur">
        <div className="grid grid-cols-3 gap-2">
          <NoraMobilePromptLink
            prompt={buildNoraPrompt("opening", data)}
            source="mobile-service"
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#E2FBF4] px-3 text-sm font-black text-[#155E63] active:bg-[#D6F6ED]"
          >
            <MessageCircle className="h-4 w-4" />
            Nora
          </NoraMobilePromptLink>
          <Link
            href={`/admin/service/start?date=${encodeURIComponent(date)}`}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#071012] px-3 text-sm font-black text-white active:bg-[#122024]"
          >
            Apertura
          </Link>
          <Link
            href={`/admin/service/end?date=${encodeURIComponent(date)}`}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#DDE5E1] bg-[#F8FAF9] px-3 text-sm font-black text-[#172026] active:bg-[#EEF4F1]"
          >
            Chiusura
          </Link>
        </div>
      </nav>
    </main>
  );
}
