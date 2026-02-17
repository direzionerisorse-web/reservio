"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Plus,
  Edit2,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
  Hash,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/browser";

type Msg = { type: "success" | "error"; text: string } | null;

type TableRow = {
  id?: string;
  table_label: string;
  table_number?: number | null;
  capacity: number;
};

type Area = {
  id: string;
  name: string;
  public_visible?: boolean | null;
  tables?: TableRow[];
};

function safeInt(v: any, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function normalizeLabel(s: any) {
  return String(s || "")
    .trim()
    .toLowerCase();
}

export default function AreasWizardStep({
  restaurantId,
  onReadyAction,
}: {
  restaurantId: string | null;
  onReadyAction?: () => void;
}) {
  const sb = useMemo(() => supabaseBrowser(), []);
  const [loading, setLoading] = useState(true);
  const [areas, setAreas] = useState<Area[]>([]);
  const [message, setMessage] = useState<Msg>(null);

  const [editingAreaId, setEditingAreaId] = useState<string | null>(null);
  const [areaName, setAreaName] = useState("");
  const [publicVisible, setPublicVisible] = useState(true);
  const [tables, setTables] = useState<TableRow[]>([]);

  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickText, setQuickText] = useState("");

  async function getAccessToken(): Promise<string | null> {
    try {
      const client = sb;
      if (!client) return null;
      const { data } = await client.auth.getSession();
      return data?.session?.access_token || null;
    } catch {
      return null;
    }
  }

  const fetchAreas = async () => {
    try {
      setLoading(true);
      if (!restaurantId) {
        setAreas([]);
        return;
      }

      const token = await getAccessToken();
      const qs = `?restaurant_id=${encodeURIComponent(restaurantId)}`;

      const res = await fetch(`/api/areas${qs}`, {
        method: "GET",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: "include",
      });

      const result = await res.json().catch(() => ({}) as any);
      if (!result.ok) {
        setMessage({
          type: "error",
          text: result.error || "Errore caricamento aree",
        });
        setAreas([]);
        return;
      }

      setAreas(result.areas || []);
    } catch (e) {
      console.error(e);
      setMessage({ type: "error", text: "Errore caricamento aree" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAreas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  const addTableRow = () =>
    setTables((p) => [
      ...p,
      { table_label: "", table_number: null, capacity: 4 },
    ]);
  const removeTableRow = (i: number) =>
    setTables((p) => p.filter((_, idx) => idx !== i));

  const updateTableRow = (i: number, patch: Partial<TableRow>) => {
    setTables((p) => {
      const next = [...p];
      next[i] = { ...next[i], ...patch };
      return next;
    });
  };

  const resetForm = () => {
    setEditingAreaId(null);
    setAreaName("");
    setPublicVisible(true);
    setTables([]);
    setQuickText("");
    setShowQuickAdd(false);
  };

  const handleEdit = (a: Area) => {
    setEditingAreaId(a.id);
    setAreaName(a.name);
    setPublicVisible(a.public_visible !== false);
    setTables(
      (a.tables || []).map((t) => ({
        id: t.id,
        table_label: t.table_label,
        table_number: t.table_number ?? null,
        capacity: safeInt(t.capacity, 4),
      })),
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (areaId: string) => {
    if (!restaurantId) {
      setMessage({ type: "error", text: "Nessun ristorante attivo." });
      return;
    }
    if (!confirm("Sei sicuro? Eliminerai l'area e tutti i tavoli collegati."))
      return;

    try {
      const token = await getAccessToken();
      const res = await fetch(`/api/areas?id=${encodeURIComponent(areaId)}`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: "include",
      });
      const result = await res.json().catch(() => ({}) as any);

      if (result.ok) {
        setMessage({ type: "success", text: result.message || "Eliminata" });
        await fetchAreas();
        setTimeout(() => setMessage(null), 2500);
      } else {
        setMessage({
          type: "error",
          text: result.error || "Errore eliminazione",
        });
      }
    } catch (e) {
      console.error(e);
      setMessage({ type: "error", text: "Errore eliminazione" });
    }
  };

  const applyQuickAdd = () => {
    // formato: una riga per tavolo
    // label | number | cap
    // esempi:
    // Fronte Bar 22,22,2
    // VIP-1,1,4
    // Direzione,,6   (numero vuoto = auto)
    const lines = quickText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (!lines.length) return;

    const parsed: TableRow[] = [];
    for (const line of lines) {
      const parts = line.split(",").map((p) => p.trim());
      const label = parts[0] || "";
      const numRaw = parts[1] ?? "";
      const capRaw = parts[2] ?? "";

      const table_label = label;
      const table_number =
        numRaw === "" ? null : Math.max(1, safeInt(numRaw, 0)) || null;
      const capacity = Math.max(1, safeInt(capRaw, 4));

      parsed.push({ table_label, table_number, capacity });
    }

    setTables((prev) => [...prev, ...parsed]);
    setQuickText("");
    setShowQuickAdd(false);
  };

  const validate = (): string | null => {
    if (!restaurantId) return "Nessun ristorante attivo.";
    if (!areaName.trim()) return "Inserisci il nome dell’area.";
    if (!tables.length) return "Aggiungi almeno un tavolo.";

    const seenLabel = new Set<string>();
    const seenNum = new Set<number>();

    for (const t of tables) {
      const label = String(t.table_label || "").trim();
      if (!label) return "Tutti i tavoli devono avere un nome.";

      const k = normalizeLabel(label);
      if (seenLabel.has(k)) return `Nome tavolo duplicato: "${label}"`;
      seenLabel.add(k);

      const cap = safeInt(t.capacity, 0);
      if (cap < 1) return "Capienza deve essere almeno 1.";

      const num =
        t.table_number === null ||
        t.table_number === undefined ||
        String(t.table_number).trim() === ""
          ? null
          : safeInt(t.table_number, -1);

      if (num !== null) {
        if (num < 1) return "Numero tavolo non valido (min 1).";
        if (seenNum.has(num)) return `Numero tavolo duplicato nel form: ${num}`;
        seenNum.add(num);
      }
    }

    return null;
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();

    const err = validate();
    if (err) {
      setMessage({ type: "error", text: err });
      return;
    }

    try {
      const token = await getAccessToken();
      const method = editingAreaId ? "PUT" : "POST";

      const cleanTables = tables.map((t) => ({
        id: t.id || undefined,
        table_label: String(t.table_label).trim(),
        table_number:
          t.table_number === null ||
          t.table_number === undefined ||
          String(t.table_number).trim() === ""
            ? null
            : safeInt(t.table_number, null as any),
        capacity: Math.max(1, safeInt(t.capacity, 1)),
      }));

      const body = editingAreaId
        ? {
            id: editingAreaId,
            name: areaName.trim(),
            public_visible: publicVisible,
            tables: cleanTables,
            restaurant_id: restaurantId,
          }
        : {
            name: areaName.trim(),
            public_visible: publicVisible,
            tables: cleanTables,
            restaurant_id: restaurantId,
          };

      const res = await fetch("/api/areas", {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: "include",
        body: JSON.stringify(body),
      });

      const result = await res.json().catch(() => ({}) as any);
      if (result.ok) {
        setMessage({ type: "success", text: result.message || "Salvato" });
        await fetchAreas();
        resetForm();
        onReadyAction?.();

        setTimeout(() => setMessage(null), 2500);
      } else {
        setMessage({
          type: "error",
          text: result.error || "Errore salvataggio",
        });
      }
    } catch (e) {
      console.error(e);
      setMessage({ type: "error", text: "Errore server" });
    }
  };

  if (!restaurantId) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
        <p className="text-white/70 font-semibold">
          Seleziona un ristorante per configurare Aree & Tavoli.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-white/60">
        Caricamento aree... ⏳
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Message */}
      {message && (
        <div
          className={`p-4 rounded-2xl flex items-center gap-3 border ${
            message.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-200"
              : "bg-red-500/10 border-red-500/25 text-red-200"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="w-5 h-5" />
          ) : (
            <AlertTriangle className="w-5 h-5" />
          )}
          <span className="font-semibold">{message.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <div className="lg:col-span-1">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
            <h3 className="text-white font-extrabold text-lg mb-4">
              {editingAreaId ? "Modifica area" : "Nuova area"}
            </h3>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-white/80 mb-2">
                  Nome area *
                </label>
                <input
                  value={areaName}
                  onChange={(e) => setAreaName(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-white placeholder-white/30 focus:outline-none focus:border-primary-500 focus:bg-white/10 transition-all"
                  placeholder="Ristorante, Fronte Bar, Area Bimbi..."
                />
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-white">
                    Visibile nella pagina pubblica
                  </p>
                  <p className="text-[11px] text-white/50">
                    Se disattivi, l’area non comparirà nella prenotazione
                    online.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPublicVisible((v) => !v)}
                  className={`relative inline-flex h-7 w-12 items-center rounded-full border transition-all ${
                    publicVisible
                      ? "bg-emerald-500/25 border-emerald-500/30"
                      : "bg-white/10 border-white/15"
                  }`}
                  aria-pressed={publicVisible}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white transition-all ${
                      publicVisible ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-white">
                  Tavoli ({tables.length})
                </label>
                <button
                  type="button"
                  onClick={addTableRow}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold"
                >
                  <span className="inline-flex items-center gap-2">
                    <Plus className="w-4 h-4" />
                    <span>Nuovo tavolo</span>
                  </span>
                </button>
              </div>

              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {tables.map((t, idx) => (
                  <div key={idx} className="flex gap-2 items-end">
                    <div className="flex-1">
                      <label className="block text-[11px] text-white/50 mb-1">
                        Nome
                      </label>
                      <input
                        value={t.table_label}
                        onChange={(e) =>
                          updateTableRow(idx, { table_label: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-sm placeholder-white/30 focus:outline-none focus:border-primary-500 focus:bg-white/10"
                        placeholder="VIP-1 / Direzione / Fronte Bar 22..."
                      />
                    </div>

                    <div className="w-24">
                      <label className="block text-[11px] text-white/50 mb-1">
                        Numero
                      </label>
                      <div className="relative">
                        <Hash className="w-4 h-4 text-white/30 absolute left-2 top-2.5" />
                        <input
                          type="number"
                          min={1}
                          max={9999}
                          value={t.table_number ?? ""}
                          onChange={(e) =>
                            updateTableRow(idx, {
                              table_number:
                                e.target.value === ""
                                  ? null
                                  : parseInt(e.target.value, 10),
                            })
                          }
                          className="w-full pl-8 pr-2 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-primary-500 focus:bg-white/10"
                          placeholder="22"
                        />
                      </div>
                    </div>

                    <div className="w-20">
                      <label className="block text-[11px] text-white/50 mb-1">
                        Cap
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={t.capacity}
                        onChange={(e) =>
                          updateTableRow(idx, {
                            capacity: parseInt(e.target.value, 10) || 1,
                          })
                        }
                        className="w-full px-2 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-primary-500 focus:bg-white/10"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => removeTableRow(idx)}
                      className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-200"
                      title="Rimuovi"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                {!tables.length && (
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center text-white/50">
                    Nessun tavolo. Premi “+ Tavolo”.
                  </div>
                )}
              </div>

              {/* Quick add */}
              <button
                type="button"
                onClick={() => setShowQuickAdd((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-white/80 hover:bg-white/10 transition-all"
              >
                <span className="font-semibold text-sm">
                  Aggiunta rapida (facoltativa)
                </span>
                {showQuickAdd ? (
                  <ChevronUp className="w-5 h-5" />
                ) : (
                  <ChevronDown className="w-5 h-5" />
                )}
              </button>

              {showQuickAdd && (
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
                  <p className="text-xs text-white/60">
                    Una riga per tavolo:{" "}
                    <span className="text-white/80 font-semibold">
                      label,numero,cap
                    </span>
                    Numero vuoto = auto.
                  </p>
                  <textarea
                    value={quickText}
                    onChange={(e) => setQuickText(e.target.value)}
                    className="w-full min-h-[120px] px-3 py-2 rounded-xl bg-neutral-950/40 border border-white/10 text-white text-sm focus:outline-none focus:border-primary-500"
                    placeholder={`Fronte Bar 22,22,2\nFronte Bar 23,23,2\nVIP-1,1,4\nDirezione,,6`}
                  />
                  <button
                    type="button"
                    onClick={applyQuickAdd}
                    className="w-full px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-extrabold"
                  >
                    Applica righe
                  </button>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 px-4 py-3 rounded-2xl bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-500 hover:to-primary-600 text-white font-extrabold"
                >
                  {editingAreaId ? "Aggiorna area" : "Crea area"}
                </button>

                {editingAreaId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="flex-1 px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold"
                  >
                    Annulla
                  </button>
                )}
              </div>

              <p className="text-[11px] text-white/40">
                Numero tavolo: unico nel ristorante. Nome: libero (VIP-1,
                Direzione, 22–23–24…).
              </p>
            </form>
          </div>
        </div>

        {/* List */}
        <div className="lg:col-span-2">
          <div className="space-y-3">
            {!areas.length ? (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center text-white/60">
                Nessuna area creata. Crea la prima area.
              </div>
            ) : (
              areas.map((a) => (
                <div
                  key={a.id}
                  className="rounded-2xl border border-white/10 bg-white/5 p-6 hover:border-white/20 transition-all"
                >
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="text-white font-extrabold text-lg truncate">
                          {a.name}
                        </p>
                        <span
                          className={`shrink-0 text-[11px] px-2 py-1 rounded-full border font-semibold ${
                            a.public_visible === false
                              ? "bg-amber-500/10 border-amber-500/25 text-amber-200"
                              : "bg-emerald-500/10 border-emerald-500/25 text-emerald-200"
                          }`}
                        >
                          {a.public_visible === false ? "Interna" : "Pubblica"}
                        </span>
                      </div>
                      <p className="text-white/60 text-sm">
                        🪑 {a.tables?.length || 0} tavoli
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => handleEdit(a)}
                        className="p-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/20 text-sky-200"
                        title="Modifica"
                      >
                        <Edit2 className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => handleDelete(a.id)}
                        className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-200"
                        title="Elimina"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {!!a.tables?.length && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {a.tables
                        .slice()
                        .sort((x, y) => {
                          const nx = x.table_number ?? 999999;
                          const ny = y.table_number ?? 999999;
                          if (nx !== ny) return nx - ny;
                          return String(x.table_label).localeCompare(
                            String(y.table_label),
                          );
                        })
                        .map((t, idx) => (
                          <div
                            key={idx}
                            className="rounded-2xl border border-white/10 bg-neutral-950/30 p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-white font-extrabold text-sm truncate">
                                {t.table_label}
                              </p>
                              {t.table_number ? (
                                <span className="text-[11px] px-2 py-1 rounded-full bg-white/5 border border-white/10 text-white/80 font-semibold">
                                  #{t.table_number}
                                </span>
                              ) : null}
                            </div>
                            <p className="text-white/50 text-xs mt-1">
                              {safeInt(t.capacity, 4)} coperti
                            </p>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
