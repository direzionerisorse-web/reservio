"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, ChevronDown, RefreshCw, ShoppingCart } from "lucide-react";

type SheetItem = {
  id: string;
  category: string;
  categoryLabel: string;
  categoryIcon: string;
  article: string;
  qty: string;
  departments: string[];
};

type ChecklistItem = {
  checked?: boolean;
  note?: string;
  updated_at?: string;
};

type SheetPayload = {
  ok: true;
  sheet: {
    id: string;
    service_date: string;
    meta: Record<string, unknown>;
    updated_at: string;
  };
};

function safeStr(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function normalizeItems(meta: Record<string, unknown> | null | undefined): SheetItem[] {
  const rawItems = Array.isArray(meta?.items) ? meta.items : [];
  return rawItems
    .map((raw) => {
      if (!isPlainObject(raw)) return null;
      const id = safeStr(raw.id);
      const category = safeStr(raw.category);
      const article = safeStr(raw.article);
      if (!id || !category || !article) return null;
      return {
        id,
        category,
        categoryLabel: safeStr(raw.categoryLabel) || category,
        categoryIcon: safeStr(raw.categoryIcon) || "📦",
        article,
        qty: safeStr(raw.qty),
        departments: Array.isArray(raw.departments)
          ? raw.departments.map((item) => safeStr(item)).filter(Boolean)
          : [],
      };
    })
    .filter(Boolean) as SheetItem[];
}

function normalizeChecklist(meta: Record<string, unknown> | null | undefined) {
  const raw = isPlainObject(meta?.checklist) ? meta.checklist : {};
  const out: Record<string, ChecklistItem> = {};
  Object.entries(raw).forEach(([key, value]) => {
    if (!isPlainObject(value)) return;
    out[key] = {
      checked: value.checked === true,
      note: safeStr(value.note),
      updated_at: safeStr(value.updated_at),
    };
  });
  return out;
}

export default function PurchaseChecklistPage() {
  const params = useParams();
  const token = useMemo(() => {
    const raw = (params as { token?: unknown } | null)?.token;
    if (typeof raw === "string") return raw.trim();
    if (Array.isArray(raw)) return String(raw[0] ?? "").trim();
    return "";
  }, [params]);

  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [data, setData] = useState<SheetPayload | null>(null);
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({});

  async function load() {
    if (!token) {
      setError("Link non valido.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    const res = await fetch(`/api/public/reorder-purchase/${encodeURIComponent(token)}`, {
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      setError(safeStr(json?.error) || "Link non disponibile.");
      setLoading(false);
      return;
    }

    setData(json as SheetPayload);
    setLoading(false);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const items = useMemo(() => normalizeItems(data?.sheet.meta), [data?.sheet.meta]);
  const checklist = useMemo(() => normalizeChecklist(data?.sheet.meta), [data?.sheet.meta]);
  const groups = useMemo(() => {
    const map = new Map<string, { category: string; label: string; icon: string; rows: SheetItem[] }>();
    items.forEach((item) => {
      const current = map.get(item.category) || {
        category: item.category,
        label: item.categoryLabel,
        icon: item.categoryIcon,
        rows: [],
      };
      current.rows = [...current.rows, item];
      map.set(item.category, current);
    });
    return Array.from(map.values());
  }, [items]);
  const checkedCount = items.filter((item) => checklist[item.id]?.checked).length;

  useEffect(() => {
    setOpenCategories((current) => {
      const next = { ...current };
      let changed = false;
      groups.forEach((group) => {
        if (next[group.category] === undefined) {
          next[group.category] = group.rows.length > 0;
          changed = true;
        }
      });
      return changed ? next : current;
    });
  }, [groups]);

  async function saveItem(item: SheetItem, patch: ChecklistItem) {
    const current = checklist[item.id] || {};
    setSavingId(item.id);
    const res = await fetch(`/api/public/reorder-purchase/${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        itemId: item.id,
        checked: patch.checked ?? current.checked === true,
        note: patch.note ?? current.note ?? "",
      }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.ok) {
      setData(json as SheetPayload);
    }
    setSavingId("");
  }

  return (
    <main className="min-h-screen bg-[#10120f] px-4 py-5 text-white">
      <div className="mx-auto max-w-5xl overflow-hidden rounded-3xl border border-neutral-600 bg-[#2f302b]">
        <header className="flex flex-col gap-4 border-b border-neutral-600 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm text-neutral-300">
              <ShoppingCart className="h-4 w-4 text-cyan-200" />
              Foglio acquisti digitale
            </div>
            <h1 className="mt-1 text-2xl font-black">Spunta acquisti di oggi</h1>
            <p className="mt-1 text-sm text-neutral-300">
              Le spunte e le note tornano nel foglio riordini.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-500 bg-neutral-900/40 px-4 py-2 text-sm font-semibold"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Aggiorna
          </button>
        </header>

        {loading ? (
          <div className="p-6 text-neutral-300">Caricamento...</div>
        ) : error ? (
          <div className="p-6 text-rose-200">{error}</div>
        ) : (
          <>
            <div className="grid gap-3 border-b border-neutral-600 p-5 sm:grid-cols-3">
              <div className="rounded-xl border border-neutral-600 bg-neutral-900/20 p-4">
                <div className="text-xs uppercase text-neutral-400">Articoli</div>
                <div className="text-3xl font-black">{items.length}</div>
              </div>
              <div className="rounded-xl border border-neutral-600 bg-neutral-900/20 p-4">
                <div className="text-xs uppercase text-neutral-400">Spuntati</div>
                <div className="text-3xl font-black">{checkedCount}</div>
              </div>
              <div className="rounded-xl border border-neutral-600 bg-neutral-900/20 p-4">
                <div className="text-xs uppercase text-neutral-400">Da fare</div>
                <div className="text-3xl font-black">{Math.max(0, items.length - checkedCount)}</div>
              </div>
            </div>

            <section className="space-y-4 p-5">
              {groups.map((group) => (
                <div key={group.category} className="overflow-hidden rounded-2xl border border-neutral-500">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenCategories((current) => ({
                        ...current,
                        [group.category]: !(current[group.category] ?? true),
                      }))
                    }
                    className="flex w-full items-center justify-between bg-[#45423b] px-4 py-4 text-left"
                  >
                    <span className="flex items-center gap-3 text-xl font-black">
                      <span>{group.icon}</span>
                      {group.label}
                    </span>
                    <span className="flex items-center gap-2 font-bold">
                      {group.rows.length} voci
                      <ChevronDown
                        className={`h-4 w-4 transition ${
                          openCategories[group.category] ?? true ? "rotate-180" : ""
                        }`}
                      />
                    </span>
                  </button>

                  {openCategories[group.category] ?? true ? (
                    <div className="divide-y divide-neutral-600">
                      {group.rows.map((item) => {
                        const state = checklist[item.id] || {};
                        const done = state.checked === true;
                        return (
                          <div
                            key={item.id}
                            className={`grid gap-3 px-4 py-4 md:grid-cols-[44px_1fr_0.35fr_0.8fr_1fr] md:items-center ${
                              done ? "bg-emerald-500/10" : ""
                            }`}
                          >
                            <button
                              type="button"
                              disabled={savingId === item.id}
                              onClick={() => void saveItem(item, { checked: !done })}
                              className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                                done
                                  ? "border-emerald-400 bg-emerald-500 text-white"
                                  : "border-neutral-500 bg-transparent text-transparent"
                              }`}
                            >
                              <CheckCircle2 className="h-5 w-5" />
                            </button>
                            <div className={`text-lg font-black ${done ? "line-through text-neutral-400" : ""}`}>
                              {item.article}
                            </div>
                            <div className="font-black">{item.qty || "—"}</div>
                            <div className="flex flex-wrap gap-1.5">
                              {item.departments.map((department) => (
                                <span
                                  key={department}
                                  className="rounded-full border border-neutral-500 px-2 py-1 text-xs"
                                >
                                  {department}
                                </span>
                              ))}
                            </div>
                            <input
                              value={state.note || ""}
                              onChange={(event) => void saveItem(item, { note: event.target.value })}
                              placeholder="Nota"
                              className="w-full rounded-lg border border-neutral-500 bg-neutral-900/20 px-3 py-2 text-white outline-none placeholder:text-neutral-400"
                            />
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              ))}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
