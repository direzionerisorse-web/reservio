"use client";

import { useEffect, useMemo, useState } from "react";
import { Copy, ExternalLink, Send, Smartphone } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";

type DepartmentRow = {
  id: string;
  name: string;
};

type StaffRow = {
  id: string;
  full_name: string;
  phone: string | null;
  department_id: string | null;
};

type DepartmentUI = {
  id: string;
  name: string;
};

type StaffUI = {
  id: string;
  full_name: string;
  phone: string | null;
  department_id: string | null;
};

type SelectionMap = Record<string, string>;
type DispatchResultMap = Record<string, { url: string; sentAt: string }>;

export type ReorderDispatchRequest = {
  departmentId: string;
  departmentName: string;
  staffId: string;
  staffName: string;
  phone: string | null;
};

type Props = {
  onSendRequestAction?: (payload: ReorderDispatchRequest) => Promise<void> | void;
};

type DispatchApiResponse = {
  ok?: boolean;
  error?: string;
  delivery?: {
    dispatch_url?: string | null;
  };
};

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function normalizeDepartment(raw: unknown): DepartmentUI | null {
  if (!raw || typeof raw !== "object") return null;

  const row = raw as Partial<DepartmentRow>;
  const id = asString(row.id)?.trim();
  const name = asString(row.name)?.trim();

  if (!id || !name) return null;

  return { id, name };
}

function normalizeStaff(raw: unknown): StaffUI | null {
  if (!raw || typeof raw !== "object") return null;

  const row = raw as Partial<StaffRow>;
  const id = asString(row.id)?.trim();
  const fullName = asString(row.full_name)?.trim();
  const phoneRaw = asString(row.phone);
  const departmentIdRaw = asString(row.department_id);

  if (!id || !fullName) return null;

  return {
    id,
    full_name: fullName,
    phone: phoneRaw && phoneRaw.trim() ? phoneRaw.trim() : null,
    department_id:
      departmentIdRaw && departmentIdRaw.trim() ? departmentIdRaw.trim() : null,
  };
}

function waMeUrl(phoneRaw: string, message: string) {
  const digits = phoneRaw.replace(/[^\d+]/g, "");
  const normalized = digits.startsWith("+") ? digits.slice(1) : digits;
  return `https://wa.me/${encodeURIComponent(normalized)}?text=${encodeURIComponent(message)}`;
}

function buildWhatsAppMessage(params: {
  departmentName: string;
  staffName: string;
  dispatchUrl: string;
}) {
  const { departmentName, staffName, dispatchUrl } = params;

  return [
    `Ciao ${staffName},`,
    "",
    `ti invio il modulo riordino del reparto ${departmentName}.`,
    "Compilalo dal telefono appena puoi.",
    "",
    dispatchUrl,
  ].join("\n");
}

export default function ReorderDispatchPanel({ onSendRequestAction }: Props) {
  const { restaurantId } = useRestaurantStore();

  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState<DepartmentUI[]>([]);
  const [staff, setStaff] = useState<StaffUI[]>([]);
  const [selectedByDept, setSelectedByDept] = useState<SelectionMap>({});
  const [busyDeptId, setBusyDeptId] = useState<string | null>(null);
  const [errorByDept, setErrorByDept] = useState<Record<string, string>>({});
  const [successByDept, setSuccessByDept] = useState<Record<string, string>>({});
  const [resultByDept, setResultByDept] = useState<DispatchResultMap>({});

  useEffect(() => {
    if (!restaurantId) {
      setDepartments([]);
      setStaff([]);
      setLoading(false);
      return;
    }

    const currentRestaurantId = restaurantId;

    async function load() {
      setLoading(true);

      const [deptRes, staffRes] = await Promise.all([
        supabase
          .from("ops_departments")
          .select("id,name")
          .eq("restaurant_id", currentRestaurantId)
          .eq("is_active", true)
          .order("name", { ascending: true }),
        supabase
          .from("staff_people")
          .select("id,full_name,phone,department_id")
          .eq("restaurant_id", currentRestaurantId)
          .order("full_name", { ascending: true }),
      ]);

      const nextDepartments = Array.isArray(deptRes.data)
        ? deptRes.data
            .map(normalizeDepartment)
            .filter((x): x is DepartmentUI => x !== null)
        : [];

      const nextStaff = Array.isArray(staffRes.data)
        ? staffRes.data.map(normalizeStaff).filter((x): x is StaffUI => x !== null)
        : [];

      setDepartments(nextDepartments);
      setStaff(nextStaff);

      setSelectedByDept((prev) => {
        const next: SelectionMap = { ...prev };

        for (const dept of nextDepartments) {
          const alreadySelected = next[dept.id];
          const validStillExists =
            !!alreadySelected &&
            nextStaff.some(
              (person) =>
                person.id === alreadySelected && person.department_id === dept.id
            );

          if (validStillExists) continue;

          const firstWithPhone = nextStaff.find(
            (person) => person.department_id === dept.id && !!person.phone
          );
          const firstAny = nextStaff.find(
            (person) => person.department_id === dept.id
          );

          next[dept.id] = firstWithPhone?.id ?? firstAny?.id ?? "";
        }

        return next;
      });

      setLoading(false);
    }

    void load();
  }, [restaurantId]);

  const staffByDepartment = useMemo(() => {
    const map = new Map<string, StaffUI[]>();

    for (const dept of departments) {
      map.set(
        dept.id,
        staff.filter((person) => person.department_id === dept.id)
      );
    }

    return map;
  }, [departments, staff]);

  function handleSelect(departmentId: string, staffId: string) {
    setSelectedByDept((prev) => ({
      ...prev,
      [departmentId]: staffId,
    }));

    setErrorByDept((prev) => ({
      ...prev,
      [departmentId]: "",
    }));

    setSuccessByDept((prev) => ({
      ...prev,
      [departmentId]: "",
    }));

    setResultByDept((prev) => {
      const next = { ...prev };
      delete next[departmentId];
      return next;
    });
  }

  async function createDispatchLink(payload: ReorderDispatchRequest) {
    const res = await fetch("/api/admin/reorders/dispatch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        departmentId: payload.departmentId,
        staffId: payload.staffId,
        phone: payload.phone,
        dispatchExpiryHours: 72,
      }),
    });

    const json = (await res.json()) as DispatchApiResponse;

    if (!res.ok || !json?.ok) {
      throw new Error(json?.error || "Impossibile creare il link riordino.");
    }

    const dispatchUrl = asString(json?.delivery?.dispatch_url)?.trim();
    if (!dispatchUrl) {
      throw new Error("Link riordino non disponibile.");
    }

    return dispatchUrl;
  }

  async function handleSend(dept: DepartmentUI) {
    const selectedStaffId = selectedByDept[dept.id] ?? "";
    if (!selectedStaffId) return;

    const selectedStaff = staff.find((person) => person.id === selectedStaffId);
    if (!selectedStaff) return;

    const requestPayload: ReorderDispatchRequest = {
      departmentId: dept.id,
      departmentName: dept.name,
      staffId: selectedStaff.id,
      staffName: selectedStaff.full_name,
      phone: selectedStaff.phone,
    };

    try {
      setBusyDeptId(dept.id);
      setErrorByDept((prev) => ({ ...prev, [dept.id]: "" }));
      setSuccessByDept((prev) => ({ ...prev, [dept.id]: "" }));

      if (onSendRequestAction) {
        await onSendRequestAction(requestPayload);
        setSuccessByDept((prev) => ({
          ...prev,
          [dept.id]: "Modulo inviato.",
        }));
        return;
      }

      if (!selectedStaff.phone) {
        throw new Error("Numero non disponibile per la persona selezionata.");
      }

      const dispatchUrl = await createDispatchLink(requestPayload);
      const message = buildWhatsAppMessage({
        departmentName: dept.name,
        staffName: selectedStaff.full_name,
        dispatchUrl,
      });

      window.open(waMeUrl(selectedStaff.phone, message), "_blank", "noopener,noreferrer");

      setResultByDept((prev) => ({
        ...prev,
        [dept.id]: {
          url: dispatchUrl,
          sentAt: new Date().toISOString(),
        },
      }));
      setSuccessByDept((prev) => ({
        ...prev,
        [dept.id]: "Link creato e salvato nel centro riordini.",
      }));
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Errore durante l'invio del modulo.";
      setErrorByDept((prev) => ({
        ...prev,
        [dept.id]: msg,
      }));
    } finally {
      setBusyDeptId(null);
    }
  }

  async function copyLink(url: string) {
    if (typeof navigator === "undefined") return;
    await navigator.clipboard?.writeText(url);
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900 p-5 text-sm text-neutral-300">
        Caricamento reparti e persone...
      </div>
    );
  }

  if (departments.length === 0) {
    return (
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900 p-5 text-sm text-neutral-300">
        Nessun reparto attivo configurato.
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-neutral-800 bg-neutral-900 p-5 text-white">
      <div className="mb-4">
        <h2 className="text-lg font-semibold">Invio modulo riordino ai reparti</h2>
        <p className="mt-1 text-sm text-neutral-400">
          Scegli chi deve compilare il modulo per ogni reparto. Se il referente è
          di riposo, puoi inviarlo a un’altra persona dello stesso reparto.
        </p>
      </div>

      <div className="space-y-4">
        {departments.map((dept) => {
          const people = staffByDepartment.get(dept.id) ?? [];
          const selectedStaffId = selectedByDept[dept.id] ?? "";
          const selectedStaff =
            people.find((person) => person.id === selectedStaffId) ?? null;
          const hasPhone = !!selectedStaff?.phone;
          const errorText = errorByDept[dept.id] ?? "";
          const successText = successByDept[dept.id] ?? "";
          const result = resultByDept[dept.id] ?? null;

          return (
            <div
              key={dept.id}
              className="rounded-xl border border-neutral-800 bg-neutral-950/70 p-4"
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold">{dept.name}</div>
                  <div className="mt-1 text-xs text-neutral-400">
                    {people.length > 0
                      ? `${people.length} persone disponibili`
                      : "Nessuna persona assegnata a questo reparto"}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px]">
                <div>
                  <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-neutral-400">
                    Persona
                  </label>

                  <select
                    value={selectedStaffId}
                    onChange={(e) => handleSelect(dept.id, e.target.value)}
                    disabled={people.length === 0 || busyDeptId === dept.id}
                    className="w-full rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-2.5 text-sm text-white outline-none transition focus:border-neutral-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {people.length === 0 ? (
                      <option value="">Nessuna persona disponibile</option>
                    ) : (
                      <>
                        <option value="">Seleziona persona</option>
                        {people.map((person) => (
                          <option key={person.id} value={person.id}>
                            {person.full_name}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-neutral-400">
                    Cellulare
                  </label>

                  <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2.5 text-sm text-neutral-200">
                    <Smartphone className="h-4 w-4 text-neutral-400" />
                    <span>{selectedStaff?.phone ?? "Numero non disponibile"}</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void handleSend(dept)}
                  disabled={!selectedStaffId || !hasPhone || busyDeptId === dept.id}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {busyDeptId === dept.id ? "Invio in corso..." : "Invia modulo"}
                </button>

                {!hasPhone && selectedStaffId ? (
                  <div className="flex items-center text-xs text-amber-300">
                    La persona selezionata non ha un numero salvato.
                  </div>
                ) : null}
              </div>

              {errorText ? (
                <div className="mt-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
                  {errorText}
                </div>
              ) : null}

              {successText ? (
                <div className="mt-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
                  {successText}
                </div>
              ) : null}

              {result ? (
                <div className="mt-3 rounded-xl border border-cyan-500/20 bg-cyan-500/10 p-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-cyan-200/70">
                    Link tracciato
                  </div>
                  <div className="mt-1 truncate text-sm text-cyan-50">{result.url}</div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void copyLink(result.url)}
                      className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-100 hover:bg-cyan-500/20"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copia link
                    </button>
                    <a
                      href="/admin/reorders"
                      className="inline-flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs text-neutral-100 hover:bg-neutral-800"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Apri centro riordini
                    </a>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
