"use client";

import { useRestaurantStore } from "@/lib/store";
import { t } from "@/lib/locales";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  Calendar,
  Clock3,
  Users,
  Phone,
  Mail,
  MapPin,
  Sparkles,
} from "lucide-react";

type Area = {
  id: string;
  name: string;
};

function getLocalISODate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function hhmm(v: any): string {
  const s = String(v || "").trim();
  if (!s) return "";
  return s.length >= 5 ? s.slice(0, 5) : s;
}

function normPhone(v: any) {
  return String(v || "")
    .trim()
    .replace(/\s+/g, "");
}

function safeT(
  language: any,
  key: string,
  fallbackIt: string,
  fallbackEn: string,
) {
  try {
    const out = t(language, key);
    if (typeof out === "string" && out.trim()) return out;
  } catch {}
  return language === "it" ? fallbackIt : fallbackEn;
}

function getRestaurantSlugFromStore(store: any): string | null {
  const cands = [
    store?.restaurantSlug,
    store?.selectedRestaurant?.slug,
    store?.restaurant?.slug,
    store?.activeRestaurant?.slug,
  ];
  const found = cands.find((v) => typeof v === "string" && v.trim());
  return found ? String(found).trim() : null;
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

export default function ReservationForm() {
  const store = useRestaurantStore() as any;
  const { language, user } = store;

  const restaurantSlug = useMemo(
    () => getRestaurantSlugFromStore(store),
    [store],
  );
  const restaurantId = useMemo(() => getRestaurantIdFromStore(store), [store]);

  const [loading, setLoading] = useState(false);
  const [areas, setAreas] = useState<Area[]>([]);
  const [areasLoading, setAreasLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    date: getLocalISODate(),
    time: "",
    adults: 2,
    children: 0,
    area_id: "",
    specialRequests: "",
  });

  const pax = useMemo(() => {
    const a = Number(formData.adults) || 0;
    const c = Number(formData.children) || 0;
    return Math.max(1, a + c);
  }, [formData.adults, formData.children]);

  // Fetch aree (se hai endpoint pubblico per le aree, usalo; altrimenti fallback “no area”)
  useEffect(() => {
    const run = async () => {
      try {
        setAreasLoading(true);
        setAreas([]);

        // Se non ho nulla, stop
        if (!restaurantSlug && !restaurantId) return;

        // ✅ Consiglio: crea una route /api/public/areas?slug=...
        // Se già esiste nel tuo repo: perfetto.
        // Se non esiste: questo try fallirà e andiamo avanti senza aree.
        const qs = restaurantSlug
          ? `?slug=${encodeURIComponent(restaurantSlug)}`
          : restaurantId
            ? `?restaurant_id=${encodeURIComponent(restaurantId)}`
            : "";
        const res = await fetch(`/api/public/areas${qs}`, { method: "GET" });
        const json = await res.json().catch(() => ({}));

        if (!res.ok || !Array.isArray(json?.areas)) return;

        const list = (json.areas as any[])
          .map((a) => ({ id: String(a.id), name: String(a.name || "") }))
          .filter((a) => a.id && a.name);

        setAreas(list);
        if (list.length && !formData.area_id) {
          setFormData((p) => ({ ...p, area_id: list[0].id }));
        }
      } catch {
        // ok: aree opzionali, non blocchiamo il form
      } finally {
        setAreasLoading(false);
      }
    };

    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantSlug, restaurantId]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      if (name === "adults" || name === "children")
        return { ...prev, [name]: Number(value) };
      return { ...prev, [name]: value };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Se lo vuoi “solo logged-in”, tieni questo check.
    // Se lo vuoi pubblico, basta togliere queste 3 righe.
    if (!user) {
      toast.error(
        safeT(
          language,
          "auth.loginFirst",
          "Effettua il login prima.",
          "Please login first.",
        ),
      );
      return;
    }

    if (!formData.date || !formData.time || !formData.name || !formData.phone) {
      toast.error(
        safeT(
          language,
          "reservation.fillAllFields",
          "Compila tutti i campi obbligatori.",
          "Please fill all required fields.",
        ),
      );
      return;
    }

    if (!restaurantSlug) {
      toast.error(
        "❌ slug ristorante mancante (serve per /api/public/reservations).",
      );
      return;
    }

    // area è fortemente consigliata nel tuo sistema (area_id + area)
    const chosenArea = areas.find((a) => a.id === formData.area_id);
    const areaName = chosenArea?.name || "";

    setLoading(true);
    try {
      const payload: any = {
        slug: restaurantSlug,
        date: formData.date,
        time: hhmm(formData.time),
        pax,
        name: formData.name,
        phone: normPhone(formData.phone),
        email: formData.email || null,
        // compat: se la tua route vuole area_id + area
        area_id: formData.area_id || null,
        area: areaName || null,
        special_requests: formData.specialRequests || "",
        source: "components/ReservationForm",
      };

      const res = await fetch("/api/public/reservations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error || "Errore inserimento prenotazione");
      }

      toast.success(
        safeT(
          language,
          "reservation.success",
          "✅ Prenotazione inviata!",
          "✅ Reservation submitted!",
        ),
      );

      // reset
      setFormData({
        name: "",
        phone: "",
        email: "",
        date: getLocalISODate(),
        time: "",
        adults: 2,
        children: 0,
        area_id: areas?.[0]?.id || "",
        specialRequests: "",
      });
    } catch (err: any) {
      console.error(err);
      toast.error(
        err?.message ||
          safeT(
            language,
            "reservation.error",
            "❌ Errore nella prenotazione.",
            "❌ Booking error.",
          ),
      );
    } finally {
      setLoading(false);
    }
  };

  const cardBase =
    "rounded-[28px] border border-white/10 bg-gradient-to-br from-neutral-950 via-slate-950 to-neutral-950 shadow-2xl";
  const inputBase =
    "w-full px-4 py-3 rounded-2xl border border-white/10 bg-white/5 text-white placeholder-neutral-500 outline-none transition-all focus:bg-white/10 focus:border-primary-500/60";
  const labelBase = "text-sm font-semibold text-neutral-200";
  const helperBase = "text-xs text-neutral-500 mt-1";

  return (
    <div className="w-full max-w-xl mx-auto">
      <div className={`relative overflow-hidden ${cardBase}`}>
        {/* glow */}
        <div className="pointer-events-none absolute inset-0 opacity-70">
          <div className="absolute -top-32 -left-32 h-[360px] w-[360px] rounded-full bg-secondary-500/10 blur-3xl" />
          <div className="absolute -bottom-40 -right-40 h-[420px] w-[420px] rounded-full bg-primary-500/10 blur-3xl" />
        </div>

        {/* header */}
        <div className="relative p-6 border-b border-white/10 bg-white/5">
          <div className="flex items-start gap-3">
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
              <Sparkles className="w-5 h-5 text-secondary-200" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-extrabold text-white">
                {safeT(
                  language,
                  "reservation.title",
                  "Prenota un tavolo",
                  "Book a table",
                )}
              </h2>
              <p className="text-xs text-neutral-400 mt-1">
                {restaurantSlug ? (
                  <span className="text-neutral-300">/{restaurantSlug}</span>
                ) : (
                  <span className="text-amber-200">slug non impostato</span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* body */}
        <form onSubmit={handleSubmit} className="relative p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Date */}
            <div>
              <label className={labelBase}>
                <span className="inline-flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-neutral-300" />
                  {safeT(language, "reservation.selectDate", "Data", "Date")}
                </span>
              </label>
              <input
                type="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                min={getLocalISODate()}
                className={inputBase}
              />
            </div>

            {/* Time */}
            <div>
              <label className={labelBase}>
                <span className="inline-flex items-center gap-2">
                  <Clock3 className="w-4 h-4 text-neutral-300" />
                  {safeT(language, "reservation.selectTime", "Orario", "Time")}
                </span>
              </label>
              <input
                type="time"
                step={900}
                name="time"
                value={formData.time}
                onChange={handleChange}
                className={inputBase}
              />
              <p className={helperBase}>Step 15 min</p>
            </div>
          </div>

          {/* Name + phone */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelBase}>Nome *</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className={inputBase}
                placeholder="Es. Mario Rossi"
              />
            </div>

            <div>
              <label className={labelBase}>
                <span className="inline-flex items-center gap-2">
                  <Phone className="w-4 h-4 text-neutral-300" />
                  Telefono *
                </span>
              </label>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                className={inputBase}
                placeholder="+39 3xx xxx xxxx"
              />
            </div>
          </div>

          {/* Email + Area */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelBase}>
                <span className="inline-flex items-center gap-2">
                  <Mail className="w-4 h-4 text-neutral-300" />
                  Email
                </span>
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className={inputBase}
                placeholder="mario@example.com"
              />
            </div>

            <div>
              <label className={labelBase}>
                <span className="inline-flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-neutral-300" />
                  Area
                </span>
              </label>

              <select
                name="area_id"
                value={formData.area_id}
                onChange={handleChange}
                className={inputBase}
                style={{ colorScheme: "dark" }}
                disabled={areasLoading}
              >
                {!areas.length ? (
                  <option value="" className="bg-neutral-950 text-white">
                    {areasLoading
                      ? "Caricamento aree..."
                      : "Nessuna area disponibile"}
                  </option>
                ) : null}

                {areas.map((a) => (
                  <option
                    key={a.id}
                    value={a.id}
                    className="bg-neutral-950 text-white"
                  >
                    {a.name}
                  </option>
                ))}
              </select>

              {!areas.length ? (
                <p className={helperBase}>
                  Se vuoi area obbligatoria, aggiungi endpoint{" "}
                  <span className="text-neutral-300">/api/public/areas</span>.
                </p>
              ) : null}
            </div>
          </div>

          {/* Pax */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-neutral-200 font-semibold">
                <Users className="w-4 h-4 text-neutral-300" />
                Persone
              </div>
              <div className="text-sm font-extrabold text-secondary-200">
                Totale: {pax}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <label className={labelBase}>Adulti</label>
                <input
                  type="number"
                  name="adults"
                  min={1}
                  value={formData.adults}
                  onChange={handleChange}
                  className={inputBase}
                />
              </div>
              <div>
                <label className={labelBase}>Bambini</label>
                <input
                  type="number"
                  name="children"
                  min={0}
                  value={formData.children}
                  onChange={handleChange}
                  className={inputBase}
                />
              </div>
            </div>
          </div>

          {/* Special requests */}
          <div>
            <label className={labelBase}>
              {safeT(
                language,
                "reservation.specialRequests",
                "Richieste speciali",
                "Special requests",
              )}
            </label>
            <textarea
              name="specialRequests"
              value={formData.specialRequests}
              onChange={handleChange}
              rows={3}
              className={inputBase}
              placeholder={
                language === "it"
                  ? "Allergie, occasioni speciali…"
                  : "Allergies, special occasions…"
              }
            />
          </div>

          <button
            type="submit"
            disabled={loading || !restaurantSlug}
            className="w-full px-4 py-3 rounded-2xl font-extrabold text-white transition-all
                       bg-gradient-to-r from-secondary-600 to-secondary-700 hover:from-secondary-500 hover:to-secondary-600
                       disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading
              ? language === "it"
                ? "Invio…"
                : "Booking…"
              : safeT(language, "reservation.book", "Prenota", "Book")}
          </button>

          {!restaurantSlug ? (
            <p className="text-xs text-amber-200">
              ⚠️ Imposta lo slug del ristorante nello store (es.
              selectedRestaurant.slug) per abilitare l’invio.
            </p>
          ) : null}
        </form>
      </div>
    </div>
  );
}
