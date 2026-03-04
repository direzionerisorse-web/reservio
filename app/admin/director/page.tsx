// app/admin/director/page.tsx
// Centro di controllo (Enterprise 2030) — tenant-first via existing API routes.
// Server Component: fetches using cookies, fail-closed, no client-side supabase.

import { cookies, headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

type DirectorCardStatus =
  | "open"
  | "ack"
  | "todo"
  | "pending"
  | "done"
  | "dismissed"
  | "closed"
  | "archived"
  | string;

type DirectorCardSeverity = "info" | "warn" | "critical" | string;

type DirectorCard = {
  id: string;
  restaurant_id?: string | null;
  title?: string | null;
  summary?: string | null;
  message?: string | null;
  status?: DirectorCardStatus | null;
  severity?: DirectorCardSeverity | null;
  priority?: number | null;
  priority_score?: number | null;
  related_date?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  dedup_key?: string | null;
  fingerprint?: string | null;
  evidence?: unknown[] | null;
  cta?: unknown[] | null;
};

// Next.js 15.5.x (.next/types) expects searchParams to be Promise<any> | undefined
type DirectorSearchParams = {
  card?: string;
  q?: string;
  status?: string;
  severity?: string;
  view?: string; // ✅ preset vista (es: "watch")
  ok?: string;
  err?: string;
};

type DirectorPageProps = {
  searchParams?: Promise<DirectorSearchParams>;
};

function safeStr(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function asArray<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

function fmtDateTimeIT(iso: string | null | undefined): string {
  const s = safeStr(iso);
  if (!s) return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  try {
    return new Intl.DateTimeFormat("it-IT", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return d.toISOString();
  }
}

function labelStatus(raw: string): string {
  const v = (raw || "").toLowerCase();
  if (v === "open") return "Nuovo";
  if (v === "todo") return "Preso in carico";
  if (v === "pending") return "In attesa";
  if (v === "done") return "Risolto";
  if (v === "closed") return "Chiuso";
  if (v === "archived") return "Archiviato";
  if (!v || v === "—") return "—";
  return raw;
}

function labelPriority(raw: string): string {
  const v = (raw || "").toLowerCase();
  if (v === "critical") return "Urgente";
  if (v === "warn" || v === "warning") return "Attenzione";
  if (v === "info") return "Info";
  if (!v || v === "—") return "—";
  return raw;
}

function badgeClass(kind: "status" | "severity", value: string): string {
  const v = value.toLowerCase();

  if (kind === "severity") {
    if (v === "critical") return "bg-red-500/15 text-red-200 ring-1 ring-red-500/30";
    if (v === "warn" || v === "warning")
      return "bg-yellow-500/15 text-yellow-100 ring-1 ring-yellow-500/30";
    if (v === "info") return "bg-sky-500/15 text-sky-100 ring-1 ring-sky-500/30";
    return "bg-zinc-500/15 text-zinc-200 ring-1 ring-zinc-500/30";
  }

  // status
  if (v === "open") return "bg-emerald-500/15 text-emerald-100 ring-1 ring-emerald-500/30";
  if (v === "ack") return "bg-blue-500/15 text-blue-100 ring-1 ring-blue-500/30";
  if (v === "todo") return "bg-violet-500/15 text-violet-100 ring-1 ring-violet-500/30";
  if (v === "pending") return "bg-yellow-500/15 text-yellow-100 ring-1 ring-yellow-500/30";
  if (v === "done") return "bg-slate-500/15 text-slate-100 ring-1 ring-slate-500/30";
  if (v === "dismissed") return "bg-zinc-600/15 text-zinc-200 ring-1 ring-zinc-500/30";
  if (v === "closed") return "bg-slate-500/15 text-slate-100 ring-1 ring-slate-500/30";
  if (v === "archived") return "bg-zinc-500/15 text-zinc-200 ring-1 ring-zinc-500/30";
  return "bg-zinc-500/15 text-zinc-200 ring-1 ring-zinc-500/30";
}

function buildOriginFromHeaders(h: Headers): string {
  const proto = h.get("x-forwarded-proto") || "http";
  const host = h.get("x-forwarded-host") || h.get("host");
  if (host) return `${proto}://${host}`;
  return "http://localhost:3000";
}

async function fetchJSON<T>(
  origin: string,
  cookieHeader: string,
  path: string
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const url = path.startsWith("http://") || path.startsWith("https://") ? path : `${origin}${path}`;

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: cookieHeader ? { cookie: cookieHeader } : undefined,
      cache: "no-store",
    });

    const status = res.status;
    const text = await res.text();

    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    if (!res.ok) {
      const msg =
        (json &&
        typeof json === "object" &&
        json !== null &&
        "error" in json &&
        typeof (json as any).error === "string"
          ? (json as any).error
          : `HTTP ${status}`) || `HTTP ${status}`;
      return { ok: false, status, error: msg };
    }

    if (json && typeof json === "object" && "data" in (json as any)) {
      return { ok: true, data: (json as any).data as T };
    }
    return { ok: true, data: json as T };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return { ok: false, status: 0, error: msg };
  }
}

async function patchCardStatus(
  origin: string,
  cookieHeader: string,
  cardId: string,
  status: "todo" | "done" | "archived"
): Promise<{ ok: true } | { ok: false; error: string }> {
  const url = `${origin}/api/director/cards/${encodeURIComponent(cardId)}`;

  try {
    const res = await fetch(url, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        ...(cookieHeader ? { cookie: cookieHeader } : {}),
      },
      cache: "no-store",
      body: JSON.stringify({ status }),
    });

    if (!res.ok) {
      const text = await res.text();
      let msg = `Operazione non riuscita (codice ${res.status})`;
      try {
        const j = text ? JSON.parse(text) : null;
        if (j && typeof j === "object" && "error" in (j as any) && typeof (j as any).error === "string") {
          msg = (j as any).error;
        }
      } catch {
        // ignore
      }
      return { ok: false, error: msg };
    }

    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Operazione non riuscita";
    return { ok: false, error: msg };
  }
}

function CardRow({ c, selectedId }: { c: DirectorCard; selectedId: string }) {
  const id = safeStr(c.id);
  const title = safeStr(c.title) || "Segnalazione";
  const summary = safeStr(c.summary) || safeStr(c.message);
  const statusRaw = safeStr(c.status) || "—";
  const severityRaw = safeStr(c.severity) || "—";
  const statusLabel = labelStatus(statusRaw);
  const severityLabel = labelPriority(severityRaw);
  const createdAt = fmtDateTimeIT(c.created_at);

  const selected = selectedId && selectedId === id;

  return (
    <Link
      href={`/admin/director?card=${encodeURIComponent(id)}`}
      className={[
        "block rounded-2xl border px-4 py-3 transition",
        "border-white/10 bg-white/5 hover:bg-white/7",
        selected ? "ring-2 ring-white/20" : "",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-white">{title}</div>
          <div className="mt-1 line-clamp-2 text-xs text-white/70">{summary || "—"}</div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <span
              className={[
                "rounded-full px-2 py-0.5 text-[11px] font-medium",
                badgeClass("severity", severityRaw),
              ].join(" ")}
            >
              {severityLabel}
            </span>
            <span
              className={[
                "rounded-full px-2 py-0.5 text-[11px] font-medium",
                badgeClass("status", statusRaw),
              ].join(" ")}
            >
              {statusLabel}
            </span>
          </div>
          <div className="text-[11px] text-white/50">{createdAt}</div>
        </div>
      </div>
    </Link>
  );
}

function JsonBlock({ value }: { value: unknown }) {
  const s = (() => {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  })();

  return (
    <pre className="mt-2 overflow-auto rounded-2xl border border-white/10 bg-black/30 p-3 text-[12px] leading-5 text-white/75">
      {s}
    </pre>
  );
}

export default async function DirectorPage({ searchParams }: DirectorPageProps) {
  const sp = searchParams ? await searchParams : undefined;

  const ckStore = await cookies();
  const cookieHeader = ckStore.toString();

  const h = await headers();
  const origin = buildOriginFromHeaders(h);

  const selectedId = safeStr(sp?.card);
  const q = safeStr(sp?.q).trim();
  const statusFilter = safeStr(sp?.status).trim();
  const severityFilter = safeStr(sp?.severity).trim();
  const view = safeStr(sp?.view).trim().toLowerCase(); // ✅ preset

  async function actionSetStatus(formData: FormData) {
    "use server";
    const cardId = safeStr(formData.get("card_id")).trim();
    const next = safeStr(formData.get("next_status")).trim() as "todo" | "done" | "archived";
    if (!cardId || (next !== "todo" && next !== "done" && next !== "archived")) {
      redirect("/admin/director");
    }

    const ckS = await cookies();
    const ckH = ckS.toString();
    const hh = await headers();
    const org = buildOriginFromHeaders(hh);

    const r = await patchCardStatus(org, ckH, cardId, next);

    if (!r.ok) {
      const url = `/admin/director?card=${encodeURIComponent(cardId)}&err=${encodeURIComponent(r.error)}`;
      redirect(url);
    }

    redirect(`/admin/director?card=${encodeURIComponent(cardId)}&ok=1`);
  }

  const okMsg = safeStr(sp?.ok);
  const errMsg = safeStr(sp?.err);

  const listRes = await fetchJSON<DirectorCard[]>(origin, cookieHeader, `/api/director/cards`);
  const cards = listRes.ok ? asArray<DirectorCard>(listRes.data) : [];

  const filtered = cards.filter((c) => {
    const title = (safeStr(c.title) || "").toLowerCase();
    const sum = (safeStr(c.summary) || safeStr(c.message) || "").toLowerCase();
    const st = (safeStr(c.status) || "").toLowerCase();
    const sev = (safeStr(c.severity) || "").toLowerCase();

    // ✅ Vista "Da vedere" (coerente col badge): Nuovo OR Urgente
    // - Nuovo = status=open
    // - Urgente = severity=critical
    if (view === "watch") {
      const isNew = st === "open";
      const isUrgent = sev === "critical";
      if (!isNew && !isUrgent) return false;
    } else {
      // ✅ filtri classici (combinati = AND)
      if (statusFilter && st !== statusFilter.toLowerCase()) return false;
      if (severityFilter && sev !== severityFilter.toLowerCase()) return false;
    }

    if (q) {
      const qq = q.toLowerCase();
      if (!title.includes(qq) && !sum.includes(qq) && !safeStr(c.id).toLowerCase().includes(qq)) return false;
    }
    return true;
  });

  const detailRes = selectedId
    ? await fetchJSON<DirectorCard>(origin, cookieHeader, `/api/director/cards/${encodeURIComponent(selectedId)}`)
    : null;
  const selected = detailRes && detailRes.ok ? (detailRes.data as DirectorCard) : null;

  const filtersAreCombined = view !== "watch" && !!statusFilter && !!severityFilter;

  const selectCls =
    "rounded-xl border border-white/20 bg-zinc-900/70 px-3 py-2 text-sm text-white outline-none " +
    "focus:border-white/35 focus:bg-zinc-900/90";

  const inputCls =
    "col-span-1 rounded-xl border border-white/20 bg-zinc-900/60 px-3 py-2 text-sm text-white " +
    "placeholder:text-white/50 outline-none focus:border-white/35 focus:bg-zinc-900/85 sm:col-span-3";

  const buttonCls =
    "rounded-xl border border-white/15 bg-white/12 px-3 py-2 text-sm font-medium text-white hover:bg-white/18";

  return (
    <div className="min-h-[calc(100vh-0px)] bg-zinc-950 text-white">
      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="flex flex-col gap-2">
          <div className="text-xl font-semibold tracking-tight">Centro Direzione</div>
          <div className="text-sm text-white/60">
            Segnalazioni operative generate automaticamente, ordinate e tracciate.
          </div>
        </div>

        {okMsg ? (
          <div className="mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-100">
            Aggiornamento salvato.
          </div>
        ) : null}

        {errMsg ? (
          <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-100">
            Operazione non riuscita: <span className="text-red-100/80">{errMsg}</span>
          </div>
        ) : null}

        {!listRes.ok ? (
          <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-100">
            <div className="font-semibold">Impossibile caricare le segnalazioni</div>
            <div className="mt-1 text-red-100/80">
              {listRes.status ? `Codice ${listRes.status}: ` : ""}
              {listRes.error}
            </div>
          </div>
        ) : null}

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[420px_1fr]">
          {/* LEFT: list */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-semibold">Elenco</div>
              <div className="text-xs text-white/60">
                {filtered.length} / {cards.length}
              </div>
            </div>

            <form className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3" action="/admin/director" method="get">
              <input
                name="q"
                defaultValue={q}
                placeholder="Cerca..."
                className={inputCls}
              />

              {/* ✅ Preset "Da vedere" (coerente col badge) */}
              <select
                name="view"
                defaultValue={view}
                className={selectCls}
                title="Vista rapida"
              >
                <option value="">Vista: normale</option>
                <option value="watch">Da vedere (Nuovo + Urgente)</option>
              </select>

              <select
                name="status"
                defaultValue={statusFilter}
                className={selectCls}
                disabled={view === "watch"}
                title={view === "watch" ? "Disattivato: usa 'Da vedere'" : "Filtra per stato"}
              >
                <option value="">Stato: tutti</option>
                <option value="open">Nuovo</option>
                <option value="todo">Preso in carico</option>
                <option value="pending">In attesa</option>
                <option value="done">Risolto</option>
                <option value="closed">Chiuso</option>
                <option value="archived">Archiviato</option>
              </select>

              <select
                name="severity"
                defaultValue={severityFilter}
                className={selectCls}
                disabled={view === "watch"}
                title={view === "watch" ? "Disattivato: usa 'Da vedere'" : "Filtra per priorità"}
              >
                <option value="">Priorità: tutte</option>
                <option value="critical">Urgente</option>
                <option value="warn">Attenzione</option>
                <option value="info">Info</option>
              </select>

              <button type="submit" className={buttonCls}>
                Applica
              </button>
            </form>

            {filtersAreCombined ? (
              <div className="mt-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-xs text-white/70">
                Nota: stai filtrando <span className="text-white/85">Stato</span> e <span className="text-white/85">Priorità</span>{" "}
                insieme. In questo caso l’elenco mostra solo chi è <span className="text-white/85">Nuovo E Urgente</span>.
                Se vuoi vedere tutto quello “da attenzionare”, usa{" "}
                <span className="text-white/85">Da vedere (Nuovo + Urgente)</span>.
              </div>
            ) : null}

            <div className="mt-4 flex flex-col gap-2">
              {filtered.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70">
                  Nessuna segnalazione trovata.
                </div>
              ) : (
                filtered.map((c) => <CardRow key={safeStr(c.id)} c={c} selectedId={selectedId} />)
              )}
            </div>
          </div>

          {/* RIGHT: detail */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-semibold">Scheda</div>
              {selectedId ? (
                <Link href="/admin/director" className="text-xs text-white/60 hover:text-white">
                  azzera selezione
                </Link>
              ) : (
                <span className="text-xs text-white/40">seleziona una segnalazione</span>
              )}
            </div>

            {selectedId && detailRes && !detailRes.ok ? (
              <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-100">
                <div className="font-semibold">Impossibile aprire la scheda</div>
                <div className="mt-1 text-red-100/80">
                  {detailRes.status ? `Codice ${detailRes.status}: ` : ""}
                  {detailRes.error}
                </div>
              </div>
            ) : null}

            {!selectedId ? (
              <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70">
                Seleziona una segnalazione dall’elenco per vedere i dettagli e gestirla.
              </div>
            ) : selected ? (
              <div className="mt-4">
                <div className="flex flex-col gap-2">
                  <div className="text-lg font-semibold">{safeStr(selected.title) || "Segnalazione"}</div>
                  <div className="text-sm text-white/70">
                    {safeStr(selected.summary) || safeStr(selected.message) || "—"}
                  </div>

                  <div className="mt-2 flex flex-wrap gap-2">
                    <span
                      className={[
                        "rounded-full px-3 py-1 text-xs font-medium",
                        badgeClass("severity", safeStr(selected.severity) || "—"),
                      ].join(" ")}
                    >
                      priorità: {labelPriority(safeStr(selected.severity) || "—")}
                    </span>
                    <span
                      className={[
                        "rounded-full px-3 py-1 text-xs font-medium",
                        badgeClass("status", safeStr(selected.status) || "—"),
                      ].join(" ")}
                    >
                      stato: {labelStatus(safeStr(selected.status) || "—")}
                    </span>
                    <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/80 ring-1 ring-white/10">
                      creata: {fmtDateTimeIT(selected.created_at)}
                    </span>
                    <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/80 ring-1 ring-white/10">
                      aggiornata: {fmtDateTimeIT(selected.updated_at)}
                    </span>
                  </div>

                  <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-3">
                    <div className="text-sm font-semibold">Azioni rapide</div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <form action={actionSetStatus}>
                        <input type="hidden" name="card_id" value={safeStr(selected.id)} />
                        <input type="hidden" name="next_status" value="todo" />
                        <button type="submit" className={buttonCls}>
                          Preso in carico
                        </button>
                      </form>

                      <form action={actionSetStatus}>
                        <input type="hidden" name="card_id" value={safeStr(selected.id)} />
                        <input type="hidden" name="next_status" value="done" />
                        <button type="submit" className={buttonCls}>
                          Risolto
                        </button>
                      </form>

                      <form action={actionSetStatus}>
                        <input type="hidden" name="card_id" value={safeStr(selected.id)} />
                        <input type="hidden" name="next_status" value="archived" />
                        <button type="submit" className={buttonCls}>
                          Archiviato
                        </button>
                      </form>
                    </div>
                    <div className="mt-2 text-xs text-white/60">
                      “Preso in carico” quando lo assegni, “Risolto” quando hai chiuso, “Archiviato” quando non serve più tenerlo in vista.
                    </div>
                  </div>
                </div>

                <div className="mt-6">
                  <div className="text-sm font-semibold">Dettagli e prove</div>
                  <JsonBlock value={selected.evidence ?? []} />
                </div>

                <div className="mt-6">
                  <div className="text-sm font-semibold">Azioni suggerite</div>
                  <JsonBlock value={selected.cta ?? []} />
                </div>

                <div className="mt-6">
                  <div className="text-sm font-semibold">Dati interni</div>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-white/75">
                      <div className="text-white/50">ID</div>
                      <div className="mt-1 break-all">{safeStr(selected.id)}</div>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-white/75">
                      <div className="text-white/50">dedup_key</div>
                      <div className="mt-1 break-all">{safeStr(selected.dedup_key) || "—"}</div>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-white/75">
                      <div className="text-white/50">fingerprint</div>
                      <div className="mt-1 break-all">{safeStr(selected.fingerprint) || "—"}</div>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-white/75">
                      <div className="text-white/50">related_date</div>
                      <div className="mt-1 break-all">{safeStr(selected.related_date) || "—"}</div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/70">—</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}