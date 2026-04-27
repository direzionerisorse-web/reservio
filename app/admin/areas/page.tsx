"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Edit2,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
  Hash,
  Eye,
  EyeOff,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

interface Table {
  id?: string;
  table_label: string;
  table_number?: number | null;
  capacity: number;
}

interface Area {
  id: string;
  name: string;
  public_visible?: boolean | null;
  event_visible?: boolean | null;
  tables?: Table[];
}

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[2]) : null;
}

function safeInt(v: any, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function normalizeLabel(s: any) {
  return String(s || "")
    .trim()
    .toLowerCase();
}

function isPublicVisible(area: Area) {
  return area.public_visible !== false;
}

function isEventVisible(area: Area) {
  return area.event_visible === true;
}

export default function AreasManagementPage() {
  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);
  const [areaFormData, setAreaFormData] = useState({ name: "" });
  const [tables, setTables] = useState<Table[]>([]);
  const [editingAreaId, setEditingAreaId] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // per-area toggle busy state (no spam clicking)
  const [visBusy, setVisBusy] = useState<Record<string, boolean>>({});
  const [eventVisBusy, setEventVisBusy] = useState<Record<string, boolean>>({});

  const restaurantIdFromStore = useRestaurantStore((s: any) => {
    return (s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null) as string | null;
  });

  const restaurantId = useMemo(() => {
    return (
      restaurantIdFromStore ||
      getCookie("active-restaurant-id") ||
      getCookie("restaurant_id") ||
      null
    );
  }, [restaurantIdFromStore]);

  async function getAccessToken(): Promise<string | null> {
    try {
      const { data } = await supabase.auth.getSession();
      return data?.session?.access_token || null;
    } catch {
      return null;
    }
  }

  const fetchAreas = async () => {
    try {
      setLoading(true);

      const token = await getAccessToken();
      const qs = restaurantId
        ? `?restaurant_id=${encodeURIComponent(restaurantId)}`
        : "";

      const res = await fetch(`/api/areas${qs}`, {
        method: "GET",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: "include",
      });

      const result = await res.json().catch(() => ({}) as any);
      setAreas(result.areas || []);
    } catch (err) {
      console.error("Errore caricamento aree:", err);
      setMessage({ type: "error", text: "Errore caricamento aree" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAreas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  // Aggiungi riga tavolo
  const addTableRow = () => {
    setTables((prev) => [
      ...prev,
      { table_label: "", table_number: null, capacity: 4 },
    ]);
  };

  // Rimuovi riga tavolo
  const removeTableRow = (index: number) => {
    setTables((prev) => prev.filter((_, i) => i !== index));
  };

  // Aggiorna riga tavolo
  const updateTableRow = (index: number, field: keyof Table, value: any) => {
    setTables((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const togglePublicVisibility = async (areaId: string) => {
    const area = areas.find((a) => a.id === areaId);
    if (!area) return;

    if (!restaurantId) {
      setMessage({
        type: "error",
        text: "Nessun ristorante attivo. Vai su “Seleziona ristorante”.",
      });
      return;
    }

    if (visBusy[areaId]) return;

    const nextVal = !isPublicVisible(area);

    // optimistic UI
    setAreas((prev) =>
      prev.map((a) =>
        a.id === areaId ? { ...a, public_visible: nextVal } : a,
      ),
    );
    setVisBusy((prev) => ({ ...prev, [areaId]: true }));

    try {
      // Use Supabase direct update (reliable, SaaS-ready via RLS)
      const { error } = await supabase
        .from("restaurant_areas")
        .update({ public_visible: nextVal })
        .eq("id", areaId);

      if (error) throw error;

      setMessage({
        type: "success",
        text: nextVal
          ? "Area resa VISIBILE al pubblico ✅"
          : "Area resa NON visibile al pubblico ✅",
      });
      setTimeout(() => setMessage(null), 2500);
    } catch (e: any) {
      console.error("toggle public_visible error", e);

      // rollback
      setAreas((prev) =>
        prev.map((a) =>
          a.id === areaId ? { ...a, public_visible: !nextVal } : a,
        ),
      );
      setMessage({
        type: "error",
        text:
          e?.message ||
          "Errore: impossibile aggiornare la visibilità pubblica.",
      });
      setTimeout(() => setMessage(null), 3500);
    } finally {
      setVisBusy((prev) => ({ ...prev, [areaId]: false }));
    }
  };

  const toggleEventVisibility = async (areaId: string) => {
  const area = areas.find((a) => a.id === areaId);
  if (!area) return;

  if (!restaurantId) {
    setMessage({
      type: "error",
      text: "Nessun ristorante attivo. Vai su “Seleziona ristorante”.",
    });
    return;
  }

  if (eventVisBusy[areaId]) return;

  const nextVal = !isEventVisible(area);

  setAreas((prev) =>
    prev.map((a) =>
      a.id === areaId ? { ...a, event_visible: nextVal } : a,
    ),
  );
  setEventVisBusy((prev) => ({ ...prev, [areaId]: true }));

  try {
    const token = await getAccessToken();

    const res = await fetch("/api/areas", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: "include",
      body: JSON.stringify({
        id: areaId,
        restaurant_id: restaurantId,
        event_visible: nextVal,
      }),
    });

    const result = await res.json().catch(() => ({}) as any);

    if (!res.ok || (!result.ok && !result.success)) {
      throw new Error(result.error || "Errore aggiornamento area eventi");
    }

    setMessage({
      type: "success",
      text: nextVal
        ? "Area abilitata per gli eventi ✅"
        : "Area rimossa dagli eventi ✅",
    });
    setTimeout(() => setMessage(null), 2500);
  } catch (e: any) {
    console.error("toggle event_visible error", e);

    setAreas((prev) =>
      prev.map((a) =>
        a.id === areaId ? { ...a, event_visible: !nextVal } : a,
      ),
    );

    setMessage({
      type: "error",
      text:
        e?.message ||
        "Errore: impossibile aggiornare l’utilizzo dell’area negli eventi.",
    });
    setTimeout(() => setMessage(null), 3500);
  } finally {
    setEventVisBusy((prev) => ({ ...prev, [areaId]: false }));
  }
};

  // Submit area + tavoli
  const handleSubmitArea = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!restaurantId) {
      setMessage({
        type: "error",
        text: "Nessun ristorante attivo. Vai su “Seleziona ristorante”.",
      });
      return;
    }

    if (!areaFormData.name.trim()) {
      setMessage({ type: "error", text: "Inserisci il nome dell'area" });
      return;
    }

    if (tables.length === 0) {
      setMessage({ type: "error", text: "Aggiungi almeno un tavolo" });
      return;
    }

    // Valida tavoli
    const seenLabels = new Set<string>();
    const seenNums = new Set<number>();

    for (const t of tables) {
      const tableLabel = String(t.table_label).trim();
      if (!tableLabel) {
        setMessage({
          type: "error",
          text: "Tutti i tavoli devono avere un nome",
        });
        return;
      }

      const k = normalizeLabel(tableLabel);
      if (seenLabels.has(k)) {
        setMessage({
          type: "error",
          text: `Nome tavolo duplicato: "${tableLabel}"`,
        });
        return;
      }
      seenLabels.add(k);

      const cap = safeInt(t.capacity, 0);
      if (cap < 1) {
        setMessage({ type: "error", text: "Capienza deve essere almeno 1" });
        return;
      }

      const num =
        t.table_number === null ||
        t.table_number === undefined ||
        String(t.table_number).trim() === ""
          ? null
          : safeInt(t.table_number, -1);

      if (num !== null) {
        if (num < 1) {
          setMessage({
            type: "error",
            text: "Numero tavolo non valido (min 1)",
          });
          return;
        }
        if (seenNums.has(num)) {
          setMessage({
            type: "error",
            text: `Numero tavolo duplicato nel form: ${num}`,
          });
          return;
        }
        seenNums.add(num);
      }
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
        capacity: safeInt(t.capacity, 1) || 1,
      }));

      const body = editingAreaId
        ? {
            id: editingAreaId,
            ...areaFormData,
            tables: cleanTables,
            restaurant_id: restaurantId,
          }
        : { ...areaFormData, tables: cleanTables, restaurant_id: restaurantId };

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

      if (result.ok || result.success) {
        setMessage({
          type: "success",
          text: result.message || "Operazione completata",
        });
        setAreaFormData({ name: "" });
        setTables([]);
        setEditingAreaId(null);
        fetchAreas();
        setTimeout(() => setMessage(null), 3000);
      } else {
        setMessage({ type: "error", text: result.error || "Errore" });
      }
    } catch (err) {
      console.error("Errore:", err);
      setMessage({ type: "error", text: "Errore server" });
    }
  };

  const handleEdit = (area: Area) => {
    setEditingAreaId(area.id);
    setAreaFormData({ name: area.name });
    setTables(
      (area.tables || []).map((t) => ({
        id: t.id,
        table_label: t.table_label,
        table_number: t.table_number ?? null,
        capacity: safeInt(t.capacity, 4),
      })),
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id: string) => {
    if (!restaurantId) {
      setMessage({ type: "error", text: "Nessun ristorante attivo." });
      return;
    }

    if (!confirm("Sei sicuro? Eliminerai l'area e TUTTI i tavoli collegati!"))
      return;

    try {
      const token = await getAccessToken();
      const res = await fetch(`/api/areas?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: "include",
      });
      const result = await res.json().catch(() => ({}) as any);

      if (result.ok || result.success) {
        setMessage({ type: "success", text: result.message || "Eliminata" });
        fetchAreas();
        setTimeout(() => setMessage(null), 3000);
      } else {
        setMessage({
          type: "error",
          text: result.error || "Errore eliminazione",
        });
      }
    } catch (err) {
      console.error("Errore eliminazione:", err);
      setMessage({ type: "error", text: "Errore eliminazione" });
    }
  };

  const handleCancel = () => {
    setEditingAreaId(null);
    setAreaFormData({ name: "" });
    setTables([]);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-neutral-950 to-neutral-900 p-6">
        <div className="max-w-6xl mx-auto p-6 text-center text-white/60">
          <p>Caricamento... ⏳</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-neutral-950 via-slate-950 to-neutral-950 p-6">
      <div className="max-w-6xl mx-auto">
        {/* HEADER */}
        <div className="mb-10">
          <h1 className="text-3xl font-extrabold bg-gradient-to-r from-primary-200 to-secondary-200 bg-clip-text text-transparent mb-2">
            Aree & Tavoli
          </h1>
          <p className="text-white/60">
            Crea aree e assegna numeri liberi (22, 30, 999...) e nomi (VIP-1,
            Direzione...).
          </p>
        </div>

        {/* MESSAGE */}
        {message && (
          <div
            className={`mb-6 p-4 rounded-2xl flex items-center gap-3 border ${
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* FORM */}
          <div className="lg:col-span-1">
            <div className="bg-white/5 border border-white/10 rounded-[22px] p-6 sticky top-6 shadow-2xl">
              <h2 className="text-xl font-extrabold text-white mb-4 flex items-center gap-2">
                <Plus className="w-5 h-5 text-primary-200" />
                {editingAreaId ? "Modifica Area" : "Nuova Area"}
              </h2>

              <form onSubmit={handleSubmitArea} className="space-y-4">
                {/* Nome Area */}
                <div>
                  <label className="block text-sm font-semibold text-primary-200 mb-2">
                    Nome Area *
                  </label>
                  <input
                    type="text"
                    value={areaFormData.name}
                    onChange={(e) => setAreaFormData({ name: e.target.value })}
                    placeholder="es. Sala Principale, Terrazza, Lounge..."
                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-white placeholder-white/30 focus:border-primary-500 focus:bg-white/10 outline-none transition-all"
                  />
                </div>

                {/* Tavoli */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="text-sm font-semibold text-white">
                      Tavoli ({tables.length})
                    </label>
                    <button
                      type="button"
                      onClick={addTableRow}
                      className="text-xs px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold transition-all"
                    >
                      + Aggiungi tavolo
                    </button>
                  </div>

                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {tables.map((table, idx) => (
                      <div key={idx} className="flex gap-2 items-end">
                        {/* Label */}
                        <div className="flex-1">
                          <label className="block text-[11px] text-white/50 mb-1">
                            Nome
                          </label>
                          <input
                            type="text"
                            placeholder="VIP-1 / Direzione / Fronte Bar 22..."
                            value={table.table_label}
                            onChange={(e) =>
                              updateTableRow(idx, "table_label", e.target.value)
                            }
                            className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-white/30 focus:border-primary-500 focus:bg-white/10 outline-none transition-all"
                          />
                        </div>

                        {/* Number */}
                        <div className="w-24">
                          <label className="block text-[11px] text-white/50 mb-1">
                            Numero
                          </label>
                          <div className="relative">
                            <Hash className="w-4 h-4 text-white/30 absolute left-2 top-2.5" />
                            <input
                              type="number"
                              min="1"
                              max="9999"
                              placeholder="22"
                              value={table.table_number ?? ""}
                              onChange={(e) =>
                                updateTableRow(
                                  idx,
                                  "table_number",
                                  e.target.value === ""
                                    ? null
                                    : parseInt(e.target.value, 10),
                                )
                              }
                              className="w-full pl-8 pr-2 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:border-primary-500 focus:bg-white/10 outline-none transition-all"
                            />
                          </div>
                        </div>

                        {/* Cap */}
                        <div className="w-20">
                          <label className="block text-[11px] text-white/50 mb-1">
                            Cap
                          </label>
                          <input
                            type="number"
                            min="1"
                            max="50"
                            placeholder="4"
                            value={table.capacity}
                            onChange={(e) =>
                              updateTableRow(
                                idx,
                                "capacity",
                                parseInt(e.target.value, 10) || 1,
                              )
                            }
                            className="w-full px-2 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:border-primary-500 focus:bg-white/10 outline-none transition-all"
                          />
                        </div>

                        {/* Remove */}
                        <button
                          type="button"
                          onClick={() => removeTableRow(idx)}
                          className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-200 transition-all"
                          title="Rimuovi tavolo"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}

                    {tables.length === 0 && (
                      <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center text-white/50">
                        Nessun tavolo. Premi “Aggiungi tavolo”.
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] text-white/40 mt-3">
                    Il{" "}
                    <span className="text-white/70 font-semibold">Numero</span>{" "}
                    è unico nel ristorante (es. 22, 30, 999). Il{" "}
                    <span className="text-white/70 font-semibold">Nome</span> è
                    libero (VIP-1, Direzione…).
                  </p>
                </div>

                {/* Buttons */}
                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 px-4 py-3 rounded-2xl bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-500 hover:to-primary-600 text-white font-extrabold transition-all"
                  >
                    {editingAreaId ? "Aggiorna" : "Crea"}
                  </button>

                  {editingAreaId && (
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="flex-1 px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold transition-all"
                    >
                      Annulla
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>

          {/* LISTA AREE */}
          <div className="lg:col-span-2">
            <div className="space-y-3">
              {areas.length === 0 ? (
                <div className="bg-white/5 border border-white/10 rounded-[22px] p-10 text-center">
                  <p className="text-white/60 font-semibold">
                    Nessuna area creata. Crea la prima area! ➕
                  </p>
                </div>
              ) : (
                areas.map((area) => {
                 const visible = isPublicVisible(area);
const eventVisible = isEventVisible(area);
const busy = !!visBusy[area.id];
const eventBusy = !!eventVisBusy[area.id];

                  return (
                    <div
                      key={area.id}
                      className="bg-white/5 border border-white/10 rounded-[22px] p-6 hover:border-white/20 transition-all shadow-2xl"
                    >
                      {/* Header area */}
                      <div className="flex items-start justify-between gap-4 mb-4">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-lg font-extrabold text-white truncate">
                            {area.name}
                          </h3>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <span className="text-sm text-white/60">
                              🪑 {area.tables?.length || 0} tavoli
                            </span>

                            {/* BIG Public visibility pill */}
                            <button
                              type="button"
                              onClick={() => togglePublicVisibility(area.id)}
                              disabled={busy}
                              className={[
                                "ml-0 sm:ml-2 inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-extrabold tracking-wide transition",
                                busy
                                  ? "opacity-60 cursor-not-allowed"
                                  : "hover:scale-[1.01]",
                                visible
                                  ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200"
                                  : "border-red-400/25 bg-red-400/10 text-red-200",
                              ].join(" ")}
                              title={
                                visible
                                  ? "Clicca per NASCONDERE quest’area nel pubblico"
                                  : "Clicca per RENDERE visibile quest’area nel pubblico"
                              }
                            >
                              {visible ? (
                                <Eye className="h-4 w-4" />
                              ) : (
                                <EyeOff className="h-4 w-4" />
                              )}
                              {visible
                                ? "VISIBILE AL PUBBLICO"
                                : "NON VISIBILE (PUBBLICO)"}
                              <span className="ml-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/80">
                                {visible ? "ON" : "OFF"}
                              </span>
                            </button>
                            <button
  type="button"
  onClick={() => toggleEventVisibility(area.id)}
  disabled={eventBusy}
  className={[
    "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-extrabold tracking-wide transition",
    eventBusy
      ? "opacity-60 cursor-not-allowed"
      : "hover:scale-[1.01]",
    eventVisible
      ? "border-cyan-400/25 bg-cyan-400/10 text-cyan-200"
      : "border-slate-400/20 bg-slate-400/10 text-slate-300",
  ].join(" ")}
  title={
    eventVisible
      ? "Quest’area può essere scelta negli eventi"
      : "Quest’area non compare negli eventi"
  }
>
  {eventVisible ? (
    <Eye className="h-4 w-4" />
  ) : (
    <EyeOff className="h-4 w-4" />
  )}
  {eventVisible ? "USABILE PER EVENTI" : "NON USABILE PER EVENTI"}
  <span className="ml-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/80">
    {eventVisible ? "ON" : "OFF"}
  </span>
</button>
                          </div>

                          <div className="mt-1 text-[11px] text-white/45">
  “Visibile al pubblico” controlla le prenotazioni online. “Usabile per eventi”
  controlla il form eventi e preventivi.
</div>
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEdit(area)}
                            className="p-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/20 text-sky-200 transition-all"
                            title="Modifica"
                          >
                            <Edit2 className="w-5 h-5" />
                          </button>

                          <button
                            onClick={() => handleDelete(area.id)}
                            className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-200 transition-all"
                            title="Elimina"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>

                      {/* Lista tavoli */}
                      {area.tables && area.tables.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {area.tables
                            .slice()
                            .sort((a, b) => {
                              const na = a.table_number ?? 999999;
                              const nb = b.table_number ?? 999999;
                              if (na !== nb) return na - nb;
                              return String(a.table_label).localeCompare(
                                String(b.table_label),
                              );
                            })
                            .map((table, idx) => (
                              <div
                                key={idx}
                                className="bg-neutral-950/30 border border-white/10 rounded-2xl p-3"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-sm font-extrabold text-white truncate">
                                    {table.table_label}
                                  </p>
                                  {table.table_number ? (
                                    <span className="text-[11px] px-2 py-1 rounded-full bg-white/5 border border-white/10 text-white/80 font-semibold">
                                      #{table.table_number}
                                    </span>
                                  ) : null}
                                </div>
                                <p className="text-xs text-white/50 mt-1">
                                  {table.capacity} coperti
                                </p>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
