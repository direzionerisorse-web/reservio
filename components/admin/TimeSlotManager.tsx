"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import { Plus, Trash2, RefreshCw, AlertTriangle } from "lucide-react";

type DayValue =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

interface TimeSlotRow {
  id: string;
  start_time: string;
  end_time: string;
  max_capacity: number;
  day_of_week: DayValue | string;
  restaurant_id?: string | null;
  created_at?: string;
}

function getRestaurantIdFromStore(store: any): string | null {
  const cands = [
    store?.restaurantId,
    store?.restaurant_id,
    store?.selectedRestaurantId,
    store?.currentRestaurantId,
    store?.restaurant?.id,
    store?.selectedRestaurant?.id,
  ];
  const found = cands.find((v) => typeof v === "string" && v.trim());
  return found ? String(found).trim() : null;
}

function hhmm(v: string) {
  const s = String(v || "");
  return s.length >= 5 ? s.slice(0, 5) : s;
}

function toMin(t: string) {
  const [h, m] = String(t || "0:0")
    .split(":")
    .map((x) => Number(x));
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  const A1 = toMin(aStart);
  const A2 = toMin(aEnd);
  const B1 = toMin(bStart);
  const B2 = toMin(bEnd);
  return Math.max(A1, B1) < Math.min(A2, B2);
}

const DAYS: Array<{ value: DayValue; label: string; short: string }> = [
  { value: "monday", label: "Lunedì", short: "Lun" },
  { value: "tuesday", label: "Martedì", short: "Mar" },
  { value: "wednesday", label: "Mercoledì", short: "Mer" },
  { value: "thursday", label: "Giovedì", short: "Gio" },
  { value: "friday", label: "Venerdì", short: "Ven" },
  { value: "saturday", label: "Sabato", short: "Sab" },
  { value: "sunday", label: "Domenica", short: "Dom" },
];

const PRESETS = [
  {
    label: "Serale 19:00–23:00 (cap 200)",
    start: "19:00",
    end: "23:00",
    cap: 200,
  },
  {
    label: "Picco 20:00–21:00 (cap 100)",
    start: "20:00",
    end: "21:00",
    cap: 100,
  },
  {
    label: "Pranzo 12:00–15:00 (cap 80)",
    start: "12:00",
    end: "15:00",
    cap: 80,
  },
];

export default function TimeSlotManager() {
  const store = useRestaurantStore();
  const restaurantId = useMemo(() => getRestaurantIdFromStore(store), [store]);

  const [activeDay, setActiveDay] = useState<DayValue>("monday");
  const [slots, setSlots] = useState<TimeSlotRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [toast, setToast] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [newSlot, setNewSlot] = useState({
    day_of_week: "monday" as DayValue,
    start_time: "19:00",
    end_time: "23:00",
    max_capacity: 200,
    preset: "",
  });

  const showToast = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 3200);
  };

  const fetchSlots = async () => {
    setLoading(true);
    try {
      // 1) prova multi-tenant
      let q = supabase
        .from("time_slots")
        .select("*")
        .order("day_of_week")
        .order("start_time");
      if (restaurantId) q = q.eq("restaurant_id", restaurantId);

      let { data, error } = await q;

      // 2) fallback se restaurant_id non esiste nel DB
      if (error) {
        const msg = String((error as any)?.message || "").toLowerCase();
        const code = (error as any)?.code;
        if (
          restaurantId &&
          (code === "42703" || msg.includes("restaurant_id"))
        ) {
          const fb = await supabase
            .from("time_slots")
            .select("*")
            .order("day_of_week")
            .order("start_time");
          if (fb.error) throw fb.error;
          data = fb.data;
          error = null;
        }
      }

      if (error) throw error;
      setSlots((data as any[])?.map((r) => ({ ...r })) || []);
    } catch (e: any) {
      console.error(e);
      showToast(
        "err",
        "Non riesco a caricare le fasce. Controlla connessione e permessi.",
      );
      setSlots([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchSlots();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  const slotsByDay = useMemo(() => {
    const map = new Map<string, TimeSlotRow[]>();
    for (const d of DAYS) map.set(d.value, []);
    for (const s of slots) {
      const key = String(s.day_of_week || "");
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    }
    for (const [k, list] of map.entries()) {
      list.sort((a, b) => hhmm(a.start_time).localeCompare(hhmm(b.start_time)));
      map.set(k, list);
    }
    return map;
  }, [slots]);

  const activeList = useMemo(
    () => slotsByDay.get(activeDay) || [],
    [activeDay, slotsByDay],
  );

  const newOverlaps = useMemo(() => {
    const ns = newSlot.start_time;
    const ne = newSlot.end_time;
    if (!ns || !ne || ne <= ns) return false;
    return activeList.some((s) =>
      overlaps(ns, ne, hhmm(s.start_time), hhmm(s.end_time)),
    );
  }, [activeList, newSlot.start_time, newSlot.end_time]);

  const applyPreset = (label: string) => {
    const p = PRESETS.find((x) => x.label === label);
    if (!p) return;
    setNewSlot((prev) => ({
      ...prev,
      preset: label,
      start_time: p.start,
      end_time: p.end,
      max_capacity: p.cap,
    }));
  };

  const addSlot = async () => {
    const start = (newSlot.start_time || "").trim();
    const end = (newSlot.end_time || "").trim();
    const cap = Number(newSlot.max_capacity);

    if (!start || !end || end <= start) {
      showToast(
        "err",
        "Controlla inizio/fine: la fine deve essere dopo l’inizio.",
      );
      return;
    }
    if (!Number.isFinite(cap) || cap <= 0 || cap > 5000) {
      showToast("err", "Capienza non valida.");
      return;
    }

    setSaving(true);
    try {
      // 1) prova con restaurant_id
      const payloadWithRid: any = {
        start_time: start + ":00",
        end_time: end + ":00",
        max_capacity: Math.trunc(cap),
        day_of_week: newSlot.day_of_week,
        restaurant_id: restaurantId || null,
      };

      let ins = await supabase.from("time_slots").insert([payloadWithRid]);

      // 2) fallback se restaurant_id non esiste
      if (ins.error) {
        const msg = String((ins.error as any)?.message || "").toLowerCase();
        const code = (ins.error as any)?.code;
        if (code === "42703" || msg.includes("restaurant_id")) {
          const payloadBase: any = { ...payloadWithRid };
          delete payloadBase.restaurant_id;
          ins = await supabase.from("time_slots").insert([payloadBase]);
        }
      }

      if (ins.error) throw ins.error;

      showToast("ok", "Fascia salvata ✨");
      setNewSlot((p) => ({
        ...p,
        start_time: "19:00",
        end_time: "23:00",
        max_capacity: 200,
        preset: "",
      }));
      await fetchSlots();
    } catch (e: any) {
      console.error(e);
      showToast(
        "err",
        "Non riesco a salvare la fascia. Verifica permessi e regole di accesso.",
      );
    } finally {
      setSaving(false);
    }
  };

  const deleteSlot = async (row: TimeSlotRow) => {
    const ok = confirm("Vuoi eliminare questa fascia?");
    if (!ok) return;

    setSaving(true);
    try {
      // 1) prova multi-tenant
      let del = supabase.from("time_slots").delete().eq("id", row.id);
      if (restaurantId) del = del.eq("restaurant_id", restaurantId);

      let res = await del;

      // 2) fallback
      if (res.error) {
        res = await supabase.from("time_slots").delete().eq("id", row.id);
      }

      if (res.error) throw res.error;

      showToast("ok", "Fascia eliminata.");
      await fetchSlots();
    } catch (e: any) {
      console.error(e);
      showToast("err", "Non riesco a eliminare la fascia.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-neutral-950 via-slate-950 to-neutral-950 p-6 lg:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-2xl p-6 lg:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center gap-4 justify-between">
            <div>
              <p className="text-xs font-semibold text-primary-300/90 tracking-wider uppercase">
                Fasce di servizio
              </p>
              <h1 className="text-3xl lg:text-4xl font-bold text-white mt-1">
                Time Slots <span className="text-white/60">Manager</span>
              </h1>
              <p className="text-sm text-neutral-400 mt-2 max-w-2xl">
                Definisci quante persone puoi gestire in ogni fascia. Puoi anche
                creare fasce “picco” per limitare gli orari più richiesti.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={fetchSlots}
                disabled={loading || saving}
                className="px-4 py-2 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold transition-all disabled:opacity-50 flex items-center gap-2"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
                />
                Aggiorna
              </button>

              <div className="px-4 py-2 rounded-2xl bg-gradient-to-r from-primary-600/30 to-secondary-600/30 border border-white/10 text-white">
                <p className="text-xs text-white/70">Ristorante</p>
                <p className="text-sm font-semibold">
                  {restaurantId
                    ? restaurantId.slice(0, 8) + "…"
                    : "Non selezionato"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {toast && (
          <div
            className={`rounded-2xl border px-4 py-3 ${
              toast.type === "ok"
                ? "bg-green-500/10 border-green-500/20"
                : "bg-red-500/10 border-red-500/20"
            }`}
          >
            <p
              className={`${toast.type === "ok" ? "text-green-200" : "text-red-200"} font-semibold`}
            >
              {toast.text}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* DAYS */}
          <div className="lg:col-span-1 rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-2xl p-5">
            <p className="text-white font-semibold mb-3">Giorni</p>
            <div className="grid grid-cols-3 lg:grid-cols-2 gap-2">
              {DAYS.map((d) => {
                const isOn = activeDay === d.value;
                const count = (slotsByDay.get(d.value) || []).length;
                return (
                  <button
                    key={d.value}
                    onClick={() => {
                      setActiveDay(d.value);
                      setNewSlot((p) => ({ ...p, day_of_week: d.value }));
                    }}
                    className={`px-3 py-2 rounded-2xl text-sm font-semibold transition-all border ${
                      isOn
                        ? "bg-gradient-to-r from-primary-600/50 to-secondary-600/50 border-white/10 text-white"
                        : "bg-white/5 border-white/10 text-neutral-300 hover:border-primary-500/30"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate">{d.short}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-black/30 border border-white/10 text-white/80">
                        {count}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4">
              <p className="text-white font-semibold">Nuova fascia</p>

              <div className="mt-3">
                <label className="block text-xs text-primary-300 mb-1">
                  Preset
                </label>
                <select
                  value={newSlot.preset}
                  onChange={(e) => applyPreset(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-neutral-950/60 border border-white/10 text-white focus:border-primary-500 transition-all"
                  style={{ colorScheme: "dark" }}
                >
                  <option value="" className="bg-neutral-950 text-white">
                    Nessuno
                  </option>
                  {PRESETS.map((p) => (
                    <option
                      key={p.label}
                      value={p.label}
                      className="bg-neutral-950 text-white"
                    >
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-primary-300 mb-1">
                    Inizio
                  </label>
                  <input
                    type="time"
                    value={newSlot.start_time}
                    onChange={(e) =>
                      setNewSlot((p) => ({ ...p, start_time: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white focus:border-primary-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs text-primary-300 mb-1">
                    Fine
                  </label>
                  <input
                    type="time"
                    value={newSlot.end_time}
                    onChange={(e) =>
                      setNewSlot((p) => ({ ...p, end_time: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white focus:border-primary-500 transition-all"
                  />
                </div>
              </div>

              <div className="mt-3">
                <label className="block text-xs text-primary-300 mb-1">
                  Capienza (pax)
                </label>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  value={newSlot.max_capacity}
                  onChange={(e) =>
                    setNewSlot((p) => ({
                      ...p,
                      max_capacity: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white focus:border-primary-500 transition-all"
                />
              </div>

              {newOverlaps && (
                <div className="mt-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3 flex gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-300 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-200">
                    Questa fascia si sovrappone a un’altra già presente. Utile
                    per gestire i “picchi” (es. 20–21), ma assicurati che la
                    disponibilità consideri tutte le fasce attive per
                    quell’orario.
                  </p>
                </div>
              )}

              <button
                onClick={addSlot}
                disabled={saving}
                className="mt-4 w-full px-4 py-2 rounded-2xl bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-500 hover:to-primary-600 text-white font-semibold transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Aggiungi
              </button>

              <p className="text-xs text-neutral-500 mt-3">
                Tip pratico: crea una fascia “generale” (es. 19–23) e una fascia
                “picco” (es. 20–21).
              </p>
            </div>
          </div>

          {/* LIST */}
          <div className="lg:col-span-2 rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-2xl p-5">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-white font-semibold">
                  Fasce di {DAYS.find((d) => d.value === activeDay)?.label}
                </p>
                <p className="text-sm text-neutral-400 mt-1">
                  {activeList.length
                    ? `${activeList.length} fascia/e configurata/e`
                    : "Nessuna fascia ancora."}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {loading ? (
                <div className="py-16 text-center text-neutral-400">
                  Caricamento…
                </div>
              ) : activeList.length === 0 ? (
                <div className="py-16 text-center text-neutral-400">
                  Aggiungi la prima fascia dal pannello a sinistra.
                </div>
              ) : (
                activeList.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-3xl border border-white/10 bg-black/20 p-4 hover:border-primary-500/25 transition-all"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-white font-bold">
                          {hhmm(s.start_time)}{" "}
                          <span className="text-white/40">→</span>{" "}
                          {hhmm(s.end_time)}
                        </p>
                        <p className="text-sm text-neutral-400 mt-1">
                          Capienza:{" "}
                          <span className="text-white font-semibold">
                            {Number(s.max_capacity) || 0} pax
                          </span>
                        </p>
                      </div>

                      <button
                        onClick={() => deleteSlot(s)}
                        disabled={saving}
                        className="p-2 rounded-2xl bg-white/5 hover:bg-red-500/15 border border-white/10 hover:border-red-500/25 transition-all disabled:opacity-50"
                        title="Elimina"
                      >
                        <Trash2 className="w-5 h-5 text-red-300" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-sm text-neutral-300">
                <span className="font-semibold text-white">
                  Come usarlo bene:
                </span>{" "}
                se vuoi “capienza totale” + “capienza picco”, crea due fasce che
                coprono lo stesso orario (es. 19–23 e 20–21). Così puoi limitare
                la produzione nel picco senza abbassare la capacità del resto
                del servizio.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
