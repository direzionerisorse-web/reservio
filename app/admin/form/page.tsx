"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Save,
  X,
  Users,
  Calendar,
  Clock,
  User,
  Phone,
  Mail,
  ChevronLeft,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

export default function ReservationFormPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reservationId = searchParams.get("id");

  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    date: "",
    time: "",
    pax: "1",
    area: "",
    notes: "",
  });
  const [message, setMessage] = useState("");
  const [type, setType] = useState<"success" | "error">("success");

  // Carica la prenotazione se in edit
  useEffect(() => {
    if (!reservationId) return;
    const loadReservation = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("reservations")
        .select("*")
        .eq("id", reservationId)
        .single();
      if (data)
        setForm({
          name: data.name || "",
          phone: data.phone || "",
          email: data.email || "",
          date: data.date || "",
          time: data.time || "",
          pax: String(data.pax || "1"),
          area: data.area || "",
          notes: data.notes || "",
        });
      if (error) setMessage("Errore nel caricamento");
      setType("error");
      setLoading(false);
    };
    loadReservation();
  }, [reservationId]);

  // Funzione salvataggio/aggiornamento
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.phone || !form.date || !form.time || !form.area) {
      setMessage("Compila tutti i campi obbligatori!");
      setType("error");
      return;
    }
    setLoading(true);
    const payload = {
      name: form.name,
      phone: form.phone,
      email: form.email,
      date: form.date,
      time: form.time,
      pax: Number(form.pax),
      area: form.area,
      notes: form.notes,
      status: "confirmed",
    };
    try {
      let error = null;
      if (reservationId) {
        ({ error } = await supabase
          .from("reservations")
          .update(payload)
          .eq("id", reservationId));
      } else {
        ({ error } = await supabase.from("reservations").insert(payload));
      }
      if (error) throw error;
      setMessage("Prenotazione salvata!");
      setType("success");
      setTimeout(() => router.push("/admin/reservations"), 1200);
    } catch {
      setMessage("Errore nel salvataggio");
      setType("error");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="w-full max-w-2xl mx-auto p-8">
      <div className="flex items-center gap-4 mb-8">
        <button
          onClick={() => router.push("/admin/reservations")}
          className="h-10 w-10 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center text-primary-400 transition-colors"
          title="Torna indietro"
        >
          <ChevronLeft />
        </button>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-primary-400 to-secondary-400 bg-clip-text text-transparent">
          {reservationId ? "Modifica Prenotazione" : "Nuova Prenotazione"}
        </h1>
      </div>

      {message && (
        <div
          className={`mb-6 p-3 rounded-lg flex items-center gap-2 ${type === "success" ? "bg-green-100 dark:bg-green-900/50 text-green-900 dark:text-green-200 border-green-300 dark:border-green-700 border" : "bg-red-100 dark:bg-red-900/50 text-red-900 dark:text-red-200 border-red-300 dark:border-red-700 border"}`}
        >
          {type === "success" ? (
            <Save className="w-4 h-4" />
          ) : (
            <X className="w-4 h-4" />
          )}
          <span>{message}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 bg-white/5 p-6 rounded-xl border border-white/10 shadow-xl"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-bold text-white mb-1">
              Nome Cliente *
            </label>
            <div className="relative flex items-center">
              <User className="absolute left-3 w-4 h-4 text-primary-400" />
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                className="w-full pl-10 pr-3 py-2 rounded-lg bg-white/10 border border-white/10 text-white focus:ring-2 focus:ring-primary-500 outline-none"
                placeholder="Mario Rossi"
                required
                disabled={loading}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-bold text-white mb-1">
              Telefono *
            </label>
            <div className="relative flex items-center">
              <Phone className="absolute left-3 w-4 h-4 text-primary-400" />
              <input
                name="phone"
                value={form.phone}
                onChange={handleChange}
                className="w-full pl-10 pr-3 py-2 rounded-lg bg-white/10 border border-white/10 text-white focus:ring-2 focus:ring-primary-500 outline-none"
                placeholder="333 555 66 55"
                required
                disabled={loading}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-bold text-white mb-1">
              Email
            </label>
            <div className="relative flex items-center">
              <Mail className="absolute left-3 w-4 h-4 text-primary-400" />
              <input
                type="email"
                name="email"
                autoComplete="off"
                value={form.email}
                onChange={handleChange}
                className="w-full pl-10 pr-3 py-2 rounded-lg bg-white/10 border border-white/10 text-white focus:ring-2 focus:ring-primary-500 outline-none"
                placeholder="mario@email.com"
                disabled={loading}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-bold text-white mb-1">
              Numero Persone *
            </label>
            <div className="relative flex items-center">
              <Users className="absolute left-3 w-4 h-4 text-primary-400" />
              <input
                type="number"
                min={1}
                name="pax"
                value={form.pax}
                onChange={handleChange}
                className="w-full pl-10 pr-3 py-2 rounded-lg bg-white/10 border border-white/10 text-white focus:ring-2 focus:ring-primary-500 outline-none"
                required
                disabled={loading}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-bold text-white mb-1">
              Data *
            </label>
            <div className="relative flex items-center">
              <Calendar className="absolute left-3 w-4 h-4 text-primary-400" />
              <input
                type="date"
                name="date"
                value={form.date}
                onChange={handleChange}
                className="w-full pl-10 pr-3 py-2 rounded-lg bg-white/10 border border-white/10 text-white focus:ring-2 focus:ring-primary-500 outline-none"
                required
                disabled={loading}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-bold text-white mb-1">
              Ora *
            </label>
            <div className="relative flex items-center">
              <Clock className="absolute left-3 w-4 h-4 text-primary-400" />
              <input
                type="time"
                name="time"
                value={form.time}
                onChange={handleChange}
                className="w-full pl-10 pr-3 py-2 rounded-lg bg-white/10 border border-white/10 text-white focus:ring-2 focus:ring-primary-500 outline-none"
                required
                disabled={loading}
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-white mb-1">
            Area *
          </label>
          <select
            name="area"
            value={form.area}
            onChange={handleChange}
            className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/10 text-white focus:ring-2 focus:ring-primary-500 outline-none"
            required
            disabled={loading}
          >
            <option value="">-- Area --</option>
            <option value="sala_principale">Sala Principale</option>
            <option value="sala_privata">Sala Privata</option>
            <option value="esterno">Esterno</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-bold text-white mb-1">
            Note/Speciali
          </label>
          <textarea
            name="notes"
            value={form.notes}
            onChange={handleChange}
            className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/10 text-white focus:ring-2 focus:ring-primary-500 outline-none"
            rows={2}
            placeholder="Allergie, preferenze, richieste speciali"
            disabled={loading}
          />
        </div>

        <div className="flex gap-4">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-500 hover:to-primary-600 text-white font-semibold transition-all"
          >
            <Save className="w-5 h-5" />
            {reservationId ? "Salva Modifiche" : "Crea Prenotazione"}
          </button>
          <button
            type="button"
            onClick={() => router.push("/admin/reservations")}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-semibold"
            disabled={loading}
          >
            <X className="w-5 h-5" /> Annulla
          </button>
        </div>
      </form>
    </div>
  );
}
