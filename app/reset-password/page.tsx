"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabaseClient";

export default function PasswordResetPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password/confirm`,
    });
    if (error) {
      setError("Errore invio email");
    } else {
      setSent(true);
    }
  };

  return (
    <main className="max-w-md mx-auto px-4 py-12">
      <h2 className="text-xl font-bold mb-4">Recupero Password</h2>
      <form onSubmit={handleReset} className="space-y-4">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Inserisci la tua email"
          className="w-full px-4 py-2 rounded-lg border border-neutral-300"
          required
        />
        <button
          type="submit"
          className="w-full py-2 rounded bg-primary-600 text-white font-bold hover:bg-primary-700"
        >
          Invia link di ripristino
        </button>
        {sent && (
          <div className="text-green-600 my-2">Email di reset inviata!</div>
        )}
        {error && <div className="text-red-600 my-2">{error}</div>}
      </form>
    </main>
  );
}
