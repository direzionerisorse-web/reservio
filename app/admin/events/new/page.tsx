// app/admin/events/new/page.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Plus,
  Clock4,
  FileText,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Save,
  Sparkles,
  UserRound,
  UsersRound,
  UtensilsCrossed,
  MapPin,
  ShieldCheck,
  BadgeEuro,
  WalletCards,
  Search,
  Clipboard,
} from "lucide-react";
import { useRestaurantStore } from "@/lib/store";
import { supabase } from "@/lib/supabaseClient";

type SaveMode = "stay" | "open_sheet";

type FormState = {
  fullName: string;
  customerId: string;
  phone: string;
  email: string;
  preferredDate: string;
  preferredTime: string;
  guestsTotal: string;
  adults: string;
  children: string;
  eventType: string;
  preferredAreaId: string;
  preferredAreaIds: string[];
  menuTemplateId: string;
  menuItems: string[];
  menuName: string;
  menuAdultPrice: string;
  menuChildPrice: string;
  menuNotes: string;
  message: string;
  privacyConsent: boolean;
  marketingConsent: boolean;
};

type RestaurantArea = {
  id: string;
  name: string;
  public_visible?: boolean | null;
  event_visible?: boolean | null;
};

type MenuPreset = {
  id: string;
  name: string;
  target: string;
  adultPrice: number;
  childPrice: number;
  notes: string;
  items: string[];
};

type EventMenusResponse = {
  ok?: boolean;
  menus?: unknown[];
  error?: string;
};

type EventTimeOption = {
  time: string;
  label: string;
  available: number;
  capacity: number;
  booked: number;
  disabled: boolean;
  tone: string;
};

type EventOptionsResponse = {
  ok?: boolean;
  timeOptions?: EventTimeOption[];
  warning?: string;
  error?: string;
};

type CopiedCustomer = {
  id?: string;
  restaurantId?: string;
  name?: string;
  phone?: string;
  email?: string;
  copiedAt?: string;
};

type CustomerOption = {
  id: string;
  name: string;
  phone: string;
  email: string;
};

const EVENT_QUOTE_CUSTOMER_CLIPBOARD_KEY =
  "wepax:event-quote-customer-clipboard:v1";

function isSolstitiumPreview() {
  return (
    typeof window !== "undefined" &&
    (window.location.pathname === "/preview" ||
      window.location.pathname.startsWith("/preview/"))
  );
}

const INITIAL_FORM: FormState = {
  fullName: "",
  customerId: "",
  phone: "",
  email: "",
  preferredDate: "",
  preferredTime: "",
  guestsTotal: "",
  adults: "",
  children: "",
  eventType: "",
  preferredAreaId: "",
  preferredAreaIds: [],
  menuTemplateId: "",
  menuItems: [],
  menuName: "",
  menuAdultPrice: "",
  menuChildPrice: "",
  menuNotes: "",
  message: "",
  privacyConsent: false,
  marketingConsent: false,
};

const EVENT_TYPES = [
  "Compleanno",
  "Battesimo",
  "Comunione / Cresima",
  "Cena aziendale",
  "Laurea",
  "Anniversario",
  "Matrimonio",
  "Evento privato",
  "Altro",
];

function safeText(value: unknown, max = 500) {
  return String(value || "")
    .trim()
    .slice(0, Math.max(0, max));
}

function numberFromText(value: string) {
  const n = Number(String(value || "").replace(",", "."));
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.floor(n));
}

function moneyFromText(value: string) {
  const n = Number(
    String(value || "")
      .replace(/\./g, "")
      .replace(",", ".")
      .trim(),
  );

  if (!Number.isFinite(n)) return 0;
  return Math.max(0, n);
}

function formatEuro(value: number) {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

async function getAccessToken(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

function normalizeArea(row: unknown): RestaurantArea | null {
  if (!row || typeof row !== "object" || Array.isArray(row)) return null;

  const source = row as Record<string, unknown>;
  const id = safeText(source.id);
  const name = safeText(source.name);

  if (!id || !name) return null;

  return {
    id,
    name,
    public_visible:
      typeof source.public_visible === "boolean" ? source.public_visible : null,
    event_visible:
      typeof source.event_visible === "boolean" ? source.event_visible : null,
  };
}

function todayISODate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function normalizeCopiedCustomer(value: unknown): CopiedCustomer | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const name = safeText(source.name);
  const phone = safeText(source.phone);
  const email = safeText(source.email);
  const id = safeText(source.id);
  const restaurantId = safeText(source.restaurantId ?? source.restaurant_id);

  if (!id && !name && !phone && !email) return null;

  return {
    id,
    restaurantId,
    name,
    phone,
    email,
    copiedAt: safeText(source.copiedAt),
  };
}

function normalizeCustomerOption(value: unknown): CustomerOption | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const id = safeText(source.id);
  const fullName = safeText(source.full_name);
  const firstName = safeText(source.first_name);
  const lastName = safeText(source.last_name);
  const name =
    safeText(source.name) ||
    fullName ||
    [firstName, lastName].filter(Boolean).join(" ").trim();

  if (!id || !name) return null;

  return {
    id,
    name,
    phone: safeText(source.phone),
    email: safeText(source.email),
  };
}

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function isDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00`);
  return !Number.isNaN(parsed.getTime());
}

function getPresetById(id: string, presets: MenuPreset[]) {
  return presets.find((preset) => preset.id === id) || null;
}

function parseMenuItemsParam(value: string) {
  if (!value) return [];

  try {
    const parsed = JSON.parse(value) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.map((item) => safeText(item, 220)).filter(Boolean);
    }
  } catch {
    // I link esistenti inviano le portate separate da righe.
  }

  return value
    .split(/\r?\n/)
    .map((item) => safeText(item.replace(/^[-•]\s*/, ""), 220))
    .filter(Boolean);
}

function normalizeEventMenuPreset(value: unknown): MenuPreset | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const source = value as Record<string, unknown>;
  const id = safeText(source.id);
  const name = safeText(source.name);
  if (!id || !name) return null;

  const items = Array.isArray(source.items)
    ? source.items.map((item) => safeText(item, 220)).filter(Boolean)
    : [];

  return {
    id,
    name,
    target: safeText(source.target, 220) || "Evento su misura",
    adultPrice: moneyFromText(String(source.adultPrice ?? source.adult_price ?? "")),
    childPrice: moneyFromText(String(source.childPrice ?? source.child_price ?? "")),
    notes:
      safeText(source.notes, 1200) || "Proposta personalizzata del ristorante.",
    items,
  };
}

function buildMenuBlock(input: {
  form: FormState;
  selectedPreset: MenuPreset | null;
  adults: number;
  children: number;
  total: number;
}) {
  const menuName = safeText(input.form.menuName);
  const menuNotes = safeText(input.form.menuNotes);
  const adultPrice = moneyFromText(input.form.menuAdultPrice);
  const childPrice = moneyFromText(input.form.menuChildPrice);

  if (
    !input.form.menuTemplateId &&
    !menuName &&
    !menuNotes &&
    adultPrice <= 0 &&
    childPrice <= 0
  ) {
    return "";
  }

  const adultTotal = input.adults * adultPrice;
  const childTotal = input.children * childPrice;
  const quoteTotal = adultTotal + childTotal;

  const presetItems = input.form.menuItems.length
    ? input.form.menuItems
    : input.selectedPreset?.items || [];

  return [
    "Menu indicativo",
    `Proposta: ${menuName || input.selectedPreset?.name || "Da definire"}`,
    input.selectedPreset?.target ? `Adatto per: ${input.selectedPreset.target}` : "",
    adultPrice > 0 ? `Prezzo adulto: ${formatEuro(adultPrice)}` : "",
    childPrice > 0 ? `Prezzo bambino: ${formatEuro(childPrice)}` : "",
    quoteTotal > 0
      ? `Totale indicativo: ${formatEuro(quoteTotal)} (${input.adults} adulti, ${input.children} bambini)`
      : "",
    menuNotes ? `Note menu: ${menuNotes}` : "",
    presetItems.length ? `Portate base: ${presetItems.join(" • ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function FieldLabel({
  icon,
  label,
  required,
}: {
  icon: JSX.Element;
  label: string;
  required?: boolean;
}) {
  return (
    <div className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-[0.14em] text-slate-500">
      {icon}
      <span>{label}</span>
      {required ? <span className="text-amber-200">*</span> : null}
    </div>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
  type = "text",
  required,
  autoComplete,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
  autoComplete?: string;
}) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      type={type}
      required={required}
      autoComplete={autoComplete}
      className="w-full rounded-2xl bg-slate-950/55 px-4 py-3 text-sm text-slate-100 outline-none ring-1 ring-white/[0.08] transition placeholder:text-slate-600 focus:ring-cyan-300/45"
    />
  );
}

function SelectInput({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-2xl bg-slate-950/55 px-4 py-3 text-sm text-slate-100 outline-none ring-1 ring-white/[0.08] transition focus:ring-cyan-300/45"
    >
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}

function SummaryItem({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-2xl bg-slate-950/40 px-3 py-2 ring-1 ring-white/[0.05]">
      <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-600">
        {label}
      </div>
      <div className="mt-1 truncate text-sm font-black text-slate-100">
        {value || "—"}
      </div>
    </div>
  );
}

export default function AdminEventsNewPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedDate = safeText(searchParams.get("date"));
  const requestedDateIsValid = isDateKey(requestedDate);
  const requestedMenuId = safeText(
    searchParams.get("menuId") ||
      searchParams.get("menuTemplateId") ||
      searchParams.get("template"),
  );
  const requestedMenuName = safeText(searchParams.get("menuName"));
  const requestedMenuAdultPrice = safeText(
    searchParams.get("menuAdultPrice") || searchParams.get("adultPrice"),
  );
  const requestedMenuChildPrice = safeText(
    searchParams.get("menuChildPrice") || searchParams.get("childPrice"),
  );
  const requestedMenuNotes = safeText(searchParams.get("menuNotes"), 2_000);
  const requestedMenuItems = useMemo(
    () => parseMenuItemsParam(safeText(searchParams.get("items"), 8_000)),
    [searchParams],
  );
  const requestedAdults = safeText(searchParams.get("adults"));
  const requestedChildren = safeText(searchParams.get("children"));
  const requestedGuests = safeText(
    searchParams.get("guests") || searchParams.get("guestsTotal"),
  );
  const requestedCustomerId = safeText(
    searchParams.get("customerId") || searchParams.get("customer_id"),
  );
  const requestedCustomerName = safeText(
    searchParams.get("customerName") ||
      searchParams.get("clientName") ||
      searchParams.get("fullName") ||
      searchParams.get("name"),
  );
  const requestedCustomerPhone = safeText(
    searchParams.get("customerPhone") ||
      searchParams.get("clientPhone") ||
      searchParams.get("phone"),
  );
  const requestedCustomerEmail = safeText(
    searchParams.get("customerEmail") ||
      searchParams.get("clientEmail") ||
      searchParams.get("email"),
  );

  const restaurantId = useRestaurantStore((s: any) => {
    return (s?.restaurantId ||
      s?.restaurant_id ||
      s?.selectedRestaurantId ||
      s?.selectedRestaurant?.id ||
      null) as string | null;
  });

  const rid = useMemo(() => String(restaurantId || "").trim(), [restaurantId]);
  const locked = !rid;

  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [saving, setSaving] = useState<SaveMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);
  const [areas, setAreas] = useState<RestaurantArea[]>([]);
  const [areasLoading, setAreasLoading] = useState(false);
  const [areasError, setAreasError] = useState<string | null>(null);
  const [menuPresets, setMenuPresets] = useState<MenuPreset[]>([]);
  const [menuPresetsLoading, setMenuPresetsLoading] = useState(false);
  const [menuPresetsError, setMenuPresetsError] = useState<string | null>(null);
  const [eventTimes, setEventTimes] = useState<EventTimeOption[]>([]);
  const [eventTimesLoading, setEventTimesLoading] = useState(false);
  const [eventTimesMessage, setEventTimesMessage] = useState<string | null>(null);
  const [copiedCustomer, setCopiedCustomer] = useState<CopiedCustomer | null>(null);
  const [customerOptions, setCustomerOptions] = useState<CustomerOption[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const requestIdRef = useRef("");

  useEffect(() => {
    if (!requestedDateIsValid) return;
    setForm((old) => {
      if (old.preferredDate === requestedDate) return old;
      return { ...old, preferredDate: requestedDate };
    });
  }, [requestedDate, requestedDateIsValid]);

  useEffect(() => {
    if (!requestedAdults && !requestedChildren && !requestedGuests) return;
    setForm((old) => ({
      ...old,
      adults: requestedAdults || old.adults,
      children: requestedChildren || old.children,
      guestsTotal: requestedGuests || old.guestsTotal,
    }));
  }, [requestedAdults, requestedChildren, requestedGuests]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(EVENT_QUOTE_CUSTOMER_CLIPBOARD_KEY);
      const candidate = raw ? normalizeCopiedCustomer(JSON.parse(raw)) : null;
      setCopiedCustomer(
        candidate?.restaurantId && candidate.restaurantId !== rid
          ? null
          : candidate,
      );
    } catch {
      setCopiedCustomer(null);
    }
  }, [rid]);

  useEffect(() => {
    if (
      !requestedCustomerId &&
      !requestedCustomerName &&
      !requestedCustomerPhone &&
      !requestedCustomerEmail
    ) {
      return;
    }

    setForm((old) => ({
      ...old,
      customerId: requestedCustomerId || old.customerId,
      fullName: requestedCustomerName || old.fullName,
      phone: requestedCustomerPhone || old.phone,
      email: requestedCustomerEmail || old.email,
    }));
  }, [
    requestedCustomerId,
    requestedCustomerName,
    requestedCustomerPhone,
    requestedCustomerEmail,
  ]);

  useEffect(() => {
    if (
      !requestedMenuId &&
      !requestedMenuName &&
      !requestedMenuAdultPrice &&
      !requestedMenuChildPrice &&
      !requestedMenuNotes &&
      requestedMenuItems.length === 0
    ) {
      return;
    }

    setForm((old) => ({
      ...old,
      menuTemplateId: requestedMenuId || old.menuTemplateId,
      menuItems: requestedMenuItems.length
        ? requestedMenuItems
        : old.menuItems,
      menuName: requestedMenuName || old.menuName,
      menuAdultPrice: requestedMenuAdultPrice || old.menuAdultPrice,
      menuChildPrice: requestedMenuChildPrice || old.menuChildPrice,
      menuNotes: requestedMenuNotes || old.menuNotes,
    }));
  }, [
    requestedMenuId,
    requestedMenuName,
    requestedMenuAdultPrice,
    requestedMenuChildPrice,
    requestedMenuNotes,
    requestedMenuItems,
  ]);

  const adults = numberFromText(form.adults);
  const children = numberFromText(form.children);
  const guestsTotal = numberFromText(form.guestsTotal);
  const calculatedGuests = guestsTotal > 0 ? guestsTotal : adults + children;
  const quoteAdults = adults + children > 0 ? adults : guestsTotal;
  const quoteChildren = adults + children > 0 ? children : 0;

  const menuAdultPrice = moneyFromText(form.menuAdultPrice);
  const menuChildPrice = moneyFromText(form.menuChildPrice);
  const menuQuoteTotal =
    quoteAdults * menuAdultPrice + quoteChildren * menuChildPrice;

  const selectedMenuPreset = useMemo(() => {
    return getPresetById(form.menuTemplateId, menuPresets);
  }, [form.menuTemplateId, menuPresets]);

  const selectedEventTime = useMemo(() => {
    if (!form.preferredTime) return null;
    return eventTimes.find((slot) => slot.time === form.preferredTime) ?? null;
  }, [eventTimes, form.preferredTime]);

  const selectedAreas = useMemo(() => {
    const selectedIds = form.preferredAreaIds.length
      ? form.preferredAreaIds
      : form.preferredAreaId
        ? [form.preferredAreaId]
        : [];
    return selectedIds
      .map((id) => areas.find((area) => area.id === id) ?? null)
      .filter((area): area is RestaurantArea => area !== null);
  }, [areas, form.preferredAreaId, form.preferredAreaIds]);

  const selectedArea = selectedAreas[0] ?? null;

  const customerMatches = useMemo(() => {
    const query = normalizeSearch([form.fullName, form.phone, form.email].join(" "));
    if (query.length < 2) return [];

    return customerOptions
      .filter((customer) => {
        const haystack = normalizeSearch(
          [customer.name, customer.phone, customer.email].join(" "),
        );
        return haystack.includes(query) || query.includes(haystack);
      })
      .slice(0, 6);
  }, [customerOptions, form.email, form.fullName, form.phone]);

  const selectedCustomerName = useMemo(() => {
    if (!form.customerId) return "";
    return (
      customerOptions.find((customer) => customer.id === form.customerId)?.name ||
      form.fullName
    );
  }, [customerOptions, form.customerId, form.fullName]);

  useEffect(() => {
    let alive = true;

    async function loadEventTimes() {
      const date = safeText(form.preferredDate, 10);

      if (!rid || !isDateKey(date)) {
        if (alive) {
          setEventTimes([]);
          setEventTimesMessage(
            date ? "Data evento non valida." : "Scegli una data per caricare gli orari del ristorante.",
          );
          setEventTimesLoading(false);
        }
        return;
      }

      setEventTimesLoading(true);
      setEventTimesMessage(null);

      try {
        if (isSolstitiumPreview()) {
          const previewTimes: EventTimeOption[] = [
            { time: "19:00", label: "19:00", available: 40, capacity: 60, booked: 20, disabled: false, tone: "green" },
            { time: "20:00", label: "20:00", available: 28, capacity: 60, booked: 32, disabled: false, tone: "green" },
            { time: "21:00", label: "21:00", available: 16, capacity: 60, booked: 44, disabled: false, tone: "yellow" },
          ];
          if (alive) {
            setEventTimes(previewTimes);
            setEventTimesMessage(null);
            setForm((old) => old.preferredTime ? old : { ...old, preferredTime: previewTimes[0].time });
          }
          return;
        }

        const qs = new URLSearchParams();
        qs.set("date", date);

        const res = await fetch(`/api/events/options?${qs.toString()}`, {
          method: "GET",
          cache: "no-store",
        });

        const payload = (await res.json().catch(() => null)) as
          | EventOptionsResponse
          | null;

        if (!res.ok || payload?.ok === false) {
          throw new Error(payload?.error || "Orari evento non disponibili.");
        }

        const nextTimes = Array.isArray(payload?.timeOptions)
          ? payload.timeOptions.filter((slot) => safeText(slot.time, 5))
          : [];

        if (alive) {
          setEventTimes(nextTimes);
          setEventTimesMessage(
            payload?.warning ||
              (nextTimes.length ? null : "Nessun orario disponibile per questa data."),
          );
          setForm((old) => {
            if (!old.preferredTime) return old;
            const stillExists = nextTimes.some(
              (slot) => slot.time === old.preferredTime,
            );
            return stillExists ? old : { ...old, preferredTime: "" };
          });
        }
      } catch (e) {
        if (alive) {
          setEventTimes([]);
          setEventTimesMessage(
            e instanceof Error ? e.message : "Orari evento non disponibili.",
          );
          setForm((old) =>
            old.preferredTime ? { ...old, preferredTime: "" } : old,
          );
        }
      } finally {
        if (alive) setEventTimesLoading(false);
      }
    }

    void loadEventTimes();

    return () => {
      alive = false;
    };
  }, [form.preferredDate, rid]);

  useEffect(() => {
    let alive = true;

    async function loadCustomers() {
      if (!rid) {
        if (alive) setCustomerOptions([]);
        return;
      }

      setCustomersLoading(true);

      try {
        const { data, error } = await supabase
          .from("customers")
          .select("id,name,full_name,first_name,last_name,phone,email")
          .eq("restaurant_id", rid)
          .order("name", { ascending: true })
          .limit(500);

        if (error) throw error;

        const next = Array.isArray(data)
          ? data
              .map((item) => normalizeCustomerOption(item))
              .filter((item): item is CustomerOption => item !== null)
          : [];

        if (alive) setCustomerOptions(next);
      } catch {
        if (alive) setCustomerOptions([]);
      } finally {
        if (alive) setCustomersLoading(false);
      }
    }

    void loadCustomers();

    return () => {
      alive = false;
    };
  }, [rid]);

  useEffect(() => {
    let alive = true;

    async function loadEventMenus() {
      if (!rid) {
        if (alive) {
          setMenuPresets([]);
          setMenuPresetsError(null);
          setMenuPresetsLoading(false);
        }
        return;
      }

      setMenuPresetsLoading(true);
      setMenuPresetsError(null);

      try {
        if (isSolstitiumPreview()) {
          const previewMenus: MenuPreset[] = [
            { id: "menu-preview-degustazione", name: "Degustazione Solstitium", target: "Cena degustazione", adultPrice: 58, childPrice: 28, notes: "Percorso stagionale in 5 portate.", items: ["Benvenuto dello chef", "Antipasto stagionale", "Primo del giorno", "Secondo del giorno", "Dessert"] },
            { id: "menu-preview-classico", name: "Menu classico", target: "Evento privato", adultPrice: 42, childPrice: 22, notes: "Proposta conviviale per gruppi.", items: ["Antipasto misto", "Primo a scelta", "Secondo con contorno", "Dessert"] },
          ];
          if (alive) {
            setMenuPresets(previewMenus);
            setMenuPresetsError(null);
          }
          return;
        }

        const qs = new URLSearchParams();
        qs.set("restaurantId", rid);

        const res = await fetch(`/api/admin/events/menus?${qs.toString()}`, {
          method: "GET",
          cache: "no-store",
          headers: {
            "x-restaurant-id": rid,
          },
        });

        const payload = (await res.json().catch(() => null)) as
          | EventMenusResponse
          | null;

        if (!res.ok || payload?.ok === false) {
          throw new Error(payload?.error || "Menu eventi non disponibili.");
        }

        const nextMenus = Array.isArray(payload?.menus)
          ? payload.menus
              .map((item) => normalizeEventMenuPreset(item))
              .filter((item): item is MenuPreset => item !== null)
          : [];

        if (alive) {
          setMenuPresets(nextMenus);
          setForm((old) => {
            if (!old.menuTemplateId) return old;
            const stillExists = nextMenus.some(
              (menu) => menu.id === old.menuTemplateId,
            );
            return stillExists ? old : { ...old, menuTemplateId: "" };
          });
        }
      } catch (e) {
        if (alive) {
          setMenuPresets([]);
          setMenuPresetsError(
            e instanceof Error ? e.message : "Menu eventi non disponibili.",
          );
        }
      } finally {
        if (alive) setMenuPresetsLoading(false);
      }
    }

    void loadEventMenus();

    return () => {
      alive = false;
    };
  }, [rid]);

  useEffect(() => {
    let alive = true;

    async function loadAreas() {
      try {
        setAreasError(null);
        setAreasLoading(true);

        if (!rid) {
          if (alive) {
            setAreas([]);
            setAreasLoading(false);
          }
          return;
        }

        let nextAreas: RestaurantArea[];
        if (isSolstitiumPreview()) {
          const { data, error } = await supabase
            .from("restaurant_areas")
            .select("*")
            .eq("restaurant_id", rid);
          if (error) throw error;
          nextAreas = (Array.isArray(data) ? data : [])
            .map((item) => normalizeArea({ ...(item as any), event_visible: true }))
            .filter((item): item is RestaurantArea => item !== null);
        } else {
          const token = await getAccessToken();
          const qs = `?restaurant_id=${encodeURIComponent(rid)}`;
          const res = await fetch(`/api/areas${qs}`, {
            method: "GET",
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
            credentials: "include",
            cache: "no-store",
          });
          const payload = (await res.json().catch(() => null)) as
            | { areas?: unknown[]; error?: string; message?: string }
            | null;
          if (!res.ok) {
            throw new Error(
              payload?.error ||
                payload?.message ||
                `Caricamento aree non riuscito (codice ${res.status})`,
            );
          }
          nextAreas = Array.isArray(payload?.areas)
            ? payload.areas
                .map((item) => normalizeArea(item))
                .filter((item): item is RestaurantArea => item !== null)
                .filter((area) => area.event_visible === true)
            : [];
        }

        if (alive) {
          setAreas(nextAreas);
          setForm((old) => {
            const nextAreaIds = old.preferredAreaIds.filter((id) =>
              nextAreas.some((area) => area.id === id),
            );
            const fallbackAreaId = nextAreas.some(
              (area) => area.id === old.preferredAreaId,
            )
              ? old.preferredAreaId
              : "";
            const preferredAreaId = nextAreaIds[0] || fallbackAreaId;

            if (
              preferredAreaId === old.preferredAreaId &&
              nextAreaIds.length === old.preferredAreaIds.length
            ) {
              return old;
            }

            return {
              ...old,
              preferredAreaId,
              preferredAreaIds: nextAreaIds,
            };
          });
        }
      } catch (e) {
        if (alive) {
          setAreas([]);
          setAreasError(
            e instanceof Error ? e.message : "Errore caricamento aree.",
          );
        }
      } finally {
        if (alive) setAreasLoading(false);
      }
    }

    void loadAreas();

    return () => {
      alive = false;
    };
  }, [rid]);

  const canSave = useMemo(() => {
    if (locked) return false;
    if (!safeText(form.fullName)) return false;
    if (!safeText(form.phone) && !safeText(form.email)) return false;
    if (!safeText(form.preferredDate)) return false;
    if (!safeText(form.preferredTime)) return false;
    if (calculatedGuests <= 0) return false;
    return true;
  }, [locked, form, calculatedGuests]);

  const workflowSteps = useMemo(
    () => [
      {
        label: "Cliente",
        complete:
          Boolean(safeText(form.fullName)) &&
          Boolean(safeText(form.phone) || safeText(form.email)),
      },
      {
        label: "Data e persone",
        complete:
          Boolean(form.preferredDate && form.preferredTime) &&
          calculatedGuests > 0,
      },
      { label: "Aree", complete: selectedAreas.length > 0 },
      {
        label: "Menu",
        complete: Boolean(form.menuTemplateId || safeText(form.menuName)),
      },
      { label: "Riepilogo", complete: canSave },
    ],
    [calculatedGuests, canSave, form, selectedAreas.length],
  );

  const updateForm = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((old) => ({
      ...old,
      ...(key === "fullName" || key === "phone" || key === "email"
        ? { customerId: "" }
        : {}),
      [key]: value,
    }));
    setSavedName(null);
    setError(null);
  };

  const selectCustomer = (customer: CustomerOption) => {
    setForm((old) => ({
      ...old,
      customerId: customer.id,
      fullName: customer.name || old.fullName,
      phone: customer.phone || old.phone,
      email: customer.email || old.email,
    }));
    setSavedName(null);
    setError(null);
  };

  const pasteCopiedCustomer = () => {
    if (!copiedCustomer) return;

    setForm((old) => ({
      ...old,
      customerId: copiedCustomer.id || old.customerId,
      fullName: copiedCustomer.name || old.fullName,
      phone: copiedCustomer.phone || old.phone,
      email: copiedCustomer.email || old.email,
    }));
    setSavedName(null);
    setError(null);
  };

  const handleMenuPresetChange = (presetId: string) => {
    const preset = getPresetById(presetId, menuPresets);

    setSavedName(null);
    setError(null);

    if (!preset) {
      setForm((old) => ({
        ...old,
        menuTemplateId: "",
        menuItems: [],
        menuName: "",
        menuAdultPrice: "",
        menuChildPrice: "",
        menuNotes: "",
      }));
      return;
    }

    setForm((old) => ({
      ...old,
      menuTemplateId: preset.id,
      menuItems: preset.items,
      menuName: preset.name,
      menuAdultPrice: preset.adultPrice > 0 ? String(preset.adultPrice) : "",
      menuChildPrice: preset.childPrice > 0 ? String(preset.childPrice) : "",
      menuNotes: preset.notes,
    }));
  };

  const togglePreferredArea = (areaId: string) => {
    setForm((old) => {
      const isSelected = old.preferredAreaIds.includes(areaId);
      const preferredAreaIds = isSelected
        ? old.preferredAreaIds.filter((id) => id !== areaId)
        : [...old.preferredAreaIds, areaId];

      return {
        ...old,
        preferredAreaIds,
        preferredAreaId: preferredAreaIds[0] || "",
      };
    });
    setSavedName(null);
    setError(null);
  };

  const submit = async (mode: SaveMode) => {
    try {
      if (!canSave || saving) return;

      setSaving(mode);
      setError(null);
      setSavedName(null);

      const menuBlock = buildMenuBlock({
        form,
        selectedPreset: selectedMenuPreset,
        adults: quoteAdults,
        children: quoteChildren,
        total: calculatedGuests,
      });

      const finalMessage = [safeText(form.message), menuBlock]
        .filter(Boolean)
        .join("\n\n");

      if (!requestIdRef.current) {
        requestIdRef.current =
          globalThis.crypto?.randomUUID?.() ||
          `event-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      }

      const res = await fetch("/api/events/manage", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": requestIdRef.current,
        },
        cache: "no-store",
        body: JSON.stringify({
          full_name: form.fullName,
          phone: form.phone,
          email: form.email,
          preferred_date: form.preferredDate,
          preferred_time: form.preferredTime,
          adults: quoteAdults,
          children: quoteChildren,
          event_type: form.eventType,
          preferred_area: selectedArea?.name || "",
          preferred_area_id: selectedArea?.id || "",
          preferred_area_ids: selectedAreas.map((area) => area.id),
          customer_id: form.customerId,
          menu_template_id: form.menuTemplateId,
          menu_name:
            safeText(form.menuName) || selectedMenuPreset?.name || "",
          menu_target: selectedMenuPreset?.target || "",
          menu_adult_price: menuAdultPrice,
          menu_child_price: menuChildPrice,
          menu_notes: form.menuNotes,
          menu_items: form.menuItems.length
            ? form.menuItems
            : selectedMenuPreset?.items || [],
          quote_total: menuQuoteTotal,
          quote_adults: quoteAdults,
          quote_children: quoteChildren,
          message: finalMessage,
          customer_notes: form.message,
          privacy_consent: form.privacyConsent,
          marketing_consent: form.marketingConsent,
          request_id: requestIdRef.current,
        }),
      });

      const payload = (await res.json().catch(() => null)) as
        | {
            ok?: boolean;
            reason?: string;
            error?: string;
            inquiry?: { id?: string; full_name?: string | null };
          }
        | null;

      if (!res.ok || payload?.ok === false) {
        throw new Error(
          payload?.reason ||
            payload?.error ||
            `Salvataggio non riuscito (codice ${res.status})`,
        );
      }

      const name = safeText(payload?.inquiry?.full_name) || safeText(form.fullName);
      const createdId = safeText(payload?.inquiry?.id);
      setSavedName(name);
      requestIdRef.current = "";
      setForm({
        ...INITIAL_FORM,
        preferredDate: requestedDateIsValid ? requestedDate : "",
      });

      if (mode === "open_sheet") {
        router.push(
          createdId
            ? `/admin/events/manage/${encodeURIComponent(createdId)}`
            : "/admin/events/manage",
        );
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Salvataggio non riuscito. Controlla i dati e riprova.",
      );
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-2 sm:px-4">
      <header className="rounded-2xl border border-white/10 bg-[#151512] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Link
            href="/admin/events"
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-2xl bg-white/[0.045] px-3 py-2 text-sm font-bold text-slate-300 ring-1 ring-white/[0.08] transition hover:bg-white/[0.08] hover:text-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna a eventi e preventivi
          </Link>

          <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-300/10 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-emerald-100 ring-1 ring-emerald-300/20">
            <Plus className="h-3.5 w-3.5" />
            Nuovo preventivo
          </div>

          <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-50 md:text-4xl">
            Inserisci una richiesta evento
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Usa questa pagina quando il cliente chiama, scrive o passa al banco.
            Inserisci i dati essenziali e salva la richiesta da lavorare.
          </p>

          {requestedDateIsValid ? (
            <div className="mt-4 inline-flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-500/[0.08] px-4 py-3 text-sm font-semibold text-emerald-100">
              <CalendarDays className="h-4 w-4" />
              Data già impostata: {requestedDate}
              <Link
                href="/admin/events/manage?view=calendar"
                prefetch={false}
                className="rounded-xl border border-emerald-300/20 bg-black/15 px-3 py-1.5 text-xs font-black text-emerald-50 transition hover:bg-emerald-400/10"
              >
                Torna al calendario
              </Link>
            </div>
          ) : null}

          {locked ? (
            <p className="mt-3 rounded-2xl bg-amber-300/10 px-4 py-3 text-sm font-semibold text-amber-100 ring-1 ring-amber-300/20">
              Per salvare una richiesta, seleziona prima il ristorante.
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/events/manage"
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-2xl bg-cyan-300/10 px-4 py-3 text-sm font-black text-cyan-100 ring-1 ring-cyan-300/20 transition hover:bg-cyan-300/16"
          >
            <CalendarDays className="h-4 w-4" />
            Agenda eventi
          </Link>
        </div>
      </div>
      </header>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1fr_360px]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit("stay");
          }}
          className="rounded-2xl border border-white/10 bg-white/[0.035] p-5"
        >
          <ol className="mb-6 grid gap-2 sm:grid-cols-2 xl:grid-cols-5" aria-label="Passaggi nuovo evento">
            {workflowSteps.map((step, index) => (
              <li
                key={step.label}
                className={`flex items-center gap-3 rounded-2xl px-3 py-3 ring-1 ${
                  step.complete
                    ? "bg-emerald-300/[0.08] text-emerald-100 ring-emerald-300/20"
                    : "bg-slate-950/35 text-slate-400 ring-white/[0.06]"
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                    step.complete
                      ? "bg-emerald-300/20 text-emerald-50"
                      : "bg-white/[0.06] text-slate-400"
                  }`}
                >
                  {step.complete ? <CheckCircle2 className="h-4 w-4" /> : index + 1}
                </span>
                <span className="text-xs font-black">{step.label}</span>
              </li>
            ))}
          </ol>

          <section className="mb-6 rounded-2xl border border-cyan-300/18 bg-cyan-300/[0.055] p-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-cyan-100 ring-1 ring-cyan-300/18">
                  <UserRound className="h-3.5 w-3.5" />
                  Cliente e preventivo
                </div>

                <h2 className="mt-3 text-xl font-black text-slate-50">
                  1. Parti dal cliente giusto
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                  Se arrivi da una richiesta o dalla rubrica, i dati cliente
                  vengono già inseriti qui. Se il cliente non è in rubrica, puoi
                  scriverlo a mano e salvarlo come nuova richiesta.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap gap-2">
                <Link
                  href="/admin/events/inquiries"
                  prefetch={false}
                  className="inline-flex items-center gap-2 rounded-2xl bg-amber-300/10 px-3 py-2 text-sm font-black text-amber-100 ring-1 ring-amber-300/20 transition hover:bg-amber-300/16"
                >
                  <Mail className="h-4 w-4" />
                  Da richiesta
                </Link>

                <span className="inline-flex items-center gap-2 rounded-2xl bg-white/[0.045] px-3 py-2 text-sm font-black text-slate-200 ring-1 ring-white/[0.08]">
                  <Search className="h-4 w-4" />
                  Rubrica in pagina
                </span>

                <button
                  type="button"
                  disabled={!copiedCustomer}
                  onClick={pasteCopiedCustomer}
                  className="inline-flex items-center gap-2 rounded-2xl bg-emerald-300/10 px-3 py-2 text-sm font-black text-emerald-100 ring-1 ring-emerald-300/20 transition hover:bg-emerald-300/16 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Clipboard className="h-4 w-4" />
                  Incolla da rubrica
                </button>
              </div>
            </div>

            {form.customerId ? (
              <div className="mt-4 rounded-2xl border border-emerald-300/18 bg-emerald-300/[0.07] px-4 py-3 text-sm font-semibold text-emerald-100">
                Cliente collegato: {selectedCustomerName || "scheda rubrica"}.
              </div>
            ) : customerMatches.length ? (
              <div className="mt-4 rounded-2xl border border-white/10 bg-black/10 p-3">
                <div className="mb-2 text-xs font-black uppercase tracking-[0.14em] text-slate-500">
                  Trovati in rubrica
                </div>
                <div className="grid gap-2 md:grid-cols-2">
                  {customerMatches.map((customer) => (
                    <button
                      key={customer.id}
                      type="button"
                      onClick={() => selectCustomer(customer)}
                      className="rounded-xl border border-white/10 bg-white/[0.045] px-3 py-2 text-left transition hover:border-cyan-300/30 hover:bg-cyan-300/[0.08]"
                    >
                      <span className="block text-sm font-black text-slate-100">
                        {customer.name}
                      </span>
                      <span className="mt-1 block truncate text-xs text-slate-400">
                        {[customer.phone, customer.email].filter(Boolean).join(" · ") ||
                          "Contatto da completare"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : copiedCustomer ? (
              <div className="mt-4 rounded-2xl border border-emerald-300/14 bg-emerald-300/[0.045] px-4 py-3 text-sm text-emerald-50">
                Cliente copiato: {copiedCustomer.name || copiedCustomer.phone || copiedCustomer.email}. Premi “Incolla da rubrica” per riempire i campi.
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-400">
                {customersLoading
                  ? "Carico la rubrica clienti..."
                  : "Scrivi nome, telefono o email: se il cliente è in rubrica lo scegli dai risultati senza uscire da questa pagina."}
              </div>
            )}
          </section>

          <section>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-300/10 text-emerald-100 ring-1 ring-emerald-300/20">
                <UserRound className="h-5 w-5" />
              </div>

              <div>
                <h2 className="text-lg font-black text-slate-50">1. Cliente</h2>
                <p className="text-sm text-slate-500">
                  Servono nome e almeno un contatto.
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <FieldLabel
                  icon={<UserRound className="h-3.5 w-3.5" />}
                  label="Nome cliente"
                  required
                />
                <TextInput
                  value={form.fullName}
                  onChange={(value) => updateForm("fullName", value)}
                  placeholder="Es. Mario Rossi"
                  autoComplete="name"
                  required
                />
              </div>

              {form.customerId ? (
                <div className="md:col-span-2 rounded-2xl border border-emerald-300/16 bg-emerald-300/[0.055] px-4 py-3 text-sm font-semibold text-emerald-100">
                  Scheda cliente collegata: {selectedCustomerName || form.fullName || "cliente da rubrica"}.
                </div>
              ) : null}

              <div>
                <FieldLabel
                  icon={<Phone className="h-3.5 w-3.5" />}
                  label="Telefono"
                />
                <TextInput
                  value={form.phone}
                  onChange={(value) => updateForm("phone", value)}
                  placeholder="Es. +39 333 1234567"
                  type="tel"
                  autoComplete="tel"
                />
              </div>

              <div>
                <FieldLabel
                  icon={<Mail className="h-3.5 w-3.5" />}
                  label="Email"
                />
                <TextInput
                  value={form.email}
                  onChange={(value) => updateForm("email", value)}
                  placeholder="cliente@email.it"
                  type="email"
                  autoComplete="email"
                />
              </div>
            </div>
          </section>

          <section className="mt-8 border-t border-white/[0.06] pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-300/10 text-cyan-100 ring-1 ring-cyan-300/20">
                <CalendarDays className="h-5 w-5" />
              </div>

              <div>
                <h2 className="text-lg font-black text-slate-50">2. Data e persone</h2>
                <p className="text-sm text-slate-500">
                  Data, ora, persone e prime indicazioni.
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div>
                <FieldLabel
                  icon={<CalendarDays className="h-3.5 w-3.5" />}
                  label="Data evento"
                  required
                />
                <TextInput
                  value={form.preferredDate}
                  onChange={(value) => updateForm("preferredDate", value)}
                  type="date"
                  required
                />
              </div>

              <div>
                <FieldLabel
                  icon={<Clock4 className="h-3.5 w-3.5" />}
                  label="Ora"
                  required
                />
                <select
                  value={form.preferredTime}
                  onChange={(e) => updateForm("preferredTime", e.target.value)}
                  disabled={eventTimesLoading || eventTimes.length === 0}
                  required
                  className="w-full rounded-2xl bg-slate-950/55 px-4 py-3 text-sm text-slate-100 outline-none ring-1 ring-white/[0.08] transition focus:ring-cyan-300/45 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <option value="">
                    {eventTimesLoading
                      ? "Caricamento orari..."
                      : eventTimes.length > 0
                        ? "Scegli orario"
                        : "Nessun orario disponibile"}
                  </option>

                  {eventTimes.map((slot) => (
                    <option
                      key={slot.time}
                      value={slot.time}
                      disabled={slot.disabled}
                    >
                      {slot.time} · {slot.label} · {slot.available} disp ·{" "}
                      {slot.booked}/{slot.capacity}
                    </option>
                  ))}
                </select>

                {selectedEventTime ? (
                  <p className="mt-2 text-xs text-slate-500">
                    {selectedEventTime.tone}: {selectedEventTime.available}{" "}
                    disponibili, {selectedEventTime.booked}/
                    {selectedEventTime.capacity} occupati.
                  </p>
                ) : null}

                {eventTimesMessage ? (
                  <p className="mt-2 text-xs font-semibold text-amber-100">
                    {eventTimesMessage}
                  </p>
                ) : null}
              </div>

              <div>
                <FieldLabel
                  icon={<UsersRound className="h-3.5 w-3.5" />}
                  label="Persone totali"
                  required
                />
                <TextInput
                  value={form.guestsTotal}
                  onChange={(value) => updateForm("guestsTotal", value)}
                  placeholder="Es. 30"
                  type="number"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel
                    icon={<UsersRound className="h-3.5 w-3.5" />}
                    label="Adulti"
                  />
                  <TextInput
                    value={form.adults}
                    onChange={(value) => updateForm("adults", value)}
                    placeholder="0"
                    type="number"
                  />
                </div>

                <div>
                  <FieldLabel
                    icon={<UsersRound className="h-3.5 w-3.5" />}
                    label="Bimbi"
                  />
                  <TextInput
                    value={form.children}
                    onChange={(value) => updateForm("children", value)}
                    placeholder="0"
                    type="number"
                  />
                </div>
              </div>

              <div>
                <FieldLabel
                  icon={<UtensilsCrossed className="h-3.5 w-3.5" />}
                  label="Tipo evento"
                />
                <SelectInput
                  value={form.eventType}
                  onChange={(value) => updateForm("eventType", value)}
                  options={EVENT_TYPES}
                  placeholder="Scegli tipo evento"
                />
              </div>

              <div className="md:col-span-2 rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.035] p-4">
                <FieldLabel
                  icon={<MapPin className="h-3.5 w-3.5" />}
                  label="3. Una o più aree"
                />

                <p className="mb-3 text-sm text-slate-400">
                  Se l&apos;evento usa più spazi, selezionali tutti. La prima area
                  scelta resta quella principale.
                </p>

                <div className="grid gap-2 sm:grid-cols-2">
                  {areasLoading ? (
                    <div className="rounded-xl bg-slate-950/40 px-3 py-3 text-sm text-slate-400 ring-1 ring-white/[0.06]">
                      Caricamento aree…
                    </div>
                  ) : null}

                  {areas.map((area) => {
                    const checked = form.preferredAreaIds.includes(area.id);
                    return (
                      <label
                        key={area.id}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-sm font-bold ring-1 transition ${
                          checked
                            ? "bg-cyan-300/10 text-cyan-50 ring-cyan-300/30"
                            : "bg-slate-950/40 text-slate-300 ring-white/[0.06] hover:bg-white/[0.05]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePreferredArea(area.id)}
                          className="h-4 w-4 rounded border-white/20 bg-slate-950 text-cyan-300"
                        />
                        <span>{area.name}</span>
                        {checked && form.preferredAreaIds[0] === area.id ? (
                          <span className="ml-auto rounded-full bg-cyan-300/10 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-cyan-100">
                            Principale
                          </span>
                        ) : null}
                      </label>
                    );
                  })}
                </div>

                {areasError ? (
                  <p className="mt-2 text-xs font-semibold text-amber-100">
                    {areasError}
                  </p>
                ) : null}

                {!areasLoading && areas.length === 0 && !areasError ? (
                  <p className="mt-2 text-xs text-slate-500">
                    Abilita le aree evento da Aree & Tavoli.
                  </p>
                ) : null}
              </div>

              <div className="md:col-span-2 rounded-2xl border border-amber-300/15 bg-amber-300/[0.045] p-4">
                <div className="mb-4 flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-300/10 text-amber-100 ring-1 ring-amber-300/20">
                    <WalletCards className="h-5 w-5" />
                  </div>

                  <div>
                    <h3 className="text-base font-black text-slate-50">
                      4. Menu indicativo
                    </h3>
                    <p className="mt-1 text-sm leading-5 text-slate-500">
                      Scegli una base da proporre al cliente. Potrai modificarla
                      prima di inviare il preventivo definitivo.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <FieldLabel
                      icon={<UtensilsCrossed className="h-3.5 w-3.5" />}
                      label="Menu preimpostato"
                    />

                    <select
                      value={form.menuTemplateId}
                      onChange={(e) => handleMenuPresetChange(e.target.value)}
                      disabled={menuPresetsLoading || menuPresets.length === 0}
                      className="w-full rounded-2xl bg-slate-950/55 px-4 py-3 text-sm text-slate-100 outline-none ring-1 ring-white/[0.08] transition focus:ring-amber-300/45"
                    >
                      <option value="">
                        {menuPresetsLoading
                          ? "Caricamento menu salvati..."
                          : menuPresets.length > 0
                            ? "Nessun menu scelto"
                            : "Nessun menu evento salvato"}
                      </option>
                      {menuPresets.map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {preset.name}
                        </option>
                      ))}
                    </select>

                    {menuPresetsError ? (
                      <p className="mt-2 text-xs font-semibold text-amber-100">
                        {menuPresetsError}
                      </p>
                    ) : null}

                    {!menuPresetsLoading &&
                    !menuPresetsError &&
                    menuPresets.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">
                        Crea o importa prima una base in Menu eventi.
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <FieldLabel
                      icon={<FileText className="h-3.5 w-3.5" />}
                      label="Nome proposta"
                    />
                    <TextInput
                      value={form.menuName}
                      onChange={(value) => updateForm("menuName", value)}
                      placeholder="Es. Menu Battesimo Rossi"
                    />
                  </div>

                  <div>
                    <FieldLabel
                      icon={<BadgeEuro className="h-3.5 w-3.5" />}
                      label="Prezzo adulto"
                    />
                    <TextInput
                      value={form.menuAdultPrice}
                      onChange={(value) => updateForm("menuAdultPrice", value)}
                      placeholder="Es. 55"
                      type="text"
                    />
                  </div>

                  <div>
                    <FieldLabel
                      icon={<BadgeEuro className="h-3.5 w-3.5" />}
                      label="Prezzo bambino"
                    />
                    <TextInput
                      value={form.menuChildPrice}
                      onChange={(value) => updateForm("menuChildPrice", value)}
                      placeholder="Es. 30"
                      type="text"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <FieldLabel
                      icon={<MessageSquare className="h-3.5 w-3.5" />}
                      label="Note menu"
                    />
                    <textarea
                      value={form.menuNotes}
                      onChange={(e) => updateForm("menuNotes", e.target.value)}
                      placeholder="Es. Bevande incluse, torta da quotare a parte, menu bambini da confermare…"
                      rows={3}
                      className="w-full resize-none rounded-2xl bg-slate-950/55 px-4 py-3 text-sm leading-6 text-slate-100 outline-none ring-1 ring-white/[0.08] transition placeholder:text-slate-600 focus:ring-amber-300/45"
                    />
                  </div>
                </div>

                {selectedMenuPreset ? (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-slate-950/25 p-4">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div>
                        <div className="text-sm font-black text-amber-100">
                          {selectedMenuPreset.name}
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          {selectedMenuPreset.target}
                        </div>
                      </div>

                      <div className="rounded-2xl bg-emerald-300/10 px-3 py-2 text-right ring-1 ring-emerald-300/15">
                        <div className="text-[11px] font-black uppercase tracking-[0.12em] text-emerald-100">
                          Totale indicativo
                        </div>
                        <div className="mt-1 text-base font-black text-white">
                          {menuQuoteTotal > 0 ? formatEuro(menuQuoteTotal) : "—"}
                        </div>
                      </div>
                    </div>

                    {selectedMenuPreset.items.length ? (
                      <ul className="mt-4 grid gap-2 text-sm leading-5 text-slate-300 md:grid-cols-2">
                        {selectedMenuPreset.items.map((item) => (
                          <li key={item} className="flex gap-2">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-200/80" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-4 text-sm text-slate-500">
                        Menu libero: aggiungerai le portate nella proposta
                        definitiva.
                      </p>
                    )}
                  </div>
                ) : null}
              </div>

              <div className="md:col-span-2">
                <FieldLabel
                  icon={<MessageSquare className="h-3.5 w-3.5" />}
                  label="Note"
                />
                <textarea
                  value={form.message}
                  onChange={(e) => updateForm("message", e.target.value)}
                  placeholder="Richieste particolari, torta, musica, allergie, orari da rispettare…"
                  rows={5}
                  className="w-full resize-none rounded-2xl bg-slate-950/55 px-4 py-3 text-sm leading-6 text-slate-100 outline-none ring-1 ring-white/[0.08] transition placeholder:text-slate-600 focus:ring-cyan-300/45"
                />
              </div>
            </div>
          </section>

          <section className="mt-8 border-t border-white/[0.06] pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-300/10 text-amber-100 ring-1 ring-amber-300/20">
                <ShieldCheck className="h-5 w-5" />
              </div>

              <div>
                <h2 className="text-lg font-black text-slate-50">Consensi</h2>
                <p className="text-sm text-slate-500">
                  Segna solo ciò che il cliente ha confermato.
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-slate-950/42 p-4 ring-1 ring-white/[0.06]">
                <input
                  type="checkbox"
                  checked={form.privacyConsent}
                  onChange={(e) =>
                    updateForm("privacyConsent", e.target.checked)
                  }
                  className="mt-1 h-4 w-4 rounded border-slate-600 bg-slate-900"
                />
                <span>
                  <span className="block text-sm font-black text-slate-100">
                    Privacy acquisita
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-slate-500">
                    Il cliente ha autorizzato il trattamento per la richiesta.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-slate-950/42 p-4 ring-1 ring-white/[0.06]">
                <input
                  type="checkbox"
                  checked={form.marketingConsent}
                  onChange={(e) =>
                    updateForm("marketingConsent", e.target.checked)
                  }
                  className="mt-1 h-4 w-4 rounded border-slate-600 bg-slate-900"
                />
                <span>
                  <span className="block text-sm font-black text-slate-100">
                    Marketing consentito
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-slate-500">
                    Il cliente accetta comunicazioni e proposte future.
                  </span>
                </span>
              </label>
            </div>
          </section>

          {error ? (
            <div className="mt-6 rounded-2xl bg-rose-400/10 px-4 py-3 text-sm font-semibold text-rose-100 ring-1 ring-rose-300/20">
              {error}
            </div>
          ) : null}

          {savedName ? (
            <div className="mt-6 rounded-2xl bg-emerald-400/10 px-4 py-3 text-sm font-semibold text-emerald-100 ring-1 ring-emerald-300/20">
              Richiesta salvata per {savedName}.
            </div>
          ) : null}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
            <Link
              href="/admin/events"
              prefetch={false}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white/[0.045] px-4 py-3 text-sm font-black text-slate-300 ring-1 ring-white/[0.08] transition hover:bg-white/[0.08] hover:text-slate-100"
            >
              Annulla
            </Link>

            <button
              type="submit"
              disabled={!canSave || saving !== null}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-300/12 px-4 py-3 text-sm font-black text-emerald-100 ring-1 ring-emerald-300/25 transition hover:bg-emerald-300/18 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving === "stay" ? (
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Salva richiesta
            </button>

            <button
              type="button"
              disabled={!canSave || saving !== null}
              onClick={() => void submit("open_sheet")}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-cyan-300/12 px-4 py-3 text-sm font-black text-cyan-100 ring-1 ring-cyan-300/25 transition hover:bg-cyan-300/18 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving === "open_sheet" ? (
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              Salva e apri scheda
            </button>
          </div>
        </form>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-emerald-300/14 bg-white/[0.035] p-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-slate-200 ring-1 ring-white/10">
              <Sparkles className="h-3.5 w-3.5" />
              Riepilogo
            </div>

            <h2 className="mt-3 text-xl font-black text-slate-50">
              5. Controllo rapido
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-400">
              Prima di salvare, verifica che data, ora, persone e contatto siano
              corretti.
            </p>

            <div className="mt-5 grid gap-2">
              <SummaryItem label="Cliente" value={form.fullName} />
              <SummaryItem label="Data" value={form.preferredDate || todayISODate()} />
              <SummaryItem label="Ora" value={form.preferredTime} />
              <SummaryItem label="Persone" value={calculatedGuests || "—"} />
              <SummaryItem label="Evento" value={form.eventType} />
              <SummaryItem
                label="Aree"
                value={selectedAreas.map((area) => area.name).join(", ")}
              />
              <SummaryItem
                label="Menu"
                value={form.menuName || selectedMenuPreset?.name || ""}
              />
              <SummaryItem
                label="Totale indicativo"
                value={menuQuoteTotal > 0 ? formatEuro(menuQuoteTotal) : "—"}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-amber-300/15 bg-amber-300/[0.045] p-5">
            <div className="flex items-center gap-3">
              <WalletCards className="h-5 w-5 text-amber-100" />
              <h2 className="text-base font-black text-slate-50">
                Menu e proposta
              </h2>
            </div>

            <div className="mt-4 space-y-3 text-sm leading-6 text-slate-400">
              <p>
                Il menu scelto qui resta indicativo: serve per partire già con
                una proposta, senza rifare tutto nella scheda evento.
              </p>

              {selectedMenuPreset ? (
                <div className="rounded-2xl bg-slate-950/38 p-4 ring-1 ring-white/[0.06]">
                  <div className="font-black text-slate-100">
                    {form.menuName || selectedMenuPreset.name}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {selectedMenuPreset.target}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <SummaryItem
                      label="Adulto"
                      value={menuAdultPrice > 0 ? formatEuro(menuAdultPrice) : "—"}
                    />
                    <SummaryItem
                      label="Bambino"
                      value={menuChildPrice > 0 ? formatEuro(menuChildPrice) : "—"}
                    />
                  </div>
                </div>
              ) : (
                <p className="text-slate-500">
                  Nessun menu indicativo selezionato.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-5">
            <div className="flex items-center gap-3">
              <FileText className="h-5 w-5 text-cyan-100" />
              <h2 className="text-base font-black text-slate-50">
                Dopo il salvataggio
              </h2>
            </div>

            <div className="mt-4 space-y-3 text-sm leading-6 text-slate-400">
              <p>La richiesta comparirà tra le richieste da richiamare.</p>
              <p>
                Se salvi e apri la scheda, passi subito alla parte operativa:
                contatto, menu, conferma e preparazione del servizio.
              </p>
            </div>

            <Link
              href="/admin/events/inquiries"
              prefetch={false}
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-white/[0.045] px-4 py-3 text-sm font-black text-slate-300 ring-1 ring-white/[0.08] transition hover:bg-white/[0.08] hover:text-slate-100"
            >
              Vedi richieste clienti
              <FileText className="h-4 w-4" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
