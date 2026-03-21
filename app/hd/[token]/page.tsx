// app/hd/[token]/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Clock3,
  CheckCircle2,
  Phone,
  AlertTriangle,
  RefreshCw,
  Send,
  User,
  ShieldCheck,
  Building2,
  ClipboardCheck,
  FileWarning,
  Thermometer,
  Sparkles,
  Tag,
  Archive,
  ShieldAlert,
  LucideIcon,
} from "lucide-react";

type ReplyMeta = {
  submitted_at?: string | null;
  sender_name?: string | null;
  notes?: string | null;
  summary?: string | null;
  outcome?: string | null;
  followup_requested?: boolean | null;
  followup_note?: string | null;
  override_requested?: boolean | null;
  source?: string | null;
};

type DispatchPayload = {
  ok: true;
  haccp: {
    id?: string | null;
    title?: string | null;
    message?: string | null;
    department_name?: string | null;
    recipient_name?: string | null;
    expiry_hours?: number | null;
    service_date?: string | null;
    haccp_scope?: string | null;
    haccp_scope_label?: string | null;
    checklist_code?: string | null;
    checklist_run_id?: string | null;
    asset_id?: string | null;
    notes_for_department?: string | null;
    followup_requested?: boolean | null;
    override_requested?: boolean | null;
  };
  delivery: {
    id?: string | null;
    status?: string | null;
    phone?: string | null;
    opened_at?: string | null;
    sent_at?: string | null;
    submitted_at?: string | null;
    dispatch_token_expires_at?: string | null;
    audience_label?: string | null;
    meta?: Record<string, unknown> | null;
  };
  saved?: boolean;
};

type SectionStatusValue = "ok" | "issue" | "partial" | "";

type StructuredSectionKey =
  | "temperature"
  | "cleaning"
  | "contamination"
  | "labeling"
  | "storage";

type StructuredSectionState = {
  status: SectionStatusValue;
  note: string;
};

type StructuredSectionsState = Record<
  StructuredSectionKey,
  StructuredSectionState
>;

type StructuredSectionDefinition = {
  key: StructuredSectionKey;
  title: string;
  shortTitle: string;
  description: string;
  icon: LucideIcon;
};

const STRUCTURED_REPLY_START = "[WEPAX_HACCP_REPLY_V1]";
const STRUCTURED_REPLY_END = "[/WEPAX_HACCP_REPLY_V1]";

const STRUCTURED_SECTION_DEFS: StructuredSectionDefinition[] = [
  {
    key: "temperature",
    title: "Temperature reparto",
    shortTitle: "Temperature",
    description:
      "Controllo temperature e situazione attrezzature fredde/calde del reparto.",
    icon: Thermometer,
  },
  {
    key: "cleaning",
    title: "Pulizie e sanificazioni",
    shortTitle: "Pulizie",
    description:
      "Pulizia postazioni, superfici, attrezzature e sanificazione di fine turno.",
    icon: Sparkles,
  },
  {
    key: "contamination",
    title: "Contaminazioni e separazioni",
    shortTitle: "Contaminazioni",
    description:
      "Separazione crudo/cotto, allergeni, utensili e punti sensibili del reparto.",
    icon: ShieldAlert,
  },
  {
    key: "labeling",
    title: "Etichettatura",
    shortTitle: "Etichettatura",
    description:
      "Etichette presenti, leggibili e coerenti con preparazioni e contenitori.",
    icon: Tag,
  },
  {
    key: "storage",
    title: "Conservazione",
    shortTitle: "Conservazione",
    description:
      "Sistemazione corretta, coperture, scadenze e ordine di conservazione.",
    icon: Archive,
  },
];

function safeStr(v: unknown) {
  return typeof v === "string" ? v.trim() : "";
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== "object") return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function normalizeReply(
  meta: Record<string, unknown> | null | undefined,
): ReplyMeta | null {
  if (!meta || !isPlainObject(meta)) return null;

  const raw = meta.reply;
  if (!isPlainObject(raw)) return null;

  return {
    submitted_at: safeStr(raw.submitted_at) || null,
    sender_name: safeStr(raw.sender_name) || null,
    notes: safeStr(raw.notes) || null,
    summary: safeStr(raw.summary) || null,
    outcome: safeStr(raw.outcome) || null,
    followup_requested:
      typeof raw.followup_requested === "boolean"
        ? raw.followup_requested
        : null,
    followup_note: safeStr(raw.followup_note) || null,
    override_requested:
      typeof raw.override_requested === "boolean"
        ? raw.override_requested
        : null,
    source: safeStr(raw.source) || null,
  };
}

function fmtDateTime(dateISO?: string | null) {
  if (!dateISO) return "—";

  const d = new Date(dateISO);
  if (Number.isNaN(d.getTime())) return String(dateISO);

  return d.toLocaleString("it-IT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusLabel(status?: string | null) {
  const s = safeStr(status).toLowerCase();

  if (s === "submitted") return "Compilato";
  if (s === "opened") return "Aperto";
  if (s === "sent_manual") return "Inviato";
  if (s === "failed") return "Da verificare";

  return "Bozza";
}

function statusClasses(status?: string | null) {
  const s = safeStr(status).toLowerCase();

  if (s === "submitted") {
    return "border-cyan-400/20 bg-cyan-500/10 text-cyan-100";
  }
  if (s === "opened") {
    return "border-emerald-400/20 bg-emerald-500/10 text-emerald-100";
  }
  if (s === "sent_manual") {
    return "border-sky-400/20 bg-sky-500/10 text-sky-100";
  }
  if (s === "failed") {
    return "border-rose-400/20 bg-rose-500/10 text-rose-100";
  }

  return "border-white/10 bg-white/5 text-slate-200";
}

function outcomeLabel(outcome?: string | null) {
  const s = safeStr(outcome).toLowerCase();

  if (s === "ok") return "Controllo regolare";
  if (s === "issue") return "Anomalia rilevata";
  if (s === "partial") return "Controllo parziale";

  return "Seleziona esito";
}

function sectionStatusLabel(status: SectionStatusValue) {
  if (status === "ok") return "Regolare";
  if (status === "issue") return "Anomalia";
  if (status === "partial") return "Da verificare";

  return "Non indicato";
}

function sectionStatusClasses(status: SectionStatusValue) {
  if (status === "ok") {
    return "border-emerald-400/20 bg-emerald-500/10 text-emerald-100";
  }
  if (status === "issue") {
    return "border-rose-400/20 bg-rose-500/10 text-rose-100";
  }
  if (status === "partial") {
    return "border-amber-400/20 bg-amber-500/10 text-amber-100";
  }

  return "border-white/10 bg-white/5 text-slate-300";
}

function normalizeSectionStatus(value: unknown): SectionStatusValue {
  if (value === "ok" || value === "issue" || value === "partial") {
    return value;
  }
  return "";
}

function createEmptyStructuredSections(): StructuredSectionsState {
  return {
    temperature: { status: "", note: "" },
    cleaning: { status: "", note: "" },
    contamination: { status: "", note: "" },
    labeling: { status: "", note: "" },
    storage: { status: "", note: "" },
  };
}

function parseStructuredReplyNotes(
  rawNotes?: string | null,
): {
  sections: StructuredSectionsState;
  finalNote: string;
} | null {
  const text = safeStr(rawNotes);
  if (!text) return null;

  const startIndex = text.indexOf(STRUCTURED_REPLY_START);
  const endIndex = text.indexOf(STRUCTURED_REPLY_END);

  if (startIndex === -1 || endIndex === -1 || endIndex <= startIndex) {
    return null;
  }

  const jsonText = text
    .slice(startIndex + STRUCTURED_REPLY_START.length, endIndex)
    .trim();

  if (!jsonText) return null;

  try {
    const parsed = JSON.parse(jsonText) as unknown;
    if (!isPlainObject(parsed)) return null;

    const sections = createEmptyStructuredSections();

    for (const def of STRUCTURED_SECTION_DEFS) {
      const rawSection = parsed[def.key];
      if (!isPlainObject(rawSection)) continue;

      sections[def.key] = {
        status: normalizeSectionStatus(rawSection.status),
        note: safeStr(rawSection.note),
      };
    }

    return {
      sections,
      finalNote: safeStr(parsed.final_note),
    };
  } catch {
    return null;
  }
}

function serializeStructuredReplyNotes(
  sections: StructuredSectionsState,
  finalNote: string,
) {
  const payload = {
    version: "v1",
    final_note: finalNote.trim(),
    temperature: sections.temperature,
    cleaning: sections.cleaning,
    contamination: sections.contamination,
    labeling: sections.labeling,
    storage: sections.storage,
  };

  return `${STRUCTURED_REPLY_START} ${JSON.stringify(payload, null, 2)} ${STRUCTURED_REPLY_END}`;
}

function deriveSuggestedOutcome(
  sections: StructuredSectionsState,
): "ok" | "issue" | "partial" | "" {
  const statuses = STRUCTURED_SECTION_DEFS.map(
    (def) => sections[def.key].status,
  ).filter(Boolean) as SectionStatusValue[];

  if (statuses.length === 0) return "";
  if (statuses.includes("issue")) return "issue";
  if (statuses.includes("partial")) return "partial";

  return "ok";
}

function buildStructuredSummary(sections: StructuredSectionsState) {
  const parts = STRUCTURED_SECTION_DEFS.flatMap((def) => {
    const status = sections[def.key].status;

    if (!status) return [];
    if (status === "ok") return [`${def.shortTitle} regolari`];
    if (status === "issue") return [`${def.shortTitle} con anomalia`];

    return [`${def.shortTitle} da verificare`];
  });

  return parts.join(" • ").slice(0, 180);
}

function isExpiredDate(dateISO?: string | null) {
  if (!dateISO) return false;

  const d = new Date(dateISO);
  if (Number.isNaN(d.getTime())) return false;

  return d.getTime() < Date.now();
}

export default function PublicHaccpDispatchPage() {
  const params = useParams();

  const token = useMemo(() => {
    const v = (params as { token?: unknown } | null)?.token;

    if (typeof v === "string") return v.trim();
    if (Array.isArray(v)) return String(v[0] ?? "").trim();

    return "";
  }, [params]);

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitOk, setSubmitOk] = useState<string | null>(null);
  const [data, setData] = useState<DispatchPayload | null>(null);

  const [senderName, setSenderName] = useState("");
  const [summary, setSummary] = useState("");
  const [notes, setNotes] = useState("");
  const [outcome, setOutcome] = useState<"ok" | "issue" | "partial" | "">("");
  const [followupRequested, setFollowupRequested] = useState(false);
  const [followupNote, setFollowupNote] = useState("");
  const [overrideRequested, setOverrideRequested] = useState(false);
  const [structuredSections, setStructuredSections] =
    useState<StructuredSectionsState>(createEmptyStructuredSections());

  async function load() {
    try {
      setLoading(true);
      setError(null);

      if (!token) {
        setLoading(false);
        setError("Link non valido o scaduto.");
        return;
      }

      const res = await fetch(
        `/api/public/haccp-dispatch/${encodeURIComponent(token)}`,
        {
          method: "GET",
          cache: "no-store",
        },
      );

      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.ok) {
        setLoading(false);
        setError(
          safeStr(json?.error) ||
            "Questo link non è disponibile o non è più valido.",
        );
        return;
      }

      setData(json as DispatchPayload);
      setLoading(false);
    } catch {
      setLoading(false);
      setError("Impossibile aprire il link in questo momento.");
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const reply = useMemo(() => normalizeReply(data?.delivery?.meta), [data]);

  useEffect(() => {
    if (!reply) {
      setSenderName("");
      setSummary("");
      setNotes("");
      setOutcome("");
      setFollowupRequested(false);
      setFollowupNote("");
      setOverrideRequested(false);
      setStructuredSections(createEmptyStructuredSections());
      return;
    }

    setSenderName(reply.sender_name || "");
    setSummary(reply.summary || "");
    setOutcome(
      reply.outcome === "ok" ||
        reply.outcome === "issue" ||
        reply.outcome === "partial"
        ? reply.outcome
        : "",
    );
    setFollowupRequested(!!reply.followup_requested);
    setFollowupNote(reply.followup_note || "");
    setOverrideRequested(!!reply.override_requested);

    const parsedStructured = parseStructuredReplyNotes(reply.notes);

    if (parsedStructured) {
      setStructuredSections(parsedStructured.sections);
      setNotes(parsedStructured.finalNote || "");
    } else {
      setStructuredSections(createEmptyStructuredSections());
      setNotes(reply.notes || "");
    }
  }, [reply]);

  const haccpTitle =
    safeStr(data?.haccp?.title) || "Controllo HACCP reparto";
  const haccpMessage =
    safeStr(data?.haccp?.message) ||
    "Compila qui sotto l’esito del controllo HACCP richiesto per il reparto.";
  const audience =
    safeStr(data?.delivery?.audience_label) ||
    safeStr(data?.haccp?.department_name) ||
    "Reparto";
  const recipientName = safeStr(data?.haccp?.recipient_name);

  const deliveryStatus = statusLabel(data?.delivery?.status);
  const deliveryStatusClass = statusClasses(data?.delivery?.status);

  const isSubmitted =
    safeStr(data?.delivery?.status).toLowerCase() === "submitted";

  const expiresAt = safeStr(data?.delivery?.dispatch_token_expires_at) || null;
  const isExpired = isExpiredDate(expiresAt);

  const notesForDepartment = safeStr(data?.haccp?.notes_for_department);
  const originalFollowupRequested = !!data?.haccp?.followup_requested;
  const originalOverrideRequested = !!data?.haccp?.override_requested;

  const suggestedOutcome = useMemo(
    () => deriveSuggestedOutcome(structuredSections),
    [structuredSections],
  );

  const completedStructuredSectionsCount = useMemo(() => {
    return STRUCTURED_SECTION_DEFS.filter(
      (def) => structuredSections[def.key].status,
    ).length;
  }, [structuredSections]);

  const issueStructuredSectionsCount = useMemo(() => {
    return STRUCTURED_SECTION_DEFS.filter(
      (def) => structuredSections[def.key].status === "issue",
    ).length;
  }, [structuredSections]);

  const hasStructuredInput = useMemo(() => {
    return STRUCTURED_SECTION_DEFS.some(
      (def) =>
        !!structuredSections[def.key].status ||
        !!structuredSections[def.key].note.trim(),
    );
  }, [structuredSections]);

  const submitDisabled =
    sending ||
    isExpired ||
    !token ||
    (!summary.trim() && !notes.trim() && !outcome && !hasStructuredInput);

  function updateSection(
    key: StructuredSectionKey,
    patch: Partial<StructuredSectionState>,
  ) {
    setStructuredSections((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        ...patch,
      },
    }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!token) {
      setSubmitError("Link non valido o scaduto.");
      return;
    }

    if (isExpired) {
      setSubmitError(
        "Questo link è scaduto. Chiedi al centro di controllo un nuovo invio.",
      );
      return;
    }

    if (!summary.trim() && !notes.trim() && !outcome && !hasStructuredInput) {
      setSubmitError(
        "Inserisci almeno un controllo, una nota o un esito del reparto.",
      );
      return;
    }

    setSending(true);
    setSubmitError(null);
    setSubmitOk(null);

    try {
      const computedSummary =
        summary.trim() ||
        buildStructuredSummary(structuredSections) ||
        "Controllo HACCP reparto compilato";

      const computedOutcome = outcome || suggestedOutcome || null;

      const serializedNotes = serializeStructuredReplyNotes(
        structuredSections,
        notes,
      );

      const res = await fetch(
        `/api/public/haccp-dispatch/${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          cache: "no-store",
          body: JSON.stringify({
            sender_name: senderName,
            summary: computedSummary,
            notes: serializedNotes,
            outcome: computedOutcome,
            followup_requested: followupRequested,
            followup_note: followupNote,
            override_requested: overrideRequested,
          }),
        },
      );

      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.ok) {
        setSending(false);
        setSubmitError(
          safeStr(json?.error) ||
            "Non sono riuscito a salvare la risposta HACCP.",
        );
        return;
      }

      setData(json as DispatchPayload);
      setSubmitOk(
        "Risposta HACCP inviata correttamente. Il controllo è stato convogliato verso la pagina unica del giorno.",
      );
      setSending(false);
    } catch {
      setSending(false);
      setSubmitError("Impossibile inviare la risposta in questo momento.");
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 text-slate-50">
      <div className="mx-auto max-w-4xl px-4 py-6 md:py-10">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5 shadow-[0_0_30px_rgba(16,185,129,0.10)]">
              <ShieldCheck className="h-5 w-5 text-slate-100" />
            </div>

            <div className="min-w-0">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">
                WePAX HACCP
              </div>
              <div className="truncate text-lg font-black tracking-tight text-slate-50">
                {audience}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Aggiorna
          </button>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center text-sm text-slate-300">
            Caricamento controllo HACCP…
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-rose-500/30 bg-rose-500/10 p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-rose-300" />
              <div>
                <div className="font-semibold text-rose-100">
                  Link non disponibile
                </div>
                <div className="mt-1 text-sm text-rose-200/90">{error}</div>
              </div>
            </div>
          </div>
        ) : data ? (
          <div className="space-y-5">
            <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-400">
                    Richiesta reparto
                  </div>
                  <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-50">
                    {haccpTitle}
                  </h1>
                  <div className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                    Questa pagina è solo per il reparto. Non apre il gestionale
                    completo e serve a inviare il controllo del giorno al centro
                    di controllo.
                  </div>
                </div>

                <div
                  className={`rounded-2xl border px-3 py-2 text-sm ${deliveryStatusClass}`}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    {deliveryStatus}
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    <Building2 className="h-4 w-4" />
                    Reparto
                  </div>
                  <div className="mt-2 text-base font-semibold text-slate-100">
                    {audience}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    <Clock3 className="h-4 w-4" />
                    Prima apertura
                  </div>
                  <div className="mt-2 text-base font-semibold text-slate-100">
                    {fmtDateTime(data.delivery.opened_at)}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="text-xs uppercase tracking-[0.18em] text-slate-400">
                    Incaricato
                  </div>
                  <div className="mt-2 text-base font-semibold text-slate-100">
                    {recipientName || "—"}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    <Phone className="h-4 w-4" />
                    Contatto
                  </div>
                  <div className="mt-2 text-base font-semibold text-slate-100">
                    {safeStr(data.delivery.phone) || "—"}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    <ClipboardCheck className="h-4 w-4" />
                    Data lavoro
                  </div>
                  <div className="mt-2 text-base font-semibold text-slate-100">
                    {safeStr(data.haccp.service_date) || "—"}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    <FileWarning className="h-4 w-4" />
                    Tipo controllo
                  </div>
                  <div className="mt-2 text-base font-semibold text-slate-100">
                    {safeStr(data.haccp.haccp_scope_label) ||
                      "Controllo HACCP"}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4 md:col-span-2">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    <Clock3 className="h-4 w-4" />
                    Scadenza link
                  </div>
                  <div className="mt-2 text-base font-semibold text-slate-100">
                    {fmtDateTime(data.delivery.dispatch_token_expires_at)}
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 md:p-6">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">
                Cosa compilare
              </div>

              <div className="mt-3 whitespace-pre-wrap text-[15px] leading-7 text-slate-100">
                {haccpMessage}
              </div>

              {notesForDepartment ? (
                <div className="mt-4 rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4">
                  <div className="text-sm font-semibold text-amber-100">
                    Nota operativa del centro di controllo
                  </div>
                  <div className="mt-2 whitespace-pre-wrap text-sm leading-6 text-amber-50/90">
                    {notesForDepartment}
                  </div>
                </div>
              ) : null}
            </section>

            <section className="rounded-3xl border border-emerald-400/20 bg-emerald-500/10 p-5 md:p-6">
              <div className="text-sm font-semibold text-emerald-100">
                Flusso reparto-first attivo
              </div>
              <div className="mt-1 text-sm text-emerald-50/90">
                Compila solo il perimetro del tuo reparto. Alla conferma, la
                risposta viene convogliata nel quadro HACCP unico del giorno per
                il check finale del manager.
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="text-xs uppercase tracking-[0.18em] text-emerald-100/80">
                    Blocchi compilati
                  </div>
                  <div className="mt-2 text-2xl font-black text-emerald-50">
                    {completedStructuredSectionsCount}/
                    {STRUCTURED_SECTION_DEFS.length}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="text-xs uppercase tracking-[0.18em] text-emerald-100/80">
                    Anomalie segnalate
                  </div>
                  <div className="mt-2 text-2xl font-black text-emerald-50">
                    {issueStructuredSectionsCount}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="text-xs uppercase tracking-[0.18em] text-emerald-100/80">
                    Esito suggerito
                  </div>
                  <div className="mt-2 text-sm font-semibold text-emerald-50">
                    {suggestedOutcome
                      ? outcomeLabel(suggestedOutcome)
                      : "Da determinare"}
                  </div>
                </div>
              </div>

              {(originalFollowupRequested || originalOverrideRequested) && (
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {originalFollowupRequested ? (
                    <div className="rounded-2xl border border-white/10 bg-black/10 p-4 text-sm text-emerald-50/90">
                      Follow-up richiesto dal centro di controllo.
                    </div>
                  ) : null}

                  {originalOverrideRequested ? (
                    <div className="rounded-2xl border border-white/10 bg-black/10 p-4 text-sm text-emerald-50/90">
                      È richiesta anche eventuale presa in carico responsabile.
                    </div>
                  ) : null}
                </div>
              )}
            </section>

            {isExpired ? (
              <section className="rounded-3xl border border-rose-500/30 bg-rose-500/10 p-5 md:p-6">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 text-rose-300" />
                  <div>
                    <div className="text-sm font-semibold text-rose-100">
                      Link scaduto
                    </div>
                    <div className="mt-1 text-sm text-rose-200/90">
                      Questo invio non è più compilabile. Chiedi al centro di
                      controllo un nuovo link HACCP reparto.
                    </div>
                  </div>
                </div>
              </section>
            ) : null}

            <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 md:p-6">
              <div className="flex items-center gap-2 text-slate-100">
                <Send className="h-4 w-4" />
                <div className="text-sm font-semibold">
                  {isSubmitted
                    ? "Risposta HACCP inviata"
                    : "Compila il controllo HACCP del reparto"}
                </div>
              </div>

              {submitError ? (
                <div className="mt-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                  {submitError}
                </div>
              ) : null}

              {submitOk ? (
                <div className="mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
                  {submitOk}
                </div>
              ) : null}

              {reply?.submitted_at ? (
                <div className="mt-4 rounded-2xl border border-cyan-400/15 bg-cyan-500/5 px-4 py-3 text-sm text-cyan-100">
                  Ultimo invio registrato: {fmtDateTime(reply.submitted_at)}
                </div>
              ) : null}

              <form className="mt-5 space-y-5" onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="block">
                    <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                      <User className="h-4 w-4" />
                      Chi sta compilando
                    </div>
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Es. Marco cucina"
                      disabled={isExpired}
                      className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-emerald-400/40 disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </label>

                  <label className="block">
                    <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                      Riassunto veloce
                    </div>
                    <input
                      type="text"
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      placeholder="Se lo lasci vuoto, lo preparo dai controlli qui sotto"
                      disabled={isExpired}
                      className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-emerald-400/40 disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {STRUCTURED_SECTION_DEFS.map((section) => {
                    const Icon = section.icon;
                    const current = structuredSections[section.key];

                    return (
                      <div
                        key={section.key}
                        className="rounded-3xl border border-white/10 bg-black/10 p-4"
                      >
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5 rounded-2xl border border-white/10 bg-white/5 p-2">
                            <Icon className="h-4 w-4 text-slate-200" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="text-sm font-semibold text-slate-100">
                                {section.title}
                              </div>
                              <span
                                className={`rounded-full border px-2 py-1 text-[11px] ${sectionStatusClasses(current.status)}`}
                              >
                                {sectionStatusLabel(current.status)}
                              </span>
                            </div>

                            <div className="mt-1 text-xs leading-5 text-slate-400">
                              {section.description}
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 space-y-3">
                          <label className="block">
                            <div className="mb-2 text-[11px] uppercase tracking-[0.18em] text-slate-500">
                              Stato reparto
                            </div>
                            <select
                              value={current.status}
                              onChange={(e) =>
                                updateSection(section.key, {
                                  status: normalizeSectionStatus(
                                    e.target.value,
                                  ),
                                })
                              }
                              disabled={isExpired}
                              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-100 outline-none focus:border-emerald-400/40 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              <option value="">Non indicato</option>
                              <option value="ok">Regolare</option>
                              <option value="issue">Anomalia</option>
                              <option value="partial">Da verificare</option>
                            </select>
                          </label>

                          <label className="block">
                            <div className="mb-2 text-[11px] uppercase tracking-[0.18em] text-slate-500">
                              Nota reparto
                            </div>
                            <textarea
                              value={current.note}
                              onChange={(e) =>
                                updateSection(section.key, {
                                  note: e.target.value,
                                })
                              }
                              placeholder={`Scrivi qui il dettaglio per ${section.shortTitle.toLowerCase()}...`}
                              rows={4}
                              disabled={isExpired}
                              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-emerald-400/40 disabled:cursor-not-allowed disabled:opacity-60"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <label className="block">
                  <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    Esito finale reparto
                  </div>
                  <select
                    value={outcome}
                    onChange={(e) =>
                      setOutcome(
                        e.target.value === "ok" ||
                          e.target.value === "issue" ||
                          e.target.value === "partial"
                          ? e.target.value
                          : "",
                      )
                    }
                    disabled={isExpired}
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-100 outline-none focus:border-emerald-400/40 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="">{outcomeLabel("")}</option>
                    <option value="ok">{outcomeLabel("ok")}</option>
                    <option value="issue">{outcomeLabel("issue")}</option>
                    <option value="partial">{outcomeLabel("partial")}</option>
                  </select>

                  <div className="mt-2 text-xs text-slate-500">
                    Suggerito dal sistema:{" "}
                    <span className="font-medium text-slate-300">
                      {suggestedOutcome
                        ? outcomeLabel(suggestedOutcome)
                        : "nessun esito suggerito"}
                    </span>
                  </div>
                </label>

                <label className="block">
                  <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    Nota finale reparto
                  </div>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Scrivi qui il riepilogo finale, le anomalie residue o ciò che il manager deve vedere subito."
                    rows={4}
                    disabled={isExpired}
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-emerald-400/40 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </label>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/10 p-4">
                    <input
                      type="checkbox"
                      checked={followupRequested}
                      onChange={(e) =>
                        setFollowupRequested(e.target.checked)
                      }
                      disabled={isExpired}
                      className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
                    />
                    <div>
                      <div className="text-sm font-semibold text-slate-100">
                        Serve follow-up
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        Attiva se il punto va ripreso nel turno o richiede
                        controllo successivo.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/10 p-4">
                    <input
                      type="checkbox"
                      checked={overrideRequested}
                      onChange={(e) =>
                        setOverrideRequested(e.target.checked)
                      }
                      disabled={isExpired}
                      className="mt-1 h-4 w-4 rounded border-white/20 bg-slate-950 text-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
                    />
                    <div>
                      <div className="text-sm font-semibold text-slate-100">
                        Serve presa in carico responsabile
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        Attiva se la situazione richiede intervento o conferma
                        del responsabile.
                      </div>
                    </div>
                  </label>
                </div>

                <label className="block">
                  <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    Nota follow-up
                  </div>
                  <textarea
                    value={followupNote}
                    onChange={(e) => setFollowupNote(e.target.value)}
                    placeholder="Se serve, scrivi qui cosa va ripreso, chi deve verificarlo o cosa manca per chiudere il punto."
                    rows={3}
                    disabled={isExpired}
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-emerald-400/40 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </label>

                <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-black/10 p-4">
                  <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
                    Cosa succede quando invii
                  </div>
                  <div className="text-sm leading-6 text-slate-300">
                    La risposta del reparto viene registrata subito e resa
                    disponibile al centro di controllo per il quadro HACCP unico
                    del giorno.
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs text-slate-500">
                    Il centro di controllo riceverà subito questa risposta HACCP
                    strutturata.
                  </div>

                  <button
                    type="submit"
                    disabled={submitDisabled}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-5 py-3 text-sm font-semibold text-emerald-100 hover:bg-emerald-500/15 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Send className={`h-4 w-4 ${sending ? "animate-pulse" : ""}`} />
                    {sending
                      ? "Invio in corso..."
                      : isSubmitted
                        ? "Aggiorna risposta HACCP"
                        : "Invia risposta HACCP"}
                  </button>
                </div>
              </form>
            </section>

            <div className="pt-1 text-center text-xs text-slate-500">
              Link operativo WePAX HACCP • pagina reparto dedicata
            </div>
          </div>
        ) : null}

        <div className="mt-8 text-center">
          <Link
            href="/"
            className="text-xs text-slate-500 hover:text-slate-300"
          >
            Chiudi
          </Link>
        </div>
      </div>
    </div>
  );
}