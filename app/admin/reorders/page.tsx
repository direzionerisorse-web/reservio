"use client";

import { useEffect, useState } from "react";
import { Printer, Send } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

type Department = {
  id: string;
  name: string;
};

type ReorderDraft = Record<string, string>;

export default function ReordersPage() {
  const { restaurantId } = useRestaurantStore();

  const [departments, setDepartments] = useState<Department[]>([]);
  const [draft, setDraft] = useState<ReorderDraft>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!restaurantId) {
      setDepartments([]);
      setLoading(false);
      return;
    }

    const currentRestaurantId = restaurantId;

    async function loadDepartments() {
      setLoading(true);

      const { data, error } = await supabase
        .from("ops_departments")
        .select("id,name")
        .eq("restaurant_id", currentRestaurantId)
        .order("name");

      if (!error && Array.isArray(data)) {
        setDepartments(
          data
            .filter(
              (row): row is Department =>
                !!row &&
                typeof row.id === "string" &&
                typeof row.name === "string"
            )
            .map((row) => ({
              id: row.id,
              name: row.name,
            }))
        );
      } else {
        setDepartments([]);
      }

      setLoading(false);
    }

    void loadDepartments();
  }, [restaurantId]);

  function updateDraft(deptId: string, value: string) {
    setDraft((prev) => ({
      ...prev,
      [deptId]: value,
    }));
  }

  function handlePrint() {
    window.print();
  }

  function buildWhatsappMessage() {
    const lines: string[] = [];

    lines.push("RIORDINO REPARTI");
    lines.push("");

    departments.forEach((dept) => {
      const text = draft[dept.id];
      if (!text || !text.trim()) return;

      lines.push(dept.name.toUpperCase());
      lines.push(text.trim());
      lines.push("");
    });

    return encodeURIComponent(lines.join("\n"));
  }

  function openWhatsapp() {
    const msg = buildWhatsappMessage();
    const url = `https://wa.me/?text=${msg}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  if (loading) {
    return <div className="p-8 text-white">Caricamento reparti...</div>;
  }

  return (
    <div className="space-y-8 p-8 text-white">
      <div>
        <h1 className="text-2xl font-bold">Riordino reparti</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Raccolta centralizzata dei riordini per magazzino e acquisti.
        </p>
      </div>

      {departments.length === 0 ? (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-4 text-sm text-neutral-300">
          Nessun reparto configurato. Aggiungi prima i reparti nella sezione staff.
        </div>
      ) : (
        <div className="space-y-6">
          {departments.map((dept) => (
            <div
              key={dept.id}
              className="rounded-xl border border-neutral-800 bg-neutral-900 p-4"
            >
              <div className="mb-2 font-semibold">{dept.name}</div>

              <textarea
                className="w-full rounded-lg border border-neutral-700 bg-neutral-800 p-3 text-sm outline-none focus:border-neutral-500"
                rows={4}
                placeholder="Scrivi qui cosa manca..."
                value={draft[dept.id] ?? ""}
                onChange={(e) => updateDraft(dept.id, e.target.value)}
              />
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-4">
        <button
          onClick={handlePrint}
          className="flex items-center gap-2 rounded-lg bg-neutral-800 px-4 py-2 hover:bg-neutral-700"
        >
          <Printer size={16} />
          Stampa
        </button>

        <button
          onClick={openWhatsapp}
          className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 hover:bg-green-500"
        >
          <Send size={16} />
          Invia WhatsApp
        </button>
      </div>
    </div>
  );
}