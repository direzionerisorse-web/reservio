// app/admin/staff/service-orders/page.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useRestaurantStore } from "@/lib/store";
import {
  ClipboardList,
  RefreshCw,
  Printer,
  Save,
  CalendarDays,
  Settings2,
  ArrowLeft,
  Send,
  Users2,
  MessageCircle,
  SendHorizonal,
} from "lucide-react";

type Area = {
  id: string;
  name: string | null;
};

type Department = {
  id: string;
  name?: string | null;
  whatsapp_phone?: string | null;
  notify_whatsapp?: string | null;
  phone?: string | null;
  notify_phone?: string | null;
  telegram_username?: string | null;
  telegram_share?: string | null;
  notify_telegram?: string | null;
};

type ServiceShiftRow = {
  restaurant_id: string;
  service_date: string;
  expected_pax?: number | null;
  label?: string | null;
  notes?: string | null;
};

type ServiceOrderModel = {
  event_type: string;
  event_time: string;
  location: string;
  adults: number;
  children: number;
  contact_name?: string;
  contact_phone?: string;
  menu: string;
  drinks: string;
  dept_tasks: Record<string, string>;
  recommendations: string;
  internal_notes: string;
  updated_at_iso?: string;
  version: number;
};

type SyncedServiceOrderRow = {
  id: string;
  restaurant_id: string;
  service_date: string;
  title?: string | null;
};

type DeliveryApiRow = {
  id?: string | null;
  dispatch_url?: string | null;
};

type RestaurantStoreLike = {
  restaurantId?: unknown;
  restaurant_id?: unknown;
  currentRestaurantId?: unknown;
  restaurant?: { id?: unknown } | null;
} | null;

const MARKER = "WEPAX_SERVICE_ORDER_JSON_V1:";

function cls(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function isISODate(v: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function safeStr(v: unknown, max = 4000) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  return s.length > max ? s.slice(0, max) : s;
}

function asNumberOrNull(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const n = Number(String(v ?? "").trim());
  return Number.isFinite(n) ? n : null;
}

function getErrorMessage(error: unknown, fallback: string) {
  if (typeof error === "object" && error && "message" in error) {
    const maybeMessage = (error as { message?: unknown }).message;
    if (typeof maybeMessage === "string" && maybeMessage.trim()) {
      return maybeMessage;
    }
  }
  return fallback;
}

// DBRaw -> normalize -> UI
function normalizeServiceShiftRow(raw: unknown): ServiceShiftRow | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;

  const restaurant_id = safeStr(r.restaurant_id, 80);
  const service_date = safeStr(r.service_date, 20);
  if (!restaurant_id || !service_date || !isISODate(service_date)) return null;

  const notes = safeStr(r.notes, 20000) || "";
  const label = safeStr(r.label, 120) || "";
  const expected_pax = asNumberOrNull(r.expected_pax);

  return {
    restaurant_id,
    service_date,
    notes: notes ? notes : null,
    label: label ? label : null,
    expected_pax: expected_pax == null ? null : expected_pax,
  };
}

function normalizeArea(raw: unknown): Area | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = safeStr(r.id, 120);
  if (!id) return null;

  const name = safeStr(r.name, 240);
  return {
    id,
    name: name || null,
  };
}

function normalizeDepartment(raw: unknown): Department | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = safeStr(r.id, 120);
  if (!id) return null;

  return {
    id,
    name: safeStr(r.name, 240) || null,
    whatsapp_phone: safeStr(r.whatsapp_phone, 80) || null,
    notify_whatsapp: safeStr(r.notify_whatsapp, 80) || null,
    phone: safeStr(r.phone, 80) || null,
    notify_phone: safeStr(r.notify_phone, 80) || null,
    telegram_username: safeStr(r.telegram_username, 120) || null,
    telegram_share: safeStr(r.telegram_share, 500) || null,
    notify_telegram: safeStr(r.notify_telegram, 120) || null,
  };
}

function getLocalISODate(d: Date) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function makeHalfHourOptions() {
  const out: string[] = [];
  for (let h = 0; h < 24; h++) {
    for (let m = 0; m < 60; m += 30) {
      out.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    }
  }
  return out;
}

function safeParseServiceOrder(notes: string | null | undefined): ServiceOrderModel | null {
  if (!notes) return null;
  const t = notes.trim();
  if (!t.startsWith(MARKER)) return null;
  const json = t.slice(MARKER.length).trim();
  try {
    const obj = JSON.parse(json);
    if (obj && typeof obj === "object") return obj as ServiceOrderModel;
  } catch {
    return null;
  }
  return null;
}

function serializeServiceOrder(model: ServiceOrderModel) {
  return `${MARKER}${JSON.stringify(model)}`;
}

function waMeUrl(phoneRaw: string, message: string) {
  const digits = (phoneRaw || "").replace(/[^\d]/g, "");
  const base = `https://wa.me/${digits}`;
  const text = encodeURIComponent(message);
  return `${base}?text=${text}`;
}

function telegramShareUrl(message: string) {
  const text = encodeURIComponent(message);
  return `https://t.me/share/url?text=${text}`;
}

function clampInt(n: unknown) {
  const numeric =
    typeof n === "number" && Number.isFinite(n)
      ? n
      : parseInt(String(n || "0"), 10);

  if (!Number.isFinite(numeric)) return 0;
  return Math.max(0, Math.floor(numeric));
}

function fmtDateIT(iso: string) {
  const [y, m, d] = iso.split("-").map((v) => parseInt(v, 10));
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function makeRequestId(prefix: string, ...parts: string[]) {
  const base = [prefix, ...parts.map((p) => safeStr(p, 120) || "-")].join("|");
  const rand = Math.random().toString(36).slice(2, 10);
  return `${base}|${Date.now()}|${rand}`;
}

export default function StaffServiceOrdersPage() {
  const router = useRouter();
  const sp = useSearchParams();

  const store = useRestaurantStore() as unknown as RestaurantStoreLike;
  const restaurantId = useMemo(() => {
    const raw =
      store?.restaurantId ??
      store?.restaurant_id ??
      store?.currentRestaurantId ??
      store?.restaurant?.id ??
      null;

    const s = typeof raw === "string" ? raw.trim() : "";
    return s || null;
  }, [store]);

  const todayISO = useMemo(() => getLocalISODate(new Date()), []);
  const [date, setDate] = useState<string>(sp.get("date") || todayISO);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingDeptId, setSendingDeptId] = useState<string | null>(null);
  const [sendingAll, setSendingAll] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<"success" | "error" | "warn">("success");

  function showNotice(message: string, tone: "success" | "error" | "warn" = "success") {
    setNotice(message);
    setNoticeTone(tone);
  }

  const [restaurantName, setRestaurantName] = useState<string>("");

  const [areas, setAreas] = useState<Area[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const timeOptions = useMemo(() => makeHalfHourOptions(), []);

  const emptyModel: ServiceOrderModel = useMemo(
    () => ({
      event_type: "",
      event_time: "",
      location: "",
      adults: 0,
      children: 0,
      contact_name: "",
      contact_phone: "",
      menu: "",
      drinks: "",
      dept_tasks: {},
      recommendations: "",
      internal_notes: "",
      version: 2,
    }),
    [],
  );

  const [model, setModel] = useState<ServiceOrderModel>(emptyModel);
  const [legacyNotes, setLegacyNotes] = useState<string>("");

  useEffect(() => {
    const params = new URLSearchParams(sp.toString());
    params.set("date", date);
    router.replace(`/admin/staff/service-orders?${params.toString()}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setLoading(true);

      if (!restaurantId) {
        setLoading(false);
        return;
      }

      const [rRes, areaRes, depRes, shiftRes] = await Promise.all([
        supabase
          .from("restaurants")
          .select("id,name")
          .eq("id", restaurantId)
          .maybeSingle(),
        supabase
          .from("restaurant_areas")
          .select("id,name")
          .eq("restaurant_id", restaurantId)
          .order("name", { ascending: true }),
        supabase
          .from("ops_departments")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .order("name", { ascending: true }),
        supabase
          .from("service_shifts")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .eq("service_date", date)
          .maybeSingle(),
      ]);

      if (cancelled) return;

      setRestaurantName(safeStr(rRes.data?.name, 240));

      const normalizedAreas: Area[] = [];
      for (const raw of Array.isArray(areaRes.data) ? areaRes.data : []) {
        const n = normalizeArea(raw);
        if (n) normalizedAreas.push(n);
      }
      setAreas(normalizedAreas);

      const normalizedDepartments: Department[] = [];
      for (const raw of Array.isArray(depRes.data) ? depRes.data : []) {
        const n = normalizeDepartment(raw);
        if (n) normalizedDepartments.push(n);
      }
      setDepartments(normalizedDepartments);

      const shift = normalizeServiceShiftRow(shiftRes.data ?? null);
      const parsed = safeParseServiceOrder(shift?.notes);

      if (parsed) {
        setModel({ ...emptyModel, ...parsed });
        setLegacyNotes("");
      } else {
        setLegacyNotes(shift?.notes || "");
        setModel({ ...emptyModel });
      }

      setModel((prev) => {
        const next = { ...prev, dept_tasks: { ...(prev.dept_tasks || {}) } };
        for (const d of normalizedDepartments) {
          if (next.dept_tasks[d.id] == null) next.dept_tasks[d.id] = "";
        }
        return next;
      });

      setLoading(false);
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [restaurantId, date, emptyModel]);

  const locationOptions = useMemo(() => {
    const base = areas.map((a) => (a.name || "").trim()).filter(Boolean);
    return Array.from(new Set([...base, "Altro"]));
  }, [areas]);

  const paxTotal = useMemo(() => {
    const a = clampInt(model.adults);
    const c = clampInt(model.children);
    return { adults: a, children: c, total: a + c };
  }, [model.adults, model.children]);

  function buildServiceOrderPayload(): ServiceOrderModel {
    return {
      ...model,
      adults: clampInt(model.adults),
      children: clampInt(model.children),
      version: model.version || 2,
      updated_at_iso: new Date().toISOString(),
    };
  }

  async function persistServiceShiftNotes(payload: ServiceOrderModel) {
    if (!restaurantId) throw new Error("Ristorante non selezionato.");

    const notes = serializeServiceOrder(payload);

    const up = await supabase
      .from("service_shifts")
      .upsert(
        {
          restaurant_id: restaurantId,
          service_date: date,
          notes,
        },
        { onConflict: "restaurant_id,service_date" },
      )
      .select("*")
      .maybeSingle();

    if (up.error) throw up.error;
    return up.data ?? null;
  }

  async function save() {
    if (!restaurantId) return;
    setSaving(true);

    try {
      const payload = buildServiceOrderPayload();

      await persistServiceShiftNotes(payload);

      try {
        const r = await fetch("/api/admin/service-orders/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            restaurant_id: restaurantId,
            service_date: date,
            event_type: payload.event_type,
            event_time: payload.event_time,
            location: payload.location,
            adults: payload.adults,
            children: payload.children,
            contact_name: (payload.contact_name || "").trim(),
            contact_phone: (payload.contact_phone || "").trim(),
            menu: payload.menu,
            drinks: payload.drinks,
            dept_tasks: payload.dept_tasks || {},
            recommendations: payload.recommendations,
            internal_notes: payload.internal_notes,
          }),
        });

        if (!r.ok) {
          await r.json().catch(() => null);
          showNotice("Salvato, ma la sync vista ufficiale non è riuscita.", "warn");
        } else {
          await r.json().catch(() => null);
          showNotice("Ordine di servizio salvato.", "success");
        }
      } catch {
        showNotice("Salvato, ma la sync vista ufficiale non è riuscita.", "warn");
      }
    } catch (error: unknown) {
      showNotice(getErrorMessage(error, "Errore salvataggio."), "error");
    } finally {
      setSaving(false);
    }
  }

  function findDeptPhone(dept: Department) {
    return (
      dept.whatsapp_phone ||
      dept.notify_whatsapp ||
      dept.phone ||
      dept.notify_phone ||
      ""
    );
  }

  function buildDeptMessage(deptId: string) {
    const dept = departments.find((d) => d.id === deptId);
    const deptName = (dept?.name || "Reparto").toString();

    const lines: string[] = [];

    lines.push(`ORDINE DI SERVIZIO · ${date}`);
    lines.push(`${fmtDateIT(date)}`);
    lines.push("");

    const place = (model.location || "—").trim();
    const time = (model.event_time || "—").trim();
    const type = (model.event_type || "—").trim();

    lines.push(`Evento: ${type}`);
    lines.push(`Luogo: ${place}`);
    lines.push(`Ora: ${time}`);
    lines.push("");

    const cx = (model.contact_name || "").trim();
    const cp = (model.contact_phone || "").trim();
    if (cx || cp) {
      lines.push(`Referente: ${cx || "—"}${cp ? ` · ${cp}` : ""}`);
      lines.push("");
    }

    lines.push(
      `Pax: ${paxTotal.total} (adulti ${paxTotal.adults}${
        paxTotal.children ? ` + bimbi ${paxTotal.children}` : ""
      })`,
    );
    lines.push("");

    if (model.menu?.trim()) {
      lines.push("MENU");
      lines.push(model.menu.trim());
      lines.push("");
    }
    if (model.drinks?.trim()) {
      lines.push("BEVANDE");
      lines.push(model.drinks.trim());
      lines.push("");
    }

    lines.push(`${deptName.toUpperCase()} · COSA FARE`);
    lines.push((model.dept_tasks?.[deptId] || "—").trim() || "—");

    return lines.join("\n");
  }

  function buildDeptShortMessage(deptId: string, dispatchUrl: string) {
    const dept = departments.find((d) => d.id === deptId);
    const deptName = (dept?.name || "Reparto").toString();
    const eventType = (model.event_type || "Servizio").trim() || "Servizio";
    const eventTime = (model.event_time || "—").trim() || "—";
    const place = (model.location || "—").trim() || "—";

    const lines: string[] = [];
    lines.push(`Ordine reparto: ${deptName}`);
    lines.push(`${eventType} · ${date} · ${eventTime}`);
    lines.push(`Luogo: ${place}`);
    lines.push("Apri e compila qui:");
    lines.push(dispatchUrl);

    return lines.join("\n");
  }

  async function ensureSyncedServiceOrder(): Promise<string | null> {
    if (!restaurantId) return null;

    const payload = buildServiceOrderPayload();

    await persistServiceShiftNotes(payload);

    const r = await fetch("/api/admin/service-orders/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurant_id: restaurantId,
        service_date: date,
        event_type: payload.event_type,
        event_time: payload.event_time,
        location: payload.location,
        adults: payload.adults,
        children: payload.children,
        contact_name: (payload.contact_name || "").trim(),
        contact_phone: (payload.contact_phone || "").trim(),
        menu: payload.menu,
        drinks: payload.drinks,
        dept_tasks: payload.dept_tasks || {},
        recommendations: payload.recommendations,
        internal_notes: payload.internal_notes,
      }),
    });

    const json = await r.json().catch(() => null);
    if (!r.ok) {
      throw new Error(
        safeStr(json?.error, 240) || "Errore sincronizzazione ordine di servizio.",
      );
    }

    const row =
      (json?.order as SyncedServiceOrderRow | null) ||
      (json?.item as SyncedServiceOrderRow | null) ||
      (json?.data as SyncedServiceOrderRow | null) ||
      null;

    const orderId = safeStr(row?.id, 80);
    return orderId || null;
  }

  async function createDispatchDelivery(args: {
    orderId: string;
    deptId: string;
    phone: string;
  }): Promise<string | null> {
    const requestId = makeRequestId(
      "dispatch",
      restaurantId || "",
      args.orderId,
      args.deptId,
      date,
    );

    const r = await fetch(
      `/api/admin/service-orders/${encodeURIComponent(args.orderId)}/deliveries`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: args.phone,
          status: "sent_manual",
          generate_dispatch_link: true,
          dispatch_expiry_hours: 72,
          request_id: requestId,
          meta: {
            channel: "whatsapp",
            source: "staff_service_orders_page",
            department_id: args.deptId,
            service_date: date,
          },
        }),
      },
    );

    const json = await r.json().catch(() => null);
    if (!r.ok) {
      throw new Error(safeStr(json?.error, 240) || "Errore creazione link reparto.");
    }

    const delivery =
      (json?.delivery as DeliveryApiRow | null) ||
      (json?.data as DeliveryApiRow | null) ||
      null;

    const dispatchUrl = safeStr(delivery?.dispatch_url, 2000);
    return dispatchUrl || null;
  }

  async function sendWhatsAppDept(deptId: string) {
    const dept = departments.find((d) => d.id === deptId);
    if (!dept) return;

    const phone = findDeptPhone(dept);
    if (!phone) {
      showNotice("Numero WhatsApp non configurato per questo reparto.", "warn");
      return;
    }

    setSendingDeptId(deptId);
    try {
      const orderId = await ensureSyncedServiceOrder();
      if (!orderId) throw new Error("Ordine di servizio non sincronizzato.");

      const dispatchUrl = await createDispatchDelivery({
        orderId,
        deptId,
        phone,
      });

      if (!dispatchUrl) throw new Error("Link reparto non disponibile.");

      const shortMsg = buildDeptShortMessage(deptId, dispatchUrl);
      const url = waMeUrl(phone, shortMsg);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      const msg = buildDeptMessage(deptId);
      const url = waMeUrl(phone, msg);
      window.open(url, "_blank", "noopener,noreferrer");
    } finally {
      setSendingDeptId(null);
    }
  }

  async function sendWhatsAppAll() {
    const list = departments
      .map((d) => ({ id: d.id, phone: findDeptPhone(d) }))
      .filter((x) => !!x.phone);

    if (!list.length) {
      showNotice("Nessun reparto ha WhatsApp configurato.", "warn");
      return;
    }

    setSendingAll(true);

    let orderId: string | null = null;
    try {
      orderId = await ensureSyncedServiceOrder();
    } catch {
      orderId = null;
    }

    let i = 0;
    const tick = async () => {
      const x = list[i];
      if (!x) {
        setSendingAll(false);
        showNotice("Apertura WhatsApp completata per i reparti configurati.", "success");
        return;
      }

      try {
        let url = "";
        if (orderId) {
          const dispatchUrl = await createDispatchDelivery({
            orderId,
            deptId: x.id,
            phone: x.phone,
          });
          if (dispatchUrl) {
            url = waMeUrl(x.phone, buildDeptShortMessage(x.id, dispatchUrl));
          }
        }

        if (!url) {
          url = waMeUrl(x.phone, buildDeptMessage(x.id));
        }

        window.open(url, "_blank", "noopener,noreferrer");
      } catch {
        const fallbackUrl = waMeUrl(x.phone, buildDeptMessage(x.id));
        window.open(fallbackUrl, "_blank", "noopener,noreferrer");
      }

      i += 1;
      if (i < list.length) setTimeout(() => void tick(), 450);
      else setSendingAll(false);
    };

    void tick();
  }

  function sendTelegramDept(deptId: string) {
    const msg = buildDeptMessage(deptId);
    const url = telegramShareUrl(msg);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function sendTelegramAll() {
    const ids = departments.map((d) => d.id).filter(Boolean);
    if (!ids.length) {
      showNotice("Nessun reparto disponibile per Telegram.", "warn");
      return;
    }

    let i = 0;
    const tick = () => {
      const id = ids[i];
      if (!id) {
        showNotice("Apertura Telegram completata per i reparti disponibili.", "success");
        return;
      }

      window.open(telegramShareUrl(buildDeptMessage(id)), "_blank", "noopener,noreferrer");

      i += 1;
      if (i < ids.length) setTimeout(tick, 350);
      else showNotice("Apertura Telegram completata per i reparti disponibili.", "success");
    };

    tick();
  }

  function openPrint() {
    const params = new URLSearchParams();
    params.set("date", date);
    router.push(`/admin/staff/service-orders/print?${params.toString()}`);
  }

  if (!restaurantId) {
    return (
      <div className="min-h-screen bg-slate-950 px-4 py-6 text-slate-50">
        <div className="mx-auto max-w-3xl rounded-2xl border border-amber-400/20 bg-amber-950/10 p-4">
          <div className="font-semibold">Seleziona un ristorante</div>
          <div className="mt-1 text-sm text-amber-200/90">
            Apri Settings e scegli il ristorante per usare Service Orders.
          </div>
          <div className="mt-3">
            <Link
              href="/admin/settings"
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm font-medium hover:bg-white/15"
            >
              <Settings2 className="h-4 w-4" />
              Settings
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 px-4 py-6 text-slate-50">
        <div className="mx-auto max-w-7xl rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="text-sm text-slate-300">Caricamento Service Orders…</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 text-slate-50">
      <div className="sticky top-0 z-10 border-b border-white/10 bg-slate-950/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/5 shadow-[0_0_30px_rgba(56,189,248,0.12)]">
              <ClipboardList className="h-5 w-5 text-slate-200" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs text-slate-300/70">
                {restaurantName || "Ristorante"}
              </div>
              <div className="font-semibold tracking-tight">Service Orders</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm font-medium hover:bg-white/15"
              title="Ricarica"
            >
              <RefreshCw className="h-4 w-4" />
              Ricarica
            </button>

            <Link
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
              href={`/admin/staff/day/${date}`}
            >
              Day Planner
            </Link>
            <Link
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
              href="/admin/staff/schedule"
            >
              Settimana
            </Link>
            <Link
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
              href="/admin/staff/hub"
            >
              Hub
            </Link>
            <Link
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
              href="/admin/staff/config"
            >
              Config
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl space-y-4 px-4 py-5">
        {notice ? (
          <div
            className={cls(
              "flex items-start justify-between gap-3 rounded-2xl px-4 py-3 text-sm",
              noticeTone === "success"
                ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                : noticeTone === "warn"
                  ? "border border-amber-500/30 bg-amber-500/10 text-amber-200"
                  : "border border-rose-500/30 bg-rose-500/10 text-rose-200",
            )}
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-xs opacity-80 hover:opacity-100"
            >
              Chiudi
            </button>
          </div>
        ) : null}

        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.04)] backdrop-blur-xl">
          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <div>
              <label className="text-xs text-slate-300/80">Giorno</label>
              <input
                type="date"
                className="mt-1 rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm text-slate-50 outline-none focus:border-cyan-300/40"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="flex-1" />

            <div className="flex flex-wrap gap-2">
              <button
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
                onClick={openPrint}
                type="button"
              >
                <Printer className="h-4 w-4" />
                Stampa
              </button>

              <button
                className={cls(
                  "inline-flex items-center gap-2 rounded-xl border border-white/10 bg-emerald-500/10 px-3 py-2 text-sm hover:bg-emerald-500/15",
                  saving && "cursor-wait opacity-60",
                )}
                onClick={() => void save()}
                disabled={saving}
                type="button"
              >
                <Save className="h-4 w-4" />
                Salva
              </button>

              <button
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
                onClick={sendTelegramAll}
                type="button"
                title="Apre Telegram share per ogni reparto"
              >
                <SendHorizonal className="h-4 w-4" />
                Telegram a tutti
              </button>

              <button
                className={cls(
                  "inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10",
                  sendingAll && "cursor-wait opacity-60",
                )}
                onClick={() => void sendWhatsAppAll()}
                disabled={sendingAll}
                type="button"
                title="Apre WhatsApp (uno alla volta) per ogni reparto configurato"
              >
                <MessageCircle className="h-4 w-4" />
                {sendingAll ? "Invio in corso…" : "WhatsApp a tutti"}
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.04)] backdrop-blur-xl">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-4">
              <label className="text-xs text-slate-300/80">Tipo evento</label>
              <input
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm text-slate-50 outline-none placeholder:text-slate-400 focus:border-cyan-300/40"
                value={model.event_type}
                onChange={(e) => setModel((p) => ({ ...p, event_type: e.target.value }))}
                placeholder="Compleanno, evento, cena aziendale…"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs text-slate-300/80">Ora</label>
              <select
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm text-slate-50 outline-none focus:border-cyan-300/40"
                value={model.event_time}
                onChange={(e) => setModel((p) => ({ ...p, event_time: e.target.value }))}
              >
                <option value="">—</option>
                {timeOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="text-xs text-slate-300/80">Luogo</label>
              <input
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm text-slate-50 outline-none placeholder:text-slate-400 focus:border-cyan-300/40"
                list="wepax-location-options"
                value={model.location}
                onChange={(e) => setModel((p) => ({ ...p, location: e.target.value }))}
                placeholder="Area o Altro…"
              />
              <datalist id="wepax-location-options">
                {locationOptions.map((o) => (
                  <option key={o} value={o} />
                ))}
              </datalist>
            </div>

            <div className="md:col-span-3">
              <label className="text-xs text-slate-300/80">Pax</label>
              <div className="mt-1 flex items-start gap-2">
                <div className="flex-1">
                  <div className="mb-1 text-[11px] text-slate-300/70">Adulti</div>
                  <input
                    type="number"
                    min={0}
                    className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm text-slate-50 outline-none focus:border-cyan-300/40"
                    value={model.adults}
                    onChange={(e) =>
                      setModel((p) => ({
                        ...p,
                        adults: clampInt(e.target.value),
                      }))
                    }
                    placeholder="0"
                  />
                </div>
                <div className="flex-1">
                  <div className="mb-1 text-[11px] text-slate-300/70">Bambini</div>
                  <input
                    type="number"
                    min={0}
                    className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm text-slate-50 outline-none focus:border-cyan-300/40"
                    value={model.children}
                    onChange={(e) =>
                      setModel((p) => ({
                        ...p,
                        children: clampInt(e.target.value),
                      }))
                    }
                    placeholder="0"
                  />
                </div>
              </div>
              <div className="mt-2 text-xs text-slate-300/80">
                Totale: <span className="font-semibold">{paxTotal.total} pax</span> (
                {paxTotal.adults} adulti
                {paxTotal.children ? ` + ${paxTotal.children} bimbi` : ""})
              </div>
            </div>

            <div className="md:col-span-6">
              <label className="text-xs text-slate-300/80">Referente</label>
              <input
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm text-slate-50 outline-none placeholder:text-slate-400 focus:border-cyan-300/40"
                value={model.contact_name || ""}
                onChange={(e) => setModel((p) => ({ ...p, contact_name: e.target.value }))}
                placeholder="Nome referente (es. William / Responsabile sala / Cliente…) "
              />
            </div>

            <div className="md:col-span-6">
              <label className="text-xs text-slate-300/80">Telefono referente</label>
              <input
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm text-slate-50 outline-none placeholder:text-slate-400 focus:border-cyan-300/40"
                value={model.contact_phone || ""}
                onChange={(e) => setModel((p) => ({ ...p, contact_phone: e.target.value }))}
                placeholder="+39… (opzionale)"
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.04)] backdrop-blur-xl">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm font-semibold">
                  🍽️ Menu
                </span>
                <span className="text-xs text-slate-300/70">
                  Solo ciò che serve, chiaro e operativo.
                </span>
              </div>
              <textarea
                className="min-h-[150px] w-full rounded-2xl border border-white/10 bg-slate-900/60 px-3 py-3 text-sm text-slate-50 outline-none placeholder:text-slate-400 focus:border-cyan-300/40"
                value={model.menu}
                onChange={(e) => setModel((p) => ({ ...p, menu: e.target.value }))}
                placeholder="Dettagli menu…"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm font-semibold">
                  🥂 Bevande
                </span>
                <span className="text-xs text-slate-300/70">
                  Bottiglie, cocktail, timing, extras.
                </span>
              </div>
              <textarea
                className="min-h-[150px] w-full rounded-2xl border border-white/10 bg-slate-900/60 px-3 py-3 text-sm text-slate-50 outline-none placeholder:text-slate-400 focus:border-cyan-300/40"
                value={model.drinks}
                onChange={(e) => setModel((p) => ({ ...p, drinks: e.target.value }))}
                placeholder="Dettagli bevande…"
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 shadow-[0_0_0_1px_rgba(255,255,255,0.04)] backdrop-blur-xl">
          <div className="flex items-start gap-3 border-b border-white/10 px-4 py-3">
            <div className="flex items-center gap-2">
              <Users2 className="h-5 w-5 text-slate-200/80" />
              <div>
                <div className="font-semibold">Cosa devono fare (per reparto)</div>
                <div className="mt-0.5 text-xs text-slate-300/70">
                  Invio pulito: giorno, evento, luogo/ora, pax, menu/bevande, testo del reparto.
                  Niente rumore.
                </div>
              </div>
            </div>

            <div className="ml-auto flex flex-wrap gap-2">
              <button
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
                type="button"
                onClick={sendTelegramAll}
              >
                <SendHorizonal className="h-4 w-4" />
                Telegram a tutti
              </button>
              <button
                className={cls(
                  "inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10",
                  sendingAll && "cursor-wait opacity-60",
                )}
                type="button"
                onClick={() => void sendWhatsAppAll()}
                disabled={sendingAll}
              >
                <MessageCircle className="h-4 w-4" />
                {sendingAll ? "Invio in corso…" : "WhatsApp a tutti"}
              </button>
            </div>
          </div>

          <div className="divide-y divide-white/10">
            {departments.map((d) => {
              const deptName = (d.name || "Reparto").toString();
              const phone = findDeptPhone(d);
              const isSendingThisDept = sendingDeptId === d.id;

              return (
                <div key={d.id} className="px-4 py-4">
                  <div className="flex items-start gap-3">
                    <div className="flex-1">
                      <div className="font-semibold">{deptName}</div>
                      <div className="mt-1 text-xs text-slate-300/70">
                        {phone ? "WhatsApp configurato" : "WhatsApp non configurato"} · Telegram:
                        share rapido
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
                        type="button"
                        onClick={() => sendTelegramDept(d.id)}
                        title="Apri share Telegram"
                      >
                        <SendHorizonal className="h-4 w-4" />
                        Telegram
                      </button>

                      <button
                        className={cls(
                          "inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10",
                          isSendingThisDept && "cursor-wait opacity-60",
                        )}
                        type="button"
                        onClick={() => void sendWhatsAppDept(d.id)}
                        disabled={isSendingThisDept}
                        title={phone ? "Apri WhatsApp" : "Configura numero su ops_departments"}
                      >
                        <Send className="h-4 w-4" />
                        {isSendingThisDept ? "Invio…" : "WhatsApp"}
                      </button>
                    </div>
                  </div>

                  <textarea
                    className="mt-3 min-h-[140px] w-full rounded-2xl border border-white/10 bg-slate-900/60 px-3 py-3 text-sm text-slate-50 outline-none placeholder:text-slate-400 focus:border-cyan-300/40"
                    value={model.dept_tasks?.[d.id] || ""}
                    onChange={(e) =>
                      setModel((p) => ({
                        ...p,
                        dept_tasks: {
                          ...(p.dept_tasks || {}),
                          [d.id]: e.target.value,
                        },
                      }))
                    }
                    placeholder={`Istruzioni per ${deptName}…`}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.04)] backdrop-blur-xl">
          <div className="font-semibold">Note interne (solo stampa)</div>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-6">
              <label className="text-xs text-slate-300/80">Raccomandazioni</label>
              <textarea
                className="mt-1 min-h-[140px] w-full rounded-2xl border border-white/10 bg-slate-900/60 px-3 py-3 text-sm text-slate-50 outline-none placeholder:text-slate-400 focus:border-cyan-300/40"
                value={model.recommendations}
                onChange={(e) => setModel((p) => ({ ...p, recommendations: e.target.value }))}
                placeholder="Allergeni, timing, preferenze, criticità…"
              />
            </div>
            <div className="md:col-span-6">
              <label className="text-xs text-slate-300/80">Note</label>
              <textarea
                className="mt-1 min-h-[140px] w-full rounded-2xl border border-white/10 bg-slate-900/60 px-3 py-3 text-sm text-slate-50 outline-none placeholder:text-slate-400 focus:border-cyan-300/40"
                value={model.internal_notes}
                onChange={(e) => setModel((p) => ({ ...p, internal_notes: e.target.value }))}
                placeholder="Note operative interne…"
              />
            </div>
          </div>

          {legacyNotes ? (
            <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-950/10 p-3 text-sm">
              <div className="font-semibold text-amber-200/90">Nota</div>
              <div className="mt-1 text-xs text-amber-200/70">
                C’erano note precedenti. Le trovi qui sotto:
              </div>
              <pre className="mt-2 whitespace-pre-wrap text-xs text-amber-100/90">
                {legacyNotes}
              </pre>
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-2 pb-10 text-xs text-slate-400/70">
          <ArrowLeft className="h-4 w-4" />
          <Link href="/admin/staff/hub" className="hover:text-slate-200">
            Torna allo Staff Hub
          </Link>
          <span className="opacity-50">·</span>
          <Link
            href={`/admin/staff/day/${date}`}
            className="inline-flex items-center gap-2 hover:text-slate-200"
          >
            <CalendarDays className="h-4 w-4" />
            Apri Day Planner
          </Link>
        </div>
      </div>
    </div>
  );
}