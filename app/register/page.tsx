"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

const translations = {
  it: {
    title: "Registrazione Cliente",
    subtitle: "Compila il form per creare il tuo profilo e poter prenotare.",
    name: "Nome",
    surname: "Cognome",
    dob: "Data di nascita",
    phone: "Telefono",
    email: "Email",
    password: "Password",
    gender: "Sesso",
    male: "Maschio",
    female: "Femmina",
    other: "Altro",
    privacy: "Autorizzo il trattamento dei dati",
    captcha: "Scrivi 42 per verificare",
    register: "Registrati",
    success:
      "Registrazione completata! Controlla la casella email per confermare.",
    error: "Errore nella registrazione.",
    required: "Tutti i campi sono obbligatori",
    loading: "Registrazione...",
  },
  en: {
    title: "Customer Registration",
    subtitle: "Fill out the form to create your profile and book a table.",
    name: "First Name",
    surname: "Last Name",
    dob: "Date of Birth",
    phone: "Phone",
    email: "Email",
    password: "Password",
    gender: "Gender",
    male: "Male",
    female: "Female",
    other: "Other",
    privacy: "I authorize the processing of my data",
    captcha: "Type 42 to verify",
    register: "Register",
    success: "Registration complete! Check your email to confirm.",
    error: "Registration error.",
    required: "All fields are required",
    loading: "Registering...",
  },
};

type Lang = keyof typeof translations;

export default function RegisterPage() {
  const [language, setLanguage] = useState<Lang>("it");
  const t = translations[language];
  const [form, setForm] = useState({
    name: "",
    surname: "",
    dob: "",
    phone: "",
    email: "",
    password: "",
    gender: "",
    privacy: false,
    captcha: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const router = useRouter();

  // Validazione
  const validate = () => {
    if (
      !form.name ||
      !form.surname ||
      !form.dob ||
      !form.phone ||
      !form.email ||
      !form.password ||
      !form.gender ||
      !form.privacy ||
      form.captcha !== "42"
    ) {
      setError(t.required);
      return false;
    }
    setError(null);
    return true;
  };

  // Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setError(null);
    setSuccess(false);
    try {
      // REGISTRA su Supabase Auth
      const { error } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          data: {
            name: form.name,
            surname: form.surname,
            gender: form.gender,
            phone: form.phone,
            birth_date: form.dob,
          },
        },
      });
      if (error) throw error;
      setSuccess(true);
      setTimeout(() => router.push("/login"), 2600);
    } catch (_err) {
      setError(t.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="max-w-md mx-auto px-4 py-8 space-y-8">
      <div className="flex justify-end mb-2">
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value as Lang)}
          className="px-2 py-2 rounded-lg bg-black/70 border border-white/10 text-white text-sm"
        >
          <option value="it">Italiano</option>
          <option value="en">English</option>
        </select>
      </div>
      <h1 className="text-2xl font-bold text-primary-400">{t.title}</h1>
      <p className="text-neutral-300 mb-4">{t.subtitle}</p>
      <form className="space-y-4" onSubmit={handleSubmit} autoComplete="off">
        <div>
          <label className="block text-sm font-semibold mb-1">{t.name} *</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className="w-full px-4 py-2 rounded-lg border border-white/10 bg-white/5 text-white"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-semibold mb-1">
            {t.surname} *
          </label>
          <input
            type="text"
            value={form.surname}
            onChange={(e) =>
              setForm((f) => ({ ...f, surname: e.target.value }))
            }
            className="w-full px-4 py-2 rounded-lg border border-white/10 bg-white/5 text-white"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-semibold mb-1">{t.dob} *</label>
          <input
            type="date"
            value={form.dob}
            onChange={(e) => setForm((f) => ({ ...f, dob: e.target.value }))}
            className="w-full px-4 py-2 rounded-lg border border-white/10 bg-white/5 text-white"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-semibold mb-1">
            {t.phone} *
          </label>
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            className="w-full px-4 py-2 rounded-lg border border-white/10 bg-white/5 text-white"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-semibold mb-1">
            {t.email} *
          </label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            className="w-full px-4 py-2 rounded-lg border border-white/10 bg-white/5 text-white"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-semibold mb-1">
            {t.password} *
          </label>
          <input
            type="password"
            value={form.password}
            onChange={(e) =>
              setForm((f) => ({ ...f, password: e.target.value }))
            }
            className="w-full px-4 py-2 rounded-lg border border-white/10 bg-white/5 text-white"
            required
            minLength={6}
          />
        </div>
        <div>
          <label className="block text-sm font-semibold mb-1">
            {t.gender} *
          </label>
          <select
            value={form.gender}
            onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}
            className="w-full px-4 py-2 rounded-lg border border-white/10 bg-white/5 text-white"
            required
          >
            <option value="">{t.gender}</option>
            <option value="male">{t.male}</option>
            <option value="female">{t.female}</option>
            <option value="other">{t.other}</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.privacy}
            onChange={(e) =>
              setForm((f) => ({ ...f, privacy: e.target.checked }))
            }
            required
            className="accent-primary-500 w-5 h-5"
            id="privacy"
          />
          <label
            htmlFor="privacy"
            className="text-sm font-medium text-neutral-300"
          >
            {t.privacy}
          </label>
        </div>
        <div>
          <label className="block text-sm font-semibold mb-1">
            {t.captcha} *
          </label>
          <input
            type="text"
            value={form.captcha}
            onChange={(e) =>
              setForm((f) => ({ ...f, captcha: e.target.value }))
            }
            className="w-full px-4 py-2 rounded-lg border border-white/10 bg-white/5 text-white"
            required
            placeholder="42"
          />
        </div>
        {error && (
          <div className="text-red-400 font-semibold mb-2">{error}</div>
        )}
        {success && (
          <div className="text-green-400 font-semibold mb-2">{t.success}</div>
        )}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-bold transition-colors"
        >
          {loading ? t.loading : t.register}
        </button>
      </form>
      <div className="text-center mt-6">
        <a
          href="/login"
          className="text-teal-700 hover:text-teal-900 font-semibold underline"
        >
          {language === "it"
            ? "Hai già un account? Accedi"
            : "Already have an account? Login"}
        </a>
      </div>
    </main>
  );
}
