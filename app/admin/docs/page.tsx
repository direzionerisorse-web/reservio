"use client";

import { useEffect, useMemo, useRef, useState } from "react";

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[1]) : null;
}

type AIDocMeta = {
  chapter_id?: string;
  chapter_title?: string;
  chapter_order?: number;
  display_title?: string;
  status?: "ok" | "error";
  error_hint?: string | null;
  section_key?: string;
  source_files?: string[];
  generator?: string;
  generated_at?: string;
  [k: string]: any;
};

type DocRow = {
  id: number | string;
  title: string | null;
  section: string | null;
  content: string | null;
  tags: string[] | null;
  created_at: string | null;
  updated_at: string | null;
  restaurant_id: string | null;

  status?: "ok" | "error";
  error_hint?: string;

  meta?: AIDocMeta | null;
};

function toLocal(dt: string | null | undefined): string {
  if (!dt) return "";
  const t = new Date(dt).getTime();
  if (!Number.isFinite(t)) return "";
  try {
    return new Date(t).toLocaleString();
  } catch {
    return "";
  }
}

function safeSlice(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max) + "\n\n…(contenuto tagliato nel viewer, usa Copia per il testo completo)";
}

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

type DocScopeUi = "INTERNO" | "WEPAX";

function scopeLabel(d: DocRow): DocScopeUi {
  return d.restaurant_id ? "INTERNO" : "WEPAX";
}

function scopeUiName(s: DocScopeUi) {
  return s === "INTERNO" ? "Manuale interno" : "Manuale WePAX";
}

function isDocErrorHeuristic(d: DocRow): boolean {
  const c = (d.content || "").toLowerCase();
  const t = (d.title || "").toLowerCase();
  const s = (d.section || "").toLowerCase();
  const tag = Array.isArray(d.tags) ? d.tags.join(" ").toLowerCase() : "";
  return (
    c.includes("rate_limit") ||
    c.includes("rate limit") ||
    c.includes("429") ||
    c.includes("rate_limit_exceeded") ||
    (c.includes("errore") && c.includes("generazione")) ||
    t.includes("errore") ||
    s.includes("errore") ||
    tag.includes("error") ||
    tag.includes("rate")
  );
}

function docIsError(d: DocRow): boolean {
  const metaStatus = d.meta?.status;
  if (metaStatus === "error") return true;
  if (metaStatus === "ok") return false;

  if (d.status === "error") return true;
  if (d.status === "ok") return false;

  return isDocErrorHeuristic(d);
}

function normalizeTags(tags: string[] | null | undefined): string[] {
  if (!Array.isArray(tags)) return [];
  return tags
    .map((t) => String(t || "").trim())
    .filter(Boolean)
    .slice(0, 24);
}

function structuredChapterIdFromDoc(d: DocRow): string | null {
  const metaId = String(d.meta?.chapter_id || "").trim();
  if (metaId) return metaId;

  const topLevelId = String((d as any)?.chapter_id || "").trim();
  if (topLevelId) return topLevelId;

  const section = String(d.section || "").trim();
  if (section.toUpperCase().startsWith("AUTO:")) {
    const parsed = section.slice(5).trim();
    if (parsed) return parsed;
  }

  return null;
}

function chapterFromDoc(d: DocRow): string {
  if (structuredChapterIdFromDoc(d)) return "Manuale operativo";

  const s = String(d.section || "").trim();
  const t = String(d.title || "").trim();

  const pick = (x: string) => {
    const low = x.toLowerCase();
    if (low.includes("prenot")) return "Prenotazioni";
    if (low.includes("tavol") || low.includes("floor") || low.includes("table")) return "Tavoli / Sala";
    if (low.includes("cockpit") || low.includes("realtime") || low.includes("live")) return "Sala in tempo reale";
    if (low.includes("pos")) return "Cassa / POS";
    if (low.includes("settings") || low.includes("impost") || low.includes("wizard")) return "Impostazioni";
    if (low.includes("director") || low.includes("decision") || low.includes("cards")) return "Suggerimenti operativi";
    if (low.includes("telegram") || low.includes("whatsapp") || low.includes("notify") || low.includes("notific")) {
      return "Notifiche";
    }
    if (low.includes("analytics") || low.includes("snapshot") || low.includes("telemetry")) return "Riepiloghi";
    if (low.includes("docs") || low.includes("manual")) return "Manuale";
    return "";
  };

  return pick(s) || pick(t) || "Altro";
}

function displayTitle(d: DocRow): string {
  const metaDisplayTitle = String(d.meta?.display_title || "").trim();
  if (metaDisplayTitle) return metaDisplayTitle;

  const metaChapterTitle = String(d.meta?.chapter_title || "").trim();
  if (metaChapterTitle) return metaChapterTitle;

  const a = String(d.title || "").trim();
  if (a) return a;

  const sec = String(d.section || "").trim();
  if (sec) return sec;

  return "Senza titolo";
}

function shortTitle(d: DocRow): string {
  return displayTitle(d);
}

function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlightText(text: string, query: string): Array<{ t: string; hit: boolean }> {
  const q = query.trim();
  if (!q) return [{ t: text, hit: false }];
  const re = new RegExp(escapeRegExp(q), "ig");
  const out: Array<{ t: string; hit: boolean }> = [];
  let last = 0;
  let m: RegExpExecArray | null;

  while ((m = re.exec(text)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    if (start > last) out.push({ t: text.slice(last, start), hit: false });
    out.push({ t: text.slice(start, end), hit: true });
    last = end;
    if (re.lastIndex === m.index) re.lastIndex++;
  }
  if (last < text.length) out.push({ t: text.slice(last), hit: false });
  return out.length ? out : [{ t: text, hit: false }];
}

function cleanAssistantLikeText(input: string) {
  return String(input || "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/(^|\n)-\s+/g, "$1• ")
    .replace(/(^|\n)\*\s+/g, "$1• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function renderManualBlocks(content: string) {
  const lines = content.split("\n");
  const blocks: Array<
    | { kind: "h1" | "h2" | "h3"; text: string }
    | { kind: "p"; text: string }
    | { kind: "ul"; items: string[] }
    | { kind: "code"; text: string }
    | { kind: "hr" }
  > = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    if (line.trim().startsWith("```")) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim().startsWith("```")) i++;
      blocks.push({ kind: "code", text: buf.join("\n") });
      continue;
    }

    const l = line.trim();

    if (!l) {
      i++;
      continue;
    }

    if (l === "---" || l === "—" || l === "___") {
      blocks.push({ kind: "hr" });
      i++;
      continue;
    }

    if (l.startsWith("### ")) {
      blocks.push({ kind: "h3", text: l.replace(/^###\s+/, "") });
      i++;
      continue;
    }
    if (l.startsWith("## ")) {
      blocks.push({ kind: "h2", text: l.replace(/^##\s+/, "") });
      i++;
      continue;
    }
    if (l.startsWith("# ")) {
      blocks.push({ kind: "h1", text: l.replace(/^#\s+/, "") });
      i++;
      continue;
    }

    if (l.startsWith("- ") || l.startsWith("* ")) {
      const items: string[] = [];
      while (i < lines.length) {
        const li = lines[i].trim();
        if (!(li.startsWith("- ") || li.startsWith("* "))) break;
        items.push(li.replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push({ kind: "ul", items });
      continue;
    }

    const buf: string[] = [line];
    i++;
    while (i < lines.length && lines[i].trim() !== "") {
      const nx = lines[i].trim();
      if (nx.startsWith("```") || nx.startsWith("# ") || nx.startsWith("## ") || nx.startsWith("### ")) break;
      if (nx.startsWith("- ") || nx.startsWith("* ")) break;
      if (nx === "---" || nx === "—" || nx === "___") break;
      buf.push(lines[i]);
      i++;
    }
    blocks.push({ kind: "p", text: buf.join("\n") });
  }

  return blocks;
}

function stableKey(d: DocRow): string {
  const chapterId = structuredChapterIdFromDoc(d);
  if (chapterId) {
    const scopePart = d.restaurant_id ? `tenant:${d.restaurant_id}` : "global";
    return `AUTO:${scopePart}:${chapterId}`;
  }
  return `ID:${String(d.id)}`;
}

function chapterOrderOf(d: DocRow): number | null {
  const n = Number(d.meta?.chapter_order);
  if (Number.isFinite(n) && n > 0) return n;
  return null;
}

function compareDocsForIndex(a: DocRow, b: DocRow) {
  const ao = chapterOrderOf(a);
  const bo = chapterOrderOf(b);
  if (ao !== null || bo !== null) {
    if (ao === null) return 1;
    if (bo === null) return -1;
    if (ao !== bo) return ao - bo;

    const aTenant = a.restaurant_id ? 1 : 0;
    const bTenant = b.restaurant_id ? 1 : 0;
    if (aTenant !== bTenant) return bTenant - aTenant;

    const at = new Date(a.created_at || 0).getTime();
    const bt = new Date(b.created_at || 0).getTime();
    if (at !== bt) return bt - at;

    return stableKey(a).localeCompare(stableKey(b));
  }

  const aTenant = a.restaurant_id ? 1 : 0;
  const bTenant = b.restaurant_id ? 1 : 0;
  if (aTenant !== bTenant) return bTenant - aTenant;

  const at = new Date(a.created_at || 0).getTime();
  const bt = new Date(b.created_at || 0).getTime();
  if (at !== bt) return bt - at;

  return stableKey(a).localeCompare(stableKey(b));
}

function buildAskDocsContext(doc: DocRow | null) {
  if (!doc) {
    return {
      pathname: "/admin/docs",
      pageKey: "admin__docs",
      moduleKey: "docs",
      source: "docs",
      inputMode: "text",
    };
  }

  return {
    pathname: "/admin/docs",
    pageKey: "admin__docs",
    moduleKey: "docs",
    source: "docs",
    inputMode: "text",
    doc: {
      id: doc.id,
      title: displayTitle(doc),
      section: doc.section ?? null,
      tags: normalizeTags(doc.tags),
      excerpt: String(doc.content || "").slice(0, 1200),
    },
  };
}

function AskDocsModal(props: {
  open: boolean;
  onClose: () => void;
  defaultQuestion: string;
  doc: DocRow | null;
  restaurantId: string | null;
}) {
  const { open, onClose, defaultQuestion, doc, restaurantId } = props;

  const [q, setQ] = useState(defaultQuestion);
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<string>("");
  const [sources, setSources] = useState<
    Array<{ title: string; section: string; scope: "tenant" | "global"; version: number }>
  >([]);

  useEffect(() => {
    if (!open) return;
    setQ(defaultQuestion);
    setAnswer("");
    setSources([]);
  }, [open, defaultQuestion]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  const ask = async () => {
    const question = q.trim();
    if (!question) return;

    setLoading(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (restaurantId) {
        headers["x-tenant-id"] = restaurantId;
        headers["x-restaurant-id"] = restaurantId;
      }

      const res = await fetch("/api/ai/ask-docs", {
        method: "POST",
        headers,
        cache: "no-store",
        body: JSON.stringify({
          q: question,
          context: buildAskDocsContext(doc),
        }),
      });

      const json = await res.json().catch(() => ({}));
      setAnswer(cleanAssistantLikeText(String(json?.answer || "Nessuna risposta disponibile.")));
      setSources(Array.isArray(json?.sources) ? json.sources : []);
    } catch {
      setAnswer("Errore di rete. Riprova.");
      setSources([]);
    } finally {
      setLoading(false);
    }
  };

  const quicks = [
    {
      label: "5 passi",
      build: (base: string) => `${base}\n\nDammi 5 passi operativi chiari, con controlli finali.`,
    },
    {
      label: "Checklist",
      build: (base: string) => `${base}\n\nFammi una checklist rapida prima, durante e dopo.`,
    },
    {
      label: "Casi tipici",
      build: (base: string) => `${base}\n\nElenca 3 casi tipici e cosa fare, in modo pratico.`,
    },
  ];

  const openMainAssistant = () => {
    const question = q.trim();
    if (!question) return;

    try {
      window.dispatchEvent(
        new CustomEvent("wepax:assistant:ask", {
          detail: {
            prompt: question,
            autoSend: false,
            focus: true,
            open: true,
            source: "docs",
            doc: doc
              ? {
                  id: doc.id,
                  title: displayTitle(doc),
                  section: doc.section ?? null,
                  tags: normalizeTags(doc.tags),
                  excerpt: String(doc.content || "").slice(0, 1200),
                }
              : undefined,
          },
        }),
      );
    } catch {
      //
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 px-4 py-6 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={[
          "w-full max-w-4xl rounded-3xl border border-white/10 bg-slate-950/85 shadow-[0_0_60px_rgba(0,0,0,0.55)]",
          "max-h-[92vh] flex flex-col overflow-hidden",
        ].join(" ")}
      >
        <div className="shrink-0 border-b border-white/10 px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-100">Chiedi al manuale</div>
              <div className="mt-1 text-xs text-slate-400">
                Risposta breve, operativa e agganciata alla sezione selezionata.
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={openMainAssistant}
                disabled={loading || !q.trim()}
                className={[
                  "rounded-xl border px-3 py-2 text-xs transition",
                  loading || !q.trim()
                    ? "bg-white/[0.05] text-slate-500 border-white/10"
                    : "bg-white/[0.06] hover:bg-white/[0.10] text-slate-200 border-white/10",
                ].join(" ")}
                title="Apri l’assistente principale con questa domanda"
              >
                Apri Assistente
              </button>

              <button
                onClick={onClose}
                className="rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-xs text-slate-200 transition hover:bg-white/[0.10]"
              >
                Chiudi
              </button>
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="space-y-5 p-5 sm:p-6">
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
              <div>
                <div className="text-xs font-semibold text-slate-300">Domanda</div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Scrivila come la diresti in servizio: chiara, diretta, concreta.
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {quicks.map((b) => (
                  <button
                    key={b.label}
                    disabled={loading}
                    onClick={() => setQ((prev) => b.build((prev || "").trim() || defaultQuestion))}
                    className="rounded-2xl border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs text-slate-200 transition hover:bg-white/[0.10]"
                    title="Inserisci una richiesta rapida"
                  >
                    {b.label}
                  </button>
                ))}
              </div>

              <textarea
                value={q}
                onChange={(e) => setQ(e.target.value)}
                rows={7}
                className="mt-3 min-h-[220px] w-full resize-y rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-[15px] leading-relaxed text-slate-100 outline-none focus:ring-2 focus:ring-cyan-500/30 sm:min-h-[260px]"
                placeholder='Es: "Come assegno un tavolo e cosa devo controllare prima di confermare?"'
              />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  disabled={loading || !q.trim()}
                  onClick={ask}
                  className={[
                    "rounded-2xl px-4 py-2 text-sm font-semibold border border-white/10 transition",
                    loading || !q.trim()
                      ? "bg-white/[0.05] text-slate-400"
                      : "bg-gradient-to-r from-cyan-600 to-purple-600 text-white hover:opacity-95",
                  ].join(" ")}
                >
                  {loading ? "Sto preparando la risposta…" : "Chiedi"}
                </button>

                <button
                  disabled={loading}
                  onClick={() => {
                    setAnswer("");
                    setSources([]);
                  }}
                  className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2 text-sm text-slate-200 transition hover:bg-white/[0.10]"
                >
                  Pulisci
                </button>

                <div className="ml-auto text-[11px] text-slate-500">
                  Esempio utile: “Cosa controllo se un cliente è in ritardo?”
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
              <div className="mb-2 text-xs font-semibold text-slate-300">Risposta</div>
              {answer ? (
                <div className="whitespace-pre-wrap text-[15px] leading-relaxed text-slate-100">{answer}</div>
              ) : (
                <div className="text-sm text-slate-400">Qui comparirà una risposta operativa pronta da usare.</div>
              )}
            </div>

            {sources.length > 0 && (
              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
                <div className="mb-2 text-xs font-semibold text-slate-300">Fonti usate</div>
                <div className="space-y-2">
                  {sources.map((s, idx) => {
                    const uiScope: DocScopeUi = s.scope === "tenant" ? "INTERNO" : "WEPAX";
                    return (
                      <div
                        key={`${s.section}-${idx}`}
                        className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2"
                      >
                        <div className="text-xs font-semibold text-slate-200">
                          {s.title}{" "}
                          <span className="font-normal text-slate-400">
                            ({scopeUiName(uiScope)}, v{s.version})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">{s.section}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-white/10 bg-black/10 px-5 py-3 text-[11px] text-slate-500">
          Manuale operativo: risposte brevi, leggibili e verificabili.
        </div>
      </div>
    </div>
  );
}

export default function AdminDocsPage() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<null | "regen_all" | "regen_errors">(null);
  const [error, setError] = useState<string | null>(null);
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [scope, setScope] = useState<"both" | "tenant" | "global">("both");

  const [q, setQ] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const copyTimer = useRef<number | null>(null);

  const [showOnlyErrors, setShowOnlyErrors] = useState(false);
  const [tagFilter, setTagFilter] = useState<string>("");

  const [collapsedChapters, setCollapsedChapters] = useState<Record<string, boolean>>({});

  const [askOpen, setAskOpen] = useState(false);

  const restaurantId = useMemo(() => {
    return getCookie("active-restaurant-id") || getCookie("restaurant_id") || null;
  }, []);

  const load = async () => {
    setLoading(true);
    setError(null);

    try {
      const url =
        scope === "global"
          ? "/api/admin/docs?scope=global"
          : scope === "tenant"
            ? `/api/admin/docs?scope=tenant&restaurantId=${encodeURIComponent(restaurantId || "")}`
            : `/api/admin/docs?scope=both&restaurantId=${encodeURIComponent(restaurantId || "")}`;

      const res = await fetch(url, { cache: "no-store" });
      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.ok) {
        const msg = (json && (json.error || json.message)) || `HTTP ${res.status} ${res.statusText}`;
        throw new Error(String(msg));
      }

      const list = (json.docs || []) as DocRow[];
      setDocs(list);

      if (!selectedKey) {
        const firstOk = list.find((d) => !docIsError(d));
        const first = firstOk || list[0];
        setSelectedKey(first ? stableKey(first) : null);
      } else {
        const exists = list.some((d) => stableKey(d) === selectedKey);
        if (!exists) {
          const firstOk = list.find((d) => !docIsError(d));
          const first = firstOk || list[0];
          setSelectedKey(first ? stableKey(first) : null);
        }
      }
    } catch (e: any) {
      setError(String(e?.message || e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const d of docs) for (const t of normalizeTags(d.tags)) set.add(t);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [docs]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const tag = tagFilter.trim().toLowerCase();

    const hasStructuredDocs = docs.some((d) => !!structuredChapterIdFromDoc(d));

    return docs.filter((d) => {
      const structuredChapterId = structuredChapterIdFromDoc(d);

      if (hasStructuredDocs && !structuredChapterId && d.restaurant_id) return false;

      if (showOnlyErrors && !docIsError(d)) return false;

      if (tag) {
        const tags = normalizeTags(d.tags).map((x) => x.toLowerCase());
        if (!tags.includes(tag)) return false;
      }

      if (!s) return true;
      const hay = `${d.title || ""}\n${d.section || ""}\n${d.content || ""}`.toLowerCase();
      return hay.includes(s);
    });
  }, [docs, q, showOnlyErrors, tagFilter]);

  const sorted = useMemo(() => {
    return filtered.slice().sort(compareDocsForIndex);
  }, [filtered]);

  const selected = useMemo(() => {
    if (!selectedKey) return null;
    return sorted.find((d) => stableKey(d) === selectedKey) || docs.find((d) => stableKey(d) === selectedKey) || null;
  }, [docs, sorted, selectedKey]);

  const askDefaultQuestion = useMemo(() => {
    const title = selected ? displayTitle(selected) : "questa sezione";
    const sec = selected?.section ? ` (${selected.section})` : "";
    return `Spiegami come usare "${title}"${sec}. Dammi istruzioni pratiche, cosa controllare e una mini checklist finale.`;
  }, [selected]);

  const counts = useMemo(() => {
    const total = filtered.length;
    const errors = filtered.filter(docIsError).length;
    const tenant = filtered.filter((d) => !!d.restaurant_id).length;
    const global = filtered.filter((d) => !d.restaurant_id).length;
    return { total, errors, tenant, global };
  }, [filtered]);

  const grouped = useMemo(() => {
    const map: Record<string, DocRow[]> = {};
    for (const d of sorted) {
      const ch = chapterFromDoc(d);
      if (!map[ch]) map[ch] = [];
      map[ch].push(d);
    }
    const order = Object.keys(map).sort((a, b) => {
      const prio = (x: string) => {
        if (x === "Prenotazioni") return 1;
        if (x === "Tavoli / Sala") return 2;
        if (x === "Sala in tempo reale") return 3;
        if (x === "Cassa / POS") return 4;
        if (x === "Impostazioni") return 5;
        if (x === "Suggerimenti operativi") return 6;
        if (x === "Notifiche") return 7;
        if (x === "Riepiloghi") return 8;
        if (x === "Manuale") return 9;
        if (x === "Manuale operativo") return 10;
        if (x === "Altro") return 99;
        return 50;
      };
      return prio(a) - prio(b) || a.localeCompare(b);
    });

    for (const k of Object.keys(map)) {
      map[k].sort(compareDocsForIndex);
    }

    return { order, map };
  }, [sorted]);

  const nav = useMemo(() => {
    if (!selected) return { prev: null as DocRow | null, next: null as DocRow | null };
    const list = sorted;
    const idx = list.findIndex((d) => stableKey(d) === stableKey(selected));
    const prev = idx > 0 ? list[idx - 1] : null;
    const next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;
    return { prev, next };
  }, [sorted, selected]);

  const regen = async (mode: "regen_all" | "regen_errors") => {
    setBusy(mode);
    setError(null);

    try {
      const isTenantMode = scope === "tenant" || scope === "both";
      const canTenant = !!restaurantId;

      let baseUrl = "/api/docs-sync";
      if (isTenantMode && canTenant) {
        baseUrl = `/api/docs-sync?restaurantId=${encodeURIComponent(restaurantId)}`;
      } else if (scope === "tenant" && !restaurantId) {
        throw new Error("Ristorante non selezionato.");
      }

      const batchLimit = 1;
      let done = false;
      let safety = 0;
      let offset = 0;

      while (!done) {
        const glue = baseUrl.includes("?") ? "&" : "?";
        const url = `${baseUrl}${glue}offset=${offset}&limit=${batchLimit}`;

        await new Promise((resolve) => setTimeout(resolve, 3000));

        const res = await fetch(url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-wpx-manual": "1",
            ...(restaurantId
              ? {
                  "x-tenant-id": restaurantId,
                  "x-restaurant-id": restaurantId,
                }
              : {}),
          },
          body: JSON.stringify({
            mode,
          }),
        });

        const json = await res.json().catch(() => null);

        if (!res.ok || !json?.ok) {
          const msg =
            (json && (json.error || json.message)) ||
            `HTTP ${res.status} ${res.statusText}`;
          throw new Error(String(msg));
        }

        const batchDone = !!json?.batch_done;
        const nextOffset =
          typeof json?.next_offset === "number" ? json.next_offset : null;

        done = batchDone || nextOffset === null;

        if (!done && nextOffset !== null) {
          offset = nextOffset;
        }

        safety += 1;
        if (safety > 40) {
          throw new Error("Aggiornamento manuale interrotto per sicurezza.");
        }
      }

      await load();
    } catch (e: any) {
      setError(String(e?.message || e));
    } finally {
      setBusy(null);
    }
  };

  const onCopy = async () => {
    const text = selected?.content || "";
    if (!text) return;

    const ok = await copyToClipboard(text);
    if (!ok) {
      setCopied("Copia non riuscita.");
      return;
    }
    setCopied("Copiato ✅");
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(null), 1500);
  };

  const onSelect = (key: string) => setSelectedKey(key);

  const toggleChapter = (ch: string) => {
    setCollapsedChapters((prev) => ({ ...prev, [ch]: !prev[ch] }));
  };

  const topBarTone =
    "bg-slate-950/70 backdrop-blur-xl border-b border-white/10 shadow-[0_10px_40px_rgba(0,0,0,0.35)]";

  const restaurantUi = restaurantId ? "Ristorante selezionato" : "Ristorante non selezionato";

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className={`sticky top-0 z-30 ${topBarTone}`}>
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl border border-white/10 bg-white/10">
                  📚
                </span>
                <div className="min-w-0">
                  <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">Manuale operativo</h1>
                  <p className="truncate text-xs text-white/55 sm:text-sm">
                    Manuale WePAX + manuale interno del ristorante.
                  </p>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-white/45">
                <span className="rounded-xl border border-white/10 bg-white/5 px-2 py-1">{restaurantUi}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <KPIChip label="Totale" value={counts.total} tone="slate" />
              <KPIChip label="Interno" value={counts.tenant} tone="cyan" />
              <KPIChip label="WePAX" value={counts.global} tone="slate" />
              <KPIChip label="Da sistemare" value={counts.errors} tone={counts.errors ? "rose" : "emerald"} />

              <div className="mx-1 hidden h-8 w-px bg-white/10 sm:block" />

              <button
                onClick={load}
                disabled={loading || !!busy}
                className={[
                  "rounded-2xl border px-4 py-2 text-sm transition",
                  loading || busy
                    ? "opacity-60 cursor-not-allowed bg-white/5 border-white/10"
                    : "bg-white/10 hover:bg-white/15 border-white/15",
                ].join(" ")}
              >
                Aggiorna
              </button>

              <button
                onClick={() => regen("regen_all")}
                disabled={loading || !!busy}
                className={[
                  "rounded-2xl px-4 py-2 text-sm transition",
                  loading || busy ? "opacity-60 cursor-not-allowed bg-emerald-600/40" : "bg-emerald-600 hover:bg-emerald-500",
                ].join(" ")}
                title="Aggiorna il manuale"
              >
                {busy === "regen_all" ? "Aggiorno…" : "Aggiorna manuale"}
              </button>

              <button
                onClick={() => regen("regen_errors")}
                disabled={loading || !!busy || counts.errors === 0}
                className={[
                  "rounded-2xl px-4 py-2 text-sm transition",
                  loading || busy || counts.errors === 0
                    ? "opacity-60 cursor-not-allowed bg-rose-600/30"
                    : "bg-rose-600 hover:bg-rose-500",
                ].join(" ")}
                title="Riprova le sezioni non riuscite"
              >
                {busy === "regen_errors" ? "Riprovo…" : `Riprova sezioni (${counts.errors})`}
              </button>

              <button
                onClick={() => setAskOpen(true)}
                disabled={!selected}
                className={[
                  "rounded-2xl border px-4 py-2 text-sm transition",
                  !selected
                    ? "opacity-60 cursor-not-allowed bg-white/5 border-white/10 text-white/55"
                    : "bg-gradient-to-r from-cyan-600 to-purple-600 border-white/10 text-white hover:opacity-95",
                ].join(" ")}
                title="Chiedi all’assistente sulla sezione selezionata"
              >
                Chiedi all’Assistente
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Toggle label="Tutti" active={scope === "both"} onClick={() => setScope("both")} />
              <Toggle label="Interno" active={scope === "tenant"} onClick={() => setScope("tenant")} />
              <Toggle label="WePAX" active={scope === "global"} onClick={() => setScope("global")} />

              <span className="mx-1 hidden h-8 w-px bg-white/10 sm:block" />

              <button
                onClick={() => setShowOnlyErrors((v) => !v)}
                className={[
                  "rounded-2xl border px-3 py-2 text-sm transition",
                  showOnlyErrors
                    ? "bg-rose-500/15 border-rose-400/30 text-rose-200"
                    : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10 hover:text-white",
                ].join(" ")}
                title="Mostra solo sezioni da sistemare"
              >
                {showOnlyErrors ? "Da sistemare: ON" : "Da sistemare: OFF"}
              </button>

              <div className="hidden sm:block">
                <select
                  value={tagFilter}
                  onChange={(e) => setTagFilter(e.target.value)}
                  className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-white/20"
                  title="Filtro per argomento"
                >
                  <option value="">Argomenti: tutti</option>
                  {allTags.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-[28rem]">
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Cerca nel manuale…"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 py-2 pl-10 pr-4 outline-none focus:border-white/20"
                />
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40">⌕</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {loading ? (
          <div className="rounded-3xl border border-white/10 bg-white/5 p-5">Carico manuale…</div>
        ) : error ? (
          <div className="rounded-3xl border border-rose-400/40 bg-rose-950/30 p-5 text-rose-200">⚠️ {error}</div>
        ) : sorted.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-white/5 p-5 text-white/70">Nessun contenuto trovato.</div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <aside className="overflow-hidden rounded-3xl border border-white/10 bg-white/5 lg:col-span-4">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <div className="text-sm font-semibold">Indice</div>
                <div className="text-xs text-white/50">{sorted.length} voci</div>
              </div>

              <div className="max-h-[72vh] overflow-auto">
                {grouped.order.map((ch) => {
                  const items = grouped.map[ch] || [];
                  const isCollapsed = !!collapsedChapters[ch];
                  const hasErrors = items.some((d) => docIsError(d));

                  return (
                    <div key={ch} className="border-b border-white/10">
                      <button
                        onClick={() => toggleChapter(ch)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 transition hover:bg-white/5"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="text-white/60">{isCollapsed ? "▸" : "▾"}</span>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold">{ch}</div>
                            <div className="text-[11px] text-white/45">{items.length} sezioni</div>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {hasErrors ? <Badge tone="rose">DA SISTEMARE</Badge> : <Badge tone="emerald">OK</Badge>}
                        </div>
                      </button>

                      {!isCollapsed ? (
                        <div className="pb-2">
                          {items.map((d) => {
                            const key = stableKey(d);
                            const active = selectedKey && selectedKey === key;
                            const err = docIsError(d);
                            const sc = scopeLabel(d);
                            const tags = normalizeTags(d.tags);

                            return (
                              <button
                                key={key}
                                onClick={() => onSelect(key)}
                                className={["w-full px-4 py-3 text-left transition", active ? "bg-white/10" : "hover:bg-white/5"].join(" ")}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <div className="truncate text-sm font-semibold">{shortTitle(d)}</div>
                                    <div className="truncate text-xs text-white/50">{d.section || "Senza sezione"}</div>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-2">
                                    <Badge tone={sc === "INTERNO" ? "cyan" : "slate"}>{scopeUiName(sc)}</Badge>
                                    <Badge tone={err ? "rose" : "emerald"}>{err ? "DA SISTEMARE" : "OK"}</Badge>
                                  </div>
                                </div>

                                <div className="mt-2 flex items-center justify-between gap-2">
                                  <div className="text-[11px] text-white/40">{toLocal(d.created_at)}</div>
                                  {tags.length ? (
                                    <div className="flex flex-wrap justify-end gap-1">
                                      {tags.slice(0, 3).map((t) => (
                                        <span
                                          key={t}
                                          className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-white/55"
                                        >
                                          {t}
                                        </span>
                                      ))}
                                    </div>
                                  ) : null}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </aside>

            <section className="overflow-hidden rounded-3xl border border-white/10 bg-white/5 lg:col-span-8">
              <div className="flex flex-col gap-2 border-b border-white/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{selected ? displayTitle(selected) : "Seleziona una sezione"}</div>
                  <div className="truncate text-xs text-white/50">{selected?.section || ""}</div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selected ? (
                    <>
                      <Badge tone={scopeLabel(selected) === "INTERNO" ? "cyan" : "slate"}>
                        {scopeUiName(scopeLabel(selected))}
                      </Badge>
                      <Badge tone={docIsError(selected) ? "rose" : "emerald"}>
                        {docIsError(selected) ? "DA SISTEMARE" : "OK"}
                      </Badge>
                      <span className="text-xs text-white/40">{toLocal(selected.created_at)}</span>
                    </>
                  ) : null}

                  <button
                    onClick={onCopy}
                    disabled={!selected?.content}
                    className={[
                      "rounded-2xl border px-3 py-2 text-sm transition",
                      selected?.content
                        ? "bg-white/10 border-white/15 hover:bg-white/15"
                        : "opacity-60 cursor-not-allowed bg-white/5 border-white/10",
                    ].join(" ")}
                    title="Copia"
                  >
                    Copia
                  </button>
                </div>
              </div>

              {copied ? (
                <div className="border-b border-white/10 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200">{copied}</div>
              ) : null}

              <Viewer doc={selected} query={q} prev={nav.prev} next={nav.next} onSelect={onSelect} />
            </section>
          </div>
        )}
      </div>

      <AskDocsModal
        open={askOpen}
        onClose={() => setAskOpen(false)}
        defaultQuestion={askDefaultQuestion}
        doc={selected}
        restaurantId={restaurantId}
      />
    </div>
  );
}

function Viewer({
  doc,
  query,
  prev,
  next,
  onSelect,
}: {
  doc: DocRow | null;
  query: string;
  prev: DocRow | null;
  next: DocRow | null;
  onSelect: (key: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const raw = doc?.content || "";
  const err = doc ? docIsError(doc) : false;

  useEffect(() => {
    setExpanded(false);
  }, [doc?.id]);

  const isLong = raw.length > 14000;

  const effectiveRaw = useMemo(() => {
    return isLong ? (expanded ? raw : safeSlice(raw, 14000)) : raw;
  }, [raw, isLong, expanded]);

  const blocks = useMemo(() => renderManualBlocks(effectiveRaw), [effectiveRaw]);

  if (!doc) {
    return <div className="p-6 text-white/70">Seleziona una sezione dall’indice.</div>;
  }

  return (
    <div className="p-4 sm:p-6">
      {err ? (
        <div className="mb-4 rounded-3xl border border-rose-400/40 bg-rose-950/25 p-4 text-rose-200">
          <div className="text-sm font-semibold">Sezione da sistemare</div>
          <div className="mt-1 text-xs text-rose-200/80">
            Questa sezione non è stata completata. Usa il pulsante in alto per riprovare la generazione.
          </div>
        </div>
      ) : null}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs text-white/50">
          {Array.isArray(doc.tags) && doc.tags.length ? (
            <span className="rounded-xl border border-white/10 bg-white/5 px-2 py-1">
              {normalizeTags(doc.tags).slice(0, 6).join(" • ")}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => prev && onSelect(stableKey(prev))}
            disabled={!prev}
            className={[
              "rounded-2xl border px-3 py-2 text-sm transition",
              prev ? "bg-white/10 border-white/15 hover:bg-white/15" : "opacity-60 cursor-not-allowed bg-white/5 border-white/10",
            ].join(" ")}
            title="Sezione precedente"
          >
            ← Precedente
          </button>

          <button
            onClick={() => next && onSelect(stableKey(next))}
            disabled={!next}
            className={[
              "rounded-2xl border px-3 py-2 text-sm transition",
              next ? "bg-white/10 border-white/15 hover:bg-white/15" : "opacity-60 cursor-not-allowed bg-white/5 border-white/10",
            ].join(" ")}
            title="Sezione successiva"
          >
            Successiva →
          </button>

          {isLong ? (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-sm transition hover:bg-white/15"
            >
              {expanded ? "Comprimi" : "Espandi"}
            </button>
          ) : null}
        </div>
      </div>

      <div className="rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.03] p-4 shadow-[0_0_40px_rgba(56,189,248,0.06)] sm:p-6">
        <ManualRenderer blocks={blocks} query={query} />
      </div>
    </div>
  );
}

function ManualRenderer({ blocks, query }: { blocks: ReturnType<typeof renderManualBlocks>; query: string }) {
  return (
    <div className="prose prose-invert max-w-none">
      {blocks.map((b, idx) => {
        if (b.kind === "hr") {
          return <div key={idx} className="my-6 h-px bg-white/10" />;
        }

        if (b.kind === "h1") {
          return (
            <h2 key={idx} className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
              <Highlighted text={b.text} query={query} />
            </h2>
          );
        }
        if (b.kind === "h2") {
          return (
            <h3 key={idx} className="mt-6 text-lg font-semibold text-white sm:text-xl">
              <Highlighted text={b.text} query={query} />
            </h3>
          );
        }
        if (b.kind === "h3") {
          return (
            <h4 key={idx} className="mt-5 text-base font-semibold text-white/95 sm:text-lg">
              <Highlighted text={b.text} query={query} />
            </h4>
          );
        }
        if (b.kind === "ul") {
          return (
            <ul key={idx} className="mt-3 list-disc space-y-2 pl-5 text-white/85">
              {b.items.map((it, j) => (
                <li key={j} className="leading-relaxed">
                  <Highlighted text={it} query={query} />
                </li>
              ))}
            </ul>
          );
        }
        if (b.kind === "code") {
          return (
            <pre
              key={idx}
              className="mt-4 overflow-auto rounded-2xl border border-white/10 bg-black/40 p-4 text-[12px] leading-relaxed text-white/80"
            >
              <code>{b.text}</code>
            </pre>
          );
        }

        return (
          <p key={idx} className="mt-3 whitespace-pre-wrap leading-relaxed text-white/85">
            <Highlighted text={b.text} query={query} />
          </p>
        );
      })}
    </div>
  );
}

function Highlighted({ text, query }: { text: string; query: string }) {
  const parts = useMemo(() => highlightText(text, query), [text, query]);
  return (
    <>
      {parts.map((p, i) =>
        p.hit ? (
          <mark key={i} className="rounded-md border border-cyan-300/30 bg-cyan-400/20 px-1 py-0.5 text-cyan-100">
            {p.t}
          </mark>
        ) : (
          <span key={i}>{p.t}</span>
        ),
      )}
    </>
  );
}

function Toggle(props: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={props.onClick}
      className={[
        "rounded-2xl border px-3 py-2 text-sm transition",
        props.active ? "bg-white/10 border-white/20 text-white" : "bg-transparent border-white/10 text-white/70 hover:bg-white/5 hover:text-white",
      ].join(" ")}
    >
      {props.label}
    </button>
  );
}

function Badge(props: { children: any; tone: "emerald" | "rose" | "cyan" | "slate" }) {
  const cls =
    props.tone === "emerald"
      ? "bg-emerald-500/15 text-emerald-200 border-emerald-400/30"
      : props.tone === "rose"
        ? "bg-rose-500/15 text-rose-200 border-rose-400/30"
        : props.tone === "cyan"
          ? "bg-cyan-500/15 text-cyan-200 border-cyan-400/30"
          : "bg-white/10 text-white/70 border-white/15";

  return <span className={["rounded-xl border px-2 py-1 text-[11px]", cls].join(" ")}>{props.children}</span>;
}

function KPIChip(props: { label: string; value: number; tone: "emerald" | "rose" | "cyan" | "slate" }) {
  const cls =
    props.tone === "emerald"
      ? "bg-emerald-500/10 border-emerald-400/20 text-emerald-200"
      : props.tone === "rose"
        ? "bg-rose-500/10 border-rose-400/20 text-rose-200"
        : props.tone === "cyan"
          ? "bg-cyan-500/10 border-cyan-400/20 text-cyan-200"
          : "bg-white/5 border-white/10 text-white/70";

  return (
    <div className={["inline-flex items-center gap-2 rounded-2xl border px-3 py-2", cls].join(" ")}>
      <span className="text-[11px] uppercase tracking-wide opacity-80">{props.label}</span>
      <span className="text-sm font-semibold">{props.value}</span>
    </div>
  );
}